// Opening hours with several blocks a day, between the listing forms, the
// booking box and Property.availability (vencome-server/utils/openingHours.js).
const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const dayEntries = (weekday, availability = {}) =>
  availability.hoursMode === "custom"
    ? (availability.dayHours || []).filter((d) => d.day === DAY_NAMES[weekday])
    : availability.is24Hours
    ? [{ is24Hours: true }]
    : [availability, ...(availability.extraBlocks || [])];

export const isAllDay = (weekday, availability) => dayEntries(weekday, availability).some((e) => e.is24Hours);

// The day's blocks as { open, close } "HH:MM", earliest first, with midnight at
// the end as "24:00". Empty when the host set no hours.
export function dayBlocks(weekday, availability) {
  if (isAllDay(weekday, availability)) return [{ open: "00:00", close: "24:00" }];
  return dayEntries(weekday, availability)
    .filter((e) => e.openTime && e.closeTime)
    .map((e) => ({ open: e.openTime, close: e.closeTime === "00:00" ? "24:00" : e.closeTime }))
    .sort((a, b) => a.open.localeCompare(b.open));
}

// Blocks that touch or overlap (14:00-18:00, 18:00-24:00) as one: a booking may
// run across the join. Fixed slots stay separate.
export const joinBlocks = (blocks) =>
  blocks.reduce((joined, block) => {
    const last = joined[joined.length - 1];
    if (!last || block.open > last.close) joined.push({ ...block });
    else if (block.close > last.close) last.close = block.close;
    return joined;
  }, []);

export const blocksText = (blocks) => blocks.map((b) => `${b.open} - ${b.close}`).join(", ");

const filled = (blocks) => (blocks || []).filter((b) => b.openTime && b.closeTime);
export const cleanBlocks = filled;

// Saved dayHours (one entry per block) <-> the forms' { Monday: { openTime,
// closeTime, is24Hours, extra: [] } }.
export function groupDayHours(list) {
  const days = {};
  for (const { day, openTime = "", closeTime = "", is24Hours = false } of list || []) {
    if (days[day]) days[day].extra.push({ openTime, closeTime });
    else days[day] = { openTime, closeTime, is24Hours, extra: [] };
  }
  return days;
}

export const flatDayHours = (days) =>
  Object.entries(days || {}).flatMap(([day, { extra, ...hours }]) => [
    { day, ...hours },
    ...(hours.is24Hours ? [] : filled(extra).map((block) => ({ day, ...block }))),
  ]);
