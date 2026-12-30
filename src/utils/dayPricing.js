// Mirrors vencome-server/utils/pricing.js exactly, so the price shown here
// before booking matches what the server will actually charge. Keep both
// files in sync if this logic ever changes.

// Resolves the rate for a single calendar day, applying a customDayPricing
// override for that day-of-week if one exists. Uses local Date methods
// (not UTC), matching the calendar-day-boundary convention already used
// throughout this page.
function resolveDayRate(date, baseRate, customDayPricing) {
  const day = date.getDay(); // 0=Sunday..6=Saturday
  const override = (customDayPricing || []).find((d) => d.day === day);
  return override ? override.rate : baseRate;
}

// DAILY pricing: walks each night of the stay (checkOutDate exclusive),
// applying any customDayPricing override per night.
export function calculateDailyPriceWithBreakdown(
  checkInDate,
  totalNights,
  baseRate,
  customDayPricing
) {
  const checkInDay = new Date(
    checkInDate.getFullYear(),
    checkInDate.getMonth(),
    checkInDate.getDate()
  );

  const breakdown = [];
  let totalPrice = 0;

  for (let i = 0; i < totalNights; i++) {
    const date = new Date(checkInDay);
    date.setDate(date.getDate() + i);
    const rate = resolveDayRate(date, baseRate, customDayPricing);
    breakdown.push({ date, rate });
    totalPrice += rate;
  }

  return { totalPrice, breakdown };
}

// The weekday (0=Sunday..6=Saturday) people in the UK see, whatever timezone
// the browser is in.
const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const ukWeekday = (date) =>
  DAY_LABELS.indexOf(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", weekday: "short" }).format(date));

const findActivity = (pricing, name) =>
  (pricing?.activityRates || []).find((a) => a.name.toLowerCase() === String(name || "").trim().toLowerCase());

const hourlyBase = (pricing) => Number(pricing?.hourlyPrice) || Number(pricing?.hourly) || 0;
const hourlyOverrides = (pricing) => pricing?.hourlyDayPricing || pricing?.customDayPricing || [];

// The usual hourly rate, before any day override (for a named activity, its own).
export const baseHourlyRate = (pricing, activityName) => findActivity(pricing, activityName)?.rate ?? hourlyBase(pricing);

function hourlyRateOnDay(pricing, day, activityName) {
  const activity = findActivity(pricing, activityName);
  if (activity) return (day === 0 || day === 6) && activity.weekendRate > 0 ? activity.weekendRate : activity.rate;
  const override = hourlyOverrides(pricing).find((d) => d.day === day);
  return override ? override.rate : hourlyBase(pricing);
}

// The hourly rate for a slot starting at `date`. A named activity ("Filming")
// has its own rate, and optionally a weekend (Sat/Sun) one. Otherwise it is the
// base rate with any day override. Listings saved before hourlyDayPricing
// existed kept one list of day rates for hourly and daily: customDayPricing.
export const resolveHourlyRate = (pricing, date, activityName) => hourlyRateOnDay(pricing, ukWeekday(date), activityName);

// HOURLY pricing: a single slot is billed as one lump sum for its whole
// duration, so this looks up just the check-in date's day-of-week rather
// than looping like the DAILY case.
export function calculateHourlyPriceWithBreakdown(checkInDate, totalHours, pricing, activityName) {
  const rate = resolveHourlyRate(pricing, checkInDate, activityName);
  const totalPrice = Math.round(totalHours * rate * 100) / 100;
  return { totalPrice, breakdown: [{ date: checkInDate, rate }] };
}

// Days whose hourly rate isn't the usual one, grouped by rate:
// [{ days: "Sat, Sun", rate: 45 }].
export function hourlyDayNotes(pricing, activityName) {
  const usual = baseHourlyRate(pricing, activityName);
  const byRate = new Map();
  for (const day of [1, 2, 3, 4, 5, 6, 0]) {
    const rate = hourlyRateOnDay(pricing, day, activityName);
    if (rate !== usual) byRate.set(rate, [...(byRate.get(rate) || []), DAY_LABELS[day]]);
  }
  return [...byRate].map(([rate, days]) => ({ days: days.join(", "), rate }));
}

// The cheapest hourly rate a listing offers, and whether it has more than one,
// for "From £X/hr" on cards.
export const hourlyRateVaries = (pricing) => hourlyOverrides(pricing).length > 0 || (pricing?.activityRates?.length || 0) > 0;
export const lowestHourlyRate = (pricing) =>
  Math.min(getLowestWeeklyRate(hourlyBase(pricing), hourlyOverrides(pricing)), ...(pricing?.activityRates || []).map((a) => a.rate));

// Cheapest possible night across the week for a listing with
// customDayPricing active -- either the base rate (an un-overridden day) or
// one of the overrides, whichever is lower. Used for "From £X" listing
// price displays so they don't imply every night costs the same.
export function getLowestWeeklyRate(baseRate, customDayPricing) {
  if (!customDayPricing || customDayPricing.length === 0) return baseRate;
  return Math.min(baseRate, ...customDayPricing.map((d) => d.rate));
}
