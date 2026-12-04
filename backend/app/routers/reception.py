from fastapi import APIRouter, Depends, HTTPException, Query

from sqlmodel import Session

from ..db.DB_Handler import db
from ..db.session import get_session
from ..enums import BeltIntEnum, BeltStrEnum
from ..models.participant import ParticipantCreate
from ..models.student import StudentCreate


router = APIRouter(prefix="/api/reception", tags=["reception"])


@router.get("/students")
def search_or_list_students(
    name: str | None = Query(default=None),
    session: Session = Depends(get_session),
):
    if name:
        return db.student.search_by_name(session, name)
    return db.student.get_all(session)


@router.post("/participants")
def register_participant(
    data: ParticipantCreate,
    session: Session = Depends(get_session),
):
    active = db.exam.get_active(session)
    if active is None:
        raise HTTPException(status_code=404, detail="No active exam")
    if data.exam_id != active.id:
        raise HTTPException(status_code=400, detail="Participant must belong to the active exam")
    return db.participant.add(session, data)


class WalkInRequest(StudentCreate):
    exam_id: int
    group_id: int
    target_belt: BeltStrEnum | BeltIntEnum
    table_number: int | None = None
    is_present: bool = True
    passed: bool | None = None
    certificate_printed: bool = False


@router.post("/walk-ins")
def register_walk_in(
    data: WalkInRequest,
    session: Session = Depends(get_session),
):
    active = db.exam.get_active(session)
    if active is None:
        raise HTTPException(status_code=404, detail="No active exam")
    if data.exam_id != active.id:
        raise HTTPException(status_code=400, detail="Walk-in must belong to the active exam")

    student_data = {
        "first_name": data.first_name,
        "last_name": data.last_name,
    }
    participant_data = {
        "exam_id": data.exam_id,
        "group_id": data.group_id,
        "target_belt": data.target_belt,
        "table_number": data.table_number,
        "is_present": data.is_present,
        "passed": data.passed,
        "certificate_printed": data.certificate_printed,
    }
    return db.participant.add_walk_in(session, student_data, participant_data)


@router.patch("/participants/{participant_id}/present")
def toggle_present(
    participant_id: int,
    is_present: bool,
    session: Session = Depends(get_session),
):
    result = db.participant.set_present(session, participant_id, is_present)
    if result is None:
        raise HTTPException(status_code=404, detail="Participant not found")
    return result


@router.get("/certificates")
def list_certificates(session: Session = Depends(get_session)):
    active = db.exam.get_active(session)
    if active is None:
        raise HTTPException(status_code=404, detail="No active exam")
    return [
        {"participant": participant, "student": student}
        for participant, student in db.participant.get_passed_for_certificates(
            session, active.id
        )
    ]


@router.post("/participants/{participant_id}/certificate-printed")
def mark_certificate_printed(
    participant_id: int,
    session: Session = Depends(get_session),
):
    result = db.participant.set_certificate_printed(session, participant_id)
    if result is None:
        raise HTTPException(status_code=404, detail="Participant not found")
    return result
