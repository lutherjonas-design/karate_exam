from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlmodel import Session

from ..db.DB_Handler import db
from ..db.session import get_session


# user based API as preparation for auth
router = APIRouter(prefix="/api/director", tags=["director"])


class TableAssignRequest(BaseModel):
    table_number: int | None


@router.get("/exam-groups")
def view_exam_groups(session: Session = Depends(get_session)):
    active = db.exam.get_active(session)
    if active is None:
        raise HTTPException(status_code=404, detail="No active exam")

    return {
        "exam": active,
        "groups": db.exam_group.get_by_exam(session, active.id),
    }


@router.get("/active-participants")
def view_active_participants(session: Session = Depends(get_session)):
    active = db.exam.get_active(session)
    if active is None:
        raise HTTPException(status_code=404, detail="No active exam")

    groups = db.exam_group.get_by_exam(session, active.id)
    active_group = next((g for g in groups if g.status == "active"), None)
    if active_group is None:
        return []

    return [
        {"participant": participant, "student": student}
        for participant, student in db.participant.get_by_exam(session, active.id)
        if participant.group_id == active_group.id
    ]


@router.patch("/participants/{participant_id}/table")
def assign_table(
    participant_id: int,
    data: TableAssignRequest,
    session: Session = Depends(get_session),
):
    result = db.participant.assign_table(session, participant_id, data.table_number)
    if result is None:
        raise HTTPException(status_code=404, detail="Participant not found")
    return result


@router.post("/groups/{group_id}/lock")
def lock_group(group_id: int, session: Session = Depends(get_session)):
    result = db.exam_group.set_status(session, group_id, "locked")
    if result is None:
        raise HTTPException(status_code=404, detail="Group not found")
    db.score.init_missing_for_group(session, group_id)
    return result


@router.post("/groups/{group_id}/active")
def active_group(group_id: int, session: Session = Depends(get_session)):
    result = db.exam_group.set_active(session, group_id)
    if result is None:
        raise HTTPException(status_code=404, detail="Group not found or not in active exam")
    db.score.init_missing_for_group(session, group_id)
    return result


@router.post("/groups/{group_id}/unlock")
def unlock_group(group_id: int, session: Session = Depends(get_session)):
    result = db.exam_group.set_status(session, group_id, "open")
    if result is None:
        raise HTTPException(status_code=404, detail="Group not found")
    return result


@router.post("/groups/{group_id}/sync-scores")
def sync_scores(group_id: int, session: Session = Depends(get_session)):
    return db.score.init_missing_for_group(session, group_id)
