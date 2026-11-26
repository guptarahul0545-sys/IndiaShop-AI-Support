from pydantic import BaseModel
from datetime import datetime
from typing import Optional
from decimal import Decimal


class RefundOut(BaseModel):
    id: int
    order_id: int
    ticket_id: Optional[int]
    amount: Decimal
    reason: str
    status: str
    requested_by: int
    reviewed_by: Optional[int]
    rejection_reason: Optional[str]
    created_at: datetime
    reviewed_at: Optional[datetime]

    model_config = {"from_attributes": True}


class RefundReview(BaseModel):
    decision: str  # "approved" or "rejected"
    rejection_reason: Optional[str] = None
