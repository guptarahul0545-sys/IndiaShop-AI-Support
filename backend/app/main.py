import logging
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.database import Base, engine
from app.api import auth, orders, tickets, messages, refunds, escalations, chat, products

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(name)s %(levelname)s %(message)s")
logging.getLogger("audit").setLevel(logging.INFO)

Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="IndiaShop Support API",
    description="AI-Powered E-commerce Customer Support & Refund Management",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:5173", "http://frontend:80"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(orders.router)
app.include_router(products.router)
app.include_router(tickets.router)
app.include_router(messages.router)
app.include_router(refunds.router)
app.include_router(escalations.router)
app.include_router(chat.router)


@app.get("/health")
def health():
    return {"status": "ok"}


@app.on_event("startup")
def on_startup():
    from app.seed import seed
    seed()
