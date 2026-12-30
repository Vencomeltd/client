// Half-day bookings: a listing's two UK-time slots (pricing.halfDayHours) at a
// flat price (pricing.halfDay, ex VAT). The server only accepts these slots.
import { vatPayload } from "./vatForm";

// Or, with pricing.halfDayMode "flexible", any start time for halfDayLength hours.
export const DEFAULT_LENGTH = 4;
export const SLOT_DEFAULTS = { amStart: "09:00", amEnd: "13:00", pmStart: "13:00", pmEnd: "18:00" };

const offersHalfDay = (pricing) => Number(pricing?.halfDay) > 0 && Number(pricing.daily || pricing.weekdayPrice) > 0;

// How many hours a flexible half day lasts, or 0 when the listing has none.
export const flexibleHours = (pricing) =>
  offersHalfDay(pricing) && pricing.halfDayMode === "flexible" ? Number(pricing.halfDayLength) || DEFAULT_LENGTH : 0;

// The fixed slots a listing offers (none without a half-day and a daily price).
export function halfDaySlots(pricing) {
  if (!offersHalfDay(pricing) || flexibleHours(pricing)) return [];
  const hours = pricing.halfDayHours || {};
  return [
    { key: "am", label: "Morning", start: hours.amStart, end: hours.amEnd },
    { key: "pm", label: "Afternoon", start: hours.pmStart, end: hours.pmEnd },
  ].filter((slot) => slot.start && slot.end && slot.start < slot.end);
}

// "2030-07-03" + "09:00" as UK wall time -> ISO, whatever the visitor's zone.
export function ukISO(date, time) {
  const guess = new Date(`${date}T${time}:00Z`);
  const shown = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", hourCycle: "h23", hour: "2-digit", minute: "2-digit" }).format(guess);
  const offset = (Number(shown.slice(0, 2)) * 60 + Number(shown.slice(3)) - guess.getUTCHours() * 60 - guess.getUTCMinutes() + 1440) % 1440;
  return new Date(guess.getTime() - offset * 60000).toISOString();
}

// What's wrong with the listing form's half-day entry, or "".
export function halfDayProblem(daily) {
  const half = daily?.halfDay;
  if (!daily?.enabled || !half?.enabled) return "";
  if (!(Number(half.price) > 0)) return "Enter a half-day price, or untick Half day.";
  if (half.mode === "flexible") {
    const length = Number(half.length ?? DEFAULT_LENGTH);
    return Number.isInteger(length) && length >= 1 && length <= 12 ? "" : "A flexible half day must be a whole number of hours from 1 to 12.";
  }
  const hours = { ...SLOT_DEFAULTS, ...half };
  if (!(hours.amStart < hours.amEnd) || !(hours.pmStart < hours.pmEnd)) {
    return "Each half-day slot needs an end time after its start time.";
  }
  return "";
}

// Adds the half-day entry (kept on the Per Day option) to the pricing payload.
// VAT follows the daily setting.
export function addHalfDay(flatPricing, daily) {
  const half = daily?.halfDay;
  if (!daily?.enabled || !half?.enabled || !(Number(half.price) > 0)) return;
  const { amStart, amEnd, pmStart, pmEnd } = { ...SLOT_DEFAULTS, ...half };
  flatPricing.halfDay = parseFloat(half.price);
  flatPricing.halfDayHours = { amStart, amEnd, pmStart, pmEnd };
  flatPricing.halfDayMode = half.mode === "flexible" ? "flexible" : "slots";
  if (half.mode === "flexible") flatPricing.halfDayLength = Number(half.length ?? DEFAULT_LENGTH);
  const vat = vatPayload({ price: half.price, vatStatus: daily.vatStatus, vatRate: daily.vatRate });
  if (vat) flatPricing.vat = { ...flatPricing.vat, halfDay: vat };
}

// Form state from a saved listing.
export function halfDayFormState(pricing) {
  if (!(Number(pricing?.halfDay) > 0)) return undefined;
  const entered = pricing.vat?.halfDay?.enteredPence;
  const flexible = pricing.halfDayMode === "flexible";
  return { enabled: true, price: String(entered ? entered / 100 : pricing.halfDay), ...(flexible && { mode: "flexible", length: pricing.halfDayLength }), ...SLOT_DEFAULTS, ...pricing.halfDayHours };
}
