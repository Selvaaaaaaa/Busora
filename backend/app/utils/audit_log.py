import datetime
import threading
from app.firebase import firestore_db

def log_action(user_id: str, action: str, details: dict = None):
    def _write() -> None:
        try:
            firestore_db.collection("audit_logs").add(
                {
                    "user_id": user_id,
                    "action": action,
                    "details": details or {},
                    "timestamp": datetime.datetime.utcnow().isoformat(),
                },
                timeout=5,
            )
        except Exception as exc:
            print(f"[audit_log] write skipped: {exc}")

    threading.Thread(target=_write, daemon=True).start()
