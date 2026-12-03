from sqlmodel import Field, SQLModel


class ExamProgram(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    target_belt: str = Field(nullable=False)
    pillar: str = Field(nullable=False)
    subcategory: str | None = Field(default=None)
    aspect: str = Field(nullable=False)
    max_points: float = Field(default=10.0)
    sort_order: int = Field(default=0)


class ExamProgramCreate(SQLModel):
    target_belt: str
    pillar: str
    subcategory: str | None = None
    aspect: str
    max_points: float = 10.0
    sort_order: int = 0
