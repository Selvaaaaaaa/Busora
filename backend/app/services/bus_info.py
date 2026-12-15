# Service to get ETA and next stop for a bus number
from app.firebase import firestore_db, realtime_db
import math

def haversine(lat1, lon1, lat2, lon2):
    R = 6371  # km
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    delta_phi = math.radians(lat2 - lat1)
    delta_lambda = math.radians(lon2 - lon1)
    a = math.sin(delta_phi/2)**2 + math.cos(phi1) * math.cos(phi2) * math.sin(delta_lambda/2)**2
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1-a))
    return R * c

def get_eta_and_next_stop_for_bus(bus_number: str):
    buses = firestore_db.collection('buses')
    for field in ('busNumber', 'number'):
        doc = next(iter(buses.where(field, '==', bus_number).limit(1).stream()), None)
        if doc:
            break
    if not doc:
        return None
    bus = doc.to_dict()
    route_id = next(iter(bus.get('routeIds') or []), bus.get('route'))
    location = realtime_db.child('bus_locations').child(doc.id).get()
    if not route_id or not location:
        return None
    route = firestore_db.collection('routes').document(route_id).get().to_dict() or {}
    bus_lat, bus_lon = location.get('latitude'), location.get('longitude')
    if None in (bus_lat, bus_lon):
        return None
    stops = [s for s in route.get('stops') or [] if isinstance(s, dict)
             and s.get('latitude') is not None and s.get('longitude') is not None]
    end = {'name': route.get('end_location_name') or 'Destination',
           'latitude': route.get('end_latitude'), 'longitude': route.get('end_longitude')}
    if None not in (end['latitude'], end['longitude']):
        stops.append(end)
    if not stops:
        return None

    def distance(stop):
        return haversine(bus_lat, bus_lon, stop['latitude'], stop['longitude'])

    nearest = min(range(len(stops)), key=lambda i: distance(stops[i]))
    if distance(stops[nearest]) < 0.1 and nearest + 1 < len(stops):
        nearest += 1
    next_stop_name = stops[nearest].get('name', '-')
    speed = (location.get('speed') or 0) * 3.6 or route.get('speed_limit')
    eta = round(distance(stops[nearest]) / speed * 60) if speed and speed > 0 else None

    # Reverse geocode current location
    import requests
    try:
        url = f"https://nominatim.openstreetmap.org/reverse?format=json&lat={bus_lat}&lon={bus_lon}&accept-language=en"
        headers = {"User-Agent": "Busora/1.0 (busora.app@gmail.com)"}
        resp = requests.get(url, headers=headers, timeout=5)
        resp.raise_for_status()
        data = resp.json()
        address = data.get('display_name', f"{bus_lat},{bus_lon}")
    except Exception:
        address = f"{bus_lat},{bus_lon}"

    return {
        "bus_number": bus_number,
        "current_location": address,
        "eta": eta,
        "next_stop": next_stop_name
    }

