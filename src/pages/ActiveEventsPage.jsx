import { useState, useEffect, useCallback } from "react";
import { useRevealOnScroll } from "../hooks/useRevealOnScroll";
import "./ActiveEventsPage.css";

const API = "http://localhost:8000";
const SEV_ORDER = { critical: 0, high: 1, medium: 2, low: 3 };
const TYPE_ICONS = {
  flood:"🌊", fire:"🔥", medical:"🩺", shelter:"🏚️",
  food:"🍽️", missing:"👤", power:"⚡", road:"🛣️", other:"🆘",
};

const FILTERS = [
  { key: "all",      label: "All Events" },
  { key: "critical", label: "Critical" },
  { key: "high",     label: "High" },
  { key: "medium",   label: "Medium" },
  { key: "low",      label: "Low" },
];

function EventCard({ ev }) {
  const [expanded, setExpanded] = useState(false);
  const pct = Math.min(100, Math.round((ev.volunteers_assigned / Math.max(ev.volunteers_needed, 1)) * 100));

  return (
    <div className={`ev-card ev-${ev.severity}`}>
      <div className="ev-card-header" onClick={() => setExpanded(x => !x)}>
        <div className="ev-card-left">
          <span className="ev-type-icon">{TYPE_ICONS[ev.emergency_type] || "🆘"}</span>
          <div className="ev-meta">
            <div className="ev-title">{ev.title}</div>
            <div className="ev-sub-row">
              {ev.location && <span className="ev-loc">📍 {ev.location}</span>}
              <span className="ev-time">
                {new Date(ev.created_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
              </span>
            </div>
          </div>
        </div>
        <div className="ev-card-right">
          <span className={`badge badge-${ev.severity}`}>{ev.severity}</span>
          <div className="ev-priority-ring" style={{ "--pct": `${ev.priority_score}%` }}>
            <span>{ev.priority_score}</span>
          </div>
          <span className="ev-expand">{expanded ? "▲" : "▼"}</span>
        </div>
      </div>

      {expanded && (
        <div className="ev-card-body">
          {ev.description && <p className="ev-desc">{ev.description}</p>}
          <div className="ev-detail-grid">
            <div className="ev-detail">
              <span className="ev-dk">Affected</span>
              <span className="ev-dv">{ev.affected_count > 0 ? `~${ev.affected_count} people` : "Unknown"}</span>
            </div>
            <div className="ev-detail">
              <span className="ev-dk">Injuries</span>
              <span className="ev-dv">{ev.injuries || "None reported"}</span>
            </div>
            <div className="ev-detail">
              <span className="ev-dk">Source</span>
              <span className="ev-dv">{ev.source === "report" ? "Public report" : ev.source === "dump" ? "Admin upload" : "Admin"}</span>
            </div>
            <div className="ev-detail">
              <span className="ev-dk">Status</span>
              <span className={`ev-status-chip ev-status-${ev.status}`}>{ev.status}</span>
            </div>
          </div>
          {ev.needs?.length > 0 && (
            <div className="ev-needs">
              <span className="ev-dk">Needs: </span>
              {ev.needs.map(n => <span className="need-tag" key={n}>{n}</span>)}
            </div>
          )}
          <div className="ev-volunteer-bar">
            <div className="ev-vol-label">
              <span>Volunteers</span>
              <span>{ev.volunteers_assigned} / {ev.volunteers_needed} assigned</span>
            </div>
            <div className="ev-vol-track">
              <div className="ev-vol-fill" style={{ width: `${pct}%`, background: pct >= 100 ? "var(--accent-green)" : "var(--accent-amber)" }} />
            </div>
          </div>
          {ev.assigned_teams?.length > 0 && (
            <div className="ev-teams">
              Teams: {ev.assigned_teams.map(t => <span className="team-chip" key={t}>{t}</span>)}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function ActiveEventsPage({ navigate }) {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [lastRefresh, setLastRefresh] = useState(new Date());

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`${API}/api/events?status=active`);
      if (!res.ok) throw new Error("Failed to load");
      const data = await res.json();
      setEvents(data);
      setLastRefresh(new Date());
    } catch (e) {
      setError("Could not connect to backend. Is it running on port 8000?");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  // auto-refresh every 30s
  useEffect(() => {
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, [load]);

  const filtered = events
    .filter(ev => filter === "all" || ev.severity === filter)
    .filter(ev => typeFilter === "all" || ev.emergency_type === typeFilter)
    .filter(ev => !search || ev.title.toLowerCase().includes(search.toLowerCase()) ||
      (ev.location || "").toLowerCase().includes(search.toLowerCase()));

  const critCount = events.filter(e => e.severity === "critical").length;
  const highCount = events.filter(e => e.severity === "high").length;
  const types = [...new Set(events.map(e => e.emergency_type))];

  const revealRef = useRevealOnScroll([filtered.length, loading, error, events.length]);

  return (
    <div className="events-page page-root" ref={revealRef}>
      <div className="container">
        {/* Header */}
        <div className="events-header" data-reveal="fade">
          <button className="back-btn" onClick={() => navigate("landing")}>← Home</button>
          <div className="events-title-row">
            <div>
              <h1 className="events-title">Active Crisis Events</h1>
              <p className="events-subtitle">
                Sorted by priority score · Auto-refreshes every 30s
                <span className="refresh-time"> · Last updated {lastRefresh.toLocaleTimeString()}</span>
              </p>
            </div>
            <button className="btn btn-ghost refresh-btn" onClick={load}>
              {loading ? <span className="spinner-sm" /> : "↻"} Refresh
            </button>
          </div>

          {/* Summary pills */}
          <div className="events-summary">
            <div className="summary-pill pill-total">
              <span className="sp-num">{events.length}</span>
              <span className="sp-label">Total Active</span>
            </div>
            <div className="summary-pill pill-critical">
              <span className="sp-num">{critCount}</span>
              <span className="sp-label">Critical</span>
            </div>
            <div className="summary-pill pill-high">
              <span className="sp-num">{highCount}</span>
              <span className="sp-label">High</span>
            </div>
            <div className="summary-pill pill-safe">
              <span className="sp-num">{events.filter(e=>e.volunteers_assigned >= e.volunteers_needed).length}</span>
              <span className="sp-label">Fully Staffed</span>
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="events-filters" data-reveal style={{ "--reveal-delay": "0.06s" }}>
          <div className="filter-tabs">
            {FILTERS.map(f => (
              <button
                key={f.key}
                className={`filter-tab ${filter === f.key ? "filter-active" : ""} ${f.key !== "all" ? `filter-${f.key}` : ""}`}
                onClick={() => setFilter(f.key)}
              >
                {f.label}
                <span className="filter-count">
                  {f.key === "all" ? events.length : events.filter(e => e.severity === f.key).length}
                </span>
              </button>
            ))}
          </div>
          <div className="filter-right">
            <select
              className="type-select"
              value={typeFilter}
              onChange={e => setTypeFilter(e.target.value)}
            >
              <option value="all">All Types</option>
              {types.map(t => (
                <option key={t} value={t}>{TYPE_ICONS[t]} {t.charAt(0).toUpperCase() + t.slice(1)}</option>
              ))}
            </select>
            <input
              className="search-input"
              placeholder="Search by title or location..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
        </div>

        {/* Content */}
        {loading && events.length === 0 ? (
          <div className="events-loading">
            {[1,2,3].map(i => <div key={i} className="event-skeleton" />)}
          </div>
        ) : error ? (
          <div className="events-error">
            <div className="error-icon">⚠️</div>
            <div className="error-msg">{error}</div>
            <button className="btn btn-ghost" onClick={load}>Try again</button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="events-empty">
            <div className="empty-icon">✅</div>
            <div className="empty-title">No active events</div>
            <div className="empty-sub">
              {events.length > 0 ? "No events match your filters." : "All clear — no active crisis events right now."}
            </div>
          </div>
        ) : (
          <div className="events-list">
            {filtered.map((ev, i) => (
              <div key={ev.event_id} style={{ animationDelay: `${i * 0.04}s` }} className="ev-card-wrap animate-in">
                <EventCard ev={ev} />
              </div>
            ))}
          </div>
        )}

        <div className="events-footer" data-reveal>
          <button className="btn btn-primary" onClick={() => navigate("report")}>
            🚨 Report New Emergency
          </button>
        </div>
      </div>
    </div>
  );
}