
from fastapi import APIRouter, WebSocket, WebSocketDisconnect
import asyncio
from starlette.concurrency import run_in_threadpool
from typing import Dict, List
from app.firebase import firestore_db
import logging

router = APIRouter()
logger = logging.getLogger(__name__)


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
        connections = self.active_connections.get(bus_id, [])
        if websocket in connections:
            connections.remove(websocket)
            if not connections:
                self.active_connections.pop(bus_id)

    async def broadcast(self, bus_id: str, data: dict):
        connections = tuple(self.active_connections.get(bus_id, []))
        await asyncio.gather(*(self._send(bus_id, connection, data) for connection in connections))

    async def _send(self, bus_id: str, connection: WebSocket, data: dict):
        try:
            await asyncio.wait_for(connection.send_json(data), timeout=2)
        except (OSError, RuntimeError, WebSocketDisconnect, TimeoutError):
            self.disconnect(bus_id, connection)
            try:
                await asyncio.wait_for(connection.close(code=1011), timeout=2)
            except (OSError, RuntimeError, WebSocketDisconnect, TimeoutError):
                pass

manager = ConnectionManager()


@router.websocket("/ws/bus-location/{bus_id}")
async def bus_location_ws(websocket: WebSocket, bus_id: str):
    canonical_bus_id = await run_in_threadpool(_resolve_bus_doc_id, bus_id)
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
    try:
        # Passenger subscriptions are receive-only. Drivers publish over HTTP.
        await websocket.receive_text()
        await websocket.close(code=1008, reason="Read-only subscription")
    except WebSocketDisconnect:
        pass
    finally:
        manager.disconnect(canonical_bus_id, websocket)
