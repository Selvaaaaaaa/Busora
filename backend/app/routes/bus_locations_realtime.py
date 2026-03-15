from datetime import datetime

from fastapi import APIRouter, HTTPException

from app.firebase import realtime_db

router = APIRouter()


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
def get_bus_locations_realtime():
    locations_ref = realtime_db.child('bus_locations')
    locations_data = locations_ref.get()
    if not locations_data:
        return []
    # locations_data is a dict of bus_id: {...locationData...}
    buses = []
    for bus_id, loc in locations_data.items():
        buses.append({
            'bus_id': bus_id,
            'id': bus_id,
            'latitude': loc.get('latitude'),
            'longitude': loc.get('longitude'),
            'speed': loc.get('speed'),
            'timestamp': _normalize_timestamp_millis(loc.get('timestamp')),
            'driver_id': loc.get('driver_id'),
        })
    return buses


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
