# IndiaShop AI-Powered E-Commerce Support System

IndiaShop is a full-stack customer-support platform for managing products, orders, support tickets, AI-assisted conversations, refunds, and staff escalations.

## Submission Deliverables

- Source code: this repository
- Setup and run instructions: [Quick Start](#quick-start)
- Architecture: [Architecture](#architecture)
- Database design: [Database Schema](#database-schema)
- API documentation: [API Documentation](#api-documentation)
- Tests: [Automated Tests](#automated-tests)
- Seed accounts and data: [Demo Credentials](#demo-credentials)

## Features

### Customer

- Register and sign in with JWT authentication
- Browse products and shopping cart
- View orders and order details
- Create support tickets linked to an order
- Chat with the support agent
- Track ticket status and messages
- Request refunds and view refund status

### Administrator

- Review support dashboards and ticket queues
- Filter, search, and update tickets
- Update order delivery statuses
- Approve or reject refund requests
- Review and decide escalations
- Add internal admin notes

### AI and Support Rules

- Anthropic Claude tool selection when `ANTHROPIC_API_KEY` is configured
- Deterministic local fallback when Claude is unavailable or no API key is set
- Keyword RAG over `data/return_policy.txt` and `data/application_help.txt`
- Customer ownership checks before order, ticket, or refund access
- Server-side refund validation and idempotency
- Automatic escalation for refunds above the configured threshold
- Prompt-injection and personal-data handling
- No guessed delivery estimates or unverified address changes

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite, Tailwind CSS, React Router, Axios |
| Backend | Python 3.11+, FastAPI, SQLAlchemy 2 |
| Database | PostgreSQL 15 |
| Authentication | JWT, bcrypt |
| AI | Anthropic Claude plus deterministic fallback |
| RAG | Local keyword retrieval from text policy documents |
| Testing | Pytest, FastAPI TestClient, SQLite |
| Deployment | Docker and Docker Compose |

## Prerequisites

- Docker and Docker Compose, or
- Python 3.11+, Node.js 20+, and PostgreSQL 15
- Optional: Anthropic API key

## Quick Start

### Docker Compose

```bash
cp .env.example .env
docker compose up --build
```

Open:

- Frontend: http://localhost:5173
- Backend API: http://localhost:8000
- Swagger UI: http://localhost:8000/docs
- PostgreSQL: `localhost:5433`

Stop the application:

```bash
docker compose down
```

Remove the PostgreSQL volume and re-seed the database:

```bash
docker compose down -v
docker compose up --build
```

### Local Development

#### 1. Start PostgreSQL

Create a PostgreSQL database named `supportdb`, or adjust `DATABASE_URL` in `.env`.

#### 2. Start the backend

```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
cp ../.env.example ../.env
uvicorn app.main:app --reload --port 8000
```

When started outside Docker, use a host-accessible database URL, for example:

```text
DATABASE_URL=postgresql://postgres:postgres@localhost:5433/supportdb
```

The backend creates tables from SQLAlchemy models and runs seed logic at startup. There is no separate migration directory in this project.

#### 3. Start the frontend

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173.

## Environment Variables

Copy `.env.example` to `.env` before starting the services.

| Variable | Default | Required | Description |
|---|---|---:|---|
| `POSTGRES_DB` | `supportdb` | Docker | PostgreSQL database name |
| `POSTGRES_USER` | `postgres` | Docker | PostgreSQL username |
| `POSTGRES_PASSWORD` | `postgres` | Docker | PostgreSQL password |
| `DATABASE_URL` | Local PostgreSQL URL | Yes | SQLAlchemy database connection string |
| `SECRET_KEY` | Dev value | Yes | JWT signing secret; change in production |
| `ALGORITHM` | `HS256` | No | JWT signing algorithm |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | `60` | No | JWT lifetime |
| `ANTHROPIC_API_KEY` | Empty | No | Enables Claude; empty uses the local fallback |
| `ANTHROPIC_MODEL` | `claude-sonnet-4-6` | No | Anthropic model used by the agent |
| `ENVIRONMENT` | `development` | No | Application environment |
| `LOG_LEVEL` | `INFO` | No | Application log level |

For Docker, `docker-compose.yml` supplies the container database URL automatically. For local development, set `DATABASE_URL` to your PostgreSQL instance.

## Demo Credentials

| Role | Email | Password |
|---|---|---|
| Administrator | `admin@indiashop.com` | `admin123` |
| Customer 1 | `priya@example.com` | `customer123` |
| Customer 2 | `rahul@example.com` | `customer123` |

Seeded data includes demo products, orders, tickets, messages, refunds, and escalations.

## Architecture

```mermaid
flowchart LR
    U[Customer/Admin Browser] --> F[React Frontend]
    F -->|REST / JWT| A[FastAPI Backend]
    A -->|SQLAlchemy| P[(PostgreSQL)]
    A --> C[Support Routers]
    C --> O[AI Agent]
    O -->|Optional| X[Anthropic Claude]
    O --> R[Deterministic Tools]
    R --> P
    R --> D[Local Policy and App Help]
    A --> S[Seed and Schema Initialization]
```

The frontend calls REST endpoints exposed by FastAPI. SQLAlchemy persists users, products, orders, tickets, messages, refunds, and escalations. The AI agent may select tools, but sensitive database mutations are validated and executed only by deterministic backend code. A human-review flow is used when escalation is required.

## Database Schema

```mermaid
erDiagram
    USERS ||--o{ ORDERS : places
    USERS ||--o{ TICKET : creates
    USERS ||--o{ REFUND : requests
    ORDERS ||--o{ ORDER_ITEM : contains
    ORDERS o|--o{ TICKET : supports
    TICKET ||--o{ MESSAGE : contains
    TICKET o|--o{ REFUND : receives
    TICKET o|--o{ ESCALATION : raises
    USERS ||--o{ ESCALATION : assigned

    USERS {
        int id PK
        string name
        string email UK
        string password_hash
        string role
    }

    PRODUCTS {
        int id PK
        string name
        string category
        numeric price
        int stock
    }

    ORDERS {
        int id PK
        int customer_id FK
        string status
        numeric total_amount
        datetime delivery_date
    }

    ORDER_ITEM {
        int id PK
        int order_id FK
        int product_id FK
        int quantity
        numeric price
    }

    TICKET {
        int id PK
        int customer_id FK
        int order_id FK
        string subject
        string category
        string status
        string priority
    }

    MESSAGE {
        int id PK
        int ticket_id FK
        string sender_type
        int sender_id
        text content
    }

    REFUND {
        int id PK
        int order_id FK
        int ticket_id FK
        numeric amount
        string status
        string idempotency_key UK
    }

    ESCALATION {
        int id PK
        int ticket_id FK
        string summary
        string priority
        string decision
        text internal_note
    }
```

Schema initialization is automatic through `Base.metadata.create_all(bind=engine)`. Startup seed logic creates demo users, products, orders, tickets, messages, refunds, and escalations when the database is first populated.

## API Documentation

Interactive documentation is generated from FastAPI:

- Swagger UI: http://localhost:8000/docs
- ReDoc: http://localhost:8000/redoc
- OpenAPI JSON: http://localhost:8000/openapi.json

### Key Endpoints

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `POST` | `/api/auth/register` | Public | Register a customer |
| `POST` | `/api/auth/login` | Public | Obtain a JWT |
| `GET` | `/api/products` | Public | List products |
| `GET` | `/api/orders` | Authenticated | List accessible orders |
| `GET` | `/api/orders/{id}` | Owner/Admin | Get order details |
| `PATCH` | `/api/orders/{id}/status` | Admin | Update delivery status |
| `POST` | `/api/tickets` | Customer | Create a ticket |
| `GET` | `/api/tickets` | Authenticated | List accessible tickets |
| `PATCH` | `/api/tickets/{id}` | Admin | Update ticket status or priority |
| `GET` | `/api/tickets/{id}/messages` | Owner/Admin | Read ticket messages |
| `POST` | `/api/chat/{ticket_id}` | Owner/Admin | Send a message to the support agent |
| `GET` | `/api/refunds` | Owner/Admin | List accessible refunds |
| `POST` | `/api/refunds/{id}/review` | Admin | Approve or reject a refund |
| `GET` | `/api/escalations` | Admin | List escalations |
| `POST` | `/api/escalations/{id}/decide` | Admin | Decide an escalation |
| `GET` | `/health` | Public | Service health check |

## AI Agent

The chat agent runs through `POST /api/chat/{ticket_id}`.

With `ANTHROPIC_API_KEY` configured, Claude can select support tools. The Python application still validates ownership and policy and performs every database mutation. Without an API key or when Claude is unavailable, the deterministic local fallback handles the conversation.

### Agent Tools

| Tool | Purpose |
|---|---|
| `get_order_details` | Read an order only after ownership verification |
| `search_return_policy` | Search local return-policy text |
| `process_refund` | Validate refund eligibility and create or return a refund |
| `escalate_to_human` | Create a staff escalation |

### Server-Enforced Refund Rules

- The order must belong to the requesting customer.
- The refund must fall within the return window.
- The requested amount cannot exceed the eligible order amount.
- The workflow blocks duplicate refunds using an idempotency key.
- Refunds above the assignment threshold enter the escalation workflow.
- Missing or inaccessible order information is never disclosed across customer accounts.

## Automated Tests

```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
pytest -v
```

Tests use an isolated SQLite in-memory database, so PostgreSQL is not required for the test suite.

Coverage includes authentication, role guards, customer data isolation, ticket and message behavior, order ownership, refund eligibility, duplicate refunds, escalation decisions, prompt-injection handling, RAG retrieval, and ticket filtering.

Run a specific test module:

```bash
pytest -v tests/test_all.py
pytest -v tests/test_ai_upgrade.py
```

## Database Setup and Seed Data

For Docker, the database is initialized on first startup through the `db` service. The backend uses SQLAlchemy table creation and `app/seed.py` for initial demo records.

For a clean Docker reset:

```bash
docker compose down -v
docker compose up --build
```

For a local PostgreSQL reset, recreate the database and restart the backend:

```bash
dropdb supportdb
createdb supportdb
cd backend
uvicorn app.main:app --reload --port 8000
```

## Project Structure

```text
project/
├── docker-compose.yml
├── .env.example
├── README.md
├── data/
│   ├── application_help.txt
│   └── return_policy.txt
├── backend/
│   ├── app/
│   │   ├── ai/
│   │   ├── api/
│   │   ├── core/
│   │   ├── models/
│   │   ├── schemas/
│   │   ├── main.py
│   │   └── seed.py
│   ├── tests/
│   ├── requirements.txt
│   └── Dockerfile
└── frontend/
    ├── src/
    │   ├── components/
    │   ├── context/
    │   ├── pages/
    │   └── utils/
    ├── package.json
    └── Dockerfile
```

## Known Limitations

- No external payment gateway; refunds are simulated
- Chat uses HTTP requests rather than WebSockets
- No email or push notifications
- RAG uses local keyword retrieval rather than vector embeddings
