from fastapi import Depends
from app.utils.permissions import require_admin, require_driver
from fastapi import Body
from fastapi import APIRouter, HTTPException, Query
from app.firebase import firestore_db
from typing import List, Optional
from app.utils.notifications import push_notification
import logging
import time

router = APIRouter()
logger = logging.getLogger(__name__)

BUSES_DEFAULT_LIMIT = 50
BUSES_MAX_LIMIT = 200
BUSES_CACHE_TTL_SECONDS = 30
_buses_cache: dict[str, object] = {
    "payload": {},
    "expires_at": 0.0,
    "key": None,
}
_buses_cache_stats = {
    "hits": 0,
    "misses": 0,
}


def _invalidate_buses_cache() -> None:
    _buses_cache["payload"] = {}
    _buses_cache["expires_at"] = 0.0
    _buses_cache["key"] = None

PUBLIC_BUS_FIELDS = {
    "id", "number", "busNumber", "route", "routeIds", "routeName", "status",
    "capacity", "currentOccupancy", "totalTrips", "utilization", "speed", "lastUpdated",
    "type", "model", "amenities", "busId"
}


def public_bus(data):
    return {key: value for key, value in data.items() if key in PUBLIC_BUS_FIELDS}


@router.get("/drivers/assigned-bus")
def assigned_bus(driver: dict = Depends(require_driver)):
    for field in ("driverId", "driver_id"):
        docs = firestore_db.collection("buses").where(field, "==", driver["id"]).stream()
        for doc in docs:
            bus = doc.to_dict()
            if (bus.get("driverId") or bus.get("driver_id")) == driver["id"]:
                return public_bus(bus) | {"id": doc.id}
    raise HTTPException(404, "No assigned bus")


@router.get("/admin/buses", dependencies=[Depends(require_admin)])
def admin_buses():
    result = []
    for doc in firestore_db.collection("buses").stream():
        bus = doc.to_dict()
        result.append(public_bus(bus) | {"id": doc.id, "driverId": bus.get("driverId") or bus.get("driver_id")})
    return result


@router.get("/buses/{bus_id}")
def get_bus_by_id(bus_id: str):
    """
    Retrieve a single bus by its ID.
    Args:
        bus_id (str): Bus ID to fetch.
    Returns:
        dict: Bus data if found.
    """
    doc_ref = firestore_db.collection('buses').document(bus_id)
    doc = doc_ref.get()
    if not doc.exists:
        raise HTTPException(status_code=404, detail="Bus not found")
    bus = doc.to_dict()
    bus['id'] = doc.id
    return public_bus(bus)

@router.get("/buses")
def get_buses(
    limit: int = Query(default=BUSES_DEFAULT_LIMIT, ge=1, le=BUSES_MAX_LIMIT),
    cursor: Optional[str] = Query(default=None),
    status: Optional[str] = Query(default=None),
    route_id: Optional[str] = Query(default=None),
):
    """
    Retrieve all buses from the database.
    Returns:
        list: List of bus dicts.
    """
    started = time.perf_counter()
    cache_key = f"limit={limit}|cursor={cursor or ''}|status={status or ''}|route_id={route_id or ''}"
    now = time.time()
    cached_payload = _buses_cache.get("payload", {})
    cached_key = _buses_cache.get("key")
    cached_expiry = float(_buses_cache.get("expires_at", 0.0) or 0.0)

    if cached_payload and cached_key == cache_key and now < cached_expiry:
        _buses_cache_stats["hits"] += 1
        total = _buses_cache_stats["hits"] + _buses_cache_stats["misses"]
        hit_rate = (_buses_cache_stats["hits"] / total) if total else 0.0
        logger.info("[BUSES] cache_hit key=%s count=%s hit_rate=%.2f duration_ms=%.2f", cache_key, cached_payload.get("count_returned", 0), hit_rate, (time.perf_counter() - started) * 1000)
        return cached_payload

    _buses_cache_stats["misses"] += 1
    buses_ref = firestore_db.collection('buses')
    if status:
        buses_ref = buses_ref.where('status', '==', status)
    if route_id:
        buses_ref = buses_ref.where('routeIds', 'array_contains', route_id)
    if cursor:
        buses_ref = buses_ref.order_by('__name__')
        cursor_doc = firestore_db.collection('buses').document(cursor).get()
        if cursor_doc.exists:
            buses_ref = buses_ref.start_after(cursor_doc)
    buses_docs = list(buses_ref.limit(limit + 1).stream())
    buses = []
    for doc in buses_docs[:limit]:
        d = doc.to_dict()
        d['id'] = doc.id
        buses.append(public_bus(d))

    has_more = len(buses_docs) > limit
    next_cursor = buses[-1]['id'] if has_more and buses else None
    payload = {
        "items": buses,
        "count_returned": len(buses),
        "limit_applied": limit,
        "next_cursor": next_cursor,
    }

    _buses_cache["payload"] = payload
    _buses_cache["expires_at"] = now + BUSES_CACHE_TTL_SECONDS
    _buses_cache["key"] = cache_key

    total = _buses_cache_stats["hits"] + _buses_cache_stats["misses"]
    hit_rate = (_buses_cache_stats["hits"] / total) if total else 0.0
    logger.info("[BUSES] cache_miss key=%s fetched=%s next_cursor=%s hit_rate=%.2f duration_ms=%.2f", cache_key, len(buses), next_cursor, hit_rate, (time.perf_counter() - started) * 1000)
    return payload

