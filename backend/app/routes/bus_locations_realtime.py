from datetime import datetime
import logging
import time

from fastapi import APIRouter, HTTPException, Query

from app.firebase import realtime_db

router = APIRouter()
logger = logging.getLogger(__name__)

BUS_LOCATIONS_DEFAULT_LIMIT = 100
BUS_LOCATIONS_MAX_LIMIT = 500


def _normalize_timestamp_millis(timestamp):
    if timestamp is None:
        return None

    if isinstance(timestamp, (int, float)):
        value = int(timestamp)
        return value * 1000 if abs(value) < 100_000_000_000 else value

    text = str(timestamp).strip()
    if not text:
        return None

    if text.isdigit():
        value = int(text)
        return value * 1000 if abs(value) < 100_000_000_000 else value

    try:
        parsed = datetime.fromisoformat(text.replace('Z', '+00:00'))
        return int(parsed.timestamp() * 1000)
    except ValueError:
        return None

@router.get("/bus-locations-realtime")
def get_bus_locations_realtime(
    limit: int = Query(default=BUS_LOCATIONS_DEFAULT_LIMIT, ge=1, le=BUS_LOCATIONS_MAX_LIMIT),
    offset: int = Query(default=0, ge=0),
    bus_ids: str = Query(default=''),
):
    started = time.perf_counter()
    buses = []
    requested_ids = [item.strip() for item in bus_ids.split(',') if item.strip()]

    if requested_ids:
        selected_ids = requested_ids[:limit]
        for bus_id in selected_ids:
            loc = realtime_db.child('bus_locations').child(bus_id).get()
            if not loc:
                continue
            buses.append({
                'bus_id': bus_id,
                'id': bus_id,
                'latitude': loc.get('latitude'),
                'longitude': loc.get('longitude'),
                'speed': loc.get('speed'),
                'timestamp': _normalize_timestamp_millis(loc.get('timestamp')),
                'driver_id': loc.get('driver_id'),
            })
        payload = {
            'items': buses,
            'count_returned': len(buses),
            'limit_applied': limit,
            'next_cursor': None,
        }
        logger.info(
            "[BUS-LOCATIONS-RTDB] list request bus_ids=%s requested=%s returned=%s duration_ms=%.2f",
            True,
            len(requested_ids),
            len(buses),
            (time.perf_counter() - started) * 1000,
        )
        return payload

    locations_ref = realtime_db.child('bus_locations')
    locations_data = locations_ref.get()
    if not locations_data:
        logger.info("[BUS-LOCATIONS-RTDB] list request bus_ids=%s limit=%s offset=%s returned=0 duration_ms=%.2f", False, limit, offset, (time.perf_counter() - started) * 1000)
        return {
            'items': [],
            'count_returned': 0,
            'limit_applied': limit,
            'next_cursor': None,
        }

    for bus_id, loc in sorted(locations_data.items(), key=lambda item: item[0]):
        buses.append({
            'bus_id': bus_id,
            'id': bus_id,
            'latitude': loc.get('latitude'),
            'longitude': loc.get('longitude'),
            'speed': loc.get('speed'),
            'timestamp': _normalize_timestamp_millis(loc.get('timestamp')),
            'driver_id': loc.get('driver_id'),
        })
    sliced = buses[offset:offset + limit]
    next_cursor = str(offset + len(sliced)) if (offset + len(sliced)) < len(buses) else None
    logger.info(
        "[BUS-LOCATIONS-RTDB] list request bus_ids=%s limit=%s offset=%s total=%s returned=%s duration_ms=%.2f",
        False,
        limit,
        offset,
        len(buses),
        len(sliced),
        (time.perf_counter() - started) * 1000,
    )
    return {
        'items': sliced,
        'count_returned': len(sliced),
        'limit_applied': limit,
        'next_cursor': next_cursor,
    }


@router.get("/bus-locations-realtime/{bus_id}")
def get_bus_location_realtime(bus_id: str):
    location = realtime_db.child('bus_locations').child(bus_id).get()
    if not location:
        raise HTTPException(status_code=404, detail="Bus location not found")

    return {
        'bus_id': bus_id,
        'id': bus_id,
        'latitude': location.get('latitude'),
        'longitude': location.get('longitude'),
        'speed': location.get('speed'),
        'timestamp': _normalize_timestamp_millis(location.get('timestamp')),
        'driver_id': location.get('driver_id'),
    }
