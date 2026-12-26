import { useEffect, useState } from "react";
import { Navigate, Outlet } from "react-router-dom";
import { getToken, getUser, updateStoredUser } from "../../utils/auth";

// Listing a space is how a customer becomes a host: opening the form switches
// their account over. Signed-out visitors sign in first and come back here.
export default function CreateSpaceLayout() {
  const [state, setState] = useState("checking");

  useEffect(() => {
    (async () => {
      const token = getToken();
      const user = getUser();
      if (!token) return setState("signed-out");
      if (user?.isHost || user?.isAdmin) return setState("ready");
      try {
        const res = await fetch(`${import.meta.env.VITE_API_URL}/auth/update-role`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({ isHost: true }),
        });
        // An expired login is the same as signed out: sign in again and come back.
        if (res.status === 401) return setState("signed-out");
        if (!res.ok) throw new Error("Role update failed");
        updateStoredUser({ isHost: true });
        setState("ready");
      } catch {
        setState("failed");
      }
    })();
  }, []);

  if (state === "checking") return null;
  if (state === "signed-out") return <Navigate to="/login" state={{ from: "/create-space" }} replace />;
  if (state === "failed") return <Navigate to="/customer/dashboard" replace />;
  return <Outlet />;
}
