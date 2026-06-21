import { useState, useRef } from "react";
import { useRevealOnScroll } from "../hooks/useRevealOnScroll";
import "./ReportPage.css";

const EMERGENCY_TYPES = [
  { value: "flood", label: "🌊 Flood / Water", color: "#3b82f6" },
  { value: "fire", label: "🔥 Fire / Smoke", color: "#f97316" },
  { value: "medical", label: "🩺 Medical Emergency", color: "#ec4899" },
  { value: "shelter", label: "🏚️ Shelter Needed", color: "#8b5cf6" },
  { value: "food", label: "🍽️ Food / Water", color: "#10b981" },
  { value: "missing", label: "👤 Missing Person", color: "#f59e0b" },
  { value: "power", label: "⚡ Power Outage", color: "#eab308" },
  { value: "road", label: "🛣️ Road Blocked", color: "#6b7280" },
  { value: "other", label: "🆘 Other", color: "#ff3b3b" },
];

const INPUT_METHODS = [
  { id: "text", icon: "💬", label: "Text Message", desc: "Type or paste your emergency description" },
  { id: "pdf", icon: "📄", label: "Upload PDF", desc: "Upload a report, form, or document" },
  { id: "form", icon: "📋", label: "Structured Form", desc: "Fill a guided emergency form" },
];

function TextInput({ value, onChange }) {
  return (
    <div className="text-input-wrap">
      <label className="field-label">Describe the emergency *</label>
      <textarea
        className="text-area"
        placeholder="E.g. 'We are trapped at 45 Gandhi Nagar, floodwater has reached waist level. There are 3 elderly people and a child. We need immediate rescue and medical assistance. Contact: 9876543210'"
        rows={6}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      <div className="char-count">{value.length} / 2000 characters</div>
    </div>
  );
}

function PDFInput({ file, onChange }) {
  const fileRef = useRef();
  const handleDrop = (e) => {
    e.preventDefault();
    const f = e.dataTransfer.files[0];
    if (f && f.type === "application/pdf") onChange(f);
  };
  return (
    <div
      className={`drop-zone ${file ? "drop-zone-active" : ""}`}
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleDrop}
      onClick={() => fileRef.current.click()}
    >
      <input
        ref={fileRef}
        type="file"
        accept=".pdf"
        style={{ display: "none" }}
        onChange={(e) => onChange(e.target.files[0])}
      />
      {file ? (
        <div className="file-preview">
          <span className="file-icon">📄</span>
          <div>
            <div className="file-name">{file.name}</div>
            <div className="file-size">{(file.size / 1024).toFixed(1)} KB · PDF</div>
          </div>
          <button
            className="file-remove"
            onClick={(e) => { e.stopPropagation(); onChange(null); }}
          >✕</button>
        </div>
      ) : (
        <div className="drop-prompt">
          <span className="drop-icon">📁</span>
          <div className="drop-title">Drop your PDF here</div>
          <div className="drop-sub">or click to browse · Max 10MB</div>
        </div>
      )}
    </div>
  );
}

function FormInput({ data, onChange }) {
  const update = (k, v) => onChange({ ...data, [k]: v });
  return (
    <div className="form-fields">
      <div className="field-row">
        <div className="field-group">
          <label className="field-label">Affected Persons *</label>
          <input
            className="field-input"
            type="number"
            min="1"
            placeholder="Number of people"
            value={data.count || ""}
            onChange={(e) => update("count", e.target.value)}
          />
        </div>
        <div className="field-group">
          <label className="field-label">Injuries Present?</label>
          <select className="field-input" value={data.injuries || ""} onChange={(e) => update("injuries", e.target.value)}>
            <option value="">Select</option>
            <option value="none">None</option>
            <option value="minor">Minor</option>
            <option value="serious">Serious</option>
            <option value="critical">Critical / Life-threatening</option>
          </select>
        </div>
      </div>
      <div className="field-group">
        <label className="field-label">Exact Location / Address *</label>
        <input
          className="field-input"
          placeholder="House no, street, area, landmark..."
          value={data.location || ""}
          onChange={(e) => update("location", e.target.value)}
        />
      </div>
      <div className="field-group">
        <label className="field-label">Immediate Needs</label>
        <div className="needs-chips">
          {["Rescue", "Medical", "Food/Water", "Shelter", "Evacuation"].map((n) => (
            <button
              key={n}
              type="button"
              className={`need-chip ${data.needs?.includes(n) ? "need-chip-active" : ""}`}
              onClick={() => {
                const curr = data.needs || [];
                update("needs", curr.includes(n) ? curr.filter((x) => x !== n) : [...curr, n]);
              }}
            >
              {n}
            </button>
          ))}
        </div>
      </div>
      <div className="field-group">
        <label className="field-label">Additional Notes</label>
        <textarea
          className="field-input"
          rows={3}
          placeholder="Any other important details..."
          value={data.notes || ""}
          onChange={(e) => update("notes", e.target.value)}
        />
      </div>
    </div>
  );
}

