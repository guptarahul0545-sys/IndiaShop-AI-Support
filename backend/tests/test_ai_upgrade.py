"""Regression tests for the context-aware IndiaShop AI/RAG upgrade."""
import json
from decimal import Decimal

from app.ai.agent import AgentTools, _normalize_hinglish_for_fallback
from app.ai.rag import search_application_help, search_return_policy
from app.models.order import Order
from app.models.refund import Refund


def test_rag_understands_hinglish_cart_question():
    result = search_application_help("cart me quantity kaise badhau")
    assert "change item quantities" in result.lower()


def test_rag_tolerates_order_typo_and_prioritizes_order_guidance():
    result = search_application_help("ordr track karna hai")
    assert "orders and order status" in result.lower()
    assert "tracking number" in result.lower()


def test_policy_rag_tolerates_refund_typo_and_uses_category():
    result = search_return_policy(category="Electronics", query="refnd kitne din me")
    assert "electronics category" in result.lower()
    assert "15-day return window" in result.lower()


def test_fallback_normalizes_common_hinglish_phrases():
    normalized = _normalize_hinglish_for_fallback("Mera parcel kab ayega?")
    assert "my" in normalized
    assert "order" in normalized
    assert "when" in normalized
    assert "arrive" in normalized


def test_recent_orders_tool_is_scoped_to_authenticated_customer(db, customer, customer2, order_in_window):
    other_order = Order(
        customer_id=customer2.id,
        status="processing",
        total_amount=Decimal("250.00"),
        category="Accessories",
        description="Other customer's order",
    )
    db.add(other_order)
    db.commit()

    from app.models.ticket import Ticket, TicketCategory
    ticket = Ticket(
        customer_id=customer.id,
        order_id=order_in_window.id,
        subject="Order help",
        description="Where is my order?",
        category=TicketCategory.delivery,
    )
    db.add(ticket)
    db.commit()

    result = AgentTools(db, customer.id, ticket.id).get_my_recent_orders()
    ids = [row["order_id"] for row in result["orders"]]
    assert order_in_window.id in ids
    assert other_order.id not in ids


def test_refund_tool_call_is_blocked_without_explicit_customer_intent(db, customer, ticket, order_in_window):
    tools = AgentTools(db, customer.id, ticket.id, allow_refund_action=False)
    result = json.loads(tools.run_tool("process_refund", {
        "order_id": order_in_window.id,
        "amount": float(order_in_window.total_amount),
        "reason": "defective product",
    }))

    assert "error" in result
    assert db.query(Refund).filter(Refund.order_id == order_in_window.id).count() == 0


def test_partial_refund_amount_cannot_exceed_policy_cap(db, customer, ticket, order_in_window):
    tools = AgentTools(db, customer.id, ticket.id)
    result = tools.process_refund(
        order_id=order_in_window.id,
        amount=float(order_in_window.total_amount),
        reason="opened but unused; original packaging damaged",
    )

    assert "error" in result
    assert "maximum refundable amount" in result["error"].lower()
    assert db.query(Refund).filter(Refund.order_id == order_in_window.id).count() == 0
