import { useState, useEffect, useCallback } from "react";
import "./AdminPage.css";

const API = "http://localhost:8000";
const TYPE_ICONS = {
  flood:"🌊", fire:"🔥", medical:"🩺", shelter:"🏚️",
  food:"🍽️", missing:"👤", power:"⚡", road:"🛣️", other:"🆘",
};

// ── Auth ───────────────────────────────────────────────────────────────────────
function LoginPanel({ onLogin }) {
  const [user, setUser] = useState("admin");
  const [pass, setPass] = useState("");
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  const submit = async () => {
    setErr(""); setLoading(true);
    try {
      const res = await fetch(`${API}/api/admin/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: user, password: pass }),
      });
      if (!res.ok) { const d = await res.json(); throw new Error(d.detail || "Login failed"); }
      const data = await res.json();
      onLogin(data);
    } catch (e) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-wrap page-root">
      <div className="login-card">
        <div className="login-logo">
          <span className="logo-mark">⬡</span>
          <span className="logo-text">CrisisIQ</span>
        </div>
        <h2 className="login-title">Admin Access</h2>
        <p className="login-sub">Default: admin / admin123</p>
        <div className="login-fields">
          <div className="field-group">
            <label className="field-label">Username</label>
            <input className="field-input" value={user} onChange={e=>setUser(e.target.value)} />
          </div>
          <div className="field-group">
            <label className="field-label">Password</label>
            <input className="field-input" type="password" value={pass}
              onChange={e=>setPass(e.target.value)}
              onKeyDown={e=>e.key==="Enter" && submit()} />
          </div>
          {err && <div className="login-err">⚠️ {err}</div>}
          <button className="btn btn-primary" style={{width:"100%"}} onClick={submit} disabled={loading}>
            {loading ? <><span className="spinner"/>Signing in...</> : "Sign In →"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Stat card ──────────────────────────────────────────────────────────────────
function StatCard({ label, value, sub, color, icon }) {
  return (
    <div className="stat-card" style={{ "--sc": color }}>
      <div className="sc-icon">{icon}</div>
      <div className="sc-body">
        <div className="sc-value">{value}</div>
        <div className="sc-label">{label}</div>
        {sub && <div className="sc-sub">{sub}</div>}
      </div>
    </div>
  );
}

// ── Dump Uploader ──────────────────────────────────────────────────────────────
function DumpUploader({ token, onDone }) {
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState(null);
  const [err, setErr] = useState("");
  const [dumps, setDumps] = useState([]);

  const loadDumps = useCallback(async () => {
    const res = await fetch(`${API}/api/admin/dumps`, { headers: { "X-Admin-Token": token } });
    if (res.ok) setDumps(await res.json());
  }, [token]);

  useEffect(() => { loadDumps(); }, [loadDumps]);

  const upload = async () => {
    if (!file) return;
    setErr(""); setResult(null); setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("uploaded_by", "admin");
      const res = await fetch(`${API}/api/admin/dumps`, {
        method: "POST",
        headers: { "X-Admin-Token": token },
        body: fd,
      });
      if (!res.ok) { const d = await res.json(); throw new Error(d.detail); }
      const data = await res.json();
      setResult(data);
      setFile(null);
      setTimeout(() => { loadDumps(); onDone && onDone(); }, 3000);
    } catch (e) {
      setErr(e.message);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="dump-panel">
      <h3 className="section-heading">📁 Dump File Ingestion</h3>
      <p className="section-desc-sm">Upload PDFs, CSVs, JSONs, or TXT files containing emergency data. The AI will extract and create active events automatically.</p>

      <div className="dump-upload-area">
        <label className={`dump-drop ${file ? "dump-drop-ready" : ""}`}>
          <input type="file" accept=".pdf,.csv,.json,.txt,.xlsx"
            style={{display:"none"}} onChange={e => setFile(e.target.files[0])} />
          {file ? (
            <div className="dump-file-ready">
              <span className="dump-file-icon">📄</span>
              <div>
                <div className="dump-file-name">{file.name}</div>
                <div className="dump-file-size">{(file.size/1024).toFixed(1)} KB · {file.name.split(".").pop().toUpperCase()}</div>
              </div>
              <button className="dump-remove" onClick={e=>{e.preventDefault();setFile(null)}}>✕</button>
            </div>
          ) : (
            <>
              <span style={{fontSize:36}}>📂</span>
              <div className="dump-drop-title">Drop file or click to browse</div>
              <div className="dump-drop-sub">PDF · CSV · JSON · TXT · XLSX · Max 20 MB</div>
            </>
          )}
        </label>
        <button className="btn btn-primary" disabled={!file || uploading} onClick={upload}>
          {uploading ? <><span className="spinner"/>Processing...</> : "⚡ Process File"}
        </button>
      </div>

      {err && <div className="dump-err">⚠️ {err}</div>}
      {result && (
        <div className="dump-result">
          ✅ File queued — <strong>{result.dump_id}</strong> — AI is creating events in the background.
        </div>
      )}

      {dumps.length > 0 && (
        <div className="dump-history">
          <div className="dump-history-title">Recent Uploads</div>
          {dumps.slice(0,8).map(d => (
            <div className="dump-row" key={d.dump_id}>
              <span className="dump-fn">{d.filename}</span>
              <span className={`dump-status ds-${d.processing_status}`}>{d.processing_status}</span>
              <span className="dump-created">{d.events_created} events</span>
              <span className="dump-date">{new Date(d.uploaded_at).toLocaleDateString()}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Events Manager ─────────────────────────────────────────────────────────────
function EventsManager({ token }) {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(null);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ title:"", description:"", emergency_type:"medical", severity:"high", location:"", affected_count:0, needs:"" });

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch(`${API}/api/admin/events`, { headers: {"X-Admin-Token": token} });
    if (res.ok) setEvents(await res.json());
    setLoading(false);
  }, [token]);

  useEffect(() => { load(); }, [load]);

  const updateStatus = async (event_id, status) => {
    setUpdating(event_id);
    await fetch(`${API}/api/admin/events/${event_id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "X-Admin-Token": token },
      body: JSON.stringify({ status }),
    });
    await load();
    setUpdating(null);
  };

  const createEvent = async () => {
    const fd = new FormData();
    Object.entries(form).forEach(([k,v]) => fd.append(k, v));
    await fetch(`${API}/api/admin/events`, {
      method: "POST",
      headers: { "X-Admin-Token": token },
      body: fd,
    });
    setShowCreate(false);
    setForm({ title:"", description:"", emergency_type:"medical", severity:"high", location:"", affected_count:0, needs:"" });
    await load();
  };

  return (
    <div className="events-manager">
      <div className="em-header">
        <h3 className="section-heading">🗺️ Events Management</h3>
        <button className="btn btn-primary" style={{fontSize:13,padding:"8px 16px"}} onClick={()=>setShowCreate(x=>!x)}>
          {showCreate ? "✕ Cancel" : "+ Create Event"}
        </button>
      </div>

      {showCreate && (
        <div className="create-form animate-in">
          <div className="cf-grid">
            <div className="field-group">
              <label className="field-label">Title *</label>
              <input className="field-input" placeholder="Event title" value={form.title} onChange={e=>setForm(f=>({...f,title:e.target.value}))} />
            </div>
            <div className="field-group">
              <label className="field-label">Location</label>
              <input className="field-input" placeholder="Location / address" value={form.location} onChange={e=>setForm(f=>({...f,location:e.target.value}))} />
            </div>
            <div className="field-group">
              <label className="field-label">Type</label>
              <select className="field-input" value={form.emergency_type} onChange={e=>setForm(f=>({...f,emergency_type:e.target.value}))}>
                {["flood","fire","medical","shelter","food","missing","power","road","other"].map(t=>(
                  <option key={t} value={t}>{TYPE_ICONS[t]} {t}</option>
                ))}
              </select>
            </div>
            <div className="field-group">
              <label className="field-label">Severity</label>
              <select className="field-input" value={form.severity} onChange={e=>setForm(f=>({...f,severity:e.target.value}))}>
                {["critical","high","medium","low"].map(s=><option key={s}>{s}</option>)}
              </select>
            </div>
            <div className="field-group">
              <label className="field-label">Affected Count</label>
              <input className="field-input" type="number" value={form.affected_count} onChange={e=>setForm(f=>({...f,affected_count:e.target.value}))} />
            </div>
            <div className="field-group">
              <label className="field-label">Needs (comma-sep)</label>
              <input className="field-input" placeholder="Rescue, Medical..." value={form.needs} onChange={e=>setForm(f=>({...f,needs:e.target.value}))} />
            </div>
          </div>
          <div className="field-group">
            <label className="field-label">Description</label>
            <textarea className="field-input" rows={2} value={form.description} onChange={e=>setForm(f=>({...f,description:e.target.value}))} />
          </div>
          <button className="btn btn-primary" onClick={createEvent} disabled={!form.title}>Create Event</button>
        </div>
      )}

      {loading ? (
        <div className="em-loading">{[1,2,3].map(i=><div key={i} className="em-skel"/>)}</div>
      ) : (
        <div className="em-table-wrap">
          <table className="em-table">
            <thead>
              <tr>
                <th>Event</th><th>Type</th><th>Severity</th><th>Priority</th>
                <th>Affected</th><th>Status</th><th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {events.map(ev => (
                <tr key={ev.event_id} className={ev.status === "resolved" ? "tr-resolved" : ""}>
                  <td className="td-title">
                    <div className="td-title-text">{ev.title}</div>
                    {ev.location && <div className="td-loc">📍 {ev.location}</div>}
                  </td>
                  <td>{TYPE_ICONS[ev.emergency_type]} {ev.emergency_type}</td>
                  <td><span className={`badge badge-${ev.severity}`}>{ev.severity}</span></td>
                  <td>
                    <div className="priority-bar">
                      <div className="pb-fill" style={{width:`${ev.priority_score}%`}} />
                      <span className="pb-val">{ev.priority_score}</span>
                    </div>
                  </td>
                  <td>{ev.affected_count || "—"}</td>
                  <td><span className={`ev-status-chip ev-status-${ev.status}`}>{ev.status}</span></td>
                  <td>
                    <div className="action-btns">
                      {ev.status === "active" && (
                        <button className="action-btn ab-respond" onClick={()=>updateStatus(ev.event_id,"responding")}
                          disabled={updating === ev.event_id}>Responding</button>
                      )}
                      {ev.status !== "resolved" && (
                        <button className="action-btn ab-resolve" onClick={()=>updateStatus(ev.event_id,"resolved")}
                          disabled={updating === ev.event_id}>Resolve</button>
                      )}
                      {ev.status === "resolved" && (
                        <button className="action-btn ab-reopen" onClick={()=>updateStatus(ev.event_id,"active")}
                          disabled={updating === ev.event_id}>Reopen</button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ── Volunteers panel ───────────────────────────────────────────────────────────
function VolunteersPanel({ token }) {
  const [logs, setLogs] = useState([]);
  const [events, setEvents] = useState([]);
  const [form, setForm] = useState({ event_id:"", volunteer_name:"", contact:"", role:"", status:"en_route", notes:"" });
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    fetch(`${API}/api/admin/volunteers`, { headers: {"X-Admin-Token": token} })
      .then(r=>r.json()).then(setLogs).catch(()=>{});
    fetch(`${API}/api/admin/events`, { headers: {"X-Admin-Token": token} })
      .then(r=>r.json()).then(setEvents).catch(()=>{});
  }, [token]);

  const addLog = async () => {
    setAdding(true);
    await fetch(`${API}/api/admin/volunteers`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Admin-Token": token },
      body: JSON.stringify(form),
    });
    const res = await fetch(`${API}/api/admin/volunteers`, { headers: {"X-Admin-Token": token} });
    setLogs(await res.json());
    setForm({ event_id:"", volunteer_name:"", contact:"", role:"", status:"en_route", notes:"" });
    setAdding(false);
  };

  return (
    <div className="vol-panel">
      <h3 className="section-heading">👥 Volunteer Response Logs</h3>
      <div className="vol-form">
        <div className="cf-grid">
          <div className="field-group">
            <label className="field-label">Event *</label>
            <select className="field-input" value={form.event_id} onChange={e=>setForm(f=>({...f,event_id:e.target.value}))}>
              <option value="">Select event...</option>
              {events.filter(e=>e.status!=="resolved").map(e=>(
                <option key={e.event_id} value={e.event_id}>{e.event_id} — {e.title.slice(0,40)}</option>
              ))}
            </select>
          </div>
          <div className="field-group">
            <label className="field-label">Name *</label>
            <input className="field-input" placeholder="Volunteer name" value={form.volunteer_name} onChange={e=>setForm(f=>({...f,volunteer_name:e.target.value}))} />
          </div>
          <div className="field-group">
            <label className="field-label">Role</label>
            <input className="field-input" placeholder="Medic, Rescue..." value={form.role} onChange={e=>setForm(f=>({...f,role:e.target.value}))} />
          </div>
          <div className="field-group">
            <label className="field-label">Status</label>
            <select className="field-input" value={form.status} onChange={e=>setForm(f=>({...f,status:e.target.value}))}>
              <option value="en_route">En Route</option>
              <option value="on_site">On Site</option>
              <option value="completed">Completed</option>
            </select>
          </div>
        </div>
        <button className="btn btn-primary" style={{fontSize:13,padding:"9px 18px"}}
          onClick={addLog} disabled={adding || !form.event_id || !form.volunteer_name}>
          {adding ? "Adding..." : "+ Log Volunteer"}
        </button>
      </div>

      <div className="vol-table-wrap">
        <table className="em-table">
          <thead><tr><th>Volunteer</th><th>Event</th><th>Role</th><th>Status</th><th>Time</th></tr></thead>
          <tbody>
            {logs.slice(0,30).map(l=>(
              <tr key={l.id}>
                <td>
                  <div style={{fontWeight:600}}>{l.volunteer_name}</div>
                  {l.contact && <div className="td-loc">{l.contact}</div>}
                </td>
                <td className="td-loc">{l.event_id}</td>
                <td>{l.role || "—"}</td>
                <td><span className={`vol-status vs-${l.status}`}>{l.status.replace("_"," ")}</span></td>
                <td className="td-loc">{new Date(l.logged_at).toLocaleString("en-IN",{dateStyle:"short",timeStyle:"short"})}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {logs.length === 0 && <div className="em-empty">No volunteer logs yet.</div>}
      </div>
    </div>
  );
}

// ── Main Admin Page ────────────────────────────────────────────────────────────
const TABS = [
  { id: "dashboard", label: "Dashboard",  icon: "📊" },
  { id: "events",    label: "Events",     icon: "🗺️" },
  { id: "volunteers",label: "Volunteers", icon: "👥" },
  { id: "dumps",     label: "Dump Files", icon: "📁" },
];

export default function AdminPage({ navigate }) {
  const [auth, setAuth] = useState(null);
  const [tab, setTab] = useState("dashboard");
  const [stats, setStats] = useState(null);
  const [loadingStats, setLoadingStats] = useState(false);

  const loadStats = useCallback(async (token) => {
    setLoadingStats(true);
    try {
      const res = await fetch(`${API}/api/admin/dashboard`, {
        headers: { "X-Admin-Token": token }
      });
      if (res.ok) setStats(await res.json());
    } catch {}
    setLoadingStats(false);
  }, []);

  const handleLogin = (data) => {
    const token = data.token;
    setAuth(data);
    loadStats(token);
  };

  if (!auth) return <LoginPanel onLogin={handleLogin} />;

  return (
    <div className="admin-page page-root">
      {/* Sidebar */}
      <aside className="admin-sidebar">
        <div className="sidebar-logo">
          <span className="logo-mark">⬡</span>
          <span className="logo-text">CrisisIQ</span>
          <span className="admin-badge">Admin</span>
        </div>
        <nav className="sidebar-nav">
          {TABS.map(t => (
            <button key={t.id} className={`sidebar-item ${tab===t.id?"sidebar-active":""}`}
              onClick={() => { setTab(t.id); if(t.id==="dashboard") loadStats(auth.token); }}>
              <span className="si-icon">{t.icon}</span>
              <span>{t.label}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-footer">
          <div className="sidebar-user">
            <div className="su-name">{auth.full_name || auth.username}</div>
            <div className="su-role">{auth.role}</div>
          </div>
          <div className="sidebar-actions">
            <button className="sidebar-link" onClick={() => navigate("events")}>↗ Public Events</button>
            <button className="sidebar-link" onClick={() => navigate("landing")}>← Home</button>
            <button className="sidebar-link sidebar-logout" onClick={() => setAuth(null)}>Sign Out</button>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <main className="admin-main">
        {/* Dashboard */}
        {tab === "dashboard" && (
          <div className="admin-tab animate-in">
            <div className="tab-header">
              <h2 className="tab-title">Dashboard Overview</h2>
              <button className="btn btn-ghost" style={{fontSize:13}} onClick={()=>loadStats(auth.token)}>
                {loadingStats ? <span className="spinner-sm"/> : "↻"} Refresh
              </button>
            </div>

            {!stats ? (
              <div className="stats-loading">{[1,2,3,4,5,6].map(i=><div key={i} className="stat-skel"/>)}</div>
            ) : (
              <>
                <div className="stats-grid">
                  <StatCard icon="🚨" label="Active Events"    value={stats.active_events}    color="var(--critical)" sub={`${stats.critical_events} critical`}/>
                  <StatCard icon="📋" label="Total Reports"    value={stats.total_reports}    color="var(--accent-blue)" sub={`${stats.reports_today} today`}/>
                  <StatCard icon="📡" label="Total Events"     value={stats.total_events}     color="var(--accent-amber)" sub={`${stats.resolved_events} resolved`}/>
                  <StatCard icon="🔴" label="Critical Now"     value={stats.critical_events}  color="var(--critical)" />
                  <StatCard icon="🟠" label="High Priority"    value={stats.high_events}      color="var(--high)" />
                  <StatCard icon="👥" label="Volunteers"       value={stats.total_volunteers} color="var(--accent-green)" sub={`${stats.volunteers_on_site} on site`}/>
                </div>

                {/* Events by type */}
                {Object.keys(stats.events_by_type).length > 0 && (
                  <div className="type-breakdown">
                    <h3 className="section-heading">Active Events by Type</h3>
                    <div className="type-bars">
                      {Object.entries(stats.events_by_type)
                        .sort((a,b)=>b[1]-a[1])
                        .map(([type, count]) => {
                          const max = Math.max(...Object.values(stats.events_by_type));
                          return (
                            <div className="type-bar-row" key={type}>
                              <div className="tbr-label">{TYPE_ICONS[type]} {type}</div>
                              <div className="tbr-track">
                                <div className="tbr-fill" style={{width:`${(count/max)*100}%`}}/>
                              </div>
                              <div className="tbr-count">{count}</div>
                            </div>
                          );
                        })
                      }
                    </div>
                  </div>
                )}

                {/* Recent events */}
                {stats.recent_events?.length > 0 && (
                  <div className="recent-events">
                    <h3 className="section-heading">Recent Events</h3>
                    <div className="re-list">
                      {stats.recent_events.map(ev => (
                        <div className="re-row" key={ev.event_id}>
                          <span className="re-icon">{TYPE_ICONS[ev.emergency_type]}</span>
                          <div className="re-body">
                            <div className="re-title">{ev.title}</div>
                            {ev.location && <div className="re-loc">📍 {ev.location}</div>}
                          </div>
                          <span className={`badge badge-${ev.severity}`}>{ev.severity}</span>
                          <span className={`ev-status-chip ev-status-${ev.status}`}>{ev.status}</span>
                          <span className="re-time">
                            {new Date(ev.created_at).toLocaleString("en-IN",{dateStyle:"short",timeStyle:"short"})}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {tab === "events" && (
          <div className="admin-tab animate-in">
            <EventsManager token={auth.token} />
          </div>
        )}

        {tab === "volunteers" && (
          <div className="admin-tab animate-in">
            <VolunteersPanel token={auth.token} />
          </div>
        )}

        {tab === "dumps" && (
          <div className="admin-tab animate-in">
            <DumpUploader token={auth.token} onDone={() => loadStats(auth.token)} />
          </div>
        )}
      </main>
    </div>
  );
}