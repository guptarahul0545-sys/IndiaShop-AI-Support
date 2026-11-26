from pydantic import BaseModel
from datetime import datetime
from typing import Optional
from app.models.ticket import TicketStatus, TicketPriority, TicketCategory


class TicketCreate(BaseModel):
    subject: str
    description: str
    category: TicketCategory = TicketCategory.other
    order_id: Optional[int] = None
    priority: TicketPriority = TicketPriority.medium


class TicketUpdate(BaseModel):
    status: Optional[TicketStatus] = None
    priority: Optional[TicketPriority] = None
    internal_note: Optional[str] = None


class TicketOut(BaseModel):
    id: int
    customer_id: int
    order_id: Optional[int]
    subject: str
    description: str
    category: str
    status: str
    priority: str
    created_at: datetime
    updated_at: Optional[datetime]

    model_config = {"from_attributes": True}
