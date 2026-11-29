from pydantic import BaseModel, field_validator

from ..enums import BeltRank, StudentFilterType


class StudentCreate(BaseModel):
    first_name: str
    last_name: str
    belt: BeltRank

class Student(StudentCreate):
    id: int


class StudentFilter(BaseModel):
    filter_type: StudentFilterType
    filter_value: str

    @field_validator("filter_value")
    @classmethod
    def validate_filter_value(cls, value: str) -> str:
        value = value.strip()
        is_letters_and_spaces = (
            any(character.isalpha() for character in value)
            and all(character.isalpha() or character == " " for character in value)
        )
        if not value.isdecimal() and not is_letters_and_spaces:
            raise ValueError("Filter value must contain only letters and spaces or only numbers.")
        return value

    @classmethod
    def from_query(cls, value: str) -> "StudentFilter":
        value = value.strip()
        if value.startswith("(") and value.endswith(")"):
            value = value[1:-1]

        parts = value.split(":")
        if len(parts) != 2:
            raise ValueError("Filter must be formatted as (FilterType:FilterValue).")

        return cls(
            filter_type=StudentFilterType(parts[0].strip()),
            filter_value=parts[1],
        )