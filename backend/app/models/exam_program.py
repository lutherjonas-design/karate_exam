from pydantic import field_validator
from sqlalchemy import Integer
from sqlmodel import Field, SQLModel

from ..enums import BeltIntEnum, BeltStrEnum, normalize_belt_rank


class ExamProgram(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    target_belt: BeltIntEnum = Field(nullable=False, sa_type=Integer)
    pillar: str = Field(nullable=False)
    subcategory: str | None = Field(default=None)
    aspect: str = Field(nullable=False)
    max_points: float = Field(default=3.0)
    sort_order: int = Field(default=0)
    is_scored: bool = Field(default=True)


class ExamProgramCreate(SQLModel):
    target_belt: BeltStrEnum | BeltIntEnum
    pillar: str
    subcategory: str | None = None
    aspect: str
    max_points: float = 3.0
    sort_order: int = 0
    is_scored: bool = True

    @field_validator("target_belt", mode="before")
    @classmethod
    def convert_target_belt(cls, value: object) -> object:
        return normalize_belt_rank(value)
