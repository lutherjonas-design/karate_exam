from enum import Enum
from datetime import time

from sqlmodel import Field, SQLModel


class GroupStatus(str, Enum):
    OPEN = "open"
    LOCKED = "locked"
    ACTIVE = "active"
    FINISHED = "finished"


class ExamGroup(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    exam_id: int = Field(foreign_key="exam.id", nullable=False)
    name: str = Field(nullable=False)
    start_time: time | None = Field(default=None)
    end_time: time | None = Field(default=None)
    status: GroupStatus = Field(default=GroupStatus.OPEN)


class ExamGroupCreate(SQLModel):
    exam_id: int
    name: str
    start_time: time | None = None
    end_time: time | None = None
    status: GroupStatus = GroupStatus.OPEN
