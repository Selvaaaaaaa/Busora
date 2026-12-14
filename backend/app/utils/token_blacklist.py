import redis
import os
import json

REDIS_URL = os.getenv("REDIS_URL", "redis://localhost:6379/0")
r = redis.Redis.from_url(REDIS_URL)

class TokenBlacklist:
    def add(self, jti: str, exp_seconds: int):
        r.setex(jti, max(1, exp_seconds), 1)

    def consume(self, jti: str, exp_seconds: int) -> bool:
        return bool(r.set(jti, 1, ex=max(1, exp_seconds), nx=True))

    def driver_revoked(self, session_id: str) -> bool:
        return bool(r.exists(f"driver:revoked:{session_id}"))

    def revoke_driver(self, session_id: str, seconds: int) -> None:
        self.add(f"driver:revoked:{session_id}", seconds)

    def rotate_driver(self, session_id: str, jti: str, seconds: int, tokens: dict) -> dict | None:
        # Reserve the old token and store a short-lived reply atomically. An
        # authenticated client can recover the same rotation after a lost reply.
        result = r.eval(
            """
            if redis.call('EXISTS', KEYS[1]) == 1 then return nil end
            local cached = redis.call('GET', KEYS[2])
            if cached then return cached end
            if redis.call('EXISTS', KEYS[3]) == 1 then return nil end
            redis.call('SET', KEYS[3], '1', 'EX', ARGV[1])
            redis.call('SET', KEYS[2], ARGV[2], 'EX', math.min(120, tonumber(ARGV[1])))
            return ARGV[2]
            """,
            3, f"driver:revoked:{session_id}", f"driver:reply:{jti}", f"driver:used:{jti}",
            max(1, seconds), json.dumps(tokens),
        )
        return json.loads(result) if result else None

blacklist = TokenBlacklist()
