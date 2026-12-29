import { getConsent } from "./cookieConsent";

// Sends the steps of a visit (search, listing opened, Request to Book) to the
// admin "searches and drop-off" panel. Only a random per-tab session id and
// the terms typed, and only once the visitor has accepted cookies.
// Never throws, never blocks the page.
export function getSessionId() {
  try {
    let id = sessionStorage.getItem("vencome_session_id");
    if (!id) {
      id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      sessionStorage.setItem("vencome_session_id", id);
    }
    return id;
  } catch {
    return "";
  }
}

export function trackSite(type, data = {}) {
  try {
    if (getConsent() !== "accepted") return;
    const sessionId = getSessionId();
    if (!sessionId || typeof window === "undefined") return;
    fetch(`${import.meta.env.VITE_API_URL}/track-event`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type, sessionId, ...data }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Tracking must never break the app.
  }
}
