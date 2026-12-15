from fastapi import Depends
from app.utils.permissions import require_admin

from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import JSONResponse
from app.firebase import firestore_db
from pydantic import BaseModel
from typing import List, Dict, Any

router = APIRouter()


# Pydantic model for batch upload
class BatchUploadRequest(BaseModel):
    data: List[Dict[str, Any]]

@router.post("/batch-upload/{data_type}", dependencies=[Depends(require_admin)])
async def batch_upload(data_type: str, body: BatchUploadRequest):
    """
    Batch upload data to Firestore for a given data type (buses, users, routes, lostfound).
    Args:
        data_type (str): The type of data to upload (buses, users, routes, lostfound).
        body (BatchUploadRequest): Request body with 'data' list.
    Returns:
        JSONResponse: Success status and count of uploaded items.
    """
    data = body.data
    if not data or not isinstance(data, list):
        raise HTTPException(status_code=400, detail="Invalid or missing data")

    if data_type == "buses":
        ref = firestore_db.collection('buses')
    elif data_type == "users":
        allowed = {'id', 'firstName', 'lastName', 'first_name', 'last_name', 'phone', 'city', 'address', 'state', 'zip'}
        if any(not row.get('id') or not set(row) <= allowed for row in data):
            raise HTTPException(400, "User imports require existing IDs and profile fields only. Use Add User for enrollment.")
        ref = firestore_db.collection('users')
        batch = firestore_db.batch()
        for row in data:
            fields = {k: v for k, v in row.items() if k != 'id'}
            if not fields or any(not isinstance(v, str) for v in fields.values()):
                raise HTTPException(400, "Expected text profile fields")
            batch.update(ref.document(str(row['id'])), fields)
        batch.commit()
        return {"success": True, "count": len(data)}
    elif data_type == "routes":
        ref = firestore_db.collection('routes')
    elif data_type == "lostfound":
        ref = firestore_db.collection('lostfound')
    else:
        raise HTTPException(status_code=400, detail="Invalid data type")

    for item in data:
        item_id = item.get('id')
        if item_id:
            ref.document(str(item_id)).set(item, merge=True)
        else:
            ref.document().set(item)

    return JSONResponse({"success": True, "count": len(data)})
