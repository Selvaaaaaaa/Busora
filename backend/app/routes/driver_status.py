from fastapi import APIRouter, HTTPException, Depends
from app.firebase import firestore_db
from pydantic import BaseModel
from app.utils.permissions import check_owner, require_driver

router = APIRouter()

class DriverStatusUpdate(BaseModel):
    user_id: str
    online: bool

@router.post('/status')
def update_driver_status(data: DriverStatusUpdate, user: dict = Depends(require_driver)):
    """
    Update the online/offline status of a driver.
    """
    check_owner(user, data.user_id)
    user_ref = firestore_db.collection('users').document(data.user_id)
    if not user_ref.get().exists:
        raise HTTPException(status_code=404, detail='Driver not found')
    user_ref.update({'online': data.online})
    return {'success': True, 'user_id': data.user_id, 'online': data.online}


@router.get("/performance")
def driver_performance(driver: dict = Depends(require_driver)):
    return {
        "Status": "Online" if driver.get("online") else "Offline",
        "Points": driver.get("points", 0),
        "Level": driver.get("level", 1),
        "Logins": driver.get("login_count", 0),
    }
