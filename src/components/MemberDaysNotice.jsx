import { AlertTriangle } from "lucide-react";

const label = (key) =>
  new Date(`${key}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

// Shown to a host after they block dates that a member has already picked.
export default function MemberDaysNotice({ days, onDismiss }) {
  if (!days?.length) return null;
  return (
    <div role="alert" className="mb-4 flex gap-3 rounded-xl border border-[#FCD34D] bg-[#FFFBEB] p-4 text-left text-[13px] text-[#92400E]">
      <AlertTriangle size={18} className="mt-0.5 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">
          {days.length === 1 ? "A member has picked a day in this block" : `Members have picked ${days.length} days in this block`}
        </p>
        <p className="mt-1 break-words">{days.map(label).join(", ")}</p>
        <p className="mt-1">
          The dates are blocked, but members keep the days they picked. If you will be closed, please tell them.
        </p>
      </div>
      {onDismiss && (
        <button type="button" onClick={onDismiss} className="h-8 shrink-0 self-start rounded-lg px-2 text-[12px] font-semibold underline">
          Dismiss
        </button>
      )}
    </div>
  );
}
