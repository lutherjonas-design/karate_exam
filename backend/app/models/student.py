from sqlmodel import Field, SQLModel

from ..enums import BeltRank

class Student(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    first_name: str = Field(nullable=False)
    last_name: str = Field(nullable=False)
    belt: BeltRank = Field(nullable=False)


class StudentCreate(SQLModel):
    first_name: str
    last_name: str
    belt: BeltRank
