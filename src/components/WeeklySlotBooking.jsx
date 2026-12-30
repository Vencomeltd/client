// Booking whole weeks of a weekly performance slot, under the normal booking
// box. The server works out the dates and prices from the listing.
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import apiFetch from "../utils/apiClient";
import { amountText } from "../utils/money";
import { MAX_WEEKS, daysText, slotWeekPrice, startDates, timesText } from "../utils/weeklySlots";

const money = (value) => `£${amountText(value)}`;
const dateText = (ymd) =>
  new Date(`${ymd}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const field = "mt-1 w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-normal text-gray-900";
const label = "block text-xs font-semibold text-gray-700";

export default function WeeklySlotBooking({ property }) {
  const navigate = useNavigate();
  const config = property?.pricing?.weeklySlots;
  const [chosen, setChosen] = useState(0);
  const [startDate, setStartDate] = useState("");
  const [weeks, setWeeks] = useState(1);
  const [guests, setGuests] = useState(1);
  const [reason, setReason] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!config?.slots?.length) return null;

  const slot = config.slots[chosen] || config.slots[0];
  const dates = startDates(config.days);
  const start = dates.includes(startDate) ? startDate : dates[0];
  const price = slotWeekPrice(config, slot);
  const terms = property.listingTerms?.trim();

  const book = async (event) => {
    event.preventDefault();
    if (!localStorage.getItem("vencome_token")) return navigate("/login");
    if (!reason.trim()) return setError("Please tell the host what you're booking the space for.");
    if (terms && !agreed) return setError("Please accept the host's terms.");
    setBusy(true);
    setError("");
    try {
      const res = await apiFetch("/bookings/weekly-slot", {
        method: "POST",
        body: JSON.stringify({ propertyId: property._id, slot: slot.name, startDate: start, weeks, guests, reason: reason.trim(), agreedToTerms: Boolean(terms) }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "These weeks couldn't be booked.");
      navigate(`/checkout/series/${data.groupId}`);
    } catch (err) {
      setError(err.message || "These weeks couldn't be booked.");
      setBusy(false);
    }
  };

  return (
    <form onSubmit={book} className="mt-4 rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
      <h3 className="m-0 text-base font-bold text-[#0A1628]">Weekly performance slots</h3>
      <p className="mb-3 mt-1 text-sm text-gray-500">Each week runs {daysText(config.days)}.</p>

      <fieldset className="m-0 space-y-2 border-0 p-0">
        <legend className="sr-only">Choose a slot</legend>
        {config.slots.map((option, index) => (
          <label key={option.name} className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 ${option === slot ? "border-[#305CDE] bg-[#F5F8FF]" : "border-gray-200"}`}>
            <input type="radio" name="weekly-slot" checked={option === slot} onChange={() => setChosen(index)} />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-gray-900">{option.name}</span>
              <span className="block text-xs text-gray-500">{timesText(option)}</span>
            </span>
            <span className="text-right text-sm font-bold text-gray-900">
              {money(slotWeekPrice(config, option).entered)}
              <span className="block text-xs font-normal text-gray-500">a week{slotWeekPrice(config, option).vat}</span>
            </span>
          </label>
        ))}
      </fieldset>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <label className={`${label} col-span-2`}>
          First week starts
          <select className={field} value={start} onChange={(e) => setStartDate(e.target.value)}>
            {dates.map((date) => <option key={date} value={date}>{dateText(date)}</option>)}
          </select>
        </label>
        <label className={label}>
          Weeks
          <select className={field} value={weeks} onChange={(e) => setWeeks(Number(e.target.value))}>
            {Array.from({ length: MAX_WEEKS }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}</option>)}
          </select>
        </label>
        <label className={label}>
          Guests
          <input className={field} type="number" min="1" value={guests} onChange={(e) => setGuests(e.target.value)} />
        </label>
        <label className={`${label} col-span-2`}>
          What are you booking the space for?
          <input className={field} type="text" maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. A week-long comedy show" />
        </label>
      </div>

      {terms && (
        <>
          <div className="mt-3 max-h-28 overflow-y-auto whitespace-pre-wrap rounded-lg bg-gray-50 p-3 text-xs text-gray-600">{terms}</div>
          <label className="mt-2 flex items-start gap-2 text-xs text-gray-700">
            <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
            I accept the host's terms
          </label>
        </>
      )}

      <div className="my-3 flex justify-between border-t border-gray-100 pt-3 text-sm font-bold text-[#0A1628]">
        <span>Total for {weeks} {weeks === 1 ? "week" : "weeks"}</span>
        <span>{money(price.total * weeks)}</span>
      </div>

      <button type="submit" disabled={busy} className="w-full rounded-lg bg-[#305CDE] px-4 py-3 text-sm font-bold text-white disabled:bg-gray-400">
        {busy ? "Processing..." : property.bookingSettings?.instantBook ? "Book these weeks" : "Request these weeks"}
      </button>
      {error && <p role="alert" className="mb-0 mt-2 text-center text-sm text-red-600">{error}</p>}
      <p className="mb-0 mt-2 text-center text-xs text-gray-500">All weeks are paid together.</p>
    </form>
  );
}
