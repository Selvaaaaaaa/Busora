from fastapi import APIRouter, HTTPException

from app.firebase import realtime_db

router = APIRouter()

@router.get("/bus-locations-realtime")
def get_bus_locations_realtime():
    locations_ref = realtime_db.child('bus_locations')
    locations_data = locations_ref.get()
    if not locations_data:
        return []
    # locations_data is a dict of bus_id: {...locationData...}
    buses = []
    for bus_id, loc in locations_data.items():
        loc['bus_id'] = bus_id
        loc['id'] = bus_id
        buses.append(loc)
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
        'timestamp': location.get('timestamp'),
        'driver_id': location.get('driver_id'),
    }
