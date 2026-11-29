from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import ValidationError
from sqlmodel import Session

from ..db.DB_Handler import db
from ..db.session import get_session
from ..models.student import StudentCreate as StudentDBInput
from .student_schema import Student, StudentCreate, StudentFilter

router = APIRouter(prefix="/students", tags=["students"])


def parse_student_filter(
    filter_option: str | None = Query(default=None, alias="filter"),
) -> StudentFilter | None:
    if filter_option is None:
        return None
    try:
        return StudentFilter.from_query(filter_option)
    except (ValidationError, ValueError) as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


@router.get("", response_model=list[Student])
def list_students(
    student_filter: StudentFilter | None = Depends(parse_student_filter),
    session: Session = Depends(get_session),
) -> list[Student]:
    filter_option = (
        (student_filter.filter_type, student_filter.filter_value)
        if student_filter is not None
        else None
    )
    try:
        students = db.student.get(session=session, filter_option=filter_option)
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    return [Student.model_validate(student.model_dump()) for student in students]


@router.post("", response_model=Student, status_code=201)
def create_student(
    student_data: StudentCreate,
    session: Session = Depends(get_session),
) -> Student:
    db_student = StudentDBInput.model_validate(student_data.model_dump())
    ret_student = db.student.add(session=session, student=db_student)
    student = Student.model_validate(ret_student.model_dump())
    return student
