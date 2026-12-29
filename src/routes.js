import { index, route, layout } from "@react-router/dev/routes";

export default [
  // Phase 3: public, data-fetching pages -- each has its own loader/meta.
  index("pages/Homepage.jsx"),
  route("property/:id", "pages/PropertyDetails.jsx"),
  // A room of a building: /property/<buildingSlug>/<roomSlug>.
  route("property/:buildingSlug/:roomSlug", "pages/PropertyDetails.jsx", { id: "property-room" }),
  route("blog", "pages/BlogList.jsx"),
  route("blogs", "routes/redirect-to-blog.jsx"),
  route(
    "blog/how-the-right-workspace-can-help-independent-professionals-grow-their-client-base-1788380933462",
    "routes/redirect-duplicate-post.jsx"
  ),
  route("blog/:slug", "pages/BlogDetails.jsx"),
  route("search", "pages/SearchPage.jsx"),

  // Public pages that relied on App.jsx's old outer <Navbar/> wrapping
  // (not self-contained the way StaticPageLayout/FAQ pages are) -- see
  // routes/layouts/public-navbar.jsx.
  layout("routes/layouts/public-navbar.jsx", [
    route("category/:id", "pages/CategoryPage.jsx"),
    // Old service+location URLs, e.g. /nail-studio/islington -- now 301 to
    // the landing pages below (/uk/london/nail-studio). Two dynamic
    // segments; any route with a static segment (uk/:city, settings/*, ...)
    // outranks it, so it only catches the legacy shape.
    route(":subcategorySlug/:locationSlug", "routes/redirect-service-location.jsx"),
    route("host/:id", "pages/HostProfile.jsx"),
    // SEO landing pages (vault item 29). "uk" is a static segment so it
    // outranks the two-segment service+location route above; a new country
    // needs its own three lines here, a new city is just data.
    route("uk", "pages/LandingPage.jsx", { id: "landing-country" }),
    route("uk/:city", "pages/LandingPage.jsx", { id: "landing-city" }),
    route("uk/:city/:service", "pages/LandingPage.jsx", { id: "landing-city-service" }),
    // Service hubs, e.g. /treatment-rooms. Static routes (about, faq, ...)
    // always outrank this; unknown slugs get a real 404 from the loader.
    route(":serviceSlug", "pages/LandingPage.jsx", { id: "landing-service" }),
    route("help-support", "pages/HelpSupport.jsx"),
  ]),

  // Phase 2: static public pages -- no data fetching, each already
  // self-contains its own Navbar/Footer (via StaticPageLayout or directly).
  route("about", "pages/About.jsx"),
  route("careers", "pages/Careers.jsx"),
  route("press", "pages/Press.jsx"),
  route("partners", "pages/Partners.jsx"),
  route("help-center", "pages/HelpCenter.jsx"),
  route("help", "routes/redirect-to-help-center.jsx"),
  route("safety", "pages/SafetyInformation.jsx"),
  route("cancellation-options", "pages/CancellationOptions.jsx"),
  route("contact", "pages/ContactUs.jsx"),
  route("accessibility", "pages/Accessibility.jsx"),
  route("faq", "pages/FAQ.jsx"),
  route("privacy", "pages/PrivacyPolicy.jsx"),
  route("terms-and-conditions", "pages/TermsAndConditions.jsx"),
  route("sitemap", "pages/Sitemap.jsx"),
  route("category-coming-soon/:categoryName", "pages/CategoryComingSoon.jsx"),
  route("refer", "pages/ReferHost.jsx"),
  // Client review mock-up only: not linked anywhere, noindex, synthetic data.
  route("preview/building-listing", "pages/BuildingListingPreview.jsx"),

  // Auth-flow pages -- no guard, no SEO value, unchanged components.
  route("login", "pages/LoginPage.jsx"),
  route("signup", "pages/SignupPage.jsx"),
  route("forgot-password", "pages/ForgotPassword.jsx"),
  route("impersonate", "pages/Impersonate.jsx"),
  route("support-access/:token", "pages/SupportAccessGrantScreen.jsx"),
  route("admin/login", "pages/AdminLogin.jsx"),

  // Phase 4: private/authenticated routes -- client-only (no loader),
  // grouped by which guard they need. Guard components and page
  // components are unchanged; only the registration format is new.
  layout("routes/layouts/private.jsx", [
    route("customer/saved", "pages/SavedSpaces.jsx"),
    route("memberships", "pages/MyMemberships.jsx"),
    route("customer/messages", "pages/ChatPage.jsx"),
    route("customer/messages/:id", "pages/ConversationPage.jsx"),
    route("customer/reviews", "pages/MyReviews.jsx"),
    route("customer/profile", "routes/customer-dashboard-profile.jsx"),
    route("customer/settings", "routes/customer-dashboard-settings.jsx"),
    route("dashboard/bookings", "pages/HostBookings.jsx"),
    route("dashboard/messages", "pages/ChatPage.jsx", { id: "dashboard-messages" }),
    route("dashboard/messages/:id", "pages/ConversationPage.jsx", { id: "dashboard-conversation" }),
    route("dashboard/profile", "routes/redirect-to-profile.jsx"),
    route("dashboard/settings", "routes/redirect-to-settings.jsx"),
    route("dashboard/saved", "pages/SavedSpaces.jsx", { id: "dashboard-saved" }),
    route("dashboard/reviews", "pages/MyReviews.jsx", { id: "dashboard-reviews" }),
    route("settings/*", "pages/Settings.jsx"),
    route("profile/*", "pages/Profile.jsx"),
    route("chat", "pages/ChatPage.jsx", { id: "chat-root" }),
    route("chat/:conversationId", "pages/Conversation.jsx"),
    route("notifications", "pages/Notifications.jsx"),
    route("support/tickets", "pages/MySupportTickets.jsx"),
    route("support/tickets/:id", "pages/SupportTicketThread.jsx"),
    route("host/create", "pages/CreateSpace.jsx", { id: "host-create-private" }),
    // Guests and hosts: payment emails send guests here.
    route("bookings/:id", "pages/BookingDetails.jsx"),
  ]),

  layout("routes/layouts/private-host.jsx", [
    route("host/listings", "pages/MyListings.jsx"),
    route("host/analytics", "pages/Analytics.jsx"),
    route("host/wallet", "pages/Wallet.jsx"),
    route("host/transactions", "pages/Transactions.jsx"),
    route("host/bookings", "pages/HostBookings.jsx", { id: "host-bookings-requirehost" }),
    route("host/calendar", "pages/HostCalendar.jsx"),
    route("host/memberships", "pages/HostMemberships.jsx"),
    route("host/availability/:listingId", "pages/PropertyAvailability.jsx"),
    route("availability/:id/availability", "pages/PropertyAvailability.jsx", { id: "availability-alt" }),
  ]),

  layout("routes/layouts/create-space-route.jsx", [
    route("create-space", "pages/CreateSpace.jsx", { id: "create-space-hostroute" }),
  ]),

  layout("routes/layouts/host-route.jsx", [
    route("dashboard", "pages/Dashboard.jsx"),
    route("my-bookings", "pages/MyBookings.jsx"),
    route("edit-space/:id", "pages/EditSpace.jsx"),
    route("my-listings", "pages/MyListings.jsx", { id: "my-listings-hostroute" }),
    route("property-availability", "pages/PropertyAvailability.jsx", { id: "property-availability-hostroute" }),
  ]),

  layout("routes/layouts/customer-route.jsx", [
    route("customer/dashboard", "routes/customer-dashboard-overview.jsx"),
    route("customer/bookings", "pages/MyBookings.jsx", { id: "customer-bookings" }),
    route("checkout/:bookingId", "pages/Checkout.jsx"),
    // Recurring / Multiple Dates: one checkout for every date in the series.
    route("checkout/series/:groupId", "pages/Checkout.jsx", { id: "checkout-series" }),
    // Post-payment page for a single booking (Checkout redirects here).
    route("booking/:id/confirmed", "pages/BookingConfirmed.jsx"),
  ]),

  layout("routes/layouts/admin-route.jsx", [
    route("admin", "pages/AdminDashboard.jsx"),
  ]),

  route("*", "pages/NotFound.jsx"),
];
