from sqlmodel import Field, SQLModel


class Participant(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    student_id: int = Field(foreign_key="student.id", nullable=False)
    exam_id: int = Field(foreign_key="exam.id", nullable=False)
    group_id: int = Field(foreign_key="examgroup.id", nullable=False)
    target_belt: str = Field(nullable=False)
    table_number: int | None = Field(default=None)
    is_present: bool = Field(default=False, nullable=False)
    passed: bool | None = Field(default=None)
    certificate_printed: bool = Field(default=False, nullable=False)


class ParticipantCreate(SQLModel):
    student_id: int
    exam_id: int
    group_id: int
    target_belt: str
    table_number: int | None = None
    is_present: bool = False
    passed: bool | None = None
    certificate_printed: bool = False
