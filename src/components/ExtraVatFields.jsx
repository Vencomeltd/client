// VAT for one add-on in the listing forms: how the price was typed and the
// rate. `extra` is { name, price, vatStatus, vatRatePct }.
const field = { padding: "10px 12px", borderRadius: 8, border: "1.5px solid #E5E7EB", fontSize: 14, background: "#fff" };

export default function ExtraVatFields({ extra, onChange }) {
  const status = extra.vatStatus || "none";
  return (
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
      <select aria-label="How this add-on is charged" value={extra.per || "booking"} onChange={(e) => onChange({ per: e.target.value })} style={field}>
        <option value="booking">One-off</option>
        <option value="hour">Per hour</option>
        <option value="day">Per day</option>
      </select>
      <select aria-label="VAT on this add-on" value={status} onChange={(e) => onChange({ vatStatus: e.target.value })} style={field}>
        <option value="none">No VAT</option>
        <option value="excludes">Plus VAT</option>
        <option value="includes">Includes VAT</option>
      </select>
      {status !== "none" && (
        <>
          <input
            type="number" min="0" max="100" aria-label="VAT rate" value={extra.vatRatePct ?? 20}
            onChange={(e) => onChange({ vatRatePct: e.target.value })}
            onWheel={(e) => e.target.blur()}
            style={{ ...field, width: 64 }}
          />
          <span style={{ fontSize: 14 }}>%</span>
        </>
      )}
    </div>
  );
}
