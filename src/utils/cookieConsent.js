// The visitor's cookie choice: "accepted", "necessary_only", or null when they
// haven't answered. Analytics may only run after "accepted".
const STORAGE_KEY = "vencome_cookie_consent";
const CHANGE_EVENT = "vencome:cookie-consent";
const OPEN_EVENT = "vencome:cookie-settings";

export function getConsent() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY))?.choice || null;
  } catch {
    return null;
  }
}

export function setConsent(choice) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ choice, at: new Date().toISOString() }));
  } catch {
    // Storage is blocked: the choice still applies to this page.
  }
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: choice }));
}

const subscribe = (name) => (handler) => {
  window.addEventListener(name, handler);
  return () => window.removeEventListener(name, handler);
};

export const onConsentChange = (handler) => subscribe(CHANGE_EVENT)((event) => handler(event.detail));
export const onOpenCookieSettings = subscribe(OPEN_EVENT);
export const openCookieSettings = () => window.dispatchEvent(new Event(OPEN_EVENT));
