import importlib.util
import json
import os
import unittest
from unittest.mock import patch

from app.staging import validate


class StagingTests(unittest.TestCase):
    def setUp(self):
        self.approved = {
            "frontend": "https://busora-review.vercel.app",
            "backend": "https://busora-review.onrender.com/api",
            "project": "busora-review",
            "database": "https://busora-review-default-rtdb.asia-southeast1.firebasedatabase.app",
            "redis": "synthetic.upstash.io",
        }
        self.env = {
            "ENV": "staging", "BUSORA_STAGING_ALLOWLIST": json.dumps(self.approved),
            "ALLOWED_ORIGINS": self.approved["frontend"], "FIREBASE_DATABASE_URL": self.approved["database"],
            "FIREBASE_KEY": json.dumps({"project_id": self.approved["project"],
                                        "client_email": "test@busora-review.iam.gserviceaccount.com"}),
            "REDIS_URL": "rediss://default:fixture@synthetic.upstash.io:6379",
            "EMAIL_HOST": "sandbox.smtp.mailtrap.io", "EMAIL_PORT": "2525",
            "EMAIL_SENDER": "test@example.invalid", "ADMIN_EMAIL": "admin@example.invalid",
            "EMAIL_USERNAME": "sandbox", "EMAIL_PASSWORD": "fixture", "SECRET_KEY": "x" * 32,
        }

    def test_explicit_isolated_services(self):
        validate(self.env)

    def test_rejects_missing_and_mismatched_settings(self):
        for key, value in {
            "ENV": "development", "BUSORA_STAGING_ALLOWLIST": "", "ALLOWED_ORIGINS": "*", "ALLOWED_ORIGIN_REGEX": ".*",
            "FIREBASE_STORAGE_BUCKET": "other", "FIREBASE_DATABASE_URL": "https://other.invalid",
            "FIREBASE_KEY": "{}", "REDIS_URL": "rediss://default:fixture@other.upstash.io:6379",
            "EMAIL_HOST": "smtp.example.invalid", "EMAIL_USERNAME": " ", "SECRET_KEY": "short",
        }.items():
            with self.subTest(key=key), self.assertRaises(RuntimeError):
                validate(self.env | {key: value})

    def test_rejects_live_backend_even_when_allowlisted(self):
        approved = self.approved | {"backend": "https://bustracking-oxby.onrender.com/api"}
        with self.assertRaises(RuntimeError):
            validate(self.env | {"BUSORA_STAGING_ALLOWLIST": json.dumps(approved)})

    def test_mail_username_and_legacy_sender_login(self):
        module_path = importlib.util.find_spec("app.email_utils").origin

        with patch("app.utils.env_loader.load_env"), patch("smtplib.SMTP") as smtp:
            for username in ("sandbox", ""):
                with patch.dict(os.environ, self.env | {"EMAIL_USERNAME": username}, clear=True):
                    # Load an isolated module without changing configuration for other tests.
                    spec = importlib.util.spec_from_file_location("mail_fixture", module_path)
                    mail = importlib.util.module_from_spec(spec)
                    spec.loader.exec_module(mail)
                    mail.send_otp_email("recipient@example.invalid", "Test", "123456")
                    server = smtp.return_value.__enter__.return_value
                    server.login.assert_called_with(username or self.env["EMAIL_SENDER"], "fixture")
                    self.assertEqual(server.sendmail.call_args.args[0], self.env["EMAIL_SENDER"])
