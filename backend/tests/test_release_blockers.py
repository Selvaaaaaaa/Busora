import importlib
import asyncio
import hashlib
import time
from concurrent.futures import ThreadPoolExecutor
import os
import sys
import types
import unittest
from datetime import timedelta
from unittest.mock import AsyncMock, MagicMock, patch

from fastapi.testclient import TestClient
from fakeredis import FakeRedis
from starlette.websockets import WebSocketDisconnect


class ReleaseBlockerTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.firebase = types.ModuleType("app.firebase")
        cls.firebase.firestore_db = MagicMock()
        cls.firebase.realtime_db = MagicMock()
        cls.firebase.bucket = MagicMock()
        sys.modules["app.firebase"] = cls.firebase
        cls.addClassCleanup(sys.modules.pop, "app.firebase", None)
        loop = asyncio.new_event_loop()
        cls.addClassCleanup(loop.close)
        with patch.object(asyncio, "get_event_loop", return_value=loop), patch("dotenv.load_dotenv"), patch.dict(
            os.environ,
            {"PYTHON_DOTENV_DISABLED": "1", "SECRET_KEY": "isolated-regression-key", "ENV": "development"},
        ):
            cls.app = importlib.import_module("app.main").app
        cls.client = TestClient(cls.app)

    def setUp(self):
        from app.utils import permissions

        accounts = {
            "passenger": {"id": "passenger", "role": "user"},
            "admin": {"id": "admin", "role": "admin"},
            "driver": {"id": "driver", "role": "driver"},
            "other-driver": {"id": "other-driver", "role": "driver"},
            "blocked": {"id": "blocked", "role": "admin", "isActive": False},
        }
        lookup = patch.object(permissions, "get_user_by_id", side_effect=accounts.get)
        lookup.start()
        self.addCleanup(lookup.stop)
        self.firebase.firestore_db.reset_mock()
        self.firebase.realtime_db.reset_mock()

    def bearer(self, account):
        from app.utils.jwt_utils import create_access_token

        return {"Authorization": f"Bearer {create_access_token({'sub': account})}"}

    def test_admin_checks_precede_storage(self):
        targets = [
            ("DELETE", "/api/users/passenger", None),
            ("PATCH", "/api/users/passenger/role", None),
            ("POST", "/api/batch-upload/buses", {"data": [{}]}),
            ("GET", "/api/analytics", None),
            ("GET", "/api/sos-reports", None),
            ("DELETE", "/api/feedback/example", None),
            ("DELETE", "/api/lostfound/example", None),
            ("DELETE", "/api/buses/example", None),
            ("DELETE", "/api/routes/example", None),
        ]
        for method, endpoint, data in targets:
            with self.subTest(endpoint=endpoint):
                self.assertEqual(self.client.request(method, endpoint, json=data).status_code, 401)
                self.assertEqual(
                    self.client.request(method, endpoint, headers=self.bearer("passenger"), json=data).status_code, 403
                )
        self.firebase.firestore_db.collection.assert_not_called()

    def test_owner_and_token_purpose_checks(self):
        from app.utils.jwt_utils import create_access_token, create_refresh_token

        endpoint = "/api/users/another/profile"
        self.assertEqual(self.client.get(endpoint, headers=self.bearer("passenger")).status_code, 403)
        self.assertEqual(self.client.get("/api/users", headers=self.bearer("blocked")).status_code, 401)
        invalid_tokens = [
            create_refresh_token({"sub": "admin"}),
            create_access_token({"sub": "admin"}, timedelta(seconds=-60)),
        ]
        for token in invalid_tokens:
            self.assertEqual(
                self.client.get("/api/users", headers={"Authorization": f"Bearer {token}"}).status_code, 401
            )
        self.firebase.firestore_db.collection.assert_not_called()

    def test_profile_projections_allow_owner_and_admin(self):
        document = self.firebase.firestore_db.collection.return_value.document.return_value.get.return_value
        document.id = "passenger"
        document.exists = True
        document.to_dict.return_value = {"first_name": "Passenger", "password": "fixture", "privateField": "fixture"}
        for endpoint in ("/api/users/passenger", "/api/users/passenger/profile"):
            for account in ("passenger", "admin"):
                result = self.client.get(endpoint, headers=self.bearer(account))
                self.assertEqual(result.status_code, 200)
                self.assertEqual(result.json(), {"id": "passenger", "firstName": "Passenger"})

    def test_location_writers_require_assigned_driver(self):
        document = self.firebase.firestore_db.collection.return_value.document.return_value.get.return_value
        document.exists = True
        document.to_dict.return_value = {"driverId": "driver"}
        fix = {"bus_id": "bus", "latitude": 0, "longitude": 0, "speed": 1, "driver_id": "driver"}
        for endpoint in (
            "/api/bus-locations-realtime/update", "/api/bus-location",
            "/api/bus-locations", "/api/bus-locations-realtime/update-legacy",
        ):
            with self.subTest(endpoint=endpoint):
                self.firebase.realtime_db.reset_mock()
                self.assertEqual(self.client.post(endpoint, json=fix).status_code, 401)
                for account in ("passenger", "other-driver"):
                    result = self.client.post(endpoint, json=fix, headers=self.bearer(account))
                    self.assertEqual(result.status_code, 403)
                self.firebase.realtime_db.child.assert_not_called()
                result = self.client.post(endpoint, json=fix, headers=self.bearer("driver"))
                self.assertEqual(result.status_code, 200)
                self.firebase.realtime_db.child.assert_called()

    def test_passenger_websocket_is_read_only(self):
        document = self.firebase.firestore_db.collection.return_value.document.return_value.get.return_value
        document.exists = True
        with self.client.websocket_connect("/ws/bus-location/bus") as subscriber:
            subscriber.send_text("unexpected input")
            with self.assertRaises(WebSocketDisconnect) as result:
                subscriber.receive_text()
            self.assertEqual(result.exception.code, 1008)
        self.firebase.realtime_db.child.assert_not_called()

    def test_recovery_endpoint_and_single_use_challenge(self):
        from app.routes import otp

        user = {"id": "passenger", "session_version": 2}
        otp_ref, user_ref = MagicMock(), MagicMock()
        transaction = MagicMock()
        otp_doc, user_doc = otp_ref.get.return_value, user_ref.get.return_value
        otp_doc.exists = user_doc.exists = True
        otp_doc.to_dict.return_value = {
            "purpose": "forgot_password", "created_at": 100, "otp": otp.hash_otp("123456")
        }
        user_doc.to_dict.return_value = user
        consume = otp.consume_recovery_code
        self.assertEqual(consume(transaction, otp_ref, user_ref, "123456", "hash", 401), 401)
        self.assertEqual(consume(transaction, otp_ref, user_ref, "000000", "hash", 120), 401)
        transaction.update.assert_called_once_with(otp_ref, {"attempts": 1})
        self.assertEqual(consume(transaction, otp_ref, user_ref, "123456", "hash", 120), 200)
        transaction.update.assert_called_with(user_ref, {"password": "hash", "session_version": 3})
        transaction.delete.assert_called_once_with(otp_ref)
        otp_doc.exists = False
        self.assertEqual(consume(transaction, otp_ref, user_ref, "123456", "hash", 120), 401)
        with patch("app.services.user_service.get_user_by_email", return_value=user), patch.object(
            otp, "transactional", return_value=MagicMock(return_value=200)
        ):
            result = self.client.post("/api/auth/reset-password", json={
                "email": "passenger@example.com", "otp": "123456", "new_password": "Recovery!42"
            })
        self.assertEqual(result.status_code, 200)

    def test_resend_respects_shared_cooldown(self):
        from app.routes.otp import reserve_otp

        transaction, challenge, limit = MagicMock(), MagicMock(), MagicMock()
        for ref in (challenge, limit):
            ref.get.return_value.exists = True
            ref.get.return_value.to_dict.return_value = {"created_at": 100}
        self.assertEqual(reserve_otp(transaction, challenge, limit, {}, 120, True), 40)
        transaction.set.assert_not_called()
        self.assertEqual(reserve_otp(transaction, challenge, limit, {}, 160, False), 0)
        self.assertEqual(transaction.set.call_count, 2)

    def test_login_and_logout_cookie_paths(self):
        from app.routes import auth

        with TestClient(self.app, base_url="https://testserver") as client, patch.object(
            auth.user_service, "get_user_by_email", return_value={
                "id": "passenger", "email": "passenger@example.com", "password": "fixture",
            }
        ), patch.object(auth, "verify_password", return_value=True), patch.object(
            auth, "log_action"
        ), patch.object(auth.blacklist, "add") as revoke:
            login = client.post("/api/auth/login", json={
                "email": "passenger@example.com", "password": "fixture-password"
            })
            self.assertEqual(login.status_code, 200)
            self.assertEqual(
                {cookie.name: cookie.path for cookie in client.cookies.jar},
                {"refresh_token": "/api/auth", "csrf_token": "/"},
            )
            self.assertEqual(client.post("/api/auth/logout").status_code, 403)
            self.assertEqual(client.post("/api/auth/logout", headers={"X-CSRF-Token": client.cookies["csrf_token"]}).status_code, 200)
            revoke.assert_called_once()
            self.assertEqual(list(client.cookies.jar), [])

    def test_refresh_rejects_reuse_and_sessions_from_before_password_reset(self):
        from app.routes import auth
        from app.utils.jwt_utils import create_refresh_token

        with TestClient(self.app, base_url="https://testserver") as client, patch.object(
            auth.user_service, "get_user_by_id", return_value={
                "id": "passenger", "email": "passenger@example.com", "session_version": 3,
            }
        ), patch.object(auth.blacklist, "consume", return_value=False) as consume:
            csrf = {"X-CSRF-Token": "fixture"}
            client.cookies.set("csrf_token", "fixture")
            claims = {"sub": "passenger", "jti": "fixture-id"}
            client.cookies.set("refresh_token", create_refresh_token(claims | {"session_version": 2}))
            self.assertEqual(client.post("/api/auth/refresh-token", headers=csrf).status_code, 401)
            consume.assert_not_called()
            client.cookies.set("refresh_token", create_refresh_token(claims | {"session_version": 3}))
            self.assertEqual(client.post("/api/auth/refresh-token", headers=csrf).status_code, 401)
            consume.assert_called_once()

    def test_browser_session_refreshes_with_first_party_cookies_and_csrf(self):
        from app.routes import auth

        account = {"id": "passenger", "email": "passenger@example.com", "password": "fixture"}
        with TestClient(self.app, base_url="https://testserver") as client, patch.object(
            auth.user_service, "get_user_by_email", return_value=account
        ), patch.object(auth.user_service, "get_user_by_id", return_value=account), patch.object(
            auth, "verify_password", return_value=True
        ), patch.object(auth, "log_action"), patch.object(auth.blacklist, "consume", return_value=True):
            login = client.post("/api/auth/login", json={
                "email": account["email"], "password": "fixture-password", "cookie_session": True
            })
            self.assertEqual(login.status_code, 200)
            self.assertNotIn("refresh_token", login.json())
            self.assertEqual(login.headers["Cache-Control"], "no-store")
            first = client.cookies["refresh_token"]
            self.assertEqual(client.post("/api/auth/refresh-token").status_code, 403)
            renewed = client.post("/api/auth/refresh-token", headers={"X-CSRF-Token": client.cookies["csrf_token"]})
            self.assertEqual(renewed.status_code, 200)
            self.assertNotEqual(client.cookies["refresh_token"], first)
            self.assertTrue(renewed.json()["access_token"])

    def test_registration_consumes_only_current_registration_challenge(self):
        from fastapi import HTTPException
        from app.routes.auth import create_verified_account
        from app.routes.otp import hash_otp

        transaction, otp_ref, user_ref, audit_ref = MagicMock(), MagicMock(), MagicMock(), MagicMock()
        document = otp_ref.get.return_value
        document.exists = True
        with patch("app.routes.auth.time.time", return_value=200):
            document.to_dict.return_value = {"otp_verified": True, "purpose": "forgot_password", "created_at": 100, "registration_proof_hash": hash_otp("valid")}
            with self.assertRaises(HTTPException):
                create_verified_account(transaction, otp_ref, user_ref, audit_ref, {}, {}, "valid")
            transaction.create.assert_not_called()
            document.to_dict.return_value["purpose"] = "register"
            with self.assertRaises(HTTPException):
                create_verified_account(transaction, otp_ref, user_ref, audit_ref, {}, {}, "unbound")
            create_verified_account(transaction, otp_ref, user_ref, audit_ref, {}, {}, "valid")
        transaction.delete.assert_called_once_with(otp_ref)
        self.assertEqual(transaction.create.call_count, 2)

    def test_login_factor_wrong_expired_and_used_codes(self):
        from app.routes.auth import check_login_factor
        from app.routes.otp import hash_otp

        transaction, ref = MagicMock(), MagicMock()
        snapshot = ref.get.return_value
        snapshot.exists = True
        challenge = {"code": hash_otp("123456"), "created_at": 100, "attempts": 0}
        snapshot.to_dict.return_value = challenge
        self.assertEqual(check_login_factor(transaction, ref, None, "999999", 110), "required")
        self.assertEqual(check_login_factor(transaction, ref, "000000", "999999", 110), "invalid")
        transaction.update.assert_called_with(ref, {"attempts": 1})
        self.assertEqual(check_login_factor(transaction, ref, "123456", "999999", 110), "accepted")
        challenge["used"] = True
        self.assertEqual(check_login_factor(transaction, ref, "123456", "999999", 111), "required")
        self.assertEqual(check_login_factor(transaction, ref, "123456", "999999", 401), "issued")
        transaction.set.assert_called_once()

    def test_password_login_requires_enabled_second_factor(self):
        from app.routes import auth
        from fastapi import HTTPException

        user = {"id": "driver", "email": "driver@example.com", "role": "driver", "twoFAEnabled": True, "password": "fixture"}
        with patch.object(auth.user_service, "get_user_by_email", return_value=user), patch.object(
            auth, "verify_password", return_value=True
        ), patch.object(auth, "require_login_factor", side_effect=HTTPException(428, "Check email")), patch.object(
            auth, "create_access_token"
        ) as issue:
            result = self.client.post("/api/auth/login", json={"email": user["email"], "password": "fixture-password"})
        self.assertEqual(result.status_code, 428)
        issue.assert_not_called()

    def test_driver_session_rotation_and_logout_are_bound_to_client(self):
        from app.routes import auth
        from app.utils.jwt_utils import create_refresh_token, verify_token

        client_key = "A" * 43
        claims = {
            "sub": "driver", "jti": "old-driver-token", "driver_session": "driver-session",
            "driver_session_exp": int(time.time()) + 1000,
            "driver_key_hash": hashlib.sha256(client_key.encode()).hexdigest(),
        }
        data = {"refresh_token": create_refresh_token(claims), "session_key": client_key}
        account = {"id": "driver", "role": "driver"}
        redis = FakeRedis()
        with patch.object(auth.user_service, "get_user_by_id", return_value=account), patch(
            "app.utils.token_blacklist.r", redis
        ):
            bad = self.client.post("/api/auth/driver/refresh", json={**data, "session_key": "B" * 43})
            self.assertEqual(bad.status_code, 401)
            self.assertEqual(redis.dbsize(), 0)
            with ThreadPoolExecutor(max_workers=2) as pool:
                responses = list(pool.map(lambda _: self.client.post("/api/auth/driver/refresh", json=data), range(2)))
            self.assertTrue(all(response.status_code == 200 for response in responses))
            self.assertEqual(responses[0].json(), responses[1].json())
            renewed = verify_token(responses[0].json()["access_token"], "access")
            self.assertNotIn("driver_key_hash", renewed)
            self.assertEqual(renewed["driver_session"], claims["driver_session"])
            self.assertEqual(self.client.post("/api/auth/driver/logout", json=data).status_code, 200)
            self.assertEqual(self.client.post("/api/auth/driver/refresh", json=data).status_code, 401)

    def test_open_bus_feed_projects_only_public_fields(self):
        ref = self.firebase.realtime_db.child.return_value
        ref.get.return_value = None
        self.assertEqual(self.client.get("/api/open/bus-locations").json(), [])
        ref.get.return_value = {"bus": {"latitude": 0, "longitude": 1, "speed": 2, "timestamp": 3, "driver_id": "driver"}}
        self.assertEqual(self.client.get("/api/open/bus-locations").json(), [
            {"bus_id": "bus", "latitude": 0, "longitude": 1, "speed": 2, "timestamp": 3}
        ])

    def test_invalid_fixes_and_stale_storage(self):
        from app.services.location import store_location
        from fastapi import HTTPException

        response = self.client.post("/api/bus-location", headers=self.bearer("driver"), json={
            "bus_id": "bus", "driver_id": "driver", "latitude": 91, "longitude": 0, "speed": 1
        })
        self.assertEqual(response.status_code, 422)
        with self.assertRaises(HTTPException):
            store_location("bus", {}, "malformed")
        self.firebase.realtime_db.child.assert_not_called()
        backend_ref = self.firebase.realtime_db.child.return_value.child.return_value
        latest = {"timestamp": 1_700_000_002_000}
        backend_ref.transaction.side_effect = lambda update: update(latest)
        self.assertFalse(store_location("bus", {}, 1_700_000_001_000))
        self.assertFalse(store_location("bus", {}, 1_700_000_002_000))
        self.assertTrue(store_location("bus", {}, 1_700_000_003_000))
        backend_ref.transaction.side_effect = None

    def test_failed_subscriber_does_not_interrupt_fanout(self):
        from app.routes.bus_location_ws import ConnectionManager

        async def exercise():
            manager = ConnectionManager()
            disconnected, waiting, unrelated = AsyncMock(), AsyncMock(), AsyncMock()
            disconnected.send_json.side_effect = RuntimeError("closed")
            for bus, subscriber in (("a", disconnected), ("a", waiting), ("b", unrelated)):
                await manager.connect(bus, subscriber)
            await manager.broadcast("a", {"speed": 1})
            waiting.send_json.assert_awaited_once_with({"speed": 1})
            unrelated.send_json.assert_not_awaited()
            self.assertEqual(manager.active_connections["a"], [waiting])
            manager.disconnect("a", disconnected)

        asyncio.run(exercise())
