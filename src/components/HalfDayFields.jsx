import { DEFAULT_LENGTH, SLOT_DEFAULTS } from "../utils/halfDay";

// The optional half-day price under "Per Day" in the listing forms.
// `value` is the daily option's halfDay state: { enabled, price, amStart, ... }.
const input = { padding: "8px 10px", borderRadius: 8, border: "1.5px solid #E5E7EB", fontSize: 14, outline: "none", background: "#fff" };

export default function HalfDayFields({ value, onChange }) {
  const half = { ...SLOT_DEFAULTS, ...value };
  const set = (patch) => onChange({ ...half, ...patch });
  const time = (key, label) => (
    <input type="time" aria-label={label} value={half[key]} onChange={(e) => set({ [key]: e.target.value })} style={input} />
  );

  return (
    <div style={{ flexBasis: "100%", fontSize: 14, color: "#374151" }}>
      <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer", fontWeight: 600 }}>
        <input type="checkbox" checked={!!half.enabled} onChange={(e) => set({ enabled: e.target.checked })} />
        Also offer a half day
      </label>
      {half.enabled && (
        <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 8 }}>
          <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
            Half-day price £
            <input type="number" min="0" value={half.price || ""} onChange={(e) => set({ price: e.target.value })} placeholder="0" style={{ ...input, width: 110 }} />
          </label>
          {[
            ["slots", "Set times: a morning or an afternoon"],
            ["flexible", "Any start time: the guest picks when it begins"],
          ].map(([mode, text]) => (
            <label key={mode} style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer" }}>
              <input type="radio" checked={(half.mode || "slots") === mode} onChange={() => set({ mode })} />
              {text}
            </label>
          ))}
          {half.mode === "flexible" ? (
            <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
              Length
              <input type="number" min="1" max="12" step="1" value={half.length ?? DEFAULT_LENGTH} onChange={(e) => set({ length: e.target.value })} onWheel={(e) => e.target.blur()} style={{ ...input, width: 70 }} />
              hours, within your opening hours
            </label>
          ) : (<>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
            <span style={{ width: 80 }}>Morning</span>
            {time("amStart", "Morning start")} to {time("amEnd", "Morning end")}
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
            <span style={{ width: 80 }}>Afternoon</span>
            {time("pmStart", "Afternoon start")} to {time("pmEnd", "Afternoon end")}
          </div>
          </>)}
          <p style={{ margin: 0, fontSize: 13, color: "#6B7280" }}>
            UK time. VAT follows your Per Day setting; include any utilities in the price.
          </p>
        </div>
      )}
    </div>
  );
}
