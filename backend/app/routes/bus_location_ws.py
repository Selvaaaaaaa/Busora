
from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from typing import Dict, List
import json
from app.firebase import realtime_db, firestore_db
from datetime import datetime
import logging

router = APIRouter()
logger = logging.getLogger(__name__)


def _normalize_timestamp_millis(timestamp):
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


def _resolve_bus_doc_id(bus_identifier: str) -> str | None:
    candidate = str(bus_identifier or '').strip()
    normalized = candidate.lower()

    if not candidate:
        logger.warning("[WS] resolve failed: empty bus identifier")
        return None

    direct_ref = firestore_db.collection('buses').document(candidate)
    if direct_ref.get().exists:
        logger.info("[WS] resolve success via doc id: raw=%s doc_id=%s", bus_identifier, candidate)
        return candidate

    attempted_values = []
    variant_candidates = [candidate]
    if candidate.upper() != candidate:
        variant_candidates.append(candidate.upper())
    if candidate.lower() != candidate:
        variant_candidates.append(candidate.lower())

    for field in ('busNumber', 'number'):
        for value in variant_candidates:
            attempted_values.append((field, value))
            matches = list(
                firestore_db.collection('buses').where(field, '==', value).limit(1).stream()
            )
            if matches:
                resolved = matches[0].id
                logger.info(
                    "[WS] resolve success via exact field match: raw=%s field=%s value=%s doc_id=%s",
                    bus_identifier,
                    field,
                    value,
                    resolved,
                )
                return resolved

    # Fallback: case-insensitive scan for trimmed busNumber/number.
    scanned = 0
    for doc in firestore_db.collection('buses').stream():
        scanned += 1
        payload = doc.to_dict() or {}
        bus_number = str(payload.get('busNumber') or '').strip().lower()
        number = str(payload.get('number') or '').strip().lower()
        if normalized and (bus_number == normalized or number == normalized):
            logger.info(
                "[WS] resolve success via normalized scan: raw=%s doc_id=%s scanned=%s",
                bus_identifier,
                doc.id,
                scanned,
            )
            return doc.id

    logger.warning(
        "[WS] resolve failed: raw=%s attempted=%s scanned=%s",
        bus_identifier,
        attempted_values,
        scanned,
    )
    return None

class ConnectionManager:
    def __init__(self):
        self.active_connections: Dict[str, List[WebSocket]] = {}

    async def connect(self, bus_id: str, websocket: WebSocket):
        await websocket.accept()
        if bus_id not in self.active_connections:
            self.active_connections[bus_id] = []
        self.active_connections[bus_id].append(websocket)

    def disconnect(self, bus_id: str, websocket: WebSocket):
        if bus_id in self.active_connections:
            self.active_connections[bus_id].remove(websocket)
            if not self.active_connections[bus_id]:
                del self.active_connections[bus_id]

    async def broadcast(self, bus_id: str, data: dict):
        if bus_id in self.active_connections:
            for connection in self.active_connections[bus_id]:
                await connection.send_json(data)

manager = ConnectionManager()


@router.websocket("/ws/bus-location/{bus_id}")
async def bus_location_ws(websocket: WebSocket, bus_id: str):
    canonical_bus_id = _resolve_bus_doc_id(bus_id)
    if canonical_bus_id is None:
        await websocket.close(code=1008, reason="Bus not found")
        return

    if canonical_bus_id != bus_id:
        logger.warning(
            "[WS] canonicalized bus identifier raw=%s -> bus_id=%s",
            bus_id,
            canonical_bus_id,
        )

    await manager.connect(canonical_bus_id, websocket)
    print(f"[WS] Connected: bus_id={canonical_bus_id}")
    try:
        while True:
            msg = await websocket.receive_text()
            print(f"[WS] Received from {canonical_bus_id}: {msg}")
            try:
                data = json.loads(msg)
                # Validate required fields
                lat = data.get('latitude')
                lon = data.get('longitude')
                speed = data.get('speed')
                driver_id = data.get('driver_id')
                timestamp = _normalize_timestamp_millis(data.get('timestamp'))
                if lat is None or lon is None or speed is None or driver_id is None:
                    print(f"[WS] Invalid data from {canonical_bus_id}: {data}")
                    continue  # skip invalid
                # Update Firebase Realtime DB
                loc_data = {
                    'latitude': lat,
                    'longitude': lon,
                    'driver_id': driver_id,
                    'speed': speed,
                    'timestamp': timestamp,
                }
                print(f"[WS] Updating Firebase for {canonical_bus_id}: {loc_data}")
                realtime_db.child('bus_locations').child(canonical_bus_id).set(loc_data)
                # Broadcast to all clients
                await manager.broadcast(canonical_bus_id, loc_data)
            except Exception as e:
                print(f"[WS] Error processing message for {canonical_bus_id}: {e}")
                continue
    except WebSocketDisconnect:
        print(f"[WS] Disconnected: bus_id={canonical_bus_id}")
        manager.disconnect(canonical_bus_id, websocket)