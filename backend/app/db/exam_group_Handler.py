from sqlmodel import Session, select

from .exam_Handler import exam_repository
from ..models.exam_group import ExamGroup, ExamGroupCreate, GroupStatus
from ..models.participant import Participant


# All in interactions with the DB should run trough a handler, these functions should be isolated trough it's own table if possible.
class ExamGroupRepository:
    def add(self, session: Session, group: ExamGroupCreate | dict) -> ExamGroup:
        validated = ExamGroupCreate.model_validate(group)
        db_obj = ExamGroup.model_validate(validated)

        session.add(db_obj)
        session.commit()
        session.refresh(db_obj)
        return db_obj

    def get_by_exam(self, session: Session, exam_id: int) -> list[ExamGroup]:
        statement = select(ExamGroup).where(ExamGroup.exam_id == exam_id)
        return list(session.exec(statement).all())

    def get_by_id(self, session: Session, group_id: int) -> ExamGroup | None:
        return session.get(ExamGroup,group_id)

    def delete(self, session: Session, group_id: int) -> bool:
        group = session.get(ExamGroup, group_id)
        if group is None:
            return False

        assigned_participant_id = session.exec(
            select(Participant.id)
            .where(Participant.group_id == group_id)
            .limit(1)
        ).first()
        if assigned_participant_id is not None:
            raise ValueError("Cannot delete a group while participants are assigned to it")

        session.delete(group)
        session.commit()
        return True

    def set_status(
        self,
        session: Session,
        group_id: int,
        status: GroupStatus | str,
    ) -> ExamGroup | None:
        group = session.get(ExamGroup, group_id)
        if group is None:
            return None

        group.status = GroupStatus(status)
        session.add(group)
        session.commit()
        session.refresh(group)
        return group

    def get_active(self, session: Session, exam_id: int) -> ExamGroup | None:
        statement = select(ExamGroup).where(
            ExamGroup.status == GroupStatus.ACTIVE
            ,ExamGroup.exam_id == exam_id    
        )
        return session.exec(statement).first()

    def set_active(
            self,
            session: Session,
            group_id: int
    )-> ExamGroup | None:
        target = session.get(ExamGroup, group_id)
        if target is None:
            return None
        
        active_exam = exam_repository.get_active(session)
        if active_exam is None or target.exam_id != active_exam.id:
            return None
        groups = list(session.exec(select(ExamGroup).where(
            ExamGroup.exam_id == active_exam.id
            ,ExamGroup.status == GroupStatus.ACTIVE
        )))
        for group in groups:
            group.status = GroupStatus.LOCKED

        target.status = GroupStatus.ACTIVE
        session.add(target)
        session.commit()
        session.refresh(target)
        return target
        

exam_group_repository = ExamGroupRepository()

ExamGroupHandler = ExamGroupRepository
