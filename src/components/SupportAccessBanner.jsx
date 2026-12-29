import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { ShieldAlert } from "lucide-react";
import { endViewingAs, getAdminToken, isViewingAs } from "../utils/adminSession";

const API_URL = import.meta.env.VITE_API_URL;

const returnToAdmin = async (session) => {
  try {
    await fetch(`${API_URL}/admin/users/${session.userId}/support-access/end-session`, {
      method: "POST",
      headers: { Authorization: `Bearer ${getAdminToken()}` },
    });
  } catch (err) {
    console.error("Failed to end support access session:", err.message);
  } finally {
    endViewingAs();
    window.location.href = "/admin";
  }
};

// Persistent "Viewing as [user] -- Return to Admin" banner, shown on the website
// while it is on a customer's session (see Impersonate.jsx). Mounted once, in
// root.jsx.
export default function SupportAccessBanner() {
  const { pathname } = useLocation();
  const [session, setSession] = useState(null);

  useEffect(() => {
    let saved = null;
    try {
      saved = JSON.parse(localStorage.getItem("vencome_admin_return"));
    } catch {
      // unreadable: treated as no session
    }
    // Someone has signed in normally since: that support session is over, and
    // must not touch their sign-in.
    if (saved && !isViewingAs()) {
      localStorage.removeItem("vencome_admin_return");
      saved = null;
    }
    setSession((current) => (JSON.stringify(current) === JSON.stringify(saved) ? current : saved));
  }, [pathname]);

  const onAdminPage = pathname.startsWith("/admin");
  useEffect(() => {
    if (!session || onAdminPage) return undefined;
    const timer = setTimeout(() => returnToAdmin(session), Math.max(0, new Date(session.expiresAt).getTime() - Date.now()));
    return () => clearTimeout(timer);
  }, [session, onAdminPage]);

  if (!session || onAdminPage) return null;

  return (
    <div
      style={{
        position: "sticky",
        top: 0,
        zIndex: 3000,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 12,
        background: "#0A1628",
        color: "white",
        padding: "10px 16px",
        fontSize: 13,
        fontWeight: 600,
      }}
    >
      <ShieldAlert size={15} color="#F59E0B" />
      <span>
        Viewing as {session.userName || "this user"} — support access session
      </span>
      <button
        type="button"
        onClick={() => returnToAdmin(session)}
        style={{
          background: "#2E58EC",
          color: "white",
          border: "none",
          borderRadius: 6,
          padding: "5px 12px",
          fontSize: 12,
          fontWeight: 700,
          cursor: "pointer",
        }}
      >
        Return to Admin
      </button>
    </div>
  );
}
