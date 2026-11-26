
from sqlalchemy import (Column, Integer, String, Text, Numeric, Boolean, DateTime,)
from sqlalchemy.sql import func

from app.core.database import Base


class Product(Base):
    __tablename__ = "products"

    id = Column(Integer, primary_key=True, index=True)

    name = Column(String(255), nullable=False)
    description = Column(Text, nullable=True)
    category = Column(String(100), nullable=False)

    price = Column(Numeric(10, 2), nullable=False)

    image_url = Column(Text, nullable=True)

    stock = Column(Integer, default=100, nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)

    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
