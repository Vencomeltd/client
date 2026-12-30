import { Plus, X } from "lucide-react";
import { DAY_NAMES, WEEK_DAYS, newSlot } from "../utils/weeklySlots";

// Weekly performance slots in the listing forms: the days a run covers, then
// each slot's name, time (or two, for a double slot) and price per week.
const MAX_SLOTS = 8;
const input = { padding: "8px 10px", borderRadius: 8, border: "1.5px solid #E5E7EB", fontSize: 14, outline: "none", background: "#fff", boxSizing: "border-box", width: "100%", minWidth: 0 };
const label = { fontSize: 12, fontWeight: 600, color: "#374151", flex: "1 1 100px", minWidth: 0 };
const linkButton = { display: "inline-flex", alignItems: "center", gap: 6, background: "none", border: "none", color: "#305CDE", fontSize: 13, fontWeight: 600, cursor: "pointer", padding: "6px 0" };

export default function WeeklySlotsFields({ value, onChange }) {
  const { days = [], slots = [], vatStatus = "none", vatRatePct = 20 } = value || {};
  const set = (patch) => onChange({ ...value, ...patch });
  const update = (index, patch) => set({ slots: slots.map((s, i) => (i === index ? { ...s, ...patch } : s)) });

  return (
    <div style={{ marginTop: 24, border: "1.5px solid #E5E7EB", borderRadius: 12, padding: 20 }}>
      <p style={{ fontWeight: 700, color: "#0A1628", fontSize: 15, margin: 0 }}>Weekly performance slots</p>
      <p style={{ color: "#6B7280", fontSize: 13, margin: "2px 0 0" }}>
        For shows that run all week, e.g. an early slot at 19:00 for £1,050 a week. Guests book whole weeks and pay for them
        upfront. Optional.
      </p>

      {slots.length > 0 && (
        <fieldset style={{ border: "none", padding: 0, margin: "14px 0 0" }}>
          <legend style={{ ...label, padding: 0, marginBottom: 6 }}>Days each week runs</legend>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {WEEK_DAYS.map((day) => (
              <label key={day} style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 13, color: "#374151", cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={days.includes(day)}
                  onChange={(e) => set({ days: e.target.checked ? [...days, day] : days.filter((d) => d !== day) })}
                />
                {DAY_NAMES[day].slice(0, 3)}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      {slots.map((slot, index) => (
        <div key={index} style={{ marginTop: 14, paddingTop: 14, borderTop: "1px solid #F3F4F6" }}>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", gap: 8 }}>
            <label style={{ ...label, flex: "2 1 150px" }}>
              Slot name
              <input type="text" maxLength={40} placeholder="e.g. Early slot" value={slot.name} onChange={(e) => update(index, { name: e.target.value })} style={{ ...input, marginTop: 4 }} />
            </label>
            <label style={label}>
              £ per week
              <input type="number" min="0" placeholder="0" value={slot.price} onChange={(e) => update(index, { price: e.target.value })} onWheel={(e) => e.target.blur()} style={{ ...input, marginTop: 4 }} />
            </label>
            <button type="button" aria-label={`Remove ${slot.name || "slot"}`} onClick={() => set({ slots: slots.filter((_, i) => i !== index) })} style={{ ...linkButton, color: "#DC2626", padding: 10 }}>
              <X size={16} />
            </button>
          </div>
          {slot.times.map((time, t) => (
            <div key={t} style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", gap: 8, marginTop: 8 }}>
              {[["start", t ? "Second show starts" : "Starts"], ["end", "Ends"]].map(([key, text]) => (
                <label key={key} style={label}>
                  {text}
                  <input type="time" value={time[key]} onChange={(e) => update(index, { times: slot.times.map((x, i) => (i === t ? { ...x, [key]: e.target.value } : x)) })} style={{ ...input, marginTop: 4 }} />
                </label>
              ))}
              {t > 0 && (
                <button type="button" aria-label="Remove second show" onClick={() => update(index, { times: slot.times.filter((_, i) => i !== t) })} style={{ ...linkButton, color: "#DC2626", padding: 10 }}>
                  <X size={16} />
                </button>
              )}
            </div>
          ))}
          {slot.times.length < 2 && (
            <button type="button" onClick={() => update(index, { times: [...slot.times, { start: "", end: "" }] })} style={linkButton}>
              <Plus size={14} /> Add a second show (double slot)
            </button>
          )}
        </div>
      ))}

      {slots.length < MAX_SLOTS && (
        <button type="button" onClick={() => set({ slots: [...slots, newSlot()] })} style={{ marginTop: 12, display: "inline-flex", alignItems: "center", gap: 6, padding: "8px 14px", borderRadius: 8, border: "1.5px dashed #D1D5DB", background: "#F9FAFB", color: "#374151", fontSize: 13, fontWeight: 600, cursor: "pointer" }}>
          <Plus size={14} /> Add a weekly slot
        </button>
      )}

      {slots.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, marginTop: 14 }}>
          <label style={{ fontSize: 13, color: "#374151", display: "flex", alignItems: "center", gap: 6 }}>
            VAT on slot prices
            <select value={vatStatus} onChange={(e) => set({ vatStatus: e.target.value })} style={{ ...input, width: "auto" }}>
              <option value="none">No VAT</option>
              <option value="excludes">Plus VAT</option>
              <option value="includes">Includes VAT</option>
            </select>
          </label>
          {vatStatus !== "none" && (
            <label style={{ fontSize: 13, color: "#374151", display: "flex", alignItems: "center", gap: 4 }}>
              <input type="number" min="0" max="100" aria-label="VAT rate" value={vatRatePct} onChange={(e) => set({ vatRatePct: e.target.value })} onWheel={(e) => e.target.blur()} style={{ ...input, width: 70 }} />
              %
            </label>
          )}
        </div>
      )}
    </div>
  );
}
