import logging
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user, require_admin
from app.models.order import Order
from app.models.ticket import (
    Ticket,
    TicketCategory,
    TicketPriority,
    TicketStatus,
)
from app.models.user import User
from app.schemas.ticket import TicketCreate, TicketOut, TicketUpdate

router = APIRouter(prefix="/api/tickets", tags=["tickets"])
logger = logging.getLogger(__name__)


@router.post("", response_model=TicketOut, status_code=201)
def create_ticket(
    payload: TicketCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Create a support ticket only.

    A refund-category ticket is a support request, not authorization to
    create a refund transaction. Refund creation must happen only after
    server-side order, policy, return-window, amount, status and idempotency
    checks in the refund workflow.
    """
    if payload.order_id is not None:
        order = (
            db.query(Order)
            .filter(Order.id == payload.order_id)
            .first()
        )

        # Use the same response for missing and inaccessible orders so
        # another customer's order existence is not disclosed.
        if order is None or (
            current_user.role != "admin"
            and order.customer_id != current_user.id
        ):
            raise HTTPException(
                status_code=404,
                detail="Order not found or unavailable.",
            )

    ticket = Ticket(
        customer_id=current_user.id,
        order_id=payload.order_id,
        subject=payload.subject.strip(),
        description=payload.description.strip(),
        category=payload.category,
        priority=payload.priority,
        status=TicketStatus.open,
    )

    try:
        db.add(ticket)
        db.commit()
        db.refresh(ticket)
        return ticket
    except Exception:
        db.rollback()
        logger.exception(
            "Failed to create support ticket",
            extra={"customer_id": current_user.id},
        )
        raise HTTPException(
            status_code=500,
            detail="Could not create the support ticket. Please try again.",
        )


@router.get("", response_model=List[TicketOut])
def list_tickets(
    status: Optional[TicketStatus] = Query(None),
    priority: Optional[TicketPriority] = Query(None),
    category: Optional[TicketCategory] = Query(None),
    search: Optional[str] = Query(None, min_length=1, max_length=255),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = db.query(Ticket)

    # Customers can only see their own tickets.
    if current_user.role != "admin":
        query = query.filter(Ticket.customer_id == current_user.id)

    if status is not None:
        query = query.filter(Ticket.status == status)
    if priority is not None:
        query = query.filter(Ticket.priority == priority)
    if category is not None:
        query = query.filter(Ticket.category == category)
    if search:
        query = query.filter(Ticket.subject.ilike(f"%{search.strip()}%"))

    return query.order_by(Ticket.created_at.desc(), Ticket.id.desc()).all()


@router.get("/{ticket_id}", response_model=TicketOut)
def get_ticket(
    ticket_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    ticket = (
        db.query(Ticket)
        .filter(Ticket.id == ticket_id)
        .first()
    )

    if ticket is None:
        raise HTTPException(status_code=404, detail="Ticket not found")

    if current_user.role != "admin" and ticket.customer_id != current_user.id:
        # Do not disclose another customer's ticket.
        raise HTTPException(status_code=404, detail="Ticket not found")

    return ticket


@router.patch("/{ticket_id}", response_model=TicketOut)
def update_ticket(
    ticket_id: int,
    payload: TicketUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    ticket = (
        db.query(Ticket)
        .filter(Ticket.id == ticket_id)
        .first()
    )

    if ticket is None:
        raise HTTPException(status_code=404, detail="Ticket not found")

    updates = payload.model_dump(exclude_unset=True)
    # internal_note belongs to an Escalation record, not the Ticket model.
    # Do not silently claim it was saved through this endpoint.
    internal_note = updates.pop("internal_note", None)
    if internal_note:
        logger.warning(
            "Internal note submitted through ticket update; use escalation "
            "review endpoint to persist it.",
            extra={"ticket_id": ticket.id, "admin_id": current_user.id},
        )

    for field, value in updates.items():
        setattr(ticket, field, value)

    try:
        db.commit()
        db.refresh(ticket)
        return ticket
    except Exception:
        db.rollback()
        logger.exception(
            "Failed to update support ticket",
            extra={"ticket_id": ticket_id, "admin_id": current_user.id},
        )
        raise HTTPException(
            status_code=500,
            detail="Could not update the ticket. Please try again.",
        )
