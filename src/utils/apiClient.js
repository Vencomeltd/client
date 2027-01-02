import { clearAdminSession, endViewingAs, getAdminToken, isViewingAs, tokenClaims } from "./adminSession";

const API_URL = import.meta.env.VITE_API_URL;

// Per-tab (sessionStorage) so it can never leak into another tab.
const ACT_AS_KEY = "vencome_act_as_host";
export const getActAsHost = () => {
  try {
    return sessionStorage.getItem(ACT_AS_KEY) || "";
  } catch {
    return "";
  }
};
export const setActAsHost = (hostId) => {
  try {
    if (hostId) sessionStorage.setItem(ACT_AS_KEY, hostId);
    else sessionStorage.removeItem(ACT_AS_KEY);
  } catch {
    // storage unavailable: the wizard simply works as the signed-in user
  }
};

const SESSION_KEYS = [
  "vencome_token", "vencome_refresh", "vencome_user", "vencome_login_time",
  "token", "refreshToken", "user",
];

// Clears the sign-in and sends the person back to where they signed in from:
// admins to the admin sign-in, everyone else to the main one.
const endSession = () => {
  // "Log in as user" ran out: back to the admin's own session.
  if (isViewingAs()) {
    endViewingAs();
    window.location.href = "/admin";
    return;
  }
  const onAdminPage = window.location.pathname.startsWith("/admin");
  let isAdmin = onAdminPage || Boolean(getActAsHost());
  try {
    isAdmin = isAdmin || Boolean(JSON.parse(localStorage.getItem("vencome_user"))?.isAdmin);
  } catch {
    // unreadable stored user: treat as a normal sign-in
  }
  SESSION_KEYS.forEach((key) => localStorage.removeItem(key));
  // The website's session ended, not the admin panel's: the panel checks its own.
  if (onAdminPage && getAdminToken()) return;
  if (isAdmin) clearAdminSession();
  const next = encodeURIComponent(window.location.pathname + window.location.search);
  window.location.href = isAdmin ? "/admin/login?reason=expired" : `/login?next=${next}`;
};

const refreshAccessToken = async () => {
  const refreshToken = localStorage.getItem("vencome_refresh");
  if (!refreshToken) {
    endSession();
    throw new Error("Session expired");
  }

  const response = await fetch(`${API_URL}/auth/refresh-token`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refreshToken }),
  });

  if (!response.ok) {
    endSession();
    throw new Error("Session expired");
  }

  const data = await response.json();
  const newToken = data.token || data.accessToken;
  localStorage.setItem("vencome_token", newToken);
  return newToken;
};

const isTokenExpired = (token, marginMs) => (tokenClaims(token)?.exp || 0) * 1000 < Date.now() + marginMs;

export const apiFetch = async (endpoint, options = {}) => {
  // An admin building a listing for a customer (see below) works as the admin,
  // whoever is signed in to the website.
  const actAsHost = getActAsHost();
  let token = (actAsHost && getAdminToken()) || localStorage.getItem("vencome_token");

  // Refresh 5 minutes early, but only a session that can be refreshed. Admin
  // and support-access sessions have no refresh token: they run to their end.
  const margin = localStorage.getItem("vencome_refresh") ? 300000 : 0;
  if (!token || isTokenExpired(token, margin)) {
    token = await refreshAccessToken();
  }

  const headers = {
    ...options.headers,
    Authorization: `Bearer ${token}`,
  };

  if (!(options.body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
  }

  // An admin building a listing for a customer in the host wizard (see
  // CreateSpace.jsx, ?forHost=). Only draft requests, a draft's lease and the
  // create-listing POST carry it, and the server only honours it for admins.
  const method = (options.method || "GET").toUpperCase();
  if (actAsHost && (endpoint.startsWith("/drafts") || endpoint === "/upload/lease" || (endpoint === "/properties" && method === "POST"))) {
    headers["X-Act-As-Host"] = actAsHost;
  }

  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers,
  });

  if (response.status === 401) {
    endSession();
    throw new Error("Session expired");
  }

  return response;
};

export default apiFetch;
