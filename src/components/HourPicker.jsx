// Date and time for one hourly booking, offering only times that are free: the
// host's fixed slots, or a start and end inside the opening hours. `taken` is
// the listing's booked and blocked ranges; the server re-checks everything.
import { useState } from "react";
import { dayBlocks, isAllDay, joinBlocks } from "../utils/openingHours";
import { openWeekdays, ukTime } from "../utils/recurringDates";

const STEP = 30 * 60 * 1000;
const HOUR = 2 * STEP;
const ukClock = (ms) => new Date(ms).toLocaleTimeString("en-GB", { timeZone: "Europe/London", hour: "2-digit", minute: "2-digit" });
const ukDate = (value) => (value ? new Date(value).toLocaleDateString("en-CA", { timeZone: "Europe/London" }) : "");
const field = "mt-1 w-full rounded-lg border-[1.5px] border-gray-200 bg-white px-3 py-2 text-sm font-normal text-gray-900";
const label = "block text-[13px] font-semibold text-gray-700";

export default function HourPicker({ availability = {}, taken = [], openDays, minHours = 0, checkIn, checkOut, onPick }) {
  const [date, setDate] = useState(() => ukDate(checkIn));
  const weekday = date ? new Date(`${date}T12:00:00Z`).getUTCDay() : 0;
  const closed = date && openDays?.length && !openWeekdays(openDays).includes(weekday);
  const allDay = date && isAllDay(weekday, availability);
  let blocks = date && !closed ? dayBlocks(weekday, availability) : [];
  const noHours = date && !closed && !blocks.length;
  if (noHours) blocks = [{ open: "00:00", close: "24:00" }];
  const fixed = availability.fixedSlots && !noHours && !allDay;
  if (!fixed) blocks = joinBlocks(blocks);

  const free = (start, end) =>
    start > Date.now() &&
    !taken.some((t) => (t.day ? t.day === date : new Date(t.start) < end && new Date(t.end) > start));
  const length = Math.max(1, Number(minHours) || 0) * HOUR;
  const windows = blocks.map((b) => ({ open: +ukTime(date, b.open), close: +ukTime(date, b.close) }));

  const startOptions = [];
  for (const w of windows) {
    // Open all day: a booking may run past midnight.
    const close = allDay || noHours ? w.close + 24 * HOUR : w.close;
    for (let at = w.open; at < w.close && at + length <= close; at += STEP) {
      if (free(at, at + length)) startOptions.push({ at, close });
    }
  }
  const start = checkIn ? +new Date(checkIn) : 0;
  const chosen = startOptions.find((o) => o.at === start);
  const endOptions = [];
  if (chosen) {
    for (let end = chosen.at + length; end <= Math.min(chosen.close, chosen.at + 24 * HOUR) && free(chosen.at, end); end += STEP) endOptions.push(end);
  }
  const end = checkOut ? +new Date(checkOut) : 0;
  const pick = (from, to) => onPick(from ? new Date(from).toISOString() : "", to ? new Date(to).toISOString() : "");
  const freeSlots = fixed ? windows.filter((w) => free(w.open, w.close)) : [];

  return (
    <div className="mb-4">
      <label className={label}>
        Date
        <input type="date" className={field} min={ukDate(Date.now())} value={date} onChange={(e) => { setDate(e.target.value); pick(); }} />
      </label>

      {closed ? (
        <p className="mb-0 mt-2 text-[13px] text-red-700">The space is closed that day.</p>
      ) : !date ? null : fixed ? (
        freeSlots.length ? (
          <div className="mt-3 grid grid-cols-2 gap-2" role="group" aria-label="Time slot">
            {freeSlots.map((w) => {
              const picked = start === w.open && end === w.close;
              return (
                <button
                  key={w.open}
                  type="button"
                  aria-pressed={picked}
                  onClick={() => pick(w.open, w.close)}
                  className={`rounded-lg border-2 px-2 py-2 text-[13px] font-semibold ${picked ? "border-[#0A1628] bg-[#0A1628] text-white" : "border-gray-200 bg-white text-[#0A1628]"}`}
                >
                  {ukClock(w.open)}–{ukClock(w.close)}
                </button>
              );
            })}
          </div>
        ) : (
          <p className="mb-0 mt-2 text-[13px] text-red-700">Every slot is taken that day.</p>
        )
      ) : !startOptions.length ? (
        <p className="mb-0 mt-2 text-[13px] text-red-700">No times are free that day.</p>
      ) : (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <label className={label}>
            From
            <select className={field} value={chosen ? chosen.at : ""} onChange={(e) => pick(Number(e.target.value))}>
              <option value="">Choose</option>
              {startOptions.map((o) => <option key={o.at} value={o.at}>{ukClock(o.at)}</option>)}
            </select>
          </label>
          <label className={label}>
            To
            <select className={field} disabled={!chosen} value={endOptions.includes(end) ? end : ""} onChange={(e) => pick(chosen.at, Number(e.target.value))}>
              <option value="">Choose</option>
              {endOptions.map((t) => <option key={t} value={t}>{ukClock(t)}{ukDate(t) !== date ? " next day" : ""}</option>)}
            </select>
          </label>
        </div>
      )}
    </div>
  );
}
