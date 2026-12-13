from sqlmodel import Session, select

from ..models.exam_group import ExamGroup
from ..models.participant import (
    Participant,
    ParticipantCreate,
    ParticipantUpdate,
)
from ..models.student import Student, StudentCreate
from .student_Handler import student_repository


# All in interactions with the DB should run trough a handler, these functions should be isolated trough it's own table if possible.
class ParticipantRepository:
    def get_unique_tables_active_group(
        self
        ,session:Session
        ,exam_id: int
        ,group_id: int

    ):
        statement = select(Participant.table_number).where(
            Participant.exam_id==exam_id
            ,Participant.group_id == group_id
            ,Participant.table_number.is_not(None)
        ).distinct().order_by(Participant.table_number)
        return list(session.exec(statement).all())
    
    def add(
        self,
        session: Session,
        data: ParticipantCreate | dict,
    ) -> Participant:
        validated = ParticipantCreate.model_validate(data)
        db_obj = Participant.model_validate(validated)

        session.add(db_obj)
        session.commit()
        session.refresh(db_obj)
        return db_obj

    def add_walk_in(
        self,
        session: Session,
        student_data: StudentCreate | dict,
        participant_data: ParticipantCreate | dict,
    ) -> Participant:
        student = student_repository.add(session, student_data)

        if isinstance(participant_data, dict):
            data = dict(participant_data)
        else:
            data = participant_data.model_dump()
        data["student_id"] = student.id

        return self.add(session, data)

    def get_by_id(self, session:Session, participant_id:int)->Participant | None:
        return session.get(Participant,participant_id)

    def get_with_student(
        self,
        session: Session,
        participant_id: int,
    ) -> tuple[Participant, Student] | None:
        statement = (
            select(Participant, Student)
            .join(Student)
            .where(Participant.id == participant_id)
        )
        return session.exec(statement).first()

    def get_by_exam(
        self,
        session: Session,
        exam_id: int,
    ) -> list[tuple[Participant, Student]]:
        statement = (
            select(Participant, Student)
            .join(Student, Participant.student_id == Student.id)
            .where(Participant.exam_id == exam_id)
        )
        return list(session.exec(statement).all())

    def get_reception_roster_by_exam(
        self,
        session: Session,
        exam_id: int,
    ) -> list[tuple[Participant, Student, ExamGroup | None]]:
        statement = (
            select(Participant, Student, ExamGroup)
            .join(Student)
            .outerjoin(ExamGroup)
            .where(Participant.exam_id == exam_id)
        )
        return list(session.exec(statement).all())

    def get_by_table(
        self,
        session: Session,
        exam_id: int,
        group_id: int,
        table_number: int,
    ) -> list[tuple[Participant, Student]]:
        statement = (
            select(Participant, Student)
            .join(Student, Participant.student_id == Student.id)
            .where(
                Participant.group_id == group_id
                ,Participant.exam_id == exam_id
                ,Participant.table_number == table_number
                ,Participant.is_present == True
            )
        )
        return list(session.exec(statement).all())

    def set_present(
        self,
        session: Session,
        participant_id: int,
        is_present: bool,
    ) -> Participant | None:
        participant = session.get(Participant, participant_id)
        if participant is None:
            return None

        participant.is_present = is_present
        session.add(participant)
        session.commit()
        session.refresh(participant)
        return participant

    def assign_table(
        self,
        session: Session,
        participant_id: int,
        table_number: int | None,
    ) -> Participant | None:
        participant = session.get(Participant, participant_id)
        if participant is None:
            return None

        participant.table_number = table_number
        session.add(participant)
        session.commit()
        session.refresh(participant)
        return participant

    def assign_group(
        self,
        session: Session,
        participant_id: int,
        group_id: int,
    ) -> Participant | None:
        participant = session.get(Participant, participant_id)
        if participant is None:
            return None

        participant.group_id = group_id
        session.add(participant)
        session.commit()
        session.refresh(participant)
        return participant

    def update(
        self,
        session: Session,
        participant_id: int,
        data: ParticipantUpdate,
    ) -> Participant | None:
        participant = session.get(Participant, participant_id)
        if participant is None:
            return None

        for field, value in data.model_dump(exclude_unset=True).items():
            setattr(participant, field, value)
        session.add(participant)
        session.commit()
        session.refresh(participant)
        return participant

    def set_passed(
        self,
        session: Session,
        participant_id: int,
        passed: bool | None,
    ) -> Participant | None:
        participant = session.get(Participant, participant_id)
        if participant is None:
            return None

        participant.passed = passed
        session.add(participant)
        session.commit()
        session.refresh(participant)
        return participant

    def get_passed_for_certificates(
        self,
        session: Session,
        exam_id: int,
    ) -> list[tuple[Participant, Student]]:
        statement = (
            select(Participant, Student)
            .join(Student, Participant.student_id == Student.id)
            .where(
                Participant.exam_id == exam_id,
                Participant.passed == True,
            )
        )
        return list(session.exec(statement).all())

    def set_certificate_written(
        self,
        session: Session,
        participant_id: int,
        certificate_written: bool = True,
    ) -> Participant | None:
        participant = session.get(Participant, participant_id)
        if participant is None:
            return None

        participant.certificate_written = certificate_written
        session.add(participant)
        session.commit()
        session.refresh(participant)
        return participant


participant_repository = ParticipantRepository()
