import { useEffect, useMemo, useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { getToken } from "../utils/auth";

// Signed-out visitors go to the sign-in page, which is told where they were
// heading (an email's button) so it can take them there afterwards.
export default function SignedInOnly({ children, loginPath = "/login", readToken = getToken }) {
  const { pathname, search } = useLocation();
  const [ready, setReady] = useState(false);
  useAuth(); // re-check when the session is signed out while on the page
  useEffect(() => setReady(true), []);
  // Stable between renders, or <Navigate> fires again on every one.
  const state = useMemo(() => ({ from: pathname + search }), [pathname, search]);

  if (!ready) return null; // the server can't see the sign-in
  if (!readToken()) return <Navigate to={loginPath} state={state} replace />;
  return children;
}
