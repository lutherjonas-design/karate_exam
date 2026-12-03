from sqlmodel import Session, select

from ..models.exam_program import ExamProgram, ExamProgramCreate
from .DB_Handler import db


def seed_default_programs(session: Session) -> list[ExamProgram]:
    if session.exec(select(ExamProgram).limit(1)).first() is not None:
        return []

    belts = [
        "white",
        "yellow",
        "orange",
        "green",
        "blue",
        "purple",
        "brown",
        "black",
    ]
    items: list[ExamProgramCreate] = []
    for belt_index, belt in enumerate(belts):
        items.extend(
            [
                ExamProgramCreate(
                    target_belt=belt,
                    pillar="kihon",
                    subcategory="basics",
                    aspect="Basic techniques",
                    max_points=10.0,
                    sort_order=belt_index * 100 + 1,
                ),
                ExamProgramCreate(
                    target_belt=belt,
                    pillar="kata",
                    subcategory="forms",
                    aspect="Required kata",
                    max_points=10.0,
                    sort_order=belt_index * 100 + 2,
                ),
                ExamProgramCreate(
                    target_belt=belt,
                    pillar="kumite",
                    subcategory="sparring",
                    aspect="Controlled sparring",
                    max_points=10.0,
                    sort_order=belt_index * 100 + 3,
                ),
            ]
        )
    return db.exam_program.bulk_add(session, items)
