import { useState, useEffect } from "react";
import { useRevealOnScroll } from "../hooks/useRevealOnScroll";
import "./StatusPage.css";

const PROCESSING_STEPS = [
  { id: "received", label: "Report Received", icon: "📥", desc: "Your report has been logged in the system" },
  { id: "parsing", label: "AI Parsing Data", icon: "🔍", desc: "NLP engine extracting key entities and details" },
  { id: "classifying", label: "Classifying Priority", icon: "⚡", desc: "Assigning urgency level and emergency category" },
  { id: "routing", label: "Routing to Teams", icon: "📡", desc: "Matching to nearest available rescue unit" },
  { id: "dispatched", label: "Team Dispatched", icon: "🚑", desc: "Rescue team is en route to your location" },
];

const AI_INSIGHTS = [
  { label: "Entities Detected", value: "Location, person count, injury type" },
  { label: "Confidence Score", value: "94.2%" },
  { label: "Category Match", value: "Primary: Medical · Secondary: Shelter" },
  { label: "ETA (Est.)", value: "18–25 minutes" },
];

export default function StatusPage({ navigate, report }) {
  const [currentStep, setCurrentStep] = useState(0);
  const [isComplete, setIsComplete] = useState(false);
  const [copied, setCopied] = useState(false);
  const revealRef = useRevealOnScroll([isComplete]);

  const reportId = report?.id || "CIQ-DEMO01";
  const severity = report?.severity || "high";
  const type = report?.type || "medical";

  useEffect(() => {
    if (currentStep < PROCESSING_STEPS.length) {
      const delay = currentStep === 0 ? 400 : 1200 + Math.random() * 600;
      const timer = setTimeout(() => {
        setCurrentStep((p) => p + 1);
        if (currentStep + 1 >= PROCESSING_STEPS.length) {
          setIsComplete(true);
        }
      }, delay);
      return () => clearTimeout(timer);
    }
  }, [currentStep]);

  const copyId = () => {
    navigator.clipboard.writeText(reportId).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  return (
    <div className="status-page page-root" ref={revealRef}>
      <div className="container">
        <div className="status-header" data-reveal="fade">
          <button className="back-btn" onClick={() => navigate("landing")}>← Home</button>
          <div className="report-id-row">
            <span className="report-id-label">Report ID</span>
            <div className="report-id-chip">
              <span className="report-id-value">{reportId}</span>
              <button className="copy-btn" onClick={copyId}>{copied ? "✓ Copied" : "Copy"}</button>
            </div>
          </div>
        </div>

        <div className="status-layout">
          {/* Left: Processing */}
          <div className="processing-panel" data-reveal>
            <div className="panel-header">
              <h2 className="panel-title">
                {isComplete ? "✅ Report Processed" : "🧠 AI Processing..."}
              </h2>
              <span className={`badge badge-${severity}`}>{severity}</span>
            </div>

            {!isComplete && (
              <div className="processing-bar">
                <div
                  className="processing-fill"
                  style={{ width: `${(currentStep / PROCESSING_STEPS.length) * 100}%` }}
                />
              </div>
            )}

            <div className="steps-list">
              {PROCESSING_STEPS.map((s, i) => {
                const isDone = i < currentStep;
                const isActive = i === currentStep;
                return (
                  <div
                    key={s.id}
                    className={`proc-step ${isDone ? "proc-done" : ""} ${isActive ? "proc-active" : ""}`}
                  >
                    <div className="proc-step-icon">
                      {isDone ? "✓" : isActive ? <span className="spinner-sm" /> : s.icon}
                    </div>
                    <div className="proc-step-body">
                      <div className="proc-step-label">{s.label}</div>
                      {(isDone || isActive) && (
                        <div className="proc-step-desc">{s.desc}</div>
                      )}
                    </div>
                    {isDone && (
                      <div className="proc-step-time">
                        {Math.floor(Math.random() * 5 + 1)}s
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {isComplete && (
              <div className="dispatch-banner">
                <div className="dispatch-icon">🚑</div>
                <div className="dispatch-body">
                  <div className="dispatch-title">Rescue Team Dispatched</div>
                  <div className="dispatch-sub">Team Alpha-7 is en route · ETA 18 minutes</div>
                </div>
                <div className="dispatch-eta">18m</div>
              </div>
            )}
          </div>

          {/* Right: Details */}
          <div className="details-panel">
            {/* AI Insights */}
            <div className="card ai-card" data-reveal style={{ "--reveal-delay": "0.06s" }}>
              <div className="card-heading">
                <span>🤖</span> AI Analysis Results
              </div>
              {isComplete ? (
                <div className="insights-list">
                  {AI_INSIGHTS.map((ins) => (
                    <div className="insight-row" key={ins.label}>
                      <span className="insight-key">{ins.label}</span>
                      <span className="insight-val">{ins.value}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="skeleton-wrap">
                  {[80, 60, 90, 70].map((w, i) => (
                    <div key={i} className="skeleton" style={{ width: `${w}%` }} />
                  ))}
                </div>
              )}
            </div>

            {/* Status Timeline */}
            <div className="card timeline-card" data-reveal style={{ "--reveal-delay": "0.12s" }}>
              <div className="card-heading">
                <span>📍</span> Status Updates
              </div>
              <div className="timeline">
                {isComplete ? (
                  <>
                    <div className="tl-item">
                      <div className="tl-dot tl-dot-green" />
                      <div className="tl-content">
                        <div className="tl-label">Team dispatched</div>
                        <div className="tl-time">Just now</div>
                      </div>
                    </div>
                    <div className="tl-item">
                      <div className="tl-dot tl-dot-blue" />
                      <div className="tl-content">
                        <div className="tl-label">Priority assigned: {severity.toUpperCase()}</div>
                        <div className="tl-time">~2 min ago</div>
                      </div>
                    </div>
                    <div className="tl-item">
                      <div className="tl-dot tl-dot-gray" />
                      <div className="tl-content">
                        <div className="tl-label">Report received & logged</div>
                        <div className="tl-time">~3 min ago</div>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="processing-msg">
                    <span className="spinner-sm" />
                    <span>Processing your report...</span>
                  </div>
                )}
              </div>
            </div>

            {/* What to do next */}
            <div className="card next-card" data-reveal style={{ "--reveal-delay": "0.18s" }}>
              <div className="card-heading">
                <span>📌</span> What to do now
              </div>
              <ul className="next-list">
                <li>Keep your phone accessible for team contact</li>
                <li>Stay in a safe location if possible</li>
                <li>Do not move injured persons unless danger is immediate</li>
                <li>Signal rescue teams with light or sound if needed</li>
              </ul>
            </div>

            <button
              className="btn btn-outline"
              style={{ width: "100%" }}
              onClick={() => navigate("report")}
            >
              + Submit Another Report
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
