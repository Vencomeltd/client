import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { startViewingAs } from "../utils/adminSession";

const API_URL = import.meta.env.VITE_API_URL;

// Landing page for admin "Log in as user" (see AdminDashboard.jsx's
// handleImpersonateUser). Same-tab: the website switches to the customer until
// the admin clicks "Return to Admin" in SupportAccessBanner or the session
// expires. The admin panel's own sign-in is separate and stays as it is.
export default function Impersonate() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [error, setError] = useState("");

  useEffect(() => {
    const token = searchParams.get("token");
    const userId = searchParams.get("userId");
    const userName = searchParams.get("userName") || "";
    const expiresAt = searchParams.get("expiresAt");

    if (!token || !userId || !expiresAt) {
      setError("Missing impersonation details.");
      return;
    }

    (async () => {
      try {
        // Look the customer up FIRST, with their support-access token, and only
        // switch the stored sign-in once that worked. It used to switch the
        // token first: if this lookup then failed, the browser was left with the
        // admin's profile but the CUSTOMER's token, so the admin page opened
        // showing the customer's name, a default "Full Admin" label and zeros.
        const res = await fetch(`${API_URL}/auth/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) throw new Error("Couldn't load this user");
        const user = await res.json();

        // The admin panel keeps its own session; the website switches to the customer.
        startViewingAs(token, user);
        localStorage.setItem("vencome_login_time", Date.now().toString());
        localStorage.setItem("vencome_admin_return", JSON.stringify({ userId, userName, expiresAt }));
        window.location.href = user.isHost ? "/dashboard" : "/customer/dashboard";
      } catch {
        setError("This support access link has expired or is no longer valid.");
      }
    })();
  }, [searchParams, navigate]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F8F6F0] px-6">
      <div className="max-w-sm rounded-2xl border border-[#E5E7EB] bg-white p-8 text-center shadow-sm">
        {error ? (
          <>
            <p className="text-[15px] font-semibold text-[#DC2626]">{error}</p>
            <p className="mt-2 text-[13px] text-[#6B7280]">
              Request access to this account again from the admin Users panel.
            </p>
          </>
        ) : (
          <p className="text-[15px] font-medium text-[#0A1628]">Signing you in…</p>
        )}
      </div>
    </div>
  );
}
