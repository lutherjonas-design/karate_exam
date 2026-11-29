from collections.abc import Generator
from sqlite3 import Connection as SQLiteConnection

from sqlalchemy import event
from sqlmodel import Session, SQLModel, create_engine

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
