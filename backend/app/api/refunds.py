import logging
from datetime import datetime, timezone
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user, require_admin
from app.models.refund import Refund, RefundStatus
from app.models.user import User
from app.schemas.refund import RefundOut, RefundReview

router = APIRouter(prefix="/api/refunds", tags=["refunds"])
logger = logging.getLogger(__name__)
audit_logger = logging.getLogger("audit")

HUMAN_REVIEW_THRESHOLD = Decimal("5000.00")


@router.get("", response_model=list[RefundOut])
def list_refunds(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = db.query(Refund)

    if current_user.role != "admin":
        query = query.filter(Refund.requested_by == current_user.id)

    return query.order_by(Refund.created_at.desc(), Refund.id.desc()).all()


@router.get("/{refund_id}", response_model=RefundOut)
def get_refund(
    refund_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    refund = db.query(Refund).filter(Refund.id == refund_id).first()

    if refund is None:
        raise HTTPException(status_code=404, detail="Refund not found")

    if current_user.role != "admin" and refund.requested_by != current_user.id:
        raise HTTPException(status_code=404, detail="Refund not found")

    return refund


@router.post("/{refund_id}/review", response_model=RefundOut)
def review_refund(
    refund_id: int,
    payload: RefundReview,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    decision = (payload.decision or "").strip().lower()
    if decision not in {"approved", "rejected"}:
        raise HTTPException(
            status_code=422,
            detail="Decision must be 'approved' or 'rejected'.",
        )

    rejection_reason = (
        payload.rejection_reason.strip()
        if payload.rejection_reason
        else None
    )
    if decision == "rejected" and not rejection_reason:
        raise HTTPException(
            status_code=422,
            detail="A rejection reason is required.",
        )

    try:
        # Lock the row so two staff requests cannot review it concurrently.
        refund = (
            db.query(Refund)
            .filter(Refund.id == refund_id)
            .with_for_update()
            .first()
        )

        if refund is None:
            raise HTTPException(status_code=404, detail="Refund not found")

        if refund.status not in {RefundStatus.pending, RefundStatus.escalated}:
            raise HTTPException(
                status_code=409,
                detail=f"Refund cannot be reviewed because its status is '{refund.status.value}'.",
            )

        # A refund above the assignment threshold must enter the escalation
        # workflow before a staff decision can be recorded.
        if (
            Decimal(str(refund.amount)) > HUMAN_REVIEW_THRESHOLD
            and refund.status != RefundStatus.escalated
        ):
            raise HTTPException(
                status_code=409,
                detail=(
                    "Refunds above ₹5,000 must be escalated before they "
                    "can be reviewed."
                ),
            )

        refund.status = (
            RefundStatus.approved
            if decision == "approved"
            else RefundStatus.rejected
        )
        refund.reviewed_by = current_user.id
        refund.reviewed_at = datetime.now(timezone.utc)
        refund.rejection_reason = rejection_reason if decision == "rejected" else None

        db.commit()
        db.refresh(refund)

    except HTTPException:
        db.rollback()
        raise
    except IntegrityError:
        db.rollback()
        logger.exception(
            "Integrity error while reviewing refund",
            extra={"refund_id": refund_id, "admin_id": current_user.id},
        )
        raise HTTPException(
            status_code=409,
            detail="This refund changed while being reviewed. Refresh and try again.",
        )
    except SQLAlchemyError:
        db.rollback()
        logger.exception(
            "Database error while reviewing refund",
            extra={"refund_id": refund_id, "admin_id": current_user.id},
        )
        raise HTTPException(
            status_code=503,
            detail="Refund review could not be saved. Please try again.",
        )

    audit_logger.info(
        "refund_review",
        extra={
            "event": f"REFUND_{decision.upper()}",
            "refund_id": refund_id,
            "admin_id": current_user.id,
        },
    )
    return refund
