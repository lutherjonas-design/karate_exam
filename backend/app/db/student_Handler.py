from ..models.student import Student as StudentModel, StudentCreate
from ..enums import BeltRank, StudentFilterType
from sqlmodel import Session, select


class Student:
    def add(self, session: Session, student: StudentCreate) -> StudentModel:
        student = StudentModel.model_validate(student)
        session.add(student)
        session.commit()
        session.refresh(student)
        return student

    def get(
        self,
        session: Session,
        filter_option: tuple[StudentFilterType, str] | None = None,
    ) -> list[StudentModel]:
        statement = select(StudentModel)
        if filter_option is not None:
            filter_type, value = filter_option
            if filter_type is StudentFilterType.ID:
                if not value.isdecimal():
                    raise ValueError("Id filters must contain only numbers.")
                statement = statement.where(StudentModel.id == int(value))
            elif filter_type is StudentFilterType.FIRST_NAME:
                statement = statement.where(StudentModel.first_name.ilike(f"%{value}%"))
            elif filter_type is StudentFilterType.LAST_NAME:
                statement = statement.where(StudentModel.last_name.ilike(f"%{value}%"))
            elif filter_type is StudentFilterType.BELT:
                try:
                    belt = BeltRank(value.lower())
                except ValueError as error:
                    raise ValueError("Unknown belt rank.") from error
                statement = statement.where(StudentModel.belt == belt)

        return list(session.exec(statement).all())


student = Student()