from sqlmodel import Session, select

from ..models.exam_group import ExamGroup, ExamGroupCreate, GroupStatus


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


exam_group_repository = ExamGroupRepository()

ExamGroupHandler = ExamGroupRepository
