// Hourly prices that change with the day or the activity, between the listing
// forms (what the host typed, in pounds) and Property.pricing. The server works
// out the ex-VAT rate from enteredPence (vencome-server/utils/specialRates.js).
const toPence = (pounds) => Math.round((parseFloat(pounds) || 0) * 100);

const typedDayRates = (list) =>
  (list || []).map(({ day, rate, enteredPence }) => ({ day, rate: enteredPence !== undefined && enteredPence !== null ? enteredPence / 100 : rate }));

export const dayRatesPayload = (enabled, list) =>
  enabled ? (list || []).map(({ day, rate }) => ({ day, rate, enteredPence: toPence(rate) })) : [];

// A row the host added and left completely empty is ignored.
const filledActivities = (form) =>
  (form.activityRates || []).filter((a) => a.name?.trim() || a.price || a.weekendPrice);

// Form fields for a listing's saved pricing. Listings (and drafts) saved when
// hourly and daily shared one list of day prices start with it under both.
export function specialRatesFormState(pricing) {
  const daily = typedDayRates(pricing?.customDayPricing);
  const hourly = pricing?.hourlyDayPricing ? typedDayRates(pricing.hourlyDayPricing) : daily;
  return {
    customDayPricingEnabled: daily.length > 0,
    customDayPricing: daily,
    hourlyDayPricingEnabled: hourly.length > 0,
    hourlyDayPricing: hourly,
    activityRates: (pricing?.activityRates || []).map((a) => ({
      name: a.name,
      price: String((a.enteredPence ?? toPence(a.rate)) / 100),
      weekendPrice: a.weekendRate ? String((a.weekendEnteredPence ?? toPence(a.weekendRate)) / 100) : "",
    })),
  };
}

export const legacyDraftRates = (draft) =>
  draft && draft.hourlyDayPricing === undefined && draft.customDayPricing
    ? { hourlyDayPricingEnabled: !!draft.customDayPricingEnabled, hourlyDayPricing: draft.customDayPricing }
    : {};

// What's wrong with the activity prices, or "".
export function specialRatesProblem(form) {
  if (!form.pricing?.hourly?.enabled) return "";
  const names = new Set();
  for (const { name, price } of filledActivities(form)) {
    const clean = (name || "").trim();
    if (!clean) return "Name each activity price, for example Filming.";
    if (!(Number(price) > 0)) return `Enter an hourly price for ${clean}, or remove it.`;
    if (names.has(clean.toLowerCase())) return `${clean} is in your activity prices twice.`;
    names.add(clean.toLowerCase());
  }
  return "";
}

// Adds the day and activity prices to the pricing payload. Always sent, even
// empty: the server keeps the saved ones when a field is missing.
export function addSpecialRates(flatPricing, form) {
  const hourly = !!form.pricing?.hourly?.enabled;
  flatPricing.customDayPricing = dayRatesPayload(form.customDayPricingEnabled && form.pricing?.daily?.enabled, form.customDayPricing);
  flatPricing.hourlyDayPricing = dayRatesPayload(form.hourlyDayPricingEnabled && hourly, form.hourlyDayPricing);
  flatPricing.activityRates = hourly
    ? filledActivities(form).map(({ name, price, weekendPrice }) => ({
        name: name.trim(),
        enteredPence: toPence(price),
        ...(Number(weekendPrice) > 0 && { weekendEnteredPence: toPence(weekendPrice) }),
      }))
    : [];
}
