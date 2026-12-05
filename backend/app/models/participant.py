from pydantic import field_validator
from sqlalchemy import Integer
from sqlmodel import Field, SQLModel

from ..enums import BeltIntEnum, BeltStrEnum, normalize_belt_rank


class Participant(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    student_id: int = Field(foreign_key="student.id", nullable=False)
    exam_id: int = Field(foreign_key="exam.id", nullable=False)
    group_id: int | None = Field(default=None, foreign_key="examgroup.id")
    target_belt: BeltIntEnum = Field(nullable=False, sa_type=Integer)
    table_number: int | None = Field(default=None)
    is_present: bool = Field(default=False, nullable=False)
    passed: bool | None = Field(default=None)
    certificate_written: bool = Field(default=False, nullable=False)
    photo_allowed: bool = Field(default=False, nullable=False)
    paid: bool = Field(default=False, nullable=False)
    notes: str | None = Field(default=None)


class ParticipantCreate(SQLModel):
    student_id: int
    exam_id: int
    target_belt: BeltStrEnum | BeltIntEnum
    is_present: bool = False
    photo_allowed: bool = False
    paid: bool = False
    notes: str | None = None

    @field_validator("target_belt", mode="before")
    @classmethod
    def convert_target_belt(cls, value: object) -> object:
        return normalize_belt_rank(value)
