import requests
from fastapi import APIRouter, Query, HTTPException

router = APIRouter()

@router.get("/reverse-geocode")
def reverse_geocode(lat: float = Query(...), lon: float = Query(...)):
    try:
        url = f"https://nominatim.openstreetmap.org/reverse?format=json&lat={lat}&lon={lon}&accept-language=en"
        headers = {"User-Agent": "YatraOne/1.0 (contact@yatraone.com)"}
        resp = requests.get(url, headers=headers, timeout=5)
        resp.raise_for_status()
        return resp.json()
    except Exception as e:
        # Return a safe fallback to avoid breaking the UI on transient failures.
        return {
            "display_name": f"{lat}, {lon}",
            "address": {},
            "error": str(e)
        }
