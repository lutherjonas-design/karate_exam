from datetime import date

from sqlmodel import Field, SQLModel


class Exam(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    title: str = Field(nullable=False)
    exam_date: date = Field(nullable=False)
    is_active: bool = Field(default=False, nullable=False)


class ExamCreate(SQLModel):
    title: str
    exam_date: date
    is_active: bool = False
