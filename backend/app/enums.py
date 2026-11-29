from enum import Enum


class BeltRank(str, Enum):
    WHITE = "white"
    YELLOW = "yellow"
    ORANGE = "orange"
    GREEN = "green"
    BLUE = "blue"
    PURPLE = "purple"
    BROWN = "brown"
    BLACK = "black"


class StudentFilterType(str, Enum):
    ID = "Id"
    FIRST_NAME = "First_Name"
    LAST_NAME = "Last_Name"
    BELT = "Belt"
