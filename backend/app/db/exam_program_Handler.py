from sqlmodel import Session, select

from ..models.exam_program import ExamProgram, ExamProgramCreate


# All in interactions with the DB should run trough a handler, these functions should be isolated trough it's own table if possible.
class ExamProgramRepository:
    def add(
        self,
        session: Session,
        program: ExamProgramCreate | dict,
    ) -> ExamProgram:
        validated = ExamProgramCreate.model_validate(program)
        db_obj = ExamProgram.model_validate(validated)

        session.add(db_obj)
        session.commit()
        session.refresh(db_obj)
        return db_obj

    def bulk_add(
        self,
        session: Session,
        programs: list[ExamProgramCreate],
    ) -> list[ExamProgram]:
        db_objects = []
        for program in programs:
            validated = ExamProgramCreate.model_validate(program)
            db_obj = ExamProgram.model_validate(validated)
            db_objects.append(db_obj)

        session.add_all(db_objects)
        session.commit()
        for db_obj in db_objects:
            session.refresh(db_obj)
        return db_objects

    def get_by_belt(self, session: Session, belt: str) -> list[ExamProgram]:
        belt_value = getattr(belt, "value", belt)
        statement = (
            select(ExamProgram)
            .where(ExamProgram.target_belt == belt_value)
            .order_by(
                ExamProgram.pillar,
                ExamProgram.subcategory,
                ExamProgram.sort_order,
            )
        )
        return list(session.exec(statement).all())


exam_program_repository = ExamProgramRepository()

ExamProgramHandler = ExamProgramRepository
