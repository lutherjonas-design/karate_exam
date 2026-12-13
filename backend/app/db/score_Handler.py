from sqlmodel import Session, select

from ..models.exam_program import ExamProgram
from ..models.participant import Participant
from ..models.score import Score, ScoreCreate


# All in interactions with the DB should run trough a handler, these functions should be isolated trough it's own table if possible.
class ScoreRepository:
    def add(
        self,
        session: Session,
        data: ScoreCreate | dict,
    ) -> Score:
        validated = ScoreCreate.model_validate(data)
        db_obj = Score.model_validate(validated)

        session.add(db_obj)
        session.commit()
        session.refresh(db_obj)
        return db_obj

    def init_missing_for_group(
        self,
        session: Session,
        group_id: int,
    ) -> list[Score]:
        participant_statement = select(Participant).where(
            Participant.group_id == group_id,
            Participant.is_present == True,
        )
        participants = list(session.exec(participant_statement).all())

        created: list[Score] = []
        for participant in participants:
            program_statement = select(ExamProgram).where(
                ExamProgram.target_belt == participant.target_belt,
                ExamProgram.is_scored == True
            )
            programs = list(session.exec(program_statement).all())

            existing_statement = select(Score.exam_program_id).where(
                Score.participant_id == participant.id
            )
            existing_ids = set(session.exec(existing_statement).all())

            for program in programs:
                if program.id in existing_ids:
                    continue

                validated = ScoreCreate.model_validate(
                    {
                        "participant_id": participant.id,
                        "exam_program_id": program.id,
                    }
                )
                db_obj = Score.model_validate(validated)
                session.add(db_obj)
                created.append(db_obj)

        if created:
            session.commit()
            for db_obj in created:
                session.refresh(db_obj)
        return created

    def get_for_participant(
        self,
        session: Session,
        participant_id: int,
    ) -> list[Score]:
        statement = select(Score).where(Score.participant_id == participant_id)
        return list(session.exec(statement).all())

    def update(
        self,
        session: Session,
        score_id: int,
        points: float | None,
    ) -> Score | None:
        score = session.get(Score, score_id)
        if score is None:
            return None

        if points is not None:
            exam_program = session.get(ExamProgram, score.exam_program_id)
            if exam_program is None:
                raise ValueError("Linked ExamProgram not found")
            if points < 0 or points > exam_program.max_points:
                raise ValueError(
                    f"points must be between 0 and {exam_program.max_points}"
                )

        score.points = points
        session.add(score)
        session.commit()
        session.refresh(score)
        return score


score_repository = ScoreRepository()
