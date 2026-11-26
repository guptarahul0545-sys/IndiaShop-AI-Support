from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from app.core.database import get_db
from app.core.security import get_current_user
from app.models.ticket import Ticket
from app.models.message import Message, SenderType
from app.models.user import User
from app.schemas.message import MessageCreate, MessageOut

router = APIRouter(prefix="/api/tickets/{ticket_id}/messages", tags=["messages"])


def _check_ticket_access(ticket_id: int, current_user: User, db: Session) -> Ticket:
    ticket = db.query(Ticket).filter(Ticket.id == ticket_id).first()
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")
    if current_user.role != "admin" and ticket.customer_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied")
    return ticket


@router.get("", response_model=List[MessageOut])
def list_messages(
    ticket_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _check_ticket_access(ticket_id, current_user, db)
    return db.query(Message).filter(Message.ticket_id == ticket_id).order_by(Message.created_at.asc()).all()


@router.post("", response_model=MessageOut, status_code=201)
def send_message(
    ticket_id: int,
    payload: MessageCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    ticket = _check_ticket_access(ticket_id, current_user, db)
    content = payload.content.strip()
    if not content:
        raise HTTPException(status_code=400, detail="Message cannot be empty")

    sender_type = SenderType.customer if current_user.role == "customer" else SenderType.agent
    msg = Message(ticket_id=ticket_id, sender_type=sender_type, sender_id=current_user.id, content=content)
    db.add(msg)
    db.commit()
    db.refresh(msg)
    return msg
