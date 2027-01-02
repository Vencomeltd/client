import { Plus, X } from "lucide-react";

// Further opening-hour blocks under a day's first start and end time.
const input = "w-full rounded-lg border-[1.5px] border-[#E5E7EB] bg-white px-3 py-2 text-sm";

export default function TimeBlocks({ blocks = [], onChange }) {
  const update = (index, patch) => onChange(blocks.map((b, i) => (i === index ? { ...b, ...patch } : b)));
  return (
    <div className="mt-3 space-y-2">
      {blocks.map((block, index) => (
        <div key={index} className="flex items-end gap-2">
          {[["openTime", "Then from"], ["closeTime", "To"]].map(([key, text]) => (
            <label key={key} className="min-w-0 flex-1 text-xs font-bold text-[#0A1628]">
              {text}
              <input type="time" className={`${input} mt-1 font-normal`} value={block[key]} onChange={(e) => update(index, { [key]: e.target.value })} />
            </label>
          ))}
          <button type="button" aria-label="Remove time block" onClick={() => onChange(blocks.filter((_, i) => i !== index))} className="p-2 text-red-600">
            <X size={16} />
          </button>
        </div>
      ))}
      {blocks.length < 5 && (
        <button type="button" onClick={() => onChange([...blocks, { openTime: "", closeTime: "" }])} className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#305CDE]">
          <Plus size={14} /> Add another time block
        </button>
      )}
    </div>
  );
}
