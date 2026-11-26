import logging
from datetime import datetime, timezone
from typing import List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import require_admin
from app.models.escalation import (
    Escalation,
    EscalationDecision,
)
from app.models.refund import Refund, RefundStatus
from app.models.ticket import Ticket, TicketStatus
from app.models.user import User
from app.schemas.escalation import EscalationOut, EscalationDecisionIn

router = APIRouter(prefix="/api/escalations", tags=["escalations"])
logger = logging.getLogger(__name__)
audit_logger = logging.getLogger("audit")


@router.get("", response_model=List[EscalationOut])
def list_escalations(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    return (
        db.query(Escalation)
        .order_by(Escalation.created_at.desc(), Escalation.id.desc())
        .all()
    )


@router.get("/{escalation_id}", response_model=EscalationOut)
def get_escalation(
    escalation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    escalation = (
        db.query(Escalation)
        .filter(Escalation.id == escalation_id)
        .first()
    )
    if escalation is None:
        raise HTTPException(status_code=404, detail="Escalation not found")
    return escalation


@router.post("/{escalation_id}/decide", response_model=EscalationOut)
def decide_escalation(
    escalation_id: int,
    payload: EscalationDecisionIn,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    decision_text = (payload.decision or "").strip().lower()
    decision_map = {
        "approved": EscalationDecision.approved,
        "rejected": EscalationDecision.rejected,
        "need_info": EscalationDecision.need_info,
    }
    if decision_text not in decision_map:
        raise HTTPException(
            status_code=422,
            detail="Decision must be approved, rejected, or need_info.",
        )

    decision = decision_map[decision_text]
    note = payload.internal_note.strip() if payload.internal_note else None

    if decision in {EscalationDecision.rejected, EscalationDecision.need_info} and not note:
        raise HTTPException(
            status_code=422,
            detail="An internal note is required when rejecting or requesting more information.",
        )

    try:
        # Lock the escalation to prevent two staff members deciding it at once.
        escalation = (
            db.query(Escalation)
            .filter(Escalation.id == escalation_id)
            .with_for_update()
            .first()
        )
        if escalation is None:
            raise HTTPException(status_code=404, detail="Escalation not found")

        if escalation.decision != EscalationDecision.pending:
            raise HTTPException(
                status_code=409,
                detail="This escalation has already been decided.",
            )

        ticket = (
            db.query(Ticket)
            .filter(Ticket.id == escalation.ticket_id)
            .with_for_update()
            .first()
        )
        if ticket is None:
            raise HTTPException(
                status_code=409,
                detail="The ticket linked to this escalation no longer exists.",
            )

        # A ticket may have multiple historical refunds; only a currently
        # escalated refund can be affected by this decision.
        escalated_refunds = (
            db.query(Refund)
            .filter(
                Refund.ticket_id == ticket.id,
                Refund.status == RefundStatus.escalated,
            )
            .with_for_update()
            .all()
        )

        if decision == EscalationDecision.approved and len(escalated_refunds) > 1:
            raise HTTPException(
                status_code=409,
                detail=(
                    "Multiple escalated refunds are linked to this ticket. "
                    "Resolve the records before approving this escalation."
                ),
            )

        escalation.decision = decision
        escalation.internal_note = note
        escalation.decided_by = current_user.id
        escalation.decided_at = datetime.now(timezone.utc)

        if decision == EscalationDecision.need_info:
            # Keep the refund escalated and awaiting staff/customer follow-up.
            ticket.status = TicketStatus.in_progress

        elif decision == EscalationDecision.approved:
            for refund in escalated_refunds:
                refund.status = RefundStatus.approved
                refund.reviewed_by = current_user.id
                refund.reviewed_at = datetime.now(timezone.utc)
                refund.rejection_reason = None
            ticket.status = TicketStatus.resolved

        elif decision == EscalationDecision.rejected:
            for refund in escalated_refunds:
                refund.status = RefundStatus.rejected
                refund.reviewed_by = current_user.id
                refund.reviewed_at = datetime.now(timezone.utc)
                refund.rejection_reason = note or "Rejected by support staff"
            ticket.status = TicketStatus.resolved

        db.commit()
        db.refresh(escalation)

    except HTTPException:
        db.rollback()
        raise
    except SQLAlchemyError:
        db.rollback()
        logger.exception(
            "Database error while deciding escalation",
            extra={"escalation_id": escalation_id, "admin_id": current_user.id},
        )
        raise HTTPException(
            status_code=503,
            detail="The escalation decision could not be saved. Please try again.",
        )

    audit_logger.info(
        "escalation_decision",
        extra={
            "event": f"ESCALATION_{decision.value.upper()}",
            "escalation_id": escalation_id,
            "ticket_id": escalation.ticket_id,
            "admin_id": current_user.id,
        },
    )
    return escalation
