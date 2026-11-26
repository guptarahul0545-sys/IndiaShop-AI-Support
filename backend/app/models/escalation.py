from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Text, Enum
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.core.database import Base
import enum


class EscalationPriority(str, enum.Enum):
    low = "low"
    medium = "medium"
    high = "high"
    urgent = "urgent"


class EscalationDecision(str, enum.Enum):
    pending = "pending"
    approved = "approved"
    rejected = "rejected"
    need_info = "need_info"


class Escalation(Base):
    __tablename__ = "escalations"

    id = Column(Integer, primary_key=True, index=True)
    ticket_id = Column(Integer, ForeignKey("tickets.id"), nullable=False, index=True)
    summary = Column(Text, nullable=False)
    priority = Column(Enum(EscalationPriority), default=EscalationPriority.medium, nullable=False)
    assigned_to = Column(Integer, ForeignKey("users.id"), nullable=True)
    decision = Column(Enum(EscalationDecision), default=EscalationDecision.pending, nullable=False)
    internal_note = Column(Text, nullable=True)
    decided_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    decided_at = Column(DateTime(timezone=True), nullable=True)

    ticket = relationship("Ticket", back_populates="escalations")
    assignee = relationship("User", foreign_keys=[assigned_to])
    decider = relationship("User", foreign_keys=[decided_by])
