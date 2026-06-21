"""
main.py — CrisisIQ FastAPI Backend v2

Public endpoints:
  POST /api/reports          — text/form submission
  POST /api/reports/pdf      — PDF submission
  GET  /api/reports/{id}     — report status
  GET  /api/events           — active crisis events (public, prioritized)
  GET  /api/events/{id}      — single event detail

Admin endpoints (require X-Admin-Token header):
  POST /api/admin/login      — authenticate
  GET  /api/admin/dashboard  — stats overview
  GET  /api/admin/events     — all events with filters
  POST /api/admin/events     — manually create event
  PATCH /api/admin/events/{id} — update event status/teams
  GET  /api/admin/volunteers — all volunteer logs
  POST /api/admin/volunteers — add volunteer log
  GET  /api/admin/dumps      — all dump files
  POST /api/admin/dumps      — upload & process dump file
  GET  /api/admin/reports    — all reports

System:
  GET  /health
"""

import os, uuid, json, hashlib, logging, csv, io
from datetime import datetime, timezone, timedelta
from typing import Optional

from fastapi import FastAPI, UploadFile, File, Form, Depends, HTTPException, Header, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from dotenv import load_dotenv

from database import init_db, get_db, Report, Event, Admin, VolunteerLog, DumpFile
from schemas import (
    TextReportRequest, ReportResponse, ReportStatusResponse,
    AIInsights, EventOut, EventUpdateRequest,
    AdminLoginRequest, AdminLoginResponse,
    VolunteerLogOut, VolunteerLogCreate,
    DumpFileOut, DashboardStats, HealthResponse,
)
import nlp_engine

load_dotenv()

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s  %(levelname)-8s  %(name)s — %(message)s",
    datefmt="%H:%M:%S",
)
logger = logging.getLogger("crisisiq.main")

app = FastAPI(title="CrisisIQ API", version="2.0.0", docs_url="/docs")

FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:5173")
ADMIN_SECRET = os.getenv("ADMIN_SECRET", "crisisiq_admin_secret_2024")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[FRONTEND_URL, "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── Startup ────────────────────────────────────────────────────────────────────
@app.on_event("startup")
async def startup():
    await init_db()
    logger.info("✅ DB ready  — default admin: admin / admin123")
    logger.info("🚀 CrisisIQ v2 running  → http://localhost:8000/docs")


# ── Auth helpers ───────────────────────────────────────────────────────────────
def _make_token(username: str) -> str:
    payload = f"{username}:{ADMIN_SECRET}"
    return hashlib.sha256(payload.encode()).hexdigest()


def _check_token(x_admin_token: Optional[str] = Header(default=None)) -> str:
    if not x_admin_token:
        raise HTTPException(status_code=401, detail="Missing X-Admin-Token header")
    # token format: sha256(username:secret)  — we just check it's a valid sha256 hex
    if len(x_admin_token) != 64:
        raise HTTPException(status_code=401, detail="Invalid token")
    return x_admin_token


# ── Scoring ────────────────────────────────────────────────────────────────────
_SEV_SCORE = {"critical": 100, "high": 75, "medium": 45, "low": 20}
_TYPE_SCORE = {
    "medical": 20, "fire": 18, "flood": 15, "missing": 12,
    "shelter": 10, "food": 8, "power": 5, "road": 4, "other": 2,
}

def _priority(severity: str, emergency_type: str, affected: int) -> int:
    base = _SEV_SCORE.get(severity, 20) + _TYPE_SCORE.get(emergency_type, 2)
    base += min(affected // 5, 20)
    return min(base, 100)


# ── Shared helpers ─────────────────────────────────────────────────────────────
def _make_id(prefix: str) -> str:
    return f"{prefix}-{str(uuid.uuid4())[:6].upper()}"


def _insights_from_report(report: Report) -> AIInsights:
    return AIInsights(
        category=report.ai_category or report.emergency_type,
        confidence=report.ai_confidence or 0.0,
        locations=report.ai_locations or [],
        persons=report.ai_persons or [],
        phones=report.ai_phones or [],
        needs=report.ai_needs or [],
        injury=report.ai_injuries,
        person_count=report.ai_person_count,
    )


async def _create_event_from_analysis(
    db: AsyncSession,
    *,
    emergency_type: str,
    severity: str,
    analysis: dict,
    source: str = "report",
    source_ref: str = "",
    title_override: str = "",
) -> Event:
    location = (analysis.get("locations") or ["Unknown location"])[0]
    affected = analysis.get("person_count") or 0
    title = title_override or f"{emergency_type.capitalize()} emergency at {location}"

    event = Event(
        event_id=_make_id("EVT"),
        title=title,
        description=f"AI-classified {emergency_type} crisis. Confidence: {analysis.get('confidence', 0):.1f}%",
        emergency_type=emergency_type,
        severity=severity,
        priority_score=_priority(severity, emergency_type, affected),
        location=location,
        affected_count=affected,
        needs=analysis.get("needs", []),
        injuries=analysis.get("injury"),
        source=source,
        source_ref=source_ref,
        status="active",
        volunteers_needed=max(2, affected // 10),
        ai_tags=analysis.get("needs", []),
        ai_confidence=analysis.get("confidence"),
    )
    db.add(event)
    await db.commit()
    await db.refresh(event)
    return event


async def _save_report(db, *, emergency_type, severity, input_method, raw_text, contact, name, analysis) -> Report:
    report = Report(
        report_id=_make_id("CIQ"),
        emergency_type=emergency_type,
        severity=analysis.get("severity") or severity,
        input_method=input_method,
        raw_text=raw_text[:4000] if raw_text else "",
        contact_name=name,
        contact_phone=contact,
        ai_category=analysis["category"],
        ai_confidence=analysis["confidence"],
        ai_locations=analysis["locations"],
        ai_persons=analysis["persons"],
        ai_phones=analysis["phones"],
        ai_injuries=analysis.get("injury"),
        ai_person_count=analysis.get("person_count"),
        ai_needs=analysis["needs"],
        status="dispatched",
        processed_at=datetime.now(timezone.utc),
    )
    db.add(report)
    await db.flush()

    # auto-create active event
    event = await _create_event_from_analysis(
        db,
        emergency_type=emergency_type,
        severity=analysis.get("severity") or severity,
        analysis=analysis,
        source="report",
        source_ref=report.report_id,
    )
    report.event_id = event.event_id
    await db.commit()
    await db.refresh(report)
    logger.info("Report %s → Event %s  [%s/%s]", report.report_id, event.event_id, emergency_type, severity)
    return report


# ══════════════════════════════════════════════════════════════════════════════
# PUBLIC ROUTES
# ══════════════════════════════════════════════════════════════════════════════

@app.get("/health", response_model=HealthResponse, tags=["System"])
async def health():
    return HealthResponse(
        status="ok",
        ai_models_enabled=os.getenv("USE_AI_MODELS", "true").lower() == "true",
    )


# ── Public report submission ───────────────────────────────────────────────────
@app.post("/api/reports", response_model=ReportResponse, tags=["Reports"])
async def submit_text_report(body: TextReportRequest, db: AsyncSession = Depends(get_db)):
    raw_text = body.text
    if body.input_method == "form":
        try:
            f = json.loads(body.text)
            parts = []
            if f.get("count"):   parts.append(f"{f['count']} people affected.")
            if f.get("location"): parts.append(f"Location: {f['location']}.")
            if f.get("injuries"): parts.append(f"Injuries: {f['injuries']}.")
            if f.get("needs"):   parts.append(f"Needs: {', '.join(f['needs'])}.")
            if f.get("notes"):   parts.append(f["notes"])
            raw_text = " ".join(parts)
        except Exception:
            pass
    analysis = nlp_engine.analyze(raw_text, body.type, body.severity)
    report = await _save_report(
        db, emergency_type=body.type, severity=body.severity,
        input_method=body.input_method, raw_text=raw_text,
        contact=body.contact, name=body.name or "", analysis=analysis,
    )
    return ReportResponse(
        report_id=report.report_id, status=report.status,
        severity=report.severity, emergency_type=report.emergency_type,
        insights=_insights_from_report(report), created_at=report.created_at,
    )


@app.post("/api/reports/pdf", response_model=ReportResponse, tags=["Reports"])
async def submit_pdf_report(
    file: UploadFile = File(...),
    type: str = Form(...), severity: str = Form(...),
    contact: str = Form(...), name: str = Form(""),
    db: AsyncSession = Depends(get_db),
):
    contents = await file.read()
    if len(contents) > 10 * 1024 * 1024:
        raise HTTPException(413, "PDF must be under 10 MB")
    raw_text = nlp_engine.extract_text_from_pdf(contents)
    if not raw_text:
        raise HTTPException(422, "Could not extract text from PDF")
    analysis = nlp_engine.analyze(raw_text, type, severity)
    report = await _save_report(
        db, emergency_type=type, severity=severity, input_method="pdf",
        raw_text=raw_text, contact=contact, name=name, analysis=analysis,
    )
    return ReportResponse(
        report_id=report.report_id, status=report.status,
        severity=report.severity, emergency_type=report.emergency_type,
        insights=_insights_from_report(report), created_at=report.created_at,
    )


@app.get("/api/reports/{report_id}", response_model=ReportStatusResponse, tags=["Reports"])
async def get_report_status(report_id: str, db: AsyncSession = Depends(get_db)):
    r = (await db.execute(select(Report).where(Report.report_id == report_id.upper()))).scalar_one_or_none()
    if not r:
        raise HTTPException(404, f"Report '{report_id}' not found")
    return ReportStatusResponse(
        report_id=r.report_id, status=r.status, severity=r.severity,
        emergency_type=r.emergency_type, input_method=r.input_method,
        contact_name=r.contact_name, insights=_insights_from_report(r),
        created_at=r.created_at, processed_at=r.processed_at,
    )


# ── Public active events ───────────────────────────────────────────────────────
@app.get("/api/events", response_model=list[EventOut], tags=["Events"])
async def get_active_events(
    status: str = "active",
    severity: Optional[str] = None,
    emergency_type: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
):
    """Public endpoint — returns events sorted by priority_score descending."""
    q = select(Event).where(Event.status == status)
    if severity:
        q = q.where(Event.severity == severity)
    if emergency_type:
        q = q.where(Event.emergency_type == emergency_type)
    q = q.order_by(Event.priority_score.desc(), Event.created_at.desc())
    result = await db.execute(q)
    return result.scalars().all()


@app.get("/api/events/{event_id}", response_model=EventOut, tags=["Events"])
async def get_event(event_id: str, db: AsyncSession = Depends(get_db)):
    e = (await db.execute(select(Event).where(Event.event_id == event_id.upper()))).scalar_one_or_none()
    if not e:
        raise HTTPException(404, "Event not found")
    return e


# ══════════════════════════════════════════════════════════════════════════════
# ADMIN ROUTES
# ══════════════════════════════════════════════════════════════════════════════

@app.post("/api/admin/login", response_model=AdminLoginResponse, tags=["Admin"])
async def admin_login(body: AdminLoginRequest, db: AsyncSession = Depends(get_db)):
    r = await db.execute(select(Admin).where(Admin.username == body.username))
    admin = r.scalar_one_or_none()
    hashed = hashlib.sha256(body.password.encode()).hexdigest()
    if not admin or admin.hashed_password != hashed or not admin.is_active:
        raise HTTPException(401, "Invalid credentials")
    admin.last_login = datetime.now(timezone.utc)
    await db.commit()
    token = _make_token(admin.username)
    return AdminLoginResponse(
        token=token, username=admin.username,
        full_name=admin.full_name, role=admin.role,
    )


@app.get("/api/admin/dashboard", response_model=DashboardStats, tags=["Admin"])
async def admin_dashboard(db: AsyncSession = Depends(get_db), _=Depends(_check_token)):
    today = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)

    total_reports = (await db.execute(select(func.count(Report.id)))).scalar()
    reports_today = (await db.execute(
        select(func.count(Report.id)).where(Report.created_at >= today)
    )).scalar()

    total_events  = (await db.execute(select(func.count(Event.id)))).scalar()
    active_events = (await db.execute(
        select(func.count(Event.id)).where(Event.status == "active")
    )).scalar()
    resolved_events = (await db.execute(
        select(func.count(Event.id)).where(Event.status == "resolved")
    )).scalar()
    critical_events = (await db.execute(
        select(func.count(Event.id)).where(Event.severity == "critical", Event.status != "resolved")
    )).scalar()
    high_events = (await db.execute(
        select(func.count(Event.id)).where(Event.severity == "high", Event.status != "resolved")
    )).scalar()

    total_volunteers  = (await db.execute(select(func.count(VolunteerLog.id)))).scalar()
    volunteers_on_site = (await db.execute(
        select(func.count(VolunteerLog.id)).where(VolunteerLog.status == "on_site")
    )).scalar()

    # events by type
    type_rows = (await db.execute(
        select(Event.emergency_type, func.count(Event.id))
        .where(Event.status != "resolved")
        .group_by(Event.emergency_type)
    )).all()
    events_by_type = {row[0]: row[1] for row in type_rows}

    recent = (await db.execute(
        select(Event).order_by(Event.created_at.desc()).limit(5)
    )).scalars().all()

    return DashboardStats(
        total_reports=total_reports or 0,
        total_events=total_events or 0,
        active_events=active_events or 0,
        resolved_events=resolved_events or 0,
        critical_events=critical_events or 0,
        high_events=high_events or 0,
        total_volunteers=total_volunteers or 0,
        volunteers_on_site=volunteers_on_site or 0,
        reports_today=reports_today or 0,
        events_by_type=events_by_type,
        recent_events=recent,
    )


@app.get("/api/admin/events", response_model=list[EventOut], tags=["Admin"])
async def admin_list_events(
    status: Optional[str] = None,
    severity: Optional[str] = None,
    limit: int = 100,
    db: AsyncSession = Depends(get_db),
    _=Depends(_check_token),
):
    q = select(Event)
    if status:  q = q.where(Event.status == status)
    if severity: q = q.where(Event.severity == severity)
    q = q.order_by(Event.priority_score.desc(), Event.created_at.desc()).limit(limit)
    return (await db.execute(q)).scalars().all()


@app.post("/api/admin/events", response_model=EventOut, tags=["Admin"])
async def admin_create_event(
    title: str = Form(...),
    description: str = Form(""),
    emergency_type: str = Form(...),
    severity: str = Form(...),
    location: str = Form(""),
    affected_count: int = Form(0),
    needs: str = Form(""),          # comma-separated
    db: AsyncSession = Depends(get_db),
    _=Depends(_check_token),
):
    needs_list = [n.strip() for n in needs.split(",") if n.strip()]
    event = Event(
        event_id=_make_id("EVT"),
        title=title,
        description=description,
        emergency_type=emergency_type,
        severity=severity,
        priority_score=_priority(severity, emergency_type, affected_count),
        location=location,
        affected_count=affected_count,
        needs=needs_list,
        source="admin",
        status="active",
        volunteers_needed=max(2, affected_count // 10),
    )
    db.add(event)
    await db.commit()
    await db.refresh(event)
    return event


@app.patch("/api/admin/events/{event_id}", response_model=EventOut, tags=["Admin"])
async def admin_update_event(
    event_id: str,
    body: EventUpdateRequest,
    db: AsyncSession = Depends(get_db),
    _=Depends(_check_token),
):
    e = (await db.execute(select(Event).where(Event.event_id == event_id.upper()))).scalar_one_or_none()
    if not e:
        raise HTTPException(404, "Event not found")
    for field, val in body.model_dump(exclude_none=True).items():
        setattr(e, field, val)
    if body.status == "resolved":
        e.resolved_at = datetime.now(timezone.utc)
    e.updated_at = datetime.now(timezone.utc)
    await db.commit()
    await db.refresh(e)
    return e


# ── Volunteer logs ─────────────────────────────────────────────────────────────
@app.get("/api/admin/volunteers", response_model=list[VolunteerLogOut], tags=["Admin"])
async def admin_list_volunteers(
    event_id: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    _=Depends(_check_token),
):
    q = select(VolunteerLog).order_by(VolunteerLog.logged_at.desc())
    if event_id:
        q = q.where(VolunteerLog.event_id == event_id)
    return (await db.execute(q)).scalars().all()


@app.post("/api/admin/volunteers", response_model=VolunteerLogOut, tags=["Admin"])
async def admin_add_volunteer(
    body: VolunteerLogCreate,
    db: AsyncSession = Depends(get_db),
    _=Depends(_check_token),
):
    log = VolunteerLog(**body.model_dump())
    db.add(log)
    # increment counter on event
    e = (await db.execute(select(Event).where(Event.event_id == body.event_id))).scalar_one_or_none()
    if e:
        e.volunteers_assigned = (e.volunteers_assigned or 0) + 1
        e.updated_at = datetime.now(timezone.utc)
    await db.commit()
    await db.refresh(log)
    return log


# ── Dump file ingestion ────────────────────────────────────────────────────────
@app.get("/api/admin/dumps", response_model=list[DumpFileOut], tags=["Admin"])
async def admin_list_dumps(
    db: AsyncSession = Depends(get_db),
    _=Depends(_check_token),
):
    result = await db.execute(select(DumpFile).order_by(DumpFile.uploaded_at.desc()))
    return result.scalars().all()


@app.post("/api/admin/dumps", response_model=DumpFileOut, tags=["Admin"])
async def admin_upload_dump(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    uploaded_by: str = Form("admin"),
    db: AsyncSession = Depends(get_db),
    _=Depends(_check_token),
):
    """
    Upload a dump file (PDF, CSV, JSON, TXT).
    The file is saved immediately; NLP processing runs in the background
    and creates Event records dynamically.
    """
    contents = await file.read()
    if len(contents) > 20 * 1024 * 1024:
        raise HTTPException(413, "File must be under 20 MB")

    ext = file.filename.rsplit(".", 1)[-1].lower() if "." in file.filename else "txt"
    allowed = {"pdf", "csv", "json", "txt", "xlsx"}
    if ext not in allowed:
        raise HTTPException(400, f"Unsupported file type. Allowed: {', '.join(allowed)}")

    dump = DumpFile(
        dump_id=_make_id("DMP"),
        filename=file.filename,
        file_type=ext,
        processing_status="processing",
        uploaded_by=uploaded_by,
    )
    db.add(dump)
    await db.commit()
    await db.refresh(dump)

    # Schedule background processing
    background_tasks.add_task(_process_dump, dump.dump_id, ext, contents)
    logger.info("Dump file %s queued  filename=%s", dump.dump_id, file.filename)
    return dump


async def _process_dump(dump_id: str, ext: str, contents: bytes):
    """Background task: extract text → NLP → create events."""
    async with AsyncSessionLocal() as db:
        dump = (await db.execute(select(DumpFile).where(DumpFile.dump_id == dump_id))).scalar_one()
        try:
            text_blocks = _extract_dump_text(ext, contents)
            dump.extracted_text = "\n\n---\n\n".join(text_blocks)[:10000]

            events_created = 0
            for block in text_blocks:
                if len(block.strip()) < 20:
                    continue
                analysis = nlp_engine.analyze(block)
                if analysis["confidence"] < 5:
                    continue
                severity = analysis.get("severity") or "medium"
                await _create_event_from_analysis(
                    db,
                    emergency_type=analysis["category"],
                    severity=severity,
                    analysis=analysis,
                    source="dump",
                    source_ref=dump_id,
                )
                events_created += 1

            dump.events_created = events_created
            dump.processing_status = "done"
            dump.processing_notes = f"Extracted {len(text_blocks)} blocks, created {events_created} events."
            dump.processed_at = datetime.now(timezone.utc)
            logger.info("Dump %s processed → %d events", dump_id, events_created)
        except Exception as exc:
            dump.processing_status = "failed"
            dump.processing_notes = str(exc)
            logger.error("Dump %s failed: %s", dump_id, exc)
        await db.commit()


def _extract_dump_text(ext: str, contents: bytes) -> list[str]:
    """Return a list of text blocks from the file."""
    if ext == "pdf":
        full = nlp_engine.extract_text_from_pdf(contents)
        # split on double newline / form-feed as block boundaries
        return [b.strip() for b in full.split("\n\n") if len(b.strip()) > 30]

    if ext == "txt":
        text = contents.decode("utf-8", errors="ignore")
        return [b.strip() for b in text.split("\n\n") if len(b.strip()) > 30]

    if ext == "json":
        try:
            data = json.loads(contents.decode("utf-8", errors="ignore"))
            if isinstance(data, list):
                return [json.dumps(item) for item in data]
            return [json.dumps(data)]
        except Exception:
            return [contents.decode("utf-8", errors="ignore")]

    if ext == "csv":
        text = contents.decode("utf-8", errors="ignore")
        reader = csv.DictReader(io.StringIO(text))
        blocks = []
        for row in reader:
            block = " | ".join(f"{k}: {v}" for k, v in row.items() if v)
            if block:
                blocks.append(block)
        return blocks

    # xlsx — basic fallback without openpyxl
    if ext == "xlsx":
        import pandas as pd
        df = pd.read_excel(io.BytesIO(contents))
        blocks = []
        for _, row in df.iterrows():
            block = " | ".join(str(v) for v in row.values if str(v) != "nan")
            if block:
                blocks.append(block)
        return blocks
    return [contents.decode("utf-8", errors="ignore")[:5000]]


# ── Admin reports list ─────────────────────────────────────────────────────────
@app.get("/api/admin/reports", tags=["Admin"])
async def admin_list_reports(
    limit: int = 100,
    offset: int = 0,
    db: AsyncSession = Depends(get_db),
    _=Depends(_check_token),
):
    result = await db.execute(
        select(Report).order_by(Report.created_at.desc()).limit(limit).offset(offset)
    )
    reports = result.scalars().all()
    return {
        "total": len(reports),
        "reports": [
            {
                "report_id": r.report_id,
                "type": r.emergency_type,
                "severity": r.severity,
                "status": r.status,
                "contact": r.contact_phone,
                "event_id": r.event_id,
                "created_at": r.created_at.isoformat(),
            }
            for r in reports
        ],
    }


# needed for background tasks outside of request context
from database import AsyncSessionLocal