@router.post("/buses", dependencies=[Depends(require_admin)])
def add_bus(bus: dict):
    """
    Add a new bus to the database and notify admin.
    Args:
        bus (dict): Bus fields.
    Returns:
        dict: Bus data with new ID.
    """
    doc_ref = firestore_db.collection('buses').document()
    doc_ref.set(bus)
    _invalidate_buses_cache()
    # Notify admin
    push_notification(
        title="New Bus Added",
        message=f"Bus added: {bus.get('number', doc_ref.id)}.",
        user_type="admin",
        extra={"event": "bus_added", "busId": doc_ref.id}
    )
    return {"id": doc_ref.id, **bus}

@router.delete("/buses/{bus_id}", dependencies=[Depends(require_admin)])
def delete_bus(bus_id: str):
    """
    Delete a bus by ID and notify admin.
    Args:
        bus_id (str): Bus ID to delete.
    Returns:
        dict: Success status.
    """
    doc_ref = firestore_db.collection('buses').document(bus_id)
    if not doc_ref.get().exists:
        raise HTTPException(status_code=404, detail="Bus not found")
    doc_ref.delete()
    _invalidate_buses_cache()
    # Notify admin
    push_notification(
        title="Bus Deleted",
        message=f"Bus deleted: {bus_id}.",
        user_type="admin",
        extra={"event": "bus_deleted", "busId": bus_id}
    )
    return {"success": True}

@router.patch("/buses/{bus_id}", dependencies=[Depends(require_admin)])
def update_bus(bus_id: str, bus: dict):
    """
    Update a bus's fields and notify admin/users if status changes.
    Args:
        bus_id (str): Bus ID to update.
        bus (dict): Fields to update.
    Returns:
        dict: Updated bus data.
    """
    doc_ref = firestore_db.collection('buses').document(bus_id)
    previous = doc_ref.get()
    if not previous.exists:
        raise HTTPException(status_code=404, detail="Bus not found")
    doc_ref.update(bus)
    _invalidate_buses_cache()
    # Notify admin if bus status is changed
    if 'status' in bus and bus['status'] != previous.to_dict().get('status'):
        push_notification(
            title="Bus Status Updated",
            message=f"Bus {bus_id} status changed to {bus['status']}.",
            user_type="admin",
            extra={"event": "bus_status", "busId": bus_id, "status": bus['status']}
        )
        # Notify users if bus is delayed or cancelled
        if bus['status'] in ["delayed", "cancelled"]:
            push_notification(
                title=f"Bus {bus['status'].title()}",
                message=f"Bus {bus_id} is {bus['status']}.",
                user_type="user",
                extra={"event": "bus_status", "busId": bus_id, "status": bus['status']}
            )
    return {"id": bus_id, **bus}

@router.post("/buses/{bus_id}/assign-driver", dependencies=[Depends(require_admin)])
def assign_driver(bus_id: str, driver_id: str):
    """
    Assign a driver to a bus and notify the driver.
    Args:
        bus_id (str): Bus ID.
        driver_id (str): Driver's user ID.
    Returns:
        dict: Success status.
    """
    doc_ref = firestore_db.collection('buses').document(bus_id)
    if not doc_ref.get().exists:
        raise HTTPException(status_code=404, detail="Bus not found")
    doc_ref.update({"driverId": driver_id})
    _invalidate_buses_cache()
    # Notify driver
    push_notification(
        title="Bus Assignment",
        message=f"You have been assigned to bus {bus_id}.",
        user_type="driver",
        user_id=driver_id,
        extra={"event": "bus_assign", "busId": bus_id, "driverId": driver_id}
    )
    return {"success": True}

@router.post("/buses/{bus_id}/assign-routes", dependencies=[Depends(require_admin)])
def assign_routes(bus_id: str, route_ids: List[str] = Body(..., embed=True)):
    """
    Assign one or more routes to a bus and notify admin.
    Args:
        bus_id (str): Bus ID.
        route_ids (List[str]): List of route IDs to assign.
    Returns:
        dict: Success status and updated route IDs.
    """
    doc_ref = firestore_db.collection('buses').document(bus_id)
    if not doc_ref.get().exists:
        raise HTTPException(status_code=404, detail="Bus not found")
    bus_data = doc_ref.get().to_dict() or {}
    current_route_ids = set(bus_data.get("routeIds", []))
    new_route_ids = set(route_ids)
    updated_route_ids = list(current_route_ids.union(new_route_ids))
    doc_ref.update({"routeIds": updated_route_ids})
    _invalidate_buses_cache()
    # Notify admin
    push_notification(
        title="Bus Routes Assigned",
        message=f"Bus {bus_id} assigned to routes: {', '.join(updated_route_ids)}.",
        user_type="admin",
        extra={"event": "bus_routes_assign", "busId": bus_id, "routeIds": updated_route_ids}
    )
    return {"success": True, "routeIds": updated_route_ids}

@router.post("/buses/{bus_id}/change-status", dependencies=[Depends(require_admin)])
def change_status(bus_id: str, status: str):
    update_bus(bus_id, {"status": status})
    return {"success": True}
