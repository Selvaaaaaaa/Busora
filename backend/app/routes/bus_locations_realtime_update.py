from fastapi import APIRouter, HTTPException, Body, Depends, Query
from app.firebase import realtime_db, firestore_db
from pydantic import BaseModel
from typing import Optional
from app.routes.bus_location_ws import manager
from datetime import datetime
import logging

router = APIRouter()
logger = logging.getLogger(__name__)

class LocationUpdateRequest(BaseModel):
    bus_id: str
    latitude: float
    longitude: float
    speed: float  # Now required
    timestamp: Optional[int | str] = None
    driver_id: str


class BusLocationsUpsertRequest(BaseModel):
    bus_id: str
    latitude: float
    longitude: float
    speed: float
    timestamp: Optional[int | str] = None


def _normalize_timestamp_millis(timestamp: Optional[int | str]) -> int:
    if timestamp is None:
        return int(datetime.utcnow().timestamp() * 1000)

    if isinstance(timestamp, (int, float)):
        value = int(timestamp)
        return value * 1000 if abs(value) < 100_000_000_000 else value

    text = str(timestamp).strip()
    if not text:
        return int(datetime.utcnow().timestamp() * 1000)

    if text.isdigit():
        value = int(text)
        return value * 1000 if abs(value) < 100_000_000_000 else value

    try:
        parsed = datetime.fromisoformat(text.replace('Z', '+00:00'))
        return int(parsed.timestamp() * 1000)
    except ValueError:
        return int(datetime.utcnow().timestamp() * 1000)


def _build_location_data(latitude: float, longitude: float, speed: float, timestamp: Optional[int | str], driver_id: Optional[str] = None):
    loc_data = {
        'latitude': latitude,
        'longitude': longitude,
        'speed': speed,
        'timestamp': _normalize_timestamp_millis(timestamp),
    }
    if driver_id:
        loc_data['driver_id'] = driver_id
    return loc_data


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
async def update_bus_location(data: LocationUpdateRequest):
    """
    Update the real-time location and speed of a bus. Only the assigned driver can update.
    Speed is now required and must be sent by the driver app (from Android GPS).
    """
    logger.info(
        "[BUS-LOCATION] received update bus_id=%s driver_id=%s lat=%s lon=%s speed=%s ts=%s",
        data.bus_id,
        data.driver_id,
        data.latitude,
        data.longitude,
        data.speed,
        data.timestamp,
    )

    canonical_bus_id = _resolve_bus_doc_id(data.bus_id)
    if canonical_bus_id is None:
        raise HTTPException(status_code=404, detail="Bus not found")

    if canonical_bus_id != data.bus_id:
        logger.warning(
            "[BUS-LOCATION] canonicalized bus identifier raw=%s -> bus_id=%s",
            data.bus_id,
            canonical_bus_id,
        )

    bus_ref = firestore_db.collection('buses').document(canonical_bus_id)
    bus_doc = bus_ref.get()
    bus = bus_doc.to_dict()
    assigned_driver = bus.get('driverId') or bus.get('driver_id')
    if not assigned_driver or assigned_driver != data.driver_id:
        raise HTTPException(status_code=403, detail="You are not assigned to this bus")
    if data.speed is None:
        raise HTTPException(status_code=400, detail="Speed is required and must be sent from the app.")
    loc_data = _build_location_data(
        latitude=data.latitude,
        longitude=data.longitude,
        speed=data.speed,
        timestamp=data.timestamp,
        driver_id=data.driver_id,
    )
    realtime_db.child('bus_locations').child(canonical_bus_id).set(loc_data)
    logger.info("[BUS-LOCATION] stored update bus_id=%s", canonical_bus_id)

    # Broadcast to all websocket clients for this bus
    await manager.broadcast(
        canonical_bus_id,
        {
            "latitude": data.latitude,
            "longitude": data.longitude,
            "speed": data.speed,
            "timestamp": loc_data["timestamp"]
        }
    )
    return {"success": True, "bus_id": canonical_bus_id, "location": loc_data}


@router.post("/bus-location")
async def update_bus_location_alias(data: LocationUpdateRequest):
    """Canonical alias for location updates used by mobile clients."""
    return await update_bus_location(data)


@router.post("/bus-locations")
async def upsert_bus_location(data: BusLocationsUpsertRequest):
    """Upsert last-known location for a bus."""
    logger.info(
        "[BUS-LOCATION] received upsert bus_id=%s lat=%s lon=%s speed=%s ts=%s",
        data.bus_id,
        data.latitude,
        data.longitude,
        data.speed,
        data.timestamp,
    )
    canonical_bus_id = _resolve_bus_doc_id(data.bus_id)
    if canonical_bus_id is None:
        raise HTTPException(status_code=404, detail="Bus not found")

    if canonical_bus_id != data.bus_id:
        logger.warning(
            "[BUS-LOCATION] canonicalized upsert identifier raw=%s -> bus_id=%s",
            data.bus_id,
            canonical_bus_id,
        )

    loc_data = _build_location_data(
        latitude=data.latitude,
        longitude=data.longitude,
        speed=data.speed,
        timestamp=data.timestamp,
    )
    realtime_db.child('bus_locations').child(canonical_bus_id).set(loc_data)
    logger.info("[BUS-LOCATION] stored upsert bus_id=%s", canonical_bus_id)
    await manager.broadcast(
        canonical_bus_id,
        {
            "latitude": data.latitude,
            "longitude": data.longitude,
            "speed": data.speed,
            "timestamp": loc_data["timestamp"],
        }
    )
    return {"success": True, "bus_id": canonical_bus_id, "location": loc_data}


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
                "driver_id": loc.get('driver_id'),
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
        "driver_id": location.get('driver_id'),
        "id": bus_id,
    }
