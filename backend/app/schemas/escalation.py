from pydantic import BaseModel
from datetime import datetime
from typing import Optional


class EscalationOut(BaseModel):
    id: int
    ticket_id: int
    summary: str
    priority: str
    assigned_to: Optional[int]
    decision: str
    internal_note: Optional[str]
    decided_by: Optional[int]
    created_at: datetime
    decided_at: Optional[datetime]

    model_config = {"from_attributes": True}


class EscalationDecisionIn(BaseModel):
    decision: str  # approved / rejected / need_info
    internal_note: Optional[str] = None
