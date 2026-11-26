
import logging
from datetime import datetime, timezone
from typing import List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_db
from app.core.security import get_current_user, require_admin
from app.models.order import Order, OrderItem
from app.models.product import Product
from app.models.user import User
from app.schemas.order import (
    OrderCreate,
    OrderDeliveryStatus,
    OrderOut,
    OrderStatusUpdate,
)

router = APIRouter(prefix="/api/orders", tags=["orders"])
logger = logging.getLogger(__name__)


@router.get("", response_model=List[OrderOut])
def list_orders(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if current_user.role == "admin":
        orders = (
            db.query(Order)
            .options(joinedload(Order.items))
            .order_by(Order.created_at.desc())
            .all()
        )
    else:
        orders = (
            db.query(Order)
            .options(joinedload(Order.items))
            .filter(Order.customer_id == current_user.id)
            .order_by(Order.created_at.desc())
            .all()
        )

    return orders


@router.get("/{order_id}", response_model=OrderOut)
def get_order(
    order_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    order = (
        db.query(Order)
        .options(joinedload(Order.items))
        .filter(Order.id == order_id)
        .first()
    )

    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    if current_user.role != "admin" and order.customer_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied")

    return order


@router.patch("/{order_id}/status", response_model=OrderOut)
def update_order_status(
    order_id: int,
    payload: OrderStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    order = (
        db.query(Order)
        .options(joinedload(Order.items))
        .filter(Order.id == order_id)
        .first()
    )
    if order is None:
        raise HTTPException(status_code=404, detail="Order not found")

    next_status = payload.status.value
    if next_status == OrderDeliveryStatus.delivered.value:
        if order.delivery_date is None:
            order.delivery_date = datetime.now(timezone.utc)
    else:
        order.delivery_date = None
    order.status = next_status

    try:
        db.commit()
        db.refresh(order)
    except SQLAlchemyError:
        db.rollback()
        logger.exception(
            "Could not update order delivery status",
            extra={"order_id": order_id, "admin_id": current_user.id},
        )
        raise HTTPException(
            status_code=503,
            detail="The order status could not be updated. Please try again.",
        )

    return order


@router.post("", response_model=OrderOut, status_code=201)
def create_order(
    order_data: OrderCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    try:
        order_items = []
        total_amount = 0
        categories = set()
        descriptions = []

        for item in order_data.items:
            product = (
                db.query(Product)
                .filter(
                    Product.id == item.product_id,
                    Product.is_active == True
                )
                .with_for_update()
                .first()
            )

            if not product:
                raise HTTPException(
                    status_code=404,
                    detail=f"Product {item.product_id} not found"
                )

            if product.stock < item.quantity:
                raise HTTPException(
                    status_code=400,
                    detail=f"Insufficient stock for {product.name}. Available: {product.stock}"
                )

            item_total = product.price * item.quantity
            total_amount += item_total
            categories.add(product.category)
            descriptions.append(f"{product.name} x {item.quantity}")

            order_items.append(
                OrderItem(
                    name=product.name,
                    quantity=item.quantity,
                    price=product.price,
                    category=product.category
                )
            )

            product.stock -= item.quantity

        order = Order(
            customer_id=current_user.id,
            status="processing",
            delivery_date=None,
            total_amount=total_amount,
            category=(
                list(categories)[0]
                if len(categories) == 1
                else "Mixed"
            ),
            description=", ".join(descriptions),
            items=order_items
        )

        db.add(order)
        db.commit()
        db.refresh(order)

        return order

    except HTTPException:
        db.rollback()
        raise
    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Unable to create order"
        )
