from ..models.student import Student, StudentCreate
from sqlmodel import Session, select


# All in interactions with the DB should run trough a handler, these functions should be isolated trough it's own table if possible.
class StudentRepository:
    def add(self, session: Session, student: StudentCreate | dict) -> Student:
        validated = StudentCreate.model_validate(student)
        db_obj = Student.model_validate(validated)

        session.add(db_obj)
        session.commit()
        session.refresh(db_obj)
        return db_obj

    def get(self, session:Session, first_name:str, last_name: str)->Student| None:
        student = select(Student).where(
            Student.first_name == first_name,
            Student.last_name == last_name,
        )
        return session.exec(student).first()

    def get_all(self, session: Session) -> list[Student]:
        return list(session.exec(select(Student)).all())

    def search_by_name(self, session: Session, name: str) -> list[Student]:
        pattern = f"%{name}%"
        statement = select(Student).where(
            (Student.first_name.ilike(pattern))
            | (Student.last_name.ilike(pattern))
        )
        return list(session.exec(statement).all())


student_repository = StudentRepository()