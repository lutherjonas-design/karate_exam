from fastapi import APIRouter, Depends

from sqlmodel import Session

from ..db.DB_Handler import db
from ..db.session import get_session
from ..models.exam import ExamCreate
from ..models.exam_program import ExamProgramCreate


router = APIRouter(prefix="/api/admin", tags=["admin"])


@router.post("/exams")
def create_exam(data: ExamCreate, session: Session = Depends(get_session)):
    return db.exam.add(session, data)


@router.get("/exams")
def list_exams(session: Session = Depends(get_session)):
    return db.exam.get_all(session)


@router.post("/exams/{exam_id}/activate")
def activate_exam(exam_id: int, session: Session = Depends(get_session)):
    return db.exam.set_active(session, exam_id)


@router.post("/programs/bulk")
def bulk_upload_programs(
    items: list[ExamProgramCreate],
    session: Session = Depends(get_session),
):
    return db.exam_program.bulk_add(session, items)


@router.post("/programs/batch")
def batch_add_programs(
    items: list[ExamProgramCreate],
    session: Session = Depends(get_session),
):
    return db.exam_program.bulk_add(session, items)
