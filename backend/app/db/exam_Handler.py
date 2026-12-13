from sqlmodel import Session, select

from ..models.exam import Exam, ExamCreate


# All in interactions with the DB should run trough a handler, these functions should be isolated trough it's own table if possible.
class ExamRepository:
    def add(self, session: Session, exam: ExamCreate | dict) -> Exam:
        validated = ExamCreate.model_validate(exam)
        db_obj = Exam.model_validate(validated)

        session.add(db_obj)
        session.commit()
        session.refresh(db_obj)
        return db_obj

    def get_all(self, session: Session) -> list[Exam]:
        return list(session.exec(select(Exam)).all())

    def get_active(self, session: Session) -> Exam | None:
        statement = select(Exam).where(Exam.is_active == True)
        return session.exec(statement).first()

    def set_active(self, session: Session, exam_id: int) -> Exam | None:
        exams = list(session.exec(select(Exam)).all())
        for exam in exams:
            exam.is_active = False

        target = session.get(Exam, exam_id)
        if target is not None:
            target.is_active = True

        session.commit()
        if target is not None:
            session.refresh(target)
        return target


exam_repository = ExamRepository()
ExamHandler = ExamRepository
