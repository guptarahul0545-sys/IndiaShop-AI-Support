from pydantic import BaseModel
from datetime import datetime
from typing import Optional


class MessageCreate(BaseModel):
    content: str


class MessageOut(BaseModel):
    id: int
    ticket_id: int
    sender_type: str
    sender_id: Optional[int] = None
    content: str
    created_at: datetime

    model_config = {"from_attributes": True}
