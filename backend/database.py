"""
database.py — Async SQLite + ORM models
Tables: reports, events, admins, volunteer_logs, dump_files
"""
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession
from sqlalchemy.orm import DeclarativeBase, mapped_column, Mapped
from sqlalchemy import String, Integer, Float, Text, DateTime, JSON, Boolean
from datetime import datetime, timezone
import os
from dotenv import load_dotenv

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite+aiosqlite:///./crisisiq.db")
engine = create_async_engine(DATABASE_URL, echo=False)
AsyncSessionLocal = async_sessionmaker(engine, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


# ── Reports (public submissions) ───────────────────────────────────────────────
class Report(Base):
    __tablename__ = "reports"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    report_id: Mapped[str] = mapped_column(String(20), unique=True, index=True)

    emergency_type: Mapped[str] = mapped_column(String(50))
    severity: Mapped[str] = mapped_column(String(20))
    input_method: Mapped[str] = mapped_column(String(20))
    raw_text: Mapped[str] = mapped_column(Text, nullable=True)

    contact_name: Mapped[str] = mapped_column(String(100), nullable=True)
    contact_phone: Mapped[str] = mapped_column(String(30))

    ai_category: Mapped[str] = mapped_column(String(100), nullable=True)
    ai_confidence: Mapped[float] = mapped_column(Float, nullable=True)
    ai_locations: Mapped[list] = mapped_column(JSON, default=list)
    ai_persons: Mapped[list] = mapped_column(JSON, default=list)
    ai_phones: Mapped[list] = mapped_column(JSON, default=list)
    ai_injuries: Mapped[str] = mapped_column(String(50), nullable=True)
    ai_person_count: Mapped[int] = mapped_column(Integer, nullable=True)
    ai_needs: Mapped[list] = mapped_column(JSON, default=list)

    status: Mapped[str] = mapped_column(String(30), default="received")
    event_id: Mapped[str] = mapped_column(String(20), nullable=True, index=True)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )
    processed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=True)


# ── Active Crisis Events ───────────────────────────────────────────────────────
class Event(Base):
    __tablename__ = "events"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    event_id: Mapped[str] = mapped_column(String(20), unique=True, index=True)

    title: Mapped[str] = mapped_column(String(200))
    description: Mapped[str] = mapped_column(Text, nullable=True)
    emergency_type: Mapped[str] = mapped_column(String(50))
    severity: Mapped[str] = mapped_column(String(20))
    priority_score: Mapped[int] = mapped_column(Integer, default=0)

    location: Mapped[str] = mapped_column(String(300), nullable=True)
    affected_count: Mapped[int] = mapped_column(Integer, default=0)
    needs: Mapped[list] = mapped_column(JSON, default=list)
    injuries: Mapped[str] = mapped_column(String(50), nullable=True)

    source: Mapped[str] = mapped_column(String(20), default="report")
    source_ref: Mapped[str] = mapped_column(String(50), nullable=True)

    status: Mapped[str] = mapped_column(String(20), default="active")

    assigned_teams: Mapped[list] = mapped_column(JSON, default=list)
    volunteers_needed: Mapped[int] = mapped_column(Integer, default=0)
    volunteers_assigned: Mapped[int] = mapped_column(Integer, default=0)

    ai_tags: Mapped[list] = mapped_column(JSON, default=list)
    ai_confidence: Mapped[float] = mapped_column(Float, nullable=True)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )
    resolved_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=True)


# ── Admin Users ────────────────────────────────────────────────────────────────
class Admin(Base):
    __tablename__ = "admins"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    username: Mapped[str] = mapped_column(String(80), unique=True, index=True)
    hashed_password: Mapped[str] = mapped_column(String(200))
    full_name: Mapped[str] = mapped_column(String(150), nullable=True)
    role: Mapped[str] = mapped_column(String(30), default="operator")
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )
    last_login: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=True)


# ── Volunteer Response Log ─────────────────────────────────────────────────────
class VolunteerLog(Base):
    __tablename__ = "volunteer_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    event_id: Mapped[str] = mapped_column(String(20), index=True)
    volunteer_name: Mapped[str] = mapped_column(String(150))
    contact: Mapped[str] = mapped_column(String(50), nullable=True)
    role: Mapped[str] = mapped_column(String(100), nullable=True)
    status: Mapped[str] = mapped_column(String(30), default="en_route")
    notes: Mapped[str] = mapped_column(Text, nullable=True)
    logged_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )


# ── Dump Files ─────────────────────────────────────────────────────────────────
class DumpFile(Base):
    __tablename__ = "dump_files"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    dump_id: Mapped[str] = mapped_column(String(20), unique=True, index=True)
    filename: Mapped[str] = mapped_column(String(300))
    file_type: Mapped[str] = mapped_column(String(20))
    extracted_text: Mapped[str] = mapped_column(Text, nullable=True)

    events_created: Mapped[int] = mapped_column(Integer, default=0)
    processing_status: Mapped[str] = mapped_column(String(30), default="pending")
    processing_notes: Mapped[str] = mapped_column(Text, nullable=True)

    uploaded_by: Mapped[str] = mapped_column(String(80), nullable=True)
    uploaded_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )
    processed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=True)


async def init_db():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    # seed default admin
    import hashlib
    from sqlalchemy import select
    async with AsyncSessionLocal() as session:
        result = await session.execute(select(Admin).limit(1))
        if not result.scalar_one_or_none():
            session.add(Admin(
                username="admin",
                hashed_password=hashlib.sha256("admin123".encode()).hexdigest(),
                full_name="System Administrator",
                role="superadmin",
            ))
            await session.commit()


async def get_db():
    async with AsyncSessionLocal() as session:
        yield session