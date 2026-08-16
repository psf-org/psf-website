from sqlalchemy.orm import DeclarativeBase


class ApexBase(DeclarativeBase):
    """Separate base so accounts models and apex models stay in distinct metadata."""

    pass
