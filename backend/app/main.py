from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException
from sqlmodel import Session
from pathlib import Path
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from .config import settings
from .db.seed import seed_default_programs
from .db.session import init_db, engine
from .routers.admin import router as admin_router
from .routers.reception import router as reception_router
from .routers.director import router as director_router
from .routers.table import router as table_router
from .routers.announcer import router as announcer_router
from .routers.info import router as info_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    with Session(engine) as session:
        seed_default_programs(session,True)
    yield


app = FastAPI(title=settings.app_name, lifespan=lifespan)
app.include_router(admin_router)
app.include_router(reception_router)
app.include_router(director_router)
app.include_router(table_router)
app.include_router(announcer_router)
app.include_router(info_router)


FRONTEND_DIST = Path(__file__).resolve().parent / "built_frontend" / "dist"
if FRONTEND_DIST.exists():
    # Serve compiled JS/CSS assets (/assets/...)
    app.mount(
        "/assets", StaticFiles(directory=FRONTEND_DIST / "assets"), name="assets"
    )

    # Serve root files (like /logo.png) and fallback to index.html for React Router paths
    @app.get("/{full_path:path}", include_in_schema=False)
    def serve_spa(full_path: str):
        if full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="API route not found")
        file_path = FRONTEND_DIST / full_path
        if full_path and file_path.is_file():
            return FileResponse(file_path)
        return FileResponse(FRONTEND_DIST / "index.html")


@app.get("/")
def root():
    return {"service": settings.app_name, "status": "ok"}


@app.get("/health")
def health():
    return {"status": "healthy"}
