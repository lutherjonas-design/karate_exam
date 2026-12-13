from fastapi import APIRouter, Depends, HTTPException, Query

from sqlmodel import Session

from ..db.DB_Handler import db
from ..db.session import get_session
from ..enums import BeltIntEnum, BeltStrEnum
from ..models.participant import (
    Participant,
    ParticipantCreate,
    ParticipantUpdate,
)
from ..models.student import StudentCreate
from ..models.exam_group import GroupStatus


# user based API as preparation for auth
router = APIRouter(prefix="/api/reception", tags=["reception"])

def ensure_participant_unlocked(
    session: Session,
    participant_id: int,
    fields_to_update: set[str],
) -> Participant:
    participant = db.participant.get_by_id(session, participant_id)
    if participant is None:
        raise HTTPException(status_code=404, detail="Participant not found")

    if participant.group_id is None:
        return participant  # Unassigned participants are always editable by reception

    group = db.exam_group.get_by_id(session, participant.group_id)
    locked_fields = {"group_id", "target_belt", "is_present"}
    if (
        group is not None
        and group.status != GroupStatus.OPEN
        and fields_to_update.intersection(locked_fields)
    ):
        raise HTTPException(
            status_code=409,
            detail=(
                f"Group '{group.name}' is {group.status.value}; "
                "group_id, target_belt, and is_present cannot be modified at reception"
            ),
        )
    return participant

@router.get("/students")
def search_or_list_students(
    name: str | None = Query(default=None),
    session: Session = Depends(get_session),
):
    if name:
        return db.student.search_by_name(session, name)
    return db.student.get_all(session)


class ParticipantImport(ParticipantCreate):
    student_id: int | None = None
    exam_id: int | None = None
    first_name: str
    last_name: str


@router.post("/participants/import")
def import_participant(
    data: ParticipantImport,
    session: Session = Depends(get_session),
):
    active = db.exam.get_active(session)
    print(active)
    if active is None:
        raise HTTPException(status_code=404, detail="No active exam")

    # 1. Find existing student or create a new one
    student = db.student.get(session,data.first_name.strip(),data.last_name.strip())

    if not student:
        student = db.student.add(session,
            {"first_name":data.first_name.strip(), "last_name":data.last_name.strip()}
        )

    # 2. Build the standard ParticipantCreate object
    participant_data = ParticipantCreate(
        student_id=student.id,
        exam_id=active.id,
        target_belt=data.target_belt,
        belt_length=data.belt_length,
        is_present=data.is_present,
        photo_permission=data.photo_permission,
        paid=data.paid,
        dkv_registered=data.dkv_registered,
        pass_present=data.pass_present,
        notes=data.notes,
    )
    return db.participant.add(session, participant_data)


class WalkInRequest(StudentCreate):
    exam_id: int
    target_belt: BeltStrEnum | BeltIntEnum
    belt_length: int | None = None
    is_present: bool = True
    photo_permission: bool = False
    paid: bool = False
    dkv_registered: bool = False
    pass_present: bool = False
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
        "photo_permission": data.photo_permission,
        "paid": data.paid,
        "dkv_registered": data.dkv_registered,
        "pass_present": data.pass_present,
        "notes": data.notes,
    }
    return db.participant.add_walk_in(session, student_data, participant_data)


@router.get("/groups")
def list_active_exam_groups(session: Session = Depends(get_session)):
    active = db.exam.get_active(session)
    if active is None or active.id is None:
        raise HTTPException(status_code=404, detail="No active exam")
    return db.exam_group.get_by_exam(session, active.id)


@router.get("/participants")
def list_active_exam_participants(session: Session = Depends(get_session)):
    active = db.exam.get_active(session)
    if active is None or active.id is None:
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


@router.patch("/participants/{participant_id}")
def update_participant_check_in(
    participant_id: int,
    data: ParticipantUpdate,
    session: Session = Depends(get_session),
):
    active = db.exam.get_active(session)
    if active is None or active.id is None:
        raise HTTPException(status_code=404, detail="No active exam")
    participant = ensure_participant_unlocked(
        session,
        participant_id,
        data.model_fields_set,
    )
    if participant.exam_id != active.id:
        raise HTTPException(status_code=404, detail="Participant not found in active exam")

    if data.group_id is not None:
        group = db.exam_group.get_by_id(session, data.group_id)
        if group is None or group.exam_id != active.id:
            raise HTTPException(status_code=404, detail="Group not found in active exam")
        if group.status != GroupStatus.OPEN:
            raise HTTPException(status_code=409, detail="Group is not open for reception updates")

    result = db.participant.update(session, participant_id, data)
    if result is None:
        raise HTTPException(status_code=404, detail="Participant not found")
    joined = db.participant.get_with_student(session, participant_id)
    if joined is None:
        raise HTTPException(status_code=404, detail="Participant or student not found")
    updated_participant, student = joined
    return {"participant": updated_participant, "student": student}