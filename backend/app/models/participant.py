from pydantic import field_validator
from sqlalchemy import Integer
from sqlmodel import Field, SQLModel

from ..enums import BeltIntEnum, BeltStrEnum, normalize_belt_rank


class Participant(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    student_id: int = Field(foreign_key="student.id", nullable=False)
    exam_id: int = Field(foreign_key="exam.id", nullable=False)
    group_id: int = Field(foreign_key="examgroup.id", nullable=False)
    target_belt: BeltIntEnum = Field(nullable=False, sa_type=Integer)
    table_number: int | None = Field(default=None)
    is_present: bool = Field(default=False, nullable=False)
    passed: bool | None = Field(default=None)
    certificate_printed: bool = Field(default=False, nullable=False)


class ParticipantCreate(SQLModel):
    student_id: int
    exam_id: int
    group_id: int
    target_belt: BeltStrEnum | BeltIntEnum
    table_number: int | None = None
    is_present: bool = False
    passed: bool | None = None
    certificate_printed: bool = False

    @field_validator("target_belt", mode="before")
    @classmethod
    def convert_target_belt(cls, value: object) -> object:
        return normalize_belt_rank(value)
