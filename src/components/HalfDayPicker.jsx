import { useState } from "react";
import { openWeekdays } from "../utils/recurringDates";
import { ukISO } from "../utils/halfDay";

// Date plus Morning/Afternoon for a half-day booking. `taken` is the listing's
// booked and blocked ranges; the server re-checks everything.
export default function HalfDayPicker({ slots, taken, openDays, checkIn, onPick }) {
  const [date, setDate] = useState("");
  const today = new Date().toISOString().slice(0, 10);
  const closed = date && openDays?.length && !openWeekdays(openDays).includes(new Date(`${date}T12:00:00`).getDay());

  const range = (day, slot) => ({ start: ukISO(day, slot.start), end: ukISO(day, slot.end) });
  const unavailable = ({ start, end }) =>
    new Date(start) < new Date() || taken.some((t) => new Date(t.start) < new Date(end) && new Date(t.end) > new Date(start));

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
