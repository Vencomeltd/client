const parts = (text) =>
  String(text || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

// The listing's add-ons that have a name. They cost extra: guests tick them
// when booking.
export const addOnsOf = (property) => (property?.extras || []).filter((extra) => extra?.name?.trim());

// What comes with the price. Listings made before 30 Dec 2026 also saved their
// add-ons in whatsIncluded, so those are taken out here. Zero-value entries
// ("0 SQM", a field the host never filled in) are dropped too.
export function includedItems(property) {
  const paidExtras = new Set(addOnsOf(property).flatMap((extra) => parts(extra.name)).map((name) => name.toLowerCase()));
  return parts(property?.whatsIncluded).filter((item) => !/^0\s/.test(item) && !paidExtras.has(item.toLowerCase()));
}

export const addOnPrice = (extra) => {
  const price = Number(extra.price) || 0;
  if (!price) return "Free";
  return `£${price.toFixed(2)}${extra.per === "hour" ? " per hour" : extra.per === "day" ? " per day" : ""}${extra.vatStatus === "excludes" ? " + VAT" : extra.vatStatus === "includes" ? " inc. VAT" : ""}`;
};
