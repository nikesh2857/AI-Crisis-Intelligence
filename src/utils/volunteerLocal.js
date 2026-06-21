/**
 * Volunteer profiles & task state — browser only (localStorage).
 * No backend/DB; pairs with public GET /api/events for live incidents.
 */

const PROFILES_KEY = "crisisiq_vol_profiles";
const SESSION_KEY = "crisisiq_vol_session";

export function getProfiles() {
  try {
    const raw = localStorage.getItem(PROFILES_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function saveProfiles(list) {
  localStorage.setItem(PROFILES_KEY, JSON.stringify(list));
}

export function registerVolunteer({ full_name, phone, pin, city, area = "", skills = [] }) {
  const list = getProfiles();
  const normalized = String(phone).replace(/\s/g, "");
  if (list.some((p) => String(p.phone).replace(/\s/g, "") === normalized)) {
    throw new Error("This phone is already registered. Please sign in.");
  }
  const profile = {
    id: `VOL-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    full_name: full_name.trim(),
    phone: normalized,
    pin: String(pin),
    city: city.trim(),
    area: (area || "").trim(),
    skills: Array.isArray(skills) ? skills : [],
    createdAt: new Date().toISOString(),
  };
  list.push(profile);
  saveProfiles(list);
  localStorage.setItem(SESSION_KEY, JSON.stringify({ id: profile.id }));
  return profile;
}

export function loginVolunteer(phone, pin) {
  const normalized = String(phone).replace(/\s/g, "");
  const profile = getProfiles().find(
    (p) => String(p.phone).replace(/\s/g, "") === normalized && String(p.pin) === String(pin)
  );
  if (!profile) throw new Error("Invalid phone or PIN.");
  localStorage.setItem(SESSION_KEY, JSON.stringify({ id: profile.id }));
  return profile;
}

export function logoutVolunteer() {
  localStorage.removeItem(SESSION_KEY);
}

export function getSessionProfile() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const { id } = JSON.parse(raw);
    if (!id) return null;
    return getProfiles().find((p) => p.id === id) || null;
  } catch {
    return null;
  }
}

function jobsKey(volId) {
  return `crisisiq_vol_jobs_${volId}`;
}

export function getJobs(volId) {
  try {
    const raw = localStorage.getItem(jobsKey(volId));
    const o = raw ? JSON.parse(raw) : {};
    return o && typeof o === "object" ? o : {};
  } catch {
    return {};
  }
}

export function setJobStatus(volId, eventId, status) {
  const j = getJobs(volId);
  j[eventId] = {
    status,
    updatedAt: new Date().toISOString(),
  };
  localStorage.setItem(jobsKey(volId), JSON.stringify(j));
}

/** True if location text matches volunteer city / area (auto-matching). */
export function eventMatchesProfile(ev, profile) {
  const city = (profile.city || "").trim().toLowerCase();
  const area = (profile.area || "").trim().toLowerCase();
  const hay = `${ev.location || ""} ${ev.title || ""}`.toLowerCase();
  if (!city) return true;
  if (hay.includes(city)) return true;
  if (area && hay.includes(area)) return true;
  const tokens = city.split(/\s+/).filter((w) => w.length > 2);
  return tokens.some((t) => hay.includes(t));
}

export function partitionEventsForVolunteer(events, profile) {
  const list = Array.isArray(events) ? [...events] : [];
  list.sort((a, b) => (b.priority_score || 0) - (a.priority_score || 0));
  const near = list.filter((ev) => eventMatchesProfile(ev, profile));
  const other = list.filter((ev) => !eventMatchesProfile(ev, profile));
  return { near, other };
}
