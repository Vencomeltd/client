import { useState, useEffect } from "react";
import { Loader2, Bell, Lock, CreditCard, Building2, Shield, BadgeCheck, CheckCircle2, AlertCircle, Wallet, CalendarDays, Download, Trash2, Eye, EyeOff } from "lucide-react";
import { loadStripe } from "@stripe/stripe-js";
import { Elements, CardElement, useStripe, useElements } from "@stripe/react-stripe-js";
import DashboardLayout from "../layouts/DashboardLayout";
import apiFetch from "../utils/apiClient";
import { updateStoredUser } from "../utils/auth";
import { toast } from "react-toastify";
import IdentityVerification from "../components/IdentityVerification";
import BusinessVerification from "../components/BusinessVerification";
import PhoneNumberField from "../components/PhoneNumberField";
import EmailField from "../components/EmailField";

const stripePromise = loadStripe(import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY);

// Real card-collection form -- Stripe Elements tokenizes the card entirely
// client-side, so the raw card number never touches VenCome's servers.
// Must be rendered inside <Elements> to use useStripe/useElements.
function AddCardForm({ onAdded, onCancel }) {
  const stripe = useStripe();
  const elements = useElements();
  const [submitting, setSubmitting] = useState(false);
  const [cardError, setCardError] = useState("");

  const handleSubmit = async () => {
    if (!stripe || !elements) return;
    setSubmitting(true);
    setCardError("");
    try {
      const { token, error } = await stripe.createToken(elements.getElement(CardElement), { currency: "gbp" });
      if (error) {
        setCardError(error.message);
        return;
      }
      const res = await apiFetch("/payouts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "card",
          tokenId: token.id,
          last4: token.card.last4,
          brand: token.card.brand,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to add card");
      onAdded(data.payoutMethods);
    } catch (err) {
      setCardError(err.message || "Failed to add card");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ marginTop: "14px", padding: "16px", border: "1px solid #E5E7EB", borderRadius: "10px" }}>
      <div style={{ padding: "12px", border: "1px solid #E5E7EB", borderRadius: "8px", marginBottom: "12px" }}>
        <CardElement options={{ style: { base: { fontSize: "14px" } } }} />
      </div>
      {cardError && <p style={{ fontSize: "12px", color: "#DC2626", marginBottom: "10px" }}>{cardError}</p>}
      <div style={{ display: "flex", gap: "10px" }}>
        <button
          type="button"
          onClick={handleSubmit}
          disabled={submitting || !stripe}
          style={{
            padding: "10px 18px", borderRadius: "8px", border: "none",
            background: submitting ? "#9CA3AF" : "#2E58EC", color: "#fff",
            fontSize: "13px", fontWeight: "700", cursor: submitting ? "not-allowed" : "pointer",
          }}
        >
          {submitting ? "Saving..." : "Save Card"}
        </button>
        <button
          type="button"
          onClick={onCancel}
          disabled={submitting}
          style={{ padding: "10px 18px", borderRadius: "8px", border: "1px solid #E5E7EB", background: "#fff", fontSize: "13px", fontWeight: "600", cursor: "pointer" }}
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

// A password box with an eye button to show or hide what is typed.
function PasswordField({ value, onChange, placeholder, inputStyle, autoComplete = "new-password" }) {
  const [shown, setShown] = useState(false);
  return (
    <div style={{ position: "relative" }}>
      <input
        type={shown ? "text" : "password"}
        style={{ ...inputStyle, paddingRight: 46 }}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        autoComplete={autoComplete}
      />
      <button
        type="button"
        onClick={() => setShown((current) => !current)}
        aria-label={shown ? "Hide password" : "Show password"}
        style={{ position: "absolute", right: 10, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", padding: 6, cursor: "pointer", color: "#6B7280", display: "flex" }}
      >
        {shown ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
  );
}

export default function Settings() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  // Supports landing directly on a specific tab via ?tab=calendar (used by
  // the host onboarding checklist's "Connect your calendar" step) instead
  // of always dropping onto the default Account tab.
  const [activeTab, setActiveTab] = useState(() => {
    const validTabs = ["account", "password", "notifications", "payments", "payout", "calendar", "verification"];
    const requestedTab = new URLSearchParams(window.location.search).get("tab");
    return validTabs.includes(requestedTab) ? requestedTab : "account";
  });
  const [saving, setSaving] = useState(false);
  const [exportingData, setExportingData] = useState(false);
  const [passwords, setPasswords] = useState({ current: "", newPass: "", confirm: "" });
  // Accounts that signed in with an emailed code may never have set a password,
  // so "current password" can be swapped for a code emailed to the account.
  const [useEmailCode, setUseEmailCode] = useState(false);
  const [emailCode, setEmailCode] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [sendingCode, setSendingCode] = useState(false);
  const [notifications, setNotifications] = useState({
    emailBookings: true,
    emailMessages: true,
    emailMarketing: false,
    smsBookings: false,
    smsReminders: false,
  });
  const [payoutStatus, setPayoutStatus] = useState(null);
  const [payoutStatusLoading, setPayoutStatusLoading] = useState(true);
  const [connectingPayout, setConnectingPayout] = useState(false);
  const [payoutMethods, setPayoutMethods] = useState([]);
  const [showAddCard, setShowAddCard] = useState(false);
  const [removingCardId, setRemovingCardId] = useState(null);
  const [payoutError, setPayoutError] = useState("");
  const [googleCalendar, setGoogleCalendar] = useState(null);
  const [outlookCalendar, setOutlookCalendar] = useState(null);
  const [calendarLoading, setCalendarLoading] = useState(true);
  const [connectingCalendar, setConnectingCalendar] = useState(false);
  const [connectingOutlook, setConnectingOutlook] = useState(false);
  const [calcomStatus, setCalcomStatus] = useState(null);
  const [calcomApiKeyInput, setCalcomApiKeyInput] = useState("");
  const [connectingCalcom, setConnectingCalcom] = useState(false);
  const [calendlyStatus, setCalendlyStatus] = useState(null);
  const [connectingCalendly, setConnectingCalendly] = useState(false);
  const [appleStatus, setAppleStatus] = useState(null);
  const [appleUsernameInput, setAppleUsernameInput] = useState("");
  const [applePasswordInput, setApplePasswordInput] = useState("");
  const [connectingApple, setConnectingApple] = useState(false);

  useEffect(() => {
    const fetchUser = async () => {
      try {
        const res = await apiFetch("/auth/me");
        const data = await res.json();
        setUser(data);
        if (data.notifications) setNotifications(data.notifications);
        setNotifications((p) => ({ ...p, emailMarketing: !!data.newsletterOptIn }));
        // Host-only tabs (payout, calendar) and the customer-only payments
        // tab shouldn't be reachable via a stale ?tab= link for the wrong role.
        const hostOnlyTabs = ["payout", "calendar"];
        const customerOnlyTabs = ["payments"];
        setActiveTab((current) => {
          if (hostOnlyTabs.includes(current) && !data.isHost) return "account";
          if (customerOnlyTabs.includes(current) && data.isHost) return "account";
          return current;
        });
      } catch (err) {
        console.error("Failed to load user", err);
      } finally {
        setLoading(false);
      }
    };
    fetchUser();
  }, []);

  useEffect(() => {
    const fetchPayoutStatus = async () => {
      try {
        const res = await apiFetch("/payouts/connect/status");
        const data = await res.json();
        setPayoutStatus(data.status || "not_connected");
      } catch (err) {
        console.error("Failed to load payout status", err);
        setPayoutStatus("not_connected");
      } finally {
        setPayoutStatusLoading(false);
      }
    };
    const fetchPayoutMethods = async () => {
      try {
        const res = await apiFetch("/payouts");
        const data = await res.json();
        setPayoutMethods(data.payoutMethods || []);
      } catch (err) {
        console.error("Failed to load payout methods", err);
      }
    };
    fetchPayoutStatus();
    fetchPayoutMethods();
  }, []);

  const handleRemoveCard = async (methodId) => {
    setRemovingCardId(methodId);
    try {
      const res = await apiFetch(`/payouts/${methodId}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to remove card");
      setPayoutMethods((prev) => prev.filter((m) => m._id !== methodId));
    } catch (err) {
      toast.error(err.message || "Failed to remove card");
    } finally {
      setRemovingCardId(null);
    }
  };

  const cardMethod = payoutMethods.find((m) => m.type === "card");

  useEffect(() => {
    const fetchCalendarStatus = async () => {
      try {
        const [googleRes, outlookRes, calcomRes, calendlyRes, appleRes] = await Promise.all([
          apiFetch("/calendar/google/status"),
          apiFetch("/calendar/outlook/status"),
          apiFetch("/calendar/calcom/status"),
          apiFetch("/calendar/calendly/status"),
          apiFetch("/calendar/apple/status"),
        ]);
        setGoogleCalendar(await googleRes.json());
        setOutlookCalendar(await outlookRes.json());
        setCalcomStatus(await calcomRes.json());
        setCalendlyStatus(await calendlyRes.json());
        setAppleStatus(await appleRes.json());
      } catch (err) {
        console.error("Failed to load calendar status", err);
        setGoogleCalendar({ connected: false });
        setOutlookCalendar({ connected: false });
        setCalcomStatus({ connected: false });
        setCalendlyStatus({ connected: false });
        setAppleStatus({ connected: false });
      } finally {
        setCalendarLoading(false);
      }
    };
    fetchCalendarStatus();

    // Land back here from the OAuth redirect (routes/calendarSync.js) —
    // shared by both Google and Outlook.
    const params = new URLSearchParams(window.location.search);
    if (params.get("calendar") === "connected") {
      toast.success("Calendar connected");
      window.history.replaceState({}, "", "/settings");
    } else if (params.get("calendar") === "error") {
      toast.error("Couldn't connect calendar — please try again");
      window.history.replaceState({}, "", "/settings");
    }
  }, []);

  const handleConnectCalendar = async () => {
    setConnectingCalendar(true);
    try {
      const res = await apiFetch("/calendar/google/connect");
      const data = await res.json();
      if (!res.ok || !data.url) throw new Error(data.error || "Failed to start connection");
      window.location.href = data.url;
    } catch (err) {
      toast.error(err.message || "Failed to connect Google Calendar");
      setConnectingCalendar(false);
    }
  };

  const handleDisconnectCalendar = async () => {
    setConnectingCalendar(true);
    try {
      const res = await apiFetch("/calendar/google/disconnect", { method: "POST" });
      if (!res.ok) throw new Error("Failed to disconnect");
      setGoogleCalendar({ connected: false });
      toast.success("Google Calendar disconnected");
    } catch (err) {
      toast.error("Failed to disconnect Google Calendar");
    } finally {
      setConnectingCalendar(false);
    }
  };

  const handleConnectOutlook = async () => {
    setConnectingOutlook(true);
    try {
      const res = await apiFetch("/calendar/outlook/connect");
      const data = await res.json();
      if (!res.ok || !data.url) throw new Error(data.error || "Failed to start connection");
      window.location.href = data.url;
    } catch (err) {
      toast.error(err.message || "Failed to connect Outlook");
      setConnectingOutlook(false);
    }
  };

  const handleDisconnectOutlook = async () => {
    setConnectingOutlook(true);
    try {
      const res = await apiFetch("/calendar/outlook/disconnect", { method: "POST" });
      if (!res.ok) throw new Error("Failed to disconnect");
      setOutlookCalendar({ connected: false });
      toast.success("Outlook disconnected");
    } catch (err) {
      toast.error("Failed to disconnect Outlook");
    } finally {
      setConnectingOutlook(false);
    }
  };

  const handleConnectCalcom = async () => {
    if (!calcomApiKeyInput.trim()) {
      toast.error("Paste your Cal.com API key first");
      return;
    }
    setConnectingCalcom(true);
    try {
      const res = await apiFetch("/calendar/calcom/connect", {
        method: "POST",
        body: JSON.stringify({ apiKey: calcomApiKeyInput.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to connect");
      setCalcomStatus({ connected: true, username: data.username });
      setCalcomApiKeyInput("");
      toast.success("Cal.com connected");
    } catch (err) {
      toast.error(err.message || "Couldn't verify that Cal.com API key");
    } finally {
      setConnectingCalcom(false);
    }
  };

  const handleDisconnectCalcom = async () => {
    setConnectingCalcom(true);
    try {
      const res = await apiFetch("/calendar/calcom/disconnect", { method: "POST" });
      if (!res.ok) throw new Error("Failed to disconnect");
      setCalcomStatus({ connected: false });
      toast.success("Cal.com disconnected");
    } catch (err) {
      toast.error("Failed to disconnect Cal.com");
    } finally {
      setConnectingCalcom(false);
    }
  };

  const handleConnectCalendly = async () => {
    setConnectingCalendly(true);
    try {
      const res = await apiFetch("/calendar/calendly/connect");
      const data = await res.json();
      if (!res.ok || !data.url) throw new Error(data.error || "Failed to start connection");
      window.location.href = data.url;
    } catch (err) {
      toast.error(err.message || "Failed to connect Calendly");
      setConnectingCalendly(false);
    }
  };

  const handleDisconnectCalendly = async () => {
    setConnectingCalendly(true);
    try {
      const res = await apiFetch("/calendar/calendly/disconnect", { method: "POST" });
      if (!res.ok) throw new Error("Failed to disconnect");
      setCalendlyStatus({ connected: false });
      toast.success("Calendly disconnected");
    } catch (err) {
      toast.error("Failed to disconnect Calendly");
    } finally {
      setConnectingCalendly(false);
    }
  };

  const handleConnectApple = async () => {
    if (!appleUsernameInput.trim() || !applePasswordInput.trim()) {
      toast.error("Enter your Apple ID and app-specific password first");
      return;
    }
    setConnectingApple(true);
    try {
      const res = await apiFetch("/calendar/apple/connect", {
        method: "POST",
        body: JSON.stringify({
          username: appleUsernameInput.trim(),
          password: applePasswordInput.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to connect");
      setAppleStatus({ connected: true, username: data.username });
      setAppleUsernameInput("");
      setApplePasswordInput("");
      toast.success("Apple Calendar connected");
    } catch (err) {
      toast.error(err.message || "Couldn't connect — check the Apple ID and app-specific password");
    } finally {
      setConnectingApple(false);
    }
  };

  const handleDisconnectApple = async () => {
    setConnectingApple(true);
    try {
      const res = await apiFetch("/calendar/apple/disconnect", { method: "POST" });
      if (!res.ok) throw new Error("Failed to disconnect");
      setAppleStatus({ connected: false });
      toast.success("Apple Calendar disconnected");
    } catch (err) {
      toast.error("Failed to disconnect Apple Calendar");
    } finally {
      setConnectingApple(false);
    }
  };

  const handleConnectPayout = async () => {
    setConnectingPayout(true);
    setPayoutError("");
    try {
      const res = await apiFetch("/payouts/connect/onboarding-link", { method: "POST" });
      const data = await res.json();
      if (!res.ok || !data.url) throw new Error(data.error || "Failed to start onboarding");
      window.location.href = data.url;
    } catch (err) {
      setPayoutError(err.message || "Failed to start onboarding");
      setConnectingPayout(false);
    }
  };

  const handleAccountSave = async () => {
    setSaving(true);
    try {
      const res = await apiFetch("/settings/personal", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName: user.firstName,
          lastName: user.lastName,
          address: user.address || {},
        }),
      });
      if (!res.ok) throw new Error("Failed to save");
      updateStoredUser({
        firstName: user.firstName,
        lastName: user.lastName,
      });
      toast.success("Account settings saved");
    } catch (err) {
      toast.error(err.message || "Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  // Emails a reset link and one-time code (the same flow as "Forgot password").
  const handleSendPasswordCode = async () => {
    if (!user?.email) return;
    setSendingCode(true);
    try {
      const res = await apiFetch("/auth/forgot-password", { method: "POST", body: JSON.stringify({ email: user.email }) });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "Couldn't send the code");
      setCodeSent(true);
      toast.success(`We emailed a reset link to ${user.email}`);
    } catch (err) {
      toast.error(err.message || "Couldn't send the code");
    } finally {
      setSendingCode(false);
    }
  };

  // Set a password with the emailed code instead of the current password.
  const handlePasswordSaveWithCode = async () => {
    if (!emailCode.trim() || !passwords.newPass || !passwords.confirm) {
      toast.error("Enter the code from your email and your new password twice");
      return;
    }
    if (passwords.newPass !== passwords.confirm) {
      toast.error("New passwords do not match");
      return;
    }
    if (passwords.newPass.length < 8) {
      toast.error("Password must be at least 8 characters");
      return;
    }
    setSaving(true);
    try {
      const verify = await apiFetch("/auth/verify-otp", { method: "POST", body: JSON.stringify({ email: user.email, otp: emailCode.trim() }) });
      const verified = await verify.json().catch(() => ({}));
      if (!verify.ok || !verified.resetToken) throw new Error(verified.error || "That code is not right or has expired");
      const reset = await apiFetch("/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ resetToken: verified.resetToken, password: passwords.newPass, confirmPassword: passwords.confirm }),
      });
      if (!reset.ok) throw new Error((await reset.json().catch(() => ({}))).error || "Failed to set the password");
      toast.success("Password set. You can now sign in with it.");
      setPasswords({ current: "", newPass: "", confirm: "" });
      setEmailCode("");
      setCodeSent(false);
      setUseEmailCode(false);
    } catch (err) {
      toast.error(err.message || "Failed to set the password");
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordSave = async () => {
    if (useEmailCode) return handlePasswordSaveWithCode();
    if (!passwords.current || !passwords.newPass || !passwords.confirm) {
      toast.error("Please fill in all password fields");
      return;
    }
    if (passwords.newPass !== passwords.confirm) {
      toast.error("New passwords do not match");
      return;
    }
    if (passwords.newPass.length < 8) {
      toast.error("Password must be at least 8 characters");
      return;
    }
    setSaving(true);
    try {
      const res = await apiFetch("/settings/password", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword: passwords.current,
          newPassword: passwords.newPass,
        }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || "Failed to update password");
      }
      toast.success("Password updated successfully");
      setPasswords({ current: "", newPass: "", confirm: "" });
    } catch (err) {
      toast.error(err.message || "Failed to update password");
    } finally {
      setSaving(false);
    }
  };

  const handleExportData = async () => {
    setExportingData(true);
    try {
      const res = await apiFetch("/profile/export-data");
      if (!res.ok) throw new Error("Failed to export data");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "vencome-data-export.json";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success("Your data export has started downloading");
    } catch (err) {
      toast.error(err.message || "Failed to export data");
    } finally {
      setExportingData(false);
    }
  };

  const handleNotificationSave = async () => {
    setSaving(true);
    try {
      const res = await apiFetch("/settings/notifications", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notifications }),
      });
      if (!res.ok) throw new Error("Failed to save");
      toast.success("Notification preferences saved");
    } catch (err) {
      toast.error(err.message || "Failed to save preferences");
    } finally {
      setSaving(false);
    }
  };

  const isHost = !!user?.isHost;

  // Payout method and calendar sync are host-only; the guest payment
  // methods tab only applies to customers. Everything else is shared.
  const ALL_TABS = [
    { key: "account", label: "Account", icon: Shield },
    { key: "password", label: "Password", icon: Lock },
    { key: "notifications", label: "Notifications", icon: Bell },
    { key: "payments", label: "Payments", icon: CreditCard, hostOnly: false, customerOnly: true },
    { key: "payout", label: "Payouts", icon: Building2, hostOnly: true },
    { key: "calendar", label: "Calendar Sync", icon: CalendarDays, hostOnly: true },
    { key: "verification", label: "Verification", icon: BadgeCheck },
  ];
  const TABS = ALL_TABS.filter((tab) => {
    if (tab.hostOnly) return isHost;
    if (tab.customerOnly) return !isHost;
    return true;
  });

  const inputStyle = {
    width: "100%", padding: "12px 14px", borderRadius: "10px",
    border: "1.5px solid #E5E7EB", fontSize: "14px", color: "#111827",
    outline: "none", boxSizing: "border-box", fontFamily: "inherit",
  };

  const labelStyle = {
    fontSize: "13px", fontWeight: "700", color: "#0A1628",
    display: "block", marginBottom: "8px",
  };

  const sectionTitle = {
    fontSize: "18px", fontWeight: "700", color: "#0A1628",
    marginBottom: "20px",
  };

  const saveBtn = (onClick) => (
    <button
      type="button"
      onClick={onClick}
      disabled={saving}
      style={{
        padding: "12px 28px", borderRadius: "10px", border: "none",
        background: saving ? "#9CA3AF" : "#2E58EC",
        color: "#fff", fontSize: "14px", fontWeight: "600",
        cursor: saving ? "not-allowed" : "pointer",
        display: "inline-flex", alignItems: "center", gap: "8px",
        marginTop: "8px",
      }}
    >
      {saving && <Loader2 size={14} className="animate-spin" />}
      {saving ? "Saving..." : "Save Changes"}
    </button>
  );

  const Toggle = ({ value, onChange, ariaLabel }) => (
    <button
      type="button"
      aria-label={ariaLabel}
      onClick={() => onChange(!value)}
      style={{
        width: "48px", height: "26px", borderRadius: "9999px",
        background: value ? "#2E58EC" : "#E5E7EB",
        border: "none", cursor: "pointer", position: "relative",
        transition: "background 0.2s ease", flexShrink: 0,
      }}
    >
      <span style={{
        position: "absolute", top: "3px",
        left: value ? "25px" : "3px",
        width: "20px", height: "20px", borderRadius: "50%",
        background: "#fff", transition: "left 0.2s ease",
      }} />
    </button>
  );

  if (loading) return (
    <DashboardLayout title="Settings">
      <div style={{ display: "flex", justifyContent: "center", padding: "60px 0" }}>
        <Loader2 size={32} className="animate-spin" color="#2E58EC" />
      </div>
    </DashboardLayout>
  );

  return (
    <DashboardLayout title="Settings">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:gap-8">

        {/* Sidebar tabs */}
        {/* A scrolling tab row on phones, a side column from lg up */}
        <div
          className="flex w-full shrink-0 gap-1 overflow-x-auto lg:block lg:w-[200px]"
          style={{ background: "#fff", borderRadius: "14px", border: "1px solid #E5E7EB", padding: "8px" }}
        >
          {TABS.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveTab(key)}
              className="w-auto shrink-0 whitespace-nowrap lg:w-full"
              style={{
                display: "flex", alignItems: "center",
                gap: "10px", padding: "11px 14px", borderRadius: "10px",
                border: "none", cursor: "pointer", textAlign: "left",
                fontSize: "14px", fontWeight: activeTab === key ? "700" : "500",
                background: activeTab === key ? "rgba(46,88,236,0.08)" : "transparent",
                color: activeTab === key ? "#2E58EC" : "#374151",
                marginBottom: "2px",
              }}
            >
              <Icon size={16} />
              {label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="w-full min-w-0 p-4 sm:p-7 lg:flex-1" style={{ background: "#fff", borderRadius: "14px", border: "1px solid #E5E7EB" }}>

          {activeTab === "account" && (
            <div>
              <p style={sectionTitle}>Account Information</p>
              <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(200px, 100%), 1fr))", gap: "16px" }}>
                  <div>
                    <label style={labelStyle}>First Name</label>
                    <input style={inputStyle} value={user?.firstName || ""} onChange={e => setUser(p => ({ ...p, firstName: e.target.value }))} />
                  </div>
                  <div>
                    <label style={labelStyle}>Last Name</label>
                    <input style={inputStyle} value={user?.lastName || ""} onChange={e => setUser(p => ({ ...p, lastName: e.target.value }))} />
                  </div>
                </div>
                <EmailField
                  value={user?.email}
                  labelStyle={labelStyle}
                  inputStyle={inputStyle}
                  onChanged={(email) => {
                    setUser(p => ({ ...p, email }));
                    updateStoredUser({ email });
                  }}
                />
                <PhoneNumberField
                  value={user?.phoneNumber}
                  verified={user?.isPhoneVerified}
                  labelStyle={labelStyle}
                  inputStyle={inputStyle}
                  onVerified={(phoneNumber, isPhoneVerified) => {
                    setUser(p => ({ ...p, phoneNumber, isPhoneVerified }));
                    updateStoredUser({ phoneNumber });
                  }}
                />
                <div>
                  <label style={labelStyle}>Country</label>
                  <input style={inputStyle} value={user?.address?.country || ""} onChange={e => setUser(p => ({ ...p, address: { ...p.address, country: e.target.value } }))} placeholder="United Kingdom" />
                </div>
                <div>
                  <label style={labelStyle}>City</label>
                  <input style={inputStyle} value={user?.address?.city || ""} onChange={e => setUser(p => ({ ...p, address: { ...p.address, city: e.target.value } }))} placeholder="London" />
                </div>
                {saveBtn(handleAccountSave)}
              </div>

              <div style={{ marginTop: "32px", paddingTop: "24px", borderTop: "1px solid #E5E7EB" }}>
                <p style={sectionTitle}>Your Data</p>
                <p style={{ fontSize: "13px", color: "#6B7280", marginBottom: "12px" }}>
                  Download a copy of your profile, bookings, listings, and reviews.
                </p>
                <button
                  type="button"
                  onClick={handleExportData}
                  disabled={exportingData}
                  style={{
                    padding: "12px 28px", borderRadius: "10px",
                    border: "1.5px solid #E5E7EB", background: "#fff",
                    color: "#111827", fontSize: "14px", fontWeight: "600",
                    cursor: exportingData ? "not-allowed" : "pointer",
                    display: "inline-flex", alignItems: "center", gap: "8px",
                  }}
                >
                  {exportingData ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
                  {exportingData ? "Preparing export..." : "Download my data"}
                </button>
              </div>
            </div>
          )}

          {activeTab === "password" && (
            <div>
              <p style={sectionTitle}>{useEmailCode ? "Set a Password" : "Change Password"}</p>
              <div style={{ display: "flex", flexDirection: "column", gap: "18px", maxWidth: "440px" }}>
                {useEmailCode ? (
                  <div style={{ background: "#EFF6FF", border: "1px solid #BFDBFE", borderRadius: 10, padding: 14 }}>
                    <p style={{ margin: 0, fontSize: 13, color: "#1E3A8A" }}>
                      Signed in with an emailed code and never set a password? We'll email a reset link to <strong>{user?.email}</strong>. Open the link, or enter the code from that email below.
                    </p>
                    <button
                      type="button"
                      onClick={handleSendPasswordCode}
                      disabled={sendingCode}
                      style={{ marginTop: 10, background: "#0A1628", color: "#fff", border: "none", borderRadius: 8, padding: "9px 14px", fontSize: 13, fontWeight: 600, cursor: sendingCode ? "not-allowed" : "pointer", opacity: sendingCode ? 0.7 : 1 }}
                    >
                      {sendingCode ? "Sending..." : codeSent ? "Send it again" : "Email me a reset link"}
                    </button>
                  </div>
                ) : null}
                {useEmailCode ? (
                  <div>
                    <label style={labelStyle}>Code from your email</label>
                    <input type="text" inputMode="numeric" autoComplete="one-time-code" style={inputStyle} value={emailCode} onChange={e => setEmailCode(e.target.value)} placeholder="6-digit code" />
                  </div>
                ) : (
                  <div>
                    <label style={labelStyle}>Current Password</label>
                    <PasswordField inputStyle={inputStyle} autoComplete="current-password" value={passwords.current} onChange={e => setPasswords(p => ({ ...p, current: e.target.value }))} placeholder="Enter current password" />
                  </div>
                )}
                <div>
                  <label style={labelStyle}>New Password</label>
                  <PasswordField inputStyle={inputStyle} value={passwords.newPass} onChange={e => setPasswords(p => ({ ...p, newPass: e.target.value }))} placeholder="At least 8 characters" />
                </div>
                <div>
                  <label style={labelStyle}>Confirm New Password</label>
                  <PasswordField inputStyle={inputStyle} value={passwords.confirm} onChange={e => setPasswords(p => ({ ...p, confirm: e.target.value }))} placeholder="Repeat new password" />
                </div>
                <button
                  type="button"
                  onClick={() => { setUseEmailCode((current) => !current); setEmailCode(""); setCodeSent(false); }}
                  style={{ background: "none", border: "none", padding: 0, textAlign: "left", color: "#305CDE", fontSize: 13, fontWeight: 600, cursor: "pointer" }}
                >
                  {useEmailCode ? "I know my current password" : "Don't have your current password? Email me a reset link"}
                </button>
                {saveBtn(handlePasswordSave)}
              </div>
            </div>
          )}

          {activeTab === "notifications" && (
            <div>
              <p style={sectionTitle}>Notification Preferences</p>
              <div style={{ display: "flex", flexDirection: "column", gap: "0" }}>
                {[
                  { key: "emailBookings", label: "Booking confirmations", sub: "Get emailed when a booking is confirmed or cancelled" },
                  { key: "emailMessages", label: "New messages", sub: "Get emailed when you receive a new message" },
                  { key: "emailMarketing", label: "Tips and promotions", sub: "Receive occasional tips, deals, and platform updates" },
                  { key: "smsBookings", label: "SMS booking alerts", sub: "Receive SMS for booking confirmations" },
                  { key: "smsReminders", label: "SMS check-in reminders", sub: "Receive SMS reminders before your booking" },
                ].map(({ key, label, sub }) => (
                  <div key={key} style={{
                    display: "flex", alignItems: "center", justifyContent: "space-between",
                    padding: "16px 0", borderBottom: "1px solid #F3F4F6",
                  }}>
                    <div>
                      <p style={{ fontSize: "14px", fontWeight: "600", color: "#0A1628", margin: "0 0 2px" }}>{label}</p>
                      <p style={{ fontSize: "13px", color: "#6B7280", margin: 0 }}>{sub}</p>
                    </div>
                    <Toggle
                      value={notifications[key]}
                      onChange={(val) => setNotifications(p => ({ ...p, [key]: val }))}
                      ariaLabel={`Toggle ${label}`}
                    />
                  </div>
                ))}
              </div>
              <div style={{ marginTop: "20px" }}>
                {saveBtn(handleNotificationSave)}
              </div>
            </div>
          )}

          {activeTab === "payments" && (
            <div>
              <p style={sectionTitle}>Payment Methods</p>
              <div style={{
                padding: "40px 24px", textAlign: "center",
                border: "1.5px dashed #E5E7EB", borderRadius: "12px",
              }}>
                <CreditCard size={40} color="#D1D5DB" style={{ marginBottom: "12px" }} />
                <p style={{ fontSize: "15px", fontWeight: "600", color: "#0A1628", marginBottom: "6px" }}>
                  Payment methods
                </p>
                <p style={{ fontSize: "13px", color: "#6B7280", marginBottom: "20px" }}>
                  Your saved payment methods will appear here.
                </p>
              </div>
            </div>
          )}

          {activeTab === "payout" && (
            <div>
              <p style={sectionTitle}>Payout Settings</p>
              <p style={{ fontSize: "13px", color: "#6B7280", marginBottom: "20px" }}>
                Choose how you'd like to receive your payouts.
              </p>

              {payoutStatusLoading ? (
                <div style={{ display: "flex", justifyContent: "center", padding: "40px 0" }}>
                  <Loader2 size={24} className="animate-spin" color="#2E58EC" />
                </div>
              ) : (
                <>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(180px, 100%), 1fr))", gap: "14px", marginBottom: "24px" }}>
                    {/* Bank Account — the real, working option */}
                    <div style={{
                      border: payoutStatus === "connected" ? "1.5px solid rgba(22,163,74,0.4)" : "1.5px solid #2E58EC",
                      borderRadius: "14px", padding: "20px",
                      background: payoutStatus === "connected" ? "rgba(22,163,74,0.04)" : "rgba(46,88,236,0.04)",
                    }}>
                      <Building2 size={26} color={payoutStatus === "connected" ? "#16A34A" : "#2E58EC"} />
                      <p style={{ fontSize: "15px", fontWeight: "700", color: "#0A1628", margin: "12px 0 4px" }}>
                        Bank Account
                      </p>
                      <p style={{ fontSize: "12px", color: "#6B7280", marginBottom: "12px", lineHeight: "17px" }}>
                        Direct deposit via Stripe. You'll enter your account details directly with Stripe — VenCome never sees or stores them.
                      </p>
                      <span style={{
                        display: "inline-flex", alignItems: "center", gap: "5px",
                        padding: "4px 10px", borderRadius: "9999px", fontSize: "11px", fontWeight: "700",
                        background: payoutStatus === "connected" ? "rgba(22,163,74,0.12)" : payoutStatus === "pending" ? "rgba(217,119,6,0.12)" : "rgba(46,88,236,0.1)",
                        color: payoutStatus === "connected" ? "#16A34A" : payoutStatus === "pending" ? "#D97706" : "#2E58EC",
                      }}>
                        {payoutStatus === "connected" ? "Connected" : payoutStatus === "pending" ? "Verification pending" : "Not connected"}
                      </span>
                    </div>

                    {/* Debit Card — real, wired to Stripe */}
                    <div style={{
                      border: cardMethod ? "1.5px solid rgba(22,163,74,0.4)" : "1.5px solid #E5E7EB",
                      borderRadius: "14px", padding: "20px",
                      background: cardMethod ? "rgba(22,163,74,0.04)" : "#fff",
                    }}>
                      <CreditCard size={26} color={cardMethod ? "#16A34A" : "#6B7280"} />
                      <p style={{ fontSize: "15px", fontWeight: "700", color: "#0A1628", margin: "12px 0 4px" }}>
                        Debit Card
                      </p>
                      <p style={{ fontSize: "12px", color: "#6B7280", marginBottom: "12px", lineHeight: "17px" }}>
                        Instant payouts to a debit card via Stripe.
                      </p>
                      {cardMethod ? (
                        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                          <span style={{
                            display: "inline-flex", alignItems: "center", gap: "5px",
                            padding: "4px 10px", borderRadius: "9999px", fontSize: "11px", fontWeight: "700",
                            background: "rgba(22,163,74,0.12)", color: "#16A34A",
                          }}>
                            {cardMethod.brand ? `${cardMethod.brand} ****${cardMethod.last4}` : "Connected"}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveCard(cardMethod._id)}
                            disabled={removingCardId === cardMethod._id}
                            aria-label="Remove card"
                            style={{ background: "none", border: "none", cursor: "pointer", color: "#DC2626", padding: 0 }}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      ) : showAddCard ? null : (
                        <button
                          type="button"
                          onClick={() => setShowAddCard(true)}
                          style={{
                            display: "inline-block", padding: "4px 10px", borderRadius: "9999px",
                            background: "#F0F4FF", color: "#2E58EC", fontSize: "11px", fontWeight: "700",
                            border: "none", cursor: "pointer",
                          }}
                        >
                          + Add card
                        </button>
                      )}
                      {showAddCard && !cardMethod && (
                        <Elements stripe={stripePromise}>
                          <AddCardForm
                            onAdded={(methods) => {
                              setPayoutMethods(methods);
                              setShowAddCard(false);
                            }}
                            onCancel={() => setShowAddCard(false)}
                          />
                        </Elements>
                      )}
                    </div>

                    {/* PayPal — coming soon */}
                    <div style={{
                      border: "1.5px dashed #E5E7EB", borderRadius: "14px", padding: "20px", opacity: 0.65,
                    }}>
                      <Wallet size={26} color="#D1D5DB" />
                      <p style={{ fontSize: "15px", fontWeight: "700", color: "#0A1628", margin: "12px 0 4px" }}>
                        PayPal
                      </p>
                      <p style={{ fontSize: "12px", color: "#6B7280", marginBottom: "12px", lineHeight: "17px" }}>
                        Receive payouts directly to your PayPal account.
                      </p>
                      <span style={{
                        display: "inline-block", padding: "4px 10px", borderRadius: "9999px",
                        background: "#F3F4F6", color: "#6B7280", fontSize: "11px", fontWeight: "700",
                      }}>
                        Coming soon
                      </span>
                    </div>
                  </div>

                  <div style={{
                    padding: "20px 24px", textAlign: "center",
                    border: "1px solid #F3F4F6", borderRadius: "12px", background: "#FCFCFC",
                  }}>
                    <p style={{ fontSize: "13px", color: "#6B7280", marginBottom: "16px" }}>
                      {payoutStatus === "connected"
                        ? "Payouts reach your bank account automatically 24–72 hours after each booking's checkout."
                        : payoutStatus === "pending"
                        ? "You've started onboarding, but Stripe still needs a few more details before payouts can go out."
                        : "You'll need to connect a bank account before you can receive payouts."}
                    </p>

                    {payoutError && (
                      <p style={{ fontSize: "13px", color: "#DC2626", marginBottom: "14px" }}>{payoutError}</p>
                    )}

                    <button
                      type="button"
                      onClick={handleConnectPayout}
                      disabled={connectingPayout}
                      style={{
                        padding: "12px 28px", borderRadius: "10px", border: "none",
                        background: connectingPayout ? "#9CA3AF" : "#2E58EC",
                        color: "#fff", fontSize: "14px", fontWeight: "600",
                        cursor: connectingPayout ? "not-allowed" : "pointer",
                        display: "inline-flex", alignItems: "center", gap: "8px",
                      }}
                    >
                      {connectingPayout && <Loader2 size={14} className="animate-spin" />}
                      {connectingPayout
                        ? "Redirecting to Stripe..."
                        : payoutStatus === "connected"
                        ? "Manage bank account"
                        : payoutStatus === "pending"
                        ? "Continue setup"
                        : "Connect bank account"}
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {activeTab === "calendar" && (
            <div>
              <p style={sectionTitle}>Calendar Sync</p>
              <p style={{ fontSize: "13px", color: "#6B7280", marginBottom: "20px" }}>
                Connect an external calendar so bookings sync both ways — VenCome bookings show up there, and events there block VenCome availability.
              </p>

              {calendarLoading ? (
                <div style={{ display: "flex", justifyContent: "center", padding: "40px 0" }}>
                  <Loader2 size={24} className="animate-spin" color="#2E58EC" />
                </div>
              ) : (
                <>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(130px, 100%), 1fr))", gap: "14px", marginBottom: "24px" }}>
                    {/* Google Calendar — the real, working option */}
                    <div style={{
                      border: googleCalendar?.connected ? "1.5px solid rgba(22,163,74,0.4)" : "1.5px solid #2E58EC",
                      borderRadius: "14px", padding: "20px",
                      background: googleCalendar?.connected ? "rgba(22,163,74,0.04)" : "rgba(46,88,236,0.04)",
                    }}>
                      <CalendarDays size={26} color={googleCalendar?.connected ? "#16A34A" : "#2E58EC"} />
                      <p style={{ fontSize: "15px", fontWeight: "700", color: "#0A1628", margin: "12px 0 4px" }}>
                        Google Calendar
                      </p>
                      <p style={{ fontSize: "12px", color: "#6B7280", marginBottom: "12px", lineHeight: "17px" }}>
                        {googleCalendar?.connected
                          ? `Connected as ${googleCalendar.email}`
                          : "Two-way sync with your Google Calendar."}
                      </p>
                      <span style={{
                        display: "inline-flex", alignItems: "center", gap: "5px",
                        padding: "4px 10px", borderRadius: "9999px", fontSize: "11px", fontWeight: "700",
                        background: googleCalendar?.connected ? "rgba(22,163,74,0.12)" : "rgba(46,88,236,0.1)",
                        color: googleCalendar?.connected ? "#16A34A" : "#2E58EC",
                      }}>
                        {googleCalendar?.connected ? "Connected" : "Not connected"}
                      </span>
                    </div>

                    {/* Outlook — same live pattern as Google Calendar */}
                    <div style={{
                      border: outlookCalendar?.connected ? "1.5px solid rgba(22,163,74,0.4)" : "1.5px solid #2E58EC",
                      borderRadius: "14px", padding: "20px",
                      background: outlookCalendar?.connected ? "rgba(22,163,74,0.04)" : "rgba(46,88,236,0.04)",
                    }}>
                      <CalendarDays size={26} color={outlookCalendar?.connected ? "#16A34A" : "#2E58EC"} />
                      <p style={{ fontSize: "15px", fontWeight: "700", color: "#0A1628", margin: "12px 0 4px" }}>
                        Outlook
                      </p>
                      <p style={{ fontSize: "12px", color: "#6B7280", marginBottom: "12px", lineHeight: "17px" }}>
                        {outlookCalendar?.connected
                          ? `Connected as ${outlookCalendar.email}`
                          : "Two-way sync with Outlook / Microsoft 365."}
                      </p>
                      <span style={{
                        display: "inline-flex", alignItems: "center", gap: "5px",
                        padding: "4px 10px", borderRadius: "9999px", fontSize: "11px", fontWeight: "700",
                        background: outlookCalendar?.connected ? "rgba(22,163,74,0.12)" : "rgba(46,88,236,0.1)",
                        color: outlookCalendar?.connected ? "#16A34A" : "#2E58EC",
                      }}>
                        {outlookCalendar?.connected ? "Connected" : "Not connected"}
                      </span>
                    </div>

                    {/* Cal.com — pull-only (no arbitrary "create event" API),
                        connects via a pasted personal API key instead of OAuth. */}
                    <div style={{
                      border: calcomStatus?.connected ? "1.5px solid rgba(22,163,74,0.4)" : "1.5px solid #2E58EC",
                      borderRadius: "14px", padding: "20px",
                      background: calcomStatus?.connected ? "rgba(22,163,74,0.04)" : "rgba(46,88,236,0.04)",
                    }}>
                      <CalendarDays size={26} color={calcomStatus?.connected ? "#16A34A" : "#2E58EC"} />
                      <p style={{ fontSize: "15px", fontWeight: "700", color: "#0A1628", margin: "12px 0 4px" }}>
                        Cal.com
                      </p>
                      <p style={{ fontSize: "12px", color: "#6B7280", marginBottom: "12px", lineHeight: "17px" }}>
                        {calcomStatus?.connected
                          ? `Connected as ${calcomStatus.username || "your account"}`
                          : "Blocks VenCome dates from your existing Cal.com bookings."}
                      </p>
                      <span style={{
                        display: "inline-flex", alignItems: "center", gap: "5px",
                        padding: "4px 10px", borderRadius: "9999px", fontSize: "11px", fontWeight: "700",
                        background: calcomStatus?.connected ? "rgba(22,163,74,0.12)" : "rgba(46,88,236,0.1)",
                        color: calcomStatus?.connected ? "#16A34A" : "#2E58EC",
                      }}>
                        {calcomStatus?.connected ? "Connected" : "Not connected"}
                      </span>
                    </div>

                    {/* Calendly — real OAuth, same live pattern as Google/Outlook */}
                    <div style={{
                      border: calendlyStatus?.connected ? "1.5px solid rgba(22,163,74,0.4)" : "1.5px solid #2E58EC",
                      borderRadius: "14px", padding: "20px",
                      background: calendlyStatus?.connected ? "rgba(22,163,74,0.04)" : "rgba(46,88,236,0.04)",
                    }}>
                      <CalendarDays size={26} color={calendlyStatus?.connected ? "#16A34A" : "#2E58EC"} />
                      <p style={{ fontSize: "15px", fontWeight: "700", color: "#0A1628", margin: "12px 0 4px" }}>
                        Calendly
                      </p>
                      <p style={{ fontSize: "12px", color: "#6B7280", marginBottom: "12px", lineHeight: "17px" }}>
                        {calendlyStatus?.connected
                          ? `Connected as ${calendlyStatus.email || "your account"}`
                          : "Blocks VenCome dates from your existing Calendly bookings."}
                      </p>
                      <span style={{
                        display: "inline-flex", alignItems: "center", gap: "5px",
                        padding: "4px 10px", borderRadius: "9999px", fontSize: "11px", fontWeight: "700",
                        background: calendlyStatus?.connected ? "rgba(22,163,74,0.12)" : "rgba(46,88,236,0.1)",
                        color: calendlyStatus?.connected ? "#16A34A" : "#2E58EC",
                      }}>
                        {calendlyStatus?.connected ? "Connected" : "Not connected"}
                      </span>
                    </div>

                    {/* Apple Calendar — CalDAV via Apple ID + app-specific password */}
                    <div style={{
                      border: appleStatus?.connected ? "1.5px solid rgba(22,163,74,0.4)" : "1.5px solid #2E58EC",
                      borderRadius: "14px", padding: "20px",
                      background: appleStatus?.connected ? "rgba(22,163,74,0.04)" : "rgba(46,88,236,0.04)",
                    }}>
                      <CalendarDays size={26} color={appleStatus?.connected ? "#16A34A" : "#2E58EC"} />
                      <p style={{ fontSize: "15px", fontWeight: "700", color: "#0A1628", margin: "12px 0 4px" }}>
                        Apple Calendar
                      </p>
                      <p style={{ fontSize: "12px", color: "#6B7280", marginBottom: "12px", lineHeight: "17px" }}>
                        {appleStatus?.connected
                          ? `Connected as ${appleStatus.username || "your account"}`
                          : "Blocks VenCome dates from your iCloud calendar."}
                      </p>
                      <span style={{
                        display: "inline-flex", alignItems: "center", gap: "5px",
                        padding: "4px 10px", borderRadius: "9999px", fontSize: "11px", fontWeight: "700",
                        background: appleStatus?.connected ? "rgba(22,163,74,0.12)" : "rgba(46,88,236,0.1)",
                        color: appleStatus?.connected ? "#16A34A" : "#2E58EC",
                      }}>
                        {appleStatus?.connected ? "Connected" : "Not connected"}
                      </span>
                    </div>
                  </div>

                  <div style={{
                    display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(180px, 100%), 1fr))", gap: "14px",
                  }}>
                    <div style={{
                      padding: "20px 24px", textAlign: "center",
                      border: "1px solid #F3F4F6", borderRadius: "12px", background: "#FCFCFC",
                    }}>
                      <p style={{ fontSize: "13px", color: "#6B7280", marginBottom: "16px" }}>
                        {googleCalendar?.connected
                          ? googleCalendar.lastSyncedAt
                            ? `Last synced ${new Date(googleCalendar.lastSyncedAt).toLocaleString("en-GB")}`
                            : "Connected — first sync runs within 30 minutes."
                          : "Connect Google Calendar to enable two-way sync across all your listings."}
                      </p>

                      <button
                        type="button"
                        onClick={googleCalendar?.connected ? handleDisconnectCalendar : handleConnectCalendar}
                        disabled={connectingCalendar}
                        style={{
                          padding: "12px 28px", borderRadius: "10px",
                          border: googleCalendar?.connected ? "1.5px solid #DC2626" : "none",
                          background: connectingCalendar ? "#9CA3AF" : googleCalendar?.connected ? "#fff" : "#2E58EC",
                          color: connectingCalendar ? "#fff" : googleCalendar?.connected ? "#DC2626" : "#fff",
                          fontSize: "14px", fontWeight: "600",
                          cursor: connectingCalendar ? "not-allowed" : "pointer",
                          display: "inline-flex", alignItems: "center", gap: "8px",
                        }}
                      >
                        {connectingCalendar && <Loader2 size={14} className="animate-spin" />}
                        {connectingCalendar
                          ? "Redirecting..."
                          : googleCalendar?.connected
                          ? "Disconnect Google"
                          : "Connect Google Calendar"}
                      </button>
                    </div>

                    <div style={{
                      padding: "20px 24px", textAlign: "center",
                      border: "1px solid #F3F4F6", borderRadius: "12px", background: "#FCFCFC",
                    }}>
                      <p style={{ fontSize: "13px", color: "#6B7280", marginBottom: "16px" }}>
                        {outlookCalendar?.connected
                          ? outlookCalendar.lastSyncedAt
                            ? `Last synced ${new Date(outlookCalendar.lastSyncedAt).toLocaleString("en-GB")}`
                            : "Connected — first sync runs within 30 minutes."
                          : "Connect Outlook to enable two-way sync across all your listings."}
                      </p>

                      <button
                        type="button"
                        onClick={outlookCalendar?.connected ? handleDisconnectOutlook : handleConnectOutlook}
                        disabled={connectingOutlook}
                        style={{
                          padding: "12px 28px", borderRadius: "10px",
                          border: outlookCalendar?.connected ? "1.5px solid #DC2626" : "none",
                          background: connectingOutlook ? "#9CA3AF" : outlookCalendar?.connected ? "#fff" : "#2E58EC",
                          color: connectingOutlook ? "#fff" : outlookCalendar?.connected ? "#DC2626" : "#fff",
                          fontSize: "14px", fontWeight: "600",
                          cursor: connectingOutlook ? "not-allowed" : "pointer",
                          display: "inline-flex", alignItems: "center", gap: "8px",
                        }}
                      >
                        {connectingOutlook && <Loader2 size={14} className="animate-spin" />}
                        {connectingOutlook
                          ? "Redirecting..."
                          : outlookCalendar?.connected
                          ? "Disconnect Outlook"
                          : "Connect Outlook"}
                      </button>
                    </div>

                    <div style={{
                      padding: "20px 24px", textAlign: "center",
                      border: "1px solid #F3F4F6", borderRadius: "12px", background: "#FCFCFC",
                    }}>
                      <p style={{ fontSize: "13px", color: "#6B7280", marginBottom: "16px" }}>
                        {calendlyStatus?.connected
                          ? calendlyStatus.lastSyncedAt
                            ? `Last synced ${new Date(calendlyStatus.lastSyncedAt).toLocaleString("en-GB")}`
                            : "Connected — first sync runs within 30 minutes."
                          : "Connect Calendly to block VenCome dates from your existing bookings."}
                      </p>

                      <button
                        type="button"
                        onClick={calendlyStatus?.connected ? handleDisconnectCalendly : handleConnectCalendly}
                        disabled={connectingCalendly}
                        style={{
                          padding: "12px 28px", borderRadius: "10px",
                          border: calendlyStatus?.connected ? "1.5px solid #DC2626" : "none",
                          background: connectingCalendly ? "#9CA3AF" : calendlyStatus?.connected ? "#fff" : "#2E58EC",
                          color: connectingCalendly ? "#fff" : calendlyStatus?.connected ? "#DC2626" : "#fff",
                          fontSize: "14px", fontWeight: "600",
                          cursor: connectingCalendly ? "not-allowed" : "pointer",
                          display: "inline-flex", alignItems: "center", gap: "8px",
                        }}
                      >
                        {connectingCalendly && <Loader2 size={14} className="animate-spin" />}
                        {connectingCalendly
                          ? "Redirecting..."
                          : calendlyStatus?.connected
                          ? "Disconnect Calendly"
                          : "Connect Calendly"}
                      </button>
                    </div>
                  </div>

                  <div style={{
                    marginTop: "14px", padding: "20px 24px",
                    border: "1px solid #F3F4F6", borderRadius: "12px", background: "#FCFCFC",
                  }}>
                    {calcomStatus?.connected ? (
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "16px", flexWrap: "wrap" }}>
                        <p style={{ fontSize: "13px", color: "#6B7280" }}>
                          {calcomStatus.lastSyncedAt
                            ? `Cal.com last synced ${new Date(calcomStatus.lastSyncedAt).toLocaleString("en-GB")}`
                            : "Cal.com connected — first sync runs within 30 minutes."}
                        </p>
                        <button
                          type="button"
                          onClick={handleDisconnectCalcom}
                          disabled={connectingCalcom}
                          style={{
                            padding: "10px 20px", borderRadius: "10px",
                            border: "1.5px solid #DC2626", background: "#fff", color: "#DC2626",
                            fontSize: "13px", fontWeight: "600",
                            cursor: connectingCalcom ? "not-allowed" : "pointer",
                          }}
                        >
                          Disconnect Cal.com
                        </button>
                      </div>
                    ) : (
                      <div>
                        <p style={{ fontSize: "13px", color: "#6B7280", marginBottom: "12px" }}>
                          Paste your Cal.com API key (Cal.com dashboard → Settings → Developer → API Keys) to block VenCome dates from your existing bookings.
                        </p>
                        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                          <input
                            type="text"
                            value={calcomApiKeyInput}
                            onChange={(e) => setCalcomApiKeyInput(e.target.value)}
                            placeholder="cal_live_..."
                            style={{
                              flex: "1 1 240px", padding: "12px 14px", borderRadius: "10px",
                              border: "1.5px solid #E5E7EB", fontSize: "14px", outline: "none",
                            }}
                          />
                          <button
                            type="button"
                            onClick={handleConnectCalcom}
                            disabled={connectingCalcom}
                            style={{
                              padding: "12px 24px", borderRadius: "10px", border: "none",
                              background: connectingCalcom ? "#9CA3AF" : "#2E58EC", color: "#fff",
                              fontSize: "14px", fontWeight: "600",
                              cursor: connectingCalcom ? "not-allowed" : "pointer",
                              display: "inline-flex", alignItems: "center", gap: "8px",
                            }}
                          >
                            {connectingCalcom && <Loader2 size={14} className="animate-spin" />}
                            {connectingCalcom ? "Verifying..." : "Connect Cal.com"}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  <div style={{
                    marginTop: "14px", padding: "20px 24px",
                    border: "1px solid #F3F4F6", borderRadius: "12px", background: "#FCFCFC",
                  }}>
                    {appleStatus?.connected ? (
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "16px", flexWrap: "wrap" }}>
                        <p style={{ fontSize: "13px", color: "#6B7280" }}>
                          {appleStatus.lastSyncedAt
                            ? `Apple Calendar last synced ${new Date(appleStatus.lastSyncedAt).toLocaleString("en-GB")}`
                            : "Apple Calendar connected — first sync runs within 30 minutes."}
                        </p>
                        <button
                          type="button"
                          onClick={handleDisconnectApple}
                          disabled={connectingApple}
                          style={{
                            padding: "10px 20px", borderRadius: "10px",
                            border: "1.5px solid #DC2626", background: "#fff", color: "#DC2626",
                            fontSize: "13px", fontWeight: "600",
                            cursor: connectingApple ? "not-allowed" : "pointer",
                          }}
                        >
                          Disconnect Apple Calendar
                        </button>
                      </div>
                    ) : (
                      <div>
                        <p style={{ fontSize: "13px", color: "#6B7280", marginBottom: "12px" }}>
                          Enter your Apple ID and an app-specific password (generate one at appleid.apple.com → Sign-In and Security → App-Specific Passwords) to block VenCome dates from your iCloud calendar.
                        </p>
                        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                          <input
                            type="text"
                            value={appleUsernameInput}
                            onChange={(e) => setAppleUsernameInput(e.target.value)}
                            placeholder="Apple ID email"
                            style={{
                              flex: "1 1 200px", padding: "12px 14px", borderRadius: "10px",
                              border: "1.5px solid #E5E7EB", fontSize: "14px", outline: "none",
                            }}
                          />
                          <input
                            type="password"
                            value={applePasswordInput}
                            onChange={(e) => setApplePasswordInput(e.target.value)}
                            placeholder="App-specific password"
                            style={{
                              flex: "1 1 200px", padding: "12px 14px", borderRadius: "10px",
                              border: "1.5px solid #E5E7EB", fontSize: "14px", outline: "none",
                            }}
                          />
                          <button
                            type="button"
                            onClick={handleConnectApple}
                            disabled={connectingApple}
                            style={{
                              padding: "12px 24px", borderRadius: "10px", border: "none",
                              background: connectingApple ? "#9CA3AF" : "#2E58EC", color: "#fff",
                              fontSize: "14px", fontWeight: "600",
                              cursor: connectingApple ? "not-allowed" : "pointer",
                              display: "inline-flex", alignItems: "center", gap: "8px",
                            }}
                          >
                            {connectingApple && <Loader2 size={14} className="animate-spin" />}
                            {connectingApple ? "Verifying..." : "Connect Apple Calendar"}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          )}

          {activeTab === "verification" && (
            <div>
              <p style={sectionTitle}>Verification</p>
              <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
                <IdentityVerification user={user || {}} />
                <BusinessVerification />
              </div>
            </div>
          )}

        </div>
      </div>
    </DashboardLayout>
  );
}
