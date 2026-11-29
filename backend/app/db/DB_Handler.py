from .student_Handler import student

class DBHandler:
    def __init__(self, student):
        self.student = student

db = DBHandler(student=student)