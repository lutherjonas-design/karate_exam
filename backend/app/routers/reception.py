from fastapi import APIRouter, Depends, HTTPException, Query

from sqlmodel import Session

from ..db.DB_Handler import db
from ..db.session import get_session
from ..enums import BeltIntEnum, BeltStrEnum
from ..models.participant import ParticipantCheckInUpdate, ParticipantCreate
from ..models.student import StudentCreate
from ..models.exam_group import GroupStatus


router = APIRouter(prefix="/api/reception", tags=["reception"])

def ensure_participant_unlocked(session: Session, participant_id: int) -> None:
    participant = db.participant.get_by_id(session, participant_id)
    if participant is None:
        raise HTTPException(status_code=404, detail="Participant not found")

    if participant.group_id is None:
        return  # Unassigned participants are always editable by reception

    group = db.exam_group.get_by_id(session, participant.group_id)
    if group is not None and group.status != GroupStatus.OPEN:
        raise HTTPException(
            status_code=409,
            detail=f"Group '{group.name}' is {group.status.value} and cannot be modified at reception",
        )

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
    target_belt: BeltStrEnum | BeltIntEnum
    belt_length: int | None = None
    is_present: bool = True
    photo_allowed: bool = False
    paid: bool = False
    dkv_registered: bool = False
    pass_present: bool = False
    photo_permission: bool = False
    notes: str | None = None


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
        "target_belt": data.target_belt,
        "belt_length": data.belt_length,
        "is_present": data.is_present,
        "photo_allowed": data.photo_allowed,
        "paid": data.paid,
        "dkv_registered": data.dkv_registered,
        "pass_present": data.pass_present,
        "photo_permission": data.photo_permission,
        "notes": data.notes,
    }
    return db.participant.add_walk_in(session, student_data, participant_data)


@router.get("/groups")
def list_active_exam_groups(session: Session = Depends(get_session)):
    active = db.exam.get_active(session)
    if active is None:
        raise HTTPException(status_code=404, detail="No active exam")
    return db.exam_group.get_by_exam(session, active.id)


@router.get("/participants")
def list_active_exam_participants(session: Session = Depends(get_session)):
    active = db.exam.get_active(session)
    if active is None:
        raise HTTPException(status_code=404, detail="No active exam")
    return [
        {
            "participant": participant,
            "student": student,
            "group": {"name": group.name} if group is not None else None,
        }
        for participant, student, group in db.participant.get_reception_roster_by_exam(
            session, active.id
        )
    ]


@router.patch("/participants/{participant_id}/group")
def reassign_participant_group(
    participant_id: int,
    group_id: int,
    session: Session = Depends(get_session),
):
    active = db.exam.get_active(session)
    if active is None:
        raise HTTPException(status_code=404, detail="No active exam")
    ensure_participant_unlocked(session, participant_id)

    participant = db.participant.get_by_id(session, participant_id)
    if participant is None or participant.exam_id != active.id:
        raise HTTPException(status_code=404, detail="Participant not found in active exam")

    group = db.exam_group.get_by_id(session, group_id)
    if group is None or group.exam_id != active.id:
        raise HTTPException(status_code=404, detail="Group not found in active exam")
    if group.status != GroupStatus.OPEN:
        raise HTTPException(status_code=409, detail="Group is not open for reception updates")

    result = db.participant.assign_group(session, participant_id, group_id)
    if result is None:
        raise HTTPException(status_code=404, detail="Participant not found")
    return result


@router.patch("/participants/{participant_id}")
def update_participant_check_in(
    participant_id: int,
    data: ParticipantCheckInUpdate,
    session: Session = Depends(get_session),
):
    active = db.exam.get_active(session)
    if active is None:
        raise HTTPException(status_code=404, detail="No active exam")
    ensure_participant_unlocked(session, participant_id)

    participant = db.participant.get_by_id(session, participant_id)
    if participant is None or participant.exam_id != active.id:
        raise HTTPException(status_code=404, detail="Participant not found in active exam")

    result = db.participant.update_check_in_details(session, participant_id, data)
    if result is None:
        raise HTTPException(status_code=404, detail="Participant not found")
    return result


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


@router.post("/participants/{participant_id}/certificate-written")
def mark_certificate_written(
    participant_id: int,
    session: Session = Depends(get_session),
):
    result = db.participant.set_certificate_written(session, participant_id)
    if result is None:
        raise HTTPException(status_code=404, detail="Participant not found")
    return result
