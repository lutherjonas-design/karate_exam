from sqlmodel import Session, select, delete

from ..enums import BeltStrEnum
from ..models.exam_program import ExamProgram, ExamProgramCreate
from .DB_Handler import db


#this prefills the DB with the exam programm and provides some translations for shortcuts.
STANCE_LABELS: dict[str, str] = {
    "SH": "Shizentai",
    "ZK": "Zenkutsu-Dachi",
    "KK": "Kokutsu-Dachi",
    "KB": "Kiba-Dachi",
    "NA": "Neko-Ashi-Dachi",
    "SD": "Sochin-Dachi",
    "KM": "Kamae",
}

DIRECTION_LABELS: dict[str, str] = {
    "=>": "Vorwärts",
    "<=": "Rückwärts",
    "<=>": "Vorwärts & Rückwärts",
    "": "Im Stand",
}

"""
1. DICTIONARY STRUCTURE
-----------------------
Each belt entry in `EXAM_PROGRAM_CONFIG` follows a 3-level hierarchy:
    {
        "belt": BeltStrEnum.<BELT>,
        "<Pillar>": {                      # e.g., "Kihon", "Kata", "Anwendung", "Kumite", "Einsatz/Wille"
            "<Subcategory>": [             # Use "NO_SUBCATEGORY" to store `subcategory = None` in DB
                <AspectEntry>,             # Either a `str` or a `tuple[str, float]`
            ]
        }
    }

Entry Types (`AspectEntry`):
  - `"Technique"`          -> Scored item (`is_scored = True`), defaults to `max_points = 3.0`.
  - `("Technique", 1.0)`   -> Scored item (`is_scored = True`) with custom `max_points = 1.0`.
  - `("Info text", -1)`    -> Display-only item (`is_scored = False`, `max_points = 0.0`).
                              Skipped during `Score` seeding; rendered by the frontend as
                              instructions, headers, or Kumite sequence tables.

Ordering:
  - `sort_order` is auto-generated from list order (`belt_index * 100 + row_counter`).


2. PIPE-DELIMITER FORMAT (`|`) FOR TECHNIQUE STRINGS
----------------------------------------------------
Strings containing `|` encode structured technique metadata inside `ExamProgram.aspect`
so the frontend can render badges, arrows, and compact/expanded views without extra DB columns.

Format (always 5 segments separated by `|`):
    "<STANCE>|<DIRECTION>|<COUNT>|<FULL_DESCRIPTION>|<SHORT_LABEL>"

Segment Breakdown:
  [0] STANCE           : Key from `STANCE_LABELS` (e.g., "ZK", "KK", "SH", "KM").
  [1] DIRECTION        : Movement arrow:
                         "=>"  = Forward (⇒)
                         "<="  = Backward (⇐)
                         "<=>" = Both directions (⇔)
                         ""    = Stationary / no step
  [2] COUNT            : Repetitions (e.g., "5x", "6x", "3x", "2x", "1x", or "").
  [3] FULL_DESCRIPTION : Complete technique text including notes like `(Wendung)` or `(YA)`.
  [4] SHORT_LABEL      : Optional condensed label for compact mobile/table views.
                         If empty (`""`), the frontend should fall back to `FULL_DESCRIPTION`.

Frontend Parsing Example (TypeScript / JS):
    function parseAspect(aspect: string) {
      if (!aspect.includes("|")) {
        return { isStructured: false, full: aspect, short: aspect };
      }
      const [stance, direction, count, full, short] = aspect.split("|");
      return {
        isStructured: true,
        stance,                          // Look up in `info.stances[stance]`
        direction,                       // Render arrow icon or `info.directions[direction]`
        count,                           // e.g. "5x"
        full,                            // Expanded view text
        short: short || full,            // Compact view text (falls back to `full`)
      };
    }
"""

