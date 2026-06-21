import { useState, useEffect, useCallback, useMemo } from "react";
import {
  registerVolunteer,
  loginVolunteer,
  logoutVolunteer,
  getSessionProfile,
  getJobs,
  setJobStatus,
  partitionEventsForVolunteer,
} from "../utils/volunteerLocal";
import "./VolunteerPage.css";

const API = "http://localhost:8000";

const TYPE_ICONS = {
  flood: "🌊",
  fire: "🔥",
  medical: "🩺",
  shelter: "🏚️",
  food: "🍽️",
  missing: "👤",
  power: "⚡",
  road: "🛣️",
  other: "🆘",
};

const SKILL_OPTIONS = [
  "Medical / First Aid",
  "Rescue & Evacuation",
  "Logistics",
  "Food / Water",
  "Search",
  "Transport",
];

function AuthScreen({ onAuthed }) {
  const [mode, setMode] = useState("login");
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [login, setLogin] = useState({ phone: "", pin: "" });
  const [reg, setReg] = useState({
    full_name: "",
    phone: "",
    pin: "",
    city: "",
    area: "",
    skills: [],
  });

  const toggleSkill = (s) => {
    setReg((r) => ({
      ...r,
      skills: r.skills.includes(s) ? r.skills.filter((x) => x !== s) : [...r.skills, s],
    }));
  };

  const doLogin = async () => {
    setErr("");
    setLoading(true);
    try {
      const p = loginVolunteer(login.phone, login.pin);
      onAuthed(p);
    } catch (e) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  };

  const doRegister = async () => {
    setErr("");
    if (!reg.full_name || !reg.phone || !reg.pin || !reg.city) {
      setErr("Please fill name, phone, PIN, and city.");
      return;
    }
    if (String(reg.pin).length < 4) {
      setErr("PIN must be at least 4 characters.");
      return;
    }
    setLoading(true);
    try {
      const p = registerVolunteer(reg);
      onAuthed(p);
    } catch (e) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="vdp-auth">
      <div className="vdp-auth-card">
        <div className="vdp-auth-brand">
          <span className="vdp-auth-logo">⬡</span>
          <div>
            <div className="vdp-auth-title">CrisisIQ Partner</div>
            <div className="vdp-auth-sub">Volunteer tasks near you — auto-matched by location</div>
          </div>
        </div>

        <div className="vdp-auth-tabs">
          <button
            type="button"
            className={`vdp-auth-tab ${mode === "login" ? "vdp-auth-tab-on" : ""}`}
            onClick={() => { setMode("login"); setErr(""); }}
          >
            Sign in
          </button>
          <button
            type="button"
            className={`vdp-auth-tab ${mode === "register" ? "vdp-auth-tab-on" : ""}`}
            onClick={() => { setMode("register"); setErr(""); }}
          >
            New partner
          </button>
        </div>

        {mode === "login" ? (
          <div className="vdp-auth-form">
            <label className="vdp-label">Phone</label>
            <input
              className="vdp-input"
              type="tel"
              placeholder="+91 …"
              value={login.phone}
              onChange={(e) => setLogin((l) => ({ ...l, phone: e.target.value }))}
            />
            <label className="vdp-label">PIN</label>
            <input
              className="vdp-input"
              type="password"
              placeholder="Your PIN"
              value={login.pin}
              onChange={(e) => setLogin((l) => ({ ...l, pin: e.target.value }))}
              onKeyDown={(e) => e.key === "Enter" && doLogin()}
            />
          </div>
        ) : (
          <div className="vdp-auth-form">
            <label className="vdp-label">Full name</label>
            <input
              className="vdp-input"
              value={reg.full_name}
              onChange={(e) => setReg((r) => ({ ...r, full_name: e.target.value }))}
              placeholder="As on ID"
            />
            <label className="vdp-label">Phone</label>
            <input
              className="vdp-input"
              type="tel"
              value={reg.phone}
              onChange={(e) => setReg((r) => ({ ...r, phone: e.target.value }))}
            />
            <label className="vdp-label">PIN (4+ digits)</label>
            <input
              className="vdp-input"
              type="password"
              value={reg.pin}
              onChange={(e) => setReg((r) => ({ ...r, pin: e.target.value }))}
            />
            <label className="vdp-label">Home city *</label>
            <input
              className="vdp-input"
              value={reg.city}
              onChange={(e) => setReg((r) => ({ ...r, city: e.target.value }))}
              placeholder="e.g. Vijayawada"
            />
            <p className="vdp-hint">We auto-filter live crises whose location matches this city — no manual search.</p>
            <label className="vdp-label">Area / locality (optional)</label>
            <input
              className="vdp-input"
              value={reg.area}
              onChange={(e) => setReg((r) => ({ ...r, area: e.target.value }))}
              placeholder="e.g. Benz Circle"
            />
            <label className="vdp-label">Skills (optional)</label>
            <div className="vdp-chips">
              {SKILL_OPTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  className={`vdp-chip ${reg.skills.includes(s) ? "vdp-chip-on" : ""}`}
                  onClick={() => toggleSkill(s)}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {err && <div className="vdp-err">{err}</div>}

        <button
          type="button"
          className="btn btn-primary vdp-auth-cta"
          disabled={loading}
          onClick={mode === "login" ? doLogin : doRegister}
        >
          {loading ? <span className="vdp-spin" /> : null}
          {mode === "login" ? "Sign in" : "Create partner profile"}
        </button>

        <p className="vdp-legal">
          Demo mode: profile &amp; task progress are stored in this browser only. Live incident data comes from the public
          CrisisIQ API.
        </p>
      </div>
    </div>
  );
}

function TaskLine({ ev, jobStatus, onAccept, onAdvance }) {
  const icon = TYPE_ICONS[ev.emergency_type] || "🆘";
  const active = jobStatus && jobStatus !== "completed";

  return (
    <div className={`vdp-task ${active ? "vdp-task-active" : ""}`}>
      <div className="vdp-task-top">
        <span className="vdp-task-icon">{icon}</span>
        <div className="vdp-task-body">
          <div className="vdp-task-title-row">
            <span className="vdp-task-title">{ev.title}</span>
            <span className={`badge badge-${ev.severity}`}>{ev.severity}</span>
          </div>
          {ev.location && <div className="vdp-task-loc">📍 {ev.location}</div>}
          <div className="vdp-task-meta">
            <span>Priority {ev.priority_score}</span>
            <span>
              {ev.volunteers_assigned}/{ev.volunteers_needed} responders
            </span>
          </div>
        </div>
      </div>
      {ev.needs?.length > 0 && (
        <div className="vdp-task-needs">
          {ev.needs.slice(0, 4).map((n) => (
            <span key={n} className="vdp-need">
              {n}
            </span>
          ))}
        </div>
      )}
      <div className="vdp-task-actions">
        {!jobStatus && (
          <button type="button" className="vdp-btn vdp-btn-primary" onClick={() => onAccept(ev.event_id)}>
            Accept task
          </button>
        )}
        {jobStatus === "accepted" && (
          <button type="button" className="vdp-btn vdp-btn-primary" onClick={() => onAdvance(ev.event_id, "en_route")}>
            Start travel →
          </button>
        )}
        {jobStatus === "en_route" && (
          <button type="button" className="vdp-btn vdp-btn-primary" onClick={() => onAdvance(ev.event_id, "completed")}>
            Mark complete ✓
          </button>
        )}
        {jobStatus === "completed" && <span className="vdp-done">Completed</span>}
      </div>
    </div>
  );
}

function PartnerApp({ profile, navigate, onLogout }) {
  const [tab, setTab] = useState("home");
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [jobs, setJobs] = useState(() => getJobs(profile.id));

  const refreshJobs = useCallback(() => {
    setJobs(getJobs(profile.id));
  }, [profile.id]);

  const loadEvents = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API}/api/events?status=active`);
      if (!res.ok) throw new Error("fail");
      const data = await res.json();
      setEvents(Array.isArray(data) ? data : []);
    } catch {
      setEvents([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEvents();
    const t = setInterval(loadEvents, 30000);
    return () => clearInterval(t);
  }, [loadEvents]);

  const { near, other } = useMemo(() => partitionEventsForVolunteer(events, profile), [events, profile]);

  const openJobs = useMemo(() => {
    const j = jobs;
    return Object.entries(j)
      .filter(([, v]) => v.status === "accepted" || v.status === "en_route")
      .map(([eventId]) => events.find((e) => e.event_id === eventId))
      .filter(Boolean);
  }, [jobs, events]);

  const completedIds = useMemo(
    () =>
      Object.entries(jobs)
        .filter(([, v]) => v.status === "completed")
        .map(([id]) => id),
    [jobs]
  );

  /** Open pickups only — in-progress & completed stay under My tasks / history. */
  const nearAvailable = useMemo(() => near.filter((ev) => !jobs[ev.event_id]), [near, jobs]);

  const otherVisible = useMemo(() => other.filter((ev) => !jobs[ev.event_id]), [other, jobs]);

  const accept = (eventId) => {
    setJobStatus(profile.id, eventId, "accepted");
    refreshJobs();
    setTab("my");
  };

  const advance = (eventId, status) => {
    setJobStatus(profile.id, eventId, status);
    refreshJobs();
  };

  return (
    <div className="vdp-app">
      <header className="vdp-top">
        <button type="button" className="vdp-back" onClick={() => navigate("landing")} aria-label="Home">
          ←
        </button>
        <div className="vdp-top-mid">
          <span className="vdp-top-logo">⬡</span>
          <div>
            <div className="vdp-top-name">Hi, {profile.full_name.split(" ")[0]}</div>
            <div className="vdp-top-area">Serving · {profile.city}</div>
          </div>
        </div>
        <button type="button" className="vdp-icon-btn" onClick={loadEvents} disabled={loading} title="Refresh">
          ↻
        </button>
      </header>

      {tab === "home" && (
        <div className="vdp-main">
          <div className="vdp-banner">
            <span className="vdp-banner-n">{near.length}</span>
            <span>incidents auto-matched to your location</span>
          </div>

          {loading && events.length === 0 ? (
            <div className="vdp-skel-wrap">
              <div className="vdp-skel" />
              <div className="vdp-skel" />
            </div>
          ) : (
            <>
              <h2 className="vdp-sec-title">Near you</h2>
              <p className="vdp-sec-desc">Sorted by priority — same live data as the crisis map.</p>
              {nearAvailable.length === 0 ? (
                <div className="vdp-empty">No open tasks in your city right now. Check “Other areas” below.</div>
              ) : (
                <div className="vdp-stack">
                  {nearAvailable.map((ev) => (
                    <TaskLine key={ev.event_id} ev={ev} jobStatus={jobs[ev.event_id]?.status} onAccept={accept} onAdvance={advance} />
                  ))}
                </div>
              )}

              <h2 className="vdp-sec-title vdp-sec-muted">Other areas (priority order)</h2>
              <p className="vdp-sec-desc">Shown automatically when nearby queue is thin — still no manual search.</p>
              <div className="vdp-stack">
                {otherVisible.slice(0, 12).map((ev) => (
                  <TaskLine key={ev.event_id} ev={ev} jobStatus={jobs[ev.event_id]?.status} onAccept={accept} onAdvance={advance} />
                ))}
              </div>
              {otherVisible.length === 0 && nearAvailable.length === 0 && (
                <div className="vdp-empty">No active incidents in the system.</div>
              )}
            </>
          )}
        </div>
      )}

      {tab === "my" && (
        <div className="vdp-main">
          <h2 className="vdp-sec-title">My tasks</h2>
          {openJobs.length === 0 ? (
            <div className="vdp-empty">No active pickups. Accept a task from the home tab.</div>
          ) : (
            <div className="vdp-stack">
              {openJobs.map((ev) => (
                <TaskLine key={ev.event_id} ev={ev} jobStatus={jobs[ev.event_id]?.status} onAccept={accept} onAdvance={advance} />
              ))}
            </div>
          )}

          {completedIds.length > 0 && (
            <>
              <h2 className="vdp-sec-title vdp-sec-muted">Completed today</h2>
              <div className="vdp-stack vdp-stack-dim">
                {completedIds
                  .map((id) => events.find((e) => e.event_id === id))
                  .filter(Boolean)
                  .slice(0, 8)
                  .map((ev) => (
                    <TaskLine key={ev.event_id} ev={ev} jobStatus="completed" onAccept={accept} onAdvance={advance} />
                  ))}
              </div>
            </>
          )}
        </div>
      )}

      {tab === "profile" && (
        <div className="vdp-main">
          <div className="vdp-profile-card">
            <div className="vdp-avatar">{profile.full_name.charAt(0).toUpperCase()}</div>
            <div className="vdp-profile-name">{profile.full_name}</div>
            <div className="vdp-profile-row">📱 {profile.phone}</div>
            <div className="vdp-profile-row">📍 {profile.city}{profile.area ? ` · ${profile.area}` : ""}</div>
            {profile.skills?.length > 0 && (
              <div className="vdp-profile-skills">
                {profile.skills.map((s) => (
                  <span key={s} className="vdp-need">
                    {s}
                  </span>
                ))}
              </div>
            )}
            <button type="button" className="btn btn-outline vdp-logout" onClick={onLogout}>
              Sign out
            </button>
          </div>
        </div>
      )}

      <nav className="vdp-nav" aria-label="Partner navigation">
        <button type="button" className={`vdp-nav-item ${tab === "home" ? "vdp-nav-on" : ""}`} onClick={() => setTab("home")}>
          <span className="vdp-nav-ic">🏠</span>
          <span>Tasks</span>
          {nearAvailable.length > 0 && <span className="vdp-nav-badge">{nearAvailable.length}</span>}
        </button>
        <button type="button" className={`vdp-nav-item ${tab === "my" ? "vdp-nav-on" : ""}`} onClick={() => setTab("my")}>
          <span className="vdp-nav-ic">📦</span>
          <span>My tasks</span>
          {openJobs.length > 0 && <span className="vdp-nav-badge vdp-nav-badge-amber">{openJobs.length}</span>}
        </button>
        <button type="button" className={`vdp-nav-item ${tab === "profile" ? "vdp-nav-on" : ""}`} onClick={() => setTab("profile")}>
          <span className="vdp-nav-ic">👤</span>
          <span>Profile</span>
        </button>
      </nav>
    </div>
  );
}

export default function VolunteerPage({ navigate }) {
  const [profile, setProfile] = useState(() => getSessionProfile());

  const handleAuthed = (p) => setProfile(p);
  const handleLogout = () => {
    logoutVolunteer();
    setProfile(null);
  };

  return (
    <div className="vdp-page">
      {!profile ? (
        <>
          <div className="vdp-page-head">
            <button type="button" className="back-btn" onClick={() => navigate("landing")}>
              ← Home
            </button>
            <button type="button" className="btn btn-ghost vdp-head-link" onClick={() => navigate("events")}>
              Map view
            </button>
          </div>
          <AuthScreen onAuthed={handleAuthed} />
        </>
      ) : (
        <PartnerApp profile={profile} navigate={navigate} onLogout={handleLogout} />
      )}
    </div>
  );
}
