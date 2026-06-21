import { useEffect, useState } from "react";
import { useRevealOnScroll } from "../hooks/useRevealOnScroll";
import "./LandingPage.css";

const STATS = [
  { value: "< 90s", label: "AI Processing Time" },
  { value: "24/7",  label: "Active Monitoring" },
  { value: "99.9%", label: "Uptime SLA" },
  { value: "3 Formats", label: "Supported Inputs" },
];

const HOW_IT_WORKS = [
  { step: "01", icon: "📥", title: "Submit Your Report", desc: "Send emergency data in any format — plain text, PDF, or structured form. No training needed." },
  { step: "02", icon: "🧠", title: "AI Analyzes Instantly", desc: "NLP engine extracts locations, injuries, and needs. Priority assigned automatically in < 90s." },
  { step: "03", icon: "🚨", title: "Teams Dispatched", desc: "Verified reports are routed to the right rescue units in real-time. No manual sorting." },
];

const TYPES = [
  { icon: "🏚️", label: "Shelter Needed" },
  { icon: "🩺", label: "Medical Emergency" },
  { icon: "🌊", label: "Flood / Water" },
  { icon: "🔥", label: "Fire / Smoke" },
  { icon: "⚡", label: "Power Outage" },
  { icon: "🍽️", label: "Food / Water" },
  { icon: "👤", label: "Missing Person" },
  { icon: "🛣️", label: "Road Blocked" },
];

const SEV_COLOR = { critical: "#ff3b3b", high: "#f97316", medium: "#f59e0b", low: "#10b981" };

