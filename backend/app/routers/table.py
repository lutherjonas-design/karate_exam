from fastapi import APIRouter, Depends, HTTPException

from sqlmodel import Session

from ..db.DB_Handler import db
from ..db.session import get_session


# user based API as preparation for auth
router = APIRouter(prefix="/api/table", tags=["table"])


@router.get("/{table_number}")
def get_table_roster(
    table_number: int,
    session: Session = Depends(get_session),
):
    exam = db.exam.get_active(session)

    if exam is None:
        raise HTTPException(status_code=404, detail="No active exam")

    group = db.exam_group.get_active(session, exam.id)

    if group is None:
            raise HTTPException(status_code=404, detail="No active Group")
    
    roster = []
    rows = db.participant.get_by_table(session, exam.id, group.id, table_number)
    for participant, student in rows:
        if not participant.is_present:
            continue
        tasks = db.score.get_for_participant(session, participant.id)
        roster.append(
            {
                "participant": participant,
                "student": student,
                "tasks": tasks,
            }
        )
    return roster


@router.patch("/scores/{score_id}")
def update_score(
    score_id: int,
    points: float | None = None,
    session: Session = Depends(get_session),
):
    try:
        result = db.score.update(session, score_id, points)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    if result is None:
        raise HTTPException(status_code=404, detail="Score not found")
    return result


@router.patch("/participants/{participant_id}/passed")
def set_passed(
    participant_id: int,
    passed: bool | None,
    session: Session = Depends(get_session),
):
    result = db.participant.set_passed(session, participant_id, passed)
    if result is None:
        raise HTTPException(status_code=404, detail="Participant not found")
    return result
