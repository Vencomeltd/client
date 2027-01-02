import { includedItems } from "../utils/includedItems";
import { downloadPrivateFile, leaseFileName } from "../utils/privateFile";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import Modal from "../components/Modal";
import SiteContentSection from "../components/admin/SiteContentSection";
import DocumentsSection from "../components/admin/DocumentsSection";
import ChooseFromUploads, { UploadPickerModal } from "../components/admin/UploadPicker";
import BuildingRooms from "../components/admin/BuildingRooms";
import DataBackupsSection from "../components/admin/DataBackupsSection";
import MessagesSection from "../components/admin/MessagesSection";
import { initSocket } from "../utils/socket";
import {
  AlertTriangle,
  ArrowRight,
  BarChart2,
  Bell,
  Building2,
  CalendarDays,
  CheckCircle,
  ChevronDown,
  Clock,
  CreditCard,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Flag,
  Globe,
  GripVertical,
  Key,
  LayoutDashboard,
  LayoutGrid,
  LifeBuoy,
  LogIn,
  LogOut,
  Mail,
  MapPin,
  Megaphone,
  MessageSquare,
  MoreHorizontal,
  Paperclip,
  Pencil,
  Plus,
  PoundSterling,
  RefreshCw,
  Search,
  Settings,
  Shield,
  ShieldOff,
  ShieldQuestion,
  CalendarClock,
  Repeat,
  Tag,
  Trash2,
  TrendingUp,
  User,
  UserCheck,
  UserPlus,
  Users,
  X,
  Menu,
} from "lucide-react";
import { hostPublicName } from "../utils/hostName";
import { downloadCsv } from "../utils/csv";
import { amountText } from "../utils/money";
import { clearAdminSession, getAdminToken, renewAdminSession } from "../utils/adminSession";

const PAYMENTS_RANGE_DAYS = {
  "Last 7 days": 7,
  "Last 30 days": 30,
  "Last 3 months": 90,
  "All time": 3650,
};

const NAV_ITEMS = [
  {
    label: "Overview",
    section: "overview",
    group: "DASHBOARD",
    icon: LayoutDashboard,
  },
  {
    label: "Users",
    section: "users",
    group: "MANAGEMENT",
    icon: Users,
  },
  {
    label: "Listings",
    section: "listings",
    group: "MANAGEMENT",
    icon: Building2,
  },
  {
    label: "Bookings",
    section: "bookings",
    group: "MANAGEMENT",
    icon: CalendarDays,
  },
  {
    label: "Payments",
    section: "payments",
    group: "MANAGEMENT",
    icon: CreditCard,
  },
  {
    label: "Disputes",
    section: "disputes",
    group: "MANAGEMENT",
    icon: AlertTriangle,
  },
  {
    label: "Support",
    section: "support",
    group: "MANAGEMENT",
    icon: LifeBuoy,
  },
  {
    label: "Messages",
    section: "messages",
    group: "MANAGEMENT",
    icon: Mail,
  },
  {
    label: "Claims",
    section: "claims",
    group: "MANAGEMENT",
    icon: ShieldQuestion,
  },
  {
    label: "Leases",
    section: "leases",
    group: "MANAGEMENT",
    icon: CalendarClock,
  },
  {
    label: "Memberships",
    section: "memberships",
    group: "MANAGEMENT",
    icon: Repeat,
  },
  {
    label: "Communications",
    section: "communications",
    group: "MANAGEMENT",
    icon: Mail,
  },
  {
    label: "Invoices",
    section: "invoices",
    group: "MANAGEMENT",
    icon: FileText,
  },
  {
    label: "Analytics",
    section: "analytics",
    group: "PLATFORM",
    icon: BarChart2,
  },
  {
    label: "Commission",
    section: "commission",
    group: "PLATFORM",
    icon: Tag,
  },
  {
    label: "Markets",
    section: "markets",
    group: "PLATFORM",
    icon: Globe,
  },
  {
    label: "Categories",
    section: "categories",
    group: "PLATFORM",
    icon: LayoutGrid,
  },
  {
    label: "Broadcast",
    section: "broadcast",
    group: "PLATFORM",
    icon: Megaphone,
  },
  {
    label: "Content & Blog",
    section: "content",
    group: "PLATFORM",
    icon: MessageSquare,
  },
  {
    label: "SEO Pages",
    section: "seo-pages",
    group: "PLATFORM",
    icon: MapPin,
  },
  {
    label: "Site content",
    section: "site-content",
    group: "PLATFORM",
    icon: FileText,
  },
  {
    label: "Documents",
    section: "documents",
    group: "PLATFORM",
    icon: Paperclip,
  },
  {
    label: "Data & backups",
    section: "data-backups",
    group: "PLATFORM",
    icon: Download,
  },
  {
    label: "Team",
    section: "team",
    group: "PLATFORM",
    icon: Shield,
  },
  {
    label: "Settings",
    section: "settings",
    group: "PLATFORM",
    icon: Settings,
  },
];

const ADMIN_ROLE_LABELS = {
  full_admin: "Full Admin",
  finance: "Finance",
  support: "Support",
  content: "Content",
};

const ADMIN_ROLES = [
  { value: "full_admin", label: "Full Admin — everything" },
  { value: "finance", label: "Finance — Payments, Invoices, Commission" },
  { value: "support", label: "Support — Users, Listings, Bookings, Disputes" },
  { value: "content", label: "Content — Markets, Categories, Broadcast, Blog" },
];

// Sections each non-full_admin tier can see — mirrors the server-side
// requireAdminRole gates in vencome-server/routes/admin.js. full_admin (or an
// unknown/loading role) sees everything; team + settings stay full_admin-only.
const ROLE_SECTIONS = {
  finance: ["overview", "analytics", "payments", "invoices", "commission"],
  support: ["overview", "analytics", "users", "listings", "bookings", "disputes", "support", "messages", "claims", "leases", "memberships", "communications"],
  content: ["overview", "analytics", "markets", "categories", "broadcast", "content", "seo-pages", "site-content"],
};

function canAccessSection(adminRole, section) {
  if (!adminRole || adminRole === "full_admin") return true;
  return (ROLE_SECTIONS[adminRole] || []).includes(section);
}

const SECTION_TITLES = {
  overview: "Overview",
  users: "Users",
  listings: "Listings",
  bookings: "Bookings",
  payments: "Payments",
  disputes: "Disputes",
  support: "Support",
  messages: "Messages",
  claims: "Claims",
  communications: "Communications",
  invoices: "Invoices",
  analytics: "Analytics",
  commission: "Commission",
  markets: "Markets",
  categories: "Categories",
  broadcast: "Broadcast",
  content: "Content & Blog",
  team: "Team",
  settings: "Settings",
};

const MOBILE_ADMIN_NAV = ["overview", "users", "listings", "payments", "disputes"];

const FEATURE_FLAGS = [
  {
    key: "instantBook",
    name: "Instant Book",
    description: "Allow hosts to enable instant booking",
    enabled: true,
  },
  {
    key: "aiChat",
    name: "AI Chat Assistant",
    description: "Phase 2 — conversational space finder",
    enabled: false,
  },
  {
    key: "dynamicPricing",
    name: "Dynamic Pricing AI",
    description: "Phase 2 — AI pricing suggestions for hosts",
    enabled: false,
  },
  {
    key: "calendarSync",
    name: "Calendar Sync",
    description: "Allow hosts to connect external calendars",
    enabled: true,
  },
  {
    key: "kyc",
    name: "KYC Verification",
    description: "Require identity verification for large bookings",
    enabled: true,
  },
  {
    key: "referrals",
    name: "Referral Programme",
    description: "Enable host and customer referral tracking",
    enabled: false,
  },
  {
    key: "hostSubscriptions",
    name: "Host Subscriptions",
    description: "Enable Professional and Enterprise host tiers",
    enabled: false,
  },
  {
    key: "multiCurrency",
    name: "Multi-currency",
    description: "Show prices in user's local currency",
    enabled: true,
  },
];

const DEFAULT_AVATAR = "https://www.gravatar.com/avatar/00000000000000000000000000000000?d=mp&f=y&s=200";

function formatCurrency(value) {
  return `£${amountText(value)}`;
}

function formatNumber(value) {
  return new Intl.NumberFormat("en-GB").format(value);
}

function formatDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function getUserDisplayName(user = {}) {
  return user.displayName || [user.firstName, user.lastName].filter(Boolean).join(" ") || user.email || "User";
}

function getUserRole(user = {}) {
  return user.isAdmin ? "admin" : user.isHost ? "host" : "customer";
}

function getUserStatus(user = {}) {
  if (user.isBanned) return "suspended";
  // Two genuinely different things were both being called "pending" here:
  // not having finished signup OTP verification, vs (for hosts) having
  // submitted business verification and still awaiting an admin decision.
  // GET /admin/stats already computes pendingVerifications as only the
  // second one -- this made "Pending" here mean something else, and gave
  // admins no actual way to see who's awaiting a business-verification
  // decision, which is the real, actionable queue.
  if (!user.isVerified) return "unverified";
  if (user.isHost && user.businessVerification?.status === "under_review") return "pending verification";
  return "active";
}

function getListingStatus(listing = {}) {
  if (listing.isDraft) return "draft";
  return listing.isActive ? "active" : "inactive";
}

function getListingPriceLabel(listing = {}) {
  // A saved draft's prices aren't loaded in the list: open it to see them.
  if (listing.isDraft) return "—";
  // A building has no price of its own: its rooms do.
  if (listing.listingType === "building") {
    return listing.fromPricePence > 0 ? `From ${formatCurrency(listing.fromPricePence / 100)} / month` : "See rooms";
  }
  if (listing.pricing?.hourly) return `${formatCurrency(listing.pricing.hourly)} / hr`;
  if (listing.pricing?.daily) return `${formatCurrency(listing.pricing.daily)} / day`;
  if (listing.pricing?.weekly) return `${formatCurrency(listing.pricing.weekly)} / week`;
  if (listing.pricing?.monthly) return `${formatCurrency(listing.pricing.monthly)} / month`;
  return "POA";
}

function getListingHostName(listing = {}) {
  // Signup only ever collects an email (see LoginPage.jsx) -- name fields
  // stay empty until a host separately fills in their profile, so a real,
  // legitimate host with real listings showed as "Unknown host" here just
  // for not having done that yet. Fall back to their email (always
  // present for any genuinely linked host) before giving up entirely --
  // this is also literally what Adriana asked for in chat ("where can I
  // find the host of a listing? Their email?").
  return (
    listing.host?.displayName ||
    [listing.host?.firstName, listing.host?.lastName].filter(Boolean).join(" ") ||
    listing.host?.email ||
    "Unknown host"
  );
}

function getBookingStatusLabel(status = "") {
  const normalized = String(status).toLowerCase();
  if (normalized === "confirmed") return "Confirmed";
  if (normalized === "cancelled") return "Cancelled";
  if (normalized === "completed") return "Completed";
  return "Pending";
}

function useCountUp(target, duration = 1500) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    let start = 0;
    const numericTarget = Number(target) || 0;
    const step = numericTarget / (duration / 16);
    const timer = window.setInterval(() => {
      start += step;
      if (start >= numericTarget) {
        setCount(numericTarget);
        window.clearInterval(timer);
      } else {
        setCount(Math.floor(start));
      }
    }, 16);
    return () => window.clearInterval(timer);
  }, [duration, target]);

  return count;
}

function ToggleSwitch({ enabled, onChange, size = "md" }) {
  const width = size === "sm" ? 36 : 44;
  const height = size === "sm" ? 20 : 24;
  const circleSize = size === "sm" ? 16 : 20;
  const translateX = size === "sm" ? 16 : 20;

  return (
    <motion.button
      type="button"
      onClick={() => onChange(!enabled)}
      className="relative shrink-0 rounded-full p-[2px]"
      style={{
        width,
        height,
        background: enabled ? "#0A1628" : "#E5E7EB",
      }}
      animate={{ backgroundColor: enabled ? "#0A1628" : "#E5E7EB" }}
      transition={{ duration: 0.2 }}
    >
      <motion.span
        className="block rounded-full bg-white shadow-[0_1px_4px_rgba(0,0,0,0.2)]"
        style={{ width: circleSize, height: circleSize }}
        animate={{ x: enabled ? translateX : 0 }}
        transition={{ type: "spring", stiffness: 500, damping: 30 }}
      />
    </motion.button>
  );
}

function Toast({ message }) {
  return (
    <AnimatePresence>
      {message ? (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 20 }}
          className="fixed bottom-6 left-1/2 z-[1000] flex -translate-x-1/2 items-center gap-2 rounded-[10px] bg-[#0A1628] px-5 py-3 text-[14px] font-medium text-white shadow-[0_8px_24px_rgba(0,0,0,0.2)]"
        >
          <CheckCircle size={16} color="#16A34A" />
          <span>{message}</span>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

// Reusable in-app replacement for window.confirm(). Each component that
// needs a confirm dialog calls useConfirm() locally (state can't be shared
// across the many independent section components in this file) and renders
// the returned ConfirmDialog element anywhere in its JSX tree.
function ConfirmModal({ isOpen, title, message, confirmLabel, danger, onConfirm, onCancel }) {
  return (
    <Modal isOpen={isOpen} onClose={onCancel}>
      <h3 style={{ fontSize: 18, fontWeight: 700, color: "#0A1628", marginBottom: 12 }}>{title}</h3>
      <p style={{ fontSize: 14, color: "#6B7280", marginBottom: 24, lineHeight: 1.5 }}>{message}</p>
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
        <button
          type="button"
          onClick={onCancel}
          style={{
            padding: "10px 18px",
            borderRadius: 10,
            border: "1px solid #E5E7EB",
            background: "white",
            color: "#374151",
            fontSize: 14,
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={onConfirm}
          style={{
            padding: "10px 18px",
            borderRadius: 10,
            border: "none",
            background: danger ? "#DC2626" : "#2E58EC",
            color: "white",
            fontSize: 14,
            fontWeight: 700,
            cursor: "pointer",
          }}
        >
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

function useConfirm() {
  const [state, setState] = useState(null);

  const confirm = useCallback((message, options = {}) => {
    return new Promise((resolve) => {
      setState({ message, resolve, ...options });
    });
  }, []);

  const resolveWith = (result) => {
    state?.resolve(result);
    setState(null);
  };

  const ConfirmDialog = (
    <ConfirmModal
      isOpen={!!state}
      title={state?.title || "Are you sure?"}
      message={state?.message || ""}
      confirmLabel={state?.confirmLabel || "Confirm"}
      danger={state?.danger !== false}
      onConfirm={() => resolveWith(true)}
      onCancel={() => resolveWith(false)}
    />
  );

  return { confirm, ConfirmDialog };
}

function StatusPill({ status, type = "generic" }) {
  if (type === "listing") {
    const classes =
      status === "active" || status === "live"
        ? "border-[rgba(22,163,74,0.2)] bg-[rgba(22,163,74,0.1)] text-[#16A34A]"
        : status === "paused" || status === "draft"
        ? "border-[rgba(217,119,6,0.2)] bg-[rgba(217,119,6,0.1)] text-[#D97706]"
        : "border-[rgba(107,114,128,0.2)] bg-[rgba(107,114,128,0.1)] text-[#6B7280]";
    const label =
      status === "active" || status === "live"
        ? "Active"
        : status === "draft"
        ? "Draft"
        : status === "inactive"
        ? "Inactive"
        : status;

    return (
      <span className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${classes}`}>
        {label}
      </span>
    );
  }

  if (type === "userStatus") {
    const classes =
      status === "active"
        ? "bg-[rgba(22,163,74,0.1)] text-[#16A34A]"
        : status === "suspended"
        ? "bg-[rgba(220,38,38,0.08)] text-[#DC2626]"
        : "bg-[rgba(217,119,6,0.1)] text-[#D97706]";
    return <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${classes}`}>{status}</span>;
  }

  if (type === "dispute") {
    const classes =
      status === "resolved"
        ? "border-[rgba(22,163,74,0.2)] bg-[rgba(22,163,74,0.1)] text-[#16A34A]"
        : status === "under_review"
        ? "border-[rgba(217,119,6,0.2)] bg-[rgba(217,119,6,0.1)] text-[#D97706]"
        : "border-[rgba(220,38,38,0.15)] bg-[rgba(220,38,38,0.08)] text-[#DC2626]";
    return (
      <span className={`rounded-full border px-3 py-1 text-[12px] font-semibold ${classes}`}>
        {status === "under_review" ? "Under Review" : status.charAt(0).toUpperCase() + status.slice(1)}
      </span>
    );
  }

  if (type === "payment") {
    const classes =
      status === "completed"
        ? "border-[rgba(22,163,74,0.2)] bg-[rgba(22,163,74,0.1)] text-[#16A34A]"
        : status === "escrow_held"
        ? "border-[rgba(217,119,6,0.2)] bg-[rgba(217,119,6,0.1)] text-[#D97706]"
        : "border-[rgba(220,38,38,0.15)] bg-[rgba(220,38,38,0.08)] text-[#DC2626]";

    const StatusIcon =
      status === "completed" ? CheckCircle : status === "escrow_held" ? Clock : RefreshCw;
    const label =
      status === "completed" ? "Completed" : status === "escrow_held" ? "In Escrow" : "Refunded";

    return (
      <span className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-[12px] font-semibold ${classes}`}>
        <StatusIcon size={12} />
        {label}
      </span>
    );
  }

  if (type === "ticket") {
    const classes =
      status === "resolved"
        ? "border-[rgba(22,163,74,0.2)] bg-[rgba(22,163,74,0.1)] text-[#16A34A]"
        : status === "closed"
        ? "border-[rgba(107,114,128,0.2)] bg-[rgba(107,114,128,0.1)] text-[#6B7280]"
        : status === "in_progress"
        ? "border-[rgba(217,119,6,0.2)] bg-[rgba(217,119,6,0.1)] text-[#D97706]"
        : status === "waiting_on_user"
        ? "border-[rgba(124,58,237,0.2)] bg-[rgba(124,58,237,0.1)] text-[#7C3AED]"
        : "border-[rgba(48,92,222,0.2)] bg-[rgba(48,92,222,0.1)] text-[#305CDE]";
    const label = status
      .split("_")
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ");
    return (
      <span className={`rounded-full border px-3 py-1 text-[12px] font-semibold ${classes}`}>
        {label}
      </span>
    );
  }

  if (type === "booking") {
    const classes =
      status === "confirmed"
        ? "border-[rgba(22,163,74,0.2)] bg-[rgba(22,163,74,0.1)] text-[#16A34A]"
        : status === "pending"
        ? "border-[rgba(217,119,6,0.2)] bg-[rgba(217,119,6,0.1)] text-[#D97706]"
        : status === "cancelled"
        ? "border-[rgba(220,38,38,0.15)] bg-[rgba(220,38,38,0.08)] text-[#DC2626]"
        : "border-[rgba(107,114,128,0.2)] bg-[rgba(107,114,128,0.1)] text-[#6B7280]";

    return (
      <span className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-[12px] font-semibold ${classes}`}>
        {getBookingStatusLabel(status)}
      </span>
    );
  }

  return null;
}

function GrowthBadge({ value, positive = true }) {
  return (
    <span
      className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
        positive
          ? "bg-[rgba(22,163,74,0.1)] text-[#16A34A]"
          : "bg-[rgba(220,38,38,0.1)] text-[#DC2626]"
      }`}
    >
      {value}
    </span>
  );
}

function AdminLayout({ children, activeSection, onSectionChange, searchQuery, setSearchQuery, adminRole, adminName }) {
  const grouped = NAV_ITEMS
    .filter((item) => canAccessSection(adminRole, item.section))
    .reduce((acc, item) => {
      if (!acc[item.group]) acc[item.group] = [];
      acc[item.group].push(item);
      return acc;
    }, {});
  // Below lg the sidebar is a drawer, opened by "More" in the bottom bar.
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="flex min-h-screen overflow-x-hidden bg-[#F8F6F0]">
      {menuOpen ? <div className="fixed inset-0 z-[105] bg-black/50 lg:hidden" onClick={() => setMenuOpen(false)} /> : null}
      <aside
        className={`fixed top-0 left-0 h-dvh w-[240px] shrink-0 flex-col bg-[#0A1628] lg:flex overflow-y-auto [scrollbar-width:thin] [scrollbar-color:rgba(255,255,255,0.2)_transparent] ${menuOpen ? "z-[110] flex" : "hidden"}`}
      >
        <div className="p-5">
          <div className="flex items-center gap-3 text-white">
            <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-white/10 text-[#305CDE]">
              <Building2 size={18} />
            </span>
            <span className="text-[16px] font-bold">VenCome</span>
          </div>

          <span className="mt-3 inline-flex rounded-md border border-[rgba(48,92,222,0.3)] bg-[rgba(48,92,222,0.15)] px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.08em] text-[#305CDE]">
            Admin Panel
          </span>

          <div className="my-4 border-t border-white/10" />

          <div className="flex items-center gap-3">
            <div style={{ width: 36, height: 36, borderRadius: "50%", background: "rgba(48,92,222,0.3)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
              <User size={18} color="#305CDE" />
            </div>
            <div>
              <p className="text-[13px] font-semibold text-white">{adminName || "Admin"}</p>
              <p className="text-[11px] text-white/50">{ADMIN_ROLE_LABELS[adminRole] || "Admin"}</p>
            </div>
          </div>
        </div>

        <div className="space-y-5 pb-6">
          {Object.entries(grouped).map(([group, items]) => (
            <div key={group}>
              <div className="px-4 text-[10px] font-bold tracking-[0.15em] text-white/30">
                {group}
              </div>
              <div className="mt-2 space-y-1">
                {items.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeSection === item.section;
                  return (
                    <motion.button
                      whileHover={{ x: 3 }}
                      key={item.section}
                      type="button"
                      onClick={() => {
                        onSectionChange(item.section);
                        setMenuOpen(false);
                      }}
                      className={`mx-2 flex w-[calc(100%-16px)] items-center gap-3 rounded-[10px] px-[17px] py-[11px] text-left transition ${
                        isActive
                          ? "border-l-[3px] border-[#305CDE] bg-white/10 pl-[14px] text-white"
                          : "text-white/55 hover:bg-white/8 hover:text-white"
                      }`}
                    >
                      <Icon size={18} />
                      <span className="flex-1 text-[14px] font-medium">{item.label}</span>
                      {item.badge ? (
                        <span
                          className={`flex h-5 min-w-[20px] items-center justify-center rounded-full px-1 text-[10px] font-bold text-white ${
                            item.badge.tone === "red" ? "bg-[#EF4444]" : "bg-[#305CDE]"
                          }`}
                        >
                          {item.badge.value}
                        </span>
                      ) : null}
                    </motion.button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-auto p-4">
          <div className="border-t border-white/10 pt-4">
            <button
              type="button"
              onClick={() => {
                window.location.href = "/";
              }}
              className="flex w-full items-center gap-3 rounded-[10px] px-3 py-2.5 text-[13px] text-white/50 transition hover:bg-white/8 hover:text-white"
            >
              <ExternalLink size={16} />
              <span>View Live Site</span>
            </button>
            <button
              type="button"
              onClick={() => {
                clearAdminSession();
                window.location.href = "/admin/login";
              }}
              className="mt-1 flex w-full items-center gap-3 rounded-[10px] px-3 py-2.5 text-[13px] text-white/50 transition hover:bg-white/8 hover:text-white"
            >
              <LogOut size={16} />
              <span>Log Out</span>
            </button>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col bg-[#F8F6F0] lg:ml-[240px]">
        <header className="flex min-h-[60px] flex-col gap-3 border-b border-[#E5E7EB] bg-white px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-7 sm:py-0">
          <h1 className="text-[16px] font-bold text-[#0A1628] sm:text-[17px]">
            {SECTION_TITLES[activeSection]}
          </h1>

          <div className="flex w-full items-center gap-3 sm:w-auto">
            <div className="relative flex-1 sm:flex-none">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B7280]" />
              <input
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Search..."
                className="h-9 w-full rounded-lg border border-[#E5E7EB] bg-white pl-8 pr-3 text-[13px] text-[#111827] outline-none focus:border-[#0A1628] sm:w-[240px]"
              />
            </div>

            <button
              type="button"
              aria-label="Notifications"
              className="relative flex h-9 w-9 items-center justify-center rounded-full border border-[#E5E7EB] text-[#6B7280]"
            >
              <Bell size={18} />
              <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#EF4444]" />
            </button>

            <div style={{ width: 32, height: 32, borderRadius: "50%", background: "rgba(10,22,40,0.08)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <User size={16} color="#0A1628" />
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 pb-24 sm:p-7 sm:pb-7">{children}</main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-[100] flex h-[60px] bg-[#0A1628] lg:hidden">
        {MOBILE_ADMIN_NAV.filter((key) => canAccessSection(adminRole, key)).map((sectionKey) => {
          const item = NAV_ITEMS.find((entry) => entry.section === sectionKey);
          const Icon = item.icon;
          const isActive = activeSection === sectionKey;

          return (
            <motion.button
              key={sectionKey}
              type="button"
              onClick={() => onSectionChange(sectionKey)}
              whileTap={{ scale: 0.97 }}
              className="relative flex flex-1 flex-col items-center justify-center gap-1 text-center"
            >
              {isActive ? (
                <motion.div
                  layoutId="admin-nav-indicator"
                  className="absolute top-1.5 h-1.5 w-1.5 rounded-full bg-[#305CDE]"
                />
              ) : null}
              <Icon size={16} className={isActive ? "text-[#305CDE]" : "text-white/50"} />
              <span className={`text-[10px] ${isActive ? "text-white" : "text-white/50"}`}>
                {item.label}
              </span>
            </motion.button>
          );
        })}
        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          aria-label="All admin sections"
          className="flex flex-1 flex-col items-center justify-center gap-1 text-center"
        >
          <Menu size={16} className={MOBILE_ADMIN_NAV.includes(activeSection) ? "text-white/50" : "text-[#305CDE]"} />
          <span className={`text-[10px] ${MOBILE_ADMIN_NAV.includes(activeSection) ? "text-white/50" : "text-white"}`}>More</span>
        </button>
      </nav>
    </div>
  );
}

function BarChart({ data }) {
  // Floor of 4 keeps the quarter ticks whole pounds (£0–£4) when there is no revenue.
  const maxRevenue = Math.max(...data.map((item) => item.revenue), 4);
  const maxBookings = Math.max(...data.map((item) => item.bookings), 1);
  const height = 180;
  const width = 520;
  const padding = { top: 16, right: 16, bottom: 28, left: 48 };
  const innerW = width - padding.left - padding.right;
  const innerH = height - padding.top - padding.bottom;
  const points = data.length;

  const revenuePoints = data.map((item, i) => {
    const x = padding.left + (i / Math.max(points - 1, 1)) * innerW;
    const y = padding.top + innerH - (item.revenue / maxRevenue) * innerH;
    return `${x},${y}`;
  }).join(" ");

  const bookingPoints = data.map((item, i) => {
    const x = padding.left + (i / Math.max(points - 1, 1)) * innerW;
    const y = padding.top + innerH - (item.bookings / maxBookings) * innerH;
    return `${x},${y}`;
  }).join(" ");

  const revenueAreaPoints = [
    `${padding.left},${padding.top + innerH}`,
    ...data.map((item, i) => {
      const x = padding.left + (i / Math.max(points - 1, 1)) * innerW;
      const y = padding.top + innerH - (item.revenue / maxRevenue) * innerH;
      return `${x},${y}`;
    }),
    `${padding.left + innerW},${padding.top + innerH}`,
  ].join(" ");

  return (
    <div style={{ overflowX: "auto" }}>
      <svg width={width} height={height} style={{ minWidth: width }}>
        {[0, 0.25, 0.5, 0.75, 1].map((tick) => {
          const y = padding.top + innerH - tick * innerH;
          return (
            <g key={tick}>
              <line x1={padding.left} x2={padding.left + innerW} y1={y} y2={y} stroke="#F3F4F6" strokeWidth={1} />
              <text x={padding.left - 6} y={y + 4} textAnchor="end" fontSize={10} fill="#9CA3AF">
                {tick === 0
                  ? "0"
                  : tick * maxRevenue >= 1000
                  ? `£${Math.round((tick * maxRevenue) / 1000)}k`
                  : `£${Math.round(tick * maxRevenue)}`}
              </text>
            </g>
          );
        })}
        <polygon points={revenueAreaPoints} fill="rgba(10,22,40,0.05)" />
        <polyline points={revenuePoints} fill="none" stroke="#0A1628" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        <polyline points={bookingPoints} fill="none" stroke="#305CDE" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" strokeDasharray="4 3" />
        {data.map((item, i) => {
          const x = padding.left + (i / Math.max(points - 1, 1)) * innerW;
          const ry = padding.top + innerH - (item.revenue / maxRevenue) * innerH;
          const by = padding.top + innerH - (item.bookings / maxBookings) * innerH;
          return (
            <g key={item.month}>
              <circle cx={x} cy={ry} r={3} fill="#0A1628" />
              <circle cx={x} cy={by} r={3} fill="#305CDE" />
              <text x={x} y={padding.top + innerH + 16} textAnchor="middle" fontSize={10} fill="#9CA3AF">
                {item.month}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function HorizontalBars({ data }) {
  const colors = ["#0A1628", "#305CDE", "#1a2f4e", "#254FC7", "#374151", "#6B7280"];

  return (
    <div className="flex flex-col gap-3.5">
      {data.map((item, index) => (
        <div key={item.category}>
          <div className="mb-1 flex items-center justify-between">
            <span className="text-[12px] font-medium text-[#111827]">{item.category}</span>
            <span className="text-[12px] text-[#6B7280]">{item.count}</span>
          </div>
          <div className="h-2 overflow-hidden rounded bg-[#F3F4F6]">
            <motion.div
              initial={{ width: 0 }}
              whileInView={{ width: `${item.percent}%` }}
              viewport={{ once: true }}
              transition={{ duration: 0.8, delay: index * 0.1, ease: "easeOut" }}
              className="h-full rounded"
              style={{ backgroundColor: colors[index] }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

function MetricCard({ icon: Icon, label, value, subtitle, growth, iconClasses, positive, index }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      whileHover={{ y: -3 }}
      viewport={{ once: true }}
      transition={{ duration: 0.35, delay: index * 0.08 }}
      className="rounded-[14px] border border-[#E5E7EB] bg-white px-4 py-4 md:px-6 md:py-5"
      style={{ willChange: "transform" }}
    >
      <div className="flex items-start gap-4">
        <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${iconClasses}`}>
          <Icon size={20} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-semibold uppercase tracking-[0.04em] text-[#6B7280]">
            {label}
          </p>
          <p className="mt-1 text-[28px] font-extrabold text-[#0A1628]">{value}</p>
          {subtitle ? (
            <p className="mt-0.5 text-[12px] text-[#6B7280]">{subtitle}</p>
          ) : null}
          {growth ? (
            <div className="mt-2">
              <GrowthBadge value={growth} positive={positive} />
            </div>
          ) : null}
        </div>
      </div>
    </motion.div>
  );
}

function UserMenu({ user, onClose, onVerify, onSuspend, onResetPassword, onDelete, onImpersonate, onRequestAccess, onEdit, onViewDetail, onFlag }) {
  // Support-access status now lives in its own request/response lifecycle
  // (see routes/admin.js support-access/status), not a flag on the user —
  // fetched lazily here, only when the admin actually opens this menu.
  const [accessStatus, setAccessStatus] = useState(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const token = getAdminToken();
        const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/users/${user._id}/support-access/status`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        if (!cancelled) setAccessStatus(data.status);
      } catch (err) {
        if (!cancelled) setAccessStatus("none");
      }
    })();
    return () => { cancelled = true; };
  }, [user._id]);

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95, y: -8 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95, y: -8 }}
      className="absolute right-4 top-12 z-20 min-w-[180px] rounded-xl border border-[#E5E7EB] bg-white p-2 shadow-[0_8px_24px_rgba(0,0,0,0.12)]"
    >
      <UserMenuItem
        icon={FileText}
        label="View Details"
        onClick={() => { onViewDetail(user); onClose(); }}
      />
      {user.isHost ? (
        <UserMenuItem
          icon={Eye}
          label="View Profile"
          onClick={() => { window.open(`/host/${user._id}`, "_blank"); onClose(); }}
        />
      ) : null}
      {accessStatus === "active" ? (
        <UserMenuItem
          icon={LogIn}
          label="Log in as user"
          onClick={() => { onImpersonate(user); onClose(); }}
        />
      ) : accessStatus === "pending" ? (
        <UserMenuItem icon={Clock} label="Request pending…" disabled />
      ) : accessStatus ? (
        <UserMenuItem
          icon={ShieldQuestion}
          label="Request Access"
          onClick={() => { onRequestAccess(user); onClose(); }}
        />
      ) : null}
      <UserMenuItem
        icon={ShieldOff}
        label={user.isBanned ? "Unsuspend" : "Suspend"}
        danger={!user.isBanned}
        onClick={() => { onSuspend(user._id, !user.isBanned); onClose(); }}
      />
      <UserMenuItem
        icon={Key}
        label="Reset Password"
        onClick={() => { onResetPassword(user._id); onClose(); }}
      />
      <UserMenuItem
        icon={Pencil}
        label="Edit Details"
        onClick={() => { onEdit(user); onClose(); }}
      />
      {user.isHost ? (
        <UserMenuItem
          icon={UserCheck}
          label={user.venComeVerified ? "Revoke Verified" : "Grant VenCome Verified"}
          onClick={() => { onVerify(user._id, user.venComeVerified ? "revoke" : "grant"); onClose(); }}
        />
      ) : null}
      {/* Test/internal accounts are left out of every admin total and chart. */}
      {user.isTestAccount ? (
        <UserMenuItem icon={Flag} label="Unflag (count as real)" onClick={() => { onFlag(user, null); onClose(); }} />
      ) : (
        <>
          <UserMenuItem icon={Flag} label="Flag as Test" onClick={() => { onFlag(user, "test"); onClose(); }} />
          <UserMenuItem icon={Flag} label="Flag as Internal" onClick={() => { onFlag(user, "internal"); onClose(); }} />
        </>
      )}
      <UserMenuItem
        icon={Trash2}
        label="Delete User"
        danger
        onClick={() => { onDelete(user); onClose(); }}
      />
    </motion.div>
  );
}

function UserMenuItem({ icon: Icon, label, danger = false, disabled = false, onClick }) {
  return (
    <button
      type="button"
      onClick={disabled ? undefined : onClick}
      disabled={disabled}
      className={`flex w-full items-center gap-2.5 rounded-lg px-3.5 py-2.5 text-left text-[13px] transition ${
        disabled ? "cursor-default text-[#9CA3AF]" : "hover:bg-[#F8F6F0] " + (danger ? "text-[#DC2626]" : "text-[#111827]")
      }`}
    >
      <Icon size={15} />
      <span>{label}</span>
    </button>
  );
}

function OverviewSection({ onSectionChange, moderationQueue, setReviewOpenId, stats, loading, chartData = [], categoryData = [], liveDisputes = [] }) {
  const [chartRange, setChartRange] = useState("1Y");
  const filterChartData = (data, range) => {
    if (!data.length) return data;
    const now = new Date();
    const cutoffs = { "7D": 7, "1M": 30, "3M": 90, "6M": 180, "1Y": 365 };
    const days = cutoffs[range] || 365;
    const cutoff = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
    return data.filter((item) => {
      if (!item.date) return true;
      return new Date(item.date) >= cutoff;
    });
  };
  const activeChartData = filterChartData(chartData, chartRange);
  const activeCategoryData = categoryData.map((c) => ({
    ...c,
    percent: Math.round((c.count / Math.max(1, categoryData.reduce((s, x) => s + x.count, 0))) * 100),
  }));
  const totalRevenue = activeChartData.reduce((sum, item) => sum + item.revenue, 0);
  const totalBookings = activeChartData.reduce((sum, item) => sum + item.bookings, 0);
  const avgMonthRevenue = Math.round(totalRevenue / Math.max(1, activeChartData.length));
  const activeDisputes = liveDisputes;
  const totalUsersCount = useCountUp(stats.totalUsers);
  const totalListingsCount = useCountUp(stats.totalListings);
  const pendingListingsCount = useCountUp(stats.pendingListings);
  const activeUsersCount = useCountUp(stats.activeUsers);

  const metrics = [
    {
      icon: Users,
      label: "Total Users",
      value: formatNumber(totalUsersCount),
      subtitle: `${formatNumber(stats.totalHosts)} hosts · ${formatNumber(stats.totalCustomers)} customers`,
      growth: "",
      iconClasses: "bg-[rgba(10,22,40,0.06)] text-[#0A1628]",
      positive: true,
    },
    {
      icon: Building2,
      label: "Active Listings",
      value: formatNumber(totalListingsCount),
      subtitle: `${formatNumber(stats.draftListings || 0)} drafts · ${formatNumber(stats.inactiveListings || 0)} inactive${stats.roomCount ? ` · ${formatNumber(stats.buildingCount || 0)} buildings with ${formatNumber(stats.roomCount)} rooms` : ""}`,
      growth: "",
      iconClasses: "bg-[rgba(48,92,222,0.1)] text-[#305CDE]",
      positive: true,
    },
    {
      icon: AlertTriangle,
      label: "Inactive listings",
      value: formatNumber(pendingListingsCount),
      growth: "",
      iconClasses: "bg-[rgba(239,68,68,0.1)] text-[#DC2626]",
      positive: true,
    },
    {
      icon: UserCheck,
      label: "Active Users",
      value: formatNumber(activeUsersCount),
      growth: "",
      iconClasses: "bg-[rgba(48,92,222,0.1)] text-[#305CDE]",
      positive: true,
    },
  ];

  return (
    <>
      <div className="mb-7 grid grid-cols-2 gap-4 xl:grid-cols-4">
        {loading
          ? Array.from({ length: 4 }, (_, index) => (
              <div
                key={`metric-skeleton-${index}`}
                className="rounded-[14px] border border-[#E5E7EB] bg-white px-4 py-4 md:px-6 md:py-5"
              >
                <div className="flex items-start gap-4">
                  <div className="h-11 w-11 rounded-xl bg-[#F3F4F6]" />
                  <div className="min-w-0 flex-1">
                    <div className="h-3 w-24 rounded-full bg-[#F3F4F6]" />
                    <div className="mt-2 h-8 w-28 rounded-lg bg-[#F3F4F6]" />
                    <div className="mt-3 h-5 w-16 rounded-full bg-[#F3F4F6]" />
                  </div>
                </div>
              </div>
            ))
          : metrics.map((metric, index) => <MetricCard key={metric.label} index={index} {...metric} />)}
      </div>

      <div className="mb-7 grid grid-cols-1 gap-5 xl:grid-cols-[2fr_1fr]">
        <div className="overflow-x-auto rounded-2xl border border-[#E5E7EB] bg-white p-4 md:p-6">
          <div className="mb-5 flex items-center justify-between gap-4">
            <h3 className="text-[16px] font-bold text-[#0A1628]">Bookings & Revenue</h3>
            <div className="flex items-center gap-2">
              {["7D", "1M", "3M", "6M", "1Y"].map((range) => (
                <button
                  key={range}
                  type="button"
                  onClick={() => setChartRange(range)}
                  className={`rounded-lg px-3 py-1.5 text-[12px] font-semibold ${
                    chartRange === range
                      ? "bg-[#0A1628] text-white"
                      : "border border-[#E5E7EB] bg-white text-[#6B7280]"
                  }`}
                >
                  {range}
                </button>
              ))}
            </div>
          </div>

          <BarChart data={activeChartData} />

          <div className="mt-5 flex flex-wrap items-center gap-4 text-[12px] text-[#6B7280]">
            <span className="inline-flex items-center gap-2">
              <span className="h-3 w-3 rounded-sm bg-[#0A1628]" />
              Revenue
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="h-3 w-3 rounded-sm bg-[#305CDE]" />
              Bookings
            </span>
          </div>

          <div className="mt-4 flex flex-wrap gap-4 text-[13px] text-[#374151]">
            <span>Total Revenue: {formatCurrency(totalRevenue)}</span>
            <span>Total Bookings: {formatNumber(totalBookings)}</span>
            <span>Avg per Month: {formatCurrency(avgMonthRevenue)}</span>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-6">
          <h3 className="mb-5 text-[16px] font-bold text-[#0A1628]">Listings by Category</h3>
          <HorizontalBars data={activeCategoryData} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-[15px] font-bold text-[#0A1628]">Pending Review</h3>
            <button
              type="button"
              onClick={() => onSectionChange("listings")}
              className="inline-flex items-center gap-1 text-[13px] text-[#305CDE] hover:underline"
            >
              View all
              <ArrowRight size={14} />
            </button>
          </div>

          {moderationQueue.map((listing) => (
            <div
              key={listing.id}
              className="flex items-center gap-3 border-b border-[#F3F4F6] py-3 last:border-b-0"
            >
              <img src={listing.image} alt={listing.title} className="h-10 w-12 rounded-lg object-cover" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-semibold text-[#0A1628]">{listing.title}</p>
                <p className="text-[12px] text-[#6B7280]">{listing.host}</p>
                <p className="text-[11px] text-[#9CA3AF]">{listing.submittedAt}</p>
                {listing.flags.length ? (
                  <div className="mt-1 flex flex-wrap gap-1">
                    {listing.flags.map((flag) => (
                      <span
                        key={flag}
                        className="rounded-md border border-[rgba(217,119,6,0.2)] bg-[rgba(217,119,6,0.1)] px-1.5 py-0.5 text-[10px] font-semibold text-[#D97706]"
                      >
                        {flag === "unverified_host" ? "Unverified Host" : "New Host"}
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => {
                  setReviewOpenId(listing.id);
                  onSectionChange("listings");
                }}
                className="rounded-lg bg-[#305CDE] px-3 py-1.5 text-[12px] font-semibold text-white"
              >
                Review
              </button>
            </div>
          ))}
        </div>

        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-[15px] font-bold text-[#0A1628]">Active Disputes</h3>
            <button
              type="button"
              onClick={() => onSectionChange("disputes")}
              className="inline-flex items-center gap-1 text-[13px] text-[#305CDE] hover:underline"
            >
              View all
              <ArrowRight size={14} />
            </button>
          </div>

          {activeDisputes.length === 0 ? (
            <div className="py-8 text-center text-[14px] text-[#6B7280]">No active disputes</div>
          ) : activeDisputes.map((dispute) => {
            const isReal = !!dispute._id;
            const id = isReal ? dispute._id?.toString().slice(-6).toUpperCase() : dispute.id;
            const title = isReal ? (dispute.subject || dispute.reason || "Report") : dispute.space;
            const reason = isReal ? dispute.description || dispute.reason || "" : dispute.reason;
            const status = isReal ? (dispute.status || "open") : dispute.status;
            return (
              <div
                key={dispute._id || dispute.id}
                className="flex items-start gap-3 border-b border-[#F3F4F6] py-3 last:border-b-0"
              >
                <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#EF4444]" />
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-bold text-[#6B7280]">#{id}</p>
                  <p className="truncate text-[13px] font-semibold text-[#0A1628]">{title}</p>
                  <p className="truncate text-[12px] text-[#6B7280]">{reason}</p>
                </div>
                <div className="shrink-0 text-right">
                  <StatusPill status={status} type="dispute" />
                  <button
                    type="button"
                    onClick={() => onSectionChange("disputes")}
                    className="mt-2 block text-[13px] text-[#305CDE] hover:underline"
                  >
                    Resolve
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}

function CreateHostModal({ isOpen, onClose, onSubmit }) {
  const [form, setForm] = useState({ email: "", firstName: "", lastName: "", phoneNumber: "" });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const handleSubmit = async () => {
    if (!form.email) {
      setError("Email is required");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      await onSubmit(form);
      setForm({ email: "", firstName: "", lastName: "", phoneNumber: "" });
    } catch (err) {
      setError(err.message || "Something went wrong");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={() => !submitting && onClose()}>
      <h3 style={{ fontSize: 18, fontWeight: 700, color: "#0A1628", marginBottom: 16 }}>Create Host Account</h3>
      <p style={{ fontSize: 13, color: "#6B7280", marginBottom: 16 }}>
        Creates a verified host account with no OTP step needed, for onboarding hosts who want VenCome
        staff to build their listing for them.
      </p>
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <input
          type="email"
          placeholder="Email address"
          value={form.email}
          onChange={set("email")}
          style={{ border: "1px solid #E5E7EB", borderRadius: 10, padding: "10px 12px", fontSize: 14 }}
        />
        <input
          type="text"
          placeholder="First name — optional"
          value={form.firstName}
          onChange={set("firstName")}
          style={{ border: "1px solid #E5E7EB", borderRadius: 10, padding: "10px 12px", fontSize: 14 }}
        />
        <input
          type="text"
          placeholder="Last name — optional"
          value={form.lastName}
          onChange={set("lastName")}
          style={{ border: "1px solid #E5E7EB", borderRadius: 10, padding: "10px 12px", fontSize: 14 }}
        />
        <input
          type="tel"
          placeholder="Phone number — optional"
          value={form.phoneNumber}
          onChange={set("phoneNumber")}
          style={{ border: "1px solid #E5E7EB", borderRadius: 10, padding: "10px 12px", fontSize: 14 }}
        />
      </div>
      {error ? (
        <div style={{ background: "#FEF2F2", border: "1px solid #FCA5A5", color: "#B91C1C", borderRadius: 10, padding: "10px 14px", fontSize: 13, marginTop: 12 }}>
          {error}
        </div>
      ) : null}
      <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 20 }}>
        <button
          type="button"
          onClick={onClose}
          disabled={submitting}
          style={{ border: "1px solid #E5E7EB", color: "#111827", background: "white", borderRadius: 10, padding: "10px 18px", fontSize: 14, fontWeight: 600, cursor: submitting ? "not-allowed" : "pointer" }}
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleSubmit}
          disabled={submitting}
          style={{ border: "none", color: "white", background: "#0A1628", borderRadius: 10, padding: "10px 18px", fontSize: 14, fontWeight: 600, cursor: submitting ? "not-allowed" : "pointer", opacity: submitting ? 0.7 : 1 }}
        >
          {submitting ? "Creating..." : "Create Host Account"}
        </button>
      </div>
    </Modal>
  );
}

// Aggregated drill-down for a single user -- fetches GET
// /admin/users/:id/detail (listings + bookings as guest/host) lazily each
// time it's opened, since the summary row data alone isn't enough to answer
// "what has this person actually listed/booked" without leaving the panel.
function UserDetailPanel({ user, onClose }) {
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    setLoading(true);
    setError("");
    (async () => {
      try {
        const token = getAdminToken();
        const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/users/${user._id}/detail`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to load user detail");
        if (!cancelled) setDetail(data);
      } catch (err) {
        if (!cancelled) setError(err.message || "Failed to load user detail");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [user]);

  const bookingRow = (b) => (
    <div
      key={b._id}
      style={{ display: "flex", justifyContent: "space-between", padding: "10px 0", borderBottom: "1px solid #F3F4F6", fontSize: 13 }}
    >
      <div>
        <div style={{ fontWeight: 600, color: "#0A1628" }}>{b.property?.title || "—"}</div>
        <div style={{ color: "#6B7280", fontSize: 12 }}>
          {b.checkIn ? new Date(b.checkIn).toLocaleDateString("en-GB") : ""} · {b.status}
        </div>
      </div>
      <div style={{ fontWeight: 700, color: "#0A1628" }}>£{b.totalPrice}</div>
    </div>
  );

  return (
    <Modal isOpen={!!user} onClose={onClose}>
      <div style={{ maxHeight: "70vh", overflowY: "auto" }}>
        <h3 style={{ fontSize: 18, fontWeight: 700, color: "#0A1628", marginBottom: 4 }}>
          {user?.displayName || `${user?.firstName || ""} ${user?.lastName || ""}`.trim() || user?.email}
        </h3>
        <p style={{ fontSize: 13, color: "#6B7280", marginBottom: 16 }}>
          {user?.email} · {user?.isHost ? "Host" : "Customer"}
        </p>

        {loading ? (
          <p style={{ fontSize: 13, color: "#6B7280" }}>Loading…</p>
        ) : error ? (
          <p style={{ fontSize: 13, color: "#DC2626" }}>{error}</p>
        ) : (
          <>
            {!detail?.user?.isVerified && (
              <div style={{ marginBottom: 20 }}>
                <p style={{ fontSize: 13, fontWeight: 700, color: "#0A1628", marginBottom: 8 }}>
                  Verify-account reminders ({detail?.user?.verifyReminders?.sentAt?.length || 0})
                </p>
                {detail?.user?.verifyReminders?.optedOut && (
                  <p style={{ fontSize: 13, color: "#B45309", marginBottom: 6 }}>
                    Unsubscribed {new Date(detail.user.verifyReminders.optedOutAt).toLocaleDateString("en-GB")} — no more reminders.
                  </p>
                )}
                {detail?.user?.verifyReminders?.sentAt?.length ? (
                  detail.user.verifyReminders.sentAt.map((at) => (
                    <p key={at} style={{ fontSize: 13, color: "#374151", margin: "2px 0" }}>
                      Sent {new Date(at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}
                    </p>
                  ))
                ) : (
                  <p style={{ fontSize: 13, color: "#9CA3AF" }}>None sent yet. Reminders go out Mondays and Thursdays for 2 weeks after sign-up.</p>
                )}
              </div>
            )}

            {detail?.user?.businessVerification?.idDocument && (
              <div style={{ marginBottom: 20 }}>
                <p style={{ fontSize: 13, fontWeight: 700, color: "#0A1628", marginBottom: 8 }}>Business verification</p>
                <p style={{ fontSize: 13, color: "#374151", margin: "0 0 8px" }}>
                  {detail.user.businessVerification.companyName || "Company not given"} · {detail.user.businessVerification.status || "submitted"}
                </p>
                <button
                  type="button"
                  onClick={() => downloadPrivateFile(`/admin/verifications/${detail.user._id}/id-document`, "id-document").catch((err) => setError(err.message))}
                  style={{ border: "1px solid #0A1628", background: "#fff", color: "#0A1628", borderRadius: 8, padding: "6px 12px", fontSize: 12, fontWeight: 600, cursor: "pointer" }}
                >
                  View ID document
                </button>
                <p style={{ fontSize: 11, color: "#9CA3AF", margin: "6px 0 0" }}>Private file. Each time it is opened is logged.</p>
              </div>
            )}

            {detail?.user?.isHost && (
              <div style={{ marginBottom: 20 }}>
                <p style={{ fontSize: 13, fontWeight: 700, color: "#0A1628", marginBottom: 8 }}>
                  Listings ({detail.listings.length})
                </p>
                {detail.listings.length === 0 ? (
                  <p style={{ fontSize: 13, color: "#9CA3AF" }}>No listings yet.</p>
                ) : (
                  detail.listings.map((l) => (
                    <div key={l._id} style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px solid #F3F4F6", fontSize: 13 }}>
                      <span>{l.title}</span>
                      <span style={{ color: l.isActive ? "#16A34A" : "#9CA3AF" }}>{l.isActive ? "Live" : "Inactive"}</span>
                    </div>
                  ))
                )}
              </div>
            )}

            <div style={{ marginBottom: detail?.user?.isHost ? 20 : 0 }}>
              <p style={{ fontSize: 13, fontWeight: 700, color: "#0A1628", marginBottom: 8 }}>
                Bookings as guest ({detail?.bookingsAsGuest?.length || 0})
              </p>
              {!detail?.bookingsAsGuest?.length ? (
                <p style={{ fontSize: 13, color: "#9CA3AF" }}>No bookings yet.</p>
              ) : (
                detail.bookingsAsGuest.map(bookingRow)
              )}
            </div>

            {detail?.user?.isHost && (
              <div>
                <p style={{ fontSize: 13, fontWeight: 700, color: "#0A1628", marginBottom: 8 }}>
                  Bookings received as host ({detail.bookingsAsHost.length})
                </p>
                {detail.bookingsAsHost.length === 0 ? (
                  <p style={{ fontSize: 13, color: "#9CA3AF" }}>No bookings yet.</p>
                ) : (
                  detail.bookingsAsHost.map(bookingRow)
                )}
              </div>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}

function EditUserModal({ isOpen, user, onClose, onSubmit }) {
  const [form, setForm] = useState({ firstName: "", lastName: "", displayName: "", email: "" });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (user) {
      setForm({
        firstName: user.firstName || "",
        lastName: user.lastName || "",
        displayName: user.displayName || "",
        email: user.email || "",
      });
      setError("");
    }
  }, [user]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const handleSubmit = async () => {
    if (!form.email.trim()) {
      setError("Email is required");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      await onSubmit(user._id, form);
    } catch (err) {
      setError(err.message || "Something went wrong");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={() => !submitting && onClose()}>
      <h3 style={{ fontSize: 18, fontWeight: 700, color: "#0A1628", marginBottom: 16 }}>Edit Account Details</h3>
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <input
          type="text"
          placeholder="First name"
          value={form.firstName}
          onChange={set("firstName")}
          style={{ border: "1px solid #E5E7EB", borderRadius: 10, padding: "10px 12px", fontSize: 14 }}
        />
        <input
          type="text"
          placeholder="Last name"
          value={form.lastName}
          onChange={set("lastName")}
          style={{ border: "1px solid #E5E7EB", borderRadius: 10, padding: "10px 12px", fontSize: 14 }}
        />
        <input
          type="text"
          placeholder="Display name"
          value={form.displayName}
          onChange={set("displayName")}
          style={{ border: "1px solid #E5E7EB", borderRadius: 10, padding: "10px 12px", fontSize: 14 }}
        />
        <input
          type="email"
          placeholder="Email address"
          value={form.email}
          onChange={set("email")}
          style={{ border: "1px solid #E5E7EB", borderRadius: 10, padding: "10px 12px", fontSize: 14 }}
        />
      </div>
      {error ? (
        <div style={{ background: "#FEF2F2", border: "1px solid #FCA5A5", color: "#B91C1C", borderRadius: 10, padding: "10px 14px", fontSize: 13, marginTop: 12 }}>
          {error}
        </div>
      ) : null}
      <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 20 }}>
        <button
          type="button"
          onClick={onClose}
          disabled={submitting}
          style={{ border: "1px solid #E5E7EB", color: "#111827", background: "white", borderRadius: 10, padding: "10px 18px", fontSize: 14, fontWeight: 600, cursor: submitting ? "not-allowed" : "pointer" }}
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleSubmit}
          disabled={submitting}
          style={{ border: "none", color: "white", background: "#0A1628", borderRadius: 10, padding: "10px 18px", fontSize: 14, fontWeight: 600, cursor: submitting ? "not-allowed" : "pointer", opacity: submitting ? 0.7 : 1 }}
        >
          {submitting ? "Saving..." : "Save Changes"}
        </button>
      </div>
    </Modal>
  );
}

const DAYS_OF_WEEK = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

// Dedicated admin listing editor -- deliberately NOT a reuse of the host's
// EditSpace.jsx page (tried that first; it pulled in DashboardLayout's own
// host/customer sidebar chrome even in "embedded" mode, showing the wrong
// account's nav inside the admin modal -- not worth chasing further when a
// purpose-built form is faster and has no such baggage). Covers the fields
// that matter most for admin corrections and SEO backfill; photo upload,
// block-dates calendar, lease upload, and calendar sync stay host-only.
// A building also lists its rooms; onEditListing(id) moves this window to one,
// and back.
function AdminEditListingModal({ listingId, onClose, onSaved, onEditListing, onOpenDraft }) {
  const empty = {
    title: "", description: "", whatsIncluded: "", subcategory: "",
    address: "", city: "", country: "", neighborhood: "",
    capacity: "", unitsCount: "1",
    pricing: { hourly: "", daily: "", weekly: "", monthly: "", annual: "" },
    discounts: { newListing: false, lastMinute: false, weekly: false, monthly: false, extendedHours: "" },
    availability: { openDays: [], openTime: "", closeTime: "" },
    instantBook: false,
    rules: "", listingTerms: "",
  };
  const [form, setForm] = useState(empty);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [photos, setPhotos] = useState([]);
  const [propertyDbId, setPropertyDbId] = useState(null);
  const [listing, setListing] = useState(null);
  const [savedForm, setSavedForm] = useState(null); // as loaded, to spot unsaved changes
  const isRoom = listing?.listingType === "unit";
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [deletingPhoto, setDeletingPhoto] = useState(null);
  const [viewingPhoto, setViewingPhoto] = useState(null);

  const reloadListing = () => {
    if (!listingId) return;
    setLoading(true);
    setError("");
    const token = getAdminToken();
    fetch(`${import.meta.env.VITE_API_URL}/properties/${listingId}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => {
        if (!res.ok) throw new Error("Listing not found");
        return res.json();
      })
      .then((data) => {
        const p = data.property || data;
        setPropertyDbId(p._id);
        setListing(p);
        // A room without photos of its own shows its building's: not the room's to delete.
        setPhotos(p.imagesInherited ? [] : p.images || []);
        const loaded = {
          title: p.title || "",
          description: p.description || "",
          // Older listings saved their paid add-ons here too.
          whatsIncluded: includedItems(p).join(", "),
          subcategory: p.subcategory || "",
          address: p.location?.address || "",
          city: p.location?.city || "",
          country: p.location?.country || "",
          neighborhood: p.location?.neighborhood || "",
          capacity: ((p.listingType === "unit" ? p.unitDetails?.capacity : p.features?.capacity) || "").toString(),
          unitsCount: (p.unitsCount || 1).toString(),
          pricing: {
            hourly: (p.pricing?.hourly || "").toString(),
            daily: (p.pricing?.daily || "").toString(),
            weekly: (p.pricing?.weekly || "").toString(),
            monthly: (p.pricing?.monthly || "").toString(),
            annual: (p.pricing?.annual || "").toString(),
          },
          discounts: {
            newListing: p.pricing?.discounts?.newListing || false,
            lastMinute: p.pricing?.discounts?.lastMinute || false,
            weekly: p.pricing?.discounts?.weekly || false,
            monthly: p.pricing?.discounts?.monthly || false,
            extendedHours: (p.pricing?.discounts?.extendedHours || "").toString(),
          },
          availability: {
            openDays: p.availability?.openDays || [],
            openTime: p.availability?.openTime || "",
            closeTime: p.availability?.closeTime || "",
          },
          instantBook: p.bookingSettings?.instantBook || false,
          rules: p.features?.houseRules || "",
          listingTerms: p.listingTerms || "",
        };
        setForm(loaded);
        setSavedForm(loaded);
      })
      .catch((err) => setError(err.message || "Failed to load listing"))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    reloadListing();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listingId]);

  if (!listingId) return null;

  const handleUploadPhoto = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !propertyDbId) return;
    setUploadingPhoto(true);
    setError("");
    try {
      const token = getAdminToken();
      const body = new FormData();
      body.append("images", file);
      const res = await fetch(`${import.meta.env.VITE_API_URL}/properties/${propertyDbId}`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}` },
        body,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Failed to upload photo");
      setPhotos(data.property?.images || data.images || []);
    } catch (err) {
      setError(err.message || "Failed to upload photo");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleDeletePhoto = async (url) => {
    if (!propertyDbId) return;
    setDeletingPhoto(url);
    setError("");
    try {
      const token = getAdminToken();
      const res = await fetch(`${import.meta.env.VITE_API_URL}/properties/${propertyDbId}/images`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ imageUrls: [url] }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Failed to delete photo");
      setPhotos((prev) => prev.filter((p) => p !== url));
    } catch (err) {
      setError(err.message || "Failed to delete photo");
    } finally {
      setDeletingPhoto(null);
    }
  };

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const setNested = (group, key) => (e) =>
    setForm((f) => ({ ...f, [group]: { ...f[group], [key]: e.target.value } }));
  const toggleDiscount = (key) => setForm((f) => ({ ...f, discounts: { ...f.discounts, [key]: !f.discounts[key] } }));
  const toggleDay = (day) =>
    setForm((f) => ({
      ...f,
      availability: {
        ...f.availability,
        openDays: f.availability.openDays.includes(day)
          ? f.availability.openDays.filter((d) => d !== day)
          : [...f.availability.openDays, day],
      },
    }));

  const leaveTo = (go) => {
    if (JSON.stringify(form) !== JSON.stringify(savedForm) && !window.confirm("You have unsaved changes here. Leave without saving them?")) return;
    go();
  };
  const backToBuilding = isRoom && listing.parentBuilding?._id ? () => onEditListing(listing.parentBuilding._id) : null;

  const handleSave = async () => {
    setSaving(true);
    setError("");
    try {
      const token = getAdminToken();
      // A room's location and category are its building's.
      const buildingOnly = ["address", "city", "country", "neighborhood", "subcategory", "unitsCount", "capacity"];
      const body = isRoom
        ? { ...Object.fromEntries(Object.entries(form).filter(([key]) => !buildingOnly.includes(key))), roomCapacity: form.capacity }
        : form;
      // listingId may be a slug; the admin PATCH route looks listings up by database id.
      const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/properties/${propertyDbId || listingId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Failed to save listing");
      onSaved?.();
      if (backToBuilding) backToBuilding();
      else onClose();
    } catch (err) {
      // fetch() throws a TypeError (not an HTTP error response) when the
      // request never reached the server at all -- no connection, DNS
      // failure, etc. Same gap reported on the host-facing edit page
      // ("can these error messages be clear ... has to do with their WiFi
      // or any other reason"); everything else below is a real response
      // our own server sent back.
      const isConnectionError = err instanceof TypeError;
      setError(
        isConnectionError
          ? "Couldn't reach the server. Check your internet connection and try again."
          : err.message || "Failed to save listing"
      );
    } finally {
      setSaving(false);
    }
  };

  const label = { fontSize: 12, fontWeight: 700, color: "#6B7280", marginBottom: 4, display: "block" };
  const field = { border: "1px solid #E5E7EB", borderRadius: 10, padding: "10px 12px", fontSize: 14, width: "100%", boxSizing: "border-box" };
  const section = { fontSize: 15, fontWeight: 700, color: "#0A1628", margin: "20px 0 12px" };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 py-8">
      <div className="relative mx-4 w-full max-w-2xl rounded-2xl bg-white p-6 shadow-xl">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
          <div>
            {backToBuilding && !loading ? (
              <button type="button" onClick={() => leaveTo(backToBuilding)} className="mb-1 text-[13px] font-semibold text-[#305CDE] hover:underline">
                ← Back to {listing.parentBuilding.title || "the building"}
              </button>
            ) : null}
            <h3 style={{ fontSize: 18, fontWeight: 700, color: "#0A1628" }}>
              {loading || !listing ? "Edit Listing" : isRoom ? "Edit room" : listing.listingType === "building" ? "Edit building" : "Edit Listing"}
            </h3>
          </div>
          <button onClick={onClose} aria-label="Close" style={{ background: "none", border: "none", cursor: "pointer", fontSize: 22, color: "#6B7280" }}>×</button>
        </div>

        {loading ? (
          <p style={{ color: "#6B7280", padding: "40px 0", textAlign: "center" }}>Loading...</p>
        ) : error && !form.title ? (
          <p style={{ color: "#DC2626", padding: "40px 0", textAlign: "center" }}>{error}</p>
        ) : (
          <>
            {listing?.listingType === "building" ? (
              <>
                <div style={section}>Rooms</div>
                <div className="rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-4 py-2">
                  <BuildingRooms
                    building={listing}
                    onEditRoom={(id) => leaveTo(() => onEditListing(id))}
                    onOpenDraft={(id) => leaveTo(() => onOpenDraft(id))}
                  />
                </div>
              </>
            ) : null}

            {listing?.leaseAgreement ? (
              <button
                type="button"
                onClick={() => downloadPrivateFile(`/properties/${propertyDbId}/lease/file`, leaseFileName(listing.leaseAgreement), true).catch((err) => setError(err.message))}
                className="mt-3 text-[13px] font-semibold text-[#305CDE] hover:underline"
              >
                Download lease agreement
              </button>
            ) : null}

            <div style={section}>Basic Details</div>
            <label style={label}>Title</label>
            <input type="text" value={form.title} onChange={set("title")} style={{ ...field, marginBottom: 12 }} />
            <label style={label}>Description</label>
            <textarea value={form.description} onChange={set("description")} rows={3} style={{ ...field, marginBottom: 12 }} />
            <label style={label}>What's Included (comma-separated)</label>
            <input type="text" value={form.whatsIncluded} onChange={set("whatsIncluded")} style={field} />

            <div style={section}>Photos</div>
            {listing?.imagesInherited && photos.length === 0 ? (
              <p className="mb-2 text-[13px] text-[#6B7280]">This room shows its building's photos until you add its own.</p>
            ) : null}
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginBottom: 12 }}>
              {photos.map((url) => (
                // Was a 90x90 square with object-fit: cover -- cropped every
                // photo to a square regardless of its real shape, and you
                // had to click through to actually see what it looked like
                // (reported: "make it regardless of size all visible here
                // without having to click it"). Bigger, non-square box +
                // object-fit: contain shows the whole photo uncropped; the
                // neutral background fills the letterboxed gaps instead of
                // leaving them blank.
                <div key={url} style={{ position: "relative", width: 140, height: 100 }}>
                  <img
                    src={url}
                    alt=""
                    onClick={() => setViewingPhoto(url)}
                    style={{ width: "100%", height: "100%", objectFit: "contain", borderRadius: 8, border: "1px solid #E5E7EB", background: "#F3F4F6", cursor: "pointer" }}
                  />
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeletePhoto(url);
                    }}
                    disabled={deletingPhoto === url}
                    aria-label="Delete photo"
                    style={{
                      position: "absolute", top: -6, right: -6, width: 22, height: 22, borderRadius: "50%",
                      border: "none", background: deletingPhoto === url ? "#9CA3AF" : "#DC2626", color: "#fff",
                      fontSize: 13, lineHeight: 1, cursor: deletingPhoto === url ? "not-allowed" : "pointer",
                    }}
                  >
                    ×
                  </button>
                </div>
              ))}
              <label
                style={{
                  width: 140, height: 100, borderRadius: 8, border: "1.5px dashed #E5E7EB",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontSize: 12, color: "#6B7280", cursor: uploadingPhoto ? "not-allowed" : "pointer", textAlign: "center",
                }}
              >
                {uploadingPhoto ? "Uploading..." : "+ Add photo"}
                <input type="file" accept="image/*" onChange={handleUploadPhoto} disabled={uploadingPhoto} style={{ display: "none" }} />
              </label>
            </div>

            {viewingPhoto ? (
              <div
                onClick={() => setViewingPhoto(null)}
                style={{
                  position: "fixed", inset: 0, zIndex: 2000, background: "rgba(0,0,0,0.85)",
                  display: "flex", alignItems: "center", justifyContent: "center", padding: 24,
                }}
              >
                <img
                  src={viewingPhoto}
                  alt=""
                  onClick={(e) => e.stopPropagation()}
                  style={{ maxWidth: "90vw", maxHeight: "90vh", objectFit: "contain", borderRadius: 8 }}
                />
                <button
                  type="button"
                  onClick={() => setViewingPhoto(null)}
                  aria-label="Close"
                  style={{
                    position: "fixed", top: 20, right: 20, width: 40, height: 40, borderRadius: "50%",
                    border: "none", background: "rgba(255,255,255,0.15)", color: "#fff", fontSize: 18,
                    cursor: "pointer", backdropFilter: "blur(4px)",
                  }}
                >
                  ×
                </button>
              </div>
            ) : null}

            {isRoom ? null : (
            <>
            <div style={section}>Location</div>
            <label style={label}>Address</label>
            <input type="text" value={form.address} onChange={set("address")} style={{ ...field, marginBottom: 12 }} />
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 12 }}>
              <div>
                <label style={label}>City</label>
                <input type="text" value={form.city} onChange={set("city")} style={field} />
              </div>
              <div>
                <label style={label}>Country</label>
                <input type="text" value={form.country} onChange={set("country")} style={field} />
              </div>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <div>
                <label style={label}>Neighborhood / Area</label>
                <input type="text" value={form.neighborhood} onChange={set("neighborhood")} placeholder="e.g. Islington" style={field} />
              </div>
              <div>
                <label style={label}>Subcategory</label>
                <input type="text" value={form.subcategory} onChange={set("subcategory")} placeholder="e.g. Nail Studio" style={field} />
              </div>
            </div>
            </>
            )}

            <div style={section}>Pricing (blank = not offered)</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 8 }}>
              {["hourly", "daily", "weekly", "monthly", "annual"].map((tier) => (
                <div key={tier}>
                  <label style={label}>{tier[0].toUpperCase() + tier.slice(1)}</label>
                  <input
                    type="number"
                    value={form.pricing[tier]}
                    onChange={setNested("pricing", tier)}
                    onWheel={(e) => e.target.blur()}
                    style={field}
                  />
                </div>
              ))}
            </div>

            <div style={section}>Space Details</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <div>
                <label style={label}>Capacity</label>
                <input type="number" value={form.capacity} onChange={set("capacity")} onWheel={(e) => e.target.blur()} style={field} />
              </div>
              {isRoom ? null : (
                <div>
                  <label style={label}>Number of identical units</label>
                  <input type="number" min="1" value={form.unitsCount} onChange={set("unitsCount")} onWheel={(e) => e.target.blur()} style={field} />
                </div>
              )}
            </div>

            <div style={section}>Availability</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 12 }}>
              {DAYS_OF_WEEK.map((day) => {
                const active = form.availability.openDays.includes(day);
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => toggleDay(day)}
                    style={{
                      padding: "6px 12px", borderRadius: 8, fontSize: 12, fontWeight: 600, cursor: "pointer",
                      border: active ? "1.5px solid #0A1628" : "1.5px solid #E5E7EB",
                      background: active ? "#0A1628" : "#fff",
                      color: active ? "#fff" : "#374151",
                    }}
                  >
                    {day.slice(0, 3)}
                  </button>
                );
              })}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 12 }}>
              <div>
                <label style={label}>Open Time</label>
                <input type="time" value={form.availability.openTime} onChange={setNested("availability", "openTime")} style={field} />
              </div>
              <div>
                <label style={label}>Close Time</label>
                <input type="time" value={form.availability.closeTime} onChange={setNested("availability", "closeTime")} style={field} />
              </div>
            </div>
            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, fontWeight: 600, color: "#374151", cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={form.instantBook}
                onChange={(e) => setForm((f) => ({ ...f, instantBook: e.target.checked }))}
              />
              Enable Instant Book
            </label>

            <div style={section}>Discounts</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 12 }}>
              {[
                { key: "newListing", label: "New Listing Promotion" },
                { key: "lastMinute", label: "Last Minute Discount" },
                { key: "weekly", label: "Weekly Discount" },
                { key: "monthly", label: "Monthly Discount" },
              ].map(({ key, label: discLabel }) => (
                <label key={key} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, fontWeight: 600, color: "#374151", cursor: "pointer" }}>
                  <input type="checkbox" checked={form.discounts[key]} onChange={() => toggleDiscount(key)} />
                  {discLabel}
                </label>
              ))}
            </div>
            <label style={label}>Extended Hours Discount (%, 0 = disabled)</label>
            <input
              type="number"
              min="0"
              max="100"
              value={form.discounts.extendedHours}
              onChange={setNested("discounts", "extendedHours")}
              onWheel={(e) => e.target.blur()}
              style={field}
            />

            <div style={section}>Rules & Terms</div>
            <label style={label}>Space Rules</label>
            <textarea value={form.rules} onChange={set("rules")} rows={2} style={{ ...field, marginBottom: 12 }} />
            <label style={label}>Listing Terms</label>
            <textarea value={form.listingTerms} onChange={set("listingTerms")} rows={2} style={field} />

            {error && (
              <div style={{ background: "#FEF2F2", border: "1px solid #FCA5A5", color: "#B91C1C", borderRadius: 10, padding: "10px 14px", fontSize: 13, marginTop: 16 }}>
                {error}
              </div>
            )}

            <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 24 }}>
              <button
                type="button"
                onClick={onClose}
                disabled={saving}
                style={{ border: "1px solid #E5E7EB", color: "#111827", background: "white", borderRadius: 10, padding: "10px 18px", fontSize: 14, fontWeight: 600, cursor: saving ? "not-allowed" : "pointer" }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                style={{ border: "none", color: "white", background: "#0A1628", borderRadius: 10, padding: "10px 18px", fontSize: 14, fontWeight: 700, cursor: saving ? "not-allowed" : "pointer", opacity: saving ? 0.7 : 1 }}
              >
                {saving ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// Marks QA accounts so they're never mistaken for real customers. Staff
// already show an "Admin" role badge next to these flags.
function AccountFlags({ user }) {
  return (
    <>
      {user.isTestAccount ? (
        <span className="rounded-full bg-[rgba(217,119,6,0.12)] px-2 py-0.5 text-[10px] font-semibold text-[#B45309]">
          {user.accountFlag === "internal" ? "Internal" : "Test account"}
        </span>
      ) : null}
    </>
  );
}

function UsersSection({
  users,
  userCounts,
  usersTotal,
  showTestAccounts,
  setShowTestAccounts,
  loading,
  userQuery,
  setUserQuery,
  roleFilter,
  setRoleFilter,
  statusFilter,
  setStatusFilter,
  activeUserTab,
  setActiveUserTab,
  openUserMenuId,
  setOpenUserMenuId,
  onVerifyUser,
  onSuspendUser,
  onResetPasswordUser,
  onDeleteUser,
  onImpersonateUser,
  onRequestAccessUser,
  onOpenCreateHost,
  onEditUser,
  onViewUserDetail,
  onFlagUser,
  usersPage,
  usersTotalPages,
  onUsersPageChange,
}) {
  // Each tab's total across every user (GET /admin/users/counts), with or
  // without test accounts to match the list below.
  const counts = userCounts?.[showTestAccounts ? "includingTest" : "excludingTest"];
  const countLabel = (key) => (counts ? ` (${formatNumber(counts[key])})` : "");
  const tabs = [
    { key: "all", label: `All${countLabel("all")}` },
    { key: "customers", label: `Customers${countLabel("customers")}` },
    { key: "hosts", label: `Hosts${countLabel("hosts")}` },
    { key: "unverified", label: `Unverified${countLabel("unverified")}` },
    { key: "suspended", label: `Suspended${countLabel("suspended")}` },
    { key: "pending", label: `Pending Verification${countLabel("pending")}` },
  ];

  return (
    <>
      <div className="mb-5 flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <h2 className="text-[20px] font-extrabold text-[#0A1628]">Users</h2>
          <p className="mt-1 text-[13px] text-[#6B7280]">
            {counts
              ? `${formatNumber(userCounts.excludingTest.all)} registered users (${formatNumber(userCounts.excludingTest.hosts)} hosts · ${formatNumber(userCounts.excludingTest.customers)} customers)${userCounts.testAccounts ? ` · ${formatNumber(userCounts.testAccounts)} test accounts not counted` : ""}`
              : "Loading users…"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onOpenCreateHost}
            className="h-10 rounded-lg bg-[#0A1628] px-4 text-[13px] font-semibold text-white hover:bg-[#0A1628]/90"
          >
            + Create Host Account
          </button>

          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B7280]" />
            <input
              value={userQuery}
              onChange={(event) => setUserQuery(event.target.value)}
              placeholder="Search users..."
              className="h-10 w-[280px] rounded-lg border border-[#E5E7EB] bg-white pl-8 pr-3 text-[13px] outline-none focus:border-[#0A1628]"
            />
          </div>

          <select
            value={roleFilter}
            onChange={(event) => setRoleFilter(event.target.value)}
            className="h-10 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[13px] outline-none focus:border-[#0A1628]"
          >
            <option>All Roles</option>
            <option>Customer</option>
            <option>Host</option>
            <option>Admin</option>
          </select>

          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            className="h-10 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[13px] outline-none focus:border-[#0A1628]"
          >
            <option>All Status</option>
            <option>Active</option>
            <option>Suspended</option>
            <option>Unverified</option>
            <option>Pending Verification</option>
          </select>
        </div>
      </div>

      <div className="mb-5 flex flex-wrap items-center gap-2">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveUserTab(tab.key)}
            className={`rounded-full px-4 py-2 text-[13px] font-medium transition ${
              activeUserTab === tab.key
                ? "bg-[#0A1628] text-white"
                : "border border-[#E5E7EB] bg-white text-[#111827]"
            }`}
          >
            {tab.label}
          </button>
        ))}
        <label className="ml-auto flex items-center gap-2 text-[13px] text-[#374151]">
          <input
            type="checkbox"
            checked={showTestAccounts}
            onChange={(event) => setShowTestAccounts(event.target.checked)}
          />
          Show test and internal accounts
        </label>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white">
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-[#E5E7EB] bg-[#F8F6F0]">
                {["User", "Role", "Status", "Email", "Joined", "Verification", "Actions"].map(
                  (heading) => (
                    <th
                      key={heading}
                      className="px-4 py-3 text-left text-[11px] font-bold uppercase tracking-[0.08em] text-[#6B7280]"
                    >
                      {heading}
                    </th>
                  )
                )}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 5 }, (_, index) => (
                  <tr key={`user-skeleton-${index}`} className="border-b border-[#F3F4F6]">
                    {Array.from({ length: 7 }, (_, cellIndex) => (
                      <td key={cellIndex} className="px-4 py-3.5">
                        <div className="h-4 w-full rounded-full bg-[#F3F4F6]" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-[14px] text-[#6B7280]">
                    No data yet
                  </td>
                </tr>
              ) : (
                users.map((user, index) => (
                <motion.tr
                  key={user._id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: index * 0.04 }}
                  className="border-b border-[#F3F4F6] transition hover:bg-[#FAFAFA]"
                >
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-3">
                      <img src={user.profileImage || DEFAULT_AVATAR} alt={getUserDisplayName(user)} className="h-9 w-9 rounded-full object-cover" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="truncate text-[13px] font-semibold text-[#0A1628]">{getUserDisplayName(user)}</p>
                          {user.isVerified ? <UserCheck size={12} className="text-[#305CDE]" /> : null}
                          <AccountFlags user={user} />
                          {user.isBanned ? (
                            <span className="rounded-full bg-[rgba(220,38,38,0.08)] px-2 py-0.5 text-[10px] font-semibold text-[#DC2626]">
                              Banned
                            </span>
                          ) : null}
                        </div>
                        <p className="truncate text-[12px] text-[#6B7280]">{user.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <span
                      className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                        getUserRole(user) === "customer"
                          ? "bg-[rgba(10,22,40,0.06)] text-[#0A1628]"
                          : getUserRole(user) === "host"
                          ? "bg-[rgba(48,92,222,0.12)] text-[#254FC7]"
                          : "bg-[rgba(239,68,68,0.1)] text-[#DC2626]"
                      }`}
                    >
                      {getUserRole(user) === "admin" ? "Admin" : getUserRole(user) === "host" ? "Host" : "Customer"}
                    </span>
                  </td>
                  <td className="px-4 py-3.5">
                    <StatusPill status={getUserStatus(user)} type="userStatus" />
                  </td>
                  <td className="px-4 py-3.5 text-[13px] text-[#374151]">{user.email}</td>
                  <td className="px-4 py-3.5 text-[13px] text-[#6B7280]">{formatDate(user.createdAt)}</td>
                  <td className="px-4 py-3.5 text-[12px] text-[#374151]">{user.isVerified ? "Verified" : "Unverified"}</td>
                  <td className="relative px-4 py-3.5">
                    <button
                      type="button"
                      aria-label="More actions"
                      onClick={() => setOpenUserMenuId((current) => (current === user._id ? null : user._id))}
                      className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E5E7EB] text-[#6B7280] transition hover:bg-[#0A1628] hover:text-white"
                    >
                      <MoreHorizontal size={16} />
                    </button>
                    <AnimatePresence>
                      {openUserMenuId === user._id ? (
                        <UserMenu
                          user={user}
                          onClose={() => setOpenUserMenuId(null)}
                          onVerify={onVerifyUser}
                          onSuspend={onSuspendUser}
                          onResetPassword={onResetPasswordUser}
                          onDelete={onDeleteUser}
                          onImpersonate={onImpersonateUser}
                          onRequestAccess={onRequestAccessUser}
                          onEdit={onEditUser}
                          onViewDetail={onViewUserDetail}
                          onFlag={onFlagUser}
                        />
                      ) : null}
                    </AnimatePresence>
                  </td>
                </motion.tr>
              ))
              )}
            </tbody>
          </table>
        </div>

        <div className="space-y-3 p-4 md:hidden">
          {loading ? (
            Array.from({ length: 4 }, (_, index) => (
              <div key={`user-mobile-skeleton-${index}`} className="rounded-xl border border-[#E5E7EB] bg-white p-4">
                <div className="h-4 w-32 rounded-full bg-[#F3F4F6]" />
                <div className="mt-3 h-3 w-40 rounded-full bg-[#F3F4F6]" />
                <div className="mt-3 h-8 w-full rounded-lg bg-[#F3F4F6]" />
              </div>
            ))
          ) : users.length === 0 ? (
            <div className="rounded-xl border border-[#E5E7EB] bg-white p-6 text-center text-[14px] text-[#6B7280]">
              No data yet
            </div>
          ) : (
            users.map((user, index) => (
            <motion.div
              key={user._id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.04 }}
              className="rounded-xl border border-[#E5E7EB] bg-white p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <img src={user.profileImage || DEFAULT_AVATAR} alt={getUserDisplayName(user)} className="h-10 w-10 rounded-full object-cover" />
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-semibold text-[#0A1628]">{getUserDisplayName(user)}</p>
                    <p className="truncate text-[12px] text-[#6B7280]">{user.email}</p>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="More actions"
                  className="min-h-[44px] min-w-[44px] rounded-full border border-[#E5E7EB] text-[#6B7280]"
                >
                  <MoreHorizontal size={16} className="mx-auto" />
                </button>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <span
                  className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                    getUserRole(user) === "customer"
                      ? "bg-[rgba(10,22,40,0.06)] text-[#0A1628]"
                      : getUserRole(user) === "host"
                      ? "bg-[rgba(48,92,222,0.12)] text-[#254FC7]"
                      : "bg-[rgba(239,68,68,0.1)] text-[#DC2626]"
                  }`}
                >
                  {getUserRole(user) === "admin" ? "Admin" : getUserRole(user) === "host" ? "Host" : "Customer"}
                </span>
                <StatusPill status={getUserStatus(user)} type="userStatus" />
                <AccountFlags user={user} />
                {user.isBanned ? (
                  <span className="rounded-full bg-[rgba(220,38,38,0.08)] px-2.5 py-1 text-[11px] font-semibold text-[#DC2626]">
                    Banned
                  </span>
                ) : null}
              </div>
              <p className="mt-3 text-[12px] text-[#374151]">{user.isVerified ? "Verified" : "Unverified"}</p>
              <p className="mt-1 text-[12px] text-[#6B7280]">{formatDate(user.createdAt)}</p>
              <button
                type="button"
                className="mt-4 min-h-[44px] rounded-lg border border-[#E5E7EB] bg-white px-4 text-[13px] font-medium text-[#111827]"
              >
                View Actions
              </button>
            </motion.div>
          ))
          )}
        </div>

        <div className="flex flex-col gap-3 border-t border-[#E5E7EB] px-4 py-4 md:flex-row md:items-center md:justify-between">
          <p className="text-[13px] text-[#6B7280]">
            Page {usersPage} of {usersTotalPages} — {formatNumber(usersTotal)} {usersTotal === 1 ? "user" : "users"}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={usersPage <= 1}
              onClick={() => onUsersPageChange(usersPage - 1)}
              className="h-10 rounded-lg border border-[#E5E7EB] bg-white px-4 text-[14px] text-[#111827] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Prev
            </button>
            <button
              type="button"
              disabled={usersPage >= usersTotalPages}
              onClick={() => onUsersPageChange(usersPage + 1)}
              className="h-10 rounded-lg border border-[#E5E7EB] bg-white px-4 text-[14px] text-[#111827] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

const hasPhotos = (listing) => Boolean(listing.images?.length || listing.coverImage);

// A price is set but the host hasn't said whether it includes VAT (section 1:
// pricing.vat.<unit>). Older listings have no VAT settings at all.
const VAT_PRICE_KEYS = { hourly: ["hourly", "hourlyPrice"], daily: ["daily", "weekdayPrice"], weekly: ["weekly"], monthly: ["monthly"] };
const vatNotSet = (listing) =>
  Object.entries(VAT_PRICE_KEYS).some(
    ([unit, keys]) => keys.some((key) => Number(listing.pricing?.[key]) > 0) && !listing.pricing?.vat?.[unit]
  );

// Listings CSV export: one row per listing, from the admin list payload.
const VAT_STATUS_LABEL = { includes: "Includes VAT", excludes: "Excludes VAT", none: "No VAT" };
const LISTING_CSV_HEADER = ["Title", "Host", "City", "Category", "Status", "Hourly", "Daily", "Weekly", "Monthly", "VAT status", "Created"];
const listingCsvRow = (listing) => {
  const price = (keys) => keys.map((key) => Number(listing.pricing?.[key])).find((value) => value > 0) ?? "";
  const vatStatuses = [...new Set(Object.values(listing.pricing?.vat || {}).map((tax) => VAT_STATUS_LABEL[tax?.status]).filter(Boolean))];
  return [
    listing.title,
    hostPublicName(listing.host),
    listing.location?.city,
    listing.category?.name,
    getListingStatus(listing),
    price(VAT_PRICE_KEYS.hourly),
    price(VAT_PRICE_KEYS.daily),
    price(VAT_PRICE_KEYS.weekly),
    price(VAT_PRICE_KEYS.monthly),
    vatNotSet(listing) ? "Not set" : vatStatuses.join("; "),
    formatDate(listing.createdAt),
  ];
};
// Category filter, matched on the listing's main category or any of its categories.
const inListingCategory = (listing, categoryId) =>
  !categoryId ||
  (listing.category?._id || listing.category) === categoryId ||
  (listing.categories || []).some((category) => (category?._id || category) === categoryId);

// "Name · email", or just the email when the account has no name yet.
const personLine = (user) => {
  if (!user) return "—";
  const name = getUserDisplayName(user);
  return user.email && name !== user.email ? `${name} · ${user.email}` : name;
};

const LISTING_STATUS_TABS = [
  // Drafts live in their own list (saved in the wizard, not yet published), so
  // "All listings" is every published listing; the Draft tab shows the rest.
  { key: "all", label: "All listings", hint: "Every published listing: active, inactive and pending. Saved drafts are in the Draft tab." },
  { key: "active", label: "Active" },
  { key: "draft", label: "Draft", hint: "Listings saved but not published yet. Open one to edit or finish it." },
  { key: "inactive", label: "Inactive" },
  { key: "pending", label: "Pending review" },
];

// Listing drafts (saved in the wizard, never published), oldest first. Admin
// can open one in full -- photos included -- and delete it.
function AdminDraftsPanel({ showTest, onToast, onChanged, autoOpenId, onAutoOpened }) {
  const [drafts, setDrafts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [openDraft, setOpenDraft] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const token = getAdminToken();
      const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/drafts?page=${page}&limit=50${showTest ? "" : "&excludeTest=true"}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        const lastPage = Math.max(1, data.pages || 1);
        if (page > lastPage) {
          setPage(lastPage);
          return;
        }
        setDrafts(data.drafts || []);
        setPages(lastPage);
        setTotal(data.total || 0);
      }
    } finally {
      setLoading(false);
    }
  }, [showTest, page]);

  useEffect(() => {
    setPage(1);
  }, [showTest]);

  useEffect(() => {
    load();
  }, [load]);

  const open = async (draft) => {
    const token = getAdminToken();
    const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/drafts/${draft._id}`, { headers: { Authorization: `Bearer ${token}` } });
    if (res.ok) setOpenDraft((await res.json()).draft);
    else onToast("Couldn't open this draft");
  };

  const remove = async (draft) => {
    if (!window.confirm(`Delete the draft "${draft.title}" by ${personLine(draft.host)}? The host stops getting "finish your listing" emails for it. This can't be undone.`)) return;
    const token = getAdminToken();
    const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/drafts/${draft._id}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) return onToast("Couldn't delete the draft");
    onToast("Draft deleted");
    setOpenDraft(null);
    load();
    onChanged?.();
  };

  // Opened from a draft row in "All listings".
  useEffect(() => {
    if (!autoOpenId) return;
    open({ _id: autoOpenId });
    onAutoOpened?.();
    // Runs once per draft id; open/onAutoOpened are not needed as triggers.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOpenId]);

  const form = openDraft?.formData || {};
  const images = (form.images || []).filter((image) => typeof image === "string" && image);
  const prices = Object.entries(form.pricing || {}).filter(([, option]) => option?.enabled && option.price);

  // Edit mode: admin corrects the fields the server allows (PUT /admin/drafts/:id).
  // Prices, dates and the wizard step stay as the host saved them.
  const [edit, setEdit] = useState(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [editError, setEditError] = useState("");

  const closeModal = () => {
    if (edit && !window.confirm("Discard your changes to this draft?")) return;
    setEdit(null);
    setEditError("");
    setOpenDraft(null);
  };

  const startEdit = () => {
    setEditError("");
    setEdit({
      title: openDraft.title || form.title || "",
      description: form.description || "",
      address: form.address || "",
      city: form.city || "",
      postcode: form.postcode || "",
      capacity: form.capacity ?? "",
      images: [...images],
    });
  };

  const uploadPhoto = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploading(true);
    setEditError("");
    try {
      const token = getAdminToken();
      const body = new FormData();
      body.append("file", file);
      const res = await fetch(`${import.meta.env.VITE_API_URL}/upload`, { method: "POST", headers: { Authorization: `Bearer ${token}` }, body });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) throw new Error(data.error || "Couldn't upload the photo");
      setEdit((current) => ({ ...current, images: [...current.images, data.url] }));
    } catch (err) {
      setEditError(err.message || "Couldn't upload the photo");
    } finally {
      setUploading(false);
    }
  };

  const saveEdit = async () => {
    if (!edit.title.trim()) return setEditError("The title can't be empty.");
    setSaving(true);
    setEditError("");
    try {
      const token = getAdminToken();
      const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/drafts/${openDraft._id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          title: edit.title,
          description: edit.description,
          address: edit.address,
          city: edit.city,
          postcode: edit.postcode,
          capacity: edit.capacity === "" ? 0 : edit.capacity,
          images: edit.images,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Couldn't save the draft");
      setOpenDraft((current) => ({ ...current, ...data.draft, host: current.host, createdBy: current.createdBy }));
      setEdit(null);
      onToast("Draft saved");
      load();
    } catch (err) {
      setEditError(err.message || "Couldn't save the draft");
    } finally {
      setSaving(false);
    }
  };

  const fieldStyle = { width: "100%", border: "1px solid #E5E7EB", borderRadius: 8, padding: "8px 10px", fontSize: 14, color: "#0A1628", boxSizing: "border-box" };
  const labelStyle = { display: "block", fontSize: 12, fontWeight: 700, color: "#6B7280", margin: "10px 0 4px" };

  // What the host's wizard would still ask for before this can be published
  // (mirrors publishIssues in CreateSpace.jsx, plus the steps that block Continue).
  const missing = (() => {
    if (!openDraft) return [];
    const items = [];
    const isBuilding = form.listingType === "building";
    const isRoom = form.listingType === "unit";
    if (!form.category) items.push("Category");
    if (!form.city || !form.country) items.push("Location");
    if (!String(form.title || openDraft.title || "").trim()) items.push("Title");
    if (!String(form.description || "").trim()) items.push("Description");
    if (!isRoom && images.length === 0) items.push("At least one photo");
    if (!isBuilding) {
      const enabled = Object.values(form.pricing || {}).filter((option) => option?.enabled && option.price);
      if (enabled.length === 0) items.push("At least one price");
      else if (enabled.some((option) => !option.vatStatus)) items.push("VAT status for each price");
    }
    if (!(form.availabilityDays || []).length) items.push("Opening days");
    return items;
  })();

  // Full editor = the host's own wizard, run on the host's behalf (needs the
  // server's act-as-host support; the listing is published in the host's name).
  const openFullEditor = () => {
    const host = openDraft.host || {};
    if (!host._id) return onToast("This draft has no host account");
    window.location.assign(`/create-space?forHost=${host._id}&hostName=${encodeURIComponent(personLine(host))}&draft=${openDraft._id}`);
  };

  // "New draft for a customer": pick a customer, then build in their wizard.
  const [pickOpen, setPickOpen] = useState(false);
  const [pickQuery, setPickQuery] = useState("");
  const [pickResults, setPickResults] = useState([]);
  const [pickLoading, setPickLoading] = useState(false);
  useEffect(() => {
    if (!pickOpen || pickQuery.trim().length < 2) {
      setPickResults([]);
      return undefined;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      setPickLoading(true);
      try {
        const token = getAdminToken();
        const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/users?q=${encodeURIComponent(pickQuery.trim())}&limit=8`, { headers: { Authorization: `Bearer ${token}` } });
        const data = await res.json().catch(() => ({}));
        if (!cancelled) setPickResults(res.ok ? data.users || [] : []);
      } finally {
        if (!cancelled) setPickLoading(false);
      }
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [pickOpen, pickQuery]);

  return (
    <div className="p-4">
      <div className="mb-3 flex justify-end">
        <button type="button" onClick={() => { setPickQuery(""); setPickOpen(true); }} className="rounded-lg bg-[#0A1628] px-4 py-2 text-[13px] font-semibold text-white">
          New draft for a customer
        </button>
      </div>
      {loading ? (
        <p className="py-8 text-center text-[14px] text-[#6B7280]">Loading drafts...</p>
      ) : drafts.length === 0 ? (
        <p className="py-8 text-center text-[14px] text-[#6B7280]">No drafts</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-[#E5E7EB] bg-[#F8F6F0]">
                {["Draft", "Host account", "Created by", "Step", "Last saved", "Actions"].map((heading) => (
                  <th key={heading} className="px-4 py-3 text-left text-[11px] font-bold uppercase tracking-[0.08em] text-[#6B7280]">
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {drafts.map((draft) => (
                <tr key={draft._id} className="border-b border-[#F3F4F6]">
                  <td className="px-4 py-3 font-semibold text-[#0A1628]">{draft.title}</td>
                  <td className="px-4 py-3 text-[#374151]">{personLine(draft.host)}</td>
                  <td className="px-4 py-3 text-[#374151]">{personLine(draft.createdBy || draft.host)}</td>
                  <td className="px-4 py-3 text-[#374151]">{draft.step} of 14</td>
                  <td className="px-4 py-3 text-[#6B7280]">{formatDate(draft.updatedAt)}</td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2">
                      <button type="button" onClick={() => open(draft)} className="rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-[12px] font-medium text-[#111827]">
                        Open
                      </button>
                      <button type="button" onClick={() => remove(draft)} className="rounded-lg border border-[#FCA5A5] bg-white px-3 py-2 text-[12px] font-medium text-[#DC2626]">
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="mt-4 flex items-center justify-between gap-3 text-[13px] text-[#6B7280]">
        <p>Page {page} of {pages} · {formatNumber(total)} drafts</p>
        <div className="flex gap-2">
          <button type="button" onClick={() => setPage((current) => current - 1)} disabled={loading || page <= 1} className="rounded-lg border border-[#E5E7EB] px-3 py-2 disabled:opacity-40">Prev</button>
          <button type="button" onClick={() => setPage((current) => current + 1)} disabled={loading || page >= pages} className="rounded-lg border border-[#E5E7EB] px-3 py-2 disabled:opacity-40">Next</button>
        </div>
      </div>

      <Modal isOpen={pickOpen} onClose={() => setPickOpen(false)}>
        <div style={{ maxHeight: "75vh", overflowY: "auto" }}>
          <h3 style={{ fontSize: 18, fontWeight: 800, color: "#0A1628", margin: "0 0 4px" }}>New draft for a customer</h3>
          <p style={{ fontSize: 13, color: "#6B7280", margin: "0 0 12px" }}>
            Find the customer's account. You'll build the listing in their wizard; it is saved to their account as a draft, and you can publish it for them when everything is filled in.
          </p>
          <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#6B7280", marginBottom: 4 }} htmlFor="draft-pick-search">Name or email</label>
          <input id="draft-pick-search" style={{ width: "100%", border: "1px solid #E5E7EB", borderRadius: 8, padding: "8px 10px", fontSize: 14, boxSizing: "border-box" }} value={pickQuery} onChange={(e) => setPickQuery(e.target.value)} placeholder="At least 2 letters" autoFocus />
          {pickLoading && <p style={{ fontSize: 13, color: "#6B7280", margin: "10px 0 0" }}>Searching...</p>}
          {!pickLoading && pickQuery.trim().length >= 2 && pickResults.length === 0 && <p style={{ fontSize: 13, color: "#6B7280", margin: "10px 0 0" }}>No matching accounts.</p>}
          <div style={{ marginTop: 10 }}>
            {pickResults.map((user) => (
              <div key={user._id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, padding: "8px 0", borderBottom: "1px solid #F3F4F6" }}>
                <div style={{ minWidth: 0 }}>
                  <p style={{ fontSize: 14, fontWeight: 600, color: "#0A1628", margin: 0 }}>{personLine(user)}</p>
                  <p style={{ fontSize: 12, color: "#6B7280", margin: 0, overflow: "hidden", textOverflow: "ellipsis" }}>{user.email}{user.isHost ? " · host" : ""}</p>
                </div>
                <button
                  type="button"
                  onClick={() => window.location.assign(`/create-space?forHost=${user._id}&hostName=${encodeURIComponent(personLine(user))}`)}
                  style={{ border: "1px solid #0A1628", background: "#0A1628", color: "#fff", borderRadius: 8, padding: "6px 12px", fontSize: 12, fontWeight: 600, cursor: "pointer", whiteSpace: "nowrap" }}
                >
                  Start
                </button>
              </div>
            ))}
          </div>
        </div>
      </Modal>

      <Modal isOpen={!!openDraft} onClose={closeModal}>
        {openDraft && edit && (
          <div style={{ maxHeight: "75vh", overflowY: "auto" }}>
            <h3 style={{ fontSize: 18, fontWeight: 800, color: "#0A1628", margin: "0 0 4px" }}>Edit draft</h3>
            <p style={{ fontSize: 13, color: "#6B7280", margin: "0 0 8px" }}>
              Host {personLine(openDraft.host)}. Prices, dates and the wizard step stay as the host saved them. Nothing is published.
            </p>
            <label style={labelStyle} htmlFor="draft-edit-title">Title</label>
            <input id="draft-edit-title" style={fieldStyle} value={edit.title} maxLength={150} onChange={(e) => setEdit({ ...edit, title: e.target.value })} />
            <label style={labelStyle} htmlFor="draft-edit-description">Description</label>
            <textarea id="draft-edit-description" style={{ ...fieldStyle, minHeight: 110 }} value={edit.description} maxLength={5000} onChange={(e) => setEdit({ ...edit, description: e.target.value })} />
            <label style={labelStyle} htmlFor="draft-edit-address">Address</label>
            <input id="draft-edit-address" style={fieldStyle} value={edit.address} maxLength={300} onChange={(e) => setEdit({ ...edit, address: e.target.value })} />
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
              <div>
                <label style={labelStyle} htmlFor="draft-edit-city">City</label>
                <input id="draft-edit-city" style={fieldStyle} value={edit.city} maxLength={100} onChange={(e) => setEdit({ ...edit, city: e.target.value })} />
              </div>
              <div>
                <label style={labelStyle} htmlFor="draft-edit-postcode">Postcode</label>
                <input id="draft-edit-postcode" style={fieldStyle} value={edit.postcode} maxLength={20} onChange={(e) => setEdit({ ...edit, postcode: e.target.value })} />
              </div>
              <div>
                <label style={labelStyle} htmlFor="draft-edit-capacity">Capacity</label>
                <input id="draft-edit-capacity" type="number" min="0" style={fieldStyle} value={edit.capacity} onChange={(e) => setEdit({ ...edit, capacity: e.target.value })} />
              </div>
            </div>
            <p style={labelStyle}>Photos ({edit.images.length})</p>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(110px, 1fr))", gap: 8 }}>
              {edit.images.map((src) => (
                <div key={src} style={{ position: "relative" }}>
                  <img src={src} alt="" style={{ width: "100%", height: 80, objectFit: "cover", borderRadius: 8 }} />
                  <button
                    type="button"
                    aria-label="Remove this photo"
                    onClick={() => setEdit({ ...edit, images: edit.images.filter((image) => image !== src) })}
                    style={{ position: "absolute", top: 4, right: 4, width: 24, height: 24, borderRadius: 12, border: "none", background: "rgba(10,22,40,0.8)", color: "#fff", fontSize: 14, cursor: "pointer", lineHeight: 1 }}
                  >
                    ×
                  </button>
                </div>
              ))}
              <label style={{ display: "flex", alignItems: "center", justifyContent: "center", height: 80, border: "1px dashed #D1D5DB", borderRadius: 8, fontSize: 12, color: "#6B7280", cursor: uploading ? "not-allowed" : "pointer", textAlign: "center" }}>
                {uploading ? "Uploading..." : "+ Add photo"}
                <input type="file" accept="image/*" onChange={uploadPhoto} disabled={uploading} style={{ display: "none" }} />
              </label>
            </div>
            {editError && <p role="alert" style={{ fontSize: 13, color: "#DC2626", margin: "12px 0 0" }}>{editError}</p>}
            <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
              <button type="button" onClick={saveEdit} disabled={saving || uploading} style={{ background: "#0A1628", color: "#fff", border: "none", borderRadius: 10, padding: "9px 16px", fontSize: 13, fontWeight: 600, cursor: saving || uploading ? "not-allowed" : "pointer", opacity: saving || uploading ? 0.6 : 1 }}>
                {saving ? "Saving..." : "Save changes"}
              </button>
              <button type="button" onClick={() => { setEdit(null); setEditError(""); }} disabled={saving} style={{ background: "#fff", color: "#111827", border: "1px solid #E5E7EB", borderRadius: 10, padding: "9px 16px", fontSize: 13, fontWeight: 600, cursor: "pointer" }}>
                Cancel
              </button>
            </div>
          </div>
        )}
        {openDraft && !edit && (
          <div style={{ maxHeight: "75vh", overflowY: "auto" }}>
            <h3 style={{ fontSize: 18, fontWeight: 800, color: "#0A1628", margin: "0 0 4px" }}>{openDraft.title}</h3>
            <p style={{ fontSize: 13, color: "#6B7280", margin: "0 0 16px" }}>
              Draft · step {openDraft.step} of 14 · host {personLine(openDraft.host)} · created by {personLine(openDraft.createdBy || openDraft.host)}
            </p>
            {images.length > 0 ? (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(120px, 1fr))", gap: 8, marginBottom: 16 }}>
                {images.map((src) => (
                  <a key={src} href={src} target="_blank" rel="noreferrer">
                    <img src={src} alt="" style={{ width: "100%", height: 90, objectFit: "cover", borderRadius: 8 }} />
                  </a>
                ))}
              </div>
            ) : (
              <p style={{ fontSize: 13, color: "#B45309", marginBottom: 16 }}>No photos uploaded yet.</p>
            )}
            {[
              ["Location", [form.locationName, form.address, form.city, form.postcode, form.country].filter(Boolean).join(", ")],
              ["Description", form.description],
              ["Prices", prices.map(([key, option]) => `${key}: £${option.price}${option.vatStatus ? ` (${option.vatStatus} VAT)` : ""}`).join(" · ")],
              ["Capacity", form.capacity],
              ["Open days", (form.availabilityDays || []).join(", ")],
            ]
              .filter(([, value]) => value)
              .map(([label, value]) => (
                <div key={label} style={{ marginBottom: 10 }}>
                  <p style={{ fontSize: 12, fontWeight: 700, color: "#6B7280", margin: 0 }}>{label}</p>
                  <p style={{ fontSize: 14, color: "#0A1628", margin: "2px 0 0", whiteSpace: "pre-wrap" }}>{String(value)}</p>
                </div>
              ))}
            {missing.length > 0 ? (
              <p style={{ fontSize: 13, color: "#92400E", background: "#FFFBEB", border: "1px solid #FDE68A", borderRadius: 8, padding: "8px 10px", margin: "8px 0" }}>
                Still missing to publish: {missing.join(", ")}.
              </p>
            ) : (
              <p style={{ fontSize: 13, color: "#166534", background: "#F0FDF4", border: "1px solid #BBF7D0", borderRadius: 8, padding: "8px 10px", margin: "8px 0" }}>
                Everything needed to publish is filled in.
              </p>
            )}
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 12 }}>
              <button
                type="button"
                onClick={openFullEditor}
                style={{ border: "1px solid #305CDE", color: "#fff", background: "#305CDE", borderRadius: 10, padding: "8px 14px", fontSize: 13, fontWeight: 600, cursor: "pointer" }}
              >
                Open full editor
              </button>
              <button
                type="button"
                onClick={startEdit}
                style={{ border: "1px solid #0A1628", color: "#fff", background: "#0A1628", borderRadius: 10, padding: "8px 14px", fontSize: 13, fontWeight: 600, cursor: "pointer" }}
              >
                Quick edit
              </button>
              <button
                type="button"
                onClick={() => remove(openDraft)}
                style={{ border: "1px solid #FCA5A5", color: "#DC2626", background: "#fff", borderRadius: 10, padding: "8px 14px", fontSize: 13, fontWeight: 600, cursor: "pointer" }}
              >
                Delete draft
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

// A listing's photo in the table: a neat grey tile when it has none or the
// image fails to load (a broken image used to spill its alt text over the title).
function ListingThumb({ src, className }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <div className={`${className} flex shrink-0 items-center justify-center bg-[#F3F4F6] text-[#9CA3AF]`}>
        <Building2 size={16} />
      </div>
    );
  }
  return <img src={src} alt="" className={`${className} shrink-0`} onError={() => setFailed(true)} />;
}

function ListingsSection({
  listings,
  locationOptions,
  locationFilter, setLocationFilter,
  typeFilter, setTypeFilter,
  draftRows = [],
  noPhotosOnly, setNoPhotosOnly,
  vatNotSetOnly, setVatNotSetOnly,
  categoryFilter, setCategoryFilter,
  onExportCsv,
  loading,
  moderationQueue,
  setModerationQueue,
  listingQueueFilter,
  setListingQueueFilter,
  reviewOpenId,
  setReviewOpenId,
  rejectionState,
  setRejectionState,
  onToast,
  listingsPage,
  listingsTotalPages,
  onListingsPageChange,
  onRefresh,
  highlightListingId,
  listingStatus,
  onListingStatusChange,
  listingCounts,
  showTestListings,
  setShowTestListings,
  onShowHost,
}) {
  const [selectedListing, setSelectedListing] = useState(null);
  const [editingListingId, setEditingListingId] = useState(null);
  // Buildings opened in the table to show their rooms. roomsVersion reloads
  // them after an edit.
  const [openBuildings, setOpenBuildings] = useState([]);
  const [roomsVersion, setRoomsVersion] = useState(0);
  const toggleRooms = (id) => setOpenBuildings((open) => (open.includes(id) ? open.filter((other) => other !== id) : [...open, id]));
  const roomsToggle = (listing) =>
    listing.listingType === "building" ? (
      <button
        type="button"
        aria-expanded={openBuildings.includes(listing._id)}
        onClick={() => toggleRooms(listing._id)}
        className="mt-1.5 inline-flex items-center gap-1 rounded-lg border border-[#C7D2FE] bg-[#EEF2FF] px-2.5 py-1.5 text-[12px] font-semibold text-[#1E40AF] hover:border-[#305CDE]"
      >
        <ChevronDown size={14} className={openBuildings.includes(listing._id) ? "rotate-180" : ""} />
        {listing.roomCount == null ? "Rooms" : `${listing.roomCount} ${listing.roomCount === 1 ? "room" : "rooms"}`}
      </button>
    ) : null;
  const buildingRooms = (listing) =>
    listing.listingType === "building" && openBuildings.includes(listing._id) ? (
      <BuildingRooms building={listing} version={roomsVersion} onEditRoom={setEditingListingId} onOpenDraft={(id) => onOpenDraft(id)} />
    ) : null;
  const hostButton = (listing) =>
    listing.host?.email ? (
      <button
        type="button"
        onClick={() => onShowHost(listing.host.email)}
        title="Show everything from this host"
        className="break-all text-left text-[12px] text-[#305CDE] hover:underline"
      >
        {listing.host.email}
      </button>
    ) : null;

  // Deep-linked from the "new listing" admin email -- scroll straight to
  // the specific pending listing instead of leaving the admin to search a
  // Pending Review queue that can hold up to 50 entries.
  useEffect(() => {
    if (!highlightListingId) return;
    const el = document.getElementById(`pending-review-${highlightListingId}`);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    el.style.transition = "background-color 0.3s ease";
    el.style.backgroundColor = "#FEF3C7";
    const timer = setTimeout(() => {
      el.style.backgroundColor = "";
    }, 2500);
    return () => clearTimeout(timer);
  }, [highlightListingId, moderationQueue]);
  const [showReorder, setShowReorder] = useState(false);

  const filteredQueue = moderationQueue.filter((listing) => {
    if (listingQueueFilter === "flagged") return listing.flags.length > 0;
    if (listingQueueFilter === "new_host") return listing.flags.includes("new_host");
    return true;
  });

  // The server may not filter by category yet, so the page is filtered here too.
  const filteredListings = listings.filter((listing) => inListingCategory(listing, categoryFilter));
  // "All listings" also shows saved drafts (they live in a separate list), at
  // the top of the first page.
  const displayListings = listingStatus === "all" && listingsPage === 1 ? [...draftRows, ...filteredListings] : filteredListings;
  // "Open draft" on a draft row jumps to the Draft tab with that draft opened.
  const [autoOpenDraftId, setAutoOpenDraftId] = useState(null);
  const onOpenDraft = (draftId) => {
    setAutoOpenDraftId(draftId);
    onListingStatusChange("draft");
  };
  const [categoryOptions, setCategoryOptions] = useState([]);
  const [exporting, setExporting] = useState(false);
  useEffect(() => {
    fetch(`${import.meta.env.VITE_API_URL}/admin/categories`, {
      headers: { Authorization: `Bearer ${getAdminToken()}` },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => setCategoryOptions(data?.categories || []))
      .catch(() => {});
  }, []);

  const removeQueueItem = (id) => {
    setModerationQueue((current) => current.filter((item) => item.id !== id));
    setReviewOpenId(null);
    setRejectionState({ id: null, reason: "" });
  };

  const patchProperty = async (id, body) => {
    const token = getAdminToken();
    const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/properties/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error("Request failed");
  };

  const handleApprove = async (id) => {
    try {
      await patchProperty(id, { isActive: true });
      removeQueueItem(id);
      onToast("Listing approved and published");
    } catch {
      onToast("Couldn't approve listing");
    }
  };

  const handleReject = async (id, reason) => {
    try {
      await patchProperty(id, { isActive: false, rejectionReason: reason });
      removeQueueItem(id);
      onToast("Listing rejected and removed from queue");
    } catch {
      onToast("Couldn't reject listing");
    }
  };

  return (
    <>
      <div className="mb-5 overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white">
        <div className="flex flex-col gap-4 border-b border-[#E5E7EB] px-5 py-5 md:flex-row md:items-center md:justify-between">
          <h3 className="text-[15px] font-bold text-[#0A1628]">Pending Review ({filteredQueue.length})</h3>

          <div className="flex flex-wrap gap-2">
            {[
              { key: "all", label: "All" },
              { key: "flagged", label: "Flagged" },
              { key: "new_host", label: "New Host" },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setListingQueueFilter(tab.key)}
                className={`rounded-full px-4 py-2 text-[13px] font-medium ${
                  listingQueueFilter === tab.key
                    ? "bg-[#0A1628] text-white"
                    : "border border-[#E5E7EB] bg-white text-[#111827]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <AnimatePresence initial={false}>
          {filteredQueue.map((listing) => (
            <motion.div
              key={listing.id}
              id={`pending-review-${listing.id}`}
              initial={{ opacity: 0, x: 0 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ x: -100, opacity: 0 }}
              className="border-b border-[#F3F4F6] px-5 py-4 last:border-b-0"
            >
              <div className="flex flex-col gap-4 xl:flex-row xl:items-center">
                <img src={listing.image} alt={listing.title} className="h-16 w-20 rounded-[10px] object-cover" />

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="text-[15px] font-bold text-[#0A1628]">{listing.title}</h4>
                    <span className="rounded-full bg-[rgba(10,22,40,0.06)] px-2.5 py-1 text-[11px] font-semibold text-[#0A1628]">
                      {listing.category}
                    </span>
                  </div>

                  <p className="mt-1 text-[13px] text-[#6B7280]">{listing.location}</p>

                  <div className="mt-2 flex flex-wrap items-center gap-2 text-[13px] text-[#374151]">
                    <span>
                      By <span className="font-semibold">{listing.host}</span>
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        listing.flags.includes("unverified_host") || listing.flags.includes("new_host")
                          ? "bg-[rgba(217,119,6,0.1)] text-[#D97706]"
                          : "bg-[rgba(22,163,74,0.1)] text-[#16A34A]"
                      }`}
                    >
                      {listing.flags.includes("unverified_host") || listing.flags.includes("new_host")
                        ? "Unverified"
                        : "Verified"}
                    </span>
                    <span className="text-[#6B7280]">submitted {listing.submittedAt}</span>
                  </div>

                  <p className="mt-2 text-[14px] font-semibold text-[#305CDE]">
                    {formatCurrency(listing.price)} / {listing.priceUnit}
                  </p>

                  {listing.flags.length ? (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {listing.flags.map((flag) => (
                        <span
                          key={flag}
                          className="rounded-md border border-[rgba(217,119,6,0.2)] bg-[rgba(217,119,6,0.1)] px-2 py-1 text-[10px] font-semibold text-[#D97706]"
                        >
                          {flag === "unverified_host" ? "Unverified Host" : "New Host"}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => window.open(`/property/${listing.id}`, "_blank")}
                    className="inline-flex items-center gap-1.5 rounded-lg border-[1.5px] border-[#E5E7EB] bg-white px-3.5 py-2 text-[13px] font-medium text-[#111827]"
                  >
                    <Eye size={14} />
                    Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingListingId(listing.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border-[1.5px] border-[#E5E7EB] bg-white px-3.5 py-2 text-[13px] font-medium text-[#111827]"
                  >
                    <Pencil size={14} />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApprove(listing.id)}
                    className="rounded-lg border border-[rgba(22,163,74,0.3)] bg-[rgba(22,163,74,0.1)] px-4 py-2 text-[13px] font-semibold text-[#16A34A] transition hover:bg-[#16A34A] hover:text-white"
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => setRejectionState({ id: listing.id, reason: "" })}
                    className="rounded-lg border border-[rgba(220,38,38,0.3)] bg-[rgba(220,38,38,0.08)] px-4 py-2 text-[13px] font-semibold text-[#DC2626] transition hover:bg-[#DC2626] hover:text-white"
                  >
                    Reject
                  </button>
                </div>
              </div>

              <AnimatePresence initial={false}>
                {rejectionState.id === listing.id ? (
                  <motion.div
                    initial={{ opacity: 0, height: 0, y: -8 }}
                    animate={{ opacity: 1, height: "auto", y: 0 }}
                    exit={{ opacity: 0, height: 0, y: -8 }}
                    className="overflow-hidden"
                  >
                    <div className="mt-4 rounded-xl border border-[#E5E7EB] bg-[#F8F6F0] p-4">
                      <label className="mb-2 block text-[12px] font-semibold text-[#0A1628]">
                        Rejection reason (optional)
                      </label>
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <input
                          value={rejectionState.reason}
                          onChange={(event) =>
                            setRejectionState({ id: listing.id, reason: event.target.value })
                          }
                          className="h-10 flex-1 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[13px] outline-none focus:border-[#0A1628]"
                        />
                        <button
                          type="button"
                          onClick={() => handleReject(listing.id, rejectionState.reason)}
                          className="rounded-lg bg-[#DC2626] px-4 py-2 text-[13px] font-semibold text-white"
                        >
                          Confirm Reject
                        </button>
                        <button
                          type="button"
                          onClick={() => setRejectionState({ id: null, reason: "" })}
                          className="rounded-lg border border-[#E5E7EB] bg-white px-4 py-2 text-[13px] text-[#6B7280]"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white">
        {/* Row 1: the status tabs. Row 2: the filters, which wrap instead of squeezing the tabs. */}
        <div className="border-b border-[#E5E7EB] px-5 py-4">
          <div className="flex flex-wrap gap-2">
            {LISTING_STATUS_TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                title={tab.hint}
                onClick={() => onListingStatusChange(tab.key)}
                className={`whitespace-nowrap rounded-full px-4 py-2 text-[13px] font-medium ${
                  listingStatus === tab.key ? "bg-[#0A1628] text-white" : "border border-[#E5E7EB] bg-white text-[#111827]"
                }`}
              >
                {tab.label}
                {listingCounts
                  ? ` (${formatNumber(tab.key === "all" ? (listingCounts.all ?? 0) + (listingCounts.draft ?? 0) : listingCounts[tab.key] ?? 0)})`
                  : ""}
              </button>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
            <button
              type="button"
              onClick={() => setShowReorder((v) => !v)}
              className="inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12px] font-semibold text-[#111827]"
            >
              <GripVertical size={14} />
              {showReorder ? "Done reordering" : "Reorder homepage"}
            </button>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              aria-label="Listing type"
              className="h-10 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[13px] text-[#111827] outline-none focus:border-[#0A1628]"
            >
              <option value="">All types</option>
              <option value="building">Buildings only</option>
              <option value="single">Single spaces only</option>
              <option value="room">Rooms (inside buildings)</option>
            </select>
            <select
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
              className="h-10 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[13px] text-[#111827] outline-none focus:border-[#0A1628]"
            >
              <option value="">All locations</option>
              {locationOptions.map((city) => (
                <option key={city} value={city}>{city}</option>
              ))}
            </select>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="h-10 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[13px] text-[#111827] outline-none focus:border-[#0A1628]"
            >
              <option value="">All categories</option>
              {categoryOptions.map((category) => (
                <option key={category._id} value={category._id}>{category.name}</option>
              ))}
            </select>
            <label className="flex h-10 items-center gap-2 whitespace-nowrap rounded-lg border border-[#E5E7EB] bg-white px-3 text-[13px] text-[#111827]">
              <input type="checkbox" checked={noPhotosOnly} onChange={(e) => setNoPhotosOnly(e.target.checked)} />
              No photos
            </label>
            <label className="flex h-10 items-center gap-2 whitespace-nowrap rounded-lg border border-[#E5E7EB] bg-white px-3 text-[13px] text-[#111827]">
              <input type="checkbox" checked={vatNotSetOnly} onChange={(e) => setVatNotSetOnly(e.target.checked)} />
              VAT status not set
            </label>
            <label className="flex h-10 items-center gap-2 whitespace-nowrap text-[13px] text-[#374151]">
              <input type="checkbox" checked={showTestListings} onChange={(e) => setShowTestListings(e.target.checked)} />
              Show test and internal accounts
            </label>
            {listingStatus !== "draft" && (
              <button
                type="button"
                disabled={exporting}
                onClick={async () => {
                  setExporting(true);
                  try {
                    await onExportCsv();
                  } catch {
                    onToast("Couldn't export listings. Please try again.");
                  } finally {
                    setExporting(false);
                  }
                }}
                className="inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12px] font-semibold text-[#111827] disabled:opacity-60"
              >
                <Download size={14} />
                {exporting ? "Exporting…" : "Export CSV"}
              </button>
            )}
          </div>
        </div>

        {showReorder ? <HomepageOrderPanel onToast={onToast} /> : null}

        {listingStatus === "draft" ? (
          <AdminDraftsPanel showTest={showTestListings} onToast={onToast} onChanged={onRefresh} autoOpenId={autoOpenDraftId} onAutoOpened={() => setAutoOpenDraftId(null)} />
        ) : (
        <>

        <div className="hidden overflow-x-auto md:block">
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-[#E5E7EB] bg-[#F8F6F0]">
                {["Listing", "City", "Host", "Status", "Created", "Price", "Actions"].map(
                  (heading) => (
                    <th
                      key={heading}
                      className="px-4 py-3 text-left text-[11px] font-bold uppercase tracking-[0.08em] text-[#6B7280]"
                    >
                      {heading}
                    </th>
                  )
                )}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 5 }, (_, index) => (
                  <tr key={`listing-skeleton-${index}`} className="border-b border-[#F3F4F6]">
                    {Array.from({ length: 7 }, (_, cellIndex) => (
                      <td key={cellIndex} className="px-4 py-3.5">
                        <div className="h-4 w-full rounded-full bg-[#F3F4F6]" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : displayListings.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-[14px] text-[#6B7280]">
                    {listings.length === 0 ? "No data yet" : "No listings match your search"}
                  </td>
                </tr>
              ) : (
                displayListings.map((listing, index) => (
                <Fragment key={listing._id}>
                <motion.tr
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: index * 0.04 }}
                  className="border-b border-[#F3F4F6] transition hover:bg-[#FAFAFA]"
                >
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-3">
                      <ListingThumb src={listing.coverImage} className="h-12 w-16 rounded-lg object-cover" />
                      <div className="min-w-0 max-w-[280px]">
                        <p className="truncate text-[13px] font-semibold text-[#0A1628]" title={listing.title}>{listing.title}</p>
                        <p className="flex flex-wrap gap-1">
                          {listing.listingType === "building" && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#0A1628] px-2 py-0.5 text-[10px] font-semibold text-white"><Building2 size={10} /> Building</span>
                          )}
                          {!hasPhotos(listing) && (
                            <span className="rounded-full bg-[rgba(217,119,6,0.12)] px-2 py-0.5 text-[10px] font-semibold text-[#B45309]">No photos</span>
                          )}
                          {vatNotSet(listing) && (
                            <span className="rounded-full bg-[rgba(217,119,6,0.12)] px-2 py-0.5 text-[10px] font-semibold text-[#B45309]">VAT status not set</span>
                          )}
                        </p>
                        <p className="truncate text-[12px] text-[#6B7280]">
                          {listing.location?.city || ""}
                          {listing.subcategory ? ` · ${listing.subcategory}` : ""}
                        </p>
                        {roomsToggle(listing)}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3.5 text-[13px] text-[#374151]">{listing.location?.city || ""}</td>
                  <td className="px-4 py-3.5 text-[13px] text-[#374151]">
                    <p className="font-medium">{getListingHostName(listing)}</p>
                    {hostButton(listing)}
                    <p className="text-[11px] text-[#6B7280]">Created by {personLine(listing.createdBy || listing.host)}</p>
                  </td>
                  <td className="px-4 py-3.5">
                    <StatusPill status={getListingStatus(listing)} type="listing" />
                  </td>
                  <td className="px-4 py-3.5 text-[13px] text-[#6B7280]">{formatDate(listing.createdAt)}</td>
                  <td className="px-4 py-3.5 text-[13px] font-semibold text-[#305CDE]">{getListingPriceLabel(listing)}</td>
                  <td className="px-4 py-3.5">
                    <div className="flex gap-2">
                      {listing.isDraft ? (
                        <button
                          type="button"
                          onClick={() => onOpenDraft?.(listing.draftId)}
                          className="whitespace-nowrap rounded-lg border border-[#305CDE] bg-white px-3 py-2 text-[12px] font-medium text-[#305CDE]"
                        >
                          Open draft
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => setSelectedListing(listing)}
                            className="rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-[12px] font-medium text-[#111827] cursor-pointer"
                          >
                            View
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingListingId(listing.slug || listing._id)}
                            className="rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-[12px] font-medium text-[#111827]"
                          >
                            Edit
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </motion.tr>
                {openBuildings.includes(listing._id) && listing.listingType === "building" ? (
                  <tr className="border-b border-[#E5E7EB] bg-[#F9FAFB]">
                    <td colSpan={7} className="py-2 pl-[92px] pr-4">{buildingRooms(listing)}</td>
                  </tr>
                ) : null}
                </Fragment>
              ))
              )}
            </tbody>
          </table>
        </div>

        <div className="space-y-3 p-4 md:hidden">
          {loading ? (
            Array.from({ length: 4 }, (_, index) => (
              <div key={`listing-mobile-skeleton-${index}`} className="rounded-xl border border-[#E5E7EB] bg-white p-4">
                <div className="h-4 w-36 rounded-full bg-[#F3F4F6]" />
                <div className="mt-3 h-3 w-28 rounded-full bg-[#F3F4F6]" />
                <div className="mt-3 h-8 w-full rounded-lg bg-[#F3F4F6]" />
              </div>
            ))
          ) : displayListings.length === 0 ? (
            <div className="rounded-xl border border-[#E5E7EB] bg-white p-6 text-center text-[14px] text-[#6B7280]">
              {listings.length === 0 ? "No data yet" : "No listings match your search"}
            </div>
          ) : (
            displayListings.map((listing, index) => (
              <motion.div
                key={listing._id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.04 }}
                className="rounded-xl border border-[#E5E7EB] bg-white p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="mt-1 break-words text-[13px] font-semibold text-[#0A1628]">
                      {listing.title}
                      {listing.listingType === "building" && (
                        <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-[#0A1628] px-2 py-0.5 align-middle text-[10px] font-semibold text-white"><Building2 size={10} /> Building</span>
                      )}
                      {vatNotSet(listing) && (
                        <span className="ml-2 rounded-full bg-[rgba(217,119,6,0.12)] px-2 py-0.5 text-[10px] font-semibold text-[#B45309]">VAT status not set</span>
                      )}
                    </p>
                    <p className="mt-1 text-[12px] text-[#6B7280]">{listing.location?.city || ""}</p>
                    {roomsToggle(listing)}
                  </div>
                  <StatusPill status={getListingStatus(listing)} type="listing" />
                </div>
                {buildingRooms(listing) ? <div className="mt-3 rounded-lg bg-[#F9FAFB] px-3 py-1">{buildingRooms(listing)}</div> : null}
                <p className="mt-3 text-[12px] text-[#374151]">
                  {getListingHostName(listing)} {hostButton(listing)}
                </p>
                <p className="mt-1 text-[11px] text-[#6B7280]">Created by {personLine(listing.createdBy || listing.host)}</p>
                <p className="mt-1 text-[12px] text-[#6B7280]">{formatDate(listing.createdAt)}</p>
                <div className="mt-4 flex gap-2">
                  {listing.isDraft ? (
                    <button
                      type="button"
                      onClick={() => onOpenDraft?.(listing.draftId)}
                      className="inline-flex rounded-lg border border-[#305CDE] bg-white px-3 py-2 text-[12px] font-medium text-[#305CDE]"
                    >
                      Open draft
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => setSelectedListing(listing)}
                        className="inline-flex rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-[12px] font-medium text-[#111827] cursor-pointer"
                      >
                        View
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingListingId(listing.slug || listing._id)}
                        className="inline-flex rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-[12px] font-medium text-[#111827]"
                      >
                        Edit
                      </button>
                    </>
                  )}
                </div>
              </motion.div>
            ))
          )}
        </div>

        <div className="flex flex-col gap-3 border-t border-[#E5E7EB] px-4 py-4 md:flex-row md:items-center md:justify-between">
          <p className="text-[13px] text-[#6B7280]">
            Page {listingsPage} of {listingsTotalPages}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={listingsPage <= 1}
              onClick={() => onListingsPageChange(listingsPage - 1)}
              className="h-10 rounded-lg border border-[#E5E7EB] bg-white px-4 text-[14px] text-[#111827] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Prev
            </button>
            <button
              type="button"
              disabled={listingsPage >= listingsTotalPages}
              onClick={() => onListingsPageChange(listingsPage + 1)}
              className="h-10 rounded-lg border border-[#E5E7EB] bg-white px-4 text-[14px] text-[#111827] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
        </>
        )}
      </div>
      {selectedListing && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 9999, padding: 20 }}>
          <div style={{ background: "#fff", borderRadius: 20, padding: 32, maxWidth: 640, width: "100%", maxHeight: "90vh", overflowY: "auto", boxShadow: "0 20px 60px rgba(0,0,0,0.2)" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
              <h2 style={{ fontSize: 20, fontWeight: 800, color: "#0A1628", margin: 0 }}>Listing Details</h2>
              <button aria-label="Close" onClick={() => setSelectedListing(null)} style={{ background: "none", border: "none", cursor: "pointer", fontSize: 22, color: "#6B7280" }}>×</button>
            </div>
            {selectedListing.coverImage && (
              <img src={selectedListing.coverImage} alt={selectedListing.title} style={{ width: "100%", height: 200, objectFit: "cover", borderRadius: 12, marginBottom: 20 }} />
            )}
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <div>
                  <p style={{ fontSize: 11, fontWeight: 700, color: "#6B7280", textTransform: "uppercase", letterSpacing: 1, margin: "0 0 4px" }}>Title</p>
                  <p style={{ fontSize: 15, fontWeight: 700, color: "#0A1628", margin: 0 }}>{selectedListing.title}</p>
                </div>
                <div>
                  <p style={{ fontSize: 11, fontWeight: 700, color: "#6B7280", textTransform: "uppercase", letterSpacing: 1, margin: "0 0 4px" }}>Category</p>
                  <p style={{ fontSize: 14, color: "#374151", margin: 0 }}>
                    {selectedListing.category?.name || selectedListing.category || "—"}
                    {selectedListing.subcategory ? ` · ${selectedListing.subcategory}` : ""}
                  </p>
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <div>
                  <p style={{ fontSize: 11, fontWeight: 700, color: "#6B7280", textTransform: "uppercase", letterSpacing: 1, margin: "0 0 4px" }}>Location</p>
                  <p style={{ fontSize: 14, color: "#374151", margin: 0 }}>{[selectedListing.location?.address, selectedListing.location?.city, selectedListing.location?.country].filter(Boolean).join(", ") || "—"}</p>
                </div>
                <div>
                  <p style={{ fontSize: 11, fontWeight: 700, color: "#6B7280", textTransform: "uppercase", letterSpacing: 1, margin: "0 0 4px" }}>Status</p>
                  <p style={{ fontSize: 14, color: selectedListing.isActive ? "#16A34A" : "#DC2626", fontWeight: 700, margin: 0 }}>{selectedListing.isActive ? "Active" : "Inactive"}</p>
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12 }}>
                <div>
                  <p style={{ fontSize: 11, fontWeight: 700, color: "#6B7280", textTransform: "uppercase", letterSpacing: 1, margin: "0 0 4px" }}>Hourly</p>
                  <p style={{ fontSize: 14, fontWeight: 700, color: "#0A1628", margin: 0 }}>{selectedListing.pricing?.hourly > 0 ? `£${selectedListing.pricing.hourly}` : "—"}</p>
                </div>
                <div>
                  <p style={{ fontSize: 11, fontWeight: 700, color: "#6B7280", textTransform: "uppercase", letterSpacing: 1, margin: "0 0 4px" }}>Daily</p>
                  <p style={{ fontSize: 14, fontWeight: 700, color: "#0A1628", margin: 0 }}>{selectedListing.pricing?.daily > 0 ? `£${selectedListing.pricing.daily}` : "—"}</p>
                </div>
                <div>
                  <p style={{ fontSize: 11, fontWeight: 700, color: "#6B7280", textTransform: "uppercase", letterSpacing: 1, margin: "0 0 4px" }}>Monthly</p>
                  <p style={{ fontSize: 14, fontWeight: 700, color: "#0A1628", margin: 0 }}>{selectedListing.pricing?.monthly > 0 ? `£${selectedListing.pricing.monthly}` : "—"}</p>
                </div>
              </div>
              <div>
                <p style={{ fontSize: 11, fontWeight: 700, color: "#6B7280", textTransform: "uppercase", letterSpacing: 1, margin: "0 0 4px" }}>Host</p>
                <p style={{ fontSize: 14, color: "#374151", margin: 0 }}>{selectedListing.host?.displayName || selectedListing.host?.firstName || (typeof selectedListing.host === "string" ? selectedListing.host : selectedListing.host?.email) || "—"}</p>
              </div>
              <div>
                <p style={{ fontSize: 11, fontWeight: 700, color: "#6B7280", textTransform: "uppercase", letterSpacing: 1, margin: "0 0 4px" }}>Created</p>
                <p style={{ fontSize: 14, color: "#374151", margin: 0 }}>{selectedListing.createdAt ? new Date(selectedListing.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) : "—"}</p>
              </div>
              {selectedListing.description && (
                <div>
                  <p style={{ fontSize: 11, fontWeight: 700, color: "#6B7280", textTransform: "uppercase", letterSpacing: 1, margin: "0 0 4px" }}>Description</p>
                  <p style={{ fontSize: 14, color: "#374151", margin: 0, lineHeight: 1.6 }}>{selectedListing.description?.slice(0, 300)}{selectedListing.description?.length > 300 ? "..." : ""}</p>
                </div>
              )}
            </div>
            <div style={{ display: "flex", gap: 12, marginTop: 24 }}>
              <button onClick={() => setSelectedListing(null)} style={{ flex: 1, padding: "12px", borderRadius: 10, border: "1.5px solid #E5E7EB", background: "#fff", color: "#0A1628", fontSize: 14, fontWeight: 600, cursor: "pointer" }}>Close</button>
              <button onClick={() => setEditingListingId(selectedListing.slug || selectedListing._id)} style={{ flex: 1, padding: "12px", borderRadius: 10, border: "1.5px solid #E5E7EB", background: "#fff", color: "#0A1628", fontSize: 14, fontWeight: 600, cursor: "pointer" }}>Edit</button>
              <a href={`/property/${selectedListing.slug || selectedListing._id}`} target="_blank" rel="noreferrer" style={{ flex: 1, padding: "12px", borderRadius: 10, border: "none", background: "#0A1628", color: "#fff", fontSize: 14, fontWeight: 600, cursor: "pointer", textDecoration: "none", display: "flex", alignItems: "center", justifyContent: "center" }}>View Public Page</a>
            </div>
          </div>
        </div>
      )}

      <AdminEditListingModal
        listingId={editingListingId}
        onEditListing={setEditingListingId}
        onOpenDraft={(id) => {
          setEditingListingId(null);
          onOpenDraft(id);
        }}
        onClose={() => setEditingListingId(null)}
        onSaved={() => {
          onToast("Listing updated");
          setRoomsVersion((version) => version + 1);
          onRefresh?.();
        }}
      />
    </>
  );
}

// Drag-reorder list for homepage listing order (Property.order). Fetches
// its own full, unpaginated set of listings -- independent of the parent
// table's paginated `listings` prop, since reordering needs every active
// listing in one list, not just the current page.
function HomepageOrderPanel({ onToast }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const dragIndex = useRef(null);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const token = getAdminToken();
        const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/properties?limit=500`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        setItems(data.properties || []);
      } catch {
        onToast("Failed to load listings for reordering");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [onToast]);

  // Live-reorders on every dragover (not just on drop) so the other rows
  // slide out of the way while the drag is in progress -- the actual
  // network save only happens once, on dragend.
  const handleDragOver = (overIndex) => {
    const from = dragIndex.current;
    if (from === null || from === overIndex) return;
    setItems((current) => {
      const reordered = [...current];
      const [moved] = reordered.splice(from, 1);
      reordered.splice(overIndex, 0, moved);
      return reordered;
    });
    dragIndex.current = overIndex;
  };

  const persistOrder = async () => {
    dragIndex.current = null;
    try {
      const token = getAdminToken();
      await fetch(`${import.meta.env.VITE_API_URL}/admin/properties/reorder`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ order: items.map((p) => p._id) }),
      });
    } catch {
      onToast("Failed to save new order");
    }
  };

  if (loading) {
    return <div className="px-5 py-8 text-center text-[13px] text-[#6B7280]">Loading listings...</div>;
  }

  return (
    <div className="border-b border-[#E5E7EB] px-5 py-4">
      <p className="mb-3 text-[12px] text-[#6B7280]">Drag listings to change the order they appear in on the homepage.</p>
      <div className="flex flex-col gap-2">
        {items.map((item, index) => (
          <motion.div
            key={item._id}
            layout
            transition={{ duration: 0.2, ease: "easeOut" }}
            draggable
            onDragStart={() => { dragIndex.current = index; }}
            onDragOver={(e) => { e.preventDefault(); handleDragOver(index); }}
            onDragEnd={persistOrder}
            className="flex items-center gap-3 rounded-lg border border-[#E5E7EB] bg-white px-3 py-2"
            style={{ cursor: "grab" }}
          >
            <GripVertical size={14} color="#9CA3AF" />
            <img src={item.coverImage} alt={item.title} className="h-9 w-12 rounded object-cover" />
            <p className="truncate text-[13px] font-medium text-[#0A1628]">{item.title}</p>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

function InvoicesSection({ onToast }) {
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [busyId, setBusyId] = useState(null);

  const loadInvoices = async (search = "") => {
    setLoading(true);
    try {
      const token = getAdminToken();
      const params = new URLSearchParams({ limit: "50" });
      if (search) params.set("q", search);
      const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/invoices?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setInvoices(data.invoices || []);
      }
    } catch (err) {
      console.error("Failed to load invoices:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = window.setTimeout(() => loadInvoices(query), 300);
    return () => window.clearTimeout(timer);
  }, [query]);

  const handleDownload = async (invoice) => {
    setBusyId(invoice.bookingId);
    try {
      const token = getAdminToken();
      const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/invoices/${invoice.bookingId}/download`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error();
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `VenCome-Invoice-${invoice.invoiceNumber}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      onToast("Failed to download invoice");
    } finally {
      setBusyId(null);
    }
  };

  const handleResend = async (invoice) => {
    setBusyId(invoice.bookingId);
    try {
      const token = getAdminToken();
      const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/invoices/${invoice.bookingId}/resend`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error();
      onToast(`Invoice resent to ${invoice.guestName}`);
    } catch {
      onToast("Failed to resend invoice");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[20px] font-extrabold text-[#0A1628]">Invoices</h2>
          <p className="mt-1 text-[13px] text-[#6B7280]">View, download, and resend booking invoices</p>
        </div>
        <div className="relative">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#9CA3AF]" />
          <input
            type="text"
            placeholder="Search invoice #, guest, host, space..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="h-10 w-[280px] rounded-lg border border-[#E5E7EB] bg-white pl-9 pr-3 text-[13px] outline-none focus:border-[#0A1628]"
          />
        </div>
      </div>

      {loading ? (
        <div className="py-12 text-center text-[14px] text-[#6B7280]">Loading invoices...</div>
      ) : invoices.length === 0 ? (
        <div className="rounded-2xl border border-[#E5E7EB] bg-white py-12 text-center text-[14px] text-[#6B7280]">
          No invoices found
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white">
          <div className="hidden grid-cols-[1fr_1.2fr_1.2fr_1.4fr_0.8fr_0.7fr_1.2fr] gap-3 bg-[#F8F6F0] px-5 py-3 text-[11px] font-bold uppercase tracking-[0.08em] text-[#6B7280] md:grid">
            <span>Invoice #</span>
            <span>Guest</span>
            <span>Host</span>
            <span>Space</span>
            <span>Amount</span>
            <span>Status</span>
            <span>Actions</span>
          </div>
          {invoices.map((invoice) => (
            <div
              key={invoice.bookingId}
              className="grid grid-cols-2 gap-3 border-t border-[#F3F4F6] px-5 py-4 text-[13px] md:grid-cols-[1fr_1.2fr_1.2fr_1.4fr_0.8fr_0.7fr_1.2fr] md:items-center"
            >
              <span className="font-semibold text-[#0A1628]">{invoice.invoiceNumber}</span>
              <span className="truncate text-[#111827]">{invoice.guestName}</span>
              <span className="truncate text-[#111827]">{invoice.hostName}</span>
              <span className="truncate text-[#6B7280]">{invoice.propertyTitle}</span>
              <span className="font-semibold text-[#0A1628]">{formatCurrency(invoice.amount)}</span>
              <span
                className={`inline-flex w-fit items-center rounded-full border px-3 py-1 text-[12px] font-semibold ${
                  invoice.status === "paid"
                    ? "border-[rgba(22,163,74,0.2)] bg-[rgba(22,163,74,0.1)] text-[#16A34A]"
                    : "border-[rgba(220,38,38,0.15)] bg-[rgba(220,38,38,0.08)] text-[#DC2626]"
                }`}
              >
                {invoice.status === "paid" ? "Paid" : "Refunded"}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => handleDownload(invoice)}
                  disabled={busyId === invoice.bookingId}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#111827] disabled:opacity-50"
                >
                  <Download size={12} />
                  PDF
                </button>
                <button
                  type="button"
                  onClick={() => handleResend(invoice)}
                  disabled={busyId === invoice.bookingId}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#111827] disabled:opacity-50"
                >
                  <RefreshCw size={12} />
                  Resend
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

function TeamSection({ onToast }) {
  const [team, setTeam] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState(null);
  const [titleDraft, setTitleDraft] = useState("");
  const [showInvite, setShowInvite] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteTitle, setInviteTitle] = useState("");
  // No default: the role has to be chosen on purpose (it used to start on Full Admin).
  const [inviteRole, setInviteRole] = useState("");
  const [inviting, setInviting] = useState(false);
  const [inviteError, setInviteError] = useState("");
  const [savingRoleId, setSavingRoleId] = useState(null);
  const { confirm, ConfirmDialog } = useConfirm();

  const loadTeam = async () => {
    setLoading(true);
    try {
      const token = getAdminToken();
      const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/team`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setTeam(data.team || []);
      }
    } catch (err) {
      console.error("Failed to load team:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTeam();
  }, []);

  const startEditTitle = (member) => {
    setEditingId(member._id);
    setTitleDraft(member.adminTitle || "");
  };

  const saveTitle = async (member) => {
    try {
      const token = getAdminToken();
      const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/team/${member._id}/title`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ adminTitle: titleDraft }),
      });
      if (!res.ok) throw new Error();
      setTeam((current) => current.map((m) => (m._id === member._id ? { ...m, adminTitle: titleDraft } : m)));
      setEditingId(null);
      onToast("Title updated");
    } catch {
      onToast("Failed to update title");
    }
  };

  const changeRole = async (member, adminRole) => {
    setSavingRoleId(member._id);
    try {
      const token = getAdminToken();
      const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/team/${member._id}/role`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ adminRole }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "");
      setTeam((current) => current.map((m) => (m._id === member._id ? { ...m, adminRole } : m)));
      onToast("Role updated");
    } catch (err) {
      onToast(err.message || "Failed to update role");
    } finally {
      setSavingRoleId(null);
    }
  };

  const revokeAccess = async (member) => {
    if (!(await confirm(`Revoke admin access for ${member.displayName || member.email}?`))) return;
    try {
      const token = getAdminToken();
      const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/users/${member._id}/admin`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ isAdmin: false }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "");
      setTeam((current) => current.filter((m) => m._id !== member._id));
      onToast("Admin access revoked");
    } catch (err) {
      onToast(err.message || "Failed to revoke access");
    }
  };

  const handleInvite = async () => {
    if (!inviteEmail.trim()) {
      setInviteError("Email is required");
      return;
    }
    if (!inviteRole) {
      setInviteError("Choose a role for this person");
      return;
    }
    if (
      inviteRole === "full_admin" &&
      !(await confirm(`Give ${inviteEmail.trim()} FULL admin access? A Full Admin can see every user, booking and payment, and can add or remove other admins.`))
    ) {
      return;
    }
    setInviting(true);
    setInviteError("");
    try {
      const token = getAdminToken();
      const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/team/invite`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ email: inviteEmail.trim(), adminTitle: inviteTitle.trim(), adminRole: inviteRole }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setInviteError(data.error || "Failed to add team member");
        setInviting(false);
        return;
      }
      onToast(`${inviteEmail} added to the team`);
      setShowInvite(false);
      setInviteEmail("");
      setInviteTitle("");
      setInviteRole("");
      await loadTeam();
    } catch {
      setInviteError("Failed to add team member");
    } finally {
      setInviting(false);
    }
  };

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[20px] font-extrabold text-[#0A1628]">Team</h2>
          <p className="mt-1 text-[13px] text-[#6B7280]">People with admin access to the VenCome platform</p>
        </div>
        <button
          type="button"
          onClick={() => { setShowInvite(true); setInviteError(""); }}
          className="inline-flex items-center gap-2 rounded-lg bg-[#0A1628] px-4 py-2.5 text-[13px] font-semibold text-white"
        >
          <UserPlus size={15} />
          Add Team Member
        </button>
      </div>

      {loading ? (
        <div className="py-12 text-center text-[14px] text-[#6B7280]">Loading team...</div>
      ) : team.length === 0 ? (
        <div className="rounded-2xl border border-[#E5E7EB] bg-white py-12 text-center text-[14px] text-[#6B7280]">
          No admin users found
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 20 }}>
          {team.map((member) => {
            const name = member.displayName || `${member.firstName || ""} ${member.lastName || ""}`.trim() || member.email;
            return (
              <div key={member._id} style={{ background: "#fff", borderRadius: 20, padding: 24, border: "1.5px solid #E5E7EB" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>
                  <img
                    src={member.profileImage || DEFAULT_AVATAR}
                    alt={name}
                    style={{ width: 48, height: 48, borderRadius: "50%", objectFit: "cover" }}
                  />
                  <div style={{ minWidth: 0 }}>
                    <p style={{ fontSize: 15, fontWeight: 700, color: "#0A1628", margin: 0 }}>{name}</p>
                    <p style={{ fontSize: 12, color: "#6B7280", margin: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{member.email}</p>
                  </div>
                </div>

                <div style={{ marginBottom: 12 }}>
                  <select
                    value={member.adminRole || "full_admin"}
                    onChange={(e) => changeRole(member, e.target.value)}
                    disabled={savingRoleId === member._id}
                    style={{ border: "1px solid #E5E7EB", borderRadius: 8, padding: "6px 10px", fontSize: 12, fontWeight: 600, color: "#374151", width: "100%" }}
                  >
                    {ADMIN_ROLES.map((role) => (
                      <option key={role.value} value={role.value}>{role.label}</option>
                    ))}
                  </select>
                </div>

                {editingId === member._id ? (
                  <div style={{ display: "flex", gap: 6, marginBottom: 16 }}>
                    <input
                      type="text"
                      value={titleDraft}
                      onChange={(e) => setTitleDraft(e.target.value)}
                      placeholder="e.g. Founder, Tech Lead"
                      style={{ flex: 1, border: "1px solid #E5E7EB", borderRadius: 8, padding: "6px 10px", fontSize: 13 }}
                    />
                    <button
                      type="button"
                      onClick={() => saveTitle(member)}
                      style={{ border: "none", background: "#0A1628", color: "white", borderRadius: 8, padding: "6px 12px", fontSize: 12, fontWeight: 600 }}
                    >
                      Save
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => startEditTitle(member)}
                    style={{ display: "inline-flex", alignItems: "center", gap: 6, marginBottom: 16, border: "none", background: "rgba(48,92,222,0.08)", color: "#305CDE", borderRadius: 999, padding: "4px 12px", fontSize: 12, fontWeight: 700, cursor: "pointer" }}
                  >
                    <Pencil size={11} />
                    {member.adminTitle || "Set title"}
                  </button>
                )}

                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", borderTop: "1px solid #F3F4F6", paddingTop: 12 }}>
                  <span style={{ fontSize: 12, color: "#9CA3AF" }}>
                    {member.adminGrantedAt
                      ? `Admin access given ${formatDate(member.adminGrantedAt)}${member.adminGrantedBy ? ` by ${member.adminGrantedBy.displayName || member.adminGrantedBy.email || "an admin"}` : ""}`
                      : `Account created ${formatDate(member.createdAt)} · who gave admin access isn't recorded`}
                  </span>
                  <button
                    type="button"
                    onClick={() => revokeAccess(member)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#FCA5A5] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#DC2626]"
                  >
                    <ShieldOff size={12} />
                    Revoke
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {ConfirmDialog}

      <Modal isOpen={showInvite} onClose={() => !inviting && setShowInvite(false)}>
        <h3 style={{ fontSize: 18, fontWeight: 700, color: "#0A1628", marginBottom: 16 }}>Add Team Member</h3>
        <p style={{ fontSize: 13, color: "#6B7280", marginBottom: 16 }}>
          They must already have a VenCome account. Their role controls which admin sections they can see.
        </p>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <input
            type="email"
            placeholder="Email address"
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
            style={{ border: "1px solid #E5E7EB", borderRadius: 10, padding: "10px 12px", fontSize: 14 }}
          />
          <input
            type="text"
            placeholder="Title (e.g. Founder, Tech Lead) — optional"
            value={inviteTitle}
            onChange={(e) => setInviteTitle(e.target.value)}
            style={{ border: "1px solid #E5E7EB", borderRadius: 10, padding: "10px 12px", fontSize: 14 }}
          />
          <select
            value={inviteRole}
            onChange={(e) => setInviteRole(e.target.value)}
            aria-label="Role"
            style={{ border: "1px solid #E5E7EB", borderRadius: 10, padding: "10px 12px", fontSize: 14 }}
          >
            <option value="">Choose a role…</option>
            {ADMIN_ROLES.map((role) => (
              <option key={role.value} value={role.value}>{role.label}</option>
            ))}
          </select>
        </div>
        {inviteError ? (
          <div style={{ background: "#FEF2F2", border: "1px solid #FCA5A5", color: "#B91C1C", borderRadius: 10, padding: "10px 14px", fontSize: 13, marginTop: 12 }}>
            {inviteError}
          </div>
        ) : null}
        <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 20 }}>
          <button
            type="button"
            onClick={() => setShowInvite(false)}
            disabled={inviting}
            style={{ border: "1px solid #E5E7EB", color: "#111827", background: "white", borderRadius: 10, padding: "10px 18px", fontSize: 14, fontWeight: 600, cursor: inviting ? "not-allowed" : "pointer" }}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleInvite}
            disabled={inviting}
            style={{ border: "none", color: "white", background: "#0A1628", borderRadius: 10, padding: "10px 18px", fontSize: 14, fontWeight: 600, cursor: inviting ? "not-allowed" : "pointer", opacity: inviting ? 0.7 : 1 }}
          >
            {inviting ? "Adding..." : "Add Team Member"}
          </button>
        </div>
      </Modal>
    </>
  );
}

const EMPTY_CATEGORY_FORM = { name: "", description: "", image: "", status: "published", faqs: [] };
const EMPTY_SUBCATEGORY_FORM = { name: "", description: "", image: "" };

function CategoriesSection({ onToast }) {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_CATEGORY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const [subForm, setSubForm] = useState(EMPTY_SUBCATEGORY_FORM);
  const [editingSubId, setEditingSubId] = useState(null);
  const [savingSub, setSavingSub] = useState(false);
  const { confirm, ConfirmDialog } = useConfirm();
  const dragCategoryIndex = useRef(null);

  // Live-reorders on every dragover (not just on drop) so the other cards
  // slide out of the way while the drag is in progress -- the actual
  // network save only happens once, on dragend.
  const handleCategoryDragOver = (overIndex) => {
    const dragIndex = dragCategoryIndex.current;
    if (dragIndex === null || dragIndex === overIndex) return;
    setCategories((current) => {
      const reordered = [...current];
      const [moved] = reordered.splice(dragIndex, 1);
      reordered.splice(overIndex, 0, moved);
      return reordered;
    });
    dragCategoryIndex.current = overIndex;
  };

  const persistCategoryOrder = async () => {
    dragCategoryIndex.current = null;
    try {
      const token = getAdminToken();
      await fetch(`${import.meta.env.VITE_API_URL}/admin/categories/reorder`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ order: categories.map((c) => c._id) }),
      });
    } catch {
      onToast("Failed to save new order");
      await loadCategories();
    }
  };

  const loadCategories = async () => {
    setLoading(true);
    try {
      const token = getAdminToken();
      const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/categories`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setCategories(data.categories || []);
      }
    } catch (err) {
      console.error("Failed to load categories:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCategories();
  }, []);

  const openCreateForm = () => {
    setEditingId(null);
    setForm(EMPTY_CATEGORY_FORM);
    setFormError("");
    setSubForm(EMPTY_SUBCATEGORY_FORM);
    setEditingSubId(null);
    setShowForm(true);
  };

  const openEditForm = (category) => {
    setEditingId(category._id);
    setForm({
      name: category.name,
      description: category.description || "",
      image: category.image || "",
      status: category.status || "published",
      faqs: category.faqs || [],
      subcategories: category.subcategories || [],
    });
    setFormError("");
    setSubForm(EMPTY_SUBCATEGORY_FORM);
    setEditingSubId(null);
    setShowForm(true);
  };

  const closeForm = () => {
    if (saving) return;
    setShowForm(false);
  };

  const startEditSub = (sub) => {
    setEditingSubId(sub._id || sub._localId);
    setSubForm({ name: sub.name, description: sub.description || "", image: sub.image || "" });
  };

  // While creating a new category (no _id yet), subcategories are staged
  // locally on form.subcategories and sent along with the create request.
  // Once a category exists (edit mode), each add/edit/delete hits its own
  // endpoint immediately since the parent doc is already persisted.
  const handleSaveSub = async () => {
    if (!subForm.name.trim() || !subForm.description.trim()) {
      onToast("Subcategory name and description are required");
      return;
    }
    const payload = { name: subForm.name.trim(), description: subForm.description.trim(), image: subForm.image.trim() || undefined };

    if (!editingId) {
      setForm((f) => ({
        ...f,
        subcategories: editingSubId
          ? (f.subcategories || []).map((s) => ((s._localId || s._id) === editingSubId ? { ...s, ...payload } : s))
          : [...(f.subcategories || []), { ...payload, _localId: `local-${Date.now()}-${Math.random()}` }],
      }));
      onToast(editingSubId ? "Subcategory updated" : "Subcategory added — saved when you create this category");
      setSubForm(EMPTY_SUBCATEGORY_FORM);
      setEditingSubId(null);
      return;
    }

    setSavingSub(true);
    try {
      const token = getAdminToken();
      const url = editingSubId
        ? `${import.meta.env.VITE_API_URL}/admin/categories/${editingId}/subcategories/${editingSubId}`
        : `${import.meta.env.VITE_API_URL}/admin/categories/${editingId}/subcategories`;
      const res = await fetch(url, {
        method: editingSubId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        onToast(data.error || "Failed to save subcategory");
        return;
      }
      onToast(editingSubId ? "Subcategory updated" : "Subcategory added");
      setSubForm(EMPTY_SUBCATEGORY_FORM);
      setEditingSubId(null);
      setForm((f) => ({ ...f, subcategories: data.category?.subcategories || f.subcategories }));
      await loadCategories();
    } catch {
      onToast("Failed to save subcategory");
    } finally {
      setSavingSub(false);
    }
  };

  const handleDeleteSub = async (sub) => {
    if (!(await confirm(`Delete subcategory "${sub.name}"?`))) return;

    if (!editingId) {
      setForm((f) => ({ ...f, subcategories: (f.subcategories || []).filter((s) => (s._localId || s._id) !== (sub._localId || sub._id)) }));
      return;
    }

    try {
      const token = getAdminToken();
      const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/categories/${editingId}/subcategories/${sub._id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error();
      onToast("Subcategory deleted");
      setForm((f) => ({ ...f, subcategories: (f.subcategories || []).filter((s) => s._id !== sub._id) }));
      await loadCategories();
    } catch {
      onToast("Failed to delete subcategory");
    }
  };

  const handleSave = async () => {
    if (!form.name.trim() || !form.description.trim()) {
      setFormError("Name and description are required");
      return;
    }
    setSaving(true);
    setFormError("");
    try {
      const token = getAdminToken();
      const payload = {
        name: form.name.trim(),
        description: form.description.trim(),
        image: form.image.trim() || undefined,
        status: form.status,
        faqs: (form.faqs || []).filter((faq) => faq.question.trim() && faq.answer.trim()),
        subcategories: !editingId
          ? (form.subcategories || []).map(({ name, description, image }) => ({ name, description, image }))
          : undefined,
      };
      const url = editingId
        ? `${import.meta.env.VITE_API_URL}/admin/categories/${editingId}`
        : `${import.meta.env.VITE_API_URL}/admin/categories`;
      const res = await fetch(url, {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFormError(data.error || "Failed to save category");
        setSaving(false);
        return;
      }
      onToast(editingId ? "Category updated" : "Category created");
      setShowForm(false);
      await loadCategories();
    } catch {
      setFormError("Failed to save category");
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (category) => {
    const nextStatus = category.status === "published" ? "draft" : "published";
    try {
      const token = getAdminToken();
      const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/categories/${category._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!res.ok) throw new Error();
      setCategories((current) => current.map((c) => (c._id === category._id ? { ...c, status: nextStatus } : c)));
      onToast(nextStatus === "published" ? "Category published" : "Category moved to draft");
    } catch {
      onToast("Failed to update status");
    }
  };

  const handleDelete = async (category) => {
    if (!(await confirm(`Delete "${category.name}"? This cannot be undone.`))) return;
    try {
      const token = getAdminToken();
      const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/categories/${category._id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        onToast(data.error || "Failed to delete category");
        return;
      }
      setCategories((current) => current.filter((c) => c._id !== category._id));
      onToast("Category deleted");
    } catch {
      onToast("Failed to delete category");
    }
  };

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[20px] font-extrabold text-[#0A1628]">Categories</h2>
          <p className="mt-1 text-[13px] text-[#6B7280]">Manage property categories and their visibility</p>
        </div>
        <button
          type="button"
          onClick={openCreateForm}
          className="inline-flex items-center gap-2 rounded-lg bg-[#0A1628] px-4 py-2.5 text-[13px] font-semibold text-white"
        >
          <Plus size={15} />
          Create Category
        </button>
      </div>

      {loading ? (
        <div className="py-12 text-center text-[14px] text-[#6B7280]">Loading categories...</div>
      ) : categories.length === 0 ? (
        <div className="rounded-2xl border border-[#E5E7EB] bg-white py-12 text-center text-[14px] text-[#6B7280]">
          No categories yet — click "Create Category" to add your first one.
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 20 }}>
          {categories.map((category, index) => (
            <motion.div
              key={category._id}
              layout
              transition={{ duration: 0.2, ease: "easeOut" }}
              draggable
              onDragStart={() => { dragCategoryIndex.current = index; }}
              onDragOver={(e) => { e.preventDefault(); handleCategoryDragOver(index); }}
              onDragEnd={persistCategoryOrder}
              style={{ background: "#fff", borderRadius: 20, overflow: "hidden", border: "1.5px solid #E5E7EB", cursor: "grab" }}
            >
              <div style={{ height: 100, background: `url(${category.image}) center/cover no-repeat, #F3F4F6` }} />
              <div style={{ padding: 20 }}>
                <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 8, marginBottom: 8 }}>
                  <p style={{ fontSize: 15, fontWeight: 700, color: "#0A1628", margin: 0, display: "flex", alignItems: "center", gap: 6 }}>
                    <GripVertical size={14} color="#9CA3AF" />
                    {category.name}
                  </p>
                  <button
                    type="button"
                    onClick={() => toggleStatus(category)}
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      border: "none",
                      cursor: "pointer",
                      color: category.status === "published" ? "#16A34A" : "#D97706",
                      background: category.status === "published" ? "rgba(22,163,74,0.1)" : "rgba(217,119,6,0.1)",
                      padding: "3px 10px",
                      borderRadius: 999,
                      flexShrink: 0,
                    }}
                    title="Click to toggle"
                  >
                    {category.status === "published" ? "Published" : "Draft"}
                  </button>
                </div>
                <p style={{ fontSize: 13, color: "#6B7280", margin: "0 0 12px", overflow: "hidden", textOverflow: "ellipsis", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" }}>
                  {category.description}
                </p>
                <p style={{ fontSize: 12, color: "#9CA3AF", margin: "0 0 16px" }}>{category.listingCount || 0} listing(s)</p>
                <div style={{ display: "flex", gap: 8, borderTop: "1px solid #F3F4F6", paddingTop: 12 }}>
                  <button
                    type="button"
                    onClick={() => openEditForm(category)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 text-[12px] font-medium text-[#111827]"
                  >
                    <Pencil size={12} />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(category)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#FCA5A5] bg-white px-3 py-1.5 text-[12px] font-medium text-[#DC2626]"
                  >
                    <Trash2 size={12} />
                    Delete
                  </button>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {ConfirmDialog}

      <Modal isOpen={showForm} onClose={closeForm}>
        <h3 style={{ fontSize: 18, fontWeight: 700, color: "#0A1628", marginBottom: 16 }}>
          {editingId ? "Edit Category" : "Create Category"}
        </h3>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <input
            type="text"
            placeholder="Category name"
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            style={{ border: "1px solid #E5E7EB", borderRadius: 10, padding: "10px 12px", fontSize: 14 }}
          />
          <textarea
            placeholder="Description"
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            rows={6}
            style={{ border: "1px solid #E5E7EB", borderRadius: 10, padding: "10px 12px", fontSize: 14, resize: "vertical" }}
          />
          <p style={{ margin: 0, fontSize: 12, color: "#6B7280", lineHeight: 1.5 }}>
            Formatting: press Enter for a new paragraph. Start a line with ## for a heading, or with - for a bullet. Put **double stars** around words to make them bold.
          </p>
          <div style={{ border: "1px solid #E5E7EB", borderRadius: 10, padding: 12, display: "flex", flexDirection: "column", gap: 10 }}>
            <strong style={{ fontSize: 14 }}>FAQ dropdowns (shown on this category page)</strong>
            {(form.faqs || []).map((faq, index) => (
              <div key={index} style={{ display: "flex", flexDirection: "column", gap: 6, paddingBottom: 10, borderBottom: "1px solid #F3F4F6" }}>
                <input
                  type="text"
                  placeholder="Question"
                  value={faq.question}
                  maxLength={200}
                  onChange={(e) => setForm((f) => ({ ...f, faqs: f.faqs.map((item, i) => (i === index ? { ...item, question: e.target.value } : item)) }))}
                  style={{ border: "1px solid #E5E7EB", borderRadius: 8, padding: "8px 10px", fontSize: 14 }}
                />
                <textarea
                  placeholder="Answer"
                  value={faq.answer}
                  maxLength={1500}
                  rows={3}
                  onChange={(e) => setForm((f) => ({ ...f, faqs: f.faqs.map((item, i) => (i === index ? { ...item, answer: e.target.value } : item)) }))}
                  style={{ border: "1px solid #E5E7EB", borderRadius: 8, padding: "8px 10px", fontSize: 14, resize: "vertical" }}
                />
                <button
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, faqs: f.faqs.filter((_, i) => i !== index) }))}
                  style={{ alignSelf: "flex-start", background: "none", border: "none", color: "#B91C1C", fontSize: 13, cursor: "pointer", padding: 0 }}
                >
                  Remove this question
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={() => setForm((f) => ({ ...f, faqs: [...(f.faqs || []), { question: "", answer: "" }] }))}
              style={{ alignSelf: "flex-start", border: "1px solid #305CDE", color: "#305CDE", background: "#fff", borderRadius: 8, padding: "8px 14px", fontSize: 13, fontWeight: 600, cursor: "pointer" }}
            >
              + Add a question
            </button>
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <input
              type="text"
              placeholder="Image URL (optional)"
              value={form.image}
              onChange={(e) => setForm((f) => ({ ...f, image: e.target.value }))}
              style={{ flex: 1, border: "1px solid #E5E7EB", borderRadius: 10, padding: "10px 12px", fontSize: 14 }}
            />
            <ChooseFromUploads
              onPick={(url) => setForm((f) => ({ ...f, image: url }))}
              style={{ padding: "10px 16px", borderRadius: 10, border: "1.5px solid #E5E7EB", background: "#F8F6F0", fontSize: 13, fontWeight: 600, cursor: "pointer", whiteSpace: "nowrap", color: "#374151", fontFamily: "inherit" }}
            />
            <label style={{ padding: "10px 16px", borderRadius: 10, border: "1.5px solid #E5E7EB", background: "#F8F6F0", fontSize: 13, fontWeight: 600, cursor: "pointer", whiteSpace: "nowrap", color: "#374151" }}>
              Upload
              <input type="file" accept="image/*" style={{ display: "none" }} onChange={async (e) => {
                const file = e.target.files[0];
                if (!file) return;
                const uploadData = new FormData();
                uploadData.append("file", file);
                try {
                  const token = getAdminToken();
                  const res = await fetch(`${import.meta.env.VITE_API_URL}/upload`, {
                    method: "POST",
                    headers: { Authorization: `Bearer ${token}` },
                    body: uploadData,
                  });
                  const data = await res.json();
                  if (data.url) setForm((f) => ({ ...f, image: data.url }));
                } catch (err) {
                  console.error("Upload error:", err);
                }
              }} />
            </label>
          </div>
          {form.image && (
            <img src={form.image} alt="Category preview" style={{ width: "100%", height: 100, objectFit: "cover", borderRadius: 8 }} />
          )}
          <select
            value={form.status}
            onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
            style={{ border: "1px solid #E5E7EB", borderRadius: 10, padding: "10px 12px", fontSize: 14 }}
          >
            <option value="published">Published (visible to hosts)</option>
            <option value="draft">Draft (hidden)</option>
          </select>
        </div>

        <div style={{ marginTop: 20, borderTop: "1px solid #F3F4F6", paddingTop: 16 }}>
            <p style={{ fontSize: 13, fontWeight: 700, color: "#0A1628", marginBottom: 10 }}>Subcategories</p>
            {(form.subcategories || []).map((sub) => (
              <div key={sub._id || sub._localId} style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 0" }}>
                {sub.image && <img src={sub.image} alt={sub.name} style={{ width: 32, height: 32, borderRadius: 6, objectFit: "cover", flexShrink: 0 }} />}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ fontSize: 13, fontWeight: 600, color: "#111827", margin: 0 }}>{sub.name}</p>
                  <p style={{ fontSize: 12, color: "#6B7280", margin: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{sub.description}</p>
                </div>
                <button type="button" onClick={() => startEditSub(sub)} style={{ border: "1px solid #E5E7EB", background: "white", borderRadius: 6, padding: "4px 8px", cursor: "pointer" }}>
                  <Pencil size={11} />
                </button>
                <button type="button" onClick={() => handleDeleteSub(sub)} style={{ border: "1px solid #FCA5A5", background: "white", color: "#DC2626", borderRadius: 6, padding: "4px 8px", cursor: "pointer" }}>
                  <Trash2 size={11} />
                </button>
              </div>
            ))}

            <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 10, background: "#F8F6F0", borderRadius: 10, padding: 12 }}>
              <input
                type="text"
                placeholder="Subcategory name"
                value={subForm.name}
                onChange={(e) => setSubForm((f) => ({ ...f, name: e.target.value }))}
                style={{ border: "1px solid #E5E7EB", borderRadius: 8, padding: "8px 10px", fontSize: 13 }}
              />
              <input
                type="text"
                placeholder="Subcategory description"
                value={subForm.description}
                onChange={(e) => setSubForm((f) => ({ ...f, description: e.target.value }))}
                style={{ border: "1px solid #E5E7EB", borderRadius: 8, padding: "8px 10px", fontSize: 13 }}
              />
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <input
                  type="text"
                  placeholder="Image URL (optional, falls back to category image)"
                  value={subForm.image}
                  onChange={(e) => setSubForm((f) => ({ ...f, image: e.target.value }))}
                  style={{ flex: 1, border: "1px solid #E5E7EB", borderRadius: 8, padding: "8px 10px", fontSize: 13 }}
                />
                <ChooseFromUploads
                  onPick={(url) => setSubForm((f) => ({ ...f, image: url }))}
                  style={{ padding: "8px 12px", borderRadius: 8, border: "1.5px solid #E5E7EB", background: "#fff", fontSize: 12, fontWeight: 600, cursor: "pointer", whiteSpace: "nowrap", color: "#374151", fontFamily: "inherit" }}
                />
                <label style={{ padding: "8px 12px", borderRadius: 8, border: "1.5px solid #E5E7EB", background: "#fff", fontSize: 12, fontWeight: 600, cursor: "pointer", whiteSpace: "nowrap", color: "#374151" }}>
                  Upload
                  <input type="file" accept="image/*" style={{ display: "none" }} onChange={async (e) => {
                    const file = e.target.files[0];
                    if (!file) return;
                    const uploadData = new FormData();
                    uploadData.append("file", file);
                    try {
                      const token = getAdminToken();
                      const res = await fetch(`${import.meta.env.VITE_API_URL}/upload`, {
                        method: "POST",
                        headers: { Authorization: `Bearer ${token}` },
                        body: uploadData,
                      });
                      const data = await res.json();
                      if (data.url) setSubForm((f) => ({ ...f, image: data.url }));
                    } catch (err) {
                      console.error("Upload error:", err);
                    }
                  }} />
                </label>
              </div>
              <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
                {editingSubId ? (
                  <button
                    type="button"
                    onClick={() => { setEditingSubId(null); setSubForm(EMPTY_SUBCATEGORY_FORM); }}
                    style={{ border: "1px solid #E5E7EB", background: "white", borderRadius: 8, padding: "8px 14px", fontSize: 12, fontWeight: 600, color: "#111827" }}
                  >
                    Cancel
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={handleSaveSub}
                  disabled={savingSub}
                  style={{ border: "none", background: "#0A1628", color: "white", borderRadius: 8, padding: "8px 14px", fontSize: 12, fontWeight: 600, cursor: savingSub ? "not-allowed" : "pointer", opacity: savingSub ? 0.7 : 1 }}
                >
                  {savingSub ? "Saving..." : editingSubId ? "Save Subcategory" : "Add Subcategory"}
                </button>
              </div>
            </div>
        </div>

        {formError ? (
          <div style={{ background: "#FEF2F2", border: "1px solid #FCA5A5", color: "#B91C1C", borderRadius: 10, padding: "10px 14px", fontSize: 13, marginTop: 12 }}>
            {formError}
          </div>
        ) : null}
        <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 20 }}>
          <button
            type="button"
            onClick={closeForm}
            disabled={saving}
            style={{ border: "1px solid #E5E7EB", color: "#111827", background: "white", borderRadius: 10, padding: "10px 18px", fontSize: 14, fontWeight: 600, cursor: saving ? "not-allowed" : "pointer" }}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            style={{ border: "none", color: "white", background: "#0A1628", borderRadius: 10, padding: "10px 18px", fontSize: 14, fontWeight: 600, cursor: saving ? "not-allowed" : "pointer", opacity: saving ? 0.7 : 1 }}
          >
            {saving ? "Saving..." : editingId ? "Save Changes" : "Create Category"}
          </button>
        </div>
      </Modal>
    </>
  );
}

const MARKET_STATUS_META = {
  active: { label: "Active", color: "#16A34A" },
  coming_soon: { label: "Coming Soon", color: "#D97706" },
  planned: { label: "Planned", color: "#6B7280" },
};

const EMPTY_MARKET_FORM = { name: "", flag: "🌍", citiesText: "", plannedCitiesText: "", status: "planned", phase: "", currency: "GBP", primaryLanguage: "English" };

// SEO landing pages (/uk/london, /uk/london/chairs, /chairs, ...): write and
// approve the intro each page needs before Google is told to index it. The
// server decides status/indexable with the same rule the public pages use.
const SEO_STATUS = {
  indexable: { label: "Indexable", bg: "#ECFDF5", color: "#047857" },
  needs_approval: { label: "Awaiting approval", bg: "#FFFBEB", color: "#B45309" },
  needs_intro: { label: "Needs intro", bg: "#EFF6FF", color: "#1D4ED8" },
  needs_listings: { label: "Needs more listings", bg: "#F3F4F6", color: "#6B7280" },
  waiting_on_cities: { label: "Follows its city pages", bg: "#F3F4F6", color: "#6B7280" },
};
const SEO_FILTERS = [
  { key: "attention", label: "Needs attention", test: (r) => r.status === "needs_intro" || r.status === "needs_approval" },
  { key: "indexable", label: "Indexable", test: (r) => r.indexable },
  { key: "listings", label: "Has listings", test: (r) => r.listingCount > 0 },
  { key: "all", label: "All", test: () => true },
];
const SEO_TYPE_LABEL = { country: "Country", city: "City", city_service: "City + service", service: "Service hub" };
const SEO_MAX_INTRO = 2000;

function SeoPagesSection({ onToast }) {
  const [rows, setRows] = useState([]);
  const [minListings, setMinListings] = useState(3);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("attention");
  const [search, setSearch] = useState("");
  const [editingPath, setEditingPath] = useState(null);
  const [draft, setDraft] = useState("");
  const [busyPath, setBusyPath] = useState(null);

  const authHeaders = () => ({
    "Content-Type": "application/json",
    Authorization: `Bearer ${getAdminToken()}`,
  });

  const loadRows = async ({ quiet = false } = {}) => {
    if (!quiet) setLoading(true);
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/landing-pages`, { headers: authHeaders() });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setRows(data.rows || []);
      setMinListings(data.minListings || 3);
    } catch {
      onToast("Failed to load SEO pages");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRows();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const replaceRow = (row) => setRows((current) => current.map((r) => (r.path === row.path ? row : r)));

  const send = async (url, body, successMessage) => {
    setBusyPath(body.path);
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL}${url}`, {
        method: "PUT",
        headers: authHeaders(),
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Something went wrong");
      replaceRow(data.row);
      onToast(successMessage);
      // One page's change can flip others (approving a city makes its
      // country and service hubs indexable), so refresh every row.
      loadRows({ quiet: true });
      return true;
    } catch (err) {
      onToast(err.message);
      return false;
    } finally {
      setBusyPath(null);
    }
  };

  const saveIntro = async (path) => {
    const ok = await send("/admin/landing-pages", { path, intro: draft }, "Intro saved — it needs approval before it goes live");
    if (ok) setEditingPath(null);
  };

  const setApproval = (path, approved) =>
    send("/admin/landing-pages/approval", { path, approved }, approved ? "Intro approved" : "Approval removed");

  const counts = Object.keys(SEO_STATUS).reduce(
    (acc, key) => ({ ...acc, [key]: rows.filter((r) => r.status === key).length }),
    {}
  );
  const activeFilter = SEO_FILTERS.find((f) => f.key === filter);
  const query = search.trim().toLowerCase();
  const visible = rows.filter(
    (r) => activeFilter.test(r) && (!query || r.label.toLowerCase().includes(query) || r.path.includes(query))
  );

  return (
    <>
      <div className="mb-6">
        <h2 className="text-[20px] font-extrabold text-[#0A1628]">SEO Pages</h2>
        <p className="mt-1 max-w-3xl text-[13px] text-[#6B7280]">
          City and service landing pages. A city or city + service page is only shown to Google once it has{" "}
          {minListings}+ live listings and an approved intro. Editing an intro removes its approval until it's approved again.
        </p>
      </div>

      <div className="mb-5 flex flex-wrap gap-2 text-[12px]">
        {["indexable", "needs_approval", "needs_intro", "needs_listings"].map((key) => (
          <span
            key={key}
            className="rounded-full px-3 py-1 font-semibold"
            style={{ background: SEO_STATUS[key].bg, color: SEO_STATUS[key].color }}
          >
            {SEO_STATUS[key].label}: {counts[key] || 0}
          </span>
        ))}
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        {SEO_FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setFilter(f.key)}
            className={`rounded-lg px-3 py-2 text-[13px] font-semibold ${
              filter === f.key ? "bg-[#0A1628] text-white" : "border border-[#E5E7EB] bg-white text-[#374151]"
            }`}
          >
            {f.label}
          </button>
        ))}
        <div className="relative ml-auto">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9CA3AF]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search pages"
            className="rounded-lg border border-[#E5E7EB] py-2 pl-8 pr-3 text-[13px] outline-none"
          />
        </div>
      </div>

      {loading ? (
        <div className="py-12 text-center text-[14px] text-[#6B7280]">Loading SEO pages...</div>
      ) : visible.length === 0 ? (
        <div className="rounded-2xl border border-[#E5E7EB] bg-white py-12 text-center text-[14px] text-[#6B7280]">
          No pages match this filter.
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white">
          {visible.map((row) => {
            const status = SEO_STATUS[row.status];
            const editing = editingPath === row.path;
            const busy = busyPath === row.path;
            return (
              <div key={row.path} className="border-b border-[#F3F4F6] px-5 py-4 last:border-b-0">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="min-w-[220px] flex-1">
                    <p className="text-[14px] font-semibold text-[#0A1628]">{row.label}</p>
                    <a href={row.path} target="_blank" rel="noreferrer" className="text-[12px] text-[#305CDE] hover:underline">
                      {row.path}
                    </a>
                    <span className="ml-2 text-[12px] text-[#9CA3AF]">{SEO_TYPE_LABEL[row.type]}</span>
                  </div>
                  <span className="text-[13px] text-[#374151]">
                    {row.listingCount} {row.listingCount === 1 ? "listing" : "listings"}
                  </span>
                  <span
                    className="rounded-full px-2.5 py-1 text-[12px] font-semibold"
                    style={{ background: status.bg, color: status.color }}
                  >
                    {status.label}
                  </span>
                  {!editing && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingPath(row.path);
                        setDraft(row.intro || "");
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] px-3 py-1.5 text-[13px] font-semibold text-[#374151]"
                    >
                      <Pencil size={13} />
                      {row.intro ? "Edit intro" : "Write intro"}
                    </button>
                  )}
                  {!editing && row.intro && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setApproval(row.path, !row.introApproved)}
                      className={`rounded-lg px-3 py-1.5 text-[13px] font-semibold disabled:opacity-50 ${
                        row.introApproved ? "border border-[#E5E7EB] text-[#B91C1C]" : "bg-[#047857] text-white"
                      }`}
                    >
                      {row.introApproved ? "Unapprove" : "Approve"}
                    </button>
                  )}
                </div>

                {!editing && row.intro && (
                  <p className="mt-2 line-clamp-2 max-w-3xl whitespace-pre-line text-[13px] text-[#6B7280]">{row.intro}</p>
                )}

                {editing && (
                  <div className="mt-3 max-w-3xl">
                    <textarea
                      value={draft}
                      onChange={(e) => setDraft(e.target.value.slice(0, SEO_MAX_INTRO))}
                      rows={5}
                      placeholder={`A short, original introduction to ${row.label} on VenCome.`}
                      className="w-full rounded-lg border border-[#E5E7EB] p-3 text-[13px] outline-none focus:border-[#305CDE]"
                    />
                    <div className="mt-2 flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => saveIntro(row.path)}
                        className="rounded-lg bg-[#0A1628] px-4 py-2 text-[13px] font-semibold text-white disabled:opacity-50"
                      >
                        {busy ? "Saving..." : "Save intro"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingPath(null)}
                        className="rounded-lg border border-[#E5E7EB] px-4 py-2 text-[13px] font-semibold text-[#374151]"
                      >
                        Cancel
                      </button>
                      <span className="ml-auto text-[12px] text-[#9CA3AF]">
                        {draft.length}/{SEO_MAX_INTRO}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}

function MarketsSection({ bookings, onToast }) {
  const [markets, setMarkets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_MARKET_FORM);
  const [saving, setSaving] = useState(false);
  const { confirm, ConfirmDialog } = useConfirm();

  const loadMarkets = async () => {
    setLoading(true);
    try {
      const token = getAdminToken();
      const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/markets`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setMarkets(data.markets || []);
      }
    } catch (err) {
      console.error("Failed to load markets:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMarkets();
  }, []);

  const bookingsForMarket = (market) => {
    const needles = [market.name, ...(market.cities || [])].map((s) => s.toLowerCase());
    return bookings.filter((b) => {
      const country = b.property?.location?.country?.toLowerCase() || "";
      const city = b.property?.location?.city?.toLowerCase() || "";
      return needles.some((n) => country.includes(n) || city.includes(n));
    }).length;
  };

  const openCreateForm = () => {
    setEditingId(null);
    setForm(EMPTY_MARKET_FORM);
    setShowForm(true);
  };

  const openEditForm = (market) => {
    setEditingId(market._id);
    setForm({
      name: market.name,
      flag: market.flag || "🌍",
      citiesText: (market.cities || []).join(", "),
      plannedCitiesText: (market.plannedCities || []).join(", "),
      status: market.status,
      phase: market.phase || "",
      currency: market.currency || "GBP",
      primaryLanguage: market.primaryLanguage || "English",
    });
    setShowForm(true);
  };

  const closeForm = () => {
    if (saving) return;
    setShowForm(false);
  };

  const handleSave = async () => {
    if (!form.name.trim()) {
      onToast("Market name is required");
      return;
    }
    setSaving(true);
    try {
      const token = getAdminToken();
      const payload = {
        name: form.name.trim(),
        flag: form.flag.trim() || "🌍",
        cities: form.citiesText.split(",").map((c) => c.trim()).filter(Boolean),
        plannedCities: form.plannedCitiesText.split(",").map((c) => c.trim()).filter(Boolean),
        status: form.status,
        phase: form.phase.trim(),
        currency: form.currency,
        primaryLanguage: form.primaryLanguage.trim() || "English",
      };
      const url = editingId
        ? `${import.meta.env.VITE_API_URL}/admin/markets/${editingId}`
        : `${import.meta.env.VITE_API_URL}/admin/markets`;
      const res = await fetch(url, {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        onToast(data.error || "Failed to save market");
        setSaving(false);
        return;
      }
      onToast(editingId ? "Market updated" : "Market created");
      setShowForm(false);
      await loadMarkets();
    } catch {
      onToast("Failed to save market");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (market) => {
    if (!(await confirm(`Delete "${market.name}"? This cannot be undone.`))) return;
    try {
      const token = getAdminToken();
      const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/markets/${market._id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error();
      onToast("Market deleted");
      setMarkets((current) => current.filter((m) => m._id !== market._id));
    } catch {
      onToast("Failed to delete market");
    }
  };

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[20px] font-extrabold text-[#0A1628]">Markets</h2>
          <p className="mt-1 text-[13px] text-[#6B7280]">Geographic market overview and expansion status</p>
        </div>
        <button
          type="button"
          onClick={openCreateForm}
          className="inline-flex items-center gap-2 rounded-lg bg-[#0A1628] px-4 py-2.5 text-[13px] font-semibold text-white"
        >
          <Plus size={15} />
          Create Market
        </button>
      </div>

      {loading ? (
        <div className="py-12 text-center text-[14px] text-[#6B7280]">Loading markets...</div>
      ) : markets.length === 0 ? (
        <div className="rounded-2xl border border-[#E5E7EB] bg-white py-12 text-center text-[14px] text-[#6B7280]">
          No markets yet — click "Create Market" to add your first one.
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 20, marginBottom: 24 }}>
          {markets.map((market) => {
            const meta = MARKET_STATUS_META[market.status] || MARKET_STATUS_META.planned;
            return (
              <div key={market._id} style={{ background: "#fff", borderRadius: 20, padding: 24, border: "1.5px solid #E5E7EB" }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <span style={{ fontSize: 28 }}>{market.flag}</span>
                    <div>
                      <p style={{ fontSize: 15, fontWeight: 700, color: "#0A1628", margin: 0 }}>{market.name}</p>
                      <span style={{ fontSize: 11, fontWeight: 700, color: meta.color, background: `${meta.color}18`, padding: "2px 8px", borderRadius: 999 }}>{meta.label}</span>
                    </div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <p style={{ fontSize: 24, fontWeight: 800, color: "#0A1628", margin: 0 }}>{bookingsForMarket(market)}</p>
                    <p style={{ fontSize: 11, color: "#9CA3AF", margin: 0 }}>bookings</p>
                  </div>
                </div>
                <p style={{ fontSize: 11, fontWeight: 700, color: "#16A34A", textTransform: "uppercase", letterSpacing: 0.5, margin: "0 0 6px" }}>Live</p>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 12 }}>
                  {(market.cities || []).length ? (
                    market.cities.map((city) => (
                      <span key={city} style={{ fontSize: 12, color: "#166534", background: "#DCFCE7", padding: "3px 10px", borderRadius: 999 }}>{city}</span>
                    ))
                  ) : (
                    <span style={{ fontSize: 12, color: "#9CA3AF" }}>Not launched yet</span>
                  )}
                </div>
                {(market.plannedCities || []).length > 0 && (
                  <>
                    <p style={{ fontSize: 11, fontWeight: 700, color: "#9CA3AF", textTransform: "uppercase", letterSpacing: 0.5, margin: "0 0 6px" }}>Planned — not launched</p>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 12 }}>
                      {market.plannedCities.map((city) => (
                        <span key={city} style={{ fontSize: 12, color: "#9CA3AF", border: "1px dashed #D1D5DB", padding: "2px 10px", borderRadius: 999 }}>{city}</span>
                      ))}
                    </div>
                  </>
                )}
                <p style={{ fontSize: 12, color: "#9CA3AF", margin: "0 0 16px" }}>{market.currency || "GBP"} · {market.primaryLanguage || "English"}</p>
                <div style={{ display: "flex", gap: 8, borderTop: "1px solid #F3F4F6", paddingTop: 12 }}>
                  <button
                    type="button"
                    onClick={() => openEditForm(market)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 text-[12px] font-medium text-[#111827]"
                  >
                    <Pencil size={12} />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(market)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#FCA5A5] bg-white px-3 py-1.5 text-[12px] font-medium text-[#DC2626]"
                  >
                    <Trash2 size={12} />
                    Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {markets.length > 0 ? (
        <div style={{ background: "#fff", borderRadius: 20, padding: 24, border: "1.5px solid #E5E7EB" }}>
          <h3 style={{ fontSize: 16, fontWeight: 700, color: "#0A1628", marginBottom: 16 }}>Expansion Roadmap</h3>
          {markets
            .slice()
            .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
            .map((market) => {
              const meta = MARKET_STATUS_META[market.status] || MARKET_STATUS_META.planned;
              return (
                <div key={market._id} style={{ display: "flex", alignItems: "center", gap: 16, padding: "12px 0", borderBottom: "1px solid #F3F4F6" }}>
                  <span style={{ fontSize: 13, fontWeight: 700, color: "#0A1628", width: 90, flexShrink: 0 }}>{market.phase || "—"}</span>
                  <span style={{ fontSize: 14, color: "#374151", flex: 1 }}>
                    {market.name} — live: {(market.cities || []).join(", ") || "none yet"}
                    {(market.plannedCities || []).length > 0 ? ` · planned: ${market.plannedCities.join(", ")}` : ""}
                  </span>
                  <span style={{ fontSize: 12, fontWeight: 700, color: meta.color, background: `${meta.color}18`, padding: "3px 12px", borderRadius: 999 }}>{meta.label}</span>
                </div>
              );
            })}
        </div>
      ) : null}

      {ConfirmDialog}

      <Modal isOpen={showForm} onClose={closeForm}>
        <h3 style={{ fontSize: 18, fontWeight: 700, color: "#0A1628", marginBottom: 16 }}>
          {editingId ? "Edit Market" : "Create Market"}
        </h3>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ display: "flex", gap: 10 }}>
            <input
              type="text"
              placeholder="Flag emoji"
              value={form.flag}
              onChange={(e) => setForm((f) => ({ ...f, flag: e.target.value }))}
              style={{ width: 70, border: "1px solid #E5E7EB", borderRadius: 10, padding: "10px 12px", fontSize: 18, textAlign: "center" }}
            />
            <input
              type="text"
              placeholder="Market name (e.g. United Kingdom)"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              style={{ flex: 1, border: "1px solid #E5E7EB", borderRadius: 10, padding: "10px 12px", fontSize: 14 }}
            />
          </div>
          <input
            type="text"
            placeholder="Live cities — launched, comma separated (e.g. London)"
            value={form.citiesText}
            onChange={(e) => setForm((f) => ({ ...f, citiesText: e.target.value }))}
            style={{ border: "1px solid #E5E7EB", borderRadius: 10, padding: "10px 12px", fontSize: 14 }}
          />
          <input
            type="text"
            placeholder="Planned cities — not launched yet (e.g. Manchester, Birmingham)"
            value={form.plannedCitiesText}
            onChange={(e) => setForm((f) => ({ ...f, plannedCitiesText: e.target.value }))}
            style={{ border: "1px solid #E5E7EB", borderRadius: 10, padding: "10px 12px", fontSize: 14 }}
          />
          <div style={{ display: "flex", gap: 10 }}>
            <select
              value={form.status}
              onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
              style={{ flex: 1, border: "1px solid #E5E7EB", borderRadius: 10, padding: "10px 12px", fontSize: 14 }}
            >
              <option value="active">Active</option>
              <option value="coming_soon">Coming Soon</option>
              <option value="planned">Planned</option>
            </select>
            <input
              type="text"
              placeholder="Phase (e.g. Phase 1)"
              value={form.phase}
              onChange={(e) => setForm((f) => ({ ...f, phase: e.target.value }))}
              style={{ flex: 1, border: "1px solid #E5E7EB", borderRadius: 10, padding: "10px 12px", fontSize: 14 }}
            />
          </div>
          <div style={{ display: "flex", gap: 10 }}>
            <select
              value={form.currency}
              onChange={(e) => setForm((f) => ({ ...f, currency: e.target.value }))}
              style={{ flex: 1, border: "1px solid #E5E7EB", borderRadius: 10, padding: "10px 12px", fontSize: 14 }}
            >
              <option>GBP</option>
              <option>USD</option>
              <option>EUR</option>
              <option>AED</option>
              <option>SAR</option>
            </select>
            <input
              type="text"
              placeholder="Primary language (e.g. English)"
              value={form.primaryLanguage}
              onChange={(e) => setForm((f) => ({ ...f, primaryLanguage: e.target.value }))}
              style={{ flex: 1, border: "1px solid #E5E7EB", borderRadius: 10, padding: "10px 12px", fontSize: 14 }}
            />
          </div>
        </div>
        <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 20 }}>
          <button
            type="button"
            onClick={closeForm}
            disabled={saving}
            style={{ border: "1px solid #E5E7EB", color: "#111827", background: "white", borderRadius: 10, padding: "10px 18px", fontSize: 14, fontWeight: 600, cursor: saving ? "not-allowed" : "pointer" }}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            style={{ border: "none", color: "white", background: "#0A1628", borderRadius: 10, padding: "10px 18px", fontSize: 14, fontWeight: 600, cursor: saving ? "not-allowed" : "pointer", opacity: saving ? 0.7 : 1 }}
          >
            {saving ? "Saving..." : editingId ? "Save Changes" : "Create Market"}
          </button>
        </div>
      </Modal>
    </>
  );
}

function BroadcastSection({ users, stats }) {
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [target, setTarget] = useState("all");
  const [specificUserIds, setSpecificUserIds] = useState([]);
  const [userSearch, setUserSearch] = useState("");
  const [scheduledFor, setScheduledFor] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const [templates, setTemplates] = useState([]);
  const [showSaveTemplate, setShowSaveTemplate] = useState(false);
  const { confirm, ConfirmDialog } = useConfirm();
  const [templateName, setTemplateName] = useState("");
  const [testNote, setTestNote] = useState("");

  const [history, setHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(true);


  const loadTemplates = useCallback(async () => {
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/broadcast/templates`, {
        headers: { Authorization: `Bearer ${getAdminToken()}` },
      });
      if (res.ok) setTemplates((await res.json()).templates || []);
    } catch (err) {
      console.error("Failed to load templates:", err);
    }
  }, []);

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/broadcast/history`, {
        headers: { Authorization: `Bearer ${getAdminToken()}` },
      });
      if (res.ok) setHistory((await res.json()).broadcasts || []);
    } catch (err) {
      console.error("Failed to load broadcast history:", err);
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTemplates();
    loadHistory();
  }, [loadTemplates, loadHistory]);

  // Hosts grouped by what they have listed (drafts / live listings / none).
  const [audiences, setAudiences] = useState(null);
  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/broadcast/audiences`, { headers: { Authorization: `Bearer ${getAdminToken()}` } });
        if (res.ok) setAudiences(await res.json());
      } catch (err) {
        console.error("Failed to load broadcast audiences:", err);
      }
    })();
  }, []);

  // Platform-wide totals (stats), not the one page of users this has.
  const targetCount =
    target === "all" ? stats.totalUsers ?? 0 :
    target === "hosts" ? stats.totalHosts ?? 0 :
    target === "specific" ? specificUserIds.length :
    ["hostsWithDrafts", "hostsWithListings", "hostsNoListings"].includes(target) ? audiences?.[target] ?? 0 :
    stats.totalCustomers ?? 0;

  const filteredUserOptions = users.filter((u) => {
    if (!userSearch.trim()) return true;
    const q = userSearch.toLowerCase();
    const name = u.displayName || `${u.firstName || ""} ${u.lastName || ""}`.trim();
    return name.toLowerCase().includes(q) || (u.email || "").toLowerCase().includes(q);
  });

  const toggleSpecificUser = (userId) => {
    setSpecificUserIds((current) =>
      current.includes(userId) ? current.filter((id) => id !== userId) : [...current, userId]
    );
    setSent(false);
  };

  const handleSend = async () => {
    if (!subject || !message) { setError("Subject and message are required"); return; }
    if (target === "specific" && specificUserIds.length === 0) { setError("Select at least one recipient"); return; }
    setSending(true);
    setError("");
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/broadcast`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${getAdminToken()}` },
        body: JSON.stringify({
          subject,
          message,
          target,
          userIds: target === "specific" ? specificUserIds : undefined,
          scheduledFor: scheduledFor || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setSent(true);
        setSubject("");
        setMessage("");
        setScheduledFor("");
        setSpecificUserIds([]);
        loadHistory();
      } else {
        setError(data.error || "Failed to send broadcast");
      }
    } catch {
      setError("Something went wrong");
    } finally {
      setSending(false);
    }
  };

  // The broadcast exactly as recipients get it, to the signed-in admin only.
  const handleSendTest = async () => {
    setTestNote("");
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/broadcast/test`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${getAdminToken()}` },
        body: JSON.stringify({ subject, message }),
      });
      const data = await res.json().catch(() => ({}));
      setTestNote(res.ok ? `Test sent to ${data.sentTo}.` : data.error || "Couldn't send the test");
    } catch {
      setTestNote("Couldn't send the test");
    }
  };

  const handleSaveTemplate = async () => {
    if (!templateName.trim() || !subject || !message) return;
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/broadcast/templates`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${getAdminToken()}` },
        body: JSON.stringify({ name: templateName.trim(), subject, message }),
      });
      if (!res.ok) throw new Error();
      setShowSaveTemplate(false);
      setTemplateName("");
      loadTemplates();
    } catch {
      setError("Failed to save template");
    }
  };

  const handleLoadTemplate = (template) => {
    setSubject(template.subject);
    setMessage(template.message);
    setSent(false);
  };

  const handleDeleteTemplate = async (template) => {
    if (!(await confirm(`Delete template "${template.name}"?`))) return;
    try {
      await fetch(`${import.meta.env.VITE_API_URL}/admin/broadcast/templates/${template._id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${getAdminToken()}` },
      });
      loadTemplates();
    } catch (err) {
      console.error("Failed to delete template:", err);
    }
  };

  const handleCancelScheduled = async (broadcast) => {
    if (!(await confirm("Cancel this scheduled broadcast?"))) return;
    try {
      await fetch(`${import.meta.env.VITE_API_URL}/admin/broadcast/${broadcast._id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${getAdminToken()}` },
      });
      loadHistory();
    } catch (err) {
      console.error("Failed to cancel broadcast:", err);
    }
  };

  return (
    <>
      {ConfirmDialog}

      <div className="mb-6">
        <h2 className="text-[20px] font-extrabold text-[#0A1628]">Broadcast</h2>
        <p className="mt-1 text-[13px] text-[#6B7280]">Send announcements and updates to your users</p>
      </div>

      {/* One column on phones: two columns pushed the page sideways there. */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-[2fr_1fr]">
        <div style={{ background: "#fff", borderRadius: 20, padding: 32, border: "1.5px solid #E5E7EB" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
            <h3 style={{ fontSize: 16, fontWeight: 700, color: "#0A1628", margin: 0 }}>Compose Broadcast</h3>
            {templates.length > 0 && (
              <select
                defaultValue=""
                onChange={(e) => {
                  const tpl = templates.find((t) => t._id === e.target.value);
                  if (tpl) handleLoadTemplate(tpl);
                  e.target.value = "";
                }}
                style={{ border: "1px solid #E5E7EB", borderRadius: 8, padding: "6px 10px", fontSize: 12, color: "#374151" }}
              >
                <option value="" disabled>Load template...</option>
                {templates.map((t) => (
                  <option key={t._id} value={t._id}>{t.name}</option>
                ))}
              </select>
            )}
          </div>

          {sent && (
            <div style={{ background: "#DCFCE7", border: "1px solid #BBF7D0", borderRadius: 10, padding: 14, marginBottom: 16 }}>
              <p style={{ fontSize: 14, color: "#16A34A", fontWeight: 600, margin: 0 }}>✓ Broadcast sent successfully to {targetCount} users</p>
            </div>
          )}
          {error && <p style={{ fontSize: 13, color: "#DC2626", marginBottom: 12 }}>{error}</p>}

          <div style={{ marginBottom: 16 }}>
            <label style={{ fontSize: 13, fontWeight: 600, color: "#374151", display: "block", marginBottom: 6 }}>Send to</label>
            <select value={target} onChange={e => { setTarget(e.target.value); setSent(false); }} style={{ width: "100%", padding: "10px 14px", border: "1.5px solid #E5E7EB", borderRadius: 10, fontSize: 14, color: "#374151", outline: "none" }}>
              <option value="all">All Users ({stats.totalUsers ?? 0})</option>
              <option value="hosts">Hosts only ({stats.totalHosts ?? 0})</option>
              <option value="customers">Customers only ({stats.totalCustomers ?? 0})</option>
              <option value="hostsWithDrafts">Hosts with a draft listing ({audiences?.hostsWithDrafts ?? "…"})</option>
              <option value="hostsWithListings">Hosts with a live listing ({audiences?.hostsWithListings ?? "…"})</option>
              <option value="hostsNoListings">Hosts with no listings or drafts ({audiences?.hostsNoListings ?? "…"})</option>
              <option value="specific">Specific users...</option>
            </select>
          </div>

          {target === "specific" && (
            <div style={{ marginBottom: 16 }}>
              <label style={{ fontSize: 13, fontWeight: 600, color: "#374151", display: "block", marginBottom: 6 }}>
                Recipients ({specificUserIds.length} selected)
              </label>
              <input
                type="text"
                placeholder="Search by name or email..."
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                style={{ width: "100%", padding: "8px 12px", border: "1.5px solid #E5E7EB", borderRadius: 10, fontSize: 13, marginBottom: 8, boxSizing: "border-box" }}
              />
              <div style={{ maxHeight: 220, overflowY: "auto", border: "1px solid #E5E7EB", borderRadius: 10 }}>
                {filteredUserOptions.slice(0, 100).map((u) => {
                  const name = u.displayName || `${u.firstName || ""} ${u.lastName || ""}`.trim() || u.email;
                  const checked = specificUserIds.includes(u._id);
                  return (
                    <label key={u._id} style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 12px", borderBottom: "1px solid #F3F4F6", cursor: "pointer", fontSize: 13 }}>
                      <input type="checkbox" checked={checked} onChange={() => toggleSpecificUser(u._id)} />
                      <span style={{ flex: 1, color: "#111827" }}>{name}</span>
                      <span style={{ color: "#9CA3AF", fontSize: 12 }}>{u.email}</span>
                    </label>
                  );
                })}
                {filteredUserOptions.length === 0 && (
                  <p style={{ padding: 12, fontSize: 13, color: "#9CA3AF", margin: 0 }}>No users match "{userSearch}"</p>
                )}
              </div>
            </div>
          )}

          <div style={{ marginBottom: 16 }}>
            <label style={{ fontSize: 13, fontWeight: 600, color: "#374151", display: "block", marginBottom: 6 }}>Subject</label>
            <input value={subject} onChange={e => { setSubject(e.target.value); setSent(false); }} placeholder="e.g. Important update from VenCome" style={{ width: "100%", padding: "10px 14px", border: "1.5px solid #E5E7EB", borderRadius: 10, fontSize: 14, color: "#374151", outline: "none", boxSizing: "border-box" }} />
          </div>
          <div style={{ marginBottom: 16 }}>
            <label style={{ fontSize: 13, fontWeight: 600, color: "#374151", display: "block", marginBottom: 6 }}>Message</label>
            <textarea value={message} onChange={e => { setMessage(e.target.value); setSent(false); }} placeholder="Write your message here..." rows={8} style={{ width: "100%", padding: "10px 14px", border: "1.5px solid #E5E7EB", borderRadius: 10, fontSize: 14, color: "#374151", outline: "none", resize: "vertical", boxSizing: "border-box", fontFamily: "inherit" }} />
          </div>
          <div style={{ marginBottom: 20 }}>
            <label style={{ fontSize: 13, fontWeight: 600, color: "#374151", display: "block", marginBottom: 6 }}>Schedule for later (optional)</label>
            <input
              type="datetime-local"
              value={scheduledFor}
              onChange={(e) => { setScheduledFor(e.target.value); setSent(false); }}
              style={{ padding: "10px 14px", border: "1.5px solid #E5E7EB", borderRadius: 10, fontSize: 14, color: "#374151", outline: "none" }}
            />
          </div>

          <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
            <button onClick={handleSend} disabled={sending} style={{ padding: "14px 32px", background: "#0A1628", color: "#fff", border: "none", borderRadius: 10, fontSize: 15, fontWeight: 700, cursor: sending ? "not-allowed" : "pointer", opacity: sending ? 0.7 : 1 }}>
              {sending ? "Sending..." : scheduledFor ? `Schedule for ${targetCount} user${targetCount === 1 ? "" : "s"}` : `Send to ${targetCount} user${targetCount === 1 ? "" : "s"}`}
            </button>
            <button
              type="button"
              onClick={handleSendTest}
              disabled={!subject || !message || sending}
              style={{ padding: "14px 20px", background: "white", color: "#111827", border: "1.5px solid #E5E7EB", borderRadius: 10, fontSize: 14, fontWeight: 600, cursor: (!subject || !message) ? "not-allowed" : "pointer", opacity: (!subject || !message) ? 0.5 : 1 }}
            >
              Send test to myself
            </button>
            <button
              type="button"
              onClick={() => setShowSaveTemplate(true)}
              disabled={!subject || !message}
              style={{ padding: "14px 20px", background: "white", color: "#111827", border: "1.5px solid #E5E7EB", borderRadius: 10, fontSize: 14, fontWeight: 600, cursor: (!subject || !message) ? "not-allowed" : "pointer", opacity: (!subject || !message) ? 0.5 : 1 }}
            >
              Save as Template
            </button>
          </div>

          {testNote && <p style={{ fontSize: 13, color: "#374151", marginTop: 10 }}>{testNote}</p>}

          {showSaveTemplate && (
            <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
              <input
                type="text"
                placeholder="Template name"
                value={templateName}
                onChange={(e) => setTemplateName(e.target.value)}
                style={{ flex: 1, border: "1px solid #E5E7EB", borderRadius: 8, padding: "8px 12px", fontSize: 13 }}
              />
              <button type="button" onClick={handleSaveTemplate} style={{ border: "none", background: "#0A1628", color: "white", borderRadius: 8, padding: "8px 14px", fontSize: 12, fontWeight: 600 }}>Save</button>
              <button type="button" onClick={() => { setShowSaveTemplate(false); setTemplateName(""); }} style={{ border: "1px solid #E5E7EB", background: "white", borderRadius: 8, padding: "8px 14px", fontSize: 12, fontWeight: 600 }}>Cancel</button>
            </div>
          )}

          {templates.length > 0 && (
            <div style={{ marginTop: 20, borderTop: "1px solid #F3F4F6", paddingTop: 16 }}>
              <p style={{ fontSize: 12, fontWeight: 700, color: "#6B7280", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 10 }}>Templates</p>
              {templates.map((t) => (
                <div key={t._id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "6px 0" }}>
                  <span style={{ fontSize: 13, color: "#111827" }}>{t.name}</span>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button type="button" onClick={() => handleLoadTemplate(t)} style={{ border: "none", background: "none", color: "#305CDE", fontSize: 12, fontWeight: 600, cursor: "pointer" }}>Load</button>
                    <button type="button" onClick={() => handleDeleteTemplate(t)} style={{ border: "none", background: "none", color: "#DC2626", fontSize: 12, fontWeight: 600, cursor: "pointer" }}>Delete</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ background: "#fff", borderRadius: 20, padding: 24, border: "1.5px solid #E5E7EB" }}>
            <h3 style={{ fontSize: 15, fontWeight: 700, color: "#0A1628", marginBottom: 16 }}>Audience</h3>
            {[
              { label: "Total Users", value: stats.totalUsers ?? "…", color: "#305CDE" },
              { label: "Hosts", value: stats.totalHosts ?? "…", color: "#16A34A" },
              { label: "Customers", value: stats.totalCustomers ?? "…", color: "#D97706" },
            ].map(item => (
              <div key={item.label} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 0", borderBottom: "1px solid #F3F4F6" }}>
                <span style={{ fontSize: 14, color: "#374151" }}>{item.label}</span>
                <span style={{ fontSize: 16, fontWeight: 800, color: item.color }}>{item.value}</span>
              </div>
            ))}
          </div>
          <div style={{ background: "#FEF3C7", borderRadius: 20, padding: 20, border: "1px solid #FDE68A" }}>
            <p style={{ fontSize: 13, fontWeight: 700, color: "#92400E", marginBottom: 6 }}>⚠️ Before you send</p>
            <p style={{ fontSize: 13, color: "#92400E", margin: 0, lineHeight: 1.5 }}>Broadcast emails send immediately unless scheduled for later. This action cannot be undone.</p>
          </div>

          <div style={{ background: "#fff", borderRadius: 20, padding: 24, border: "1.5px solid #E5E7EB" }}>
            <h3 style={{ fontSize: 15, fontWeight: 700, color: "#0A1628", marginBottom: 16 }}>History</h3>
            {historyLoading ? (
              <p style={{ fontSize: 13, color: "#9CA3AF" }}>Loading...</p>
            ) : history.length === 0 ? (
              <p style={{ fontSize: 13, color: "#9CA3AF" }}>No broadcasts sent yet.</p>
            ) : (
              <div style={{ maxHeight: 400, overflowY: "auto" }}>
                {history.map((b) => (
                  <div key={b._id} style={{ padding: "10px 0", borderBottom: "1px solid #F3F4F6" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                      <p style={{ fontSize: 13, fontWeight: 600, color: "#111827", margin: 0 }}>{b.subject}</p>
                      <span style={{
                        fontSize: 10, fontWeight: 700, textTransform: "uppercase", padding: "2px 8px", borderRadius: 999,
                        color: b.status === "sent" ? "#16A34A" : b.status === "scheduled" ? "#D97706" : b.status === "cancelled" ? "#6B7280" : "#DC2626",
                        background: b.status === "sent" ? "rgba(22,163,74,0.1)" : b.status === "scheduled" ? "rgba(217,119,6,0.1)" : b.status === "cancelled" ? "rgba(107,114,128,0.1)" : "rgba(220,38,38,0.1)",
                      }}>
                        {b.status}
                      </span>
                    </div>
                    <p style={{ fontSize: 12, color: "#6B7280", margin: "2px 0 0" }}>
                      {b.target}{b.recipientCount ? ` · ${b.recipientCount} recipient${b.recipientCount === 1 ? "" : "s"}` : ""} · {formatDate(b.status === "scheduled" ? b.scheduledFor : b.sentAt || b.createdAt)}
                    </p>
                    {b.status === "scheduled" && (
                      <button type="button" onClick={() => handleCancelScheduled(b)} style={{ border: "none", background: "none", color: "#DC2626", fontSize: 12, fontWeight: 600, cursor: "pointer", marginTop: 4, padding: 0 }}>
                        Cancel
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
      <SystemEmailTemplates />
    </>
  );
}

// System emails (server utils/emailTemplates.js): pick one, edit its subject,
// heading and body with a live preview, send yourself a test, save, or reset
// to the default wording. Saves and resets are audit-logged server-side.
function SystemEmailTemplates() {
  const [templates, setTemplates] = useState([]);
  const [selectedKey, setSelectedKey] = useState(null);
  const [draft, setDraft] = useState({ subject: "", heading: "", body: "" });
  const [previewHtml, setPreviewHtml] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const bodyRef = useRef(null);
  const api = (path, options = {}) =>
    fetch(`${import.meta.env.VITE_API_URL}/admin/email-templates${path}`, {
      ...options,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${getAdminToken()}` },
    });

  const load = useCallback(async (keepKey) => {
    const res = await api("");
    if (!res.ok) return;
    const list = (await res.json()).templates || [];
    setTemplates(list);
    const chosen = list.find((t) => t.key === keepKey) || list[0];
    if (chosen) {
      setSelectedKey(chosen.key);
      setDraft({ ...(chosen.current || chosen.default) });
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const selected = templates.find((t) => t.key === selectedKey);

  // Live preview of the unsaved wording, rendered by the server exactly as sent.
  useEffect(() => {
    if (!selectedKey) return;
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const res = await api(`/${selectedKey}/preview`, { method: "POST", body: JSON.stringify(draft) });
        const data = res.ok ? await res.json() : null;
        if (active) {
          setPreviewHtml(data?.html || "");
          if (!res.ok) setNote("Couldn't load the preview.");
        }
      } catch {
        if (active) {
          setPreviewHtml("");
          setNote("Couldn't load the preview.");
        }
      }
    }, 400);
    return () => { active = false; clearTimeout(timer); };
  }, [selectedKey, draft]);

  const choose = (template) => {
    setSelectedKey(template.key);
    setDraft({ ...(template.current || template.default) });
    setNote("");
  };

  const insertVariable = (name) => {
    const el = bodyRef.current;
    const variable = `{{${name}}}`;
    if (!el) return setDraft((d) => ({ ...d, body: `${d.body}${variable}` }));
    const { selectionStart: start, selectionEnd: end } = el;
    setDraft((d) => ({ ...d, body: d.body.slice(0, start) + variable + d.body.slice(end) }));
  };

  const run = async (fn) => {
    setBusy(true);
    setNote("");
    try {
      await fn();
    } catch (err) {
      setNote(err.message || "Something went wrong");
    } finally {
      setBusy(false);
    }
  };

  const save = () =>
    run(async () => {
      const res = await api(`/${selectedKey}`, { method: "PUT", body: JSON.stringify(draft) });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "Couldn't save");
      await load(selectedKey);
      setNote("Saved — this wording is used from now on.");
    });

  const reset = () => {
    if (!window.confirm(`Reset "${selected?.name}" to the default wording? Your edits to it will be lost.`)) return;
    run(async () => {
      const res = await api(`/${selectedKey}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Couldn't reset");
      await load(selectedKey);
      setNote("Reset to the default wording.");
    });
  };

  const sendTest = () =>
    run(async () => {
      const res = await api(`/${selectedKey}/test`, { method: "POST", body: JSON.stringify(draft) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Couldn't send the test");
      setNote(`Test sent to ${data.sentTo}.`);
    });

  const field = { width: "100%", padding: "10px 12px", border: "1.5px solid #E5E7EB", borderRadius: 10, fontSize: 14, boxSizing: "border-box" };

  return (
    <div style={{ background: "#fff", borderRadius: 16, border: "1px solid #E5E7EB", padding: 24, marginTop: 24 }}>
      <h3 style={{ fontSize: 16, fontWeight: 800, color: "#0A1628", margin: 0 }}>Email templates</h3>
      <p style={{ fontSize: 13, color: "#6B7280", margin: "4px 0 16px" }}>
        Every system email. Edit the wording, preview it, and send yourself a test before saving.
      </p>
      <div style={{ display: "flex", gap: 20, flexWrap: "wrap" }}>
        <div style={{ flex: "0 0 220px", display: "flex", flexDirection: "column", gap: 6 }}>
          {templates.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => choose(t)}
              style={{
                textAlign: "left",
                padding: "10px 12px",
                borderRadius: 10,
                border: `1.5px solid ${t.key === selectedKey ? "#0A1628" : "#E5E7EB"}`,
                background: t.key === selectedKey ? "#0A1628" : "#fff",
                color: t.key === selectedKey ? "#fff" : "#0A1628",
                fontSize: 13,
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              {t.name}
              {t.current && <span style={{ marginLeft: 6, fontSize: 11, opacity: 0.8 }}>· edited</span>}
            </button>
          ))}
        </div>

        {selected && (
          <div style={{ flex: "1 1 320px", minWidth: 0 }}>
            <p style={{ fontSize: 13, color: "#6B7280", margin: "0 0 12px" }}>{selected.description}</p>
            <label style={{ fontSize: 12, fontWeight: 700, color: "#374151" }}>Subject</label>
            <input value={draft.subject} onChange={(e) => setDraft((d) => ({ ...d, subject: e.target.value }))} style={{ ...field, margin: "4px 0 12px" }} />
            <label style={{ fontSize: 12, fontWeight: 700, color: "#374151" }}>Heading</label>
            <input value={draft.heading} onChange={(e) => setDraft((d) => ({ ...d, heading: e.target.value }))} style={{ ...field, margin: "4px 0 12px" }} />
            <label style={{ fontSize: 12, fontWeight: 700, color: "#374151" }}>Body</label>
            <textarea
              ref={bodyRef}
              value={draft.body}
              onChange={(e) => setDraft((d) => ({ ...d, body: e.target.value }))}
              rows={10}
              style={{ ...field, margin: "4px 0 6px", fontFamily: "inherit", resize: "vertical" }}
            />
            <p style={{ fontSize: 12, color: "#6B7280", margin: "0 0 8px" }}>
              Blank line = new paragraph. **text** = bold. Click a variable to insert it:
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 14 }}>
              {selected.variables.map((name) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => insertVariable(name)}
                  style={{ padding: "4px 10px", borderRadius: 999, border: "1px solid #C7D2FE", background: "#EEF2FF", color: "#305CDE", fontSize: 12, fontWeight: 600, cursor: "pointer" }}
                >
                  {`{{${name}}}`}
                </button>
              ))}
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button type="button" onClick={save} disabled={busy} style={{ padding: "10px 18px", background: "#0A1628", color: "#fff", border: "none", borderRadius: 10, fontSize: 14, fontWeight: 700, cursor: "pointer" }}>
                Save
              </button>
              <button type="button" onClick={sendTest} disabled={busy} style={{ padding: "10px 18px", background: "#fff", color: "#111827", border: "1.5px solid #E5E7EB", borderRadius: 10, fontSize: 14, fontWeight: 600, cursor: "pointer" }}>
                Send test to myself
              </button>
              <button type="button" onClick={reset} disabled={busy || !selected.current} style={{ padding: "10px 18px", background: "#fff", color: "#DC2626", border: "1.5px solid #FECACA", borderRadius: 10, fontSize: 14, fontWeight: 600, cursor: selected.current ? "pointer" : "not-allowed", opacity: selected.current ? 1 : 0.5 }}>
                Reset to default
              </button>
            </div>
            {note && <p style={{ fontSize: 13, color: "#374151", marginTop: 10 }}>{note}</p>}
          </div>
        )}

        {selected && (
          <div style={{ flex: "1 1 320px", minWidth: 0 }}>
            <p style={{ fontSize: 12, fontWeight: 700, color: "#374151", margin: "0 0 6px" }}>Preview (sample details)</p>
            <iframe title="Email preview" srcDoc={previewHtml} sandbox="" style={{ width: "100%", height: 520, border: "1px solid #E5E7EB", borderRadius: 12, background: "#f4f4f7" }} />
          </div>
        )}
      </div>
    </div>
  );
}

// Where visitors come from (country) and how they found the site
// (referrer source) -- backed by the lightweight in-house tracker in
// root.jsx/routes/visitorTracking.js, not GA4 (no GA4 API wiring yet).
function VisitorAnalyticsPanel() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [days, setDays] = useState(30);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const token = getAdminToken();
        const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/analytics/visitors?days=${days}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setData(res.ok ? await res.json() : null);
      } catch {
        setData(null);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [days]);

  const maxCountry = Math.max(1, ...(data?.byCountry || []).map((r) => r.count));
  const maxSource = Math.max(1, ...(data?.bySource || []).map((r) => r.count));

  return (
    <div className="mb-6 overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E7EB] px-5 py-4">
        <div>
          <h3 className="text-[15px] font-bold text-[#0A1628]">Where visitors come from</h3>
          <p className="mt-0.5 text-[12px] text-[#6B7280]">{data?.total ?? "…"} visits tracked</p>
        </div>
        <select
          value={days}
          onChange={(e) => setDays(Number(e.target.value))}
          className="h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[13px] text-[#111827] outline-none"
        >
          <option value={7}>Last 7 days</option>
          <option value={30}>Last 30 days</option>
          <option value={90}>Last 90 days</option>
          <option value={365}>Last year</option>
        </select>
      </div>

      {loading ? (
        <div className="px-5 py-8 text-center text-[13px] text-[#6B7280]">Loading...</div>
      ) : !data?.total ? (
        <div className="px-5 py-8 text-center text-[13px] text-[#6B7280]">
          No visits tracked yet in this range.
        </div>
      ) : (
        <div className="grid gap-6 p-5 md:grid-cols-2">
          <div>
            <p className="mb-3 text-[12px] font-bold uppercase tracking-wide text-[#6B7280]">By country</p>
            <div className="flex flex-col gap-2">
              {data.byCountry.map((row) => (
                <div key={row.country} className="flex items-center gap-3">
                  <span className="w-10 shrink-0 text-[12px] font-medium text-[#374151]">{row.country}</span>
                  <div className="h-2 flex-1 rounded-full bg-[#F3F4F6]">
                    <div
                      className="h-2 rounded-full bg-[#305CDE]"
                      style={{ width: `${(row.count / maxCountry) * 100}%` }}
                    />
                  </div>
                  <span className="w-8 shrink-0 text-right text-[12px] text-[#6B7280]">{row.count}</span>
                </div>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-3 text-[12px] font-bold uppercase tracking-wide text-[#6B7280]">How they found us</p>
            <div className="flex flex-col gap-2">
              {data.bySource.map((row) => (
                <div key={row.source} className="flex items-center gap-3">
                  <span className="w-16 shrink-0 truncate text-[12px] font-medium capitalize text-[#374151]">{row.source}</span>
                  <div className="h-2 flex-1 rounded-full bg-[#F3F4F6]">
                    <div
                      className="h-2 rounded-full bg-[#16A34A]"
                      style={{ width: `${(row.count / maxSource) * 100}%` }}
                    />
                  </div>
                  <span className="w-8 shrink-0 text-right text-[12px] text-[#6B7280]">{row.count}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// What visitors searched for (and what found nothing), and how many get from
// searching to a paid booking -- from routes/siteEvents.js.
function SearchAnalyticsPanel() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [days, setDays] = useState(30);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const token = getAdminToken();
        const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/analytics/searches?days=${days}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setData(res.ok ? await res.json() : null);
      } catch {
        setData(null);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [days]);

  const label = (row) => [row.q, row.category, row.subcategory].filter(Boolean).join(" · ") || "(all spaces)";
  const top = data?.funnel?.[0]?.count || 0;
  const searchList = (title, rows, empty, showResults) => (
    <div>
      <p className="mb-3 text-[12px] font-bold uppercase tracking-wide text-[#6B7280]">{title}</p>
      {rows?.length ? (
        <div className="flex flex-col gap-2">
          {rows.map((row) => (
            <div key={label(row)} className="flex items-center gap-3 text-[13px]">
              <span className="min-w-0 flex-1 truncate text-[#374151]">{label(row)}</span>
              {showResults && <span className="shrink-0 text-[12px] text-[#6B7280]">{row.results} found</span>}
              <span className="w-10 shrink-0 text-right text-[12px] font-semibold text-[#0A1628]">{row.count}×</span>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-[13px] text-[#6B7280]">{empty}</p>
      )}
    </div>
  );

  return (
    <div className="mb-6 overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E7EB] px-5 py-4">
        <div>
          <h3 className="text-[15px] font-bold text-[#0A1628]">Searches and drop-off</h3>
          <p className="mt-0.5 text-[12px] text-[#6B7280]">What people search for, and where they stop before booking</p>
        </div>
        <select
          value={days}
          onChange={(e) => setDays(Number(e.target.value))}
          className="h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[13px] text-[#111827] outline-none"
        >
          <option value={7}>Last 7 days</option>
          <option value={30}>Last 30 days</option>
          <option value={90}>Last 90 days</option>
          <option value={365}>Last year</option>
        </select>
      </div>
      {loading ? (
        <div className="px-5 py-8 text-center text-[13px] text-[#6B7280]">Loading...</div>
      ) : !data ? (
        <div className="px-5 py-8 text-center text-[13px] text-[#6B7280]">Could not load this report.</div>
      ) : (
        <div className="grid gap-6 p-5 md:grid-cols-3">
          <div>
            <p className="mb-3 text-[12px] font-bold uppercase tracking-wide text-[#6B7280]">Visitors at each step</p>
            <div className="flex flex-col gap-3">
              {(data.funnel || []).map((step) => (
                <div key={step.step}>
                  <div className="flex justify-between text-[13px]">
                    <span className="text-[#374151]">{step.step}</span>
                    <span className="font-semibold text-[#0A1628]">{step.count}</span>
                  </div>
                  <div className="mt-1 h-2 rounded-full bg-[#F3F4F6]">
                    <div className="h-2 rounded-full bg-[#305CDE]" style={{ width: `${top ? Math.min(100, (step.count / top) * 100) : 0}%` }} />
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-3 text-[11px] text-[#9CA3AF]">The last two steps count bookings, not visitors.</p>
          </div>
          {searchList("Top searches", data.topSearches, "No searches yet in this range.", true)}
          {searchList("Searches that found nothing", data.searchesWithNoResults, "None. Every search found something.", false)}
        </div>
      )}
    </div>
  );
}

function AnalyticsSection({ chartData, categoryData, stats, bookings, livePayments, paymentStats, loading }) {
  const [chartRange, setChartRange] = useState("1Y");

  const filterChartData = (data, range) => {
    if (!data.length) return data;
    const cutoffs = { "7D": 7, "1M": 30, "3M": 90, "6M": 180, "1Y": 365 };
    const days = cutoffs[range] || 365;
    const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    return data.filter((item) => {
      if (!item.date) return true;
      return new Date(item.date) >= cutoff;
    });
  };

  const activeChartData = filterChartData(chartData, chartRange);
  const totalRevenue = livePayments.reduce((sum, p) => sum + (p.amount || 0), 0);
  const confirmedBookings = bookings.filter((b) => b.status === "confirmed" || b.status === "completed").length;
  const pendingBookings = bookings.filter((b) => b.status === "pending").length;
  const cancelledBookings = bookings.filter((b) => b.status === "cancelled").length;
  const conversionRate = bookings.length > 0 ? Math.round((confirmedBookings / bookings.length) * 100) : 0;

  const statCards = [
    { label: "Total Revenue", value: formatCurrency(paymentStats.gmv || totalRevenue), sub: "All time", color: "#16A34A", bg: "rgba(22,163,74,0.08)" },
    { label: "Platform Revenue", value: formatCurrency(paymentStats.platformRevenue || 0), sub: "Commission earned", color: "#305CDE", bg: "rgba(48,92,222,0.08)" },
    { label: "Total Bookings", value: bookings.length, sub: `${confirmedBookings} confirmed`, color: "#0A1628", bg: "rgba(10,22,40,0.06)" },
    { label: "Conversion Rate", value: `${conversionRate}%`, sub: "Requests to confirmed", color: "#D97706", bg: "rgba(217,119,6,0.08)" },
  ];

  return (
    <>
      <div className="mb-6">
        <h2 className="text-[20px] font-extrabold text-[#0A1628]">Analytics</h2>
        <p className="mt-1 text-[13px] text-[#6B7280]">Platform performance overview</p>
      </div>

      <VisitorAnalyticsPanel />
      <SearchAnalyticsPanel />

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 16, marginBottom: 24 }}>
        {statCards.map((card) => (
          <div key={card.label} style={{ background: "#fff", borderRadius: 16, padding: 20, border: "1.5px solid #E5E7EB" }}>
            <div style={{ width: 36, height: 36, borderRadius: 10, background: card.bg, display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 12 }}>
              <BarChart2 size={18} color={card.color} />
            </div>
            <p style={{ fontSize: 22, fontWeight: 800, color: "#0A1628", margin: "0 0 4px" }}>{card.value}</p>
            <p style={{ fontSize: 13, fontWeight: 600, color: "#374151", margin: "0 0 2px" }}>{card.label}</p>
            <p style={{ fontSize: 12, color: "#9CA3AF", margin: 0 }}>{card.sub}</p>
          </div>
        ))}
      </div>

      <div style={{ background: "#fff", borderRadius: 20, padding: 24, border: "1.5px solid #E5E7EB", marginBottom: 24 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
          <h3 style={{ fontSize: 16, fontWeight: 700, color: "#0A1628", margin: 0 }}>Revenue & Bookings Over Time</h3>
          <div style={{ display: "flex", gap: 6 }}>
            {["7D", "1M", "3M", "6M", "1Y"].map((r) => (
              <button key={r} onClick={() => setChartRange(r)} style={{ padding: "6px 12px", borderRadius: 8, border: "1.5px solid", borderColor: chartRange === r ? "#0A1628" : "#E5E7EB", background: chartRange === r ? "#0A1628" : "#fff", color: chartRange === r ? "#fff" : "#6B7280", fontSize: 12, fontWeight: 600, cursor: "pointer" }}>
                {r}
              </button>
            ))}
          </div>
        </div>
        <div style={{ overflowX: "auto" }}>
          <BarChart data={activeChartData.length > 0 ? activeChartData : [{ month: "No data", revenue: 0, bookings: 0 }]} />
        </div>
        <div style={{ display: "flex", gap: 20, marginTop: 16 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}><div style={{ width: 12, height: 12, borderRadius: 2, background: "#0A1628" }} /><span style={{ fontSize: 12, color: "#6B7280" }}>Revenue</span></div>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}><div style={{ width: 12, height: 3, background: "#305CDE", borderRadius: 2 }} /><span style={{ fontSize: 12, color: "#6B7280" }}>Bookings</span></div>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20, marginBottom: 24 }}>
        <div style={{ background: "#fff", borderRadius: 20, padding: 24, border: "1.5px solid #E5E7EB" }}>
          <h3 style={{ fontSize: 16, fontWeight: 700, color: "#0A1628", marginBottom: 16 }}>Booking Status Breakdown</h3>
          {[
            { label: "Confirmed", count: confirmedBookings, color: "#16A34A", bg: "#DCFCE7" },
            { label: "Pending", count: pendingBookings, color: "#D97706", bg: "#FEF3C7" },
            { label: "Cancelled", count: cancelledBookings, color: "#DC2626", bg: "#FEE2E2" },
          ].map((item) => (
            <div key={item.label} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div style={{ width: 10, height: 10, borderRadius: "50%", background: item.color }} />
                <span style={{ fontSize: 14, color: "#374151" }}>{item.label}</span>
              </div>
              <span style={{ fontSize: 14, fontWeight: 700, color: "#0A1628", background: item.bg, padding: "2px 10px", borderRadius: 999 }}>{item.count}</span>
            </div>
          ))}
        </div>

        <div style={{ background: "#fff", borderRadius: 20, padding: 24, border: "1.5px solid #E5E7EB" }}>
          <h3 style={{ fontSize: 16, fontWeight: 700, color: "#0A1628", marginBottom: 16 }}>Listings by Category</h3>
          {categoryData.slice(0, 6).map((cat) => (
            <div key={cat.category} style={{ marginBottom: 12 }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                <span style={{ fontSize: 13, color: "#374151" }}>{cat.category}</span>
                <span style={{ fontSize: 13, fontWeight: 700, color: "#0A1628" }}>{cat.count}</span>
              </div>
              <div style={{ height: 6, background: "#F3F4F6", borderRadius: 999 }}>
                <div style={{ height: "100%", borderRadius: 999, background: "#305CDE", width: `${Math.min(100, (cat.count / Math.max(1, categoryData[0]?.count)) * 100)}%` }} />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div style={{ background: "#fff", borderRadius: 20, padding: 24, border: "1.5px solid #E5E7EB" }}>
        <h3 style={{ fontSize: 16, fontWeight: 700, color: "#0A1628", marginBottom: 16 }}>Platform Summary</h3>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 16 }}>
          {[
            { label: "Total Users", value: stats.totalUsers || 0 },
            { label: "Active Listings", value: stats.totalListings || 0 },
            { label: "In Escrow", value: formatCurrency(paymentStats.inEscrow || 0) },
            { label: "Awaiting Payout", value: formatCurrency(paymentStats.awaitingPayout || 0) },
          ].map((item) => (
            <div key={item.label} style={{ textAlign: "center", padding: 16, background: "#F8F6F0", borderRadius: 12 }}>
              <p style={{ fontSize: 20, fontWeight: 800, color: "#0A1628", margin: "0 0 4px" }}>{item.value}</p>
              <p style={{ fontSize: 12, color: "#6B7280", margin: 0 }}>{item.label}</p>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

function ContentSection({ blogs, fetchBlogs, blogForm, setBlogForm, editingBlog, setEditingBlog, blogError, setBlogError, blogSuccess, setBlogSuccess, blogLoading, setBlogLoading }) {
  const [showForm, setShowForm] = useState(false);
  const { confirm, ConfirmDialog } = useConfirm();
  // The editor's "browse" button hands us its callback; the picker answers it.
  const [bodyPicker, setBodyPicker] = useState(null);

  useEffect(() => {
    if (!showForm) return;

    const initTinyMCE = () => {
      if (!window.tinymce) return;
      if (window.tinymce.get("blog-content-editor")) {
        window.tinymce.get("blog-content-editor").remove();
      }
      window.tinymce.init({
        selector: "#blog-content-editor",
        plugins: "anchor autolink charmap codesample code emoticons image link lists media searchreplace table visualblocks wordcount",
        toolbar: "undo redo | blocks fontfamily fontsize | bold italic underline strikethrough | link image media table | align lineheight | numlist bullist indent outdent | emoticons charmap | removeformat | code",
        height: 400,
        menubar: false,
        skin: "oxide",
        content_css: "default",
        // TinyMCE defaults to rewriting same-site absolute URLs into
        // relative ones on save (and can mangle them entirely when the
        // link's host doesn't exactly match the admin panel's own host,
        // e.g. www vs non-www) -- disable all of that so a link is stored
        // and re-shown exactly as typed.
        relative_urls: false,
        remove_script_host: false,
        convert_urls: false,
        images_upload_handler: (blobInfo) =>
          new Promise((resolve, reject) => {
            const formData = new FormData();
            formData.append("file", blobInfo.blob(), blobInfo.filename());
            const token = getAdminToken();
            fetch(`${import.meta.env.VITE_API_URL}/upload`, {
              method: "POST",
              headers: { Authorization: `Bearer ${token}` },
              body: formData,
            })
              .then((res) => res.json())
              .then((data) => (data.url ? resolve(data.url) : reject("Upload failed")))
              .catch(() => reject("Upload failed"));
          }),
        file_picker_types: "image",
        file_picker_callback: (callback) => setBodyPicker(() => callback),
        setup: (editor) => {
          editor.on("change keyup input", () => {
            setBlogForm(p => ({ ...p, content: editor.getContent() }));
          });
        },
      });
    };

    if (window.tinymce) {
      setTimeout(initTinyMCE, 100);
    } else {
      const existing = document.getElementById("tinymce-script");
      if (existing) {
        existing.addEventListener("load", () => setTimeout(initTinyMCE, 100));
        return;
      }
      const script = document.createElement("script");
      script.id = "tinymce-script";
      script.src = "https://cdn.tiny.cloud/1/d3ph19mc06oelgecrd2lzifkp7481i19iu8z3zv9w3zz2e76/tinymce/8/tinymce.min.js";
      script.referrerPolicy = "origin";
      script.crossOrigin = "anonymous";
      script.onload = () => setTimeout(initTinyMCE, 100);
      document.head.appendChild(script);
    }

    return () => {
      if (window.tinymce?.get("blog-content-editor")) {
        window.tinymce.get("blog-content-editor").remove();
      }
    };
    // Re-init on editingBlog?._id too, not just showForm -- otherwise
    // switching to edit a different post while the form is already open
    // leaves the previous post's stale content showing in the editor.
  }, [showForm, editingBlog?._id]);

  useEffect(() => { fetchBlogs(); }, [fetchBlogs]);

  const handleSubmit = async (statusOverride) => {
    setBlogError("");
    setBlogSuccess("");
    if (!blogForm.title || !blogForm.excerpt || !blogForm.content) {
      setBlogError("Title, excerpt and content are required");
      return;
    }
    setBlogLoading(true);
    try {
      const token = getAdminToken();
      const url = editingBlog
        ? `${import.meta.env.VITE_API_URL}/blog/${editingBlog._id}`
        : `${import.meta.env.VITE_API_URL}/blog`;
      const method = editingBlog ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          ...blogForm,
          status: statusOverride || blogForm.status,
          tags: blogForm.tags.split(",").map(t => t.trim()).filter(Boolean),
        }),
      });
      if (res.ok) {
        setBlogSuccess(editingBlog ? "Blog updated successfully" : "Blog created successfully");
        setBlogForm({ title: "", excerpt: "", content: "", coverImage: "", category: "News", tags: "", author: "VenCome Team", status: "draft", seoTitle: "", seoDescription: "", ogImage: "" });
        setEditingBlog(null);
        setShowForm(false);
        fetchBlogs();
      } else {
        const err = await res.json();
        setBlogError(err.error || "Failed to save blog");
      }
    } catch {
      setBlogError("Something went wrong");
    } finally {
      setBlogLoading(false);
    }
  };

  const handleEdit = async (blog) => {
    // The list this `blog` came from (GET /blog/admin/all) excludes content
    // to stay lightweight -- fetch the full post so the content editor
    // doesn't come up blank (which previously overwrote real content with
    // an empty string on save).
    let fullBlog = blog;
    try {
      const token = getAdminToken();
      const res = await fetch(`${import.meta.env.VITE_API_URL}/blog/admin/${blog._id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        fullBlog = data.blog;
      }
    } catch {
      // fall back to the list's (content-less) blog object below
    }
    setEditingBlog(fullBlog);
    setBlogForm({ title: fullBlog.title, excerpt: fullBlog.excerpt, content: fullBlog.content || "", coverImage: fullBlog.coverImage || "", category: fullBlog.category, tags: (fullBlog.tags || []).join(", "), author: fullBlog.author, status: fullBlog.status, seoTitle: fullBlog.seoTitle || "", seoDescription: fullBlog.seoDescription || "", ogImage: fullBlog.ogImage || "" });
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDelete = async (id) => {
    if (!(await confirm("Delete this blog post?"))) return;
    const token = getAdminToken();
    await fetch(`${import.meta.env.VITE_API_URL}/blog/${id}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } });
    fetchBlogs();
  };

  const handlePublish = async (blog) => {
    const token = getAdminToken();
    await fetch(`${import.meta.env.VITE_API_URL}/blog/${blog._id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ status: blog.status === "published" ? "draft" : "published" }),
    });
    fetchBlogs();
  };

  const inputStyle = { width: "100%", padding: "10px 14px", border: "1.5px solid #E5E7EB", borderRadius: 10, fontSize: 14, color: "#374151", outline: "none", boxSizing: "border-box", fontFamily: "inherit" };
  const labelStyle = { fontSize: 13, fontWeight: 600, color: "#374151", display: "block", marginBottom: 6 };

  return (
    <>
      {ConfirmDialog}
      {bodyPicker ? (
        <UploadPickerModal
          onClose={() => setBodyPicker(null)}
          onPick={(url) => {
            bodyPicker(url, { alt: "" });
            setBodyPicker(null);
          }}
        />
      ) : null}

      <div className="mb-5 flex items-center justify-between">
        <div>
          <h2 className="text-[20px] font-extrabold text-[#0A1628]">Content & Blog</h2>
          <p className="mt-1 text-[13px] text-[#6B7280]">Create and manage blog posts</p>
        </div>
        <button
          onClick={() => { setShowForm(!showForm); setEditingBlog(null); setBlogForm({ title: "", excerpt: "", content: "", coverImage: "", category: "News", tags: "", author: "VenCome Team", status: "draft", seoTitle: "", seoDescription: "", ogImage: "" }); }}
          style={{ padding: "10px 20px", background: "#0A1628", color: "#fff", border: "none", borderRadius: 10, fontSize: 14, fontWeight: 700, cursor: "pointer" }}
        >
          {showForm ? "Cancel" : "+ New Blog Post"}
        </button>
      </div>

      {showForm && (
        <div style={{ background: "#fff", borderRadius: 20, padding: 32, border: "1.5px solid #E5E7EB", marginBottom: 24 }}>
          <h3 style={{ fontSize: 18, fontWeight: 700, color: "#0A1628", marginBottom: 24 }}>
            {editingBlog ? "Edit Blog Post" : "New Blog Post"}
          </h3>
          {blogError && <p style={{ color: "#DC2626", fontSize: 13, marginBottom: 16 }}>{blogError}</p>}
          {blogSuccess && <p style={{ color: "#16A34A", fontSize: 13, marginBottom: 16 }}>{blogSuccess}</p>}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 16 }}>
            <div>
              <label style={labelStyle}>Title *</label>
              <input style={inputStyle} value={blogForm.title} onChange={e => setBlogForm(p => ({ ...p, title: e.target.value }))} placeholder="Blog post title" />
            </div>
            <div>
              <label style={labelStyle}>Category</label>
              <select style={inputStyle} value={blogForm.category} onChange={e => setBlogForm(p => ({ ...p, category: e.target.value }))}>
                {["News", "Guides", "Industry", "Tips", "Updates", "Case Studies"].map(c => <option key={c}>{c}</option>)}
              </select>
            </div>
          </div>
          <div style={{ marginBottom: 16 }}>
            <label style={labelStyle}>Excerpt * (max 300 chars)</label>
            <textarea style={{ ...inputStyle, height: 80, resize: "vertical" }} value={blogForm.excerpt} onChange={e => setBlogForm(p => ({ ...p, excerpt: e.target.value }))} placeholder="Short description shown in blog list..." maxLength={300} />
          </div>
          <div style={{ marginBottom: 16 }}>
            <label style={labelStyle}>Content *</label>
            <textarea id="blog-content-editor" defaultValue={blogForm.content} style={{ width: "100%", minHeight: 400 }} />
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 16 }}>
            <div>
              <label style={labelStyle}>Cover Image</label>
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <input style={{ ...inputStyle, flex: 1 }} value={blogForm.coverImage} onChange={e => setBlogForm(p => ({ ...p, coverImage: e.target.value }))} placeholder="Paste image URL or upload below..." />
                <ChooseFromUploads
                  onPick={(url) => setBlogForm(p => ({ ...p, coverImage: url }))}
                  style={{ padding: "10px 16px", borderRadius: 10, border: "1.5px solid #E5E7EB", background: "#F8F6F0", fontSize: 13, fontWeight: 600, cursor: "pointer", whiteSpace: "nowrap", color: "#374151", fontFamily: "inherit" }}
                />
                <label style={{ padding: "10px 16px", borderRadius: 10, border: "1.5px solid #E5E7EB", background: "#F8F6F0", fontSize: 13, fontWeight: 600, cursor: "pointer", whiteSpace: "nowrap", color: "#374151" }}>
                  Upload
                  <input type="file" accept="image/*" style={{ display: "none" }} onChange={async (e) => {
                    const file = e.target.files[0];
                    if (!file) return;
                    const formData = new FormData();
                    formData.append("file", file);
                    try {
                      const token = getAdminToken();
                      const res = await fetch(`${import.meta.env.VITE_API_URL}/upload`, {
                        method: "POST",
                        headers: { Authorization: `Bearer ${token}` },
                        body: formData,
                      });
                      const data = await res.json();
                      if (data.url) setBlogForm(p => ({ ...p, coverImage: data.url }));
                    } catch (err) {
                      console.error("Upload error:", err);
                    }
                  }} />
                </label>
              </div>
              {blogForm.coverImage && (
                <img src={blogForm.coverImage} alt="Cover preview" style={{ width: "100%", height: 120, objectFit: "cover", borderRadius: 8, marginTop: 8 }} />
              )}
            </div>
            <div>
              <label style={labelStyle}>Tags (comma separated)</label>
              <input style={inputStyle} value={blogForm.tags} onChange={e => setBlogForm(p => ({ ...p, tags: e.target.value }))} placeholder="office, london, tips" />
            </div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 16 }}>
            <div>
              <label style={labelStyle}>Author</label>
              <input style={inputStyle} value={blogForm.author} onChange={e => setBlogForm(p => ({ ...p, author: e.target.value }))} />
            </div>
            <div>
              <label style={labelStyle}>Status</label>
              <select style={inputStyle} value={blogForm.status} onChange={e => setBlogForm(p => ({ ...p, status: e.target.value }))}>
                <option value="draft">Draft</option>
                <option value="published">Published</option>
              </select>
            </div>
          </div>

          {/* SEO Section */}
          <div style={{ background: "#F8F6F0", borderRadius: 12, padding: 20, marginBottom: 24, border: "1.5px solid #E5E7EB" }}>
            <p style={{ fontSize: 13, fontWeight: 700, color: "#0A1628", marginBottom: 16, textTransform: "uppercase", letterSpacing: 1 }}>SEO Settings</p>
            <div style={{ marginBottom: 12 }}>
              <label style={labelStyle}>Meta Title <span style={{ color: "#9CA3AF", fontWeight: 400 }}>(defaults to blog title)</span></label>
              <input style={inputStyle} value={blogForm.seoTitle || ""} onChange={e => setBlogForm(p => ({ ...p, seoTitle: e.target.value }))} placeholder={blogForm.title || "Meta title for search engines"} maxLength={60} />
              <p style={{ fontSize: 11, color: "#9CA3AF", marginTop: 4 }}>{(blogForm.seoTitle || "").length}/60 characters</p>
            </div>
            <div style={{ marginBottom: 12 }}>
              <label style={labelStyle}>Meta Description <span style={{ color: "#9CA3AF", fontWeight: 400 }}>(defaults to excerpt)</span></label>
              <textarea style={{ ...inputStyle, height: 70, resize: "vertical" }} value={blogForm.seoDescription || ""} onChange={e => setBlogForm(p => ({ ...p, seoDescription: e.target.value }))} placeholder={blogForm.excerpt || "Meta description for search engines"} maxLength={160} />
              <p style={{ fontSize: 11, color: "#9CA3AF", marginTop: 4 }}>{(blogForm.seoDescription || "").length}/160 characters</p>
            </div>
            <div>
              <label style={labelStyle}>OG Image URL <span style={{ color: "#9CA3AF", fontWeight: 400 }}>(defaults to cover image)</span></label>
              <input style={inputStyle} value={blogForm.ogImage || ""} onChange={e => setBlogForm(p => ({ ...p, ogImage: e.target.value }))} placeholder="https://..." />
            </div>
          </div>

          <div style={{ display: "flex", gap: 12 }}>
            <button
              onClick={() => handleSubmit("draft")}
              disabled={blogLoading}
              style={{ padding: "14px 32px", background: "#fff", color: "#0A1628", border: "1.5px solid #E5E7EB", borderRadius: 10, fontSize: 15, fontWeight: 700, cursor: blogLoading ? "not-allowed" : "pointer", opacity: blogLoading ? 0.7 : 1 }}
            >
              {blogLoading ? "Saving..." : "Save as Draft"}
            </button>
            <button
              onClick={() => handleSubmit("published")}
              disabled={blogLoading}
              style={{ padding: "14px 32px", background: "#305CDE", color: "#fff", border: "none", borderRadius: 10, fontSize: 15, fontWeight: 700, cursor: blogLoading ? "not-allowed" : "pointer", opacity: blogLoading ? 0.7 : 1 }}
            >
              {blogLoading ? "Saving..." : editingBlog ? "Update & Publish" : "Publish"}
            </button>
          </div>
        </div>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {blogs.length === 0 ? (
          <div style={{ textAlign: "center", padding: "60px 0", color: "#6B7280" }}>
            <p style={{ fontSize: 16 }}>No blog posts yet. Create your first one above.</p>
          </div>
        ) : blogs.map((blog) => (
          <div key={blog._id} style={{ background: "#fff", borderRadius: 16, padding: 20, border: "1.5px solid #E5E7EB", display: "flex", alignItems: "center", gap: 16 }}>
            {blog.coverImage ? (
              <img src={blog.coverImage} alt={blog.title} style={{ width: 80, height: 60, objectFit: "cover", borderRadius: 8, flexShrink: 0 }} />
            ) : (
              <div style={{ width: 80, height: 60, background: "linear-gradient(135deg, #0A1628, #305CDE)", borderRadius: 8, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <span style={{ fontSize: 24 }}>✍️</span>
              </div>
            )}
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: blog.status === "published" ? "#16A34A" : "#D97706", background: blog.status === "published" ? "#DCFCE7" : "#FEF3C7", padding: "2px 8px", borderRadius: 999 }}>
                  {blog.status}
                </span>
                <span style={{ fontSize: 12, color: "#9CA3AF" }}>{blog.category}</span>
              </div>
              <p style={{ fontSize: 15, fontWeight: 700, color: "#0A1628", margin: "0 0 4px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{blog.title}</p>
              <p style={{ fontSize: 13, color: "#6B7280", margin: 0 }}>{blog.readTime} min read · {blog.views} views · {new Date(blog.createdAt).toLocaleDateString("en-GB")}</p>
            </div>
            <div style={{ display: "flex", gap: 8, flexShrink: 0 }}>
              <button onClick={() => handlePublish(blog)} style={{ padding: "8px 14px", borderRadius: 8, border: "1.5px solid #E5E7EB", background: "#fff", fontSize: 13, fontWeight: 600, cursor: "pointer", color: blog.status === "published" ? "#D97706" : "#16A34A" }}>
                {blog.status === "published" ? "Unpublish" : "Publish"}
              </button>
              <button onClick={() => handleEdit(blog)} style={{ padding: "8px 14px", borderRadius: 8, border: "1.5px solid #E5E7EB", background: "#fff", fontSize: 13, fontWeight: 600, cursor: "pointer", color: "#305CDE" }}>
                Edit
              </button>
              <button onClick={() => handleDelete(blog._id)} style={{ padding: "8px 14px", borderRadius: 8, border: "none", background: "#FEF2F2", fontSize: 13, fontWeight: 600, cursor: "pointer", color: "#DC2626" }}>
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

// Disputed damage claims needing a human decision -- fetches its own data
// (separate from the bookings list above it) since it's a distinct queue,
// not a filter over the same bookings.
function DepositClaimsPanel({ onToast }) {
  const [claims, setClaims] = useState([]);
  const [loading, setLoading] = useState(true);
  const [approvedAmounts, setApprovedAmounts] = useState({});
  const [resolvingId, setResolvingId] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const token = getAdminToken();
      const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/bookings/deposit-claims`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      setClaims(data.bookings || []);
    } catch {
      onToast("Failed to load disputed claims");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleResolve = async (booking) => {
    const approvedAmount = approvedAmounts[booking._id] ?? booking.deposit.claim.amount;
    setResolvingId(booking._id);
    try {
      const token = getAdminToken();
      const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/bookings/${booking._id}/deposit/resolve`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ approvedAmount: Number(approvedAmount) }),
      });
      if (!res.ok) throw new Error();
      onToast("Claim resolved");
      await load();
    } catch {
      onToast("Failed to resolve claim");
    } finally {
      setResolvingId(null);
    }
  };

  if (loading || claims.length === 0) return null;

  return (
    <div className="mb-6 overflow-hidden rounded-2xl border border-[#FCA5A5] bg-[#FEF2F2]">
      <div className="px-5 py-4">
        <h3 className="text-[15px] font-bold text-[#7F1D1D]">Disputed deposit claims ({claims.length})</h3>
        <p className="mt-1 text-[13px] text-[#7F1D1D]">Guest disputed the host's claim — review and settle.</p>
      </div>
      <div className="flex flex-col gap-3 px-5 pb-5">
        {claims.map((booking) => (
          <div key={booking._id} className="rounded-xl border border-[#E5E7EB] bg-white p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-[13px] font-semibold text-[#0A1628]">{booking.property?.title}</p>
                <p className="text-[12px] text-[#6B7280]">
                  Guest: {booking.guest?.displayName || booking.guest?.email} · Host: {booking.host?.displayName || booking.host?.email}
                </p>
                <p className="mt-1 text-[12px] text-[#374151]">
                  Claimed £{booking.deposit.claim.amount} of £{booking.deposit.amount} deposit — "{booking.deposit.claim.reason}"
                </p>
                {booking.deposit.claim.photoUrls?.[0] && (
                  <img src={booking.deposit.claim.photoUrls[0]} alt="Claim evidence" className="mt-2 h-20 w-28 rounded-lg object-cover" />
                )}
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min="0"
                  max={booking.deposit.amount}
                  placeholder={String(booking.deposit.claim.amount)}
                  value={approvedAmounts[booking._id] ?? ""}
                  onChange={(e) => setApprovedAmounts((prev) => ({ ...prev, [booking._id]: e.target.value }))}
                  className="w-24 rounded-lg border border-[#E5E7EB] px-2 py-1.5 text-[13px]"
                />
                <button
                  type="button"
                  onClick={() => handleResolve(booking)}
                  disabled={resolvingId === booking._id}
                  className="rounded-lg bg-[#0A1628] px-3 py-1.5 text-[12px] font-semibold text-white disabled:opacity-50"
                >
                  {resolvingId === booking._id ? "Resolving…" : "Resolve"}
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function BookingsSection({ bookings, loading, onToast }) {
  const [statusFilter, setStatusFilter] = useState("all");

  const filtered = bookings.filter((b) => {
    if (statusFilter === "all") return true;
    return b.status === statusFilter;
  });

  const getUserName = (user) =>
    user?.displayName || [user?.firstName, user?.lastName].filter(Boolean).join(" ") || user?.email || "—";

  return (
    <>
      <DepositClaimsPanel onToast={onToast} />
      <div className="mb-5 flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
        <div>
          <h2 className="text-[20px] font-extrabold text-[#0A1628]">Bookings</h2>
          <p className="mt-1 text-[13px] text-[#6B7280]">All bookings across the platform</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {["all", "pending", "confirmed", "completed", "cancelled"].map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatusFilter(s)}
              className={`rounded-full px-4 py-2 text-[13px] font-medium ${
                statusFilter === s
                  ? "bg-[#0A1628] text-white"
                  : "border border-[#E5E7EB] bg-white text-[#111827]"
              }`}
            >
              {s.charAt(0).toUpperCase() + s.slice(1)}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-[#E5E7EB] bg-[#F8F6F0]">
                {["Ref", "Property", "Customer", "Host", "Check In", "Check Out", "Total", "Status"].map((h) => (
                  <th key={h} className="px-3 py-3 text-left text-[11px] font-bold uppercase tracking-[0.08em] text-[#6B7280]">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 5 }, (_, i) => (
                  <tr key={i} className="border-b border-[#F3F4F6]">
                    {Array.from({ length: 8 }, (_, j) => (
                      <td key={j} className="px-3 py-3.5">
                        <div className="h-4 w-full rounded-full bg-[#F3F4F6]" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-3 py-10 text-center text-[14px] text-[#6B7280]">
                    No bookings found
                  </td>
                </tr>
              ) : (
                filtered.slice(0, 20).map((booking, index) => (
                  <motion.tr
                    key={booking._id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: index * 0.03 }}
                    className="border-b border-[#F3F4F6] transition hover:bg-[#FAFAFA]"
                  >
                    <td className="px-3 py-3.5 font-mono text-[12px] text-[#6B7280]">
                      {booking._id?.toString().slice(-8).toUpperCase()}
                    </td>
                    <td className="px-3 py-3.5">
                      <p className="max-w-[180px] truncate text-[13px] font-semibold text-[#0A1628]">
                        {booking.property?.title || "—"}
                      </p>
                      <p className="text-[12px] text-[#6B7280]">{booking.property?.location?.city || ""}</p>
                    </td>
                    <td className="px-3 py-3.5 text-[13px] text-[#374151]">{getUserName(booking.guest)}</td>
                    <td className="px-3 py-3.5 text-[13px] text-[#374151]">{getUserName(booking.host)}</td>
                    <td className="px-3 py-3.5 text-[12px] text-[#6B7280]">{formatDate(booking.checkIn)}</td>
                    <td className="px-3 py-3.5 text-[12px] text-[#6B7280]">{formatDate(booking.checkOut)}</td>
                    <td className="px-3 py-3.5 text-[13px] font-bold text-[#0A1628]">
                      {formatCurrency(booking.totalPrice || 0)}
                      {/* Core / utilities / VAT and VenCome's cut (bookings before
                          VAT pricing: all core, commission + payout as stored). */}
                      <div className="mt-1 min-w-[150px] text-[11px] font-normal text-[#6B7280]">
                        {booking.pricingBreakdown?.totalPence
                          ? [
                              `Core ${formatCurrency(booking.pricingBreakdown.corePence / 100)}`,
                              booking.pricingBreakdown.utilitiesPence ? `Utilities ${formatCurrency(booking.pricingBreakdown.utilitiesPence / 100)}` : null,
                              booking.pricingBreakdown.vatPence ? `VAT ${formatCurrency(booking.pricingBreakdown.vatPence / 100)}` : null,
                              `Commission ${formatCurrency(booking.pricingBreakdown.commissionPence / 100)}`,
                              `Host ${formatCurrency(booking.pricingBreakdown.hostPayoutPence / 100)}`,
                            ].filter(Boolean).join(" · ")
                          : `Commission ${formatCurrency(booking.platformFee || 0)} · Host ${formatCurrency(booking.hostAmount || 0)}`}
                      </div>
                    </td>
                    <td className="px-3 py-3.5">
                      <StatusPill status={booking.status} type="booking" />
                    </td>
                  </motion.tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

function PaymentsSection({
  paymentsFilter,
  setPaymentsFilter,
  paymentsRange,
  setPaymentsRange,
  onToast,
  livePayments = [],
  paymentStats = {},
  onReleaseFunds,
}) {
  const [selectedTransaction, setSelectedTransaction] = useState(null);
  const [releasingId, setReleasingId] = useState(null);

  const filteredTransactions = livePayments.filter((transaction) => {
    if (paymentsFilter === "all") return true;
    if (paymentsFilter === "completed") return transaction.status === "completed";
    if (paymentsFilter === "escrow_held") return transaction.status === "escrow_held";
    return transaction.status === "refunded";
  });

  const handleExportCSV = () => {
    if (filteredTransactions.length === 0) {
      onToast("No transactions to export");
      return;
    }
    const headers = ["Transaction ID", "Booking Ref", "Customer", "Host", "Space", "Amount", "Commission", "Host Payout", "Status", "Date"];
    const rows = filteredTransactions.map((t) => [
      t.id, t.bookingRef, t.customer, t.host, t.space, t.amount, t.commission, t.hostPayout, t.status,
      t.date ? new Date(t.date).toISOString() : "",
    ]);
    const csv = [headers, ...rows]
      .map((row) => row.map((cell) => `"${String(cell ?? "").replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `vencome-transactions-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    onToast("CSV downloaded");
  };

  const handleRelease = async (transaction) => {
    setReleasingId(transaction.bookingId);
    await onReleaseFunds(transaction);
    setReleasingId(null);
  };

  return (
    <>
      <div className="mb-5 flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
        <h2 className="text-[20px] font-extrabold text-[#0A1628]">Payments & Escrow</h2>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={paymentsRange}
            onChange={(event) => setPaymentsRange(event.target.value)}
            className="h-10 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[13px] outline-none focus:border-[#0A1628]"
          >
            <option>Last 7 days</option>
            <option>Last 30 days</option>
            <option>Last 3 months</option>
            <option>All time</option>
          </select>

          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-2 rounded-lg border border-[#E5E7EB] bg-white px-4 py-2.5 text-[13px] font-medium text-[#111827]"
          >
            <Download size={14} />
            Export CSV
          </button>
        </div>
      </div>

      <div className="mb-5 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {[
          {
            icon: PoundSterling,
            label: "Total GMV",
            value: formatCurrency(paymentStats.gmv || 0),
            classes: "bg-[rgba(10,22,40,0.06)] text-[#0A1628]",
          },
          {
            icon: TrendingUp,
            label: "Platform Revenue",
            value: formatCurrency(paymentStats.platformRevenue || 0),
            classes: "bg-[rgba(22,163,74,0.1)] text-[#16A34A]",
          },
          {
            icon: Clock,
            label: "In Escrow",
            value: formatCurrency(paymentStats.inEscrow || 0),
            classes: "bg-[rgba(217,119,6,0.1)] text-[#D97706]",
          },
          {
            icon: RefreshCw,
            label: "Awaiting Payout",
            value: formatCurrency(paymentStats.awaitingPayout || 0),
            classes: "bg-[rgba(48,92,222,0.1)] text-[#305CDE]",
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.label} className="rounded-[14px] border border-[#E5E7EB] bg-white px-5 py-4">
              <div className="flex items-center gap-3">
                <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${item.classes}`}>
                  <Icon size={18} />
                </div>
                <div>
                  <p className="text-[12px] text-[#6B7280]">{item.label}</p>
                  <p className="mt-1 text-[24px] font-extrabold text-[#0A1628]">{item.value}</p>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white">
        <div className="border-b border-[#E5E7EB] px-5 py-4">
          <div className="flex flex-wrap gap-2">
            {[
              { key: "all", label: "All" },
              { key: "completed", label: "Completed" },
              { key: "escrow_held", label: "In Escrow" },
              { key: "refunded", label: "Refunded" },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setPaymentsFilter(tab.key)}
                className={`rounded-full px-4 py-2 text-[13px] font-medium ${
                  paymentsFilter === tab.key
                    ? "bg-[#0A1628] text-white"
                    : "border border-[#E5E7EB] bg-white text-[#111827]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-[#E5E7EB] bg-[#F8F6F0]">
                {[
                  "Transaction ID",
                  "Booking",
                  "Customer to Host",
                  "Amount",
                  "Commission",
                  "Host Payout",
                  "Status",
                  "Date",
                  "Actions",
                ].map((heading) => (
                  <th
                    key={heading}
                    className="px-4 py-3 text-left text-[11px] font-bold uppercase tracking-[0.08em] text-[#6B7280]"
                  >
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filteredTransactions.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-[13px] text-[#6B7280]">
                    No transactions yet.
                  </td>
                </tr>
              ) : null}
              {filteredTransactions.map((transaction, index) => (
                <motion.tr
                  key={transaction.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: index * 0.04 }}
                  className="border-b border-[#F3F4F6] transition hover:bg-[#FAFAFA]"
                >
                  <td className="px-4 py-3.5 font-mono text-[12px] text-[#6B7280]">{transaction.id}</td>
                  <td className="px-4 py-3.5">
                    <p className="text-[12px] font-semibold text-[#374151]">{transaction.bookingRef}</p>
                    <p className="max-w-[220px] truncate text-[12px] text-[#6B7280]">{transaction.space}</p>
                  </td>
                  <td className="px-4 py-3.5 text-[12px] text-[#374151]">
                    <span className="inline-flex items-center gap-2">
                      <span>{transaction.customer}</span>
                      <ArrowRight size={13} />
                      <span>{transaction.host}</span>
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-[14px] font-bold text-[#0A1628]">
                    {formatCurrency(transaction.amount)}
                  </td>
                  <td className="px-4 py-3.5 text-[13px] font-semibold text-[#305CDE]">
                    {formatCurrency(transaction.commission)}
                  </td>
                  <td className="px-4 py-3.5 text-[13px] font-semibold text-[#16A34A]">
                    {formatCurrency(transaction.hostPayout)}
                  </td>
                  <td className="px-4 py-3.5">
                    <StatusPill status={transaction.status} type="payment" />
                  </td>
                  <td className="px-4 py-3.5 text-[12px] text-[#6B7280]">{transaction.date}</td>
                  <td className="px-4 py-3.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedTransaction(transaction)}
                        className="text-[13px] font-medium text-[#305CDE]"
                      >
                        View
                      </button>
                      {transaction.status === "escrow_held" && transaction.bookingStatus === "completed" && !transaction.disputeFrozen ? (
                        <button
                          type="button"
                          disabled={releasingId === transaction.bookingId}
                          onClick={() => handleRelease(transaction)}
                          className="rounded-lg bg-[#0A1628] px-3 py-2 text-[12px] font-semibold text-white disabled:opacity-50"
                        >
                          {releasingId === transaction.bookingId ? "Releasing…" : "Release Funds"}
                        </button>
                      ) : null}
                    </div>
                  </td>
                </motion.tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {selectedTransaction && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 9999, padding: 20 }}>
          <div style={{ background: "#fff", borderRadius: 20, padding: 32, maxWidth: 520, width: "100%", maxHeight: "90vh", overflowY: "auto", boxShadow: "0 20px 60px rgba(0,0,0,0.2)" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
              <h2 style={{ fontSize: 20, fontWeight: 800, color: "#0A1628", margin: 0 }}>Transaction Details</h2>
              <button aria-label="Close" onClick={() => setSelectedTransaction(null)} style={{ background: "none", border: "none", cursor: "pointer", fontSize: 22, color: "#6B7280" }}>×</button>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <div>
                  <p style={{ fontSize: 11, fontWeight: 700, color: "#6B7280", textTransform: "uppercase", letterSpacing: 1, margin: "0 0 4px" }}>Transaction ID</p>
                  <p style={{ fontSize: 14, fontWeight: 700, color: "#0A1628", margin: 0 }}>{selectedTransaction.id}</p>
                </div>
                <div>
                  <p style={{ fontSize: 11, fontWeight: 700, color: "#6B7280", textTransform: "uppercase", letterSpacing: 1, margin: "0 0 4px" }}>Booking Ref</p>
                  <p style={{ fontSize: 14, fontWeight: 700, color: "#0A1628", margin: 0 }}>{selectedTransaction.bookingRef}</p>
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <div>
                  <p style={{ fontSize: 11, fontWeight: 700, color: "#6B7280", textTransform: "uppercase", letterSpacing: 1, margin: "0 0 4px" }}>Customer</p>
                  <p style={{ fontSize: 14, color: "#374151", margin: 0 }}>{selectedTransaction.customer}</p>
                </div>
                <div>
                  <p style={{ fontSize: 11, fontWeight: 700, color: "#6B7280", textTransform: "uppercase", letterSpacing: 1, margin: "0 0 4px" }}>Host</p>
                  <p style={{ fontSize: 14, color: "#374151", margin: 0 }}>{selectedTransaction.host}</p>
                </div>
              </div>
              <div>
                <p style={{ fontSize: 11, fontWeight: 700, color: "#6B7280", textTransform: "uppercase", letterSpacing: 1, margin: "0 0 4px" }}>Space</p>
                <p style={{ fontSize: 14, color: "#374151", margin: 0 }}>{selectedTransaction.space}</p>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12 }}>
                <div>
                  <p style={{ fontSize: 11, fontWeight: 700, color: "#6B7280", textTransform: "uppercase", letterSpacing: 1, margin: "0 0 4px" }}>Amount</p>
                  <p style={{ fontSize: 14, fontWeight: 700, color: "#0A1628", margin: 0 }}>{formatCurrency(selectedTransaction.amount)}</p>
                </div>
                <div>
                  <p style={{ fontSize: 11, fontWeight: 700, color: "#6B7280", textTransform: "uppercase", letterSpacing: 1, margin: "0 0 4px" }}>Commission</p>
                  <p style={{ fontSize: 14, fontWeight: 700, color: "#305CDE", margin: 0 }}>{formatCurrency(selectedTransaction.commission)}</p>
                </div>
                <div>
                  <p style={{ fontSize: 11, fontWeight: 700, color: "#6B7280", textTransform: "uppercase", letterSpacing: 1, margin: "0 0 4px" }}>Host Payout</p>
                  <p style={{ fontSize: 14, fontWeight: 700, color: "#16A34A", margin: 0 }}>{formatCurrency(selectedTransaction.hostPayout)}</p>
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <div>
                  <p style={{ fontSize: 11, fontWeight: 700, color: "#6B7280", textTransform: "uppercase", letterSpacing: 1, margin: "0 0 4px" }}>Status</p>
                  <StatusPill status={selectedTransaction.status} type="payment" />
                </div>
                <div>
                  <p style={{ fontSize: 11, fontWeight: 700, color: "#6B7280", textTransform: "uppercase", letterSpacing: 1, margin: "0 0 4px" }}>Date</p>
                  <p style={{ fontSize: 14, color: "#374151", margin: 0 }}>{formatDate(selectedTransaction.date)}</p>
                </div>
              </div>
              {selectedTransaction.disputeFrozen && (
                <p style={{ fontSize: 13, color: "#DC2626", fontWeight: 600, margin: 0 }}>Frozen pending dispute review — cannot release funds.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

const DISPUTE_REASON_LABELS = {
  spam: "Spam",
  inappropriate: "Inappropriate content",
  fraud: "Suspected fraud",
  harassment: "Harassment",
  fake_listing: "Fake listing",
  not_as_described: "Space wasn't as described",
  no_show: "Host/guest didn't show up",
  property_damage: "Property damage",
  payment_issue: "Payment or charge issue",
  other: "Other",
};

function disputePriority(reason) {
  if (["fraud", "harassment", "property_damage", "payment_issue"].includes(reason)) return "high";
  if (["fake_listing", "inappropriate", "no_show", "not_as_described"].includes(reason)) return "medium";
  return "low";
}

function timeAgo(dateString) {
  if (!dateString) return "recently";
  const diffMs = Date.now() - new Date(dateString).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 60) return `${Math.max(mins, 1)}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return `${Math.floor(days / 7)}w ago`;
}

function DisputesSection({ disputes, setDisputes, disputesFilter, setDisputesFilter, onToast }) {
  const [resolvedFlashId, setResolvedFlashId] = useState(null);

  useEffect(() => {
    if (!resolvedFlashId) return undefined;
    const timer = window.setTimeout(() => setResolvedFlashId(null), 800);
    return () => window.clearTimeout(timer);
  }, [resolvedFlashId]);

  const filteredDisputes = disputes.filter((dispute) => {
    if (disputesFilter === "all") return true;
    return dispute.status === disputesFilter;
  });

  const updateDisputeStatus = async (id, status) => {
    try {
      const token = getAdminToken();
      const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/reports/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error("Request failed");
      setDisputes((current) => current.map((item) => (item._id === id ? { ...item, status } : item)));
      if (status === "resolved") setResolvedFlashId(id);
      onToast(status === "resolved" ? "Dispute marked as resolved" : "Dispute dismissed");
    } catch {
      onToast("Failed to update dispute — try again");
    }
  };

  const tabs = [
    { key: "all", label: `All (${disputes.length})` },
    { key: "open", label: `Open (${disputes.filter((item) => item.status === "open").length})` },
    {
      key: "under_review",
      label: `Under Review (${disputes.filter((item) => item.status === "under_review").length})`,
    },
    {
      key: "resolved",
      label: `Resolved (${disputes.filter((item) => item.status === "resolved").length})`,
    },
    {
      key: "dismissed",
      label: `Dismissed (${disputes.filter((item) => item.status === "dismissed").length})`,
    },
  ];

  return (
    <>
      <div className="mb-5">
        <h2 className="text-[20px] font-extrabold text-[#0A1628]">Dispute Resolution</h2>
        <p className="mt-1 text-[13px] text-[#6B7280]">
          {disputes.filter((item) => item.status === "open").length} open disputes requiring attention
        </p>
      </div>

      <div className="mb-5 flex flex-wrap gap-2">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setDisputesFilter(tab.key)}
            className={`rounded-full px-4 py-2 text-[13px] font-medium ${
              disputesFilter === tab.key
                ? "bg-[#0A1628] text-white"
                : "border border-[#E5E7EB] bg-white text-[#111827]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {filteredDisputes.length === 0 ? (
        <div className="rounded-2xl border border-[#E5E7EB] bg-white py-12 text-center text-[14px] text-[#6B7280]">
          No disputes in this view
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {filteredDisputes.map((dispute) => {
            const actionable = dispute.status === "open" || dispute.status === "under_review";
            const priority = disputePriority(dispute.reason);
            const reporterName =
              dispute.reporter?.firstName || dispute.reporter?.lastName
                ? `${dispute.reporter?.firstName || ""} ${dispute.reporter?.lastName || ""}`.trim()
                : dispute.reporter?.email || "Unknown reporter";
            return (
              <motion.div
                key={dispute._id}
                initial={{ opacity: 0, y: 10 }}
                animate={{
                  opacity: 1,
                  y: 0,
                  boxShadow:
                    resolvedFlashId === dispute._id
                      ? "0 0 0 2px rgba(22,163,74,0.45)"
                      : "0 0 0 0 rgba(0,0,0,0)",
                }}
                transition={{ duration: 0.25 }}
                className={`rounded-2xl border border-[#E5E7EB] bg-white p-5 ${
                  priority === "high"
                    ? "border-l-4 border-l-[#EF4444]"
                    : priority === "medium"
                    ? "border-l-4 border-l-[#D97706]"
                    : "border-l-4 border-l-[#16A34A]"
                }`}
              >
                <div className="flex flex-col gap-4">
                  <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                    <div>
                      <p className="text-[12px] font-bold text-[#6B7280]">
                        #{dispute._id?.toString().slice(-6).toUpperCase()}
                      </p>
                      <h3 className="mt-1 text-[16px] font-bold text-[#0A1628]">
                        {dispute.target?.label || `${dispute.type} report`}
                      </h3>
                      <p className="text-[13px] text-[#6B7280] capitalize">{dispute.type}</p>
                    </div>
                    <StatusPill status={dispute.status} type="dispute" />
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <span className="inline-flex items-center gap-2 rounded-lg bg-[rgba(10,22,40,0.06)] px-3 py-2 text-[13px] text-[#111827]">
                      <User size={14} />
                      {dispute.target?.customer || reporterName}
                    </span>
                    {dispute.target?.host ? (
                      <>
                        <ArrowRight size={14} className="text-[#6B7280]" />
                        <span className="inline-flex items-center gap-2 rounded-lg bg-[rgba(10,22,40,0.06)] px-3 py-2 text-[13px] text-[#111827]">
                          <Building2 size={14} />
                          {dispute.target.host}
                        </span>
                      </>
                    ) : null}
                  </div>

                  <div>
                    {typeof dispute.target?.amount === "number" ? (
                      <p className="text-[15px] font-bold text-[#0A1628]">
                        {formatCurrency(dispute.target.amount)} in dispute
                      </p>
                    ) : null}
                    <p className="mt-1 text-[13px] italic leading-6 text-[#374151]">
                      {DISPUTE_REASON_LABELS[dispute.reason] || dispute.reason}
                      {dispute.description ? ` — ${dispute.description}` : ""}
                    </p>
                  </div>

                  <p className="inline-flex items-center gap-2 text-[12px] text-[#6B7280]">
                    <Clock size={13} />
                    Opened {timeAgo(dispute.createdAt)}
                  </p>

                  {actionable ? (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => updateDisputeStatus(dispute._id, "resolved")}
                        className="min-h-[44px] rounded-lg bg-[rgba(22,163,74,0.1)] px-3.5 py-2 text-[13px] font-semibold text-[#16A34A]"
                      >
                        Mark Resolved
                      </button>
                      <button
                        type="button"
                        onClick={() => updateDisputeStatus(dispute._id, "dismissed")}
                        className="min-h-[44px] rounded-lg border border-[#E5E7EB] bg-white px-3.5 py-2 text-[13px] font-medium text-[#111827]"
                      >
                        Dismiss
                      </button>
                    </div>
                  ) : null}
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </>
  );
}

const TICKET_STATUS_OPTIONS = ["open", "in_progress", "waiting_on_user", "resolved", "closed"];
const TICKET_PRIORITY_OPTIONS = ["low", "normal", "high", "urgent"];
const TICKET_CATEGORY_LABELS = {
  booking_payments: "Booking & Payments",
  hosting_listings: "Hosting & Listings",
  account_security: "Account & Security",
  trust_safety: "Trust & Safety",
  technical: "Technical Issue",
  other: "Other",
};

function ticketStatusLabel(status) {
  return (status || "")
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

// Detail/reply view for one ticket, opened from a SupportTicketsSection row.
// Reuses the ticket data/message shape from the customer-facing
// SupportTicketThread.jsx but is its own Tailwind-styled Modal (rather than
// importing that page directly) so it can carry the admin-only status/
// priority/assignment controls that don't belong on the customer page.
function SupportTicketDetailModal({ ticketId, isOpen, onClose, onToast, myAdmin, onStatusChange }) {
  const [ticket, setTicket] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [replyText, setReplyText] = useState("");
  const [replyFile, setReplyFile] = useState(null);
  const [sending, setSending] = useState(false);
  const [updating, setUpdating] = useState(false);
  const fileInputRef = useRef(null);
  const bottomRef = useRef(null);

  useEffect(() => {
    if (!isOpen || !ticketId) return;
    setLoading(true);
    const token = getAdminToken();
    fetch(`${import.meta.env.VITE_API_URL}/support/tickets/${ticketId}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => res.json())
      .then((data) => {
        setTicket(data);
        setMessages(data.messages || []);
      })
      .catch((err) => console.error("Failed to load ticket:", err))
      .finally(() => setLoading(false));
  }, [isOpen, ticketId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Same live-append pattern as SupportTicketThread.jsx: join the ticket's
  // room and append messages only via the socket event (the server
  // broadcasts to the whole room including the sender), so the reply sent
  // below isn't appended twice.
  useEffect(() => {
    if (!isOpen || !ticketId) return undefined;
    const token = getAdminToken();
    const socket = initSocket(token);
    socket.emit("joinTicket", ticketId);

    const handleMessage = (payload) => {
      if (String(payload.ticketId) !== String(ticketId)) return;
      setMessages((prev) =>
        prev.some((m) => m._id === payload.message._id) ? prev : [...prev, payload.message]
      );
      if (payload.status) setTicket((prev) => (prev ? { ...prev, status: payload.status } : prev));
    };
    const handleStatusChanged = (payload) => {
      setTicket((prev) => (prev ? { ...prev, status: payload.status } : prev));
    };

    socket.on("ticket_message", handleMessage);
    socket.on("ticket_status_changed", handleStatusChanged);
    return () => {
      socket.off("ticket_message", handleMessage);
      socket.off("ticket_status_changed", handleStatusChanged);
    };
  }, [isOpen, ticketId]);

  const patchTicket = async (updates) => {
    setUpdating(true);
    const prevTicket = ticket;
    setTicket((current) => (current ? { ...current, ...updates } : current));
    try {
      const token = getAdminToken();
      const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/support-tickets/${ticketId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(updates),
      });
      if (!res.ok) throw new Error("Request failed");
      const data = await res.json();
      setTicket(data);
      if (updates.status) onStatusChange?.(ticketId, data.status);
      onToast("Ticket updated");
    } catch {
      setTicket(prevTicket);
      onToast("Failed to update ticket — try again");
    } finally {
      setUpdating(false);
    }
  };

  const handleSend = async () => {
    if (!replyText.trim() || sending) return;
    setSending(true);
    try {
      const token = getAdminToken();
      const formData = new FormData();
      formData.append("body", replyText.trim());
      if (replyFile) formData.append("attachment", replyFile);
      const res = await fetch(`${import.meta.env.VITE_API_URL}/support/tickets/${ticketId}/messages`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to send reply");
      setReplyText("");
      setReplyFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (err) {
      console.error("Failed to send reply:", err);
      onToast("Failed to send reply");
    } finally {
      setSending(false);
    }
  };

  if (!isOpen) return null;

  const isAssignedToMe = ticket?.assignedAdmin?._id === myAdmin?._id || ticket?.assignedAdmin === myAdmin?._id;

  return (
    <Modal isOpen={isOpen} onClose={onClose}>
      <div className="w-full">
        {loading || !ticket ? (
          <div className="py-10 text-center text-[14px] text-[#6B7280]">Loading ticket...</div>
        ) : (
          <>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[12px] font-bold text-[#6B7280]">{ticket.ticketNumber}</p>
                <h3 className="mt-1 text-[18px] font-bold text-[#0A1628]">{ticket.subject}</h3>
                <p className="text-[13px] text-[#6B7280]">
                  {getUserDisplayName(ticket.user)} · {TICKET_CATEGORY_LABELS[ticket.category] || ticket.category}
                </p>
              </div>
              <StatusPill status={ticket.status} type="ticket" />
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <select
                value={ticket.status}
                disabled={updating}
                onChange={(event) => patchTicket({ status: event.target.value })}
                className="h-9 rounded-lg border border-[#E5E7EB] bg-white px-2 text-[13px] text-[#111827] outline-none disabled:opacity-50"
              >
                {TICKET_STATUS_OPTIONS.map((status) => (
                  <option key={status} value={status}>
                    {ticketStatusLabel(status)}
                  </option>
                ))}
              </select>
              <select
                value={ticket.priority}
                disabled={updating}
                onChange={(event) => patchTicket({ priority: event.target.value })}
                className="h-9 rounded-lg border border-[#E5E7EB] bg-white px-2 text-[13px] text-[#111827] outline-none disabled:opacity-50"
              >
                {TICKET_PRIORITY_OPTIONS.map((priority) => (
                  <option key={priority} value={priority}>
                    {priority.charAt(0).toUpperCase() + priority.slice(1)}
                  </option>
                ))}
              </select>
              {isAssignedToMe ? (
                <button
                  type="button"
                  disabled={updating}
                  onClick={() => patchTicket({ assignedAdmin: null })}
                  className="h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[13px] font-medium text-[#111827] disabled:opacity-50"
                >
                  Unassign from me
                </button>
              ) : (
                <button
                  type="button"
                  disabled={updating}
                  onClick={() => patchTicket({ assignedAdmin: myAdmin?._id })}
                  className="h-9 rounded-lg bg-[#305CDE] px-3 text-[13px] font-semibold text-white disabled:opacity-50"
                >
                  Assign to me
                </button>
              )}
            </div>

            <div className="mt-4 flex max-h-[360px] flex-col gap-3 overflow-y-auto rounded-xl border border-[#E5E7EB] bg-[#F8F6F0] p-4">
              {messages.length === 0 ? (
                <p className="text-center text-[13px] text-[#6B7280]">No messages yet.</p>
              ) : (
                messages.map((msg, index) => {
                  const isCustomer = msg.senderRole === "customer";
                  return (
                    <div key={msg._id || index} className={`flex ${isCustomer ? "justify-end" : "justify-start"}`}>
                      <div
                        className={`max-w-[75%] rounded-2xl px-4 py-2.5 text-[13px] leading-6 ${
                          isCustomer ? "bg-[#0A1628] text-white" : "border border-[#E5E7EB] bg-white text-[#111827]"
                        }`}
                      >
                        {msg.body}
                        {msg.attachments?.length > 0 &&
                          msg.attachments.map((url, i) => (
                            <img key={i} src={url} alt="Attachment" className="mt-2 max-w-full rounded-lg" />
                          ))}
                        <div className={`mt-1 text-[10px] ${isCustomer ? "text-white/60" : "text-[#9CA3AF]"}`}>
                          {timeAgo(msg.createdAt)}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={bottomRef} />
            </div>

            <div className="mt-3 flex items-end gap-2">
              <textarea
                value={replyText}
                onChange={(event) => setReplyText(event.target.value)}
                placeholder="Reply to this ticket..."
                rows={2}
                className="flex-1 resize-none rounded-lg border border-[#E5E7EB] px-3 py-2 text-[13px] outline-none focus:border-[#0A1628]"
              />
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(event) => setReplyFile(event.target.files?.[0] || null)}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="h-10 w-10 shrink-0 rounded-lg border border-[#E5E7EB] bg-white text-[#6B7280]"
              >
                <Paperclip size={16} className="mx-auto" />
              </button>
              <button
                type="button"
                onClick={handleSend}
                disabled={!replyText.trim() || sending}
                className="h-10 shrink-0 rounded-lg bg-[#305CDE] px-4 text-[13px] font-semibold text-white disabled:opacity-50"
              >
                {sending ? "Sending..." : "Send"}
              </button>
            </div>
            {replyFile ? <p className="mt-1 text-[11px] text-[#6B7280]">Attached: {replyFile.name}</p> : null}
          </>
        )}
      </div>
    </Modal>
  );
}

function SupportTicketsSection({ onToast, myAdmin }) {
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [statusFilter, setStatusFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [assignedToMe, setAssignedToMe] = useState(false);
  const [selectedTicketId, setSelectedTicketId] = useState(null);

  const fetchTickets = useCallback(
    async (pageNum) => {
      setLoading(true);
      try {
        const token = getAdminToken();
        const params = new URLSearchParams({ page: String(pageNum), limit: "20" });
        if (statusFilter) params.set("status", statusFilter);
        if (categoryFilter) params.set("category", categoryFilter);
        if (priorityFilter) params.set("priority", priorityFilter);
        if (assignedToMe) params.set("assignedToMe", "true");

        const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/support-tickets?${params.toString()}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = await res.json();
          setTickets(data.tickets || []);
          setPage(data.page || pageNum);
          setTotalPages(data.pages || 1);
          setTotal(data.total || 0);
        }
      } catch (err) {
        console.error("Failed to fetch support tickets:", err);
      } finally {
        setLoading(false);
      }
    },
    [statusFilter, categoryFilter, priorityFilter, assignedToMe]
  );

  useEffect(() => {
    fetchTickets(1);
  }, [fetchTickets]);

  const handleStatusChange = (ticketId, newStatus) => {
    setTickets((current) => current.map((t) => (t._id === ticketId ? { ...t, status: newStatus } : t)));
  };

  return (
    <>
      <div className="mb-5">
        <h2 className="text-[20px] font-extrabold text-[#0A1628]">Support Tickets</h2>
        <p className="mt-1 text-[13px] text-[#6B7280]">{formatNumber(total)} tickets</p>
      </div>

      <div className="mb-5 flex flex-wrap items-center gap-3">
        <select
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value)}
          className="h-10 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[13px] outline-none focus:border-[#0A1628]"
        >
          <option value="">All Statuses</option>
          {TICKET_STATUS_OPTIONS.map((status) => (
            <option key={status} value={status}>
              {ticketStatusLabel(status)}
            </option>
          ))}
        </select>

        <select
          value={categoryFilter}
          onChange={(event) => setCategoryFilter(event.target.value)}
          className="h-10 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[13px] outline-none focus:border-[#0A1628]"
        >
          <option value="">All Categories</option>
          {Object.entries(TICKET_CATEGORY_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>

        <select
          value={priorityFilter}
          onChange={(event) => setPriorityFilter(event.target.value)}
          className="h-10 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[13px] outline-none focus:border-[#0A1628]"
        >
          <option value="">All Priorities</option>
          {TICKET_PRIORITY_OPTIONS.map((priority) => (
            <option key={priority} value={priority}>
              {priority.charAt(0).toUpperCase() + priority.slice(1)}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() => setAssignedToMe((current) => !current)}
          className={`h-10 rounded-full border px-4 text-[13px] font-medium transition ${
            assignedToMe ? "border-[#0A1628] bg-[#0A1628] text-white" : "border-[#E5E7EB] bg-white text-[#111827]"
          }`}
        >
          Assigned to me
        </button>
      </div>

      <div className="rounded-2xl border border-[#E5E7EB] bg-white">
        {loading ? (
          <div className="px-4 py-10 text-center text-[14px] text-[#6B7280]">Loading tickets...</div>
        ) : tickets.length === 0 ? (
          <div className="px-4 py-10 text-center text-[14px] text-[#6B7280]">No tickets in this view</div>
        ) : (
          <div className="flex flex-col">
            {tickets.map((ticket) => (
              <button
                key={ticket._id}
                type="button"
                onClick={() => setSelectedTicketId(ticket._id)}
                className="flex flex-col gap-2 border-b border-[#F3F4F6] px-4 py-4 text-left transition last:border-b-0 hover:bg-[#FAFAFA] md:flex-row md:items-center md:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[12px] font-bold text-[#6B7280]">{ticket.ticketNumber}</span>
                    {ticket.priority === "urgent" || ticket.priority === "high" ? (
                      <span className="text-[11px] font-bold uppercase tracking-[0.04em] text-[#DC2626]">
                        {ticket.priority}
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-0.5 truncate text-[14px] font-semibold text-[#0A1628]">{ticket.subject}</p>
                  <p className="mt-0.5 text-[12px] text-[#6B7280]">
                    {getUserDisplayName(ticket.user)} · {TICKET_CATEGORY_LABELS[ticket.category] || ticket.category}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <span className="text-[12px] text-[#6B7280]">{timeAgo(ticket.lastMessageAt || ticket.updatedAt)}</span>
                  <StatusPill status={ticket.status} type="ticket" />
                </div>
              </button>
            ))}
          </div>
        )}

        <div className="flex flex-col gap-3 border-t border-[#E5E7EB] px-4 py-4 md:flex-row md:items-center md:justify-between">
          <p className="text-[13px] text-[#6B7280]">
            Page {page} of {totalPages} — {formatNumber(total)} tickets total
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => fetchTickets(page - 1)}
              className="h-10 rounded-lg border border-[#E5E7EB] bg-white px-4 text-[14px] text-[#111827] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Prev
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => fetchTickets(page + 1)}
              className="h-10 rounded-lg border border-[#E5E7EB] bg-white px-4 text-[14px] text-[#111827] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      <SupportTicketDetailModal
        ticketId={selectedTicketId}
        isOpen={!!selectedTicketId}
        onClose={() => setSelectedTicketId(null)}
        onToast={onToast}
        myAdmin={myAdmin}
        onStatusChange={handleStatusChange}
      />
    </>
  );
}

// Every email the platform has sent since the EmailLog feature was added
// (utils/sendEmail.js logs every send) — hosts, guests, everyone. No
// historical backfill: emails sent before this feature existed aren't here.
function CommunicationsSection() {
  const [view, setView] = useState("log");
  const [emails, setEmails] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [audience, setAudience] = useState("");
  const [type, setType] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [emailsError, setEmailsError] = useState("");
  const [selectedEmail, setSelectedEmail] = useState(null);
  const [month, setMonth] = useState(() => new Date().toLocaleDateString("en-CA", { timeZone: "Europe/London" }).slice(0, 7));
  const [calendarDays, setCalendarDays] = useState({});
  const [calendarError, setCalendarError] = useState("");
  const [scheduled, setScheduled] = useState([]);
  const [scheduledPage, setScheduledPage] = useState(1);
  const [scheduledPages, setScheduledPages] = useState(1);
  const [scheduledTotal, setScheduledTotal] = useState(0);
  const [scheduledLoading, setScheduledLoading] = useState(false);
  const [scheduledError, setScheduledError] = useState("");

  const filterParams = useCallback(() => {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (statusFilter) params.set("status", statusFilter);
    if (audience) params.set("audience", audience);
    if (type) params.set("type", type);
    return params;
  }, [search, statusFilter, audience, type]);

  const fetchEmails = useCallback(
    async (pageNum) => {
      setLoading(true);
      setEmailsError("");
      try {
        const params = filterParams();
        params.set("page", String(pageNum));
        params.set("limit", "25");
        if (from) params.set("from", from);
        if (to) params.set("to", to);
        const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/emails?${params.toString()}`, {
          headers: { Authorization: `Bearer ${getAdminToken()}` },
        });
        if (!res.ok) throw new Error("Couldn't load emails.");
        const data = await res.json();
        setEmails(data.emails || []);
        setPage(data.page || pageNum);
        setTotalPages(data.pages || 1);
        setTotal(data.total || 0);
      } catch (err) {
        console.error("Failed to fetch emails:", err);
        // Don't leave the last view's rows under the new filter.
        setEmails([]);
        setTotalPages(1);
        setTotal(0);
        setEmailsError(err.message || "Couldn't load emails.");
      } finally {
        setLoading(false);
      }
    },
    [filterParams, from, to]
  );

  useEffect(() => {
    if (view !== "log") return;
    const timeout = setTimeout(() => fetchEmails(1), search ? 300 : 0);
    return () => clearTimeout(timeout);
  }, [fetchEmails, search, view]);

  // Calendar: emails per day of the month, with the same filters.
  useEffect(() => {
    if (view !== "calendar") return;
    const params = filterParams();
    params.set("month", month);
    setCalendarError("");
    fetch(`${import.meta.env.VITE_API_URL}/admin/emails/calendar?${params.toString()}`, { headers: { Authorization: `Bearer ${getAdminToken()}` } })
      .then((res) => {
        if (!res.ok) throw new Error("Couldn't load the calendar.");
        return res.json();
      })
      .then((data) => setCalendarDays(data.days || {}))
      .catch((err) => {
        setCalendarDays({});
        setCalendarError(err.message || "Couldn't load the calendar.");
      });
  }, [view, month, filterParams]);

  const loadScheduled = useCallback(async function fetchScheduledPage(pageNum = 1) {
    setScheduledLoading(true);
    setScheduledError("");
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/broadcast/history?status=scheduled&page=${pageNum}&limit=25`, { headers: { Authorization: `Bearer ${getAdminToken()}` } });
      if (!res.ok) throw new Error("Couldn't load scheduled broadcasts.");
      const data = await res.json();
      const lastPage = Math.max(1, data.pages || 1);
      if (pageNum > lastPage) return await fetchScheduledPage(lastPage);
      setScheduled(data.broadcasts || []);
      setScheduledPage(data.page || pageNum);
      setScheduledPages(lastPage);
      setScheduledTotal(data.total || 0);
    } catch (err) {
      setScheduled([]);
      setScheduledTotal(0);
      setScheduledError(err.message || "Couldn't load scheduled broadcasts.");
    } finally {
      setScheduledLoading(false);
    }
  }, []);

  useEffect(() => {
    if (view === "scheduled") loadScheduled(1);
  }, [view, loadScheduled]);

  const cancelScheduled = async (broadcast) => {
    if (!window.confirm(`Cancel the scheduled broadcast "${broadcast.subject}"? It won't be sent.`)) return;
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/broadcast/${broadcast._id}`, { method: "DELETE", headers: { Authorization: `Bearer ${getAdminToken()}` } });
      if (!res.ok) throw new Error("Couldn't cancel the scheduled broadcast.");
      await loadScheduled(scheduledPage);
    } catch (err) {
      setScheduledError(err.message || "Couldn't cancel the scheduled broadcast.");
    }
  };

  const openDay = (day) => {
    setFrom(day);
    setTo(day);
    setView("log");
  };

  const [year, monthNumber] = month.split("-").map(Number);
  const firstWeekday = (new Date(Date.UTC(year, monthNumber - 1, 1)).getUTCDay() + 6) % 7; // Monday first
  const daysInMonth = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  const shiftMonth = (delta) => {
    const d = new Date(Date.UTC(year, monthNumber - 1 + delta, 1));
    setMonth(d.toISOString().slice(0, 7));
  };
  const selectClass = "h-10 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[13px] outline-none focus:border-[#0A1628]";
  const viewEmailCount = view === "calendar" ? Object.values(calendarDays).reduce((sum, count) => sum + count, 0) : total;
  // A failed load isn't an empty result, so show only the error, not "0 emails".
  const viewLoadError = view === "calendar" ? calendarError : view === "log" ? emailsError : "";

  return (
    <>
      <div className="mb-5">
        <h2 className="text-[20px] font-extrabold text-[#0A1628]">Communications</h2>
        {!viewLoadError && <p className="mt-1 text-[13px] text-[#6B7280]">{view === "scheduled" ? `${formatNumber(scheduledTotal)} scheduled broadcast${scheduledTotal === 1 ? "" : "s"}` : `${formatNumber(viewEmailCount)} email${viewEmailCount === 1 ? "" : "s"} in this view`}</p>}
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        {[
          { key: "log", label: "Sent emails" },
          { key: "calendar", label: "Calendar" },
          { key: "scheduled", label: "Scheduled" },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setView(tab.key)}
            className={`rounded-full px-4 py-2 text-[13px] font-medium ${view === tab.key ? "bg-[#0A1628] text-white" : "border border-[#E5E7EB] bg-white text-[#111827]"}`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {view !== "scheduled" && (
        <div className="mb-5 flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by recipient email or name"
              className="h-10 w-72 rounded-lg border border-[#E5E7EB] bg-white pl-9 pr-3 text-[13px] outline-none focus:border-[#0A1628]"
            />
          </div>
          <select value={audience} onChange={(event) => setAudience(event.target.value)} className={selectClass}>
            <option value="">Hosts and customers</option>
            <option value="hosts">Hosts</option>
            <option value="customers">Customers</option>
          </select>
          <select value={type} onChange={(event) => setType(event.target.value)} className={selectClass}>
            <option value="">All types</option>
            <option value="transactional">Transactional</option>
            <option value="reminder">Reminder</option>
            <option value="broadcast">Broadcast</option>
          </select>
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className={selectClass}>
            <option value="">All statuses</option>
            <option value="sent">Sent</option>
            <option value="failed">Failed</option>
          </select>
          {view === "log" && (
            <>
              <label className="flex items-center gap-2 text-[13px] text-[#374151]">
                From
                <input type="date" value={from} onChange={(event) => setFrom(event.target.value)} className={selectClass} />
              </label>
              <label className="flex items-center gap-2 text-[13px] text-[#374151]">
                To
                <input type="date" value={to} min={from || undefined} onChange={(event) => setTo(event.target.value)} className={selectClass} />
              </label>
              {(from || to) && (
                <button type="button" onClick={() => { setFrom(""); setTo(""); }} className="text-[13px] font-semibold text-[#305CDE]">
                  Clear dates
                </button>
              )}
            </>
          )}
        </div>
      )}

      {view === "calendar" && (
        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5">
          {calendarError && <p role="alert" className="mb-3 text-[13px] text-[#DC2626]">{calendarError}</p>}
          <div className="mb-4 flex items-center justify-between">
            <button type="button" onClick={() => shiftMonth(-1)} className="h-9 rounded-lg border border-[#E5E7EB] px-3 text-[13px]">← Previous</button>
            <p className="text-[15px] font-bold text-[#0A1628]">
              {new Date(Date.UTC(year, monthNumber - 1, 1)).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" })}
            </p>
            <button type="button" onClick={() => shiftMonth(1)} className="h-9 rounded-lg border border-[#E5E7EB] px-3 text-[13px]">Next →</button>
          </div>
          {!calendarError && (<>
          <div className="grid grid-cols-7 gap-2 text-center">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
              <p key={d} className="text-[11px] font-bold uppercase text-[#6B7280]">{d}</p>
            ))}
            {Array.from({ length: firstWeekday }, (_, i) => <div key={`blank-${i}`} />)}
            {Array.from({ length: daysInMonth }, (_, i) => {
              const day = `${month}-${String(i + 1).padStart(2, "0")}`;
              const count = calendarDays[day] || 0;
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => openDay(day)}
                  disabled={!count}
                  className={`flex h-16 flex-col items-center justify-center rounded-lg border text-[13px] ${count ? "border-[#C7D2FE] bg-[#EEF2FF] text-[#0A1628] hover:bg-[#E0E7FF]" : "border-[#F3F4F6] text-[#9CA3AF]"}`}
                >
                  <span className="font-semibold">{i + 1}</span>
                  {count ? <span className="text-[11px] font-bold text-[#305CDE]">{count} email{count === 1 ? "" : "s"}</span> : null}
                </button>
              );
            })}
          </div>
          <p className="mt-3 text-[12px] text-[#6B7280]">Click a day to see every email sent that day.</p>
          </>)}
        </div>
      )}

      {view === "scheduled" && (
        <div className="rounded-2xl border border-[#E5E7EB] bg-white">
          {scheduledError && <p role="alert" className="px-4 py-3 text-[13px] text-[#DC2626]">{scheduledError}</p>}
          {scheduledLoading ? (
            <div className="px-4 py-10 text-center text-[14px] text-[#6B7280]">Loading scheduled broadcasts...</div>
          ) : scheduled.length === 0 ? (
            <div className="px-4 py-10 text-center text-[14px] text-[#6B7280]">No scheduled broadcasts</div>
          ) : (
            scheduled.map((b) => (
              <div key={b._id} className="flex flex-col gap-2 border-b border-[#F3F4F6] px-4 py-4 last:border-b-0 md:flex-row md:items-center md:justify-between">
                <div>
                  <p className="text-[13px] font-semibold text-[#0A1628]">{b.subject}</p>
                  <p className="text-[12px] text-[#6B7280]">
                    To {b.target === "specific" ? `${b.recipientUsers?.length || 0} chosen user${b.recipientUsers?.length === 1 ? "" : "s"}` : b.target} · {new Date(b.scheduledFor).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}
                  </p>
                </div>
                <button type="button" onClick={() => cancelScheduled(b)} className="text-[13px] font-semibold text-[#DC2626]">Cancel</button>
              </div>
            ))
          )}
          <div className="flex items-center justify-between border-t border-[#F3F4F6] px-4 py-3 text-[13px] text-[#6B7280]">
            <span>Page {scheduledPage} of {scheduledPages}</span>
            <div className="flex gap-2">
              <button type="button" disabled={scheduledLoading || scheduledPage <= 1} onClick={() => loadScheduled(scheduledPage - 1)} className="rounded-lg border px-3 py-2 disabled:opacity-40">Prev</button>
              <button type="button" disabled={scheduledLoading || scheduledPage >= scheduledPages} onClick={() => loadScheduled(scheduledPage + 1)} className="rounded-lg border px-3 py-2 disabled:opacity-40">Next</button>
            </div>
          </div>
          <p className="border-t border-[#F3F4F6] px-4 py-3 text-[12px] text-[#6B7280]">
            Automatic: "Verify your account" reminders go out Mondays and Thursdays at 10:00; "Finish your listing" reminders weekly per draft; lease payments 3 days before each month.
          </p>
        </div>
      )}

      {view === "log" && (
      <div className="rounded-2xl border border-[#E5E7EB] bg-white">
        {emailsError && <p role="alert" className="px-4 py-3 text-[13px] text-[#DC2626]">{emailsError}</p>}
        {loading ? (
          <div className="px-4 py-10 text-center text-[14px] text-[#6B7280]">Loading emails...</div>
        ) : emailsError ? null : emails.length === 0 ? (
          <div className="px-4 py-10 text-center text-[14px] text-[#6B7280]">No emails in this view</div>
        ) : (
          <div className="flex flex-col">
            {emails.map((email) => (
              <button
                key={email._id}
                type="button"
                onClick={() => setSelectedEmail(email)}
                className="flex flex-col gap-2 border-b border-[#F3F4F6] px-4 py-4 text-left transition last:border-b-0 hover:bg-[#FAFAFA] md:flex-row md:items-center md:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[13px] font-semibold text-[#0A1628]">
                      {email.toUser ? getUserDisplayName(email.toUser) : email.to}
                    </span>
                    {email.toUser?.isHost ? (
                      <span className="rounded-full bg-[#EEF2FF] px-2 py-0.5 text-[11px] font-bold text-[#305CDE]">Host</span>
                    ) : null}
                    <span className="rounded-full bg-[#F3F4F6] px-2 py-0.5 text-[11px] font-semibold capitalize text-[#6B7280]">
                      {email.category || "transactional"}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-[13px] text-[#374151]">{email.subject || "(no subject)"}</p>
                  <p className="mt-0.5 text-[12px] text-[#6B7280]">{email.to}</p>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <span className="text-[12px] text-[#6B7280]">{timeAgo(email.sentAt)}</span>
                  <span
                    className={`rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.04em] ${
                      email.status === "failed" ? "bg-[#FEF2F2] text-[#DC2626]" : "bg-[#ECFDF5] text-[#059669]"
                    }`}
                  >
                    {email.status}
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}

        {!emailsError && (
        <div className="flex flex-col gap-3 border-t border-[#E5E7EB] px-4 py-4 md:flex-row md:items-center md:justify-between">
          <p className="text-[13px] text-[#6B7280]">
            Page {page} of {totalPages} — {formatNumber(total)} email{total === 1 ? "" : "s"} total
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => fetchEmails(page - 1)}
              className="h-10 rounded-lg border border-[#E5E7EB] bg-white px-4 text-[14px] text-[#111827] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Prev
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => fetchEmails(page + 1)}
              className="h-10 rounded-lg border border-[#E5E7EB] bg-white px-4 text-[14px] text-[#111827] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
        )}
      </div>
      )}

      <Modal isOpen={!!selectedEmail} onClose={() => setSelectedEmail(null)}>
        {selectedEmail ? (
          <div className="max-h-[80vh] w-full max-w-2xl overflow-y-auto p-6">
            <h3 className="text-[18px] font-bold text-[#0A1628]">{selectedEmail.subject || "(no subject)"}</h3>
            <p className="mt-1 text-[13px] text-[#6B7280]">
              To {selectedEmail.toUser ? getUserDisplayName(selectedEmail.toUser) : selectedEmail.to} ({selectedEmail.to}) ·{" "}
              {new Date(selectedEmail.sentAt).toLocaleString()}
            </p>
            <div className="mt-4 rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-4">
              {selectedEmail.html ? (
                <div dangerouslySetInnerHTML={{ __html: selectedEmail.html }} />
              ) : (
                <p className="whitespace-pre-wrap text-[13px] text-[#374151]">{selectedEmail.text || "No content"}</p>
              )}
            </div>
          </div>
        ) : null}
      </Modal>
    </>
  );
}

const penceToGbp = (pence) => `£${(Number(pence || 0) / 100).toFixed(2)}`;

function holdExpiryLabel(captureBefore) {
  if (!captureBefore) return null;
  const hours = Math.floor((new Date(captureBefore).getTime() - Date.now()) / 3600000);
  return hours < 0 ? "Hold expired" : `Hold expires in ${hours}h`;
}

// Monthly-instalment leases (server routes/adminLeases.js): each month's
// payment state, and -- for a month that kept failing -- retry it or end the
// lease. Both are written to the lease's audit trail.
const LEASE_MONTH_STATUS = {
  paid: { label: "Paid", className: "bg-[#ECFDF5] text-[#047857]" },
  scheduled: { label: "Scheduled", className: "bg-[#EFF6FF] text-[#1D4ED8]" },
  failed: { label: "Failed — retrying", className: "bg-[#FFFBEB] text-[#B45309]" },
  awaiting_decision: { label: "Overdue — decide", className: "bg-[#FEF2F2] text-[#B91C1C]" },
  stopped: { label: "Not charged (ended)", className: "bg-[#F3F4F6] text-[#6B7280]" },
};

function LeasesSection({ onToast }) {
  const [leases, setLeases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [attention, setAttention] = useState("1");
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const token = getAdminToken();
      const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/leases?attention=${attention}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) setLeases((await res.json()).leases || []);
    } catch (err) {
      console.error("Failed to fetch leases:", err);
    } finally {
      setLoading(false);
    }
  }, [attention]);

  useEffect(() => {
    load();
  }, [load]);

  const act = async (lease, action) => {
    let body = {};
    if (action === "end") {
      const note = window.prompt("Why is this lease being ended? (saved to the audit log)");
      if (!note || note.trim().length < 3) return;
      if (!window.confirm("End this lease? Every unpaid month is cancelled and won't be charged. Paid months are not changed.")) return;
      body = { confirm: "true", note: note.trim() };
    }
    setBusyId(lease.groupId);
    try {
      const token = getAdminToken();
      const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/leases/${lease.groupId}/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Something went wrong");
      onToast(action === "end" ? `Lease ended — ${data.cancelledMonths} month(s) cancelled` : data.paid ? "Payment taken" : `Still declined: ${data.error || "card declined"}`);
      await load();
    } catch (err) {
      onToast(err.message || "Something went wrong");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <>
      <div className="mb-5">
        <h2 className="text-[20px] font-extrabold text-[#0A1628]">Leases</h2>
        <p className="mt-1 text-[13px] text-[#6B7280]">Monthly-instalment leases and their payments</p>
      </div>

      <div className="mb-5">
        <select
          value={attention}
          onChange={(event) => setAttention(event.target.value)}
          className="h-10 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[13px] outline-none focus:border-[#0A1628]"
        >
          <option value="1">Needs attention</option>
          <option value="0">All leases</option>
        </select>
      </div>

      <div className="flex flex-col gap-4">
        {loading ? (
          <div className="rounded-2xl border border-[#E5E7EB] bg-white px-4 py-10 text-center text-[14px] text-[#6B7280]">Loading leases...</div>
        ) : leases.length === 0 ? (
          <div className="rounded-2xl border border-[#E5E7EB] bg-white px-4 py-10 text-center text-[14px] text-[#6B7280]">No leases in this view</div>
        ) : (
          leases.map((lease) => {
            const overdue = lease.schedule.some((m) => m.status === "confirmed" && ["failed", "awaiting_decision"].includes(m.lease?.chargeStatus));
            const unpaidLeft = lease.schedule.some((m) => !m.isPaid && ["pending", "confirmed"].includes(m.status));
            return (
              <div key={lease.groupId} className="rounded-2xl border border-[#E5E7EB] bg-white p-5">
                <div className="flex flex-col gap-1 md:flex-row md:items-start md:justify-between">
                  <div>
                    <p className="text-[15px] font-bold text-[#0A1628]">{lease.property?.title || "Lease"}</p>
                    <p className="mt-0.5 text-[12px] text-[#6B7280]">
                      Host {getUserDisplayName(lease.host)} · Guest {getUserDisplayName(lease.guest)} · {lease.months} months (minimum{" "}
                      {lease.minimumMonths})
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {overdue && (
                      <button
                        type="button"
                        disabled={busyId === lease.groupId}
                        onClick={() => act(lease, "retry")}
                        className="h-9 rounded-lg bg-[#0A1628] px-4 text-[13px] font-semibold text-white disabled:opacity-50"
                      >
                        Retry payment
                      </button>
                    )}
                    {unpaidLeft && (
                      <button
                        type="button"
                        disabled={busyId === lease.groupId}
                        onClick={() => act(lease, "end")}
                        className="h-9 rounded-lg border border-[#FCA5A5] px-4 text-[13px] font-semibold text-[#DC2626] disabled:opacity-50"
                      >
                        End lease
                      </button>
                    )}
                  </div>
                </div>

                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left text-[12px]">
                    <tbody>
                      {lease.schedule.map((month) => {
                        const state = month.isPaid
                          ? LEASE_MONTH_STATUS.paid
                          : month.status === "cancelled"
                          ? LEASE_MONTH_STATUS.stopped
                          : LEASE_MONTH_STATUS[month.lease?.chargeStatus] || { label: month.status, className: "bg-[#F3F4F6] text-[#6B7280]" };
                        return (
                          <tr key={month._id} className="border-t border-[#F3F4F6]">
                            <td className="py-1.5 pr-3 font-semibold text-[#0A1628]">Month {month.lease?.index}</td>
                            <td className="py-1.5 pr-3 text-[#374151]">{new Date(month.checkIn).toLocaleDateString("en-GB")}</td>
                            <td className="py-1.5 pr-3 text-[#374151]">£{month.totalPrice}</td>
                            <td className="py-1.5 pr-3">
                              <span className={`rounded-full px-2 py-0.5 font-semibold ${state.className}`}>{state.label}</span>
                            </td>
                            <td className="py-1.5 text-[#6B7280]">
                              {month.lease?.lastError && !month.isPaid ? `${month.lease.lastError} (${month.lease.attempts} tries)` : ""}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {lease.audit?.length > 0 && (
                  <div className="mt-3 text-[12px] text-[#6B7280]">
                    {lease.audit.map((entry) => (
                      <p key={entry._id}>
                        {new Date(entry.at).toLocaleString("en-GB")} · {getUserDisplayName(entry.by)} · {entry.action}
                        {entry.note ? ` — ${entry.note}` : ""}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </>
  );
}

// Memberships (server routes/adminMemberships.js): end one, or hold back /
// release a member's deposit. Both are audit-logged on the membership.
function MembershipsSection({ onToast }) {
  const [memberships, setMemberships] = useState([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState("active");
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const token = getAdminToken();
      const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/memberships?status=${status}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) setMemberships((await res.json()).memberships || []);
    } catch (err) {
      console.error("Failed to fetch memberships:", err);
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    load();
  }, [load]);

  const act = async (membership, action) => {
    const holding = action === "hold";
    const note = window.prompt(
      action === "end" ? "Why is this membership being ended? (saved to the audit log)" : "Why? (saved to the audit log)"
    );
    if (!note || note.trim().length < 3) return;
    const question =
      action === "end"
        ? "End this membership now? The member's days are released and no more months are charged. Months already paid are not refunded."
        : holding
        ? "Hold this deposit? It will not be returned automatically until you release it."
        : "Release this deposit? It will be returned to the member once the membership has ended.";
    if (!window.confirm(question)) return;

    setBusyId(membership.id);
    try {
      const token = getAdminToken();
      const path = action === "end" ? "end" : "deposit";
      const body = { confirm: "true", note: note.trim(), ...(action === "end" ? {} : { hold: holding }) };
      const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/memberships/${membership.id}/${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Something went wrong");
      onToast(action === "end" ? "Membership ended" : holding ? "Deposit held" : "Deposit released");
      await load();
    } catch (err) {
      onToast(err.message || "Something went wrong");
    } finally {
      setBusyId(null);
    }
  };

  const pounds = (pence) => `£${(pence / 100).toFixed(2)}`;
  const ENDED_WHY = { cancelled: "Cancelled by member", payment_failed: "Payment failed", not_paid: "Never paid", admin: "Ended by VenCome" };

  return (
    <>
      <div className="mb-5">
        <h2 className="text-[20px] font-extrabold text-[#0A1628]">Memberships</h2>
        <p className="mt-1 text-[13px] text-[#6B7280]">Monthly memberships of hosts' spaces</p>
      </div>

      <div className="mb-5">
        <select
          value={status}
          onChange={(event) => setStatus(event.target.value)}
          className="h-10 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[13px] outline-none focus:border-[#0A1628]"
        >
          <option value="active">Current memberships</option>
          <option value="all">All, including ended</option>
        </select>
      </div>

      <div className="flex flex-col gap-4">
        {loading ? (
          <div className="rounded-2xl border border-[#E5E7EB] bg-white px-4 py-10 text-center text-[14px] text-[#6B7280]">Loading memberships...</div>
        ) : memberships.length === 0 ? (
          <div className="rounded-2xl border border-[#E5E7EB] bg-white px-4 py-10 text-center text-[14px] text-[#6B7280]">No memberships in this view</div>
        ) : (
          memberships.map((m) => {
            const failed = m.periods.some((p) => p.status === "failed");
            const canHold = m.depositPence > 0 && !m.depositRefundedAt;
            return (
              <div key={m.id} className="rounded-2xl border border-[#E5E7EB] bg-white p-5">
                <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                  <div className="min-w-0">
                    <p className="break-words text-[15px] font-bold text-[#0A1628]">{m.property?.title || "Membership"}</p>
                    <p className="mt-0.5 break-words text-[12px] text-[#6B7280]">
                      Host {getUserDisplayName(m.host)} · Member {getUserDisplayName(m.guest)} · {pounds(m.pricePence)} a month
                    </p>
                    <p className="mt-0.5 text-[12px] text-[#6B7280]">
                      {m.status === "ended"
                        ? `Ended${m.endedAt ? ` ${new Date(m.endedAt).toLocaleDateString("en-GB")}` : ""} · ${ENDED_WHY[m.endReason] || ""}`
                        : m.status === "pending"
                        ? "Waiting for the first payment"
                        : `Member since ${new Date(m.startDate).toLocaleDateString("en-GB")}${m.endsAt ? ` · ends ${new Date(m.endsAt).toLocaleDateString("en-GB")}` : ""}`}
                      {failed && m.status !== "ended" ? " · payment failing" : ""}
                    </p>
                    {m.depositPence > 0 && (
                      <p className="mt-0.5 text-[12px] text-[#6B7280]">
                        Deposit {pounds(m.depositPence)} ·{" "}
                        {m.depositRefundedAt ? "returned" : m.depositHeld ? "held by VenCome" : "returned automatically after the membership ends"}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {canHold && (
                      <button
                        type="button"
                        disabled={busyId === m.id}
                        onClick={() => act(m, m.depositHeld ? "release" : "hold")}
                        className="h-9 rounded-lg border border-[#E5E7EB] px-4 text-[13px] font-semibold text-[#0A1628] disabled:opacity-50"
                      >
                        {m.depositHeld ? "Release deposit" : "Hold deposit"}
                      </button>
                    )}
                    {m.status !== "ended" && (
                      <button
                        type="button"
                        disabled={busyId === m.id}
                        onClick={() => act(m, "end")}
                        className="h-9 rounded-lg border border-[#FCA5A5] px-4 text-[13px] font-semibold text-[#DC2626] disabled:opacity-50"
                      >
                        End membership
                      </button>
                    )}
                  </div>
                </div>

                {m.audit?.length > 0 && (
                  <div className="mt-3 text-[12px] text-[#6B7280]">
                    {m.audit.map((entry) => (
                      <p key={entry._id}>
                        {new Date(entry.at).toLocaleString("en-GB")} · {getUserDisplayName(entry.by)} · {entry.action.replace("_", " ")}
                        {entry.note ? ` — ${entry.note}` : ""}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </>
  );
}

// Damage claims opened by hosts against a booking's deposit. Approving takes
// only the approved amount (the rest of a card hold is released); rejecting
// releases/refunds everything. Every action is audit-logged server-side.
function ClaimsSection({ onToast }) {
  const [claims, setClaims] = useState([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState("open");
  const [busyId, setBusyId] = useState(null);
  const [amounts, setAmounts] = useState({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const token = getAdminToken();
      const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/claims?status=${status}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setClaims(data.claims || []);
      }
    } catch (err) {
      console.error("Failed to fetch claims:", err);
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    load();
  }, [load]);

  const resolve = async (booking, decision) => {
    const approvedGbp = parseFloat(amounts[booking._id] ?? booking.damageClaim.amountPence / 100);
    if (decision === "approve" && !(approvedGbp > 0)) {
      onToast("Enter an amount to approve");
      return;
    }
    setBusyId(booking._id);
    try {
      const token = getAdminToken();
      const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/claims/${booking._id}/resolve`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          decision,
          ...(decision === "approve" && { approvedAmountPence: Math.round(approvedGbp * 100) }),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not resolve the claim");
      onToast(decision === "approve" ? "Claim approved" : "Claim rejected");
      await load();
    } catch (err) {
      onToast(err.message || "Could not resolve the claim");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <>
      <div className="mb-5">
        <h2 className="text-[20px] font-extrabold text-[#0A1628]">Damage Claims</h2>
        <p className="mt-1 text-[13px] text-[#6B7280]">Claims hosts have opened against a booking's deposit</p>
      </div>

      <div className="mb-5">
        <select
          value={status}
          onChange={(event) => setStatus(event.target.value)}
          className="h-10 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[13px] outline-none focus:border-[#0A1628]"
        >
          <option value="open">Open</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
          <option value="all">All</option>
        </select>
      </div>

      <div className="flex flex-col gap-4">
        {loading ? (
          <div className="rounded-2xl border border-[#E5E7EB] bg-white px-4 py-10 text-center text-[14px] text-[#6B7280]">Loading claims...</div>
        ) : claims.length === 0 ? (
          <div className="rounded-2xl border border-[#E5E7EB] bg-white px-4 py-10 text-center text-[14px] text-[#6B7280]">No claims in this view</div>
        ) : (
          claims.map((booking) => {
            const claim = booking.damageClaim;
            const dh = booking.depositHold || {};
            const expiry = claim.status === "open" && dh.status === "held" ? holdExpiryLabel(dh.captureBefore) : null;
            return (
              <div key={booking._id} className="rounded-2xl border border-[#E5E7EB] bg-white p-5">
                <div className="flex flex-col gap-1 md:flex-row md:items-start md:justify-between">
                  <div>
                    <p className="text-[15px] font-bold text-[#0A1628]">{booking.property?.title || "Booking"}</p>
                    <p className="mt-0.5 text-[12px] text-[#6B7280]">
                      Host {getUserDisplayName(booking.host)} · Guest {getUserDisplayName(booking.guest)} · Checkout{" "}
                      {new Date(booking.checkOut).toLocaleDateString("en-GB")}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[15px] font-extrabold text-[#0A1628]">Claimed {penceToGbp(claim.amountPence)}</p>
                    <p className="text-[12px] text-[#6B7280]">
                      Deposit {penceToGbp(dh.amountPence)} · {dh.mode === "charged" ? "charged" : "card hold"} ({dh.status})
                    </p>
                    {expiry && <p className="text-[12px] font-semibold text-[#B45309]">{expiry}</p>}
                  </div>
                </div>

                <p className="mt-3 text-[13px] text-[#374151]">{claim.reason}</p>

                {claim.evidenceUrls?.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {claim.evidenceUrls.map((url) => (
                      <a key={url} href={url} target="_blank" rel="noreferrer">
                        <img src={url} alt="Claim evidence" className="h-20 w-28 rounded-lg object-cover" />
                      </a>
                    ))}
                  </div>
                )}

                {claim.status === "open" ? (
                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    <label className="text-[12px] font-semibold text-[#6B7280]">Approve (£)</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      defaultValue={(claim.amountPence / 100).toFixed(2)}
                      onChange={(event) => setAmounts((current) => ({ ...current, [booking._id]: event.target.value }))}
                      className="h-10 w-28 rounded-lg border border-[#E5E7EB] px-3 text-[13px] outline-none focus:border-[#0A1628]"
                    />
                    <button
                      type="button"
                      disabled={busyId === booking._id}
                      onClick={() => resolve(booking, "approve")}
                      className="h-10 rounded-lg bg-[#0A1628] px-4 text-[13px] font-semibold text-white disabled:opacity-50"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      disabled={busyId === booking._id}
                      onClick={() => resolve(booking, "reject")}
                      className="h-10 rounded-lg border border-[#FCA5A5] px-4 text-[13px] font-semibold text-[#DC2626] disabled:opacity-50"
                    >
                      Reject
                    </button>
                  </div>
                ) : (
                  <p className="mt-4 text-[13px] font-semibold text-[#374151]">
                    {claim.status === "approved" ? `Approved for ${penceToGbp(claim.approvedAmountPence)}` : "Rejected"}
                  </p>
                )}
              </div>
            );
          })
        )}
      </div>
    </>
  );
}

function CommissionSection({ onToast }) {
  const [loading, setLoading] = useState(true);
  const [defaultRate, setDefaultRate] = useState(10);
  const [originalDefaultRate, setOriginalDefaultRate] = useState(10);
  const [markets, setMarkets] = useState([]);
  const [savingDefault, setSavingDefault] = useState(false);
  const [savingMarketId, setSavingMarketId] = useState(null);


  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/commission`, {
        headers: { Authorization: `Bearer ${getAdminToken()}` },
      });
      if (res.ok) {
        const data = await res.json();
        setDefaultRate(data.defaultCommissionRate ?? 10);
        setOriginalDefaultRate(data.defaultCommissionRate ?? 10);
        setMarkets(
          (data.markets || []).map((m) => ({
            ...m,
            rate: m.commissionRate ?? 0,
            active: !!m.commissionOverrideActive,
            originalRate: m.commissionRate ?? 0,
            originalActive: !!m.commissionOverrideActive,
          }))
        );
      }
    } catch (err) {
      console.error("Failed to load commission settings:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const saveDefaultRate = async () => {
    setSavingDefault(true);
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/commission`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${getAdminToken()}` },
        body: JSON.stringify({ defaultCommissionRate: Number(defaultRate) }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        onToast(data.error || "Failed to save commission rate");
        return;
      }
      setOriginalDefaultRate(data.defaultCommissionRate);
      onToast("Global commission rate saved");
    } catch {
      onToast("Failed to save commission rate");
    } finally {
      setSavingDefault(false);
    }
  };

  const saveMarketRow = async (row) => {
    setSavingMarketId(row._id);
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/commission/markets/${row._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${getAdminToken()}` },
        body: JSON.stringify({ commissionRate: row.rate, commissionOverrideActive: row.active }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        onToast(data.error || "Failed to save market override");
        return;
      }
      setMarkets((current) =>
        current.map((m) => (m._id === row._id ? { ...m, originalRate: row.rate, originalActive: row.active } : m))
      );
      onToast(`${row.name} commission override saved`);
    } catch {
      onToast("Failed to save market override");
    } finally {
      setSavingMarketId(null);
    }
  };

  if (loading) {
    return <div className="max-w-[640px] rounded-[20px] border border-[#E5E7EB] bg-white p-8 text-center text-[14px] text-[#6B7280]">Loading commission settings...</div>;
  }

  return (
    <div className="max-w-[640px] rounded-[20px] border border-[#E5E7EB] bg-white p-4 md:p-8">
      <h2 className="text-[20px] font-bold text-[#0A1628]">Commission Rate Settings</h2>
      <p className="mt-2 text-[14px] text-[#6B7280]">
        Applies to HOURLY/DAILY/WEEKLY bookings — ANNUAL (3%) and MONTHLY (6%) rates are fixed. Changes apply to new bookings only.
      </p>

      <div className="mt-6">
        <label className="text-[13px] font-semibold text-[#0A1628]">Global Commission Rate</label>
        <div className="mt-3 flex items-center gap-3">
          <input
            type="number"
            value={defaultRate}
            onChange={(event) => setDefaultRate(event.target.value)}
            className="h-14 w-[100px] rounded-xl border-2 border-[#E5E7EB] text-center text-[28px] font-extrabold text-[#0A1628] outline-none focus:border-[#0A1628]"
          />
          <span className="text-[20px] text-[#6B7280]">%</span>
          {Number(defaultRate) !== originalDefaultRate && (
            <button
              type="button"
              onClick={saveDefaultRate}
              disabled={savingDefault}
              className="rounded-lg bg-[#305CDE] px-4 py-2 text-[13px] font-semibold text-white disabled:opacity-50"
            >
              {savingDefault ? "Saving..." : "Save"}
            </button>
          )}
        </div>
        <p className="mt-2 text-[12px] text-[#6B7280]">
          Currently applied to all markets unless overridden below
        </p>
      </div>

      {markets.length === 0 ? (
        <p className="mt-8 text-[13px] text-[#6B7280]">
          No markets configured yet — add markets on the Markets page to set per-market overrides.
        </p>
      ) : (
        <>
          <div className="mt-8 hidden overflow-hidden rounded-xl border border-[#E5E7EB] md:block">
            <div className="grid grid-cols-[1.4fr_0.8fr_0.7fr_0.7fr] gap-4 bg-[#F8F6F0] px-4 py-3 text-[11px] font-bold uppercase tracking-[0.08em] text-[#6B7280]">
              <span>Market</span>
              <span>Override Rate</span>
              <span>Status</span>
              <span>Action</span>
            </div>
            {markets.map((row) => {
              const changed = row.rate !== row.originalRate || row.active !== row.originalActive;
              return (
                <div
                  key={row._id}
                  className="grid grid-cols-[1.4fr_0.8fr_0.7fr_0.7fr] items-center gap-4 border-t border-[#F3F4F6] px-4 py-3"
                >
                  <span className="text-[14px] font-semibold text-[#0A1628]">{row.flag} {row.name}</span>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      value={row.rate}
                      onChange={(event) =>
                        setMarkets((current) =>
                          current.map((item) => (item._id === row._id ? { ...item, rate: Number(event.target.value) } : item))
                        )
                      }
                      className="h-9 w-[60px] rounded-lg border border-[#E5E7EB] px-2 text-[13px] text-[#111827] outline-none focus:border-[#0A1628]"
                    />
                    <span className="text-[13px] text-[#6B7280]">%</span>
                  </div>
                  <ToggleSwitch
                    enabled={row.active}
                    onChange={(value) =>
                      setMarkets((current) => current.map((item) => (item._id === row._id ? { ...item, active: value } : item)))
                    }
                    size="sm"
                  />
                  <div>
                    {changed ? (
                      <button
                        type="button"
                        onClick={() => saveMarketRow(row)}
                        disabled={savingMarketId === row._id}
                        className="rounded-lg bg-[#305CDE] px-3 py-1.5 text-[12px] font-semibold text-white disabled:opacity-50"
                      >
                        {savingMarketId === row._id ? "Saving..." : "Save"}
                      </button>
                    ) : (
                      <span className="text-[12px] text-[#9CA3AF]">{row.active ? "Overridden" : "Default"}</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-8 space-y-3 md:hidden">
            {markets.map((row) => {
              const changed = row.rate !== row.originalRate || row.active !== row.originalActive;
              return (
                <div key={row._id} className="rounded-xl border border-[#E5E7EB] p-4">
                  <p className="text-[14px] font-semibold text-[#0A1628]">{row.flag} {row.name}</p>
                  <div className="mt-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        value={row.rate}
                        onChange={(event) =>
                          setMarkets((current) =>
                            current.map((item) => (item._id === row._id ? { ...item, rate: Number(event.target.value) } : item))
                          )
                        }
                        className="h-9 w-[60px] rounded-lg border border-[#E5E7EB] px-2 text-[13px] text-[#111827] outline-none focus:border-[#0A1628]"
                      />
                      <span className="text-[13px] text-[#6B7280]">%</span>
                    </div>
                    <ToggleSwitch
                      enabled={row.active}
                      onChange={(value) =>
                        setMarkets((current) => current.map((item) => (item._id === row._id ? { ...item, active: value } : item)))
                      }
                      size="sm"
                    />
                  </div>
                  {changed ? (
                    <button
                      type="button"
                      onClick={() => saveMarketRow(row)}
                      disabled={savingMarketId === row._id}
                      className="mt-3 rounded-lg bg-[#305CDE] px-3 py-2 text-[12px] font-semibold text-white disabled:opacity-50"
                    >
                      {savingMarketId === row._id ? "Saving..." : "Save"}
                    </button>
                  ) : null}
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

function SettingsRow({ label, children, note }) {
  return (
    <div className="flex flex-col gap-3 border-b border-[#F3F4F6] py-4 md:flex-row md:items-center md:justify-between">
      <div>
        <p className="text-[14px] font-semibold text-[#0A1628]">{label}</p>
        {note ? <p className="mt-1 text-[12px] text-[#6B7280]">{note}</p> : null}
      </div>
      <div>{children}</div>
    </div>
  );
}

function SettingsSection({
  settingsTab,
  setSettingsTab,
  generalSettings,
  setGeneralSettings,
  featureFlags,
  setFeatureFlags,
  onSaveSettings,
  savingSettings,
  settingsLoaded,
}) {
  const saveButton = (
    <div className="mt-2 flex justify-end">
      <button
        type="button"
        onClick={onSaveSettings}
        disabled={!settingsLoaded || savingSettings}
        className="rounded-lg bg-[#0A1628] px-5 py-2.5 text-[13px] font-semibold text-white disabled:opacity-50"
      >
        {savingSettings ? "Saving..." : "Save Changes"}
      </button>
    </div>
  );
  const tabs = ["General", "Security", "Notifications", "Feature Flags"];

  return (
    <>
      <div className="mb-5 flex flex-wrap gap-2">
        {tabs.map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setSettingsTab(tab)}
            className={`rounded-full px-4 py-2 text-[13px] font-medium ${
              settingsTab === tab
                ? "bg-[#0A1628] text-white"
                : "border border-[#E5E7EB] bg-white text-[#111827]"
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {settingsTab === "General" ? (
        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-6">
          <SettingsRow label="Platform Name">
            <input
              value={generalSettings.platformName}
              onChange={(event) =>
                setGeneralSettings((current) => ({ ...current, platformName: event.target.value }))
              }
              className="h-10 w-[220px] rounded-lg border border-[#E5E7EB] px-3 text-[13px] outline-none focus:border-[#0A1628]"
            />
          </SettingsRow>
          <SettingsRow label="Support Email">
            <input
              value={generalSettings.supportEmail}
              onChange={(event) =>
                setGeneralSettings((current) => ({ ...current, supportEmail: event.target.value }))
              }
              className="h-10 w-[260px] rounded-lg border border-[#E5E7EB] px-3 text-[13px] outline-none focus:border-[#0A1628]"
            />
          </SettingsRow>
          <SettingsRow label="Default Currency">
            <select
              value={generalSettings.currency}
              onChange={(event) =>
                setGeneralSettings((current) => ({ ...current, currency: event.target.value }))
              }
              className="h-10 rounded-lg border border-[#E5E7EB] px-3 text-[13px] outline-none focus:border-[#0A1628]"
            >
              <option>GBP</option>
              <option>USD</option>
              <option>EUR</option>
              <option>AED</option>
              <option>SAR</option>
            </select>
          </SettingsRow>
          <SettingsRow
            label="Maintenance Mode"
            note={generalSettings.maintenanceMode ? "Platform is unavailable to non-admin users right now" : undefined}
          >
            <ToggleSwitch
              enabled={generalSettings.maintenanceMode}
              onChange={(value) => setGeneralSettings((current) => ({ ...current, maintenanceMode: value }))}
            />
          </SettingsRow>
          <SettingsRow
            label="New User Registrations"
            note={!generalSettings.registrationsEnabled ? "Registration is disabled" : undefined}
          >
            <ToggleSwitch
              enabled={generalSettings.registrationsEnabled}
              onChange={(value) => setGeneralSettings((current) => ({ ...current, registrationsEnabled: value }))}
            />
          </SettingsRow>
          <SettingsRow label="Host Applications">
            <ToggleSwitch
              enabled={generalSettings.hostApplicationsEnabled}
              onChange={(value) =>
                setGeneralSettings((current) => ({ ...current, hostApplicationsEnabled: value }))
              }
            />
          </SettingsRow>
          {saveButton}
        </div>
      ) : null}

      {settingsTab === "Feature Flags" ? (
        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-6">
          {featureFlags.map((flag) => (
            <div
              key={flag.key}
              className="flex items-center justify-between gap-4 border-b border-[#F3F4F6] py-3.5 last:border-b-0"
            >
              <div>
                <p className="text-[14px] font-semibold text-[#0A1628]">{flag.name}</p>
                <p className="mt-1 text-[12px] text-[#6B7280]">{flag.description}</p>
              </div>
              <ToggleSwitch
                enabled={flag.enabled}
                onChange={(value) =>
                  setFeatureFlags((current) =>
                    current.map((item) => (item.key === flag.key ? { ...item, enabled: value } : item))
                  )
                }
              />
            </div>
          ))}
        </div>
      ) : null}

      {settingsTab === "Security" ? (
        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-6">
          <SettingsRow
            label="Admin 2FA"
            note={generalSettings.requireAdmin2FA ? "Admin logins require an emailed verification code" : "⚠ Admins can sign in with just a password"}
          >
            <ToggleSwitch
              enabled={generalSettings.requireAdmin2FA}
              onChange={(value) => setGeneralSettings((current) => ({ ...current, requireAdmin2FA: value }))}
            />
          </SettingsRow>
          <SettingsRow label="Session Timeout" note="How long an admin stays signed in before needing to log in again">
            <select
              value={generalSettings.sessionTimeoutMinutes}
              onChange={(event) =>
                setGeneralSettings((current) => ({ ...current, sessionTimeoutMinutes: Number(event.target.value) }))
              }
              className="h-10 rounded-lg border border-[#E5E7EB] px-3 text-[13px] outline-none focus:border-[#0A1628]"
            >
              <option value={30}>30 minutes</option>
              <option value={60}>1 hour</option>
              <option value={240}>4 hours</option>
              <option value={480}>8 hours</option>
              <option value={10080}>7 days</option>
            </select>
          </SettingsRow>
          {saveButton}
        </div>
      ) : null}

      {settingsTab === "Notifications" ? (
        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-6">
          <SettingsRow label="Critical Alerts">
            <ToggleSwitch enabled onChange={() => {}} />
          </SettingsRow>
          <SettingsRow label="Daily Summary Emails">
            <ToggleSwitch enabled onChange={() => {}} />
          </SettingsRow>
          <SettingsRow label="Dispute Escalations">
            <ToggleSwitch enabled onChange={() => {}} />
          </SettingsRow>
        </div>
      ) : null}
    </>
  );
}

function PlaceholderSection({ title }) {
  return (
    <div className="rounded-2xl border border-[#E5E7EB] bg-white px-8 py-16 text-center">
      <h2 className="text-[20px] font-extrabold text-[#0A1628]">{title}</h2>
      <p className="mt-2 text-[13px] text-[#6B7280]">
        This area is reserved for a later admin phase.
      </p>
    </div>
  );
}

export default function AdminDashboard() {
  // "New listing" admin email links to /admin?section=listings&review=<id>
  // so a click goes straight to that specific listing instead of a bare
  // /admin the admin then has to search the Listings tab from.
  const [highlightListingId] = useState(
    () => new URLSearchParams(window.location.search).get("review") || null
  );
  const [activeSection, setActiveSection] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get("section") || "overview";
  });
  const navigateToSection = (section) => {
    setActiveSection(section);
    window.history.pushState({}, "", `/admin?section=${section}`);
  };
  const { confirm, ConfirmDialog } = useConfirm();
  const [myAdmin, setMyAdmin] = useState(null);
  const [accessProblem, setAccessProblem] = useState("");

  // Back to the admin sign-in with the reason shown there. A 401 means the
  // session ended, so the stale sign-in is cleared; a 403 means this account
  // isn't an admin, so its normal session is left alone.
  const leaveToAdminLogin = (reason) => {
    if (reason === "expired") clearAdminSession();
    window.location.assign(`/admin/login?reason=${reason}`);
  };

  // Any admin request answered with 401 means the admin session has ended.
  // Without this the panel kept showing empty numbers (zeros) until the admin
  // happened to sign in again.
  useEffect(() => {
    const adminApi = `${import.meta.env.VITE_API_URL}/admin`;
    const originalFetch = window.fetch;
    let confirming = false;
    window.fetch = async (...args) => {
      const res = await originalFetch(...args);
      const url = typeof args[0] === "string" ? args[0] : args[0]?.url || "";
      // One 401 is not proof the session ended (the dashboard fires a dozen
      // requests on load): ask the server again, separately, before signing
      // the admin out. A network problem or a server error leaves them in.
      if (res.status === 401 && url.startsWith(adminApi) && !url.startsWith(`${adminApi}/me`) && !confirming) {
        confirming = true;
        setTimeout(async () => {
          try {
            const check = await originalFetch(`${adminApi}/me`, { headers: { Authorization: `Bearer ${getAdminToken()}` } });
            if (check.status === 401) leaveToAdminLogin("expired");
          } catch {
            // can't reach the server: stay where we are
          } finally {
            confirming = false;
          }
        }, 1500);
      }
      return res;
    };
    return () => {
      window.fetch = originalFetch;
    };
  }, []);

  // Keeps the session going while the admin is working (see adminSession.js).
  useEffect(() => {
    const events = ["pointerdown", "keydown", "scroll"];
    events.forEach((event) => window.addEventListener(event, renewAdminSession, { capture: true, passive: true }));
    renewAdminSession();
    return () => events.forEach((event) => window.removeEventListener(event, renewAdminSession, { capture: true }));
  }, []);

  // Ask the server who the admin is. Only real admins get an answer (unlike
  // /auth/me, which answers for any signed-in account), so nothing in the
  // panel shows until access is confirmed.
  useEffect(() => {
    const loadMyAdmin = async () => {
      // Only a repeated 401 (or a definite 403) sends the person back to sign in;
      // a server hiccup (5xx) or a network problem gets a "Try again" instead.
      for (let attempt = 0; attempt < 3; attempt += 1) {
        try {
          const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/me`, {
            headers: { Authorization: `Bearer ${getAdminToken()}` },
          });
          if (res.status === 403) return leaveToAdminLogin("not-admin");
          if (res.ok) return setMyAdmin(await res.json());
          if (res.status === 401 && attempt === 2) return leaveToAdminLogin("expired");
        } catch (err) {
          console.error("Failed to load current admin:", err);
        }
        await new Promise((resolve) => setTimeout(resolve, 1500));
      }
      setAccessProblem("We couldn't confirm your admin access just now. This is usually a momentary server problem.");
    };
    loadMyAdmin();
  }, []);

  useEffect(() => {
    if (myAdmin && !canAccessSection(myAdmin.adminRole, activeSection)) {
      navigateToSection("overview");
    }
  }, [myAdmin, activeSection]);
  const [searchQuery, setSearchQuery] = useState("");
  // Listings search waits for a pause in typing before asking the server.
  const [debouncedListingQuery, setDebouncedListingQuery] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedListingQuery(searchQuery.trim()), 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);
  const [toastMessage, setToastMessage] = useState(null);
  const [users, setUsers] = useState([]);
  const [usersPage, setUsersPage] = useState(1);
  const [usersTotalPages, setUsersTotalPages] = useState(1);
  // The current Users tab/search across every user (from the server) --
  // and each tab's own total, from GET /admin/users/counts.
  const [usersTotal, setUsersTotal] = useState(0);
  const [userCounts, setUserCounts] = useState(null);
  const [usersLoading, setUsersLoading] = useState(true);
  const [showTestAccounts, setShowTestAccounts] = useState(false);
  const [listings, setListings] = useState([]);
  // Saved drafts, shown inside "All listings" (they are stored separately).
  const [draftRows, setDraftRows] = useState([]);
  // Skeleton while a tab/page loads, like Users. The request id drops a slow
  // answer for a tab the admin has already left.
  const [listingsLoading, setListingsLoading] = useState(true);
  const listingsRequest = useRef(0);
  const [listingsPage, setListingsPage] = useState(1);
  const [listingStatus, setListingStatus] = useState("all");
  const [showTestListings, setShowTestListings] = useState(false);
  const [listingCounts, setListingCounts] = useState(null);
  const [locationOptions, setLocationOptions] = useState([]);
  const [locationFilter, setLocationFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [noPhotosOnly, setNoPhotosOnly] = useState(false);
  const [vatNotSetOnly, setVatNotSetOnly] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState("");
  const [listingsTotalPages, setListingsTotalPages] = useState(1);
  const [bookings, setBookings] = useState([]);
  const [stats, setStats] = useState({
    totalUsers: 0,
    totalHosts: 0,
    totalCustomers: 0,
    totalListings: 0,
    totalBookings: 0,
    totalRevenue: 0,
    pendingListings: 0,
    activeUsers: 0,
  });
  const [loading, setLoading] = useState(true);
  const [chartData, setChartData] = useState([]);
  const [categoryData, setCategoryData] = useState([]);
  const [liveDisputes, setLiveDisputes] = useState([]);
  const [livePayments, setLivePayments] = useState([]);
  const [paymentStats, setPaymentStats] = useState({ gmv: 0, platformRevenue: 0, inEscrow: 0, awaitingPayout: 0 });
  const [blogs, setBlogs] = useState([]);
  const [blogLoading, setBlogLoading] = useState(false);
  const [blogForm, setBlogForm] = useState({ title: "", excerpt: "", content: "", coverImage: "", category: "News", tags: "", author: "VenCome Team", status: "draft", seoTitle: "", seoDescription: "", ogImage: "" });
  const [editingBlog, setEditingBlog] = useState(null);
  const [blogError, setBlogError] = useState("");
  const [blogSuccess, setBlogSuccess] = useState("");

  const [moderationQueue, setModerationQueue] = useState([]);
  const [listingQueueFilter, setListingQueueFilter] = useState("all");
  const [reviewOpenId, setReviewOpenId] = useState(null);
  const [rejectionState, setRejectionState] = useState({ id: null, reason: "" });

  const [userQuery, setUserQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("All Roles");
  const [statusFilter, setStatusFilter] = useState("All Status");
  const [activeUserTab, setActiveUserTab] = useState("all");
  const [openUserMenuId, setOpenUserMenuId] = useState(null);
  const handleVerifyUser = async (userId, action) => {
    try {
      const token = getAdminToken();
      const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/users/${userId}/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ action }),
      });
      if (res.ok) {
        setUsers(prev => prev.map(u => u._id === userId ? { ...u, venComeVerified: action === "grant" } : u));
        showToast(action === "grant" ? "VenCome Verified granted" : "Verified status revoked");
      }
    } catch (err) {
      console.error("Verify user error:", err);
    }
  };

  const handleSuspendUser = async (userId, ban) => {
    try {
      const token = getAdminToken();
      const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/users/${userId}/ban`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ ban }),
      });
      if (res.ok) {
        setUsers((prev) => prev.map((u) => (u._id === userId ? { ...u, isBanned: ban } : u)));
        showToast(ban ? "User suspended" : "User unsuspended");
      } else {
        showToast("Couldn't update user", "error");
      }
    } catch (err) {
      console.error("Suspend user error:", err);
      showToast("Couldn't update user", "error");
    }
  };

  const [showCreateHostModal, setShowCreateHostModal] = useState(false);
  const [createdHostCreds, setCreatedHostCreds] = useState(null);

  const [editingUser, setEditingUser] = useState(null);
  const [viewingUserDetail, setViewingUserDetail] = useState(null);
  const handleSubmitEditUser = async (userId, form) => {
    const token = getAdminToken();
    const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/users/${userId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(form),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Couldn't save changes");
    setUsers((prev) => prev.map((u) => (u._id === userId ? { ...u, ...data.user } : u)));
    setEditingUser(null);
    showToast("User details updated");
  };

  const handleCreateHost = async ({ email, firstName, lastName, phoneNumber }) => {
    const token = getAdminToken();
    const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/users/create-host`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ email, firstName, lastName, phoneNumber }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || "Couldn't create host account", "error");
      return;
    }
    setCreatedHostCreds({ email: data.user.email, tempPassword: data.tempPassword });
    setShowCreateHostModal(false);
    showToast("Host account created", "success");
  };

  const handleResetPasswordUser = async (userId) => {
    try {
      const token = getAdminToken();
      const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/users/${userId}/reset-password`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      showToast(res.ok ? "Reset code emailed to the user" : "Couldn't send reset code", res.ok ? "success" : "error");
    } catch (err) {
      console.error("Reset password error:", err);
      showToast("Couldn't send reset code", "error");
    }
  };

  // Requests consent-based access to a user's account — the user gets
  // emailed a secure grant/deny link (see routes/admin.js
  // support-access/request and SupportAccessGrantScreen.jsx).
  const handleRequestAccess = async (user) => {
    const reason = window.prompt(
      `What's this access request for? ${getUserDisplayName(user)} will see this reason.`,
      ""
    );
    if (reason === null) return; // cancelled
    try {
      const token = getAdminToken();
      const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/users/${user._id}/support-access/request`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ reason }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || "Couldn't send the request", "error");
        return;
      }
      showToast(`Access request sent to ${getUserDisplayName(user)}`, "success");
    } catch (err) {
      console.error("Support access request error:", err);
      showToast("Couldn't send the request", "error");
    }
  };

  // Logs in as a user with an active, granted session — same tab, with a
  // persistent "Viewing as X — Return to Admin" banner (see
  // SupportAccessBanner.jsx / Impersonate.jsx, which stash this admin's own
  // session first so it can be restored).
  const handleImpersonateUser = async (user) => {
    if (!(await confirm(`Log in as ${getUserDisplayName(user)}? This will be logged.`, { danger: false, confirmLabel: "Log in" }))) return;
    try {
      const token = getAdminToken();
      const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/users/${user._id}/impersonate`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || "Couldn't log in as this user", "error");
        return;
      }
      const params = new URLSearchParams({
        token: data.token,
        userId: user._id,
        userName: data.userName || getUserDisplayName(user),
        expiresAt: data.sessionExpiresAt,
      });
      window.location.href = `/impersonate?${params.toString()}`;
    } catch (err) {
      console.error("Impersonate error:", err);
      showToast("Couldn't log in as this user", "error");
    }
  };

  const handleFlagUser = async (user, flag) => {
    try {
      const token = getAdminToken();
      const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/users/${user._id}/flag`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ flag }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error);
      // Re-fetch so the counts and this list follow the change.
      fetchUsers(usersPage, { tab: activeUserTab, query: debouncedUserQuery, showTest: showTestAccounts });
      showToast(flag ? `Flagged as ${flag === "internal" ? "Internal" : "Test"} — left out of totals` : "Unflagged — counted as a real account");
    } catch (err) {
      showToast(err.message || "Couldn't update the flag", "error");
    }
  };

  const handleDeleteUser = async (user) => {
    if (!(await confirm(`Delete ${getUserDisplayName(user)}? This can't be undone.`))) return;
    try {
      const token = getAdminToken();
      const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/users/${user._id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setUsers((prev) => prev.filter((u) => u._id !== user._id));
        showToast("User deleted");
      } else {
        showToast(data.error || "Couldn't delete user", "error");
      }
    } catch (err) {
      console.error("Delete user error:", err);
      showToast("Couldn't delete user", "error");
    }
  };

  const [paymentsFilter, setPaymentsFilter] = useState("all");
  const [paymentsRange, setPaymentsRange] = useState("Last 30 days");

  const [disputes, setDisputes] = useState([]);
  const [disputesFilter, setDisputesFilter] = useState("all");

  const [settingsTab, setSettingsTab] = useState("General");
  const [generalSettings, setGeneralSettings] = useState({
    platformName: "VenCome",
    supportEmail: "support@vencome.com",
    currency: "GBP",
    maintenanceMode: false,
    registrationsEnabled: true,
    hostApplicationsEnabled: true,
    requireAdmin2FA: true,
    sessionTimeoutMinutes: 480,
  });
  const [featureFlags, setFeatureFlags] = useState(FEATURE_FLAGS);
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    const loadSettings = async () => {
      try {
        const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/settings`, {
          headers: { Authorization: `Bearer ${getAdminToken()}` },
        });
        if (res.ok) {
          const data = await res.json();
          setGeneralSettings((current) => ({ ...current, ...data.settings }));
        }
      } catch (err) {
        console.error("Failed to load platform settings:", err);
      } finally {
        setSettingsLoaded(true);
      }
    };
    loadSettings();
  }, []);

  const handleSaveSettings = async () => {
    setSavingSettings(true);
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/settings`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${getAdminToken()}` },
        body: JSON.stringify(generalSettings),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setGeneralSettings((current) => ({ ...current, ...data.settings }));
        showToast("Settings saved");
      } else {
        showToast(data.error || "Failed to save settings");
      }
    } catch (err) {
      console.error("Failed to save settings:", err);
      showToast("Failed to save settings");
    } finally {
      setSavingSettings(false);
    }
  };

  useEffect(() => {
    if (!toastMessage) return undefined;
    const timer = window.setTimeout(() => setToastMessage(null), 3000);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const fetchPayments = useCallback(async (rangeLabel) => {
    try {
      const days = PAYMENTS_RANGE_DAYS[rangeLabel] || 30;
      const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/payments?range=${days}`, {
        headers: { Authorization: `Bearer ${getAdminToken()}` },
      });
      if (res.ok) {
        const data = await res.json();
        setLivePayments(data.transactions || []);
        if (data.stats) setPaymentStats(data.stats);
      }
    } catch (err) {
      console.error("Failed to fetch payments:", err);
    }
  }, []);

  useEffect(() => {
    fetchPayments(paymentsRange);
  }, [paymentsRange, fetchPayments]);

  const handleReleaseFunds = async (transaction) => {
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/payments/${transaction.bookingId}/release`, {
        method: "POST",
        headers: { Authorization: `Bearer ${getAdminToken()}` },
      });
      const data = await res.json();
      if (res.ok) {
        showToast("Funds released to host");
        fetchPayments(paymentsRange);
      } else {
        showToast(data.error || "Couldn't release funds");
      }
    } catch (err) {
      console.error("Release funds error:", err);
      showToast("Couldn't release funds");
    }
  };

  // The Users tabs and search are applied on the server, across every user
  // -- they used to count and filter only the 20 users on the current page.
  const fetchUsers = useCallback(async (page, { tab, query, showTest }) => {
    setUsersLoading(true);
    try {
      const authToken = getAdminToken();
      const headers = { Authorization: `Bearer ${authToken}` };
      const API = import.meta.env.VITE_API_URL;
      const params = new URLSearchParams({ page, limit: 20, tab });
      if (query) params.set("q", query);
      if (roleFilter !== "All Roles") params.set("role", roleFilter.toLowerCase());
      if (statusFilter !== "All Status") params.set("status", statusFilter.toLowerCase());
      if (!showTest) params.set("excludeTest", "true");
      const [res, countsRes] = await Promise.all([
        fetch(`${API}/admin/users?${params}`, { headers }),
        fetch(`${API}/admin/users/counts`, { headers }),
      ]);
      if (res.ok) {
        const data = await res.json();
        setUsers(data.users || []);
        setUsersTotalPages(data.pages || 1);
        setUsersTotal(data.total || 0);
      }
      if (countsRes.ok) {
        const counts = await countsRes.json();
        setUserCounts(counts);
        // Without test accounts -- the same numbers GET /admin/stats uses,
        // so Overview and Users always agree.
        setStats((prev) => ({
          ...prev,
          totalUsers: counts.excludingTest.all,
          totalHosts: counts.excludingTest.hosts,
          totalCustomers: counts.excludingTest.customers,
        }));
      }
    } catch (err) {
      console.error("Failed to fetch users:", err);
    } finally {
      setUsersLoading(false);
    }
  }, [roleFilter, statusFilter]);

  // The admin listings filter as /admin/properties query params (shared by
  // the table and the CSV export).
  const listingParams = useCallback((page, limit, { status = "all", showTest = false } = {}) => {
    const params = new URLSearchParams({ page, limit });
    if (!["all", "draft"].includes(status)) params.set("status", status);
    if (debouncedListingQuery) params.set("q", debouncedListingQuery);
    if (locationFilter) params.set("city", locationFilter);
    if (typeFilter) params.set("type", typeFilter);
    if (noPhotosOnly) params.set("noPhotos", "true");
    if (vatNotSetOnly) params.set("vatNotSet", "true");
    if (categoryFilter) params.set("category", categoryFilter);
    if (!showTest) params.set("excludeTest", "true");
    return params;
  }, [debouncedListingQuery, locationFilter, typeFilter, noPhotosOnly, vatNotSetOnly, categoryFilter]);

  // Every page of the current filter, then a CSV of it.
  const exportListingsCsv = useCallback(async (filter) => {
    const headers = { Authorization: `Bearer ${getAdminToken()}` };
    const all = [];
    for (let page = 1, pages = 1; page <= pages; page += 1) {
      const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/properties?${listingParams(page, 200, filter)}`, { headers });
      if (!res.ok) throw new Error("Export failed");
      const data = await res.json();
      all.push(...(data.properties || []));
      pages = data.pages || 1;
    }
    const rows = all.filter((listing) => inListingCategory(listing, categoryFilter)).map(listingCsvRow);
    downloadCsv(`vencome-listings-${new Date().toISOString().slice(0, 10)}.csv`, [LISTING_CSV_HEADER, ...rows]);
  }, [listingParams, categoryFilter]);

  const fetchListings = useCallback(async (page, { status = "all", showTest = false } = {}) => {
    const request = ++listingsRequest.current;
    setListingsLoading(true);
    try {
      const authToken = getAdminToken();
      const headers = { Authorization: `Bearer ${authToken}` };
      const API = import.meta.env.VITE_API_URL;
      const params = listingParams(page, 50, { status, showTest });
      const [res, realCountsRes, tabCountsRes] = await Promise.all([
        fetch(`${API}/admin/properties?${params}`, { headers }),
        // The Overview always counts real accounts only (same as GET /stats).
        fetch(`${API}/admin/properties/counts?excludeTest=true`, { headers }),
        showTest ? fetch(`${API}/admin/properties/counts`, { headers }) : null,
      ]);
      if (request !== listingsRequest.current) return;
      // "All listings" also shows saved drafts, unless a filter narrows the table
      // (drafts can't be matched by city, category, type or photo checks).
      const narrowed = typeFilter || locationFilter || noPhotosOnly || vatNotSetOnly || categoryFilter;
      if (status === "all" && page === 1 && !narrowed) {
        const draftsRes = await fetch(`${API}/admin/drafts?page=1&limit=50${showTest ? "" : "&excludeTest=true"}${debouncedListingQuery ? `&q=${encodeURIComponent(debouncedListingQuery)}` : ""}`, { headers });
        if (request !== listingsRequest.current) return;
        const draftData = draftsRes.ok ? await draftsRes.json() : { drafts: [] };
        setDraftRows(
          (draftData.drafts || [])
            .map((d) => ({ _id: `draft-${d._id}`, draftId: d._id, isDraft: true, title: d.title, coverImage: d.coverImage, host: d.host, createdBy: d.createdBy, createdAt: d.createdAt, location: {} }))
        );
      } else {
        setDraftRows([]);
      }
      if (res.ok) {
        const data = await res.json();
        setListings(data.properties || []);
        setLocationOptions(data.locations || []);
        setListingsTotalPages(data.pages || 1);
      }
      const realCounts = realCountsRes.ok ? await realCountsRes.json() : null;
      const tabCounts = tabCountsRes ? (tabCountsRes.ok ? await tabCountsRes.json() : null) : realCounts;
      if (tabCounts) setListingCounts(tabCounts);
      if (realCounts) {
        // Overview: live listings only, with drafts and inactive underneath
        // (drafts and inactive used to be counted in the total).
        setStats((prev) => ({
          ...prev,
          totalListings: realCounts.active,
          draftListings: realCounts.draft,
          inactiveListings: realCounts.inactive,
          // Rooms sit inside their building and are not counted in the total above.
          buildingCount: realCounts.buildings || 0,
          roomCount: realCounts.rooms || 0,
        }));
      }
    } catch (err) {
      console.error("Failed to fetch listings:", err);
    } finally {
      if (request === listingsRequest.current) setListingsLoading(false);
    }
  }, [listingParams, typeFilter, locationFilter, noPhotosOnly, vatNotSetOnly, categoryFilter, debouncedListingQuery]);

  // Deliberately independent of fetchListings/listingsPage -- the queue
  // needs to see every pending_review listing platform-wide, not just
  // whichever page of "all listings" happens to be loaded, and needs to
  // reflect the real moderationStatus rather than inferring "pending" from
  // isActive (which is also false for auto-deactivated/rejected listings).
  const fetchModerationQueue = useCallback(async () => {
    try {
      const authToken = getAdminToken();
      const res = await fetch(
        `${import.meta.env.VITE_API_URL}/admin/properties?moderationStatus=pending_review&limit=50`,
        { headers: { Authorization: `Bearer ${authToken}` } }
      );
      if (res.ok) {
        const data = await res.json();
        setModerationQueue(
          (data.properties || []).map((listing) => ({
            id: listing._id,
            title: listing.title,
            host: getListingHostName(listing),
            category: listing.category?.name || "",
            location: listing.location?.city || "",
            price:
              listing.pricing?.hourly ||
              listing.pricing?.daily ||
              listing.pricing?.weekly ||
              listing.pricing?.monthly ||
              listing.pricing?.annual ||
              0,
            priceUnit: listing.pricing?.hourly
              ? "hour"
              : listing.pricing?.daily
              ? "day"
              : listing.pricing?.weekly
              ? "week"
              : listing.pricing?.monthly
              ? "month"
              : "year",
            submittedAt: formatDate(listing.createdAt),
            status: "pending_review",
            image: listing.coverImage,
            flags: [],
          }))
        );
      }
    } catch (err) {
      console.error("Failed to fetch moderation queue:", err);
    }
  }, []);

  const fetchBlogs = useCallback(async () => {
    try {
      const token = getAdminToken();
      const res = await fetch(`${import.meta.env.VITE_API_URL}/blog/admin/all`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setBlogs(data.blogs || []);
      }
    } catch (err) {
      console.error("Failed to fetch blogs:", err);
    }
  }, []);

  useEffect(() => {
    const fetchAdminData = async () => {
      try {
        const headers = { Authorization: `Bearer ${getAdminToken()}` };

        const [bookingsRes, analyticsRes, reportsRes, statsRes] = await Promise.all([
          fetch(`${import.meta.env.VITE_API_URL}/admin/bookings?limit=50&excludeTest=true`, { headers }),
          fetch(`${import.meta.env.VITE_API_URL}/admin/overview-analytics`, { headers }),
          fetch(`${import.meta.env.VITE_API_URL}/admin/reports?status=all&limit=100`, { headers }),
          fetch(`${import.meta.env.VITE_API_URL}/admin/stats`, { headers }),
        ]);

        if (statsRes.ok) {
          const statsData = await statsRes.json();
          // Platform-wide counts -- not the page-scoped ones fetchUsers/
          // fetchListings used to compute from whatever single page of
          // results they'd fetched.
          setStats((prev) => ({
            ...prev,
            activeUsers: statsData.activeUsers ?? prev.activeUsers,
            pendingListings: statsData.pendingListings ?? prev.pendingListings,
          }));
        }

        if (bookingsRes.ok) {
          const bookingsData = await bookingsRes.json();
          const allBookings = bookingsData.bookings || [];
          setBookings(allBookings);
          setStats((prev) => ({
            ...prev,
            totalBookings: bookingsData.total || allBookings.length,
            totalRevenue: allBookings
              .filter((b) => b.status === "confirmed" || b.status === "completed")
              .reduce((sum, b) => sum + (b.totalPrice || 0), 0),
          }));
        }

        if (analyticsRes.ok) {
          const analyticsData = await analyticsRes.json();
          if (analyticsData.chartData?.length) setChartData(analyticsData.chartData);
          if (analyticsData.categoryData?.length) {
            setCategoryData(
              analyticsData.categoryData.map((c, i) => ({
                category: c.name,
                count: c.count,
                percent: 0,
              }))
            );
          }
        }

        if (reportsRes.ok) {
          const reportsData = await reportsRes.json();
          const allReports = reportsData.reports || [];
          setDisputes(allReports);
          setLiveDisputes(allReports.filter((report) => report.status === "open"));
        }
      } catch (err) {
        console.error("Admin dashboard fetch error:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchAdminData();
  }, []);

  // Search waits for a pause in typing before asking the server.
  const [debouncedUserQuery, setDebouncedUserQuery] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedUserQuery(userQuery.trim()), 300);
    return () => clearTimeout(timer);
  }, [userQuery]);

  // A new filter starts again from page 1. Reset during render, not in an
  // effect, so the fetch below runs once, for page 1 -- an effect let it
  // also ask for the old page, and that answer could land last.
  const userFilterKey = [activeUserTab, debouncedUserQuery, showTestAccounts, roleFilter, statusFilter].join("|");
  const [prevUserFilterKey, setPrevUserFilterKey] = useState(userFilterKey);
  if (userFilterKey !== prevUserFilterKey) {
    setPrevUserFilterKey(userFilterKey);
    setUsersPage(1);
  }

  useEffect(() => {
    fetchUsers(usersPage, { tab: activeUserTab, query: debouncedUserQuery, showTest: showTestAccounts });
  }, [usersPage, activeUserTab, debouncedUserQuery, showTestAccounts, fetchUsers]);

  const listingFilterKey = [debouncedListingQuery, locationFilter, typeFilter, noPhotosOnly, vatNotSetOnly, categoryFilter].join("|");
  const [prevListingFilterKey, setPrevListingFilterKey] = useState(listingFilterKey);
  if (listingFilterKey !== prevListingFilterKey) {
    setPrevListingFilterKey(listingFilterKey);
    setListingsPage(1);
  }

  useEffect(() => {
    fetchListings(listingsPage, { status: listingStatus, showTest: showTestListings });
  }, [listingsPage, listingStatus, showTestListings, fetchListings]);

  useEffect(() => {
    fetchModerationQueue();
  }, [fetchModerationQueue]);

  const showToast = (message) => {
    setToastMessage(message);
  };

  let sectionContent = null;

  if (activeSection === "overview") {
    sectionContent = (
      <OverviewSection
        onSectionChange={navigateToSection}
        moderationQueue={moderationQueue}
        setReviewOpenId={setReviewOpenId}
        stats={stats}
        loading={loading}
        chartData={chartData}
        categoryData={categoryData}
        liveDisputes={liveDisputes}
      />
    );
  } else if (activeSection === "users") {
    sectionContent = (
      <>
      <UsersSection
        users={users}
        userCounts={userCounts}
        usersTotal={usersTotal}
        showTestAccounts={showTestAccounts}
        setShowTestAccounts={setShowTestAccounts}
        loading={usersLoading}
        userQuery={userQuery}
        setUserQuery={setUserQuery}
        roleFilter={roleFilter}
        setRoleFilter={setRoleFilter}
        statusFilter={statusFilter}
        setStatusFilter={setStatusFilter}
        activeUserTab={activeUserTab}
        setActiveUserTab={setActiveUserTab}
        openUserMenuId={openUserMenuId}
        setOpenUserMenuId={setOpenUserMenuId}
        onVerifyUser={handleVerifyUser}
        onSuspendUser={handleSuspendUser}
        onResetPasswordUser={handleResetPasswordUser}
        onDeleteUser={handleDeleteUser}
        onImpersonateUser={handleImpersonateUser}
        onRequestAccessUser={handleRequestAccess}
        onOpenCreateHost={() => setShowCreateHostModal(true)}
        onEditUser={setEditingUser}
        onViewUserDetail={setViewingUserDetail}
        onFlagUser={handleFlagUser}
        usersPage={usersPage}
        usersTotalPages={usersTotalPages}
        onUsersPageChange={setUsersPage}
      />

      <CreateHostModal
        isOpen={showCreateHostModal}
        onClose={() => setShowCreateHostModal(false)}
        onSubmit={handleCreateHost}
      />

      <EditUserModal
        isOpen={!!editingUser}
        user={editingUser}
        onClose={() => setEditingUser(null)}
        onSubmit={handleSubmitEditUser}
      />

      {viewingUserDetail ? (
        <UserDetailPanel
          user={viewingUserDetail}
          onClose={() => setViewingUserDetail(null)}
        />
      ) : null}

      <Modal isOpen={!!createdHostCreds} onClose={() => setCreatedHostCreds(null)}>
        <h3 style={{ fontSize: 18, fontWeight: 700, color: "#0A1628", marginBottom: 16 }}>Host Account Created</h3>
        <p style={{ fontSize: 13, color: "#6B7280", marginBottom: 16 }}>
          This password is shown once. Log in with these credentials to set up the listing yourself,
          or pass them on to the host.
        </p>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ border: "1px solid #E5E7EB", borderRadius: 10, padding: "10px 12px" }}>
            <div style={{ fontSize: 11, color: "#6B7280", marginBottom: 2 }}>Email</div>
            <div style={{ fontSize: 14, fontWeight: 600, color: "#0A1628" }}>{createdHostCreds?.email}</div>
          </div>
          <div style={{ border: "1px solid #E5E7EB", borderRadius: 10, padding: "10px 12px" }}>
            <div style={{ fontSize: 11, color: "#6B7280", marginBottom: 2 }}>Temporary Password</div>
            <div style={{ fontSize: 14, fontWeight: 600, color: "#0A1628", fontFamily: "monospace" }}>
              {createdHostCreds?.tempPassword}
            </div>
          </div>
        </div>
        <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 20 }}>
          <button
            type="button"
            onClick={() => setCreatedHostCreds(null)}
            style={{ border: "none", color: "white", background: "#0A1628", borderRadius: 10, padding: "10px 18px", fontSize: 14, fontWeight: 600, cursor: "pointer" }}
          >
            Done
          </button>
        </div>
      </Modal>
      </>
    );
  } else if (activeSection === "listings") {
    sectionContent = (
      <ListingsSection
        listings={listings}
        locationOptions={locationOptions}
        locationFilter={locationFilter}
        setLocationFilter={setLocationFilter}
        typeFilter={typeFilter}
        setTypeFilter={setTypeFilter}
        draftRows={draftRows}
        noPhotosOnly={noPhotosOnly}
        setNoPhotosOnly={setNoPhotosOnly}
        vatNotSetOnly={vatNotSetOnly}
        setVatNotSetOnly={setVatNotSetOnly}
        categoryFilter={categoryFilter}
        setCategoryFilter={setCategoryFilter}
        onExportCsv={() => exportListingsCsv({ status: listingStatus, showTest: showTestListings })}
        loading={listingsLoading}
        moderationQueue={moderationQueue}
        setModerationQueue={setModerationQueue}
        listingQueueFilter={listingQueueFilter}
        setListingQueueFilter={setListingQueueFilter}
        reviewOpenId={reviewOpenId}
        setReviewOpenId={setReviewOpenId}
        rejectionState={rejectionState}
        setRejectionState={setRejectionState}
        onToast={showToast}
        listingsPage={listingsPage}
        listingsTotalPages={listingsTotalPages}
        onListingsPageChange={setListingsPage}
        onShowHost={(email) => {
          setListingStatus("all");
          setListingsPage(1);
          setSearchQuery(email);
        }}
        onRefresh={() => fetchListings(listingsPage, { status: listingStatus, showTest: showTestListings })}
        highlightListingId={highlightListingId}
        listingStatus={listingStatus}
        onListingStatusChange={(status) => {
          setListingStatus(status);
          setListingsPage(1);
        }}
        listingCounts={listingCounts}
        showTestListings={showTestListings}
        setShowTestListings={(value) => {
          setShowTestListings(value);
          setListingsPage(1);
        }}
      />
    );
  } else if (activeSection === "bookings") {
    sectionContent = <BookingsSection bookings={bookings} loading={loading} onToast={showToast} />;
  } else if (activeSection === "markets") {
    sectionContent = (
      <MarketsSection bookings={bookings} onToast={showToast} />
    );
  } else if (activeSection === "categories") {
    sectionContent = <CategoriesSection onToast={showToast} />;
  } else if (activeSection === "seo-pages") {
    sectionContent = <SeoPagesSection onToast={showToast} />;
  } else if (activeSection === "site-content") {
    sectionContent = <SiteContentSection onToast={showToast} />;
  } else if (activeSection === "documents") {
    sectionContent = <DocumentsSection onToast={showToast} />;
  } else if (activeSection === "data-backups") {
    sectionContent = <DataBackupsSection onToast={showToast} />;
  } else if (activeSection === "broadcast") {
    sectionContent = (
      <BroadcastSection users={users} stats={stats} />
    );
  } else if (activeSection === "analytics") {
    sectionContent = (
      <AnalyticsSection
        chartData={chartData}
        categoryData={categoryData}
        stats={stats}
        bookings={bookings}
        livePayments={livePayments}
        paymentStats={paymentStats}
        loading={loading}
      />
    );
  } else if (activeSection === "content") {
    sectionContent = (
      <ContentSection
        blogs={blogs}
        fetchBlogs={fetchBlogs}
        blogForm={blogForm}
        setBlogForm={setBlogForm}
        editingBlog={editingBlog}
        setEditingBlog={setEditingBlog}
        blogError={blogError}
        setBlogError={setBlogError}
        blogSuccess={blogSuccess}
        setBlogSuccess={setBlogSuccess}
        blogLoading={blogLoading}
        setBlogLoading={setBlogLoading}
      />
    );
  } else if (activeSection === "payments") {
    sectionContent = (
      <PaymentsSection
        paymentsFilter={paymentsFilter}
        setPaymentsFilter={setPaymentsFilter}
        paymentsRange={paymentsRange}
        setPaymentsRange={setPaymentsRange}
        onToast={showToast}
        livePayments={livePayments}
        paymentStats={paymentStats}
        onReleaseFunds={handleReleaseFunds}
      />
    );
  } else if (activeSection === "disputes") {
    sectionContent = (
      <DisputesSection
        disputes={disputes}
        setDisputes={setDisputes}
        disputesFilter={disputesFilter}
        setDisputesFilter={setDisputesFilter}
        onToast={showToast}
      />
    );
  } else if (activeSection === "support") {
    sectionContent = <SupportTicketsSection onToast={showToast} myAdmin={myAdmin} />;
  } else if (activeSection === "messages") {
    sectionContent = <MessagesSection />;
  } else if (activeSection === "claims") {
    sectionContent = <ClaimsSection onToast={showToast} />;
  } else if (activeSection === "leases") {
    sectionContent = <LeasesSection onToast={showToast} />;
  } else if (activeSection === "memberships") {
    sectionContent = <MembershipsSection onToast={showToast} />;
  } else if (activeSection === "communications") {
    sectionContent = <CommunicationsSection />;
  } else if (activeSection === "invoices") {
    sectionContent = <InvoicesSection onToast={showToast} />;
  } else if (activeSection === "commission") {
    sectionContent = <CommissionSection onToast={showToast} />;
  } else if (activeSection === "team") {
    sectionContent = <TeamSection onToast={showToast} />;
  } else if (activeSection === "settings") {
    sectionContent = (
      <SettingsSection
        settingsTab={settingsTab}
        setSettingsTab={setSettingsTab}
        generalSettings={generalSettings}
        setGeneralSettings={setGeneralSettings}
        featureFlags={featureFlags}
        setFeatureFlags={setFeatureFlags}
        onSaveSettings={handleSaveSettings}
        savingSettings={savingSettings}
        settingsLoaded={settingsLoaded}
      />
    );
  } else {
    sectionContent = <PlaceholderSection title={SECTION_TITLES[activeSection]} />;
  }

  // Nothing of the panel (name, role, numbers) shows until the server has
  // confirmed this account is an admin.
  if (!myAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8F6F0] px-6">
        <div className="max-w-sm rounded-2xl border border-[#E5E7EB] bg-white p-8 text-center shadow-sm">
          {accessProblem ? (
            <>
              <p role="alert" className="text-[14px] font-semibold text-[#DC2626]">{accessProblem}</p>
              <button type="button" onClick={() => window.location.reload()} className="mt-4 rounded-lg bg-[#0A1628] px-4 py-2 text-[13px] font-semibold text-white">
                Try again
              </button>
            </>
          ) : (
            <p className="text-[14px] font-medium text-[#0A1628]">Checking your admin access…</p>
          )}
        </div>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25, ease: "easeInOut" }}
    >
      <AdminLayout
        activeSection={activeSection}
        onSectionChange={(section) => {
          navigateToSection(section);
          setOpenUserMenuId(null);
        }}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        adminRole={myAdmin?.adminRole}
        adminName={myAdmin?.displayName || [myAdmin?.firstName, myAdmin?.lastName].filter(Boolean).join(" ") || myAdmin?.email}
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={activeSection}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            transition={{ duration: 0.2 }}
          >
            {sectionContent}
          </motion.div>
        </AnimatePresence>
      </AdminLayout>

      <Toast message={toastMessage} />
      {ConfirmDialog}
    </motion.div>
  );
}
