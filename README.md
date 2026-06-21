<div align="center">

# ⬡ CrisisIQ
### AI-Powered Crisis Intelligence Platform

**Transform scattered emergency reports into coordinated rescue action — instantly.**

[![FastAPI](https://img.shields.io/badge/Backend-FastAPI-009688?style=flat-square&logo=fastapi)](https://fastapi.tiangolo.com)
[![React](https://img.shields.io/badge/Frontend-React_18-61DAFB?style=flat-square&logo=react)](https://react.dev)
[![HuggingFace](https://img.shields.io/badge/NLP-HuggingFace-FFD21E?style=flat-square&logo=huggingface)](https://huggingface.co)
[![SQLite](https://img.shields.io/badge/DB-SQLite_→_PostgreSQL-003B57?style=flat-square&logo=sqlite)](https://sqlite.org)
[![License](https://img.shields.io/badge/License-MIT-green?style=flat-square)](LICENSE)

</div>

---

## The Problem

During emergencies, rescue teams are overwhelmed by fragmented data arriving from every direction — WhatsApp messages, raw PDFs, Google Forms, phone calls. This chaos causes dangerous delays, duplicate efforts, and misallocated aid. People die waiting for help that was never properly routed.

## The Solution

CrisisIQ is a centralized command center that ingests emergency data in **any format**, uses **AI to extract and prioritize** what matters, and surfaces **actionable tasks** to the right people — automatically.

```
Public Report (text/PDF/form)
        │
        ▼
   NLP Engine (HuggingFace)
   ├── Entity extraction (location, persons, phones)
   ├── Zero-shot classification (emergency type)
   └── Severity + priority scoring
        │
        ▼
   Active Event Created ──► Public Events Feed (prioritized)
        │                         │
        │                    Volunteers see nearby events
        │                    matched to their city + skills
        ▼
   Admin Dashboard ──► Assign volunteers ──► Task appears in volunteer app
```

---

## Table of Contents

- [Live Demo Flow](#live-demo-flow)
- [Pages & Features](#pages--features)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Database Schema](#database-schema)
- [API Reference](#api-reference)
- [Local Setup](#local-setup)
- [Deployment Guide](#deployment-guide)
- [Environment Variables](#environment-variables)
- [Design System](#design-system)

---

## Live Demo Flow

Here is the end-to-end journey through the platform:

```
1. Public user visits landing page
   └── Sees live count of active incidents + top 3 event cards

2. User submits emergency report
   └── Chooses type → severity → input method (text / PDF / form)
   └── AI processes in < 90s → Event auto-created in Active Events

3. Volunteer registers with their city & skills
   └── Logs in → sees tasks assigned to them + nearby events (auto-filtered by city)
   └── Advances task status: Pending → Accepted → Travelling → On Site → Completed

4. Admin logs in (admin / admin123)
   └── Dashboard shows live stats, event breakdown by type
   └── Uploads bulk dump files (PDF/CSV/JSON/TXT) → AI creates events automatically
   └── Assigns registered volunteers to specific events
   └── Updates event status: Active → Responding → Resolved
```

---

## Pages & Features

### 1. Landing Page `/`

The public home page. Designed to work for anyone — no account needed.

- **Hero section** with live active incident count fetched from the backend in real time
- **"View Active Crisis" button** in the navbar with a red badge showing live count
- **Live Events Strip** — top 3 highest-priority active incidents shown below the hero, auto-fetched on load
- **"Become a Volunteer" CTA** banner explaining the location-matching system
- How It Works, Crisis Types, and Emergency CTA sections
- Footer links to Active Events, Volunteer Portal, and Admin Panel

---

### 2. Report Emergency `/report`

A **3-step guided wizard** for submitting emergency reports. No account required.

**Step 1 — Emergency Type**
Select from 9 categories: Flood, Fire, Medical, Shelter, Food/Water, Missing Person, Power Outage, Road Blocked, Other.

**Step 2 — Incident Details**
- Severity picker: Critical / High / Medium / Low (with plain-language descriptions)
- Three input methods:
  - **Text** — free-form description in any language/style
  - **PDF Upload** — drag and drop; text extracted automatically via PyMuPDF
  - **Structured Form** — guided fields for person count, location, injury level, immediate needs

**Step 3 — Contact Info**
Name (optional) + phone number. The report is submitted and an active event is created immediately.

After submission, the user lands on the Status Page.

---

### 3. Report Status `/status`

Shows the AI processing pipeline animating in real time (client-side simulation matching backend processing stages).

- **5-step animated pipeline**: Received → AI Parsing → Classifying → Routing → Dispatched
- **AI Analysis Results card**: entities detected, confidence score, category match, locations found, needs identified
- **Status timeline** with timestamps
- **Dispatch confirmation banner** with team name and ETA
- "What to do now" safety guidance panel

---

### 4. Active Events `/events`

The **public crisis feed** — all active events sorted by AI-computed priority score (0–100). Auto-refreshes every 30 seconds.

**Summary pills** at the top: Total Active, Critical, High, Fully Staffed.

**Filters:**
- Severity tabs: All / Critical / High / Medium / Low (with live counts per tab)
- Emergency type dropdown
- Free-text search by title or location

**Each event card (expandable):**
- Emergency type icon + title + location
- Priority ring (conic-gradient visual showing score)
- Severity badge
- Expanded view: description, affected count, injury level, source, needs chips, volunteer progress bar, assigned teams

---

### 5. Volunteer Portal `/volunteer`

A **Swiggy delivery-partner style** interface for crisis volunteers. Login persists via a token stored in React state.

**Registration (one-time):**
- Full name, phone number, PIN (4–6 digits used for login)
- **City + local area** — this is the key field. The platform uses it to auto-filter events near you — no manual searching ever needed.
- Skills: Medical/First Aid, Rescue & Evacuation, Logistics, Counselling, Food Distribution, Search Operations, Technical, Transport
- Languages spoken
- Vehicle: None / Bike / Car

**Login:**
Phone + PIN. Instant access — no email, no OTP.

**Dashboard — 3 tabs:**

| Tab | What it shows |
|---|---|
| My Tasks | Admin-assigned tasks with a live 5-step status stepper. One tap to advance: Pending → Accepted → Travelling → On Site → Completed |
| Nearby Events | Active events automatically filtered by your city. Sorted by priority score. Shows volunteer fill bar (how many more are needed). Falls back to national feed if nothing in your city. |
| Completed | History of all finished tasks with timestamps |

**Availability toggle** — mark yourself as available/unavailable. When off, admins know not to assign new tasks.

---

### 6. Admin Panel `/admin`

Secured by username + password. Default credentials: `admin` / `admin123`.

**4 tabs inside the panel:**

#### Dashboard
- 6 stat cards: Active Events, Total Reports, Total Events, Critical Now, High Priority, Volunteers
- "Active Events by Type" horizontal bar chart
- 5 most recent events with type, severity, status, and timestamp

#### Events Management
- Full table of all events (sorted by priority score)
- Status controls per event: Active → Responding → Resolved → Reopen
- **Manual event creation form**: title, description, type, severity, city, location, affected count, needs

#### Volunteers
- Table of all registered volunteer profiles with city, skills, availability, tasks completed
- Add manual volunteer log entries (legacy mode — for walk-in volunteers without accounts)
- Assign a registered volunteer to any active event via `POST /api/admin/events/{id}/assign`

#### Dump Files
- Upload any file: **PDF, CSV, JSON, TXT, XLSX**
- AI (NLP engine) extracts text blocks, classifies each one, and automatically creates active events
- Processing happens in a background task — status updates to Done/Failed with events-created count
- History table of all past uploads with processing status

---

## Tech Stack

### Frontend
| Technology | Version | Purpose |
|---|---|---|
| React | 18 | UI framework |
| Vite | 5 | Build tool & dev server |
| CSS Modules | — | Per-page styling, no UI library |
| Syne | — | Display font (headings) |
| DM Sans | — | Body font |

### Backend
| Technology | Version | Purpose |
|---|---|---|
| FastAPI | 0.111 | API framework |
| Uvicorn | 0.29 | ASGI server |
| SQLAlchemy | 2.0 | Async ORM |
| aiosqlite | 0.20 | SQLite async driver (local dev) |
| asyncpg | 0.29 | PostgreSQL async driver (production) |
| HuggingFace Transformers | 4.41 | NLP models |
| PyTorch | 2.3 | Model runtime |
| PyMuPDF | 1.24 | PDF text extraction |
| Pydantic | 2.7 | Request/response validation |

### AI Models (HuggingFace)
| Model | Purpose |
|---|---|
| `dbmdz/bert-large-cased-finetuned-conll03-english` | Named Entity Recognition — extracts locations, persons, phone numbers |
| `facebook/bart-large-mnli` | Zero-shot classification — categorizes emergency type with confidence score |

> Set `USE_AI_MODELS=false` in `.env` to use the fast keyword/regex fallback instead. No download needed, good for demos.

---

## Project Structure

```
crisisiq/
├── crisis-platform-v3/              ← React Frontend
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   ├── vercel.json                  ← SPA routing for Vercel
│   └── src/
│       ├── main.jsx                 ← App entry point
│       ├── App.jsx                  ← Client-side router (6 pages)
│       ├── styles/
│       │   └── globals.css          ← Design system, CSS variables, utilities
│       └── pages/
│           ├── LandingPage.jsx/.css ← Home page with live events strip
│           ├── ReportPage.jsx/.css  ← 3-step emergency submission wizard
│           ├── StatusPage.jsx/.css  ← AI processing pipeline + status
│           ├── ActiveEventsPage.jsx/.css ← Public prioritized crisis feed
│           ├── AdminPage.jsx/.css   ← Admin dashboard + dump uploader
│           └── VolunteerPage.jsx/.css   ← Volunteer registration + task feed
│
└── crisis-backend-v3/               ← FastAPI Backend
    ├── main.py                      ← All API routes (26 endpoints)
    ├── database.py                  ← SQLAlchemy ORM models (7 tables)
    ├── schemas.py                   ← Pydantic request/response models
    ├── nlp_engine.py                ← HuggingFace NLP + PDF extraction
    ├── requirements.txt
    ├── Procfile                     ← For Railway/Render deployment
    └── .env.example                 ← Environment variable template
```

---

## Database Schema

7 tables, all created automatically on first startup.

```
┌─────────────────────────────────────────────────────────────────────┐
│  reports                          events                            │
│  ─────────────────────            ────────────────────────          │
│  report_id  PK                    event_id  PK                      │
│  emergency_type                   title                             │
│  severity                         emergency_type                    │
│  input_method  (text/pdf/form)    severity                          │
│  raw_text                         priority_score  (0–100)           │
│  contact_name                     location                          │
│  contact_phone                    city            ← volunteer match │
│  ai_category                      affected_count                    │
│  ai_confidence                    needs           (JSON array)      │
│  ai_locations  (JSON)             source  (report/dump/admin)       │
│  ai_persons    (JSON)             status  (active/responding/       │
│  ai_phones     (JSON)                      resolved)               │
│  ai_injuries                      volunteers_needed                 │
│  ai_person_count                  volunteers_assigned               │
│  ai_needs      (JSON)             ai_tags         (JSON)            │
│  status                           created_at                        │
│  event_id  FK ──────────────────► updated_at                        │
│  created_at                       resolved_at                       │
│  processed_at                                                        │
├─────────────────────────────────────────────────────────────────────┤
│  volunteer_profiles               volunteer_tasks                   │
│  ───────────────────────          ──────────────────────            │
│  volunteer_id  PK                 task_id  PK                       │
│  phone  UNIQUE                    volunteer_id  FK                  │
│  hashed_pin                       event_id  FK                      │
│  full_name                        role                              │
│  city          ← location match   instructions                      │
│  area                             status  (pending/accepted/        │
│  skills        (JSON)                      en_route/on_site/        │
│  languages     (JSON)                      completed/cancelled)     │
│  vehicle                          assigned_at                       │
│  is_available                     accepted_at                       │
│  tasks_completed                  completed_at                      │
│  rating                                                             │
├─────────────────────────────────────────────────────────────────────┤
│  admins                           dump_files                        │
│  ─────────────────                ──────────────────────            │
│  username  PK                     dump_id  PK                       │
│  hashed_password                  filename                          │
│  full_name                        file_type  (pdf/csv/json/txt)     │
│  role                             extracted_text                    │
│  is_active                        events_created                    │
│  last_login                       processing_status                 │
│                                   uploaded_by                       │
│  volunteer_logs (legacy)          processed_at                      │
│  ──────────────────────                                             │
│  event_id  FK                                                       │
│  volunteer_name                                                      │
│  role / status / notes                                              │
└─────────────────────────────────────────────────────────────────────┘
```

---

## API Reference

Full interactive docs available at `http://localhost:8000/docs` (Swagger UI) when the backend is running.

### Public — No Auth Required

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/health` | Health check + AI model status |
| `POST` | `/api/reports` | Submit text or form emergency report |
| `POST` | `/api/reports/pdf` | Submit PDF emergency report |
| `GET` | `/api/reports/{id}` | Fetch report status by ID |
| `GET` | `/api/events` | Get active events (sorted by priority). Query params: `status`, `severity`, `emergency_type`, `city` |
| `GET` | `/api/events/{id}` | Get single event detail |

### Volunteer — `X-Volunteer-Token` Header Required

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/volunteers/register` | Create volunteer account |
| `POST` | `/api/volunteers/login` | Login, returns token |
| `GET` | `/api/volunteers/me` | Get own profile |
| `GET` | `/api/volunteers/nearby-events` | Events filtered by volunteer's city |
| `GET` | `/api/volunteers/tasks` | My assigned tasks with event details |
| `PATCH` | `/api/volunteers/tasks/{id}` | Update task status |
| `PATCH` | `/api/volunteers/availability` | Toggle available/unavailable |

### Admin — `X-Admin-Token` Header Required

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/admin/login` | Admin login, returns token |
| `GET` | `/api/admin/dashboard` | Full stats for dashboard |
| `GET` | `/api/admin/events` | List all events with filters |
| `POST` | `/api/admin/events` | Manually create event |
| `PATCH` | `/api/admin/events/{id}` | Update event status/teams |
| `POST` | `/api/admin/events/{id}/assign` | Assign volunteer to event |
| `GET` | `/api/admin/volunteers` | List all registered volunteers |
| `GET` | `/api/admin/volunteer-logs` | Legacy volunteer log entries |
| `POST` | `/api/admin/volunteer-logs` | Add legacy volunteer log |
| `GET` | `/api/admin/reports` | List all submitted reports |
| `GET` | `/api/admin/dumps` | List all dump file uploads |
| `POST` | `/api/admin/dumps` | Upload and process dump file |

---

## Local Setup

### Prerequisites

- Node.js v18+
- Python 3.10+
- Git

### 1. Clone or unzip

```bash
# If using the zip
unzip crisisiq-v3-full.zip
cd crisisiq-v3-full
```

### 2. Start the Backend

```bash
cd crisis-backend-v3

# Create virtual environment
python -m venv venv
source venv/bin/activate       # Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Configure environment
cp .env.example .env
# Edit .env — defaults work out of the box for local dev

# Start server
uvicorn main:app --reload --port 8000
```

First run downloads HuggingFace models (~1.5 GB). To skip this, set `USE_AI_MODELS=false` in `.env`.

Backend runs at: `http://localhost:8000`
API docs at: `http://localhost:8000/docs`
Default admin: `admin` / `admin123`

### 3. Start the Frontend

```bash
# In a new terminal
cd crisis-platform-v3

npm install
npm run dev
```

Frontend runs at: `http://localhost:5173`

### 4. Explore

| URL | Page |
|-----|------|
| `localhost:5173` | Landing page |
| `localhost:5173` → Report Emergency | Submit a crisis report |
| `localhost:5173` → Active Crisis | Live events feed |
| `localhost:5173` → Volunteer | Volunteer portal |
| `localhost:5173` → Admin Panel | Admin dashboard |

---

## Deployment Guide

### Architecture

```
Vercel (React)  ──── HTTPS ────►  Railway / Render (FastAPI)
                                          │
                                    Neon / Supabase (PostgreSQL)
```

### Step 1 — PostgreSQL (Neon — free)

1. Create account at [neon.tech](https://neon.tech)
2. Create a new project
3. Copy the connection string:
   ```
   postgresql://user:pass@ep-xxx.neon.tech/neondb?sslmode=require
   ```

Update `database.py` engine line:
```python
connect_args = {"ssl": "require"} if "postgresql" in DATABASE_URL else {}
engine = create_async_engine(DATABASE_URL, echo=False, connect_args=connect_args)
```

Add `asyncpg==0.29.0` to `requirements.txt` and remove `aiosqlite`.

### Step 2 — Backend on Railway

1. Push `crisis-backend-v3/` to a GitHub repo
2. Go to [railway.app](https://railway.app) → New Project → Deploy from GitHub
3. Add environment variables (see table below)
4. Railway reads the `Procfile` automatically:
   ```
   web: uvicorn main:app --host 0.0.0.0 --port $PORT
   ```
5. Copy your Railway URL: `https://crisisiq-backend.up.railway.app`

### Step 3 — Frontend on Vercel

Update all 5 pages — replace:
```js
const API = "http://localhost:8000";
```
with:
```js
const API = import.meta.env.VITE_API_URL || "http://localhost:8000";
```

Add `vercel.json` to `crisis-platform-v3/`:
```json
{
  "rewrites": [{ "source": "/(.*)", "destination": "/" }]
}
```

Deploy:
```bash
cd crisis-platform-v3
npx vercel
```

In Vercel dashboard → Settings → Environment Variables:
```
VITE_API_URL = https://crisisiq-backend.up.railway.app
```

### Step 4 — Connect CORS

Set `FRONTEND_URL=https://your-app.vercel.app` in Railway env vars and redeploy.

---

## Environment Variables

### Backend (`.env`)

| Variable | Default | Description |
|----------|---------|-------------|
| `DATABASE_URL` | `sqlite+aiosqlite:///./crisisiq.db` | Database connection string |
| `FRONTEND_URL` | `http://localhost:5173` | Frontend origin for CORS |
| `ADMIN_SECRET` | `crisisiq_admin_secret_2024` | Salt for admin token generation |
| `VOL_SECRET` | `crisisiq_vol_secret_2024` | Salt for volunteer token generation |
| `USE_AI_MODELS` | `true` | Set `false` for fast keyword fallback (no model download) |
| `NER_MODEL` | `dbmdz/bert-large-cased-finetuned-conll03-english` | HuggingFace NER model |
| `CLASSIFIER_MODEL` | `facebook/bart-large-mnli` | HuggingFace classifier model |
| `PORT` | `8000` | Server port (auto-set by Railway/Render) |

### Frontend (`.env.production`)

| Variable | Description |
|----------|-------------|
| `VITE_API_URL` | Full URL of deployed backend, e.g. `https://crisisiq-backend.up.railway.app` |

---

## Design System

The entire UI uses a single CSS variable system defined in `globals.css`. No external UI library.

### Color Tokens

| Token | Value | Usage |
|-------|-------|-------|
| `--bg-primary` | `#0a0b0e` | Page background |
| `--bg-card` | `#13151c` | Card surfaces |
| `--text-primary` | `#f0f1f5` | Main text |
| `--text-secondary` | `#8b8fa8` | Subdued text |
| `--accent-red` | `#ff3b3b` | Primary action / critical |
| `--critical` | `#ff3b3b` | Critical severity |
| `--high` | `#f97316` | High severity |
| `--medium` | `#f59e0b` | Medium severity |
| `--low` | `#10b981` | Low severity / success |
| `--accent-green` | `#10b981` | Volunteer / positive states |
| `--accent-blue` | `#3b82f6` | Info / accepted state |

### Typography

| Font | Weight | Usage |
|------|--------|-------|
| Syne | 700–800 | All headings, labels, numbers |
| DM Sans | 300–500 | All body text, inputs, buttons |

### Severity Priority System

Priority score (0–100) is computed as:

```
score = severity_base + type_base + min(affected_count ÷ 5, 20)

severity_base:  critical=100  high=75  medium=45  low=20
type_base:      medical=20  fire=18  flood=15  missing=12
                shelter=10  food=8   power=5   road=4   other=2
```

Events on the Active Events page and in the Volunteer "Nearby Events" tab are sorted by this score descending — highest urgency always appears first.

---

## Key Design Decisions

**Why SQLite locally?** Zero setup. Works out of the box, perfect for development and demos. Switch to Postgres with one env var change for production.

**Why SHA-256 for auth tokens?** This is a crisis response tool where simplicity and reliability matter. In production, upgrade to JWT with proper expiry using `python-jose`.

**Why keyword fallback for NLP?** HuggingFace models are 1.5 GB and require 4 GB RAM. Free cloud tiers often have 512 MB. The keyword engine gives usable classification instantly with no download.

**Why city-based volunteer matching?** During a crisis, volunteers need to act within minutes. Asking them to manually search and filter wastes critical time. Automatic city-matching mirrors how delivery apps work — show you what's near you, in priority order, without any friction.

**Why one commit per report+event?** The v2 bug (reports not appearing in active events) happened because `_create_event_from_analysis` committed inside itself while `_save_report` had already flushed the session. v3 builds both ORM objects, links them (`report.event_id = event.event_id`), and commits exactly once.

---

## Roadmap

- [ ] WebSocket live updates (replace 30s polling on events page)
- [ ] JWT authentication with token expiry
- [ ] SMS notifications via Twilio when a task is assigned
- [ ] Map view on Active Events page (Leaflet.js + OpenStreetMap)
- [ ] WhatsApp webhook ingestion (Twilio / Meta API)
- [ ] Volunteer rating system after task completion
- [ ] Multi-language NLP support (Telugu, Hindi)
- [ ] Mobile app (React Native, same API)

---

## License

MIT — free to use, modify, and deploy for humanitarian purposes.

---

<div align="center">
  <strong>⬡ CrisisIQ</strong> · Built to save lives, not win design awards.<br/>
  For real emergencies, always call <strong>112</strong>.
</div># AI-Crisis-Intelligence
