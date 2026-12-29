"""Declarative base for SQLAlchemy ORM models.

Includes the naming convention recommended by the Alembic documentation so
constraints (primary keys, foreign keys, unique constraints) get
deterministic names on every platform. Without it, PostgreSQL invents
constraint names (`users_role_id_fkey`), which makes future migrations
fragile.
"""

from sqlalchemy import MetaData
from sqlalchemy.orm import DeclarativeBase

NAMING_CONVENTION: dict[str, str] = {
    "ix": "ix_%(column_0_label)s",
    "uq": "uq_%(table_name)s_%(column_0_name)s",
    "ck": "ck_%(table_name)s_%(constraint_name)s",
    "fk": "fk_%(table_name)s_%(column_0_name)s_%(referred_table_name)s",
    "pk": "pk_%(table_name)s",
}


class Base(DeclarativeBase):
    """Base class for every ORM model of the platform."""

    metadata = MetaData(naming_convention=NAMING_CONVENTION)