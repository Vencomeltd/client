// Internal links for a listing page: its city page, the city's pages for its
// space types, its category, similar listings nearby and, for a room, the
// other rooms of its building. Loaded on the server so the links are in the
// page's HTML. Everything here is optional: if a call fails the listing still
// renders, just without that block.

// Same rules as the server's utils/landing/slug.js.
const toUrlSlug = (value) =>
  String(value || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const COUNTRY_SLUGS = { "United Kingdom": "uk" };
const TIMEOUT_MS = 2500;
const MAX_SIMILAR = 3;
const MAX_ROOMS = 8;

async function getJson(url) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}

const servicesOf = (listing) =>
  [...new Set([listing?.subcategory, ...(listing?.subcategories || [])].filter(Boolean))];
const categoryIdsOf = (listing) =>
  [listing?.category, ...(listing?.categories || [])].map((c) => String(c?._id || c || "")).filter(Boolean);

// Only what a similar-space card shows, so the page doesn't carry 24 full listings.
const cardFields = (l) => ({
  _id: l._id,
  slug: l.slug,
  title: l.title,
  coverImage: l.coverImage,
  location: { city: l.location?.city, country: l.location?.country },
  category: l.category?.name ? { name: l.category.name } : undefined,
  rating: l.rating,
  pricing: l.pricing,
  listingType: l.listingType,
  fromPricePence: l.fromPricePence,
  fromPriceUnit: l.fromPriceUnit,
});

// Same space type first, then same category, then anything else in the city.
export function pickSimilar(property, listings) {
  const skip = new Set([String(property._id), String(property.parentBuilding?._id || property.parentBuilding || "")]);
  const services = new Set(servicesOf(property));
  const categories = new Set(categoryIdsOf(property));
  const score = (l) =>
    (servicesOf(l).some((s) => services.has(s)) ? 2 : 0) + (categoryIdsOf(l).some((c) => categories.has(c)) ? 1 : 0);
  return (listings || [])
    .filter((l) => !skip.has(String(l._id)))
    .map((l, i) => ({ l, i, s: score(l) }))
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .slice(0, MAX_SIMILAR)
    .map(({ l }) => cardFields(l));
}

export async function loadRelated(property, apiUrl) {
  const country = COUNTRY_SLUGS[(property.location?.country || "").trim()];
  const city = toUrlSlug(property.location?.city);
  const building = property.listingType === "unit" ? property.parentBuilding : null;
  const buildingId = building?.slug || building?._id;
  const [landing, parent] = await Promise.all([
    country && city ? getJson(`${apiUrl}/landing?${new URLSearchParams({ path: `/${country}/${city}` })}`) : null,
    buildingId ? getJson(`${apiUrl}/properties/${encodeURIComponent(buildingId)}`) : null,
  ]);

  const services = servicesOf(property);
  const links = (landing?.children || [])
    .filter((child) => services.includes(child.name))
    .map((child) => ({ path: child.path, label: `${child.name} to rent in ${landing.page.cityName}` }));
  if (landing?.page) links.push({ path: landing.page.path, label: `All spaces in ${landing.page.cityName}` });
  if (property.category?.slug && property.category?.name) {
    links.push({ path: `/category/${property.category.slug}`, label: property.category.name });
  }

  const units = (parent?.property || parent)?.units || [];
  return {
    links,
    similar: pickSimilar(property, landing?.listings),
    rooms: units
      .filter((u) => u.path && u.path !== property.path && u.unitDetails?.availability?.status !== "let")
      .slice(0, MAX_ROOMS)
      .map((u) => ({ path: u.path, label: u.unitDetails?.label || u.title })),
  };
}
