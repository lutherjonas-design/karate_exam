from .exam_Handler import exam_repository
from .exam_group_Handler import exam_group_repository
from .exam_program_Handler import exam_program_repository
from .participant_Handler import participant_repository
from .score_Handler import score_repository
from .student_Handler import student_repository

# Basically just a look/ease of use class. It is used, to have the DB calls look like db.student.add for example

class DBHandler:
    def __init__(
        self,
        student,
        exam,
        exam_group,
        exam_program,
        participant,
        score,
    ):
        self.student = student
        self.exam = exam
        self.exam_group = exam_group
        self.exam_program = exam_program
        self.participant = participant
        self.score = score

db = DBHandler(
    student=student_repository,
    exam=exam_repository,
    exam_group=exam_group_repository,
    exam_program=exam_program_repository,
    participant=participant_repository,
    score=score_repository,
)