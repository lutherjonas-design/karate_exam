from collections.abc import Generator
from sqlite3 import Connection as SQLiteConnection

from sqlalchemy import event, inspect, text
from sqlmodel import Session, SQLModel, create_engine


# the real Interaction with the DB, that gives the session, set's how there are used (write mode etc.)
engine = create_engine(
    "sqlite:///./karate.db",
    connect_args={"check_same_thread": False},
)


@event.listens_for(engine, "connect")
def enable_sqlite_wal(
    dbapi_connection: SQLiteConnection,
    _connection_record: object,
) -> None:
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA journal_mode=WAL;")
    cursor.close()


def get_session() -> Generator[Session, None, None]:
    with Session(engine) as session:
        yield session


def init_db() -> None:
    SQLModel.metadata.create_all(engine)
    participant_columns = {
        column["name"] for column in inspect(engine).get_columns("participant")
    }
    new_columns = {
        "belt_length": "INTEGER",
        "dkv_registered": "BOOLEAN NOT NULL DEFAULT 0",
        "pass_present": "BOOLEAN NOT NULL DEFAULT 0",
        "photo_permission": "BOOLEAN NOT NULL DEFAULT 0",
    }
    with engine.begin() as connection:
        for name, definition in new_columns.items():
            if name not in participant_columns:
                connection.execute(
                    text(f"ALTER TABLE participant ADD COLUMN {name} {definition}")
                )
                if name == "photo_permission" and "photo_allowed" in participant_columns:
                    connection.execute(
                        text(
                            "UPDATE participant "
                            "SET photo_permission = photo_allowed"
                        )
                    )
