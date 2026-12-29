// Pages that are only an account screen or a sign-in form. A signed-out
// visitor (and Google) gets an almost empty page there, so they are noindex.
const PRIVATE_PREFIXES = [
  "/admin",
  "/availability",
  "/booking",
  "/bookings",
  "/chat",
  "/checkout",
  "/create-space",
  "/customer",
  "/dashboard",
  "/edit-space",
  "/forgot-password",
  "/impersonate",
  "/login",
  "/memberships",
  "/my-bookings",
  "/my-listings",
  "/notifications",
  "/profile",
  "/property-availability",
  "/settings",
  "/signup",
  "/support",
  "/support-access",
  // Not "/host": /host/<name> is a public host profile.
  "/host/analytics",
  "/host/availability",
  "/host/bookings",
  "/host/calendar",
  "/host/create",
  "/host/listings",
  "/host/memberships",
  "/host/transactions",
  "/host/wallet",
];

export function isPrivatePath(pathname = "/") {
  return PRIVATE_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}
