from sqlmodel import Field, SQLModel


class Score(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    participant_id: int = Field(foreign_key="participant.id", nullable=False)
    exam_program_id: int = Field(foreign_key="examprogram.id", nullable=False)
    points: float | None = Field(default=None)
    note: str | None = Field(default=None)


class ScoreCreate(SQLModel):
    participant_id: int
    exam_program_id: int
    points: float | None = None
    note: str | None = None
