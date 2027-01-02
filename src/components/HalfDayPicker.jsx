import { useState } from "react";
import { openWeekdays, ukTime } from "../utils/recurringDates";
import { dayBlocks, joinBlocks } from "../utils/openingHours";
import { ukISO } from "../utils/halfDay";

const HALF_HOUR = 30 * 60 * 1000;

// Date plus Morning/Afternoon for a half-day booking, or a start time when the
// host lets guests choose (`flexHours` long, inside the opening hours). `taken` is the listing's
// booked and blocked ranges; the server re-checks everything.
export default function HalfDayPicker({ slots, flexHours = 0, availability, taken, openDays, checkIn, onPick }) {
  const [date, setDate] = useState("");
  const today = new Date().toISOString().slice(0, 10);
  const closed = date && openDays?.length && !openWeekdays(openDays).includes(new Date(`${date}T12:00:00`).getDay());

  const range = (day, slot) => ({ start: ukISO(day, slot.start), end: ukISO(day, slot.end) });
  const unavailable = ({ start, end }) =>
    new Date(start) < new Date() || taken.some((t) => new Date(t.start) < new Date(end) && new Date(t.end) > new Date(start));

  const startTimes = () => {
    const blocks = joinBlocks(dayBlocks(new Date(`${date}T12:00:00Z`).getUTCDay(), availability));
    const times = [];
    for (const hours of blocks.length ? blocks : [{ open: "00:00", close: "24:00" }]) {
      const close = ukTime(date, hours.close).getTime();
      for (let at = ukTime(date, hours.open).getTime(); at + flexHours * 2 * HALF_HOUR <= close; at += HALF_HOUR) {
        const r = { start: new Date(at).toISOString(), end: new Date(at + flexHours * 2 * HALF_HOUR).toISOString() };
        if (!unavailable(r)) times.push(r);
      }
    }
    return times;
  };
  const ukClock = (iso) => new Date(iso).toLocaleTimeString("en-GB", { timeZone: "Europe/London", hour: "2-digit", minute: "2-digit" });
  const flexTimes = flexHours && date && !closed ? startTimes() : [];

  return (
    <div style={{ marginBottom: 16 }}>
      <label style={{ fontSize: 13, fontWeight: 600, color: "#374151", display: "block", marginBottom: 6 }}>
        Date
        <input
          type="date"
          min={today}
          value={date}
          onChange={(e) => { setDate(e.target.value); onPick("", ""); }}
          style={{ display: "block", width: "100%", boxSizing: "border-box", marginTop: 6, padding: "10px 12px", borderRadius: 8, border: "1.5px solid #E5E7EB", fontSize: 14 }}
        />
      </label>
      {closed ? (
        <p style={{ fontSize: 13, color: "#B91C1C", margin: "8px 0 0" }}>The space is closed that day.</p>
      ) : flexHours ? (
        date && !flexTimes.length ? (
          <p style={{ fontSize: 13, color: "#B91C1C", margin: "8px 0 0" }}>No {flexHours}-hour slots are free that day.</p>
        ) : (
          <label style={{ fontSize: 13, fontWeight: 600, color: "#374151", display: "block", marginTop: 12 }}>
            Start time
            <select
              value={checkIn}
              disabled={!date}
              onChange={(e) => {
                const picked = flexTimes.find((t) => t.start === e.target.value);
                onPick(picked?.start || "", picked?.end || "");
              }}
              style={{ display: "block", width: "100%", boxSizing: "border-box", marginTop: 6, padding: "10px 12px", borderRadius: 8, border: "1.5px solid #E5E7EB", fontSize: 14, background: "#fff" }}
            >
              <option value="">{date ? `Choose when your ${flexHours} hours start` : "Choose a date first"}</option>
              {flexTimes.map((t) => (
                <option key={t.start} value={t.start}>
                  {ukClock(t.start)}–{ukClock(t.end)}
                </option>
              ))}
            </select>
          </label>
        )
      ) : (
        <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
          {slots.map((slot) => {
            const picked = date && checkIn === ukISO(date, slot.start);
            const off = !date || unavailable(range(date, slot));
            return (
              <button
                key={slot.key}
                type="button"
                disabled={off}
                aria-pressed={!!picked}
                onClick={() => { const r = range(date, slot); onPick(r.start, r.end); }}
                style={{
                  flex: 1, padding: "10px 6px", borderRadius: 8, fontSize: 13, fontWeight: 600,
                  border: `2px solid ${picked ? "#0A1628" : "#E5E7EB"}`,
                  background: picked ? "#0A1628" : "#fff",
                  color: picked ? "#fff" : "#0A1628",
                  opacity: off ? 0.45 : 1,
                  cursor: off ? "default" : "pointer",
                }}
              >
                {slot.label}
                <span style={{ display: "block", fontWeight: 400 }}>{slot.start}–{slot.end}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
