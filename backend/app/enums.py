from enum import IntEnum, StrEnum

class BeltIntEnum(IntEnum):
    KYU_9 = 90  # Weiß
    KYU_8_5 = 85  # Weiß-Gelb
    KYU_8 = 80  # Gelb
    KYU_7_5 = 75  # Gelb-Orange
    KYU_7 = 70  # Orange
    KYU_6_5 = 65  # Orange-Grün
    KYU_6 = 60  # Grün
    KYU_5_5 = 55  # Grün-Blau
    KYU_5 = 50  # Blau
    KYU_4 = 40  # Violett
    KYU_3 = 30  # 1. Braun
    KYU_2 = 20  # 2. Braun
    KYU_1 = 10  # 3. Braun

class BeltStrEnum(StrEnum):
    KYU_9 = "9 Kyu"  # Weiß
    KYU_8_5 = "8.5 Kyu"  # Weiß-Gelb
    KYU_8 = "8 KYU"  # Gelb
    KYU_7_5 = "7.5 Kyu"  # Gelb-Orange
    KYU_7 = "7 Kyu"  # Orange
    KYU_6_5 = "6.5 Kyu"  # Orange-Grün
    KYU_6 = "6 Kyu"  # Grün
    KYU_5_5 = "5.5 Kyu"  # Grün-Blau
    KYU_5 = "5 Kyu"  # Blau
    KYU_4 = "4 Kyu"  # Violett
    KYU_3 = "3 Kyu"  # 1. Braun
    KYU_2 = "2 Kyu"  # 2. Braun
    KYU_1 = "1 Kyu"  # 3. Braun


BELT_INFO: dict[BeltIntEnum, dict] = {
    BeltIntEnum.KYU_9: {
        "str_value": BeltStrEnum.KYU_9.value,
        "color_name": "Weiß",
        "colors": ["#FFFFFF"],
    },
    BeltIntEnum.KYU_8_5: {
        "str_value": BeltStrEnum.KYU_8_5.value,
        "color_name": "Weiß-Gelb",
        "colors": ["#FFFFFF", "#FFD700"],
    },
    BeltIntEnum.KYU_8: {
        "str_value": BeltStrEnum.KYU_8.value,
        "color_name": "Gelb",
        "colors": ["#FFD700"],
    },
    BeltIntEnum.KYU_7_5: {
        "str_value": BeltStrEnum.KYU_7_5.value,
        "color_name": "Gelb-Orange",
        "colors": ["#FFD700", "#FFA500"],
    },
    BeltIntEnum.KYU_7: {
        "str_value": BeltStrEnum.KYU_7.value,
        "color_name": "Orange",
        "colors": ["#FFA500"],
    },
    BeltIntEnum.KYU_6_5: {
        "str_value": BeltStrEnum.KYU_6_5.value,
        "color_name": "Orange-Grün",
        "colors": ["#FFA500", "#008000"],
    },
    BeltIntEnum.KYU_6: {
        "str_value": BeltStrEnum.KYU_6.value,
        "color_name": "Grün",
        "colors": ["#008000"],
    },
    BeltIntEnum.KYU_5_5: {
        "str_value": BeltStrEnum.KYU_5_5.value,
        "color_name": "Grün-Blau",
        "colors": ["#008000", "#0000FF"],
    },
    BeltIntEnum.KYU_5: {
        "str_value": BeltStrEnum.KYU_5.value,
        "color_name": "Blau",
        "colors": ["#0000FF"],
    },
    BeltIntEnum.KYU_4: {
        "str_value": BeltStrEnum.KYU_4.value,
        "color_name": "Violett",
        "colors": ["#800080"],
    },
    BeltIntEnum.KYU_3: {
        "str_value": BeltStrEnum.KYU_3.value,
        "color_name": "1. Braun",
        "colors": ["#8B4513"],
    },
    BeltIntEnum.KYU_2: {
        "str_value": BeltStrEnum.KYU_2.value,
        "color_name": "2. Braun",
        "colors": ["#8B4513"],
    },
    BeltIntEnum.KYU_1: {
        "str_value": BeltStrEnum.KYU_1.value,
        "color_name": "3. Braun",
        "colors": ["#8B4513"],
    },
}


def normalize_belt_rank(value: object) -> object:
    if isinstance(value, BeltIntEnum):
        return value
    if isinstance(value, BeltStrEnum):
        return BeltIntEnum[value.name]
    if isinstance(value, str):
        try:
            belt = BeltStrEnum(value)
        except ValueError:
            return value
        return BeltIntEnum[belt.name]
    return value
