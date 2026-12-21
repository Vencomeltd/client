// Half-day bookings: a listing's two UK-time slots (pricing.halfDayHours) at a
// flat price (pricing.halfDay, ex VAT). The server only accepts these slots.
import { vatPayload } from "./vatForm";

export const SLOT_DEFAULTS = { amStart: "09:00", amEnd: "13:00", pmStart: "13:00", pmEnd: "18:00" };

// The slots a listing offers (none without a half-day and a daily price).
export function halfDaySlots(pricing) {
  if (!(Number(pricing?.halfDay) > 0) || !(Number(pricing.daily || pricing.weekdayPrice) > 0)) return [];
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
  const vat = vatPayload({ price: half.price, vatStatus: daily.vatStatus, vatRate: daily.vatRate });
  if (vat) flatPricing.vat = { ...flatPricing.vat, halfDay: vat };
}

// Form state from a saved listing.
export function halfDayFormState(pricing) {
  if (!(Number(pricing?.halfDay) > 0)) return undefined;
  const entered = pricing.vat?.halfDay?.enteredPence;
  return { enabled: true, price: String(entered ? entered / 100 : pricing.halfDay), ...SLOT_DEFAULTS, ...pricing.halfDayHours };
}
