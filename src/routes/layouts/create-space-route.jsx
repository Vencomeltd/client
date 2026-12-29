import { useEffect, useState } from "react";
import { Outlet, useNavigate } from "react-router-dom";
import { getToken, getUser, updateStoredUser } from "../../utils/auth";
import { getAdminToken, getAdminUser } from "../../utils/adminSession";

// Listing a space is how a customer becomes a host: opening the form switches
// their account over. Signed-out visitors sign in first and come back here.
export default function CreateSpaceLayout() {
  const [state, setState] = useState("checking");
  const navigate = useNavigate();

  useEffect(() => {
    (async () => {
      // An admin building a listing for a customer (from the admin panel).
      if (new URLSearchParams(window.location.search).has("forHost") && getAdminToken() && getAdminUser()?.isAdmin) return setState("ready");
      const token = getToken();
      const user = getUser();
      if (!token) return goToLogin();
      if (user?.isHost || user?.isAdmin) return setState("ready");
      try {
        const res = await fetch(`${import.meta.env.VITE_API_URL}/auth/update-role`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({ isHost: true }),
        });
        // An expired login is the same as signed out: sign in again and come back.
        if (res.status === 401) return goToLogin();
        if (!res.ok) throw new Error("Role update failed");
        updateStoredUser({ isHost: true });
        setState("ready");
      } catch {
        navigate("/customer/dashboard", { replace: true });
      }
    })();
    // A single redirect once the check is done. A <Navigate> element here kept
    // restarting while the login page's route data loaded, so a signed-out
    // visitor was left on a blank page.
    function goToLogin() {
      navigate("/login", { state: { from: "/create-space" }, replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (state !== "ready") return null;
  return <Outlet />;
}
