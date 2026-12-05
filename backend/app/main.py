from contextlib import asynccontextmanager

from fastapi import FastAPI
from sqlmodel import Session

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


@app.get("/")
def root():
    return {"service": settings.app_name, "status": "ok"}


@app.get("/health")
def health():
    return {"status": "healthy"}
