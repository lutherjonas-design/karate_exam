from fastapi import APIRouter
from ..enums import BELT_INFO

router = APIRouter(prefix="/api/info", tags=["info"])

@router.get("/api/belts")
def list_belts() -> list[dict]:
    return [{"int_value": rank.value, **info} for rank, info in BELT_INFO.items()]