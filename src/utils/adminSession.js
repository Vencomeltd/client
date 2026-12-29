// The admin panel's own sign-in, kept apart from the website's.
//
// They used to share the same storage keys, so signing in as a host in another
// tab (or "Log in as user") replaced the admin's token, and the next admin
// request or refresh sent the admin back to the sign-in page.
const TOKEN_KEY = "vencome_admin_token";
const USER_KEY = "vencome_admin_user";
const SITE_KEYS = [
  "vencome_token", "vencome_refresh", "vencome_user", "vencome_login_time",
  "token", "refreshToken", "user",
];

const read = (key) => (typeof window === "undefined" ? null : localStorage.getItem(key));
const readUser = (key) => {
  try {
    return JSON.parse(read(key));
  } catch {
    return null;
  }
};

export const tokenClaims = (token) => {
  try {
    // Tokens are base64url, which atob() can't read as it is.
    return JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
  } catch {
    return null;
  }
};
const isLive = (token) => (tokenClaims(token)?.exp || 0) * 1000 > Date.now();

// An admin who signed in on the main sign-in page, or before this file existed,
// only has the website's session: that one counts too.
const siteSessionIsAdmin = () => Boolean(readUser("vencome_user")?.isAdmin && !isViewingAs());

export const getAdminToken = () => {
  const own = read(TOKEN_KEY);
  if (own && isLive(own)) return own;
  return siteSessionIsAdmin() ? read("vencome_token") : own;
};

export const getAdminUser = () => {
  const own = read(TOKEN_KEY);
  if (own && isLive(own)) return readUser(USER_KEY);
  return siteSessionIsAdmin() ? readUser("vencome_user") : readUser(USER_KEY);
};

const setSiteSession = (token, user) => {
  // These sessions have no refresh token. One left over from an earlier
  // normal sign-in would swap that person's session in later.
  localStorage.removeItem("vencome_refresh");
  localStorage.removeItem("refreshToken");
  for (const key of ["vencome_token", "token"]) localStorage.setItem(key, token);
  for (const key of ["vencome_user", "user"]) localStorage.setItem(key, JSON.stringify(user));
};

// Listing previews and the listing wizard run on the website's session, so the
// admin gets that one too, unless someone else is signed in to the website.
export const saveAdminSession = (token, user) => {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
  const siteToken = read("vencome_token");
  if (!siteToken || !isLive(siteToken) || siteSessionIsAdmin()) setSiteSession(token, user);
};

// Signs the admin out here, and out of the website if they are who is signed in there.
export const clearAdminSession = () => {
  if (siteSessionIsAdmin()) SITE_KEYS.forEach((key) => localStorage.removeItem(key));
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
};

// The website is on a customer's session opened with "Log in as user".
export const isViewingAs = () => Boolean(tokenClaims(read("vencome_token"))?.impersonatedBy);

// Before "Log in as user" takes over the website's session: an admin who only
// has that one gets it kept as the admin panel's own.
export const startViewingAs = (token, user) => {
  const adminToken = getAdminToken();
  const adminUser = getAdminUser();
  if (adminToken && adminUser) {
    localStorage.setItem(TOKEN_KEY, adminToken);
    localStorage.setItem(USER_KEY, JSON.stringify(adminUser));
  }
  setSiteSession(token, user);
};

// Leaving "Log in as user": the website goes back to the admin's own session.
export const endViewingAs = () => {
  localStorage.removeItem("vencome_admin_return");
  SITE_KEYS.forEach((key) => localStorage.removeItem(key));
  const token = getAdminToken();
  const user = getAdminUser();
  if (token && user && isLive(token)) setSiteSession(token, user);
};

const RENEW_AFTER_SECONDS = 5 * 60;
let renewing = false;
let retryAt = 0;

// Called while the admin is using the panel: swaps the token for a fresh one so
// the session timeout only ends a session that has been left alone.
export const renewAdminSession = async () => {
  const token = getAdminToken();
  const claims = tokenClaims(token);
  if (renewing || Date.now() < retryAt || !claims?.iat || !isLive(token)) return;
  const lifetime = claims.exp - claims.iat;
  if (Date.now() / 1000 - claims.iat < Math.min(RENEW_AFTER_SECONDS, lifetime / 2)) return;
  renewing = true;
  retryAt = Date.now() + 60000;
  try {
    const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/session/renew`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
    // Signed out, or signed in as someone else, while this was on its way.
    if (res.ok && getAdminToken() === token) {
      const user = getAdminUser();
      saveAdminSession((await res.json()).token, user);
    }
  } catch {
    // offline or a server hiccup: the current session carries on
  } finally {
    renewing = false;
  }
};
