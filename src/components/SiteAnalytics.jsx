import { useEffect, useState } from "react";
import { useLocation } from "react-router";
import { getConsent, onConsentChange } from "../utils/cookieConsent";
import { isPrivatePath } from "../utils/privatePaths";

const GA_ID = import.meta.env.VITE_GA_MEASUREMENT_ID;
const CLARITY_ID = import.meta.env.VITE_CLARITY_PROJECT_ID;

function addScript(src) {
  const script = document.createElement("script");
  script.async = true;
  script.src = src;
  document.head.appendChild(script);
}

// Runs once, on the first interaction or when the browser is idle, so the
// analytics scripts never compete with the page itself.
function whenIdle(run) {
  let done = false;
  const go = () => {
    if (done) return;
    done = true;
    run();
  };
  const idle = () => ("requestIdleCallback" in window ? requestIdleCallback(go, { timeout: 4000 }) : setTimeout(go, 3000));
  ["pointerdown", "keydown", "touchstart", "scroll"].forEach((name) =>
    window.addEventListener(name, go, { once: true, passive: true })
  );
  if (document.readyState === "complete") idle();
  else window.addEventListener("load", () => setTimeout(idle, 1500));
}

function startGoogleAnalytics() {
  if (!GA_ID || window.gtag) return;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag() {
    window.dataLayer.push(arguments);
  };
  window.gtag("js", new Date());
  window.gtag("config", GA_ID);
  whenIdle(() => addScript(`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`));
}

function startClarity() {
  if (!CLARITY_ID || window.clarity) return;
  window.clarity = function clarity() {
    (window.clarity.q = window.clarity.q || []).push(arguments);
  };
  window.clarity("consentv2", { ad_Storage: "denied", analytics_Storage: "granted" });
  whenIdle(() => addScript(`https://www.clarity.ms/tag/${CLARITY_ID}`));
}

// Cookies these two tools set on this site.
const ANALYTICS_COOKIE = /^(_ga|_gid|_gat|_clck|_clsk)/;

function clearAnalyticsCookies() {
  const domains = ["", window.location.hostname, `.${window.location.hostname.replace(/^www\./, "")}`];
  for (const entry of document.cookie.split(";")) {
    const name = entry.split("=")[0].trim();
    if (!ANALYTICS_COOKIE.test(name)) continue;
    for (const domain of domains) {
      document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${domain ? `; domain=${domain}` : ""}`;
    }
  }
}

// Loads Google Analytics and Microsoft Clarity, only once the visitor has
// accepted cookies. Each needs its ID set, and does nothing without it.
export default function SiteAnalytics() {
  const { pathname } = useLocation();
  const [consent, setConsentState] = useState(null);

  useEffect(() => {
    setConsentState(getConsent());
    return onConsentChange((choice) => {
      if (choice !== "accepted" && (window.gtag || window.clarity)) {
        // Neither script can be unloaded, so withdrawing consent starts a
        // fresh page without them.
        window.clarity?.("consentv2", { ad_Storage: "denied", analytics_Storage: "denied" });
        clearAnalyticsCookies();
        window.location.reload();
        return;
      }
      setConsentState(choice);
    });
  }, []);

  useEffect(() => {
    if (consent !== "accepted") return;
    startGoogleAnalytics();
    // Clarity records the screen, so it never starts on an account, checkout
    // or admin page. If it is already running, root.jsx masks those pages.
    if (!isPrivatePath(pathname)) startClarity();
  }, [consent, pathname]);

  return null;
}
