"""
Pytest fixtures using an in-memory SQLite database.
No running PostgreSQL required for tests.
"""
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.core.database import Base, get_db
from app.core.security import hash_password, create_access_token
from app.main import app
from app.models.user import User, UserRole
from app.models.order import Order, OrderItem
from app.models.ticket import Ticket, TicketCategory, TicketStatus, TicketPriority
from datetime import datetime, timedelta, timezone
from decimal import Decimal

SQLALCHEMY_TEST_URL = "sqlite:///./test.db"

engine = create_engine(SQLALCHEMY_TEST_URL, connect_args={"check_same_thread": False})
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


@pytest.fixture(scope="function")
def db():
    Base.metadata.create_all(bind=engine)
    session = TestingSessionLocal()
    try:
        yield session
    finally:
        session.close()
        Base.metadata.drop_all(bind=engine)


@pytest.fixture(scope="function")
def client(db):
    def override_get_db():
        try:
            yield db
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


@pytest.fixture
def customer(db):
    user = User(
        name="Test Customer",
        email="customer@test.com",
        password_hash=hash_password("password123"),
        role=UserRole.customer,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@pytest.fixture
def customer2(db):
    user = User(
        name="Other Customer",
        email="other@test.com",
        password_hash=hash_password("password123"),
        role=UserRole.customer,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@pytest.fixture
def admin(db):
    user = User(
        name="Admin User",
        email="admin@test.com",
        password_hash=hash_password("adminpass"),
        role=UserRole.admin,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@pytest.fixture
def customer_token(customer):
    return create_access_token({"sub": str(customer.id), "role": "customer"})


@pytest.fixture
def customer2_token(customer2):
    return create_access_token({"sub": str(customer2.id), "role": "customer"})


@pytest.fixture
def admin_token(admin):
    return create_access_token({"sub": str(admin.id), "role": "admin"})


@pytest.fixture
def order_in_window(db, customer):
    """Order delivered 5 days ago — within any return window."""
    order = Order(
        customer_id=customer.id,
        status="delivered",
        delivery_date=datetime.now(timezone.utc) - timedelta(days=5),
        total_amount=Decimal("1500.00"),
        category="Clothing",
        description="Test shirt",
    )
    db.add(order)
    db.flush()
    db.add(OrderItem(order_id=order.id, name="Test Shirt", quantity=1, price=Decimal("1500.00"), category="Clothing"))
    db.commit()
    db.refresh(order)
    return order


@pytest.fixture
def order_expired(db, customer):
    """Order delivered 60 days ago — outside any return window."""
    order = Order(
        customer_id=customer.id,
        status="delivered",
        delivery_date=datetime.now(timezone.utc) - timedelta(days=60),
        total_amount=Decimal("800.00"),
        category="Clothing",
        description="Old shirt",
    )
    db.add(order)
    db.flush()
    db.add(OrderItem(order_id=order.id, name="Old Shirt", quantity=1, price=Decimal("800.00"), category="Clothing"))
    db.commit()
    db.refresh(order)
    return order


@pytest.fixture
def order_high_value(db, customer):
    """Order with total > ₹5000 — requires escalation."""
    order = Order(
        customer_id=customer.id,
        status="delivered",
        delivery_date=datetime.now(timezone.utc) - timedelta(days=3),
        total_amount=Decimal("7000.00"),
        category="Electronics",
        description="Expensive gadget",
    )
    db.add(order)
    db.flush()
    db.add(OrderItem(order_id=order.id, name="Gadget", quantity=1, price=Decimal("7000.00"), category="Electronics"))
    db.commit()
    db.refresh(order)
    return order


@pytest.fixture
def ticket(db, customer, order_in_window):
    t = Ticket(
        customer_id=customer.id,
        order_id=order_in_window.id,
        subject="Test ticket",
        description="Need help",
        category=TicketCategory.refund,
        status=TicketStatus.open,
        priority=TicketPriority.medium,
    )
    db.add(t)
    db.commit()
    db.refresh(t)
    return t


def auth_headers(token):
    return {"Authorization": f"Bearer {token}"}