EXAM_PROGRAM_CONFIG = [
    {"belt":BeltStrEnum.KYU_9
        ,"Kihon":{
            "Kihon":[
                "SH||6x|Choku-Zuki|Zuki"
                ,"SH||6x|Age-Uke|"
                ,"SH||6x|Soto Ude-Uke|Soto-Uke"
                ,"SH||6x|Gedan-Barai|"
                ,"SH||6x|Mae Geri im Stand (Arme seitlich)|Mae-Geri"

            ]
        }
        ,"Kumite":{
            "NO_SUBCATEGORY":["Shizentai-Kumite"]
            ,"Programm":[
                ("Ausgangsstellung: Shizentai",-1)
                ,("Bewegung: keine",-1)
                ,("SH||6x|Choku-Zuki Jodan / Age-Uke, Konter Zuki|Zuki Jodan / Age-Uke",-1)
                ,("SH||6x|Choku-Zuki Chudan / Soto Ude-Uke, Konter Zuki|Zuki Chudan / Soto Uke",-1)
            ]
        },
        "Einsatz/Wille":{
            "NO_SUBCATEGORY":[("Zusatzpunkt",1)]
        }
    }
    ,{"belt": BeltStrEnum.KYU_8,
        "Kihon": {
            "Kihon": [
                "ZK|=>|5x|Oi-Zuki (Wendung mit Gedan-Barai und Gyaku-Zuki)|Oi-Zuki",
                "ZK|=>|5x|Gyaku-Zuki|",
                "ZK|<=|5x|Age-Uke (Wendung)|Age-Uke",
                "ZK|<=|5x|Soto-Ude-Uke (Wendung)|Soto-Uke",
                "ZK|<=|5x|Gedan-Barai (Wendung)|Gedan-Barai",
                "KK|<=|5x|Shuto-Uke|",
                "ZK|=>|5x|Mae-Geri-Keage Chudan (Arme Chudan-Kamae) (Wendung)|Mae-Geri",
            ]
            ,"Stellungen":["ZK","KK","KB"]
        },
        "Kata": {
            "Heian Shodan": ["Ablauf","Technik"],
        },
        "Kumite": {
            "Gohon-Kumite": [
                "Ablauf"
                ,"Abstand"
                ,"Trefferbereich"
                ,"Saubere Ausführung"
                ,"Angriffswille"
                ,"Kime/Geschwindigkeit"
            ]
            ,"Programm": [
                ("Ausgangsstellung: Tori Gedan-Barai ZK / Uke Shizentai", -1),
                ("Bewegung: Tori Schritt vor / Uke Schritt zurück", -1),
                ("ZK|=>|5x|LV: Oi-Zuki Jodan / R. zurück: Age-Uke|Oi-Zuki Jodan / Age-Uke", -1),
                ("ZK|=>|5x|RV: Oi-Zuki Chudan / L. zurück: Soto-Uke|Oi-Zuki Chudan / Soto-Uke", -1),
            ],
        },
        "Einsatz/Wille": {
            "NO_SUBCATEGORY": [("Zusatzpunkt", 1)],
        },
    }
    ,{"belt": BeltStrEnum.KYU_7_5,
        "Kihon": {
            "Kihon": [
                "ZK|=>|5x|Oi-Zuki Jodan / Gyaku-Zuki Chudan|Oi-Zuki / Gyaku-Zuki",
                "ZK|<=|5x|Gedan-Barai / Gyaku-Zuki (Wendung)|Gedan-Barai / Gyaku-Zuki",
                "ZK|<=|5x|Soto-Ude-Uke / Gyaku-Zuki (Wendung)|Soto-Uke / Gyaku-Zuki",
                "KK|<=|5x|Shuto-Uke|",
                "ZK|=>|5x|Mae-Geri-Keage Chudan (Arme Chudan-Kamae) (Wendung)|Mae-Geri",
                "KB|=>|3x|Mawashi-Geri (aus Kamae, 3x rechts u. links, Beistellschritt) (Wendung)|Mawashi-Geri",
            ],
            "Stellungen": ["ZK", "KK", "KB"],
        },
        "Kata": {
            "Heian Nidan (bis zum 1. Kiai)": ["Ablauf", "Technik"],
            "Wiederholungskata": ["Ablauf", "Technik"],
        },
        "Kumite": {
            "Sanbon-Kumite": [
                "Ablauf",
                "Abstand",
                "Trefferbereich",
                "Saubere Ausführung",
                "Angriffswille",
                "Kime/Geschwindigkeit",
            ],
            "Programm": [
                ("Ausgangsstellung: Tori Gedan-Barai ZK, freie Seitenwahl / Uke Shizentai", -1),
                ("Bewegung: Tori Schritt vor / Uke Schritt zurück", -1),
                ("ZK|=>|3x|Oi-Zuki Jodan / R. zurück: Age-Uke|Oi-Zuki Jodan / Age-Uke", -1),
                ("ZK|=>|3x|Oi-Zuki Chudan / L. zurück: Soto-Uke|Oi-Zuki Chudan / Soto-Uke", -1),
                ("ZK|=>|3x|Mae-Geri Chudan / R. zurück: Gedan-Nagashi-Uke oder Gedan-Barai|Mae-Geri / Gedan-Barai", -1),
                ("Konter: Nach der 3. Abwehrtechnik wird Gyaku-Zuki mit Kiai als Konter ausgeführt", -1),
            ],
        },
        "Einsatz/Wille": {
            "NO_SUBCATEGORY": [("Zusatzpunkt", 1)],
        },
    }
    ,{"belt": BeltStrEnum.KYU_7,
        "Kihon": {
            "Kihon": [
                "ZK|=>|5x|Oi-Zuki Jodan / Gyaku-Zuki Chudan|Oi-Zuki / Gyaku-Zuki",
                "ZK|<=|5x|Gedan-Barai / Gyaku-Zuki (Wendung)|Gedan-Barai / Gyaku-Zuki",
                "ZK|<=|5x|Soto-Ude-Uke / Gyaku-Zuki (Wendung)|Soto-Uke / Gyaku-Zuki",
                "KK|<=|5x|Shuto-Uke|",
                "ZK|=>|5x|Mae-Geri-Keage Chudan (Arme Chudan-Kamae) (Wendung)|Mae-Geri",
                "KB|=>|3x|Mawashi-Geri (aus Kamae, 3x rechts u. links, Beistellschritt) (Wendung)|Mawashi-Geri",
            ],
            "Stellungen": ["ZK", "KK", "KB"],
        },
        "Kata": {
            "Heian Nidan": ["Ablauf", "Technik"],
            "Wiederholungskata": ["Ablauf", "Technik"],
        },
        "Kumite": {
            "Sanbon-Kumite": [
                "Ablauf",
                "Abstand",
                "Trefferbereich",
                "Saubere Ausführung",
                "Angriffswille",
                "Kime/Geschwindigkeit",
            ],
            "Programm": [
                ("Ausgangsstellung: Tori Gedan-Barai ZK, freie Seitenwahl / Uke Shizentai", -1),
                ("Bewegung: Tori Schritt vor / Uke Schritt zurück", -1),
                ("ZK|=>|3x|Oi-Zuki Jodan / R. zurück: Age-Uke|Oi-Zuki Jodan / Age-Uke", -1),
                ("ZK|=>|3x|Oi-Zuki Chudan / L. zurück: Soto-Uke|Oi-Zuki Chudan / Soto-Uke", -1),
                ("ZK|=>|3x|Mae-Geri Chudan / R. zurück: Gedan-Nagashi-Uke oder Gedan-Barai|Mae-Geri / Gedan-Barai", -1),
                ("Konter: Nach der 3. Abwehrtechnik wird Gyaku-Zuki mit Kiai als Konter ausgeführt", -1),
            ],
        },
        "Einsatz/Wille": {
            "NO_SUBCATEGORY": [("Zusatzpunkt", 1)],
        },
    }
    ,{"belt": BeltStrEnum.KYU_6_5,
        "Kihon": {
            "Kihon": [
                "ZK|=>|5x|Sanbon-Zuki|",
                "KK|<=|5x|Shuto-Uke / ZK Gyaku-Tate-Nukite|Shuto-Uke / Nukite",
                "ZK|=>|5x|Yoko-Uraken Jodan (Arm bleibt stehen) / Gyaku-Zuki|Uraken / Gyaku-Zuki",
                "ZK|<=|5x|Age-Uke / Gyaku-Zuki|",
                "ZK|=>|5x|Mae-Geri / Gyaku-Zuki (Zuki stehen lassen)|Mae-Geri / Gyaku-Zuki",
                "ZK|<=|5x|Uchi-Ude-Uke / Gyaku-Zuki|Uchi-Uke / Gyaku-Zuki",
                "ZK|=>|5x|Mawashi-Geri Chudan (Arme Chudan-Kamae) (Wendung)|Mawashi-Geri",
                "KB|<=>|3x|Yoko-Geri Kekomi Chudan rechts u. links, Beistellschritt (Wendung)|Yoko-Geri Kekomi",
            ],
            "Stellungen": ["ZK", "KK", "KB"],
        },
        "Kata": {
            "Heian Sandan (bis zum 1. Kiai)": ["Ablauf", "Technik"],
            "Wiederholungskata": ["Ablauf", "Technik"],
        },
        "Kumite": {
            "Kihon-Ippon-Kumite": [
                "Ablauf",
                "Abstand",
                "Trefferbereich",
                "Saubere Ausführung",
                "Angriffswille",
                "Kime/Geschwindigkeit",
            ],
            "Programm": [
                ("Ausgangsstellung: Tori Zenkutsu-Dachi / Uke Shizentai", -1),
                ("Bewegung: Tori Schritt vor / Uke Schritt zurück, freie Seitenwahl", -1),
                ("ZK|=>|2x|Oi-Zuki Jodan re/li / Age-Uke / Gyaku-Zuki|Oi-Zuki Jodan / Age-Uke", -1),
                ("ZK|=>|2x|Oi-Zuki Chudan re/li / Uchi-Uke / Gyaku-Zuki|Oi-Zuki Chudan / Uchi-Uke", -1),
                ("ZK|=>|2x|Mae-Geri re/li / Nagashi-Uke / Konter frei|Mae-Geri / Nagashi-Uke", -1),
                ("ZK|=>|2x|Mawashi-Geri re/li / Te-Nagashi-Uke / Konter frei|Mawashi-Geri / Te-Nagashi-Uke", -1),
                ("Hinweis: Bei den Abwehrtechniken ist auch seitliches Ausweichen zu zeigen", -1),
            ],
        },
        "Einsatz/Wille": {
            "NO_SUBCATEGORY": [("Zusatzpunkt", 1)],
        },
    }
    ,{"belt": BeltStrEnum.KYU_6,
        "Kihon": {
            "Kihon": [
                "ZK|=>|5x|Sanbon-Zuki|",
                "KK|<=|5x|Shuto-Uke / ZK Gyaku-Tate-Nukite|Shuto-Uke / Nukite",
                "ZK|=>|5x|Yoko-Uraken Jodan (Arm bleibt stehen) / Gyaku-Zuki|Uraken / Gyaku-Zuki",
                "ZK|<=|5x|Age-Uke / Gyaku-Zuki|",
                "ZK|=>|5x|Mae-Geri / Gyaku-Zuki (Zuki stehen lassen)|Mae-Geri / Gyaku-Zuki",
                "ZK|<=|5x|Uchi-Ude-Uke / Gyaku-Zuki|Uchi-Uke / Gyaku-Zuki",
                "ZK|=>|5x|Mawashi-Geri Chudan (Arme Chudan-Kamae) (Wendung)|Mawashi-Geri",
                "KB|<=>|3x|Yoko-Geri Kekomi Chudan rechts u. links, Beistellschritt (Wendung)|Yoko-Geri Kekomi",
            ],
            "Stellungen": ["ZK", "KK", "KB"],
        },
        "Kata": {
            "Heian Sandan": ["Ablauf", "Technik"],
            "Wiederholungskata": ["Ablauf", "Technik"],
        },
        "Anwendung": {
            "Bunkai": [
                ("Es sind zwei Verteidigungs-Anwendungen mit Partner aus dem Kihon-Programm und zwei Bunkai-Anwendungen aus der Kata Heian Sandan zu zeigen.", -1),
                "Verteidigungs-Anwendung 1",
                "Verteidigungs-Anwendung 2",
                "Bunkai-Anwendung 1",
                "Bunkai-Anwendung 2",
            ],
        },
        "Kumite": {
            "Kihon-Ippon-Kumite": [
                "Ablauf",
                "Abstand",
                "Trefferbereich",
                "Saubere Ausführung",
                "Angriffswille",
                "Kime/Geschwindigkeit",
            ],
            "Programm": [
                ("Ausgangsstellung: Tori Zenkutsu-Dachi / Uke Shizentai", -1),
                ("Bewegung: Tori Schritt vor / Uke Schritt zurück, freie Seitenwahl", -1),
                ("ZK|=>|2x|Oi-Zuki Jodan re/li / Age-Uke / Gyaku-Zuki|Oi-Zuki Jodan / Age-Uke", -1),
                ("ZK|=>|2x|Oi-Zuki Chudan re/li / Uchi-Uke / Gyaku-Zuki|Oi-Zuki Chudan / Uchi-Uke", -1),
                ("ZK|=>|2x|Mae-Geri re/li / Nagashi-Uke / Konter frei|Mae-Geri / Nagashi-Uke", -1),
                ("ZK|=>|2x|Mawashi-Geri re/li / Te-Nagashi-Uke / Konter frei|Mawashi-Geri / Te-Nagashi-Uke", -1),
                ("Hinweis: Bei den Abwehrtechniken ist auch seitliches Ausweichen zu zeigen", -1),
            ],
        },
        "Einsatz/Wille": {
            "NO_SUBCATEGORY": [("Zusatzpunkt", 1)],
        },
    }
    ,{"belt": BeltStrEnum.KYU_5,
        "Kihon": {
            "Kihon": [
                "ZK|=>|5x|Kizami-Zuki (YA) v Oi-Zuki (aus Kamae) (Wendung)|Kizami-Zuki / Oi-Zuki",
                "ZK|=>|5x|Gyaku-Zuki (im Stand) v Gyaku-Zuki (mit Schritt)|Gyaku-Zuki / Gyaku-Zuki",
                "ZK|<=|5x|Age-Uke / Gyaku-Age-Empi (Wendung)|Age-Uke / Age-Empi",
                "ZK|<=|5x|Gedan-Barai / Gyaku-Mawashi-Empi (Wendung)|Gedan-Barai / Mawashi-Empi",
                "KK|<=|5x|Morote-Uchi-Ude-Uke / ZK Gyaku-Zuki|Morote-Uke / Gyaku-Zuki",
                "KK|=>|5x|Shuto-Uke / ZK Gyaku-Shuto-Uchi Jodan (Wendung)|Shuto-Uke / Shuto-Uchi",
                "ZK|=>|5x|Mae-Ashi-Geri v Mawashi-Geri (aus Kamae)|Mae-Ashi-Geri / Mawashi-Geri",
                "ZK|<=|5x|Ushiro-Geri im Rückwärtsgehen ohne Drehung|Ushiro-Geri",
            ],
            "Stellungen": ["ZK", "KK", "KB"],
        },
        "Kata": {
            "Heian Yondan": ["Ablauf", "Technik"],
            "Wiederholungskata": ["Ablauf", "Technik"],
        },
        "Anwendung": {
            "Bunkai": [
                ("Es sind zwei Verteidigungs-Anwendungen mit Partner aus dem Kihon-Programm und zwei Bunkai-Anwendungen aus der Kata Heian Yondan zu zeigen.", -1),
                "Verteidigungs-Anwendung 1",
                "Verteidigungs-Anwendung 2",
                "Bunkai-Anwendung 1",
                "Bunkai-Anwendung 2",
            ],
        },
        "Kumite": {
            "Kaeshi-Kumite": [
                "Ablauf",
                "Abstand",
                "Trefferbereich",
                "Saubere Ausführung",
                "Angriffswille",
                "Kime/Geschwindigkeit",
            ],
            "Programm": [
                ("Ausgangsstellung: Tori Kamae / Uke Kamae", -1),
                ("Bewegung: Tori Schrittbewegung vorwärts / Uke Schrittbewegung zurück", -1),
                ("ZK|=>|1x|LV: Jodan-Zuki (vor) -> Age-Uke (zurück) -> Konter Jodan-Zuki (vor) -> Age-Uke (zurück) / Gyaku-Zuki|Jodan-Zuki / Age-Uke", -1),
                ("ZK|=>|1x|LV: Chudan-Zuki (vor) -> Soto-Ude-Uke (zurück) -> Konter Chudan-Zuki (vor) -> Soto-Ude-Uke (zurück) / Gyaku-Zuki|Chudan-Zuki / Soto-Uke", -1),
                ("ZK|=>|1x|LV: Mae-Geri (vor) -> Gedan-Nagashi-Uke (zurück) -> Konter Mae-Geri (vor) -> Gedan-Nagashi-Uke (zurück) / Gyaku-Zuki|Mae-Geri / Gedan-Nagashi-Uke", -1),
                ("Hinweis: Bei den Abwehrtechniken ist auch seitliches Ausweichen zu zeigen", -1),
            ],
        },
        "Einsatz/Wille": {
            "NO_SUBCATEGORY": [("Zusatzpunkt", 1)],
        },
    }
    ,{"belt": BeltStrEnum.KYU_4,
        "Kihon": {
            "Kihon": [
                "ZK|=>|5x|Oi-Zuki / Gyaku-Zuki|",
                "KK|<=|5x|Uchi-Ude-Uke / ZK Gyaku-Zuki (Wendung)|Uchi-Uke / Gyaku-Zuki",
                "ZK|<=|5x|Age-Uke / gleicher Arm Soto-Ude-Uke (mit Ausholbewegung) / Gyaku-Zuki|Age-Uke / Soto-Uke / Gyaku-Zuki",
                "ZK|=>|5x|Shuto-Uchi / Gyaku-Haito-Uchi (Wendung)|Shuto-Uchi / Haito-Uchi",
                "ZK|=>|5x|Uraken / Yoko-Geri Kekomi (vorderes Bein, mit Beistellschritt) / Gyaku-Zuki (Wendung)|Uraken / Yoko-Geri / Gyaku-Zuki",
                "ZK|=>|5x|Ushiro-Geri (Wendung)|Ushiro-Geri",
                "KB|=>|6x|Ura-Mawashi-Geri (übersetzen, oder wahlweise Ashi-Barai, aus ZK) 3x rechts u. 3x links|Ura-Mawashi-Geri / Ashi-Barai",
            ],
            "Stellungen": ["ZK", "KK", "KB"],
        },
        "Kata": {
            "Heian Godan": ["Ablauf", "Technik"],
            "Wiederholungskata": ["Ablauf", "Technik"],
        },
        "Anwendung": {
            "Bunkai": [
                ("Es sind zwei Verteidigungs-Anwendungen mit Partner aus dem Kihon-Programm und zwei Bunkai-Anwendungen aus der Kata Heian Godan zu zeigen.", -1),
                "Verteidigungs-Anwendung 1",
                "Verteidigungs-Anwendung 2",
                "Bunkai-Anwendung 1",
                "Bunkai-Anwendung 2",
            ],
        },
        "Kumite": {
            "Kaeshi-Kumite": [
                "Ablauf",
                "Abstand",
                "Trefferbereich",
                "Saubere Ausführung",
                "Angriffswille",
                "Kime/Geschwindigkeit",
            ],
            "Programm": [
                ("Ausgangsstellung: Tori Kamae / Uke Kamae", -1),
                ("Bewegung: Tori Schrittbewegung vorwärts / Uke Schrittbewegung zurück (Tai Sabaki / seitliche Ausweichbewegungen zeigen)", -1),
                ("ZK|=>|1x|LV: Jodan-Zuki (vor) -> Age-Uke (zurück) -> Konter Jodan-Zuki (vor) -> Age-Uke (zurück) / Konter frei|Jodan-Zuki / Age-Uke", -1),
                ("ZK|=>|1x|LV: Chudan-Zuki (vor) -> Soto-Ude-Uke (zurück) -> Konter Chudan-Zuki (vor) -> Soto-Ude-Uke (zurück) / Konter frei|Chudan-Zuki / Soto-Uke", -1),
                ("ZK|=>|1x|LV: Mae-Geri (vor) -> Gedan-Barai (zurück) -> Konter Mae-Geri (vor) -> Gedan-Barai (zurück) / Konter frei|Mae-Geri / Gedan-Barai", -1),
                ("ZK|=>|1x|LV: Mawashi-Geri (vor) -> Te-Nagashi-Uke (zurück) -> Konter Mawashi-Geri (vor) -> Te-Nagashi-Uke (zurück) / Konter frei|Mawashi-Geri / Te-Nagashi-Uke", -1),
            ],
        },
        "Einsatz/Wille": {
            "NO_SUBCATEGORY": [("Zusatzpunkt", 1)],
        },
    }
    ,{"belt": BeltStrEnum.KYU_3,
        "Kihon": {
            "Kihon": [
                "ZK|=>|5x|Oi-Zuki r Gedan-Barai v Oi-Zuki (Wendung)|Oi-Zuki / Gedan-Barai / Oi-Zuki",
                "ZK|=>|5x|Gyaku-Zuki / Kizami-Zuki (im Stand) v Gyaku-Zuki (aus Kamae)|Gyaku-Zuki / Kizami-Zuki / Gyaku-Zuki",
                "KK|<=|5x|Age-Uke / Mae-Ashi-Geri / ZK Gyaku-Zuki (Wendung)|Age-Uke / Mae-Ashi-Geri / Gyaku-Zuki",
                "ZK|<=|5x|Uchi-Ude-Uke / Gyaku-Zuki / Kizami-Zuki|Uchi-Uke / Gyaku-Zuki / Kizami-Zuki",
                "ZK|=>|5x|Mae-Mawashi-Geri / Ushiro-Geri (Wendung)|Mawashi-Geri / Ushiro-Geri",
                "KB|<=>|2x|Yoko-Geri-Keage (Beistellschritt) / Kekomi (nach Wendung zweimal zurück)|Yoko-Geri Keage / Kekomi",
                "ZK|=>|5x|Ura-Mawashi-Geri / Gyaku-Zuki oder alternativ 5 x Ashi-Barai (hinteres Bein) / Gyaku-Zuki (Wendung)|Ura-Mawashi-Geri / Gyaku-Zuki",
            ],
            "Stellungen": ["ZK", "KK", "KB"],
        },
        "Kata": {
            "Tekki Shodan": ["Ablauf", "Technik"],
            "Wiederholungskata": ["Ablauf", "Technik"],
        },
        "Anwendung": {
            "Bunkai": [
                ("Es sind zwei Verteidigungs-Anwendungen mit Partner aus dem Kihon-Programm und zwei Bunkai-Anwendungen aus der Kata Tekki Shodan zu zeigen.", -1),
                "Verteidigungs-Anwendung 1",
                "Verteidigungs-Anwendung 2",
                "Bunkai-Anwendung 1",
                "Bunkai-Anwendung 2",
            ],
        },
        "Kumite": {
            "Jiyu-Ippon-Kumite": [
                "Ablauf",
                "Abstand",
                "Trefferbereich",
                "Saubere Ausführung",
                "Angriffswille",
                "Kime/Geschwindigkeit",
            ],
            "Programm": [
                ("Ausgangsstellung: Tori freie Seitenwahl aus Kamae / Uke freie Seitenwahl aus Kamae", -1),
                ("Bewegung: Tori Yori-Ashi / Uke frei (Yori-Ashi/Suri-Ashi und Kai-Ashi zeigen)", -1),
                ("KM|=>|2x|Kizami-Zuki Jodan (re/li) / Abwehr und Gegenangriff frei|Kizami-Zuki Jodan", -1),
                ("KM|=>|2x|Gyaku-Zuki Chudan (re/li) / Abwehr und Gegenangriff frei|Gyaku-Zuki Chudan", -1),
                ("KM|=>|2x|Mae-Geri Chudan (re/li) / Abwehr und Gegenangriff frei|Mae-Geri Chudan", -1),
                ("KM|=>|2x|Mawashi-Geri (re/li) / Abwehr und Gegenangriff frei|Mawashi-Geri", -1),
                ("KM|=>|2x|Ushiro-Geri Chudan (re/li) / Abwehr und Gegenangriff frei|Ushiro-Geri Chudan", -1),
                ("Hinweis: Der Gegenangriff wird zu Kamae zurückgenommen.", -1),
            ],
            "Jiyu-Kumite": [
                "Abstand",
                "Angriffswille",
                "Abwechslung",
            ],
        },
        "Einsatz/Wille": {
            "NO_SUBCATEGORY": [("Zusatzpunkt", 1)],
        },
    }
    ,{"belt": BeltStrEnum.KYU_2,
        "Kihon": {
            "Kihon": [
                "ZK|=>|5x|Uraken-Uchi / Gyaku-Zuki|",
                "NA|<=|5x|Shuto-Uke / Mae-Ashi-Geri / ZK Gyaku-Tate-Nukite (Wendung)|Shuto-Uke / Mae-Ashi-Geri / Nukite",
                "ZK|<=|5x|Soto-Ude-Uke / KB Yoko-Empi / Yoko-Uraken-Uchi / ZK Gyaku-Zuki (Wendung)|Soto-Uke / Yoko-Empi / Uraken / Gyaku-Zuki",
                "SD|<=|5x|Uchi-Ude-Uke / ZK Gyaku-Zuki|Uchi-Uke / Gyaku-Zuki",
                ("(folgende Kombinationen sind aus Chudan Kamae auszuführen)", -1),
                "ZK|=>|5x|Ashi-Barai (vorderes Bein) / Uraken-Uchi v Mawashi-Geri / Gyaku-Zuki (Wendung)|Ashi-Barai / Uraken / Mawashi-Geri / Gyaku-Zuki",
                "ZK|=>|5x|Kizami-Zuki YA / Gyaku-Zuki v Ura-Mawashi oder wahlweise Kizami-Zuki YA / Gyaku-Zuki v Ashi Barai / Gyaku-Zuki (Wendung)|Kizami-Zuki / Gyaku-Zuki / Ura-Mawashi",
                "ZK|=>|5x|Kizami-Zuki YA / Ushiro-Geri / Gyaku-Zuki (Wendung)|Kizami-Zuki / Ushiro-Geri / Gyaku-Zuki",
            ],
            "Stellungen": ["ZK", "KK", "KB", "NA", "SD"],
        },
        "Kata": {
            "Bassai Dai": ["Ablauf", "Technik"],
            "Wiederholungskata": ["Ablauf", "Technik"],
        },
        "Anwendung": {
            "Bunkai": [
                ("Es sind zwei Verteidigungs-Anwendungen mit Partner aus dem Kihon-Programm und zwei Bunkai-Anwendungen aus der Kata Bassai Dai zu zeigen.", -1),
                "Verteidigungs-Anwendung 1",
                "Verteidigungs-Anwendung 2",
                "Bunkai-Anwendung 1",
                "Bunkai-Anwendung 2",
            ],
        },
        "Kumite": {
            "Jiyu-Ippon-Kumite": [
                "Ablauf",
                "Abstand",
                "Trefferbereich",
                "Saubere Ausführung",
                "Angriffswille",
                "Kime/Geschwindigkeit",
            ],
            "Programm": [
                ("Ausgangsstellung: Tori freie Seitenwahl aus Kamae / Uke freie Seitenwahl aus Kamae", -1),
                ("Bewegung: Tori Yori-Ashi vor / Uke frei (Yori-Ashi/Suri-Ashi und Kai-Ashi zeigen)", -1),
                ("KM|=>|2x|Kizami-Zuki Jodan / Gyaku-Zuki Chudan (re/li) / Abwehr und Gegenangriff frei|Kizami-Zuki / Gyaku-Zuki", -1),
                ("KM|=>|2x|Gyaku-Zuki / Gyaku-Zuki Jodan (re/li) / Abwehr und Gegenangriff frei|Gyaku-Zuki / Gyaku-Zuki Jodan", -1),
                ("KM|=>|2x|Ura-Mawashi-Geri (wahlweise Ushiro-Geri) (re/li) / Abwehr und Gegenangriff frei|Ura-Mawashi-Geri / Ushiro-Geri", -1),
                ("KM|=>|2x|Kizami-Zuki Jodan / Mawashi-Geri mit dem vorderen Bein (re/li) / Abwehr und Gegenangriff frei|Kizami-Zuki / Mawashi-Geri", -1),
                ("Hinweis: Der Gegenangriff wird zu Kamae zurückgenommen.", -1),
            ],
            "Jiyu-Kumite": [
                "Abstand",
                "Angriffswille",
                "Abwechslung",
            ],
        },
        "Einsatz/Wille": {
            "NO_SUBCATEGORY": [("Zusatzpunkt", 1)],
        },
    }
    ,{"belt": BeltStrEnum.KYU_1,
        "Kihon": {
            "Kihon": [
                ("(aus Kamae)", -1),
                "ZK|=>|5x|Kizami-Zuki (YA) / Gyaku-Zuki v Oi-Zuki|Kizami-Zuki / Gyaku-Zuki / Oi-Zuki",
                "KK|<=|5x|Gedan-Barai / Uraken (gleicher Arm stehen lassen) / ZK Gyaku-Zuki (Wendung)|Gedan-Barai / Uraken / Gyaku-Zuki",
                "SD|<=|1x|Age-Uke / ZK Gyaku-Zuki, r SD Soto-Uke / ZK Gyaku-Zuki, r SD Uchi-Ude-Uke / ZK Gyaku-Zuki, r SD Tate-Shuto-Uke / ZK Gyaku-Zuki, r SD Gedan-Barai / ZK Gyaku-Zuki (Wendung) (nach dem SD Hüfte eindrehen mit ZK)|SD Block-Serie / ZK Gyaku-Zuki",
                "KK|<=|5x|Shuto-Uke / ZK Shuto-Uchi (gleicher Arm) / Mae-Geri (hinten absetzen) / ZK Gyaku-Haito-Uchi|Shuto-Uke / Shuto-Uchi / Mae-Geri / Haito-Uchi",
                "ZK|=>|5x|Oi-Zuki r YA, NA Jodan Te-Nagashi-Uke / Mae-Mawashi-Geri / Gyaku-Zuki (Wendung)|Oi-Zuki / Te-Nagashi-Uke / Mawashi-Geri / Gyaku-Zuki",
                "ZK|=>|5x|Kizami-Zuki (YA) / Ushiro-Geri / Uraken / Gyaku-Zuki (Wendung)|Kizami-Zuki / Ushiro-Geri / Uraken / Gyaku-Zuki",
                "ZK|=>|5x|Ura-Mawashi-Geri (alternativ Yoko-Geri Kekomi) hinteres Bein (Wendung)|Ura-Mawashi-Geri / Yoko-Geri Kekomi",
            ],
            "Stellungen": ["ZK", "KK", "KB", "NA", "SD"],
        },
        "Kata": {
            "Wahlkata (Jion, Kanku Dai, Empi, Hangetsu)": ["Ablauf", "Technik"],
            "Wiederholungskata": ["Ablauf", "Technik"],
        },
        "Anwendung": {
            "Bunkai": [
                ("Es sind zwei Verteidigungs-Anwendungen mit Partner aus dem Kihon-Programm und drei Bunkai-Anwendungen aus der gewählten Kata zu zeigen.", -1),
                "Verteidigungs-Anwendung 1",
                "Verteidigungs-Anwendung 2",
                "Bunkai-Anwendung 1",
                "Bunkai-Anwendung 2",
                "Bunkai-Anwendung 3",
            ],
        },
        "Kumite": {
            "Jiyu-Ippon-Kumite": [
                "Ablauf",
                "Abstand",
                "Trefferbereich",
                "Saubere Ausführung",
                "Angriffswille",
                "Kime/Geschwindigkeit",
            ],
            "Programm": [
                ("Ausgangsstellung: Tori freie Seitenwahl aus Kamae / Uke freie Seitenwahl aus Kamae", -1),
                ("Bewegung: Tori Schritt oder Yori-Ashi vor / Uke frei (Yori-Ashi/Suri-Ashi und Kai-Ashi zeigen)", -1),
                ("KM|=>|2x|Oi-Zuki Jodan / Schritt (re/li) / Abwehr und Gegenangriff frei|Oi-Zuki Jodan", -1),
                ("KM|=>|2x|Kizami-Zuki, Yori-Ashi (re/li) / Abwehr und Gegenangriff frei|Kizami-Zuki", -1),
                ("KM|=>|2x|Uraken / Gyaku-Zuki Chudan, Suri oder Yori-Ashi (re/li) / Abwehr und Gegenangriff frei|Uraken / Gyaku-Zuki", -1),
                ("KM|=>|2x|Mawashi-Geri mit dem vorderen oder hinteren Bein (wahlweise nach Ansage) (re/li) / Abwehr und Gegenangriff frei|Mawashi-Geri", -1),
                ("KM|=>|2x|Ushiro-Geri oder Ushiro-Ura-Mawashi-Geri (wahlweise nach Ansage) (re/li) vorder- oder hinteres Bein / Abwehr und Gegenangriff frei|Ushiro-Geri / Ushiro-Ura-Mawashi-Geri", -1),
                ("Hinweis: Der Gegenangriff wird zu Kamae zurückgenommen.", -1),
            ],
            "Jiyu-Kumite": [
                "Abstand",
                "Angriffswille",
                "Abwechslung",
            ],
        },
        "Einsatz/Wille": {
            "NO_SUBCATEGORY": [("Zusatzpunkt", 1)],
        },
    }

]

