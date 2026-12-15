from fastapi import APIRouter, HTTPException, Body, Depends, Query
from app.firebase import realtime_db, firestore_db
from pydantic import Field
from typing import Optional
from app.routes.bus_location_ws import manager
from app.utils.permissions import check_owner, require_bus_assignment, require_driver
from starlette.concurrency import run_in_threadpool
from app.services.location import LocationFix, store_location
import logging

router = APIRouter()
logger = logging.getLogger(__name__)

class BusLocationsUpsertRequest(LocationFix):
    speed: float = Field(ge=0, allow_inf_nan=False)


class LocationUpdateRequest(BusLocationsUpsertRequest):
    driver_id: str


def _resolve_bus_doc_id(bus_identifier: str) -> Optional[str]:
    candidate = str(bus_identifier or '').strip()
    if not candidate:
        return None

    direct_ref = firestore_db.collection('buses').document(candidate)
    if direct_ref.get().exists:
        return candidate

    for field in ('busNumber', 'number'):
        matches = list(
            firestore_db.collection('buses').where(field, '==', candidate).limit(1).stream()
        )
        if matches:
            return matches[0].id

    return None

@router.post("/bus-locations-realtime/update")
async def update_bus_location(data: LocationUpdateRequest, driver: dict = Depends(require_driver)):
    """
    Update the real-time location and speed of a bus. Only the assigned driver can update.
    Speed is now required and must be sent by the driver app (from Android GPS).
    """
    check_owner(driver, data.driver_id)
    canonical_bus_id = _resolve_bus_doc_id(data.bus_id)
    if canonical_bus_id is None:
        raise HTTPException(status_code=404, detail="Bus not found")

    if canonical_bus_id != data.bus_id:
        logger.warning(
            "[BUS-LOCATION] canonicalized bus identifier raw=%s -> bus_id=%s",
            data.bus_id,
            canonical_bus_id,
        )

    require_bus_assignment(canonical_bus_id, driver)
    loc_data = {"latitude": data.latitude, "longitude": data.longitude, "speed": data.speed, "driver_id": driver["id"]}
    accepted = await run_in_threadpool(store_location, canonical_bus_id, loc_data, data.timestamp)
    if accepted:
        await manager.broadcast(canonical_bus_id, {key: value for key, value in loc_data.items() if key != "driver_id"})
    return {"success": accepted, "accepted": accepted, "bus_id": canonical_bus_id, "location": loc_data}


@router.post("/bus-location")
async def update_bus_location_alias(data: LocationUpdateRequest, driver: dict = Depends(require_driver)):
    """Canonical alias for location updates used by mobile clients."""
    return await update_bus_location(data, driver)


@router.post("/bus-locations")
async def upsert_bus_location(data: BusLocationsUpsertRequest, driver: dict = Depends(require_driver)):
    """Upsert last-known location for a bus."""
    canonical_bus_id = _resolve_bus_doc_id(data.bus_id)
    if canonical_bus_id is None:
        raise HTTPException(status_code=404, detail="Bus not found")

    if canonical_bus_id != data.bus_id:
        logger.warning(
            "[BUS-LOCATION] canonicalized upsert identifier raw=%s -> bus_id=%s",
            data.bus_id,
            canonical_bus_id,
        )

    require_bus_assignment(canonical_bus_id, driver)
    loc_data = {"latitude": data.latitude, "longitude": data.longitude, "speed": data.speed}
    accepted = await run_in_threadpool(store_location, canonical_bus_id, loc_data, data.timestamp)
    if accepted:
        await manager.broadcast(canonical_bus_id, loc_data)
    return {"success": accepted, "accepted": accepted, "bus_id": canonical_bus_id, "location": loc_data}


@router.get("/bus-locations")
def get_bus_locations(limit: int = Query(default=100, ge=1, le=500), offset: int = Query(default=0, ge=0)):
    """Return last-known location for all buses."""
    locations_data = realtime_db.child('bus_locations').get() or {}
    buses = []
    for bus_id, loc in sorted(locations_data.items(), key=lambda item: item[0]):
        buses.append(
            {
                "bus_id": bus_id,
                "latitude": loc.get('latitude'),
                "longitude": loc.get('longitude'),
                "speed": loc.get('speed'),
                "timestamp": loc.get('timestamp'),
                "id": bus_id,
            }
        )
    return buses[offset:offset + limit]


@router.get("/bus-locations/{bus_id}")
def get_bus_location(bus_id: str):
    """Return last-known location for a single bus."""
    location = realtime_db.child('bus_locations').child(bus_id).get()
    if not location:
        raise HTTPException(status_code=404, detail="Bus location not found")
    return {
        "bus_id": bus_id,
        "latitude": location.get('latitude'),
        "longitude": location.get('longitude'),
        "speed": location.get('speed'),
        "timestamp": location.get('timestamp'),
        "id": bus_id,
    }
