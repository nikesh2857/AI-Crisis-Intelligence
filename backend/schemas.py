"""
schemas.py — All Pydantic request/response models
"""
from pydantic import BaseModel, field_validator
from typing import Optional
from datetime import datetime


# ── Shared ─────────────────────────────────────────────────────────────────────
class AIInsights(BaseModel):
    category: str
    confidence: float
    locations: list[str]
    persons: list[str]
    phones: list[str]
    needs: list[str]
    injury: Optional[str]
    person_count: Optional[int]


# ── Reports ────────────────────────────────────────────────────────────────────
class TextReportRequest(BaseModel):
    type: str
    severity: str
    input_method: str
    text: str
    contact: str
    name: Optional[str] = ""

    @field_validator("severity")
    @classmethod
    def valid_severity(cls, v):
        if v not in {"critical", "high", "medium", "low"}:
            raise ValueError("invalid severity")
        return v

    @field_validator("input_method")
    @classmethod
    def valid_method(cls, v):
        if v not in {"text", "form", "pdf"}:
            raise ValueError("invalid input_method")
        return v


class ReportResponse(BaseModel):
    report_id: str
    status: str
    severity: str
    emergency_type: str
    insights: AIInsights
    created_at: datetime


class ReportStatusResponse(BaseModel):
    report_id: str
    status: str
    severity: str
    emergency_type: str
    input_method: str
    contact_name: Optional[str]
    insights: AIInsights
    created_at: datetime
    processed_at: Optional[datetime]


# ── Events ─────────────────────────────────────────────────────────────────────
class EventOut(BaseModel):
    event_id: str
    title: str
    description: Optional[str]
    emergency_type: str
    severity: str
    priority_score: int
    location: Optional[str]
    affected_count: int
    needs: list[str]
    injuries: Optional[str]
    source: str
    status: str
    assigned_teams: list[str]
    volunteers_needed: int
    volunteers_assigned: int
    ai_tags: list[str]
    ai_confidence: Optional[float]
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class EventUpdateRequest(BaseModel):
    status: Optional[str] = None
    title: Optional[str] = None
    description: Optional[str] = None
    volunteers_needed: Optional[int] = None
    volunteers_assigned: Optional[int] = None
    assigned_teams: Optional[list[str]] = None


# ── Admin Auth ─────────────────────────────────────────────────────────────────
class AdminLoginRequest(BaseModel):
    username: str
    password: str


class AdminLoginResponse(BaseModel):
    token: str
    username: str
    full_name: Optional[str]
    role: str


# ── Volunteer Log ──────────────────────────────────────────────────────────────
class VolunteerLogOut(BaseModel):
    id: int
    event_id: str
    volunteer_name: str
    contact: Optional[str]
    role: Optional[str]
    status: str
    notes: Optional[str]
    logged_at: datetime

    class Config:
        from_attributes = True


class VolunteerLogCreate(BaseModel):
    event_id: str
    volunteer_name: str
    contact: Optional[str] = None
    role: Optional[str] = None
    status: str = "en_route"
    notes: Optional[str] = None


# ── Dump Files ─────────────────────────────────────────────────────────────────
class DumpFileOut(BaseModel):
    dump_id: str
    filename: str
    file_type: str
    events_created: int
    processing_status: str
    processing_notes: Optional[str]
    uploaded_by: Optional[str]
    uploaded_at: datetime
    processed_at: Optional[datetime]

    class Config:
        from_attributes = True


# ── Dashboard Stats ────────────────────────────────────────────────────────────
class DashboardStats(BaseModel):
    total_reports: int
    total_events: int
    active_events: int
    resolved_events: int
    critical_events: int
    high_events: int
    total_volunteers: int
    volunteers_on_site: int
    reports_today: int
    events_by_type: dict
    recent_events: list[EventOut]


# ── Health ─────────────────────────────────────────────────────────────────────
class HealthResponse(BaseModel):
    status: str
    ai_models_enabled: bool
    version: str = "2.0.0"