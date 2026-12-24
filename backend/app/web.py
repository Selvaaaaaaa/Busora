"""Single-container entry point for the API and the React application."""

from pathlib import Path

from fastapi import HTTPException, Request
from starlette.exceptions import HTTPException as StarletteHTTPException
from starlette.staticfiles import StaticFiles

from app.main import app

web_files = StaticFiles(directory=Path(__file__).resolve().parents[1] / "web")


@app.api_route("/{path:path}", methods=["GET", "HEAD"], include_in_schema=False)
async def serve_frontend(path: str, request: Request):
    if path.split("/", 1)[0] in {"api", "ws"}:
        raise HTTPException(status_code=404)
    try:
        return await web_files.get_response(path or "index.html", request.scope)
    except StarletteHTTPException as exc:
        if (exc.status_code != 404 or Path(path).suffix
                or "text/html" not in request.headers.get("accept", "")):
            raise
        return await web_files.get_response("index.html", request.scope)
