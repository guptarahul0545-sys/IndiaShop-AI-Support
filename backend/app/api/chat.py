import logging

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.ai.agent import run_agent
from app.core.database import get_db
from app.core.security import get_current_user
from app.models.message import Message, SenderType
from app.models.ticket import Ticket
from app.models.user import User

router = APIRouter(prefix="/api/chat", tags=["chat"])
logger = logging.getLogger(__name__)


class ChatIn(BaseModel):
    message: str = Field(..., min_length=1, max_length=4000)


class ChatOut(BaseModel):
    response: str
    ticket_id: int


@router.post("/{ticket_id}", response_model=ChatOut)
def chat(
    ticket_id: int,
    payload: ChatIn,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Persist a customer message, run the support agent, and persist its reply."""
    ticket = db.query(Ticket).filter(Ticket.id == ticket_id).first()
    if ticket is None:
        raise HTTPException(status_code=404, detail="Ticket not found")

    if current_user.role != "admin" and ticket.customer_id != current_user.id:
        raise HTTPException(status_code=404, detail="Ticket not found")

    message_text = payload.message.strip()
    if not message_text:
        raise HTTPException(status_code=422, detail="Message cannot be empty")

    if len(message_text) > 4000:
        raise HTTPException(status_code=422, detail="Message is too long")

    # Save the customer's message first so it is not lost if the AI provider
    # is unavailable. Do not claim that the AI handled it if generation fails.
    customer_message = Message(
        ticket_id=ticket_id,
        sender_type=SenderType.customer,
        sender_id=current_user.id,
        content=message_text,
    )
    try:
        db.add(customer_message)
        db.commit()
        db.refresh(customer_message)
    except SQLAlchemyError:
        db.rollback()
        logger.exception(
            "Could not persist customer chat message",
            extra={"ticket_id": ticket_id},
        )
        raise HTTPException(
            status_code=503,
            detail="Your message could not be saved. Please try again.",
        )

    # Fetch the newest 20 prior messages and restore chronological order.
    # Exclude the current message because run_agent receives it separately.
    history_records = (
        db.query(Message)
        .filter(
            Message.ticket_id == ticket_id,
            Message.id != customer_message.id,
        )
        .order_by(Message.created_at.desc(), Message.id.desc())
        .limit(20)
        .all()
    )
    history_records.reverse()

    conversation_history = []
    for item in history_records:
        role = (
            "user"
            if item.sender_type == SenderType.customer
            else "assistant"
        )
        conversation_history.append({"role": role, "content": item.content})

    # Admin messages operate on the ticket owner's customer context.
    customer_id = (
        ticket.customer_id
        if current_user.role == "admin"
        else current_user.id
    )

    try:
        ai_response = run_agent(
            db=db,
            ticket_id=ticket_id,
            customer_id=customer_id,
            conversation_history=conversation_history,
            new_message=message_text,
            ticket_context={
                "subject": ticket.subject,
                "description": ticket.description,
                "category": ticket.category.value if hasattr(ticket.category, "value") else str(ticket.category),
                "order_id": ticket.order_id,
                "status": ticket.status.value if hasattr(ticket.status, "value") else str(ticket.status),
            },
        )
    except Exception:
        logger.exception(
            "Support agent failed to generate a response",
            extra={"ticket_id": ticket_id},
        )
        raise HTTPException(
            status_code=503,
            detail=(
                "Your message was saved, but the support assistant is "
                "temporarily unavailable. Please try again or contact support."
            ),
        )

    if not isinstance(ai_response, str) or not ai_response.strip():
        logger.error(
            "Support agent returned an empty or invalid response",
            extra={"ticket_id": ticket_id},
        )
        raise HTTPException(
            status_code=503,
            detail=(
                "Your message was saved, but the support assistant could not "
                "produce a response. Please try again or contact support."
            ),
        )

    agent_message = Message(
        ticket_id=ticket_id,
        sender_type=SenderType.agent,
        sender_id=None,
        content=ai_response.strip(),
    )
    try:
        db.add(agent_message)
        db.commit()
    except SQLAlchemyError:
        db.rollback()
        logger.exception(
            "Could not persist support agent response",
            extra={"ticket_id": ticket_id},
        )
        raise HTTPException(
            status_code=503,
            detail=(
                "The assistant generated a response, but it could not be "
                "saved. Please retry or contact support."
            ),
        )

    return ChatOut(response=ai_response.strip(), ticket_id=ticket_id)
