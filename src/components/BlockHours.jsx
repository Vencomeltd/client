// Closing part of one day, e.g. 14:00 to 16:00 for maintenance. Times are UK.
import { useState } from "react";
import { X } from "lucide-react";
import { ukTime } from "../utils/recurringDates";

const DAY = 24 * 60 * 60 * 1000;
const input = "h-9 rounded-lg border-[1.5px] border-[#E5E7EB] bg-white px-2 text-[13px]";
const label = "flex flex-col gap-1 text-xs text-[#6B7280]";
const uk = (value, options) => new Date(value).toLocaleString("en-GB", { timeZone: "Europe/London", ...options });

export default function BlockHours({ blockedDates, onChange, unitIndex }) {
  const [date, setDate] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const all = blockedDates || [];
  const partial = all.filter(
    (b) => b.reason !== "booked" && !b.externalEventId && new Date(b.end) - new Date(b.start) < DAY - 60 * 60 * 1000 && new Date(b.end) > Date.now(),
  );

  const add = () => {
    if (!date || !from || !to || to <= from) return;
    onChange([...all, { start: ukTime(date, from).toISOString(), end: ukTime(date, to).toISOString(), reason: "personal", unitIndex }]);
    setFrom("");
    setTo("");
  };

  return (
    <div className="mb-5 rounded-xl bg-[#F8F6F0] px-5 py-4">
      <p className="mb-3 mt-0 text-[13px] font-bold text-[#0A1628]">Block some hours</p>
      <div className="flex flex-wrap items-end gap-2">
        <label className={label}>Date<input type="date" className={input} value={date} onChange={(e) => setDate(e.target.value)} /></label>
        <label className={label}>From<input type="time" className={input} value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label className={label}>To<input type="time" className={input} value={to} onChange={(e) => setTo(e.target.value)} /></label>
        <button type="button" onClick={add} className="h-9 rounded-lg bg-[#0A1628] px-4 text-[13px] font-semibold text-white">Block hours</button>
      </div>
      {partial.length > 0 && (
        <ul className="mb-0 mt-3 space-y-1 p-0">
          {partial.map((b) => (
            <li key={`${b.start}-${b.unitIndex}`} className="flex list-none items-center gap-2 text-[13px] text-[#0A1628]">
              {uk(b.start, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} to {uk(b.end, { hour: "2-digit", minute: "2-digit" })}
              {b.unitIndex != null && `, unit ${b.unitIndex}`}
              <button type="button" aria-label="Unblock these hours" onClick={() => onChange(all.filter((x) => x !== b))} className="text-red-600"><X size={14} /></button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
