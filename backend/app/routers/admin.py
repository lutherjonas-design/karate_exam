from fastapi import APIRouter, Depends, HTTPException, Response

from sqlmodel import Session

from ..db.DB_Handler import db
from ..db.session import get_session
from ..models.exam import ExamCreate
from ..models.exam_group import ExamGroupCreate
from ..models.exam_program import ExamProgramCreate


# user based API as preparation for auth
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


@router.get("/exams/{exam_id}/groups")
def list_exam_groups(exam_id: int, session: Session = Depends(get_session)):
    return db.exam_group.get_by_exam(session, exam_id)


@router.post("/exams/{exam_id}/groups")
def create_exam_group(
    exam_id: int,
    data: ExamGroupCreate,
    session: Session = Depends(get_session),
):
    if data.exam_id != exam_id:
        raise HTTPException(status_code=400, detail="Group must belong to the requested exam")
    return db.exam_group.add(session, data)


@router.delete("/exams/{exam_id}/groups/{group_id}", status_code=204)
def delete_exam_group(
    exam_id: int,
    group_id: int,
    session: Session = Depends(get_session),
) -> Response:
    group = db.exam_group.get_by_id(session, group_id)
    if group is None or group.exam_id != exam_id:
        raise HTTPException(status_code=404, detail="Group not found for exam")

    try:
        deleted = db.exam_group.delete(session, group_id)
    except ValueError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    if not deleted:
        raise HTTPException(status_code=404, detail="Group not found")
    return Response(status_code=204)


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
