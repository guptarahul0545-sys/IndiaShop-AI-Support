"""Idempotent product catalogue seeding for IndiaShop.

Existing products are preserved. Missing image URLs are filled in, and any
missing demo products are inserted once by name.
"""
from decimal import Decimal

from sqlalchemy.orm import Session

from app.models.product import Product


PRODUCT_CATALOG = [
    {
        "name": "Wireless Headphones",
        "description": "Comfortable wireless headphones with clear sound.",
        "category": "Electronics",
        "price": Decimal("1499.00"),
        "stock": 50,
        "image_url": "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=900&q=85",
    },
    {
        "name": "Smart Watch",
        "description": "Smart watch with fitness and activity tracking.",
        "category": "Electronics",
        "price": Decimal("5499.00"),
        "stock": 40,
        "image_url": "https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=900&q=85",
    },
    {
        "name": "Bluetooth Speaker",
        "description": "Portable Bluetooth speaker with powerful sound.",
        "category": "Electronics",
        "price": Decimal("6999.00"),
        "stock": 60,
        "image_url": "https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?auto=format&fit=crop&w=900&q=85",
    },
    {
        "name": "Wireless Mouse",
        "description": "Ergonomic wireless mouse for everyday use.",
        "category": "Accessories",
        "price": Decimal("599.00"),
        "stock": 80,
        "image_url": "https://images.unsplash.com/photo-1527814050087-3793815479db?auto=format&fit=crop&w=900&q=85",
    },
    {
        "name": "Mechanical Keyboard",
        "description": "Mechanical keyboard for work and gaming.",
        "category": "Accessories",
        "price": Decimal("1899.00"),
        "stock": 35,
        "image_url": "https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=900&q=85",
    },
    {
        "name": "Stainless Steel Water Bottle",
        "description": "Reusable insulated stainless steel water bottle.",
        "category": "Lifestyle",
        "price": Decimal("499.00"),
        "stock": 100,
        "image_url": "https://images.unsplash.com/photo-1602143407151-7111542de6e8?auto=format&fit=crop&w=900&q=85",
    },
    {
        "name": "Fast Charging Power Bank",
        "description": "Portable high-capacity power bank for charging devices on the go.",
        "category": "Electronics",
        "price": Decimal("1299.00"),
        "stock": 45,
        "image_url": "https://images.unsplash.com/photo-1609091839311-d5365f9ff1c5?auto=format&fit=crop&w=900&q=85",
    },
    {
        "name": "Everyday Laptop Backpack",
        "description": "Lightweight backpack with a padded laptop compartment and useful storage.",
        "category": "Accessories",
        "price": Decimal("899.00"),
        "stock": 30,
        "image_url": "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=900&q=85",
    },
    {
        "name": "LED Desk Lamp",
        "description": "Adjustable LED desk lamp for focused reading and workspace lighting.",
        "category": "Lifestyle",
        "price": Decimal("799.00"),
        "stock": 25,
        "image_url": "https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=900&q=85",
    },
]


def seed_products(db: Session) -> None:
    """Insert missing catalogue products and add images to existing products."""
    added = 0
    images_added = 0

    for item in PRODUCT_CATALOG:
        product = (
            db.query(Product)
            .filter(Product.name == item["name"])
            .first()
        )

        if product is None:
            db.add(Product(**item))
            added += 1
            continue

        # Do not overwrite prices, stock, descriptions, or admin changes
        # on an existing database. Only fill a missing product image.
        if not product.image_url:
            product.image_url = item["image_url"]
            images_added += 1

    db.commit()
    print(
        f"Product catalogue checked: {added} new products added, "
        f"{images_added} existing products updated with images."
    )