export default function LandingPage({ navigate }) {
  const [liveCount, setLiveCount] = useState(null);
  const [topEvents, setTopEvents] = useState([]);
  const [scrollY, setScrollY] = useState(0);
  const revealRootRef = useRevealOnScroll([topEvents.length]);

  useEffect(() => {
    const onScroll = () => setScrollY(window.scrollY);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    fetch("http://localhost:8000/api/events?status=active")
      .then(r => r.json())
      .then(data => {
        setLiveCount(data.length);
        setTopEvents(data.slice(0, 3));
      })
      .catch(() => {
        setLiveCount(0);
        setTopEvents([]);
      });
  }, []);

  return (
    <div className="landing page-root" ref={revealRootRef}>
      {/* Nav */}
      <nav className="nav">
        <div className="container nav-inner">
          <div className="nav-logo">
            <span className="logo-mark">⬡</span>
            <span className="logo-text">CrisisIQ</span>
          </div>
          <div className="nav-links">
            <a href="#how" className="nav-link">How it works</a>
            <a href="#types" className="nav-link">Crisis Types</a>
            <button className="btn btn-ghost nav-events-btn" onClick={() => navigate("events")}>
              🗺️ Active Crisis
              {liveCount !== null && liveCount > 0 && (
                <span className="nav-live-badge">{liveCount}</span>
              )}
            </button>
            <button className="btn btn-ghost" onClick={() => navigate("volunteer")}>
              🙋 Volunteer
            </button>
            <button className="btn btn-primary" onClick={() => navigate("report")}>
              Report Emergency
            </button>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="hero">
        <div className="hero-bg">
          <div
            className="hero-blob hero-blob-1"
            style={{ transform: `translate3d(0, ${scrollY * 0.08}px, 0)` }}
            aria-hidden
          />
          <div
            className="hero-blob hero-blob-2"
            style={{ transform: `translate3d(0, ${scrollY * 0.14}px, 0)` }}
            aria-hidden
          />
          <div
            className="hero-grid"
            style={{ transform: `translate3d(0, ${scrollY * 0.05}px, 0)` }}
            aria-hidden
          />
          <div className="hero-glow" aria-hidden />
          <div
            className="hero-leaf-pattern"
            style={{ transform: `translate3d(0, ${scrollY * 0.18}px, 0) scale(1.02)` }}
            aria-hidden
          />
        </div>
        <div className="container hero-content">
          <div className="hero-badge">
            <span className="pulse-dot" />
            System Operational — {liveCount !== null ? liveCount : "..."} active incidents right now
          </div>
          <h1 className="hero-title">
            Every Second Counts.<br />
            <span className="hero-title-accent">Act Before It's Too Late.</span>
          </h1>
          <p className="hero-desc">
            CrisisIQ transforms scattered emergency reports into coordinated rescue action.
            Submit in any format — our AI handles the rest, instantly.
          </p>
          <div className="hero-actions">
            <button className="btn btn-primary btn-lg" onClick={() => navigate("report")}>
              <span>🚨</span> Report Emergency
            </button>
            <button className="btn btn-outline btn-lg" onClick={() => navigate("events")}>
              <span>🗺️</span> Active Crisis
              {liveCount !== null && liveCount > 0 && (
                <span className="hero-crisis-badge">{liveCount} live</span>
              )}
            </button>
            <button className="btn btn-outline btn-lg" onClick={() => navigate("volunteer")}>
              <span>🙋</span> Become a Volunteer
            </button>
          </div>
          <div className="hero-stats">
            {STATS.map((s) => (
              <div className="stat-item" key={s.label}>
                <span className="stat-value">{s.value}</span>
                <span className="stat-label">{s.label}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Live Events Strip */}
      {topEvents.length > 0 && (
        <section className="live-strip" data-reveal style={{ "--reveal-delay": "0.05s" }}>
          <div className="container">
            <div className="live-strip-header">
              <span className="pulse-dot" />
              <span className="live-strip-label">Live Active Incidents</span>
              <button className="btn btn-ghost live-strip-more" onClick={() => navigate("events")}>
                View all {liveCount ?? 0} →
              </button>
            </div>
            <div className="live-cards">
              {topEvents.map(ev => (
                <div className="live-card" key={ev.event_id}
                  style={{ borderLeftColor: SEV_COLOR[ev.severity] || "#555" }}>
                  <div className="live-card-top">
                    <span className={`badge badge-${ev.severity}`}>{ev.severity}</span>
                    <span className="live-card-type">{ev.emergency_type}</span>
                  </div>
                  <div className="live-card-title">{ev.title}</div>
                  {ev.location && <div className="live-card-loc">📍 {ev.location}</div>}
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* How It Works */}
      <section className="section" id="how">
        <div className="container">
          <div className="section-header" data-reveal>
            <span className="section-tag">Process</span>
            <h2 className="section-title">From chaos to coordinated response</h2>
            <p className="section-desc">No logins. No forms to memorize. Just send your emergency data and let the AI do the heavy lifting.</p>
          </div>
          <div className="steps-grid">
            {HOW_IT_WORKS.map((s, i) => (
              <div
                className="step-card"
                key={i}
                data-reveal
                style={{ "--reveal-delay": `${0.08 + i * 0.1}s` }}
              >
                <div className="step-num">{s.step}</div>
                <div className="step-icon">{s.icon}</div>
                <h3 className="step-title">{s.title}</h3>
                <p className="step-desc">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Crisis Types */}
      <section className="section section--muted" id="types">
        <div className="container">
          <div className="section-header" data-reveal>
            <span className="section-tag">Coverage</span>
            <h2 className="section-title">Every type of emergency, handled</h2>
          </div>
          <div className="types-grid">
            {TYPES.map((t, i) => (
              <div
                className="type-chip"
                key={t.label}
                data-reveal="scale"
                style={{ "--reveal-delay": `${i * 0.04}s` }}
              >
                <span>{t.icon}</span> {t.label}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Volunteer CTA banner */}
      <section className="section vol-cta-section" id="volunteer-cta">
        <div className="container">
          <div className="vol-cta-card" data-reveal>
            <div className="vol-cta-left">
              <span className="vol-cta-icon" aria-hidden>🙋</span>
              <div>
                <h3 className="vol-cta-title">Want to help? Become a Volunteer</h3>
                <p className="vol-cta-desc">
                  Register once with your location and skills. Crisis tasks near you are automatically matched — just like a delivery app, but for saving lives.
                </p>
              </div>
            </div>
            <button type="button" className="btn btn-outline" onClick={() => navigate("volunteer")}>
              Join as Volunteer →
            </button>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="cta-section">
        <div className="container">
          <div className="cta-card" data-reveal>
            <div className="cta-glow" />
            <h2 className="cta-title">Are you in an emergency right now?</h2>
            <p className="cta-desc">Don't wait. Submit in any format — text, PDF, or form. Processed in under 90 seconds.</p>
            <button className="btn btn-primary btn-lg" onClick={() => navigate("report")}>
              <span>🚨</span> Submit Emergency Report Now
            </button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="footer">
        <div className="container footer-inner">
          <div className="nav-logo">
            <span className="logo-mark">⬡</span>
            <span className="logo-text">CrisisIQ</span>
          </div>
          <div className="footer-links">
            <button className="footer-link" onClick={() => navigate("events")}>Active Crisis Map</button>
            <button className="footer-link" onClick={() => navigate("volunteer")}>Volunteer Portal</button>
            <button className="footer-link" onClick={() => navigate("admin")}>Admin Panel</button>
          </div>
          <p className="footer-text">AI-Powered Crisis Intelligence · For emergencies also call <strong>112</strong></p>
        </div>
      </footer>
    </div>
  );
}