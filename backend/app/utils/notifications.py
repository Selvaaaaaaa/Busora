from app.firebase import realtime_db
from datetime import datetime
from typing import Literal, Optional
import uuid

def push_notification(
    title: str,
    message: str,
    user_type: Literal['admin', 'user', 'driver', 'officer', 'all'],
    user_id: Optional[str] = None,
    extra: Optional[dict] = None
):
    notif = {
        'id': str(uuid.uuid4()),
        'title': title,
        'message': message,
        'createdAt': datetime.utcnow().isoformat() + 'Z',
        'isRead': False,
    }
    if extra:
        notif.update(extra)
    # Add expiresAt if provided in extra
    if extra and 'expiresAt' in extra:
        notif['expiresAt'] = extra['expiresAt']
    if user_id:
        realtime_db.child(f'notifications/{user_type}/{user_id}/{notif["id"]}').set(notif)
        return
    # Only an explicit bus-status event may fan out to passenger inboxes.
    if user_type != "admin" and not (user_type == "user" and (extra or {}).get("event") == "bus_status"):
        return
    from app.firebase import firestore_db
    for doc in firestore_db.collection('users').where('role', '==', user_type).stream():
        account = doc.to_dict() or {}
        settings = account.get('settings') or {}
        if not isinstance(settings, dict):
            settings = {}
        preferences = settings.get('notifications')
        if account.get('isActive') is False or account.get('blocked') or settings.get('notificationsEnabled') is False:
            continue
        if isinstance(preferences, dict) and preferences.get('inApp') is False:
            continue
        realtime_db.child(f'notifications/{user_type}/{doc.id}/{notif["id"]}').set(notif)
