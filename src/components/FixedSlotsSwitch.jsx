// Whether hourly guests pick their own times or book one of the blocks.
export default function FixedSlotsSwitch({ checked, onChange }) {
  return (
    <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl border-[1.5px] border-[#E5E7EB] p-4">
      <input type="checkbox" role="switch" className="mt-1" checked={!!checked} onChange={(e) => onChange(e.target.checked)} />
      <span>
        <span className="block text-[14px] font-bold text-[#0A1628]">Fixed time slots</span>
        <span className="block text-[13px] text-[#6B7280]">
          On: hourly guests book one of your time blocks above as a whole slot. Off: they choose any start and end time inside them.
        </span>
      </span>
    </label>
  );
}
