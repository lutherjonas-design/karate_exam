from pydantic import field_validator, model_validator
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
    belt_length: int | None = Field(default=None)
    is_present: bool = Field(default=False, nullable=False)
    passed: bool | None = Field(default=None)
    certificate_written: bool = Field(default=False, nullable=False)
    photo_permission: bool = Field(default=False, nullable=False)
    paid: bool = Field(default=False, nullable=False)
    dkv_registered: bool = Field(default=False, nullable=False)
    pass_present: bool = Field(default=False, nullable=False)
    notes: str | None = Field(default=None)


class ParticipantCreate(SQLModel):
    student_id: int
    exam_id: int
    target_belt: BeltStrEnum | BeltIntEnum
    belt_length: int | None = None
    is_present: bool = False
    photo_permission: bool = False
    paid: bool = False
    dkv_registered: bool = False
    pass_present: bool = False
    notes: str | None = None

    @field_validator("target_belt", mode="before")
    @classmethod
    def convert_target_belt(cls, value: object) -> object:
        return normalize_belt_rank(value)


class ParticipantUpdate(SQLModel):
    group_id: int | None = None
    target_belt: BeltIntEnum | None = None
    belt_length: int | None = None
    is_present: bool | None = None
    paid: bool | None = None
    dkv_registered: bool | None = None
    pass_present: bool | None = None
    photo_permission: bool | None = None
    notes: str | None = None

    @field_validator("target_belt", mode="before")
    @classmethod
    def convert_target_belt(cls, value: object) -> object:
        return normalize_belt_rank(value)

    @model_validator(mode="before")
    @classmethod
    def reject_null_non_nullable_fields(cls, value: object) -> object:
        non_nullable_fields = {
            "target_belt",
            "is_present",
            "paid",
            "dkv_registered",
            "pass_present",
            "photo_permission",
        }
        if isinstance(value, dict):
            for field in non_nullable_fields:
                if field in value and value[field] is None:
                    raise ValueError(f"{field} cannot be null")
        return value
