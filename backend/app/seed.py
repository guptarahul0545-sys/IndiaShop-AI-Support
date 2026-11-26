"""Seed the database with sample data for development/review."""
from app.models.product import Product
from app.seed_products import seed_products
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from app.core.database import SessionLocal, engine
from app.core.database import Base
from app.core.security import hash_password
from app.models.user import User, UserRole
from app.models.order import Order, OrderItem
from app.models.ticket import Ticket, TicketStatus, TicketPriority, TicketCategory
from app.models.message import Message, SenderType
from app.models.refund import Refund, RefundStatus
import hashlib


def seed():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_products(db)

        legacy_admin = (
            db.query(User)
            .filter(
                User.email == "admin@shopease.com",
                User.role == UserRole.admin,
            )
            .first()
        )
        new_admin = (
            db.query(User)
            .filter(User.email == "admin@indiashop.com")
            .first()
        )
        if legacy_admin and not new_admin:
            legacy_admin.email = "admin@indiashop.com"
            db.commit()
        elif legacy_admin and new_admin:
            print(
                "The seeded admin email could not be updated because "
                "admin@indiashop.com is already in use."
            )

        if db.query(User).count() > 0:
            print("Users already seeded. Skipping demo users and orders.")
            return
        if db.query(User).count() > 0:
            print("Database already seeded. Skipping.")
            return

        admin = User(
            name="Admin User",
            email="admin@indiashop.com",
            password_hash=hash_password("admin123"),
            role=UserRole.admin,
        )
        customer1 = User(name="Priya Sharma", email="priya@example.com", password_hash=hash_password("customer123"), role=UserRole.customer)
        customer2 = User(name="Rahul Verma", email="rahul@example.com", password_hash=hash_password("customer123"), role=UserRole.customer)
        db.add_all([admin, customer1, customer2])
        db.flush()

        now = datetime.now(timezone.utc)
        o1 = Order(
            customer_id=customer1.id,
            status="delivered",
            delivery_date=now - timedelta(days=5),
            total_amount=Decimal("1299.00"),
            category="Electronics",
            description="Bluetooth earbuds",
        )
        o2 = Order(
            customer_id=customer1.id,
            status="delivered",
            delivery_date=now - timedelta(days=20),
            total_amount=Decimal("6500.00"),
            category="Electronics",
            description="Smartwatch",
        )
        o3 = Order(
            customer_id=customer1.id,
            status="delivered",
            delivery_date=now - timedelta(days=45),
            total_amount=Decimal("899.00"),
            category="Clothing",
            description="Formal shirts (pack of 3)",
        )
        o4 = Order(
            customer_id=customer2.id,
            status="delivered",
            delivery_date=now - timedelta(days=3),
            total_amount=Decimal("3200.00"),
            category="Electronics",
            description="Mechanical keyboard",
        )
        o5 = Order(
            customer_id=customer2.id,
            status="processing",
            delivery_date=None,
            total_amount=Decimal("450.00"),
            category="Books",
            description="Python programming books (set of 2)",
        )
        db.add_all([o1, o2, o3, o4, o5])
        db.flush()

        db.add_all([
            OrderItem(order_id=o1.id, name="Bluetooth Earbuds Pro", quantity=1, price=Decimal("1299.00"), category="Electronics"),
            OrderItem(order_id=o2.id, name="SmartWatch Series X", quantity=1, price=Decimal("6500.00"), category="Electronics"),
            OrderItem(order_id=o3.id, name="White Formal Shirt", quantity=2, price=Decimal("350.00"), category="Clothing"),
            OrderItem(order_id=o3.id, name="Blue Formal Shirt", quantity=1, price=Decimal("199.00"), category="Clothing"),
            OrderItem(order_id=o4.id, name="Mechanical Keyboard TKL", quantity=1, price=Decimal("3200.00"), category="Electronics"),
            OrderItem(order_id=o5.id, name="Python Crash Course", quantity=1, price=Decimal("250.00"), category="Books"),
            OrderItem(order_id=o5.id, name="Fluent Python", quantity=1, price=Decimal("200.00"), category="Books"),
        ])

        t1 = Ticket(
            customer_id=customer1.id,
            order_id=o3.id,
            subject="Wrong size shirt received",
            description="I ordered size L but received size M. Please help with exchange.",
            category=TicketCategory.product,
            status=TicketStatus.open,
            priority=TicketPriority.medium,
        )
        t2 = Ticket(
            customer_id=customer1.id,
            order_id=o2.id,
            subject="Refund request for smartwatch",
            description="The smartwatch stopped working after 3 days. I need a refund.",
            category=TicketCategory.refund,
            status=TicketStatus.escalated,
            priority=TicketPriority.high,
        )
        t3 = Ticket(
            customer_id=customer2.id,
            order_id=o4.id,
            subject="Keyboard keys not responding",
            description="Some keys on the mechanical keyboard are not responding.",
            category=TicketCategory.product,
            status=TicketStatus.in_progress,
            priority=TicketPriority.medium,
        )
        db.add_all([t1, t2, t3])
        db.flush()

        db.add_all([
            Message(ticket_id=t1.id, sender_type=SenderType.customer, sender_id=customer1.id,
                    content="I ordered size L but received size M. Please help with exchange."),
            Message(ticket_id=t1.id, sender_type=SenderType.agent,
                    content="Hello Priya! I'm sorry about the wrong size. I can see your order. We'll arrange a free exchange. Please keep the item ready for pickup."),
            Message(ticket_id=t2.id, sender_type=SenderType.customer, sender_id=customer1.id,
                    content="The smartwatch stopped working after 3 days. I need a refund of ₹6500."),
            Message(ticket_id=t2.id, sender_type=SenderType.agent,
                    content="I've verified your order. The refund amount of ₹6,500 exceeds ₹5,000 and requires human review. Your case has been escalated. You'll hear back within 24-48 hours."),
            Message(ticket_id=t3.id, sender_type=SenderType.customer, sender_id=customer2.id,
                    content="Some keys on the mechanical keyboard are not responding after first use."),
        ])

        ikey = hashlib.sha256(f"{customer1.id}:{o2.id}:Customer requested refund via chat".encode()).hexdigest()
        refund1 = Refund(
            order_id=o2.id,
            ticket_id=t2.id,
            amount=Decimal("6500.00"),
            reason="Smartwatch stopped working after 3 days",
            status=RefundStatus.escalated,
            requested_by=customer1.id,
            idempotency_key=ikey,
        )
        db.add(refund1)
        db.flush()

        from app.models.escalation import Escalation, EscalationPriority
        esc = Escalation(
            ticket_id=t2.id,
            summary="High-value refund request: ₹6500 for order #2 (smartwatch). Customer reports device failure after 3 days.",
            priority=EscalationPriority.high,
        )
        db.add(esc)

        db.commit()
        print(" Database seeded successfully!")
        print("   Admin:      admin@indiashop.com / admin123")
        print("   Customer 1: priya@example.com / customer123")
        print("   Customer 2: rahul@example.com / customer123")

    except Exception as e:
        db.rollback()
        print(f"❌ Seed failed: {e}")
        raise
    finally:
        db.close()


if __name__ == "__main__":
    seed()
