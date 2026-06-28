# FoodSaver

AI-powered food expiry tracker that helps households reduce food waste. Scan receipts or photograph groceries — the app uses a vision LLM to detect items, estimate expiry dates, and track your savings over time.

---

## Features

- **AI item detection** — photograph groceries or scan a receipt; GPT-4o extracts products, quantities, prices and estimated expiry dates
- **Barcode scanning** — look up products via barcode directly in the browser
- **Expiry tracking** — color-coded dashboard (critical / soon / fresh) sorted by expiry date
- **Consume & waste tracking** — mark items as eaten or thrown away; partial-consume for bulk items (g / ml)
- **Savings score** — gamified level system tracking money saved vs. the average German household waste rate
- **Streak** — days since last wasted item
- **AI chat assistant** — in-app chat agent that can answer questions and manage items via tool calls
- **Google Sign-In** — OAuth 2.0 with JWT session tokens
- **Mobile-first UI** — bottom navigation bar, fan FAB menu, responsive cards

---

## Tech Stack

### Backend
| Layer | Technology |
|---|---|
| Framework | FastAPI + Uvicorn |
| Database | SQLite via SQLAlchemy |
| AI / Vision | OpenAI GPT-4o (image analysis, chat agent) |
| Agent framework | pydantic-ai |
| Auth | Google OAuth 2.0 + JWT (python-jose) |
| Image processing | Pillow |
| Speech (optional) | Deepgram STT, Cartesia TTS |

### Frontend
| Layer | Technology |
|---|---|
| Framework | React 19 + TypeScript |
| Build tool | Vite 8 |
| Routing | React Router v7 |
| HTTP client | Axios |
| Barcode | @zxing/browser |
| Styling | Plain CSS (CSS custom properties) |

### Infrastructure
- Docker + Docker Compose
- Nginx (serves frontend, proxies `/api/*` to backend)
- Deployable on any Docker host or Coolify

---

## Project Structure

```
foodsaver/
├── backend/
│   ├── app/
│   │   ├── api/routes/        # FastAPI route handlers
│   │   ├── core/              # Config, logging
│   │   ├── db/                # SQLAlchemy models, schemas
│   │   └── services/          # Business logic (item, LLM, barcode…)
│   ├── agent/                 # pydantic-ai agent + DB adapter
│   ├── Dockerfile
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── api/               # Axios API client
│   │   ├── components/        # UI components
│   │   ├── context/           # React contexts (User, App)
│   │   ├── hooks/             # useProducts
│   │   ├── pages/             # DashboardPage, GroceriesPage
│   │   ├── styles/            # CSS per component
│   │   └── types/             # TypeScript interfaces
│   ├── Dockerfile
│   └── vite.config.ts
├── docker-compose.yml
└── .env.example
```

---

## Getting Started

### Prerequisites

- Docker & Docker Compose
- An [OpenAI API key](https://platform.openai.com/api-keys)
- A [Google Cloud OAuth 2.0 client ID](https://console.cloud.google.com/)

### 1. Clone & configure

```bash
git clone <repo-url>
cd foodsaver
cp .env.example .env
```

Edit `.env` and fill in:

| Variable | Description |
|---|---|
| `OPENAI_API_KEY` | Your OpenAI API key |
| `OPENAI_DEFAULT_MODEL` | e.g. `gpt-4o` |
| `GOOGLE_CLIENT_ID` | OAuth 2.0 client ID |
| `VITE_GOOGLE_CLIENT_ID` | Same client ID (used at frontend build time) |
| `JWT_SECRET_KEY` | Generate with `python -c "import secrets; print(secrets.token_hex(32))"` |
| `ALLOWED_ORIGINS` | Your server IP or domain, e.g. `https://foodsaver.example.com` |

### 2. Run with Docker Compose

```bash
docker-compose up --build -d
```

The app is available at `http://localhost` (port 80).  
API docs are at `http://localhost/api/docs`.

### 3. Local development

**Backend:**
```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env  # fill in values
uvicorn app.main:app --reload --port 8000
```

**Frontend:**
```bash
cd frontend
npm install
npm run dev          # http://localhost:5173
```

> The Vite dev server proxies `/api/*` to `http://localhost:8000` — no CORS config needed locally.

---

## Environment Variables

See [`.env.example`](.env.example) for the full reference. Key variables:

```env
OPENAI_API_KEY=sk-...
GOOGLE_CLIENT_ID=...apps.googleusercontent.com
VITE_GOOGLE_CLIENT_ID=...apps.googleusercontent.com
JWT_SECRET_KEY=<32-byte hex string>
ALLOWED_ORIGINS=https://yourdomain.com
DATABASE_URL=sqlite:////data/foodsaver.db
```

Optional (voice features):
```env
DEEPGRAM_API_KEY=...
CARTESIA_API_KEY=...
```

---

## API

The FastAPI backend exposes interactive docs at `/api/docs` (Swagger UI) and `/api/redoc`.

Key endpoints:

| Method | Path | Description |
|---|---|---|
| `POST` | `/api/auth/google` | Exchange Google ID token for JWT |
| `GET` | `/api/products/` | List all items for current user |
| `POST` | `/api/images/analyse` | Upload image → AI item detection |
| `POST` | `/api/products/{id}/consume` | Mark item as consumed |
| `POST` | `/api/products/{id}/waste` | Mark item as wasted |
| `GET` | `/api/products/savings-summary` | Get score, streak, totals |
| `POST` | `/api/agent/chat` | Send message to AI chat agent |
| `GET` | `/api/barcode/{code}` | Look up product by barcode |

---

## Deployment

The included `docker-compose.yml` is production-ready:

- Backend is **not** exposed directly — Nginx proxies `/api/*` internally
- SQLite data is persisted in a named Docker volume (`foodsaver_data`)
- Backend health-check gates the frontend startup

For [Coolify](https://coolify.io/): set all environment variables in the dashboard instead of a `.env` file, then point it at this repo.

