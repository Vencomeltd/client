// One short paragraph of facts about a listing, built only from what the host
// entered (type, area, size, capacity, price basis, access, what's included).
// A field the host left empty is left out, never guessed.
const list = (items) =>
  items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

function openDaysText(openDays = []) {
  const indexes = [...new Set(openDays)].map((d) => DAYS.indexOf(d)).filter((i) => i >= 0).sort((a, b) => a - b);
  if (indexes.length === 0) return "";
  if (indexes.length === 7) return "every day";
  const consecutive = indexes.every((day, i) => i === 0 || day === indexes[i - 1] + 1);
  return indexes.length > 2 && consecutive
    ? `${DAYS[indexes[0]]} to ${DAYS[indexes[indexes.length - 1]]}`
    : list(indexes.map((i) => DAYS[i]));
}

export function listingSummary(property) {
  if (!property?.title) return "";
  const sentences = [];
  const unit = property.unitDetails || {};
  const features = property.features || {};
  const pricing = property.pricing || {};
  const building = property.listingType === "building";

  const types = [...new Set([property.subcategory, ...(property.subcategories || [])].filter(Boolean))].slice(0, 3);
  const { neighborhood, city } = property.location || {};
  const place = [...new Set([neighborhood, city].map((p) => (p || "").trim()).filter(Boolean))].join(", ");
  const listedAs = types.length ? ` is listed as ${list(types)}` : " is a commercial space";
  sentences.push(`${property.title.trim()}${listedAs}${place ? ` in ${place}` : ""}.`);

  const size = Number(unit.sizeSqFt) > 0 ? `${unit.sizeSqFt} sq ft` : Number(features.sizeSQM) > 0 ? `${features.sizeSQM} sqm` : "";
  const people = Number(unit.capacity || features.maxGuests || features.capacity || features.seatCapacity) || 0;
  const takes = people > 0 ? `${people} ${people === 1 ? "person" : "people"}` : "";
  if (size && takes) sentences.push(`It measures ${size} and takes up to ${takes}.`);
  else if (size) sentences.push(`It measures ${size}.`);
  else if (takes) sentences.push(`It takes up to ${takes}.`);

  const periods = [
    [pricing.hourly || pricing.hourlyPrice, "hour"],
    [pricing.daily || pricing.weekdayPrice, "day"],
    [pricing.weekly, "week"],
    [pricing.monthly, "month"],
    [pricing.annual, "year"],
  ].filter(([amount]) => Number(amount) > 0).map(([, name]) => name);
  if (!building && periods.length) sentences.push(`It is priced by the ${list(periods)}.`);

  const { openDays, openTime, closeTime } = property.availability || {};
  const days = openDaysText(openDays);
  // Skip hours that can't be right (closing before opening).
  const hours = openTime && closeTime && closeTime > openTime ? ` from ${openTime} to ${closeTime}` : "";
  if (days) sentences.push(`Access is ${days}${hours}.`);

  const included = (property.whatsIncluded || "")
    .split(",")
    .map((item) => item.trim())
    .filter((item) => item && !/^0\b/.test(item))
    .slice(0, 6);
  if (included.length) sentences.push(`Included: ${list(included)}.`);

  return sentences.join(" ");
}