export default function ReportPage({ navigate }) {
  const [step, setStep] = useState(1);
  const revealRef = useRevealOnScroll([step]);
  const [emergencyType, setEmergencyType] = useState("");
  const [inputMethod, setInputMethod] = useState("text");
  const [severity, setSeverity] = useState("");
  const [textContent, setTextContent] = useState("");
  const [pdfFile, setPdfFile] = useState(null);
  const [formData, setFormData] = useState({});
  const [contact, setContact] = useState("");
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const canProceedStep1 = emergencyType !== "";
  const canProceedStep2 = severity !== "" && (
    (inputMethod === "text" && textContent.trim().length > 20) ||
    (inputMethod === "pdf" && pdfFile) ||
    (inputMethod === "form" && formData.count && formData.location)
  );
  const canSubmit = contact.trim().length >= 10;

  const handleSubmit = async () => {
    setError("");
    setLoading(true);
    // Simulate API call
    await new Promise((r) => setTimeout(r, 2200));
    setLoading(false);
    const reportId = "CIQ-" + Math.random().toString(36).substr(2, 6).toUpperCase();
    navigate("status", {
      id: reportId,
      type: emergencyType,
      severity,
      method: inputMethod,
      contact,
      name,
    });
  };

  return (
    <div className="report-page page-root" ref={revealRef}>
      <div className="container">
        {/* Header */}
        <div className="report-header" data-reveal="fade">
          <button className="back-btn" onClick={() => navigate("landing")}>
            ← Back
          </button>
          <div className="report-title-wrap">
            <h1 className="report-title">Submit Emergency Report</h1>
            <p className="report-subtitle">
              Fill out the details below. Our AI will process and prioritize your report immediately.
            </p>
          </div>
          <div className="progress-bar-wrap">
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${(step / 3) * 100}%` }} />
            </div>
            <span className="progress-label">Step {step} of 3</span>
          </div>
        </div>

        <div className="report-layout">
          {/* Sidebar steps */}
          <div className="steps-sidebar" data-reveal="left">
            {[
              { n: 1, label: "Emergency Type" },
              { n: 2, label: "Incident Details" },
              { n: 3, label: "Contact Info" },
            ].map((s) => (
              <div key={s.n} className={`sidebar-step ${step === s.n ? "active" : ""} ${step > s.n ? "done" : ""}`}>
                <div className="sidebar-step-num">
                  {step > s.n ? "✓" : s.n}
                </div>
                <span className="sidebar-step-label">{s.label}</span>
              </div>
            ))}
          </div>

          {/* Main form */}
          <div className="report-form" data-reveal>
            {/* Step 1 */}
            {step === 1 && (
              <div className="form-step form-step-enter" key="s1">
                <h2 className="step-heading">What type of emergency is this?</h2>
                <div className="type-grid">
                  {EMERGENCY_TYPES.map((t) => (
                    <button
                      key={t.value}
                      type="button"
                      className={`type-card ${emergencyType === t.value ? "type-card-selected" : ""}`}
                      style={emergencyType === t.value ? { borderColor: t.color, boxShadow: `0 0 20px ${t.color}22` } : {}}
                      onClick={() => setEmergencyType(t.value)}
                    >
                      <span>{t.label.split(" ")[0]}</span>
                      <span className="type-card-label">{t.label.slice(t.label.indexOf(" ") + 1)}</span>
                    </button>
                  ))}
                </div>
                <div className="form-actions">
                  <button className="btn btn-primary" disabled={!canProceedStep1} onClick={() => setStep(2)}>
                    Continue →
                  </button>
                </div>
              </div>
            )}

            {/* Step 2 */}
            {step === 2 && (
              <div className="form-step form-step-enter" key="s2">
                <h2 className="step-heading">Describe the incident</h2>

                {/* Severity */}
                <div className="field-group" style={{ marginBottom: 28 }}>
                  <label className="field-label">How urgent is this? *</label>
                  <div className="severity-options">
                    {[
                      { v: "critical", label: "Critical", sub: "Life at risk right now", cls: "sev-critical" },
                      { v: "high", label: "High", sub: "Urgent, hours matter", cls: "sev-high" },
                      { v: "medium", label: "Medium", sub: "Important but stable", cls: "sev-medium" },
                      { v: "low", label: "Low", sub: "Non-urgent need", cls: "sev-low" },
                    ].map((s) => (
                      <button
                        key={s.v}
                        type="button"
                        className={`sev-btn ${s.cls} ${severity === s.v ? "sev-selected" : ""}`}
                        onClick={() => setSeverity(s.v)}
                      >
                        <span className="sev-label">{s.label}</span>
                        <span className="sev-sub">{s.sub}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Input method */}
                <div className="field-group" style={{ marginBottom: 24 }}>
                  <label className="field-label">How would you like to submit details?</label>
                  <div className="method-tabs">
                    {INPUT_METHODS.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        className={`method-tab ${inputMethod === m.id ? "method-active" : ""}`}
                        onClick={() => setInputMethod(m.id)}
                      >
                        <span className="method-icon">{m.icon}</span>
                        <span className="method-label">{m.label}</span>
                        <span className="method-desc">{m.desc}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Input area */}
                {inputMethod === "text" && <TextInput value={textContent} onChange={setTextContent} />}
                {inputMethod === "pdf" && <PDFInput file={pdfFile} onChange={setPdfFile} />}
                {inputMethod === "form" && <FormInput data={formData} onChange={setFormData} />}

                <div className="form-actions">
                  <button className="btn btn-ghost" onClick={() => setStep(1)}>← Back</button>
                  <button className="btn btn-primary" disabled={!canProceedStep2} onClick={() => setStep(3)}>
                    Continue →
                  </button>
                </div>
              </div>
            )}

            {/* Step 3 */}
            {step === 3 && (
              <div className="form-step form-step-enter" key="s3">
                <h2 className="step-heading">Contact Information</h2>
                <p className="step-subheading">
                  We'll use this to send you updates and for rescue teams to reach you.
                </p>

                <div className="field-group">
                  <label className="field-label">Your Name (optional)</label>
                  <input
                    className="field-input"
                    placeholder="Full name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>

                <div className="field-group">
                  <label className="field-label">Phone Number *</label>
                  <input
                    className="field-input"
                    type="tel"
                    placeholder="+91 XXXXX XXXXX"
                    value={contact}
                    onChange={(e) => setContact(e.target.value)}
                  />
                  <span className="field-hint">Rescue teams will contact you on this number</span>
                </div>

                {/* Summary */}
                <div className="summary-card">
                  <div className="summary-title">📋 Report Summary</div>
                  <div className="summary-rows">
                    <div className="summary-row">
                      <span className="summary-key">Type</span>
                      <span className="summary-val">{EMERGENCY_TYPES.find(t => t.value === emergencyType)?.label}</span>
                    </div>
                    <div className="summary-row">
                      <span className="summary-key">Severity</span>
                      <span className={`badge badge-${severity}`}>{severity}</span>
                    </div>
                    <div className="summary-row">
                      <span className="summary-key">Input Method</span>
                      <span className="summary-val">{INPUT_METHODS.find(m => m.id === inputMethod)?.label}</span>
                    </div>
                  </div>
                </div>

                {error && <div className="error-msg">⚠️ {error}</div>}

                <div className="form-actions">
                  <button className="btn btn-ghost" onClick={() => setStep(2)}>← Back</button>
                  <button
                    className={`btn btn-primary ${loading ? "btn-loading" : ""}`}
                    disabled={!canSubmit || loading}
                    onClick={handleSubmit}
                  >
                    {loading ? (
                      <>
                        <span className="spinner" /> Processing...
                      </>
                    ) : (
                      <>🚨 Submit Report</>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