AspectEntry = str | tuple[str, float | None]

def parse_aspect_entry(entry: str | tuple[str, float | None]) -> tuple[str, float, bool]:
    """Returns (aspect, max_points, is_scored)."""
    if isinstance(entry, tuple):
        raw_aspect, pts = entry
    else:
        raw_aspect, pts = entry, 3.0

    if "|" in raw_aspect:
        parts = raw_aspect.split("|")
        assert len(parts) == 5, f"Expected 5 pipe-separated parts, got {len(parts)}: {raw_aspect}"

    if pts is None or pts < 0:
        return raw_aspect, 0.0, False

    return raw_aspect, pts, True


def seed_default_programs(
    session: Session, override: bool = False
) -> list[ExamProgram]:
    if session.exec(select(ExamProgram).limit(1)).first() is not None:
        if not override:
            return []
        session.exec(delete(ExamProgram))
        session.commit()

    items: list[ExamProgramCreate] = []

    for belt_index, belt_data in enumerate(EXAM_PROGRAM_CONFIG):
        belt = belt_data["belt"]
        row_counter = 1

        for pillar, subcategories in belt_data.items():
            if pillar == "belt":
                continue

            for raw_subcat, entries in subcategories.items():
                subcategory = (
                    None
                    if raw_subcat is None or raw_subcat.upper() == "NO_SUBCATEGORY"
                    else raw_subcat
                )

                for entry in entries:
                    aspect, max_points, is_scored = parse_aspect_entry(entry)
                    items.append(
                        ExamProgramCreate(
                            target_belt=belt,
                            pillar=pillar,
                            subcategory=subcategory,
                            aspect=aspect,
                            max_points=max_points,
                            is_scored=is_scored,
                            sort_order=belt_index * 100 + row_counter,
                        )
                    )
                    row_counter += 1

    return db.exam_program.bulk_add(session, items)