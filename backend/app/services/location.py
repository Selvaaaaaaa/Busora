import math
from datetime import datetime, timezone

from fastapi import HTTPException
from pydantic import BaseModel, Field

from app.firebase import realtime_db


class LocationFix(BaseModel):
    bus_id: str
    latitude: float = Field(ge=-90, le=90, allow_inf_nan=False)
    longitude: float = Field(ge=-180, le=180, allow_inf_nan=False)
    timestamp: int | str | None = None


def timestamp_millis(value: int | str) -> int:
    if isinstance(value, int) or value.strip().isdigit():
        numeric = int(value)
        return numeric * 1000 if abs(numeric) < 100_000_000_000 else numeric
    parsed = datetime.fromisoformat(value.strip().replace("Z", "+00:00"))
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=timezone.utc)
    return math.floor(parsed.timestamp() * 1000)


def store_location(bus_id: str, location: dict, timestamp: int | str | None) -> bool:
    now = timestamp_millis(datetime.now(timezone.utc).isoformat())
    try:
        fix_time = now if timestamp is None else timestamp_millis(timestamp)
    except (ValueError, OverflowError, OSError) as exc:
        raise HTTPException(422, "Invalid location timestamp") from exc
    if not 0 < fix_time <= now + 60_000:
        raise HTTPException(422, "Location timestamp out of range")
    location["timestamp"] = fix_time
    accepted = False

    def keep_newest(previous):
        nonlocal accepted
        try:
            previous_time = timestamp_millis(previous["timestamp"]) if previous else 0
        except (TypeError, AttributeError, KeyError, ValueError, OverflowError, OSError):
            previous_time = 0
        accepted = fix_time > previous_time
        return location if accepted else previous

    realtime_db.child("bus_locations").child(bus_id).transaction(keep_newest)
    return accepted
