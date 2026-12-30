import { Plus, X } from "lucide-react";
import DayOfWeekPricing from "./DayOfWeekPricing";

// The optional prices under "Per Hour" in the listing forms: other prices on
// weekends or certain days, and prices per activity. `form` is the whole form
// state (hourlyDayPricingEnabled, hourlyDayPricing, activityRates).
const MAX_ACTIVITIES = 10;
const input = { padding: "8px 10px", borderRadius: 8, border: "1.5px solid #E5E7EB", fontSize: 14, outline: "none", background: "#fff", boxSizing: "border-box", width: "100%", minWidth: 0 };
const label = { fontSize: 12, fontWeight: 600, color: "#374151", flex: "1 1 110px", minWidth: 0 };

export default function HourlyRateFields({ form, onChange }) {
  const activities = form.activityRates || [];
  const update = (index, patch) => onChange({ activityRates: activities.map((a, i) => (i === index ? { ...a, ...patch } : a)) });

  return (
    <div style={{ flexBasis: "100%", width: "100%" }}>
      <DayOfWeekPricing
        unit="hour"
        enabled={!!form.hourlyDayPricingEnabled}
        customDayPricing={form.hourlyDayPricing || []}
        onChange={(patch) =>
          onChange({
            ...("customDayPricingEnabled" in patch && { hourlyDayPricingEnabled: patch.customDayPricingEnabled }),
            ...("customDayPricing" in patch && { hourlyDayPricing: patch.customDayPricing }),
          })
        }
      />

      <div style={{ marginTop: 12, border: "1.5px solid #E5E7EB", borderRadius: 12, padding: 20 }}>
        <p style={{ fontWeight: 700, color: "#0A1628", fontSize: 15, margin: 0 }}>Prices for different activities</p>
        <p style={{ color: "#6B7280", fontSize: 13, margin: "2px 0 0" }}>
          e.g. filming at one hourly price and rehearsals at another. Guests choose when they book; anything else pays your normal
          hourly price.
        </p>
        {activities.map((activity, index) => (
          <div key={index} style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", gap: 8, marginTop: 12 }}>
            <label style={{ ...label, flex: "2 1 150px" }}>
              Activity
              <input
                type="text"
                maxLength={40}
                placeholder="e.g. Filming"
                value={activity.name || ""}
                onChange={(e) => update(index, { name: e.target.value })}
                style={{ ...input, marginTop: 4 }}
              />
            </label>
            {[
              ["price", "£ per hour", "0"],
              ["weekendPrice", "£ at weekends", "Same"],
            ].map(([key, text, placeholder]) => (
              <label key={key} style={label}>
                {text}
                <input
                  type="number"
                  min="0"
                  placeholder={placeholder}
                  value={activity[key] || ""}
                  onChange={(e) => update(index, { [key]: e.target.value })}
                  onWheel={(e) => e.target.blur()}
                  style={{ ...input, marginTop: 4 }}
                />
              </label>
            ))}
            <button
              type="button"
              aria-label={`Remove ${activity.name || "activity"}`}
              onClick={() => onChange({ activityRates: activities.filter((_, i) => i !== index) })}
              style={{ background: "none", border: "none", color: "#DC2626", cursor: "pointer", padding: 10, display: "flex" }}
            >
              <X size={16} />
            </button>
          </div>
        ))}
        {activities.length < MAX_ACTIVITIES && (
          <button
            type="button"
            onClick={() => onChange({ activityRates: [...activities, { name: "", price: "", weekendPrice: "" }] })}
            style={{ marginTop: 12, display: "inline-flex", alignItems: "center", gap: 6, padding: "8px 14px", borderRadius: 8, border: "1.5px dashed #D1D5DB", background: "#F9FAFB", color: "#374151", fontSize: 13, fontWeight: 600, cursor: "pointer" }}
          >
            <Plus size={14} /> Add an activity price
          </button>
        )}
        <p style={{ margin: "10px 0 0", fontSize: 12, color: "#6B7280" }}>
          Weekend means Saturday and Sunday. VAT follows your Per Hour setting.
        </p>
      </div>
    </div>
  );
}
