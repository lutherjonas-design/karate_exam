from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select

from ..db.session import get_session
from ..enums import BELT_INFO
from ..models.exam_program import ExamProgram
from ..db.seed import DIRECTION_LABELS,STANCE_LABELS
from ..db.DB_Handler import db

router = APIRouter(prefix="/api/info", tags=["info"])


@router.get("/belts")
def list_belts() -> list[dict]:
    return [{"int_value": rank.value, **info} for rank, info in BELT_INFO.items()]


@router.get("/stances")
def list_stances() -> dict[str, str]:
    return STANCE_LABELS


@router.get("/tables")
def list_tables(
    session: Session = Depends(get_session),
):
    active = db.exam.get_active(session)
    if active is None:
        raise HTTPException(status_code=404, detail="No active exam")
    group = db.exam_group.get_active(session, active.id)
    if group is None:
        raise HTTPException(status_code=404, detail="No active Group")
    
    return db.participant.get_unique_tables_active_group(session,active.id,group.id)


@router.get("/direction")
def list_direction() -> dict[str, str]:
    return DIRECTION_LABELS


@router.get("/exam-program", response_model=list[ExamProgram])
def list_exam_program(
    session: Session = Depends(get_session),
) -> list[ExamProgram]:
    statement = select(ExamProgram).order_by(ExamProgram.sort_order)
    return list(session.exec(statement).all())