from fastapi import APIRouter, Depends, HTTPException

from sqlmodel import Session

from ..db.DB_Handler import db
from ..db.session import get_session


# user based API as preparation for auth
router = APIRouter(prefix="/api/announcer", tags=["announcer"])


@router.get("/tables")
def active_table_rosters(session: Session = Depends(get_session)):
    active = db.exam.get_active(session)
    if active is None:
        raise HTTPException(status_code=404, detail="No active exam")

    rosters: dict[int, list[dict]] = {}
    rows = db.participant.get_by_exam(session, active.id)
    for participant, student in rows:
        if not participant.is_present or participant.table_number is None:
            continue
        tasks = db.score.get_for_participant(session, participant.id)
        rosters.setdefault(participant.table_number, []).append(
            {
                "participant": participant,
                "student": student,
                "tasks": tasks,
            }
        )
    return [
        {"table_number": table_number, "participants": participants}
        for table_number, participants in sorted(rosters.items())
    ]
