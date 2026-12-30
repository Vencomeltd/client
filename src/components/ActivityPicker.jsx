import { hourlyDayNotes } from "../utils/dayPricing";

// On an hourly booking: what the guest is booking for, when the host prices
// activities differently, and any days that cost more or less. `show` turns a
// core hourly rate into the price the guest sees (VAT included).
export default function ActivityPicker({ pricing, activity, onChange, show }) {
  const activities = pricing?.activityRates || [];
  const notes = hourlyDayNotes(pricing, activity);

  return (
    <>
      {notes.map(({ days, rate }) => (
        <p key={days} style={{ margin: "4px 0 0", fontSize: 13, fontWeight: 600, color: "#6B7280" }}>
          {days}: {show(rate)}/hr
        </p>
      ))}
      {activities.length > 0 && (
        <label style={{ display: "block", marginTop: 12, fontSize: 13, fontWeight: 600, color: "#374151" }}>
          What are you booking for?
          <select
            value={activity}
            onChange={(e) => onChange(e.target.value)}
            style={{ display: "block", width: "100%", boxSizing: "border-box", marginTop: 6, padding: "10px 12px", borderRadius: 8, border: "1.5px solid #E5E7EB", fontSize: 14, background: "#fff", outline: "none" }}
          >
            <option value="">General use</option>
            {activities.map((a) => (
              <option key={a.name} value={a.name}>
                {a.name}
              </option>
            ))}
          </select>
        </label>
      )}
    </>
  );
}
