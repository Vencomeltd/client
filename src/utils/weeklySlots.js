// Weekly performance slots, between the listing forms, the booking box and
// Property.pricing.weeklySlots (vencome-server/utils/weeklySlots.js).
const toPence = (pounds) => Math.round((parseFloat(pounds) || 0) * 100);
export const MAX_WEEKS = 12;
// Monday first, like the server, so a "Tuesday to Sunday" run starts on Tuesday.
export const WEEK_DAYS = [1, 2, 3, 4, 5, 6, 0];
export const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export const newSlot = () => ({ name: "", times: [{ start: "", end: "" }], price: "" });

export function weeklySlotsFormState(pricing) {
  const saved = pricing?.weeklySlots;
  return {
    weeklySlots: {
      days: saved?.days?.length ? saved.days : [2, 3, 4, 5, 6, 0],
      vatStatus: saved?.vatStatus || "none",
      vatRatePct: saved?.vatStatus && saved.vatStatus !== "none" ? saved.vatRatePct : 20,
      slots: (saved?.slots || []).map((s) => ({
        name: s.name,
        times: s.times.map(({ start, end }) => ({ start, end })),
        price: String((s.enteredPence ?? toPence(s.price)) / 100),
      })),
    },
  };
}

// A slot the host added and left completely empty is ignored.
const filled = (config) => (config?.slots || []).filter((s) => s.name?.trim() || s.price || s.times.some((t) => t.start || t.end));

export function weeklySlotsProblem(form) {
  const config = form.weeklySlots;
  const slots = filled(config);
  if (!slots.length) return "";
  if (!config.days?.length) return "Choose the days your weekly slots run.";
  const names = new Set();
  for (const slot of slots) {
    const name = (slot.name || "").trim();
    if (!name) return "Name each weekly slot, for example Early slot.";
    if (names.has(name.toLowerCase())) return `${name} is in your weekly slots twice.`;
    names.add(name.toLowerCase());
    const times = [...slot.times].sort((a, b) => a.start.localeCompare(b.start));
    if (times.some((t) => !t.start || !t.end || t.end <= t.start)) return `Give ${name} a start time and a later end time.`;
    if (times.some((t, i) => i && t.start < times[i - 1].end)) return `The times for ${name} overlap.`;
    if (!(Number(slot.price) >= 1)) return `Enter a weekly price for ${name}.`;
  }
  return "";
}

// Always sent, even empty: the server keeps the saved slots when it is missing.
export function addWeeklySlots(flatPricing, form) {
  const config = form.weeklySlots || {};
  flatPricing.weeklySlots = {
    days: config.days || [],
    vatStatus: config.vatStatus || "none",
    vatRatePct: config.vatStatus === "none" ? 0 : Number(config.vatRatePct ?? 20),
    slots: filled(config).map((s) => ({ name: s.name.trim(), times: s.times, enteredPence: toPence(s.price) })),
  };
}

// "Tuesday to Sunday", or "Friday, Saturday".
export function daysText(days = []) {
  const ordered = WEEK_DAYS.filter((d) => days.includes(d));
  if (ordered.length === 7) return "every day";
  const inARow = ordered.every((d, i) => !i || WEEK_DAYS.indexOf(d) === WEEK_DAYS.indexOf(ordered[i - 1]) + 1);
  if (inARow && ordered.length > 2) return `${DAY_NAMES[ordered[0]]} to ${DAY_NAMES[ordered.at(-1)]}`;
  return ordered.map((d) => DAY_NAMES[d]).join(", ");
}

export const timesText = (slot) => slot.times.map((t) => `${t.start} to ${t.end}`).join(" and ");

// The next `count` dates ("YYYY-MM-DD") a run can start on, from tomorrow.
export function startDates(days = [], count = 26, today = new Date()) {
  const first = WEEK_DAYS.find((d) => days.includes(d));
  if (first === undefined) return [];
  const date = new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate() + 1));
  while (date.getUTCDay() !== first) date.setUTCDate(date.getUTCDate() + 1);
  return Array.from({ length: count }, () => {
    const ymd = date.toISOString().slice(0, 10);
    date.setUTCDate(date.getUTCDate() + 7);
    return ymd;
  });
}

// What a guest pays for a week of this slot, before any VAT on top.
export function slotWeekPrice(config, slot) {
  const entered = (slot.enteredPence ?? toPence(slot.price)) / 100;
  const vat = config.vatStatus === "excludes" ? " + VAT" : config.vatStatus === "includes" ? " inc. VAT" : "";
  const total = config.vatStatus === "excludes" ? (entered * (100 + Number(config.vatRatePct || 0))) / 100 : entered;
  return { entered, total, vat };
}
