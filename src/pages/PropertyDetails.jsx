import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams, useLoaderData, useNavigate } from "react-router-dom";
import { data, redirect } from "react-router";
import { edgeCached } from "../utils/edgeCache";
import { AnimatePresence, motion } from "framer-motion";
import {
  Accessibility,
  AlertCircle,
  Camera,
  Car,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Coffee,
  Flag,
  Grid,
  Heart,
  Info,
  Lock,
  Map,
  MapPin,
  Monitor,
  Printer,
  Share2,
  Star,
  Users,
  UserCheck,
  Wifi,
  Wind,
  X,
} from "lucide-react";
import { toast } from "react-toastify";
import Navbar from "../components/Navbar";
import PropertyCard from "../components/PropertyCard";
import Footer from "../components/Footer";
import CalendarPicker from "../components/CalendarPicker";
import apiFetch from "../utils/apiClient";
import { apiFetch as apiFetchJson } from "../utils/api";
import { trackEvent } from "../utils/analytics";
import PlatformReviewModal from "../components/PlatformReviewModal";
import { minBookingHoursOf, rangeShorterThanMinimum } from "../utils/minBookingHours";
import { baseHourlyRate, calculateDailyPriceWithBreakdown, calculateHourlyPriceWithBreakdown, getLowestWeeklyRate, lowestHourlyRate } from "../utils/dayPricing";
import { getResponsiveImageProps, optimizedImageUrl } from "../utils/responsiveImage";
import { addExtras, pickExtras, quote as quotePrice } from "../utils/vatPricing";
import {
  recurringDays,
  recurringBookings,
  formatOccurrence,
  isOpenDay,
  openWeekdays,
  STANDARD_HOURS,
} from "../utils/recurringDates";
import { hostPublicName, verifiedCompanyName } from "../utils/hostName";
import useSiteText from "../hooks/useSiteText";
import { BuildingSummary, BuildingUnitsSection } from "../components/BuildingUnits";
import MembershipOffer from "../components/MembershipOffer";
import WeeklySlotBooking from "../components/WeeklySlotBooking";
import { fromPrice, isBuilding, unitAvailability as roomAvailability, unitsAvailableText } from "../utils/buildingListing";
import { flexibleHours, halfDaySlots } from "../utils/halfDay";
import { trackSite } from "../utils/siteEvents";
import HalfDayPicker from "../components/HalfDayPicker";
import HourPicker from "../components/HourPicker";
import { blocksText, dayBlocks, isAllDay } from "../utils/openingHours";
import ActivityPicker from "../components/ActivityPicker";
import ListingAtAGlance from "../components/ListingAtAGlance";
import { loadRelated } from "../utils/relatedListings";
import { listingSummary } from "../utils/listingSummary";
import { addOnPrice, addOnsOf, includedItems } from "../utils/includedItems";

const BRAND = {
  navy: "#0A1628",
  gold: "#305CDE",
  goldDark: "#254FC7",
  bg: "#FFFFFF",
  white: "#FFFFFF",
  text: "#111827",
  mid: "#6B7280",
  border: "#E5E7EB",
};

const MOCK_PROPERTY = {
  id: "shard-executive-suite",
  title: "The Shard Executive Suite",
  location: "London Bridge, London, SE1 9SG",
  category: "Office Space",
  capacity: 24,
  rating: 4.92,
  reviewCount: 47,
  badge: "Featured",
  description: `Welcome to The Shard Executive Suite — one of London's most prestigious commercial spaces, located on the 28th floor of The Shard with panoramic views across the City, Tower Bridge, and beyond.\n\nThis fully serviced executive suite is ideal for board meetings, executive offsites, private client meetings, and high-stakes negotiations. The space comes fully equipped with state-of-the-art AV technology, a dedicated reception team, and access to a private catering service.\n\nThe suite accommodates up to 24 guests in a boardroom configuration and can be reconfigured for presentation, classroom, or networking layouts. Natural light floods the space through floor-to-ceiling glass, and the iconic London skyline provides an unforgettable backdrop for any professional event.`,
  images: [
    "https://images.unsplash.com/photo-1497366811353-6870744d04b2?w=1200&q=80",
    "https://images.unsplash.com/photo-1497366216548-37526070297c?w=800&q=80",
    "https://images.unsplash.com/photo-1556761175-4b46a572b786?w=800&q=80",
    "https://images.unsplash.com/photo-1524758631624-e2822e304c36?w=800&q=80",
    "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?w=800&q=80",
  ],
  amenities: [
    { label: "High-Speed WiFi", icon: "Wifi" },
    { label: "AV Equipment", icon: "Monitor" },
    { label: "Air Conditioning", icon: "Wind" },
    { label: "Reception Service", icon: "UserCheck" },
    { label: "Catering Available", icon: "Coffee" },
    { label: "Parking (nearby)", icon: "Car" },
    { label: "Disabled Access", icon: "Accessibility" },
    { label: "CCTV Security", icon: "Camera" },
    { label: "24/7 Access", icon: "Clock" },
    { label: "Printing/Copying", icon: "Printer" },
  ],
  pricing: [
    { unit: "hour", price: 85, label: "Per Hour", min: "1 hour minimum" },
    { unit: "day", price: 580, label: "Per Day", min: "Full day (9am-6pm)" },
    { unit: "week", price: 2400, label: "Per Week", min: "Mon-Fri included" },
    { unit: "month", price: 7800, label: "Per Month", min: "Rolling monthly" },
  ],
  host: {
    name: "James Thornton",
    company: "Shard Commercial Properties Ltd",
    avatar:
      "https://images.unsplash.com/photo-1560250097-0b93528c311a?w=100&q=80",
    verified: true,
    responseRate: 98,
    responseTime: "within 1 hour",
    joinedYear: 2021,
    totalListings: 4,
  },
  reviews: [
    {
      id: 1,
      author: "Sarah M.",
      avatar:
        "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=60&q=80",
      rating: 5,
      date: "March 2026",
      text: "Absolutely stunning space. The views alone are worth it. Our client was incredibly impressed and the reception team were professional throughout. Will book again for our next quarterly review.",
    },
    {
      id: 2,
      author: "Ahmed K.",
      avatar:
        "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=60&q=80",
      rating: 5,
      date: "February 2026",
      text: "Perfect for our board meeting. AV setup was flawless, the catering was excellent, and James was very responsive to all our questions. The space is even better in person than in the photos.",
    },
    {
      id: 3,
      author: "Priya S.",
      avatar:
        "https://images.unsplash.com/photo-1487412720507-e7ab37603c6f?w=60&q=80",
      rating: 4,
      date: "January 2026",
      text: "Great space overall. Only minor issue was parking validation took a while to sort. The space itself is world-class and the location is unbeatable for central London.",
    },
    {
      id: 4,
      author: "Tom W.",
      avatar:
        "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=60&q=80",
      rating: 5,
      date: "December 2025",
      text: "We used this for a full-day strategy session with 18 people. Plenty of space, great natural light, and the AV worked perfectly for our video calls with the US team. Highly recommend.",
    },
  ],
  ratingBreakdown: { 5: 38, 4: 7, 3: 2, 2: 0, 1: 0 },
  rules: [
    "No smoking anywhere in the building",
    "Catering must be pre-arranged 48hrs in advance",
    "Maximum 24 guests at any time",
    "Access via reception — photo ID required",
    "Cancellation: more than 72 hours notice for full refund",
  ],
  location_detail: {
    lat: 51.5045,
    lng: -0.0865,
    description:
      "Located in The Shard, London Bridge Street, SE1 9SG. 2 minutes walk from London Bridge Station (Jubilee & Northern lines, National Rail). Nearest parking: Q-Park London Bridge.",
  },
};

const SIMILAR_SPACES = [
  {
    id: 2,
    title: "Canary Wharf Boardroom",
    location: "Canary Wharf, London",
    category: "Meeting Rooms",
    price: 120,
    priceUnit: "hour",
    rating: 4.85,
    reviewCount: 31,
    badge: "Popular",
    image:
      "https://images.unsplash.com/photo-1556761175-4b46a572b786?w=600&q=80",
  },
  {
    id: 10,
    title: "Mayfair Private Members Office",
    location: "Mayfair, London",
    category: "Office Space",
    price: 5500,
    priceUnit: "month",
    rating: 4.95,
    reviewCount: 12,
    badge: "Featured",
    image:
      "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?w=600&q=80",
  },
  {
    id: 7,
    title: "Birmingham Conference Centre",
    location: "Digbeth, Birmingham",
    category: "Meeting Rooms",
    price: 90,
    priceUnit: "hour",
    rating: 4.6,
    reviewCount: 33,
    badge: null,
    image:
      "https://images.unsplash.com/photo-1517502884422-41eaead166d4?w=600&q=80",
  },
];

const ICON_MAP = {
  Wifi,
  Monitor,
  Wind,
  UserCheck,
  Coffee,
  Car,
  Accessibility,
  Camera,
  Clock,
  Printer,
  Check,
};

const WEEKDAY_LABELS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const OPEN_DAY_SHORT = {
  Monday: "Mon",
  Tuesday: "Tue",
  Wednesday: "Wed",
  Thursday: "Thu",
  Friday: "Fri",
  Saturday: "Sat",
  Sunday: "Sun",
};

const SECTION_REVEAL = {
  initial: { opacity: 0, y: 28 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: "-80px" },
  transition: { duration: 0.55, ease: "easeOut" },
};

const getAmenityIcon = (amenity = "") => {
  const value = amenity.toLowerCase();
  if (value.includes("wifi")) return "Wifi";
  if (value.includes("park")) return "Car";
  if (value.includes("av") || value.includes("monitor") || value.includes("screen")) {
    return "Monitor";
  }
  if (value.includes("kitchen") || value.includes("coffee") || value.includes("catering")) {
    return "Coffee";
  }
  if (value.includes("reception")) return "UserCheck";
  if (value.includes("air") || value.includes("vent")) return "Wind";
  if (value.includes("disabled")) return "Accessibility";
  if (value.includes("cctv") || value.includes("camera") || value.includes("security")) {
    return "Camera";
  }
  if (value.includes("24/7") || value.includes("access")) return "Clock";
  if (value.includes("print")) return "Printer";
  return "Check";
};

const formatOpenDays = (openDays = []) => {
  if (!openDays.length) return "Availability on request";

  const normalized = openDays.map((day) => OPEN_DAY_SHORT[day] || day.slice(0, 3));
  const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri"];
  const everyDay = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

  if (normalized.join(",") === weekdays.join(",")) return "Mon - Fri";
  if (normalized.join(",") === everyDay.join(",")) return "Mon - Sun";

  return normalized.join(", ");
};

const getPricingValue = (value) => {
  if (value === null || value === undefined || value === "") return null;

  if (typeof value === "object") {
    if (!value.enabled || value.price === null || value.price === undefined || value.price === "") {
      return null;
    }
    const numericValue = Number(value.price);
    return Number.isFinite(numericValue) ? numericValue : null;
  }

  const numericValue = Number(value);
  return Number.isFinite(numericValue) ? numericValue : null;
};

const pickPricingValue = (...values) => {
  for (const value of values) {
    const parsedValue = getPricingValue(value);
    if (parsedValue !== null) return parsedValue;
  }

  return null;
};

const buildPricingTiers = (pricing = {}) =>
  [
    {
      unit: "hour",
      price: pickPricingValue(pricing.hourly, pricing.hourlyPrice),
      label: "Per Hour",
      min: "1 hour minimum",
    },
    {
      unit: "day",
      price: pickPricingValue(pricing.daily, pricing.weekdayPrice),
      label: "Per Day",
      min: "Full day booking",
    },
    {
      unit: "week",
      price: pickPricingValue(pricing.weekly),
      label: "Per Week",
      min:
        pricing.graduatedWeekly?.enabled && pricing.graduatedWeekly.thresholdWeeks
          ? `Weekly booking — then £${pricing.graduatedWeekly.rateAfterThreshold}/wk after ${pricing.graduatedWeekly.thresholdWeeks} wks`
          : "Weekly booking",
    },
    {
      unit: "month",
      price: pickPricingValue(pricing.monthly),
      label: "Per Month",
      min: "Rolling monthly",
    },
  ].filter((tier) => tier.price !== null && tier.price !== undefined && tier.price !== "");

const normalizePropertyData = (property) => {
  if (!property) return null;

  const hostName = hostPublicName(property.host);
  const location = [
    property.location?.city,
    property.location?.country,
  ]
    .filter(Boolean)
    .join(", ");
  const fullAddress = [
    property.location?.address,
    property.location?.city,
    property.location?.country,
  ]
    .filter(Boolean)
    .join(", ");
  // coverImage is set to images[0] on every save (see Property.coverImage in
  // the server schema/routes), so prepending it unconditionally duplicated
  // the first photo in every gallery -- de-dupe instead of blindly
  // concatenating, so a listing only ever shows its cover photo once.
  const baseImages = (property.images || []).filter(Boolean);
  const imageList = property.coverImage
    ? [property.coverImage, ...baseImages.filter((img) => img !== property.coverImage)]
    : baseImages;
  const pricing = buildPricingTiers(property.pricing || {});
  const amenities = (property.features?.amenities || []).map((amenity) => ({
    label: amenity,
    icon: getAmenityIcon(amenity),
  }));
  const rules = property.houseRules
    ? property.houseRules
        .split(/\r?\n/)
        .map((rule) => rule.trim())
        .filter(Boolean)
    : [];
  const reviews = (property.reviews || []).map((review, index) => ({
    id: review._id || review.id || `review-${index}`,
    author:
      review.author?.displayName ||
      [review.author?.firstName, review.author?.lastName].filter(Boolean).join(" ") ||
      review.user?.displayName ||
      [review.user?.firstName, review.user?.lastName].filter(Boolean).join(" ") ||
      "Guest",
    avatar:
      review.author?.profileImage ||
      review.user?.profileImage ||
      property.host?.profileImage ||
      property.coverImage ||
      "",
    rating: review.rating || 0,
    date: review.createdAt
      ? new Date(review.createdAt).toLocaleDateString("en-GB", {
          month: "short",
          year: "numeric",
        })
      : "",
    text: review.comment || review.text || "",
  }));
  const derivedRatingBreakdown = reviews.reduce(
    (accumulator, review) => {
      if (review.rating >= 1 && review.rating <= 5) {
        accumulator[review.rating] += 1;
      }
      return accumulator;
    },
    { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 }
  );
  const reviewCount = property.reviewNumber || property.reviewCount || reviews.length || 0;
  const rating = property.rating || "New";
  const latitude = property.coordinates?.lat ?? property.coordinates?.latitude ?? null;
  const longitude = property.coordinates?.lng ?? property.coordinates?.longitude ?? null;
  const openDays = property.availability?.openDays || [];
  const openTime = property.availability?.openTime || "";
  const closeTime = property.availability?.closeTime || "";

  return {
    ...property,
    title: property.title || "Untitled space",
    location,
    category: property.category?.name || property.category || "",
    capacity:
      property.features?.capacity ||
      property.features?.maxGuests ||
      property.features?.seatCapacity ||
      0, // unknown: show nothing rather than "Up to 1 person"
    rating,
    reviewCount,
    badge: property.bookingSettings?.instantBook ? "Instant Book" : "Request to Book",
    description: property.description || "",
    images: imageList.length ? imageList : [""],
    amenities,
    pricing,
    host: {
      name: hostName,
      company: verifiedCompanyName(property.host) || "",
      avatar: property.host?.profileImage || property.host?.avatar || property.coverImage || "",
      verified: Boolean(property.host?.venComeVerified),
      venComeVerified: Boolean(property.host?.venComeVerified),
      responseRate: property.host?.responseRate || 0,
      responseTime: property.host?.responseTime || "soon",
      joinedYear:
        property.host?.joinedYear ||
        (property.host?.createdAt ? new Date(property.host.createdAt).getFullYear() : ""),
      totalListings: property.host?.totalListings || 0,
    },
    reviews,
    ratingBreakdown: property.ratingBreakdown || derivedRatingBreakdown,
    rules,
    location_detail: {
      lat: latitude,
      lng: longitude,
      description:
        location ||
        "Location details will be shared after your booking is confirmed.",
    },
    availabilityLabel: formatOpenDays(openDays),
    availabilityHours: property.availability?.is24Hours
      ? "Open 24 hours"
      : property.availability?.hoursMode === "custom"
      ? "Varies by day"
      : openTime && closeTime
      ? blocksText(dayBlocks(1, property.availability))
      : "Hours available on request",
    availabilityDayHours:
      property.availability?.hoursMode === "custom"
        ? ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"].map((day, index) => {
            const weekday = (index + 1) % 7;
            const label = isAllDay(weekday, property.availability)
              ? "Open 24 hours"
              : blocksText(dayBlocks(weekday, property.availability)) || "Closed";
            return { day, label };
          })
        : null,
    bookingTypeLabel: property.bookingSettings?.instantBook
      ? "Instant Book"
      : "Request to Book",
  };
};

// Offsets a real lat/lng by 200-400m in a direction deterministically
// derived from `seed` (typically the property id), so the public map
// shows a consistent approximate vicinity rather than the exact building.
const jitterCoordinates = (lat, lng, seed, minMeters = 200, maxMeters = 400) => {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash << 5) - hash + seed.charCodeAt(i);
    hash |= 0;
  }
  const angle = (Math.abs(hash) % 360) * (Math.PI / 180);
  const distance = minMeters + (Math.abs(hash >> 8) % (maxMeters - minMeters));
  const dLat = (distance * Math.cos(angle)) / 111320;
  const dLng = (distance * Math.sin(angle)) / (111320 * Math.cos((lat * Math.PI) / 180));
  return { lat: lat + dLat, lng: lng + dLng };
};

const startOfDay = (date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate());

const isSameDay = (firstDate, secondDate) =>
  Boolean(
    firstDate &&
      secondDate &&
      firstDate.getFullYear() === secondDate.getFullYear() &&
      firstDate.getMonth() === secondDate.getMonth() &&
      firstDate.getDate() === secondDate.getDate()
  );

const formatCurrency = (value) =>
  `£${new Intl.NumberFormat("en-GB").format(Math.round(value))}`;

const formatDateLabel = (date) =>
  date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

const getDayDifferenceInclusive = (startDate, endDate) =>
  Math.round((startOfDay(endDate) - startOfDay(startDate)) / 86400000) + 1;

const createMonthDays = (visibleMonth) => {
  const firstDay = new Date(
    visibleMonth.getFullYear(),
    visibleMonth.getMonth(),
    1
  );
  const lastDay = new Date(
    visibleMonth.getFullYear(),
    visibleMonth.getMonth() + 1,
    0
  );

  const leading = Array.from({ length: firstDay.getDay() }, (_, index) => ({
    key: `leading-${index}`,
    date: null,
  }));

  const current = Array.from({ length: lastDay.getDate() }, (_, index) => ({
    key: `day-${index + 1}`,
    date: new Date(
      visibleMonth.getFullYear(),
      visibleMonth.getMonth(),
      index + 1
    ),
  }));

  const trailingCount = (7 - ((leading.length + current.length) % 7)) % 7;
  const trailing = Array.from({ length: trailingCount }, (_, index) => ({
    key: `trailing-${index}`,
    date: null,
  }));

  return [...leading, ...current, ...trailing];
};

const isBetweenDates = (date, startDate, endDate) =>
  Boolean(
    date &&
      startDate &&
      endDate &&
      startOfDay(date) > startOfDay(startDate) &&
      startOfDay(date) < startOfDay(endDate)
  );

const hasBlockedDates = (startDate, endDate, unavailableSet) => {
  const cursor = new Date(startDate);
  cursor.setDate(cursor.getDate() + 1);

  while (startOfDay(cursor) < startOfDay(endDate)) {
    const key = cursor.toDateString();
    if (unavailableSet.has(key)) {
      return true;
    }
    cursor.setDate(cursor.getDate() + 1);
  }

  return false;
};

// Builds the explicit "N unit(s) × £price/unit = £total" breakdown string
// shown alongside every price total, so the figure can never be misread as
// a flat price regardless of how many units are being booked.
const formatBreakdown = (units, unitWord, price, subtotal) =>
  `${units} ${unitWord}${units !== 1 ? "s" : ""} × £${price.toLocaleString()}/${unitWord} = £${subtotal.toLocaleString()}`;

// Used instead of formatBreakdown when customDayPricing makes the rate
// vary across the booking, so the flat "N days x £X" line doesn't lie
// about what's actually being charged per day.
const formatDayBreakdown = (breakdown) =>
  breakdown
    .map(
      ({ date, rate }) =>
        `${date.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })} — £${rate.toLocaleString()}`
    )
    .join(", ");

const hasRateVariance = (breakdown) =>
  breakdown.length > 1 && breakdown.some((b) => b.rate !== breakdown[0].rate);

// The listing's usual daily rate. `tier.price` is the cheapest day ("From £X"),
// so it can't be the base when some days cost less than usual.
const dailyBaseRate = (pricing, fallback) => Number(pricing?.daily) || Number(pricing?.weekdayPrice) || fallback;

const getBookingMetrics = (tier, selectedDays, checkIn, checkOut, selectedStartDate, pricing, activity) => {
  if (!tier) {
    return { units: 0, label: "", breakdown: "", subtotal: 0 };
  }

  if (tier.unit === "hour") {
    if (!checkIn || !checkOut) return { units: 0, label: "", breakdown: "", subtotal: 0 };
    const start = new Date(checkIn);
    const end = new Date(checkOut);
    const diffMs = end - start;
    if (diffMs <= 0) return { units: 0, label: "", breakdown: "", subtotal: 0 };
    const hours = Math.max(1, diffMs / (1000 * 60 * 60));
    const roundedHours = Math.round(hours * 10) / 10;
    const { totalPrice: subtotal } = calculateHourlyPriceWithBreakdown(start, roundedHours, pricing, activity);
    return {
      units: roundedHours,
      label: `${roundedHours} hour${roundedHours !== 1 ? "s" : ""}`,
      breakdown: formatBreakdown(roundedHours, "hour", subtotal / roundedHours, subtotal),
      subtotal,
    };
  }

  if (tier.unit === "halfday") {
    if (!checkIn || !checkOut) return { units: 0, label: "", breakdown: "", subtotal: 0 };
    const hours = flexibleHours(pricing);
    const word = hours ? `${hours}-hour block` : "half day";
    const breakdown = hours ? `${word}: £${tier.price.toLocaleString()}` : formatBreakdown(1, word, tier.price, tier.price);
    return { units: 1, label: `1 ${word}`, breakdown, subtotal: tier.price };
  }

  if (!selectedDays) return { units: 0, label: "", breakdown: "", subtotal: 0 };

  // DAY tier: the customer clicks individual calendar days they want to use
  // (e.g. Mon+Tue = 2 full days of use), so `selectedDays` -- the inclusive
  // count of days picked -- is billed directly. This must stay in sync with
  // how handleBooking() builds the checkOut date sent to the backend (the
  // +1 day offset there, gated to the "day" tier only), so the price shown
  // here always matches what gets charged.
  if (tier.unit === "day") {
    if (!selectedStartDate) return { units: 0, label: "", breakdown: "", subtotal: 0 };
    const { totalPrice: subtotal, breakdown: dayBreakdown } = calculateDailyPriceWithBreakdown(
      selectedStartDate,
      selectedDays,
      dailyBaseRate(pricing, tier.price),
      pricing?.customDayPricing
    );
    return {
      units: selectedDays,
      label: `${selectedDays} day${selectedDays !== 1 ? "s" : ""}`,
      breakdown: hasRateVariance(dayBreakdown)
        ? formatDayBreakdown(dayBreakdown)
        : formatBreakdown(selectedDays, "day", tier.price, subtotal),
      subtotal,
    };
  }

  // WEEK/MONTH/YEAR tiers: checkOut here is already an exclusive boundary
  // (the date picker auto-advances checkOut by whole units from checkIn --
  // e.g. checkIn 14 Jul + 1 week = checkOut 21 Jul), matching how the
  // backend counts calendar-day gaps. Using `selectedDays` (inclusive count)
  // directly here would double-count the boundary day and round a clean
  // 1-week span up to 2 weeks, so the exclusive day gap (selectedDays - 1)
  // is used instead, same as before the DAY-tier fix above.
  const dayGap = selectedDays > 1 ? selectedDays - 1 : selectedDays;

  if (tier.unit === "week") {
    const units = Math.max(1, Math.ceil(dayGap / 7));
    const subtotal = units * tier.price;
    return {
      units,
      label: `${units} week${units !== 1 ? "s" : ""}`,
      breakdown: formatBreakdown(units, "week", tier.price, subtotal),
      subtotal,
    };
  }

  if (tier.unit === "month") {
    const units = Math.max(1, Math.ceil(dayGap / 31));
    const subtotal = units * tier.price;
    return {
      units,
      label: `${units} month${units !== 1 ? "s" : ""}`,
      breakdown: formatBreakdown(units, "month", tier.price, subtotal),
      subtotal,
    };
  }

  if (tier.unit === "year") {
    const units = Math.max(1, Math.ceil(dayGap / 366));
    const subtotal = units * tier.price;
    return {
      units,
      label: `${units} year${units !== 1 ? "s" : ""}`,
      breakdown: formatBreakdown(units, "year", tier.price, subtotal),
      subtotal,
    };
  }

  return { units: 0, label: "", breakdown: "", subtotal: 0 };
};

const DURATION_BY_UNIT = {
  hour: "hourly",
  halfday: "halfDay",
  day: "daily",
  week: "weekly",
  month: "monthly",
  year: "annual",
};

const formatInputDateValue = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const formatInputDateTimeValue = (date) => {
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${formatInputDateValue(date)}T${hours}:${minutes}`;
};

const formatBookingInputValue = (date, duration, boundary = "start") => {
  const nextDate = new Date(date);

  if (duration === "hourly") {
    if (nextDate.getHours() === 0 && nextDate.getMinutes() === 0) {
      nextDate.setHours(boundary === "start" ? 9 : 17, 0, 0, 0);
    }
    return formatInputDateTimeValue(nextDate);
  }

  return formatInputDateValue(nextDate);
};

const parseBookingInputValue = (value, duration, boundary = "start") => {
  if (!value) return null;
  if (duration === "hourly") return new Date(value);
  return new Date(`${value}T${boundary === "end" ? "23:59" : "00:00"}:00`);
};

export async function loader({ params, request }) {
  // A failed API call must not render a live listing as "not found" with a
  // 200 -- Google records that as a soft 404 and drops the page. Retry once,
  // then answer 404 only when the listing really doesn't exist, and 503
  // (retry later) for anything else. The component re-fetches client-side
  // when property is null, so human visitors still get the listing.
  let res = null;
  // A room of a building lives at /property/<buildingSlug>/<roomSlug>.
  const apiPath = params.roomSlug ? `${params.buildingSlug}/rooms/${params.roomSlug}` : params.id;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      res = await fetch(`${import.meta.env.VITE_API_URL}/properties/${apiPath}`);
      if (res.ok || res.status === 404) break;
    } catch {
      res = null;
    }
  }
  if (res?.status === 404) return data({ property: null }, { status: 404 });
  if (!res?.ok) return data({ property: null }, { status: 503, headers: { "Retry-After": "120" } });
  const body = await res.json();
  const property = body.property || body;
  // A room's page is the nested /property/<building>/<room> path: send old
  // /property/<roomIdOrSlug> links there, and fix a stale building slug.
  if (property?.listingType === "unit" && property.path) {
    const search = new URL(request.url).search;
    const requested = decodeURIComponent(new URL(request.url).pathname).replace(/\/$/, "");
    if (!params.roomSlug || requested !== property.path) {
      return redirect(`${property.path}${search}`, 301);
    }
    return edgeCached({ property, related: await loadRelated(property, import.meta.env.VITE_API_URL) });
  }
  // Canonicalize old ObjectId links to the slug URL once one exists, so
  // search engines index a single URL per listing instead of two. Keep the
  // query string (e.g. Checkout.jsx's ?success=true&bookingId=...) so the
  // post-checkout success modal and GA4 purchase event still fire.
  if (property?.slug && params.id !== property.slug) {
    const search = new URL(request.url).search;
    return redirect(`/property/${property.slug}${search}`, 301);
  }
  return edgeCached({ property, related: await loadRelated(property, import.meta.env.VITE_API_URL) });
}

// Pass the loader's headers through so edgeCached() responses carry their
// Cache-Control on both the HTML and the /<page>.data navigation response.
export function headers({ loaderHeaders }) {
  return loaderHeaders;
}

export function meta({ data }) {
  const prop = data?.property;
  if (!prop) return [{ title: "Space not found | VenCome" }, { name: "robots", content: "noindex" }];

  const title = `${prop.title} | VenCome`;
  const location = [prop.location?.city, prop.location?.country].filter(Boolean).join(", ");
  // First price tier the host has set, so office listings priced by the
  // week or month don't send Google a price of 0.
  const p = prop.pricing || {};
  const tiers = [
    [p.hourly || p.hourlyPrice, "HOUR"],
    [p.daily || p.weekdayPrice, "DAY"],
    [p.weekly, "WEEK"],
    [p.monthly, "MONTH"],
    [p.annual, "YEAR"],
  ];
  const [price, priceUnit] = tiers.find(([amount]) => Number(amount) > 0) || [0, ""];
  const description = isBuilding(prop)
    ? `${prop.title} in ${location}: ${unitsAvailableText(prop.unitsAvailable)}. ${prop.description?.slice(0, 120) || "Rooms and studios available on VenCome."}`
    : `Book ${prop.title} in ${location}. ${prop.description?.slice(0, 120) || "Professional commercial space available on VenCome."}`;
  const image = prop.coverImage || "https://www.vencome.com/vencome-og.jpg";
  const url = `https://www.vencome.com${prop.path || `/property/${prop.slug || prop._id}`}`;

  return [
    { title },
    { name: "description", content: description },
    { property: "og:title", content: title },
    { property: "og:description", content: description },
    { property: "og:image", content: image },
    { property: "og:url", content: url },
    { name: "twitter:title", content: title },
    { name: "twitter:description", content: description },
    { name: "twitter:image", content: image },
    { tagName: "link", rel: "canonical", href: url },
    {
      "script:ld+json": {
        "@context": "https://schema.org",
        "@type": "Product",
        name: prop.title,
        description,
        image,
        url,
        // No offer at all when the listing has no price, rather than a price of 0.
        ...(price > 0 ? { offers: {
          "@type": "Offer",
          price,
          priceCurrency: "GBP",
          priceSpecification: {
            "@type": "UnitPriceSpecification",
            price,
            priceCurrency: "GBP",
            unitText: priceUnit,
          },
          availability: "https://schema.org/InStock",
          seller: { "@type": "Organization", name: "VenCome" },
        } } : {}),
        address: {
          "@type": "PostalAddress",
          addressLocality: prop.location?.city || "",
          addressCountry: prop.location?.country || "GB",
        },
        // Google requires AggregateRating to reflect real reviews -- only
        // include it once this listing actually has at least one, rather
        // than shipping a 0-review rating on every listing.
        ...(prop.reviewNumber > 0
          ? {
              aggregateRating: {
                "@type": "AggregateRating",
                ratingValue: prop.rating,
                reviewCount: prop.reviewNumber,
              },
            }
          : {}),
      },
    },
  ];
}

export default function PropertyDetails() {
  const { id: idParam, buildingSlug, roomSlug } = useParams();
  // What identifies the listing to the API: the id or slug, or building/room.
  const id = roomSlug ? `${buildingSlug}/rooms/${roomSlug}` : idParam;
  const navigate = useNavigate();
  const loaderData = useLoaderData();
  const today = startOfDay(new Date());
  const [property, setProperty] = useState(loaderData?.property || null);
  const [loading, setLoading] = useState(!loaderData?.property);
  // "not_found" only for a real 404; "failed" for a 5xx or network error.
  const [loadError, setLoadError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  // Which id the listing on screen belongs to, so a failed background
  // re-fetch keeps it instead of replacing it with an error page.
  const loadedIdRef = useRef(loaderData?.property ? id : null);
  const [isSaved, setIsSaved] = useState(false);
  const [saveLoading, setSaveLoading] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);

  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [hideNavbarForLightbox, setHideNavbarForLightbox] = useState(false);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [lightboxDirection, setLightboxDirection] = useState(1);
  const [expandedDescription, setExpandedDescription] = useState(false);
  const [selectedPricingTier, setSelectedPricingTier] = useState(0);
  const [selectedDuration, setSelectedDuration] = useState("hourly");
  const [visibleMonth, setVisibleMonth] = useState(
    new Date(today.getFullYear(), today.getMonth(), 1)
  );
  const [selectedDurationType, setSelectedDurationType] = useState(null);
  const [bookingMode, setBookingMode] = useState("single");
  // Lease (a monthly price with a minimum term): start date + how many months.
  const [leaseConfig, setLeaseConfig] = useState({ startDate: "", months: 0 });
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [selectedDates, setSelectedDates] = useState([]);
  const [recurringConfig, setRecurringConfig] = useState({
    startDate: "",
    frequency: "weekly",
    occurrences: 1,
    weekdays: [],
  });
  const [guests, setGuests] = useState(1);
  // Names of the add-ons the guest ticked (single bookings only).
  const [chosenAddOns, setChosenAddOns] = useState([]);
  // Hours or days wanted of each add-on charged that way.
  const [addOnAmounts, setAddOnAmounts] = useState({});
  const [bookingReason, setBookingReason] = useState("");
  const [bookingLoading, setBookingLoading] = useState(false);
  const [bookingError, setBookingError] = useState(null);
  const [bookingSuccess, setBookingSuccess] = useState(false);
  const [canPromptPlatformReview, setCanPromptPlatformReview] = useState(false);
  const [showPlatformReview, setShowPlatformReview] = useState(false);
  const [selectedStartDate, setSelectedStartDate] = useState(null);
  const [selectedEndDate, setSelectedEndDate] = useState(null);
  const [expandedReviews, setExpandedReviews] = useState({});
  const [showAllReviews, setShowAllReviews] = useState(false);
  const related = loaderData?.related;
  const [similarSpaces, setSimilarSpaces] = useState(related?.similar || []);
  const [showEnquiryModal, setShowEnquiryModal] = useState(false);
  const [bookedDates, setBookedDates] = useState([]);
  const [unitAvailability, setUnitAvailability] = useState(null);
  const [enquiryMessage, setEnquiryMessage] = useState("");
  const [enquiryLoading, setEnquiryLoading] = useState(false);
  const [enquiryError, setEnquiryError] = useState(null);
  const [showTermsGate, setShowTermsGate] = useState(false);
  const [termsGateChecked, setTermsGateChecked] = useState(false);

  useEffect(() => {
    if (property?._id) trackSite("listing_view", { propertyId: property._id });
  }, [property?._id]);

  const bookingSidebarRef = useRef(null);
  const calendarRef = useRef(null);
  const propertyView = useMemo(() => normalizePropertyData(property), [property]);
  // What the guest is booking for, when the host prices activities differently.
  const [activity, setActivity] = useState("");
  const blockHours = flexibleHours(property?.pricing);
  const hasHalfDay = blockHours > 0 || halfDaySlots(property?.pricing).length > 0;
  const enabledPricingOptions = property
    ? ["hourly", "halfDay", "daily", "weekly", "monthly", "annual"]
        .map((key) => {
          if (key === "halfDay" && !hasHalfDay) return null;
          let price = null;

          const val = property.pricing?.[key];
          if (typeof val === "object" && val !== null) {
            if (val.enabled && val.price && parseFloat(val.price) > 0) {
              price = parseFloat(val.price);
            }
          } else if (typeof val === "number" && val > 0) {
            price = val;
          } else if (typeof val === "string" && parseFloat(val) > 0) {
            price = parseFloat(val);
          }

          if (!price && key === "hourly" && property.pricing?.hourlyPrice > 0) {
            price = property.pricing.hourlyPrice;
          }
          if (!price && key === "daily" && property.pricing?.weekdayPrice > 0) {
            price = property.pricing.weekdayPrice;
          }

          if (!price) return null;

          return {
            key,
            label: {
              hourly: "Per Hour",
              halfDay: blockHours ? `${blockHours} Hours` : "Half Day",
              daily: "Per Day",
              weekly: "Per Week",
              monthly: "Per Month",
              annual: "Per Year",
            }[key],
            price,
            unit: {
              hourly: "/hr",
              halfDay: blockHours ? `/${blockHours} hours` : "/half day",
              daily: "/day",
              weekly: "/week",
              monthly: "/month",
              annual: "/year",
            }[key],
          };
        })
        .filter(Boolean)
    : [];

  const getPriceForDisplay = (key) => {
    const pricing = property?.pricing;
    if (!pricing) return null;

    // hourly/daily can have day-of-week overrides -- show the cheapest
    // possible rate across the week rather than implying a flat price.
    const adjust = (base) => {
      if (!base) return base;
      if (key === "hourly") return lowestHourlyRate(pricing) || base;
      return key === "daily" ? getLowestWeeklyRate(base, pricing.customDayPricing) : base;
    };

    const val = pricing[key];
    if (typeof val === "object" && val !== null) {
      if (val.enabled && val.price && parseFloat(val.price) > 0) return adjust(parseFloat(val.price));
      return null;
    }
    if (typeof val === "number" && val > 0) return adjust(val);
    if (typeof val === "string" && parseFloat(val) > 0) return adjust(parseFloat(val));

    if (key === "hourly" && pricing.hourlyPrice > 0) return adjust(pricing.hourlyPrice);
    if (key === "daily" && pricing.weekdayPrice > 0) return adjust(pricing.weekdayPrice);

    return null;
  };

  const pricingOptions = useMemo(
    () =>
      [
        {
          unit: "hour",
          price: getPriceForDisplay("hourly"),
          label: "Per Hour",
          min: "1 hour minimum",
        },
        {
          unit: "halfday",
          price: hasHalfDay ? getPriceForDisplay("halfDay") : null,
          label: blockHours ? `${blockHours} Hours` : "Half Day",
          min: blockHours ? "Start at any time" : "Morning or afternoon",
        },
        {
          unit: "day",
          price: getPriceForDisplay("daily"),
          label: "Per Day",
          min: "Full day booking",
        },
        {
          unit: "week",
          price: getPriceForDisplay("weekly"),
          label: "Per Week",
          min:
            property?.pricing?.graduatedWeekly?.enabled && property.pricing.graduatedWeekly.thresholdWeeks
              ? `Weekly booking — then £${property.pricing.graduatedWeekly.rateAfterThreshold}/wk after ${property.pricing.graduatedWeekly.thresholdWeeks} wks`
              : "Weekly booking",
        },
        {
          unit: "month",
          price: getPriceForDisplay("monthly"),
          label: "Per Month",
          min: "Rolling monthly",
        },
        {
          unit: "year",
          price: getPriceForDisplay("annual"),
          label: "Per Year",
          min: "Annual booking",
        },
      ].filter((tier) => tier.price !== null),
    [property]
  );

  useEffect(() => {
    let cancelled = false;
    const fetchProperty = async () => {
      // Booked dates load on their own, so a failure there can't hide the listing.
      const loadBookedDates = (propertyKey) =>
        fetch(`${import.meta.env.VITE_API_URL}/bookings/property/${propertyKey}/booked-dates`)
          .then((res) => (res.ok ? res.json() : null))
          .then((bookingData) => {
            if (!bookingData || cancelled) return;
            // closedDays: whole days members have picked.
            const closed = (bookingData.closedDays || []).map((day) => ({ day }));
            setBookedDates([...(bookingData.bookedDates || []), ...closed]);
          })
          .catch(() => {});
      // A room's id is only known once the room has loaded.
      if (!roomSlug) loadBookedDates(id);
      try {
        const propRes = await fetch(`${import.meta.env.VITE_API_URL}/properties/${id}`);
        if (!propRes.ok) {
          throw Object.assign(new Error("Couldn't load this listing"), { status: propRes.status });
        }
        const data = await propRes.json();
        const prop = data.property || data;
        if (cancelled) return;
        if (prop.listingType === "unit" && prop.path && !roomSlug) {
          window.location.replace(prop.path);
          return;
        }
        if (roomSlug) loadBookedDates(prop._id);
        setProperty(prop);
        setLoadError(null);
        loadedIdRef.current = id;
        // SEO meta tags (title/description/OG/canonical/JSON-LD) are now
        // handled declaratively by this route's meta() export + the SSR
        // loader above, instead of imperative DOM manipulation here.
      } catch (err) {
        if (cancelled) return;
        // Keep a listing that's already on screen; the server on Render can
        // be slow or fail briefly, and that doesn't mean the listing is gone.
        if (loadedIdRef.current === id) {
          console.error("Failed to refresh listing:", err);
          return;
        }
        setLoadError(err.status === 404 ? "not_found" : "failed");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    if (id) fetchProperty();
    return () => {
      cancelled = true;
    };
  }, [id, roomSlug, reloadKey]);

  // Guest-facing visibility into Property.unitsCount (e.g. "3 of 5 available
  // for these dates") -- only meaningful once both dates are picked, and
  // only for listings with more than one identical bookable unit. Purely
  // informational: the actual conflict enforcement still happens via the
  // existing 409 handling on submit.
  useEffect(() => {
    if (!property || !(property.unitsCount > 1) || !checkIn || !checkOut) {
      setUnitAvailability(null);
      return;
    }
    let cancelled = false;
    const fetchUnitAvailability = async () => {
      try {
        const res = await fetch(
          `${import.meta.env.VITE_API_URL}/bookings/property/${property._id}/unit-availability?checkIn=${encodeURIComponent(
            checkIn
          )}&checkOut=${encodeURIComponent(checkOut)}`
        );
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled) setUnitAvailability(data);
      } catch (err) {
        console.error("Failed to fetch unit availability:", err);
      }
    };
    fetchUnitAvailability();
    return () => {
      cancelled = true;
    };
  }, [property, checkIn, checkOut]);

  useEffect(() => {
    const intent = localStorage.getItem("vencome_booking_intent");
    if (!intent || !property) return;
    try {
      const saved = JSON.parse(intent);
      if (saved.propertyId !== property._id) return;
      if (saved.checkIn) setCheckIn(saved.checkIn);
      if (saved.checkOut) setCheckOut(saved.checkOut);
      if (saved.guests) setGuests(saved.guests);
      if (saved.bookingReason) setBookingReason(saved.bookingReason);
      if (saved.bookingMode) setBookingMode(saved.bookingMode);
      if (saved.selectedDurationType) setSelectedDurationType(saved.selectedDurationType);
      localStorage.removeItem("vencome_booking_intent");
    } catch (e) {
      localStorage.removeItem("vencome_booking_intent");
    }
  }, [property]);

  useEffect(() => {
    if (!property) return;

    const lat = property?.coordinates?.lat || property?.coordinates?.latitude;
    const lng = property?.coordinates?.lng || property?.coordinates?.longitude;

    // Exact street address is intentionally withheld from unauthenticated
    // visitors (see BookingDetails.jsx for the real address, shown only
    // after a booking is confirmed). Only city/country feed the map here.
    const cityCountry = [property?.location?.city, property?.location?.country]
      .filter(Boolean)
      .join(", ");

    if (!lat && !lng && !cityCountry) return;

    let cancelled = false;

    const waitForDivAndInit = () => {
      const mapDiv = document.getElementById("property-detail-map");
      if (!mapDiv) {
        if (!cancelled) setTimeout(waitForDivAndInit, 100);
        return;
      }

      const initMap = () => {
        if (cancelled) return;
        try {
          const exactCenter =
            lat && lng ? { lat: parseFloat(lat), lng: parseFloat(lng) } : null;
          const seed = String(property?._id || property?.id || cityCountry || "vencome-property");
          const fuzzyCenter = exactCenter
            ? jitterCoordinates(exactCenter.lat, exactCenter.lng, seed)
            : { lat: 51.5074, lng: -0.1278 };

          const map = new window.google.maps.Map(mapDiv, {
            center: fuzzyCenter,
            zoom: 14,
            mapTypeControl: false,
            streetViewControl: false,
            fullscreenControl: false,
          });

          setTimeout(() => {
            window.google.maps.event.trigger(map, "resize");
            map.setCenter(fuzzyCenter);
          }, 100);

          const drawVicinityCircle = (center) => {
            new window.google.maps.Circle({
              map,
              center,
              radius: 350,
              strokeColor: "#305CDE",
              strokeOpacity: 0.6,
              strokeWeight: 1,
              fillColor: "#305CDE",
              fillOpacity: 0.15,
            });
          };

          if (exactCenter) {
            drawVicinityCircle(fuzzyCenter);
          } else {
            const geocoder = new window.google.maps.Geocoder();
            geocoder.geocode({ address: cityCountry }, (results, status) => {
              if (status === "OK" && results[0]) {
                const loc = results[0].geometry.location;
                const geoCenter = jitterCoordinates(loc.lat(), loc.lng(), seed);
                map.setCenter(geoCenter);
                drawVicinityCircle(geoCenter);
              }
            });
          }
        } catch (err) {
          console.error("Map init error:", err);
        }
      };

      if (window.google?.maps) {
        initMap();
      } else {
        const existingScript = document.getElementById("google-maps-script");
        if (existingScript) {
          existingScript.addEventListener("load", initMap);
        } else {
          const script = document.createElement("script");
          script.id = "google-maps-script";
          script.src = `https://maps.googleapis.com/maps/api/js?key=${import.meta.env.VITE_GOOGLE_MAPS_API_KEY}&libraries=places,geocoding&language=en`;
          script.async = true;
          script.defer = true;
          script.onload = initMap;
          document.head.appendChild(script);
        }
      }
    };

    waitForDivAndInit();

    return () => {
      cancelled = true;
    };
  }, [property]);

  useEffect(() => {
    const fetchSimilarSpaces = async () => {
      if (!property) return;
      // The server already picked listings in the same city; the latest
      // listings are only a fallback.
      if (related?.similar?.length) {
        setSimilarSpaces(related.similar);
        return;
      }
      try {
        const response = await fetch(`${import.meta.env.VITE_API_URL}/properties?limit=6`);
        const data = await response.json();
        const all = data.properties || [];
        const filtered = all.filter((space) => space._id !== property._id).slice(0, 3);
        setSimilarSpaces(filtered);
      } catch (err) {
        console.error("Failed to fetch similar spaces:", err);
      }
    };

    fetchSimilarSpaces();
  }, [property, related]);

  useEffect(() => {
    const checkSaved = async () => {
      const token = localStorage.getItem("vencome_token");
      if (!token || !property?._id) return;
      try {
        const res = await apiFetch(`/properties/${property._id}/is-saved`);
        const data = await res.json();
        setIsSaved(data.isSaved || false);
      } catch (err) {
        console.error("Failed to check saved status:", err);
      }
    };
    checkSaved();
  }, [property?._id]);

  useEffect(() => {
    const navbar =
      document.querySelector("nav") ||
      document.querySelector("header") ||
      document.querySelector('[class*="Navbar"]') ||
      document.querySelector('[class*="navbar"]');

    if (navbar) {
      navbar.style.position = "fixed";
      navbar.style.top = "0";
      navbar.style.left = "0";
      navbar.style.right = "0";
      navbar.style.zIndex = "1000";
    }

    return () => {
      if (navbar) {
        navbar.style.zIndex = "";
      }
    };
  }, []);

  useEffect(() => {
    if (!propertyView) return;
    setSelectedPricingTier(0);
    setSelectedDuration(DURATION_BY_UNIT[pricingOptions?.[0]?.unit] || "hourly");
    setCheckIn("");
    setCheckOut("");
    setSelectedStartDate(null);
    setSelectedEndDate(null);
    setGuests(1);
    setBookingError(null);
  }, [propertyView, pricingOptions]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("success") === "true") {
      setBookingSuccess(true);
      trackEvent("purchase", {
        transaction_id: params.get("bookingId") || "",
        currency: "GBP",
        value: Number(params.get("value")) || 0,
      });
      // Clean the URL without reload
      window.history.replaceState({}, "", window.location.pathname);
      apiFetchJson({ endpoint: "/platform-reviews/should-prompt", method: "GET", showErrorToast: false })
        .then((res) => setCanPromptPlatformReview(!!res?.shouldPrompt))
        .catch(() => {});
    }
    if (params.get("cancel") === "true") {
      window.history.replaceState({}, "", window.location.pathname);
    }
  }, []);

  useEffect(() => {
    if (
      enabledPricingOptions.length > 0 &&
      !enabledPricingOptions.some((option) => option.key === selectedDurationType)
    ) {
      setSelectedDurationType(enabledPricingOptions[0].key);
    }
  }, [property, enabledPricingOptions, selectedDurationType]);

  const unitMap = { hourly: "hour", halfDay: "halfday", daily: "day", weekly: "week", monthly: "month", annual: "year" };
  const targetUnit = unitMap[selectedDurationType] || "hour";
  const selectedTier = pricingOptions?.find((t) => t.unit === targetUnit) || pricingOptions?.[0];

  useEffect(() => {
    if (!selectedTier?.unit) return;
    setSelectedDuration(DURATION_BY_UNIT[selectedTier.unit] || "hourly");
  }, [selectedTier?.unit]);

  useEffect(() => {
    if (selectedStartDate) {
      setCheckIn(formatBookingInputValue(selectedStartDate, selectedDuration, "start"));
    }
    if (selectedEndDate) {
      setCheckOut(formatBookingInputValue(selectedEndDate, selectedDuration, "end"));
    }
  }, [selectedStartDate, selectedEndDate, selectedDuration]);

  const unavailableDates = useMemo(() => {
    const set = new Set();
    const blocked = property?.blockedDates || [];
    const MS_PER_DAY = 24 * 60 * 60 * 1000;
    // An hourly booking/block only occupies part of a day -- walking every
    // calendar day it touches and marking the whole thing unavailable blocked
    // every OTHER hour that day too (reported: "hourly unit listing blocks
    // whole day in calendar"). While the user's viewing in hourly mode, skip
    // marking the day for any range shorter than a full 24h (a genuine
    // full-day block/booking still blocks the day either way). The server
    // independently re-checks the exact time range at booking time, so this
    // is purely a display fix, not a source of real double-booking.
    const addRange = (start, end) => {
      const startDate = new Date(start);
      const endDate = new Date(end);
      const spansFullDay = endDate - startDate >= MS_PER_DAY;
      if (selectedDurationType === "hourly" && !spansFullDay) return;
      const cursor = new Date(startDate);
      while (cursor <= endDate) {
        set.add(new Date(cursor).toDateString());
        cursor.setDate(cursor.getDate() + 1);
      }
    };
    blocked.forEach(({ start, end }) => addRange(start, end));
    bookedDates.forEach(({ start, end, day }) =>
      day ? set.add(new Date(`${day}T00:00:00`).toDateString()) : addRange(start, end),
    );
    return set;
  }, [property, bookedDates, selectedDurationType]);

  const calendarDays = useMemo(() => createMonthDays(visibleMonth), [visibleMonth]);

  const selectedDays = useMemo(() => {
    if (!selectedStartDate || !selectedEndDate) return 0;
    return getDayDifferenceInclusive(selectedStartDate, selectedEndDate);
  }, [selectedStartDate, selectedEndDate]);

  const bookingMetrics = useMemo(
    () =>
      getBookingMetrics(
        selectedTier,
        selectedDays,
        checkIn,
        checkOut,
        selectedStartDate,
        property?.pricing,
        activity
      ),
    [selectedTier, selectedDays, checkIn, checkOut, selectedStartDate, property?.pricing, activity]
  );

  // Recurring: every date the guest will book, each priced the way the
  // server prices it, so the form can list them all with the total.
  const recurringPreview = useMemo(() => {
    if (bookingMode !== "recurring" || !selectedTier) return null;
    const customDayPricing = property?.pricing?.customDayPricing;
    const dailyBase = dailyBaseRate(property?.pricing, selectedTier.price);
    const openDays = property?.availability?.openDays || [];
    // The start date is always booked, so it has to be a day the space is open.
    if (recurringConfig.startDate && !isOpenDay(recurringConfig.startDate, openDays)) {
      return { items: [], total: 0, unit: selectedTier.unit, startClosed: true };
    }
    const days = recurringDays({
      startDate: recurringConfig.startDate,
      frequency: recurringConfig.frequency,
      count: recurringConfig.occurrences,
      weekdays: recurringConfig.weekdays.filter((day) => openWeekdays(openDays).includes(day)),
      openDays,
    });
    const items = recurringBookings(days, selectedTier.unit, property?.availability || {}).map((range) => {
      let price = selectedTier.price;
      if (selectedTier.unit === "hour") {
        const hours = Math.round(((range.checkOut - range.checkIn) / (1000 * 60 * 60)) * 10) / 10;
        price = calculateHourlyPriceWithBreakdown(range.checkIn, hours, property?.pricing, activity).totalPrice;
      } else if (selectedTier.unit === "day") {
        price = calculateDailyPriceWithBreakdown(range.checkIn, 1, dailyBase, customDayPricing).totalPrice;
      }
      // Same pricing function the server uses: utilities + VAT on the core.
      const q = quotePrice({
        corePence: Math.round(price * 100),
        quantity: selectedTier.unit === "hour" ? Math.round(((range.checkOut - range.checkIn) / (1000 * 60 * 60)) * 10) / 10 : 1,
        tax: property?.pricing?.vat?.[VAT_KEY_BY_UNIT[selectedTier.unit]],
      });
      return { ...range, price: q.totalPence / 100, q };
    });
    const total = Math.round(items.reduce((sum, item) => sum + item.price, 0) * 100) / 100;
    const sum = (field) => items.reduce((acc, item) => acc + item.q[field], 0);
    const totals = { corePence: sum("corePence"), utilitiesPence: sum("utilitiesPence"), vatPence: sum("vatPence"), vatRatePct: items[0]?.q.vatRatePct };
    // Hourly listings without opening hours are booked for standard hours.
    const standardHours = items.some((item) => item.hours === STANDARD_HOURS);
    return { items, total, totals, unit: selectedTier.unit, standardHours };
  }, [bookingMode, selectedTier, recurringConfig, property?.pricing, property?.availability, activity]);

  // How long the booking runs, for add-ons charged by the hour or day.
  const addOnSpan = useMemo(() => {
    const from = new Date(checkIn || 0);
    const to = new Date(checkOut || 0);
    const days = selectedTier?.unit === "day" ? bookingMetrics.units : Math.max(1, Math.ceil((to - from) / 864e5));
    return selectedTier?.unit === "day"
      ? { checkInDate: new Date(0), checkOutDate: new Date(days * 864e5), nights: days }
      : { checkInDate: from, checkOutDate: to };
  }, [checkIn, checkOut, selectedTier?.unit, bookingMetrics.units]);
  // The ticked add-ons as the server takes them. Per hour starts at the whole
  // of an hourly booking, otherwise one hour; per day at every day.
  const addOnSelection = useMemo(
    () =>
      (property?.extras || [])
        .filter((e) => chosenAddOns.includes(e.name))
        .map((e) => {
          if (e.per !== "hour" && e.per !== "day") return e.name;
          const most = pickExtras([e], [e.name], addOnSpan)[0].quantity;
          const wanted = Number(addOnAmounts[e.name]) || (e.per === "day" || selectedTier?.unit === "hour" ? most : 1);
          return { name: e.name, quantity: Math.min(wanted, most) };
        }),
    [property?.extras, chosenAddOns, addOnAmounts, addOnSpan, selectedTier?.unit],
  );

  // The booking panel's total: utilities + VAT on the core (same function the
  // server prices the booking with).
  const bookingQuote = useMemo(() => {
    if (!(bookingMetrics.subtotal > 0) || !selectedTier) return null;
    const quote = quotePrice({
      corePence: Math.round(bookingMetrics.subtotal * 100),
      quantity: bookingMetrics.units,
      tax: property?.pricing?.vat?.[VAT_KEY_BY_UNIT[selectedTier.unit]],
    });
    const ticked = bookingMode === "single" ? pickExtras(property?.extras, addOnSelection, addOnSpan) : [];
    return addExtras(quote, ticked);
  }, [bookingMetrics, selectedTier, property?.pricing?.vat, property?.extras, addOnSelection, addOnSpan, bookingMode]);

  // A listing with a minimum term books monthly as a lease, paid month by
  // month (server: POST /bookings/lease). Each month is priced on its own.
  const leaseMinimum = selectedTier?.unit === "month" ? property?.pricing?.minimumTermMonths || 0 : 0;
  const leaseMonths = Math.max(leaseMinimum, leaseConfig.months || 0);
  const leaseQuote = useMemo(() => {
    if (!(leaseMinimum >= 2) || !(Number(property?.pricing?.monthly) > 0)) return null;
    return quotePrice({
      corePence: Math.round(Number(property.pricing.monthly) * 100),
      quantity: 1,
      tax: property?.pricing?.vat?.monthly,
    });
  }, [leaseMinimum, property?.pricing?.monthly, property?.pricing?.vat?.monthly]);

  const cleaningFee = 0;
  const platformFee = bookingMetrics.subtotal > 0 ? Math.round(bookingMetrics.subtotal * 0.1) : 0;
  const bookingTotal = bookingMetrics.subtotal;

  const displayedReviews = showAllReviews
    ? propertyView?.reviews || []
    : (propertyView?.reviews || []).slice(0, 2);

  const reviewPercentages = [5, 4, 3, 2, 1].map((score) => ({
    score,
    count: propertyView?.ratingBreakdown?.[score] || 0,
    percentage: Math.round(
      (((propertyView?.ratingBreakdown?.[score] || 0) / Math.max(propertyView?.reviewCount || 0, 1)) *
        100)
    ),
  }));

  if (loading) {
    return (
      <>
        <Navbar />
        <div style={{ maxWidth: "1100px", margin: "0 auto", padding: "40px 24px" }}>
          <div
            style={{
              background: "#f3f4f6",
              borderRadius: "16px",
              height: "400px",
              marginBottom: "24px",
            }}
          />
          <div
            style={{
              background: "#f3f4f6",
              borderRadius: "8px",
              height: "32px",
              width: "60%",
              marginBottom: "16px",
            }}
          />
          <div
            style={{
              background: "#f3f4f6",
              borderRadius: "8px",
              height: "20px",
              width: "40%",
            }}
          />
        </div>
      </>
    );
  }

  if (loadError === "failed") {
    return (
      <>
        <Navbar />
        <div style={{ textAlign: "center", padding: "80px 24px" }}>
          <p style={{ fontSize: "20px", color: "#111827", marginBottom: "8px" }}>
            Couldn't load this listing
          </p>
          <p style={{ fontSize: "14px", color: "#6B7280", marginBottom: "24px" }}>
            Something went wrong on our side. Please try again.
          </p>
          <button
            type="button"
            onClick={() => {
              setLoadError(null);
              setLoading(true);
              setReloadKey((key) => key + 1);
            }}
            style={{ color: "#0A1628", fontWeight: "600", textDecoration: "underline", background: "none", border: "none", cursor: "pointer", fontSize: "inherit" }}
          >
            Try again
          </button>
        </div>
      </>
    );
  }

  if (loadError === "not_found" || !propertyView) {
    return (
      <>
        <Navbar />
        <div style={{ textAlign: "center", padding: "80px 24px" }}>
          <p style={{ fontSize: "20px", color: "#111827", marginBottom: "8px" }}>
            Property not found
          </p>
          <p style={{ fontSize: "14px", color: "#6B7280", marginBottom: "24px" }}>
            This listing may have been removed or is no longer available.
          </p>
          <a
            href="/search"
            style={{ color: "#0A1628", fontWeight: "600", textDecoration: "underline" }}
          >
            Browse all spaces
          </a>
        </div>
      </>
    );
  }

  const openImage = (index, hideNavbar = true) => {
    setLightboxDirection(index >= activeImageIndex ? 1 : -1);
    setActiveImageIndex(index);
    setHideNavbarForLightbox(hideNavbar);
    setLightboxOpen(true);
  };

  const changeImage = (direction) => {
    setLightboxDirection(direction);
    setActiveImageIndex((current) => {
      const total = propertyView.images.length;
      return (current + direction + total) % total;
    });
  };

  const selectImage = (index) => {
    setLightboxDirection(index >= activeImageIndex ? 1 : -1);
    setActiveImageIndex(index);
  };

  const focusCalendar = () => {
    calendarRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const focusBooking = () => {
    bookingSidebarRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  const handleDateSelect = (date) => {
    const normalizedDate = startOfDay(date);
    const isUnavailable = unavailableDates.has(normalizedDate.toDateString());
    const isPast = normalizedDate < today;

    if (isUnavailable || isPast) return;

    if (!selectedStartDate || selectedEndDate) {
      setSelectedStartDate(normalizedDate);
      setSelectedEndDate(null);
      return;
    }

    if (normalizedDate < selectedStartDate) {
      setSelectedStartDate(normalizedDate);
      return;
    }

    if (hasBlockedDates(selectedStartDate, normalizedDate, unavailableDates)) {
      setSelectedStartDate(normalizedDate);
      setSelectedEndDate(null);
      return;
    }

    setSelectedEndDate(normalizedDate);
  };

  const handleCheckInChange = (value) => {
    setCheckIn(value);
    setBookingError(null);
    setBookingSuccess(false);
    // A half-day slot is exact times: the date sync must not rewrite it.
    if (value && !["halfDay", "hourly"].includes(selectedDurationType)) setSelectedStartDate(new Date(value));
  };

  const handleCheckOutChange = (value) => {
    setCheckOut(value);
    setBookingError(null);
    setBookingSuccess(false);
    if (value && !["halfDay", "hourly"].includes(selectedDurationType)) setSelectedEndDate(new Date(value));
  };

  // The actual booking submission. Split out from the click handler so the
  // listing-terms agreement gate (see handleBookClick below) can sit between
  // the customer clicking "Request to Book"/"Book Now" and this actually
  // running -- the button click itself is never intercepted, only the
  // submission that follows it.
  const submitBooking = async () => {
    setBookingError(null);
    setBookingLoading(true);

    try {
      const token = localStorage.getItem("vencome_token");
      if (!token) {
        localStorage.setItem("vencome_booking_intent", JSON.stringify({
          propertyId: property._id,
          checkIn,
          checkOut,
          guests,
          bookingReason,
          bookingMode,
          selectedDurationType,
        }));
        window.location.href = "/login";
        return;
      }

      if (leaseQuote) {
        if (!leaseConfig.startDate) {
          setBookingError("Please choose when your lease starts");
          setBookingLoading(false);
          return;
        }
        const response = await fetch(`${import.meta.env.VITE_API_URL}/bookings/lease`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            propertyId: property._id,
            startDate: new Date(`${leaseConfig.startDate.slice(0, 10)}T09:00:00`).toISOString(),
            months: leaseMonths,
            guests,
            reason: bookingReason.trim(),
            agreedToTerms: Boolean(property?.listingTerms?.trim()),
          }),
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          setBookingError(data.error || "This lease couldn't be booked");
          return;
        }
        navigate(`/checkout/series/${data.groupId}`);
        return;
      }

      let bookingsToCreate = [];

      if (bookingMode === "single") {
        if (!checkIn || !checkOut) {
          setBookingError("Please select check-in and check-out dates");
          setBookingLoading(false);
          return;
        }
        bookingsToCreate = [{ checkIn, checkOut }];
      }

      if (bookingMode === "multiple") {
        const valid = selectedDates.filter((dateRange) => dateRange.start && dateRange.end);
        if (valid.length === 0) {
          setBookingError("Please add at least one date range");
          setBookingLoading(false);
          return;
        }
        bookingsToCreate = valid.map((dateRange) => ({
          checkIn: dateRange.start,
          checkOut: dateRange.end,
        }));
      }

      if (bookingMode === "recurring") {
        if (!recurringConfig.startDate) {
          setBookingError("Please select a start date");
          setBookingLoading(false);
          return;
        }
        if (!recurringPreview?.items.length) {
          setBookingError(recurringPreview?.startClosed ? "The space is closed on your start date. Please choose another day." : "Please choose when to repeat");
          setBookingLoading(false);
          return;
        }
        bookingsToCreate = recurringPreview.items.map((item) => ({
          checkIn: item.checkIn.toISOString(),
          checkOut: item.checkOut.toISOString(),
        }));
      }

      // The ISO check-in/check-out the backend expects for one picked range.
      const toBackendRange = ({ checkIn: bookingCheckIn, checkOut: bookingCheckOut }) => {
        const checkInISO = bookingCheckIn.length === 10
          ? new Date(bookingCheckIn + "T09:00:00").toISOString()
          : new Date(bookingCheckIn).toISOString();

        // Only the DAY tier needs the +1 day adjustment: its picked end
        // date is the LAST day the customer actually uses the space (e.g.
        // Mon+Tue means 2 full days of use), so it gets pushed forward one
        // day to match the backend's exclusive-checkout day counting. WEEK/
        // MONTH/YEAR tiers already pick an exclusive checkOut (the date
        // picker auto-advances it by whole units, e.g. +7 days for 1 week),
        // so applying the same +1 day here would double-count a boundary
        // day and overbill -- see getBookingMetrics() for the matching
        // tier-specific logic on the price-preview side.
        let checkOutForBackend = bookingCheckOut;
        if (bookingCheckOut.length === 10 && selectedTier?.unit === "day") {
          const nextDay = new Date(bookingCheckOut + "T00:00:00");
          nextDay.setDate(nextDay.getDate() + 1);
          checkOutForBackend = formatInputDateValue(nextDay);
        }

        const checkOutISO = checkOutForBackend.length === 10
          ? new Date(checkOutForBackend + "T18:00:00").toISOString()
          : new Date(checkOutForBackend).toISOString();
        return { checkIn: checkInISO, checkOut: checkOutISO };
      };
      const ranges = bookingsToCreate.map(toBackendRange);

      // Hourly bookings can't be shorter than the host's minimum.
      const minHours = minBookingHoursOf(property);
      if (selectedTier?.unit === "hour" && rangeShorterThanMinimum(ranges, minHours)) {
        setBookingError(`This space has a minimum booking of ${minHours} hours. Please choose a longer time.`);
        return;
      }

      // Recurring / Multiple Dates: the server books every date or none (the
      // error names any date that's taken), and they're paid for together
      // on the series checkout.
      if (ranges.length > 1) {
        const response = await fetch(`${import.meta.env.VITE_API_URL}/bookings/group`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            propertyId: property._id,
            dates: ranges,
            guests,
            reason: bookingReason.trim(),
            pricingUnit: selectedTier?.unit,
            ...(selectedTier?.unit === "hour" && activity && { activity }),
            agreedToTerms: Boolean(property?.listingTerms?.trim()),
            // Lets the server re-check the dates against the same pattern.
            ...(bookingMode === "recurring" && {
              recurrence: {
                startDate: recurringConfig.startDate,
                frequency: recurringConfig.frequency,
                count: recurringConfig.occurrences,
                weekdays: recurringConfig.weekdays,
              },
            }),
          }),
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          setBookingError(data.error || "These dates couldn't be booked");
          return;
        }
        navigate(`/checkout/series/${data.groupId}`);
        return;
      }

      const formData = new FormData();
      formData.append("propertyId", property._id);
      formData.append("checkIn", ranges[0].checkIn);
      formData.append("checkOut", ranges[0].checkOut);
      formData.append("guests", guests);
      formData.append("reason", bookingReason.trim());
      formData.append("extras", JSON.stringify(addOnSelection));
      if (selectedTier?.unit) {
        formData.append("pricingUnit", selectedTier.unit);
      }
      if (selectedTier?.unit === "hour" && activity) {
        formData.append("activity", activity);
      }
      // Only reachable once the customer has ticked the agreement
      // checkbox in the terms gate (or the listing has no terms to
      // agree to at all -- see handleBookClick).
      if (property?.listingTerms?.trim()) {
        formData.append("agreedToTerms", "true");
      }
      const response = await fetch(`${import.meta.env.VITE_API_URL}/bookings`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });

      if (!response.ok) {
        const failed = await response.json().catch(() => ({}));
        setBookingError(failed?.error || "Booking failed");
        return;
      }

      // Go to our own checkout page (it creates the payment itself -- see
      // Checkout.jsx) instead of redirecting to a stripe.com-hosted page.
      const booking = await response.json();
      navigate(`/checkout/${booking._id}`);
    } catch (err) {
      setBookingError("Something went wrong. Please try again.");
    } finally {
      setBookingLoading(false);
    }
  };

  // Fires on the "Request to Book"/"Book Now" click itself -- never
  // intercepted or blocked. If the listing has terms set, this opens the
  // agreement gate instead of submitting immediately; submitBooking() only
  // runs once the customer has ticked the checkbox and confirmed. If the
  // listing has no terms, this step is skipped entirely.
  const handleBookClick = () => {
    if (!bookingReason.trim()) {
      setBookingError("Please tell the host what you're booking the space for");
      document.getElementById("booking-reason")?.focus();
      return;
    }
    trackSite("book_click", { propertyId: property?._id });
    trackEvent("begin_checkout", {
      currency: "GBP",
      value: bookingMetrics?.subtotal || 0,
      items: [{ item_id: property._id, item_name: property.title, item_category: property.category }],
    });
    if (property?.listingTerms?.trim()) {
      setTermsGateChecked(false);
      setShowTermsGate(true);
      return;
    }
    submitBooking();
  };

  const handleConfirmTermsGate = () => {
    setShowTermsGate(false);
    submitBooking();
  };

  const handleEnquiry = async () => {
    const token = localStorage.getItem("vencome_token");
    if (!token) {
      localStorage.setItem("vencome_booking_intent", JSON.stringify({
        propertyId: property._id,
        checkIn,
        checkOut,
        guests,
        bookingReason,
        bookingMode,
        selectedDurationType,
      }));
      window.location.href = "/login";
      return;
    }
    if (!checkIn || !checkOut) {
      setBookingError("Please select check-in and check-out dates before sending a request.");
      return;
    }
    setEnquiryError(null);
    setShowEnquiryModal(true);
  };

  const submitEnquiry = async () => {
    setEnquiryLoading(true);
    setEnquiryError(null);
    try {
      const token = localStorage.getItem("vencome_token");
      const selectedOption = enabledPricingOptions.find(
        (o) => o.key === selectedDurationType
      );
      const res = await fetch(`${import.meta.env.VITE_API_URL}/messages/enquiry`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          propertyId: property._id,
          checkIn,
          checkOut,
          guests,
          durationType: selectedDurationType || "hourly",
          totalPrice: bookingMetrics.subtotal || 0,
          message: enquiryMessage,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to send enquiry");
      }
      const data = await res.json();
      setShowEnquiryModal(false);
      const user = JSON.parse(localStorage.getItem("vencome_user") || "{}");
      const isHost = user?.isHost || user?.role === "host";
      const base = isHost ? "/dashboard/messages" : "/customer/messages";
      window.location.href = `${base}/${data.conversation._id}`;
    } catch (err) {
      setEnquiryError(err.message);
    } finally {
      setEnquiryLoading(false);
    }
  };

  const toggleReviewExpansion = (reviewId) => {
    setExpandedReviews((current) => ({
      ...current,
      [reviewId]: !current[reviewId],
    }));
  };

  const handleToggleSave = async () => {
    const token = localStorage.getItem("vencome_token");
    if (!token) {
      window.location.href = "/login";
      return;
    }
    setSaveLoading(true);
    try {
      const res = await apiFetch(`/properties/${property._id}/save`, {
        method: "POST",
      });
      const data = await res.json();
      setIsSaved(data.saved);
    } catch (err) {
      console.error("Failed to toggle save:", err);
    } finally {
      setSaveLoading(false);
    }
  };

  const sectionProps = (delay = 0) => ({
    ...SECTION_REVEAL,
    transition: { ...SECTION_REVEAL.transition, delay },
  });

  const buildingListing = isBuilding(property);
  const roomBuilding = property?.listingType === "unit" ? property.parentBuilding : null;

  return (
    <>
      <Navbar />

      <div className="min-h-screen overflow-x-hidden bg-white pb-24 md:pb-0">
        <PhotoGallery
          images={propertyView.images}
          onOpen={openImage}
          onShowAll={() => openImage(0, true)}
          activeImageIndex={activeImageIndex}
          onChangeImage={changeImage}
          onSelectImage={selectImage}
        />

        {roomBuilding && (
          <div className="mx-auto max-w-[1280px] px-4 pt-4 md:px-6">
            <Link
              to={`/property/${roomBuilding.slug || roomBuilding._id}`}
              className="inline-flex items-center gap-1 text-[14px] font-semibold text-[#305CDE] hover:underline"
            >
              <ChevronLeft size={16} /> Back to {roomBuilding.title}
            </Link>
            {roomAvailability(property.unitDetails).key === "let" ? (
              <p className="mt-2 text-[13px] font-semibold text-[#92400E]">This room is currently let and can't be booked.</p>
            ) : null}
            {(property.unitDetails?.sizeSqFt || property.unitDetails?.capacity || property.unitDetails?.features?.length > 0) && (
              <div className="mt-3 flex flex-wrap items-center gap-2 text-[13px] text-[#374151]">
                {property.unitDetails.sizeSqFt ? <span className="rounded-full bg-[#F3F4F6] px-3 py-1 font-semibold">{property.unitDetails.sizeSqFt} sq ft</span> : null}
                {property.unitDetails.capacity ? (
                  <span className="rounded-full bg-[#F3F4F6] px-3 py-1 font-semibold">
                    {property.unitDetails.capacity} {property.unitDetails.capacity === 1 ? "person" : "people"}
                  </span>
                ) : null}
                {(property.unitDetails.features || []).map((feature) => (
                  <span key={feature} className="rounded-full border border-[#E5E7EB] px-3 py-1">{feature}</span>
                ))}
              </div>
            )}
          </div>
        )}

        {(buildingListing || property?.imagesInherited) && (
          <div className="mx-auto max-w-[1280px] px-4 pt-4 md:px-6">
            <div className="flex items-start gap-2 rounded-[12px] border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-3 text-[13px] text-[#1E3A8A]">
              <Info size={16} className="mt-[1px] shrink-0" />
              <span>Photos are representative of the building and its studios; individual units may differ.</span>
            </div>
          </div>
        )}

        <div className="mx-auto max-w-[1280px] px-4 py-8 md:px-6 md:py-12">
          <div className="flex flex-col gap-10 lg:grid lg:grid-cols-[minmax(0,1.5fr)_minmax(340px,0.95fr)] lg:gap-16">
            <div className="min-w-0">
              <motion.section {...sectionProps(0)}>
                <TitleBlock
                  property={propertyView}
                  isSaved={isSaved}
                  saveLoading={saveLoading}
                  onToggleSave={handleToggleSave}
                  onReport={() => setReportOpen(true)}
                />
              </motion.section>

              <motion.section {...sectionProps(0.05)}>
                <HostSection property={property} />
              </motion.section>

              <motion.section {...sectionProps(0.1)}>
                <DescriptionSection
                  description={propertyView.description}
                  expanded={expandedDescription}
                  onToggle={() => setExpandedDescription((current) => !current)}
                />
              </motion.section>

              <motion.section {...sectionProps(0.11)}>
                <ListingAtAGlance summary={listingSummary(property)} links={related?.links} rooms={related?.rooms} />
              </motion.section>

              {property?.video && (
                <motion.section {...sectionProps(0.12)} className="border-b border-[#E5E7EB] py-6">
                  <h2 className="mb-4 text-[20px] font-bold text-[#0A1628]">Video Tour</h2>
                  <video
                    src={property.video}
                    controls
                    className="w-full rounded-2xl bg-black"
                    style={{ maxHeight: 480 }}
                  />
                </motion.section>
              )}

              <motion.section {...sectionProps(0.15)}>
                <AmenitiesSection property={property} />
              </motion.section>

              {buildingListing && (
                <motion.section {...sectionProps(0.18)}>
                  <BuildingUnitsSection units={property.units} />
                </motion.section>
              )}

              {buildingListing && (
                <motion.section {...sectionProps(0.2)}>
                  <div className="border-b border-[#E5E7EB] py-6">
                    <h2 className="text-[20px] font-bold text-[#0A1628]">Opening hours</h2>
                    <p className="mt-1 text-[13px] text-[#6B7280]">{propertyView.availabilityLabel}</p>
                    {propertyView.availabilityDayHours ? (
                      <div className="mt-2 grid max-w-xs grid-cols-[auto_1fr] gap-x-4 gap-y-1">
                        {propertyView.availabilityDayHours.map(({ day, label }) => (
                          <p key={day} className="contents text-[13px] text-[#6B7280]">
                            <span className="font-medium text-[#374151]">{day}</span>
                            <span>{label}</span>
                          </p>
                        ))}
                      </div>
                    ) : (
                      <p className="mt-1 text-[13px] text-[#6B7280]">{propertyView.availabilityHours}</p>
                    )}
                  </div>
                </motion.section>
              )}

              {!buildingListing && property?.unitsCount > 1 && (
                <motion.section {...sectionProps(0.18)}>
                  <UnitsAvailableSection
                    unitsCount={property.unitsCount}
                    unitAvailability={unitAvailability}
                    hasDatesSelected={Boolean(checkIn && checkOut)}
                  />
                </motion.section>
              )}

              {!buildingListing && (<>
              <motion.section {...sectionProps(0.2)}>
                <PricingSection
                  pricing={pricingOptions}
                  vat={property?.pricing?.vat}
                  minimumTermMonths={property?.pricing?.minimumTermMonths || 0}
                  selectedPricingTier={pricingOptions?.findIndex((t) => t.unit === targetUnit) ?? 0}
                  onSelectTier={(idx) => {
                    setSelectedPricingTier(idx);
                    const unit = pricingOptions[idx]?.unit;
                    const durationMap = { hour: "hourly", day: "daily", week: "weekly", month: "monthly", year: "annual" };
                    if (unit && durationMap[unit]) setSelectedDurationType(durationMap[unit]);
                  }}
                />
              </motion.section>

              <motion.section ref={calendarRef} {...sectionProps(0.25)}>
                <AvailabilitySection
                  visibleMonth={visibleMonth}
                  onMonthChange={setVisibleMonth}
                  calendarDays={calendarDays}
                  selectedStartDate={selectedStartDate}
                  selectedEndDate={selectedEndDate}
                  unavailableDates={unavailableDates}
                  onDateSelect={handleDateSelect}
                  today={today}
                  selectedDays={selectedDays}
                  availabilityTotal={bookingMetrics.subtotal}
                  availabilityBreakdown={bookingMetrics.breakdown}
                  openDaysLabel={propertyView.availabilityLabel}
                  openHours={propertyView.availabilityHours}
                  dayHoursList={propertyView.availabilityDayHours}
                />
              </motion.section>
              </>)}

              <motion.section {...sectionProps(0.3)}>
                <HouseRulesSection property={property} />
                <ListingTermsSection property={property} />
                {/* Cancellation Policy */}
                <div style={{ marginTop: "40px", paddingTop: "32px", borderTop: "1px solid #E5E7EB" }}>
                  <Link
                    to="/terms-and-conditions#cancellation-policy"
                    style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "16px", textDecoration: "none" }}
                  >
                    <h3 style={{ fontSize: "18px", fontWeight: "700", color: "#0A1628", margin: 0 }}>
                      Cancellation Policy
                    </h3>
                    <span style={{ color: "#6B7280", display: "flex", alignItems: "center", justifyContent: "center" }}>
                      <ChevronRight size={20} />
                    </span>
                  </Link>
                </div>
              </motion.section>

              <motion.section {...sectionProps(0.35)}>
                <LocationSection property={propertyView} />
              </motion.section>

              <motion.section id="reviews" {...sectionProps(0.4)}>
                <ReviewsSection
                  property={propertyView}
                  displayedReviews={displayedReviews}
                  showAllReviews={showAllReviews}
                  onToggleShowAll={() => setShowAllReviews((current) => !current)}
                  expandedReviews={expandedReviews}
                  onToggleReview={toggleReviewExpansion}
                  reviewPercentages={reviewPercentages}
                />
              </motion.section>
            </div>

            <motion.aside
              ref={bookingSidebarRef}
              initial={{ opacity: 0, x: 30 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.45, ease: "easeOut" }}
              className="lg:self-start"
            >
              {buildingListing ? <BuildingSummary building={property} /> : (
              <BookingSidebar
                property={property}
                enabledPricingOptions={enabledPricingOptions}
                selectedDurationType={selectedDurationType}
                onSelectDurationType={(key) => {
                  // Half-day times are stored differently, so start again.
                  if (key === "halfDay" || selectedDurationType === "halfDay") {
                    setCheckIn("");
                    setCheckOut("");
                    setSelectedStartDate(null);
                    setSelectedEndDate(null);
                    setBookingMode("single");
                  }
                  setSelectedDurationType(key);
                }}
                takenRanges={(property?.unitsCount || 1) > 1 ? [] : [...(property?.blockedDates || []), ...bookedDates]}
                bookingMode={bookingMode}
                onBookingModeChange={setBookingMode}
                checkIn={checkIn}
                checkOut={checkOut}
                onCheckInChange={handleCheckInChange}
                onCheckOutChange={handleCheckOutChange}
                selectedDates={selectedDates}
                onSelectedDatesChange={setSelectedDates}
                recurringConfig={recurringConfig}
                onRecurringConfigChange={setRecurringConfig}
                recurringPreview={recurringPreview}
                activity={activity}
                onActivityChange={setActivity}
                guests={guests}
                onGuestsChange={setGuests}
                chosenAddOns={chosenAddOns}
                addOnSelection={addOnSelection}
                onAddOnAmountChange={(name, value) => setAddOnAmounts((prev) => ({ ...prev, [name]: value }))}
                onChosenAddOnsChange={setChosenAddOns}
                bookingReason={bookingReason}
                onBookingReasonChange={setBookingReason}
                bookingLoading={bookingLoading}
                bookingError={bookingError}
                onBook={handleBookClick}
                onEnquiry={handleEnquiry}
                bookingMetrics={bookingMetrics}
                bookingQuote={bookingQuote}
                bookingTotal={bookingTotal}
                platformFee={platformFee}
                unavailableDates={unavailableDates}
                unitAvailability={unitAvailability}
                leaseQuote={leaseQuote}
                leaseMinimum={leaseMinimum}
                leaseMonths={leaseMonths}
                leaseConfig={leaseConfig}
                onLeaseConfigChange={setLeaseConfig}
              />
              )}
              {!buildingListing && <WeeklySlotBooking key={property?._id} property={property} />}
              {!buildingListing && <MembershipOffer propertyId={property?._id || property?.id} />}
            </motion.aside>
          </div>
        </div>

        <SimilarSpaces spaces={similarSpaces} />
        <Footer />

        {!buildingListing && (
        <MobileBookingBar
          selectedTier={selectedTier}
          rating={propertyView.rating}
          onBookNow={focusBooking}
        />
        )}
      </div>

      {bookingSuccess && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 9999,
          }}
        >
          <div
            style={{
              background: "#fff",
              borderRadius: "20px",
              padding: "48px 40px",
              maxWidth: "480px",
              width: "90%",
              textAlign: "center",
              boxShadow: "0 20px 60px rgba(0,0,0,0.2)",
            }}
          >
            <h2
              style={{
                fontSize: "24px",
                fontWeight: "700",
                color: "#0A1628",
                marginBottom: "12px",
              }}
            >
              {property?.bookingSettings?.instantBook ? "Booking Confirmed!" : "Request Sent!"}
            </h2>
            <p
              style={{
                fontSize: "15px",
                color: "#6B7280",
                lineHeight: "1.6",
                marginBottom: "8px",
              }}
            >
              {property?.bookingSettings?.instantBook
                ? `Your booking for ${property?.title} has been confirmed.`
                : `Your request for ${property?.title} has been sent to the host and is awaiting their response.`}
            </p>
            <p
              style={{
                fontSize: "13px",
                color: "#9CA3AF",
                marginBottom: "32px",
              }}
            >
              {property?.bookingSettings?.instantBook
                ? "A confirmation email has been sent to you."
                : "We'll email you the moment the host approves or declines — no need to check back."}
            </p>
            <div
              style={{ display: "flex", gap: "12px", justifyContent: "center", flexWrap: "wrap" }}
            >
              <button
                onClick={() => (window.location.href = "/my-bookings")}
                style={{
                  background: "#0A1628",
                  color: "#fff",
                  border: "none",
                  borderRadius: "8px",
                  padding: "14px 24px",
                  fontSize: "15px",
                  fontWeight: "600",
                  cursor: "pointer",
                }}
              >
                View My Bookings
              </button>
              <button
                onClick={() => {
                  setBookingSuccess(false);
                  if (canPromptPlatformReview) setShowPlatformReview(true);
                }}
                style={{
                  background: "transparent",
                  color: "#0A1628",
                  border: "1.5px solid #0A1628",
                  borderRadius: "8px",
                  padding: "14px 24px",
                  fontSize: "15px",
                  fontWeight: "600",
                  cursor: "pointer",
                }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {showPlatformReview && (
        <PlatformReviewModal
          onClose={() => setShowPlatformReview(false)}
          onSubmitted={() => setCanPromptPlatformReview(false)}
        />
      )}

      {showTermsGate && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 9999,
            padding: "20px",
          }}
        >
          <div
            style={{
              background: "#fff",
              borderRadius: "20px",
              padding: "32px",
              maxWidth: "560px",
              width: "100%",
              maxHeight: "85vh",
              display: "flex",
              flexDirection: "column",
              boxShadow: "0 20px 60px rgba(0,0,0,0.2)",
            }}
          >
            <h2 style={{ fontSize: "20px", fontWeight: "700", color: "#0A1628", marginBottom: "8px" }}>
              Before you continue
            </h2>
            <p style={{ fontSize: "14px", color: "#6B7280", marginBottom: "16px", lineHeight: "1.6" }}>
              This host has set specific terms for this space, separate from VenCome's
              platform Terms &amp; Conditions. Please read them before proceeding.
            </p>

            <div
              style={{
                overflowY: "auto",
                background: "#F8F6F0",
                borderRadius: "12px",
                padding: "16px",
                marginBottom: "16px",
                flex: "1 1 auto",
              }}
            >
              <p style={{ fontSize: "14px", color: "#374151", lineHeight: "1.8", whiteSpace: "pre-line", margin: 0 }}>
                {property?.listingTerms}
              </p>
            </div>

            <label
              style={{
                display: "flex",
                alignItems: "flex-start",
                gap: "10px",
                fontSize: "14px",
                color: "#111827",
                marginBottom: "20px",
                cursor: "pointer",
              }}
            >
              <input
                type="checkbox"
                checked={termsGateChecked}
                onChange={(e) => setTermsGateChecked(e.target.checked)}
                style={{ marginTop: "3px", width: "16px", height: "16px", flexShrink: 0 }}
              />
              I have read and agree to the host's terms for this space.
            </label>

            <div style={{ display: "flex", gap: "12px" }}>
              <button
                type="button"
                onClick={() => setShowTermsGate(false)}
                style={{
                  flex: 1,
                  background: "#fff",
                  color: "#0A1628",
                  border: "1.5px solid #0A1628",
                  borderRadius: "10px",
                  padding: "14px",
                  fontSize: "15px",
                  fontWeight: "600",
                  cursor: "pointer",
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmTermsGate}
                disabled={!termsGateChecked}
                style={{
                  flex: 1,
                  background: termsGateChecked ? "#0A1628" : "#9CA3AF",
                  color: "#fff",
                  border: "none",
                  borderRadius: "10px",
                  padding: "14px",
                  fontSize: "15px",
                  fontWeight: "700",
                  cursor: termsGateChecked ? "pointer" : "not-allowed",
                }}
              >
                Agree &amp; Continue
              </button>
            </div>
          </div>
        </div>
      )}

      {showEnquiryModal && (
        <div style={{
          position: "fixed",
          inset: 0,
          background: "rgba(0,0,0,0.5)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          zIndex: 9999,
          padding: "20px",
        }}>
          <div style={{
            background: "#fff",
            borderRadius: "20px",
            padding: "32px",
            maxWidth: "480px",
            width: "100%",
            boxShadow: "0 20px 60px rgba(0,0,0,0.2)",
          }}>
            <h2 style={{
              fontSize: "20px",
              fontWeight: "700",
              color: "#0A1628",
              marginBottom: "8px",
            }}>
              Request to Book
            </h2>
            <p style={{
              fontSize: "14px",
              color: "#6B7280",
              marginBottom: "20px",
              lineHeight: "1.6",
            }}>
              Send your booking request to the host. They will review and respond within 24 hours.
            </p>

            {checkIn && checkOut && (
              <div style={{
                background: "#F8F6F0",
                borderRadius: "10px",
                padding: "12px 16px",
                marginBottom: "16px",
                fontSize: "13px",
                color: "#374151",
              }}>
                <p style={{ margin: "0 0 4px", fontWeight: "600" }}>Booking Details</p>
                <p style={{ margin: "0 0 2px" }}>Check-in: {new Date(checkIn).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</p>
                <p style={{ margin: "0 0 2px" }}>Check-out: {new Date(checkOut).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</p>
                <p style={{ margin: 0 }}>Guests: {guests}</p>
              </div>
            )}

            <textarea
              value={enquiryMessage}
              onChange={(e) => setEnquiryMessage(e.target.value)}
              placeholder="Add a message to the host (optional)..."
              rows={4}
              style={{
                width: "100%",
                padding: "12px",
                borderRadius: "10px",
                border: "1.5px solid #E5E7EB",
                fontSize: "14px",
                fontFamily: "inherit",
                resize: "none",
                outline: "none",
                boxSizing: "border-box",
                marginBottom: "16px",
              }}
            />

            {enquiryError && (
              <p style={{
                color: "#EF4444",
                fontSize: "13px",
                marginBottom: "12px",
              }}>
                {enquiryError}
              </p>
            )}

            <div style={{ display: "flex", gap: "12px" }}>
              <button
                onClick={() => {
                  setShowEnquiryModal(false);
                  setEnquiryError(null);
                }}
                style={{
                  flex: 1,
                  padding: "14px",
                  borderRadius: "10px",
                  border: "1.5px solid #E5E7EB",
                  background: "#fff",
                  color: "#0A1628",
                  fontSize: "15px",
                  fontWeight: "600",
                  cursor: "pointer",
                }}
              >
                Cancel
              </button>
              <button
                onClick={submitEnquiry}
                disabled={enquiryLoading}
                style={{
                  flex: 1,
                  padding: "14px",
                  borderRadius: "10px",
                  border: "none",
                  background: enquiryLoading ? "#9CA3AF" : "#2E58EC",
                  color: "#fff",
                  fontSize: "15px",
                  fontWeight: "600",
                  cursor: enquiryLoading ? "not-allowed" : "pointer",
                }}
              >
                {enquiryLoading ? "Sending..." : "Send Request"}
              </button>
            </div>
          </div>
        </div>
      )}

      <Lightbox
        images={propertyView.images}
        activeImageIndex={activeImageIndex}
        direction={lightboxDirection}
        isOpen={lightboxOpen}
        hideNavbar={hideNavbarForLightbox}
        onClose={() => {
          setLightboxOpen(false);
          setHideNavbarForLightbox(false);
        }}
        onChangeImage={changeImage}
      />

      {reportOpen && (
        <ReportListingModal
          propertyId={property._id}
          onClose={() => setReportOpen(false)}
        />
      )}
    </>
  );
}

// Mobile hero container never renders shorter (more "square") than this --
// a landscape photo's own (wider) ratio is used as-is, but a portrait photo
// gets floored up to this so it displays inside a horizontal rectangle
// (letterboxed, not cropped) instead of stretching the whole gallery down
// into a tall strip.
const MIN_HERO_ASPECT_RATIO = 4 / 3;

function PhotoGallery({ images, onOpen, onShowAll, activeImageIndex, onChangeImage, onSelectImage }) {
  const hasDraggedRef = useRef(false);
  const [loadedSet, setLoadedSet] = useState(() => new Set());
  const [aspectRatios, setAspectRatios] = useState({});
  const markLoaded = (src) =>
    setLoadedSet((prev) => (prev.has(src) ? prev : new Set(prev).add(src)));
  const recordAspectRatio = (src, img) => {
    if (img.naturalWidth && img.naturalHeight) {
      setAspectRatios((prev) => ({ ...prev, [src]: img.naturalWidth / img.naturalHeight }));
    }
  };
  const currentSrc = images[activeImageIndex];
  const isCurrentLoaded = loadedSet.has(currentSrc);
  const currentAspectRatio = Math.max(
    aspectRatios[currentSrc] || MIN_HERO_ASPECT_RATIO,
    MIN_HERO_ASPECT_RATIO
  );

  // Mobile only: swapping activeImageIndex swaps this single <img>'s src
  // immediately regardless of whether that photo has loaded yet -- without
  // this, swiping looked stuck because the browser just shows nothing while
  // the new src downloads. Preloading the neighbour means a swipe back to a
  // photo you've already passed is instant from cache.
  //
  // Also probes the CURRENT photo, not just the neighbours -- the very
  // first photo is already sitting in the server-rendered HTML, so the
  // browser can finish loading it (and fire its native 'load' event)
  // before React even hydrates and attaches the <img>'s onLoad handler.
  // That event firing before any listener exists meant markLoaded(src)
  // never ran for it, so the skeleton stayed up forever unless something
  // else (like clicking next) happened to trigger a re-check. Creating a
  // fresh Image() and checking .complete catches an already-cached photo
  // synchronously instead of depending on a load event that may already
  // be in the past.
  useEffect(() => {
    [activeImageIndex, activeImageIndex - 1, activeImageIndex + 1].forEach((i) => {
      const src = images[i];
      if (!src || loadedSet.has(src)) return;
      const probe = new window.Image();
      probe.onload = () => {
        markLoaded(src);
        recordAspectRatio(src, probe);
      };
      probe.src = getResponsiveImageProps(src).src || src;
      if (probe.complete) {
        markLoaded(src);
        recordAspectRatio(src, probe);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeImageIndex, images]);

  return (
    <div className="mx-auto max-w-[1280px] px-4 pt-24 md:px-6 md:pt-28">
      <div className="relative overflow-hidden rounded-2xl">
        <button
          type="button"
          onClick={onShowAll}
          className="absolute bottom-4 right-4 z-10 hidden items-center gap-2 rounded-lg border border-[#111827] bg-white px-4 py-2 text-[13px] font-semibold text-[#111827] shadow-sm md:inline-flex"
        >
          <Grid size={16} />
          <span>Show all photos</span>
        </button>

        <div className="relative md:hidden">
          <motion.div
            className="relative w-full"
            drag={images.length > 1 ? "x" : false}
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.08}
            style={{ touchAction: "pan-y", aspectRatio: currentAspectRatio }}
            onDragStart={() => {
              hasDraggedRef.current = true;
            }}
            onDragEnd={(_, info) => {
              if (images.length < 2) return;
              if (info.offset.x > 60) onChangeImage(-1);
              else if (info.offset.x < -60) onChangeImage(1);
            }}
          >
            <button
              type="button"
              onClick={() => {
                if (hasDraggedRef.current) {
                  hasDraggedRef.current = false;
                  return;
                }
                onOpen(activeImageIndex);
              }}
              className="relative block h-full w-full"
            >
              {!isCurrentLoaded ? <div className="absolute inset-0 animate-pulse bg-[#F3F4F6]" /> : null}
              <img
                key={currentSrc}
                {...getResponsiveImageProps(currentSrc)}
                sizes="100vw"
                alt={`Property view ${activeImageIndex + 1}`}
                className="h-full w-full select-none object-contain"
                draggable={false}
                fetchPriority={activeImageIndex === 0 ? "high" : "auto"}
                onLoad={() => markLoaded(currentSrc)}
                style={{ opacity: isCurrentLoaded ? 1 : 0 }}
              />
            </button>
          </motion.div>

          {images.length > 1 ? (
            <>
              <span className="pointer-events-none absolute bottom-3 right-3 z-10 inline-flex items-center gap-1.5 rounded-full bg-black/60 px-3 py-1 text-[12px] font-semibold text-white backdrop-blur-sm">
                <Grid size={13} />
                {activeImageIndex + 1} / {images.length}
              </span>

              <button
                type="button"
                aria-label="Next photo"
                onClick={(event) => {
                  event.stopPropagation();
                  onChangeImage(1);
                }}
                className="absolute right-3 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-sm"
              >
                <ChevronRight size={22} />
              </button>

              {activeImageIndex > 0 ? (
                <button
                  type="button"
                  aria-label="Previous photo"
                  onClick={(event) => {
                    event.stopPropagation();
                    onChangeImage(-1);
                  }}
                  className="absolute left-3 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-sm"
                >
                  <ChevronLeft size={22} />
                </button>
              ) : null}
            </>
          ) : null}
        </div>

        <div className="hidden grid-cols-[2fr_1fr_1fr] grid-rows-[240px_240px] gap-1.5 md:grid">
          <motion.button
            type="button"
            whileHover={{ scale: 1.01 }}
            onClick={() => onOpen(0)}
            className="row-span-2 overflow-hidden"
          >
            <img
              {...getResponsiveImageProps(images[0])}
              sizes="50vw"
              alt="Property view 1"
              className="h-full w-full object-cover"
              fetchPriority="high"
            />
          </motion.button>

          {images.slice(1).map((image, index) => (
            <motion.button
              key={image}
              type="button"
              whileHover={{ scale: 1.03 }}
              onClick={() => onOpen(index + 1)}
              className={`overflow-hidden ${
                index === 1 ? "rounded-tr-[12px]" : ""
              } ${index === 3 ? "rounded-br-[12px]" : ""}`}
            >
              <img
                {...getResponsiveImageProps(image)}
                sizes="25vw"
                alt={`Property view ${index + 2}`}
                className="h-full w-full object-cover"
                loading="lazy"
              />
            </motion.button>
          ))}
        </div>
      </div>

      {images.length > 1 ? (
        <button
          type="button"
          onClick={onShowAll}
          className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg border border-[#111827] bg-white px-4 py-2.5 text-[14px] font-semibold text-[#111827] md:hidden"
        >
          <Grid size={16} />
          <span>View all {images.length} photos</span>
        </button>
      ) : null}

      {images.length > 1 ? (
        <div className="mt-2 flex gap-2 overflow-x-auto md:hidden">
          {images.map((image, index) => (
            <button
              key={`thumb-${index}`}
              type="button"
              onClick={() => onSelectImage(index)}
              aria-label={`View photo ${index + 1}`}
              className={`h-14 w-14 flex-shrink-0 overflow-hidden rounded-lg border-2 ${
                index === activeImageIndex ? "border-[#111827]" : "border-transparent opacity-60"
              }`}
            >
              <img
                {...getResponsiveImageProps(image)}
                sizes="56px"
                alt={`Property thumbnail ${index + 1}`}
                className="h-full w-full object-cover"
                loading="lazy"
              />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function TitleBlock({ property, isSaved, saveLoading, onToggleSave, onReport }) {
  const [shareOpen, setShareOpen] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const shareRef = useRef(null);
  const propertyUrl = `https://www.vencome.com/property/${property.slug || property._id}`;

  useEffect(() => {
    if (!shareOpen) return;
    const handleClickOutside = (event) => {
      if (shareRef.current && !shareRef.current.contains(event.target)) setShareOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [shareOpen]);

  const scrollToReviews = () => {
    document.getElementById("reviews")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="border-b border-[#E5E7EB] pb-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          {property.categories && property.categories.length > 0 ? (
            property.categories.map((cat) => (
              <span
                key={cat._id || cat}
                className="rounded-md bg-[#0A1628] px-2.5 py-1 text-[11px] font-semibold text-white"
              >
                {cat.name || cat}
              </span>
            ))
          ) : (
            <span className="rounded-md bg-[#0A1628] px-2.5 py-1 text-[11px] font-semibold text-white">
              {property.category}
            </span>
          )}
          <span className="inline-flex items-center gap-1 rounded-full border border-[#E5E7EB] bg-white px-3 py-1 text-[12px] font-medium text-[#0A1628]">
            {property.bookingTypeLabel}
          </span>
          {property.host.venComeVerified ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-[#305CDE] bg-[#305CDE] px-3 py-1 text-[12px] font-medium text-white">
              <Check size={14} className="text-white" />
              VenCome Verified ✓
            </span>
          ) : null}
        </div>

        <div ref={shareRef} className="relative flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShareOpen((v) => !v)}
            aria-label="Share this listing"
            style={{
              width: "40px",
              height: "40px",
              borderRadius: "50%",
              border: "1.5px solid #E5E7EB",
              background: "#fff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              flexShrink: 0,
            }}
          >
            <Share2 size={16} color="#6B7280" />
          </button>

          {shareOpen ? (
            <div
              style={{
                position: "absolute",
                top: "48px",
                right: "0",
                zIndex: 20,
                background: "#fff",
                borderRadius: 14,
                border: "1.5px solid #E5E7EB",
                boxShadow: "0 12px 32px rgba(0,0,0,0.12)",
                padding: 14,
                width: "220px",
              }}
            >
              <p style={{ fontSize: 13, fontWeight: 700, color: "#0A1628", margin: "0 0 10px" }}>Share this listing</p>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <a
                  href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(property.title)}&url=${encodeURIComponent(propertyUrl)}`}
                  target="_blank"
                  rel="noreferrer"
                  style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 8px", borderRadius: 8, fontSize: 13, fontWeight: 600, color: "#0A1628", textDecoration: "none" }}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.744l7.73-8.835L1.254 2.25H8.08l4.259 5.631 5.905-5.631zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>
                  X / Twitter
                </a>
                <a
                  href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(propertyUrl)}`}
                  target="_blank"
                  rel="noreferrer"
                  style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 8px", borderRadius: 8, fontSize: 13, fontWeight: 600, color: "#0A1628", textDecoration: "none" }}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>
                  Facebook
                </a>
                <a
                  href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(propertyUrl)}`}
                  target="_blank"
                  rel="noreferrer"
                  style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 8px", borderRadius: 8, fontSize: 13, fontWeight: 600, color: "#0A1628", textDecoration: "none" }}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/></svg>
                  LinkedIn
                </a>
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(property.title + " " + propertyUrl)}`}
                  target="_blank"
                  rel="noreferrer"
                  style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 8px", borderRadius: 8, fontSize: 13, fontWeight: 600, color: "#0A1628", textDecoration: "none" }}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>
                  WhatsApp
                </a>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(propertyUrl);
                    setLinkCopied(true);
                    setTimeout(() => setLinkCopied(false), 2000);
                  }}
                  style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 8px", borderRadius: 8, fontSize: 13, fontWeight: 600, color: linkCopied ? "#16A34A" : "#0A1628", background: "none", border: "none", cursor: "pointer", textAlign: "left" }}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>
                  {linkCopied ? "Copied!" : "Copy Link"}
                </button>
              </div>
            </div>
          ) : null}

          <button
            type="button"
            onClick={onReport}
            aria-label="Report this listing"
            style={{
              width: "40px",
              height: "40px",
              borderRadius: "50%",
              border: "1.5px solid #E5E7EB",
              background: "#fff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              flexShrink: 0,
            }}
          >
            <Flag size={16} color="#6B7280" />
          </button>
          <button
            type="button"
            onClick={onToggleSave}
            disabled={saveLoading}
            aria-label={isSaved ? "Remove from saved spaces" : "Save this listing"}
            style={{
              width: "40px",
              height: "40px",
              borderRadius: "50%",
              border: "1.5px solid #E5E7EB",
              background: "#fff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: saveLoading ? "not-allowed" : "pointer",
              flexShrink: 0,
            }}
          >
            <Heart
              size={18}
              fill={isSaved ? "#2E58EC" : "none"}
              color={isSaved ? "#2E58EC" : "#6B7280"}
            />
          </button>
        </div>
      </div>

      <h1 className="mt-4 text-[clamp(22px,5vw,32px)] font-extrabold leading-tight text-[#0A1628]">
        {property.title}
      </h1>

      <div className="mt-4 flex flex-col gap-3 text-sm text-[#6B7280] md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-2">
          <MapPin size={16} className="text-[#6B7280]" />
          <span className="text-[15px]">{property.location}</span>
        </div>

        <div className="flex items-center gap-2 text-[15px]">
          <Star size={16} className="fill-[#305CDE] text-[#305CDE]" />
          <span className="font-semibold text-[#111827]">{property.rating}</span>
          <button
            type="button"
            onClick={scrollToReviews}
            className="text-[#6B7280] underline-offset-4 transition hover:text-[#0A1628] hover:underline"
          >
            ({property.reviewCount} reviews)
          </button>
        </div>
      </div>

      {property?.capacity ? (
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "6px",
            background: "#FFFFFF",
            border: "1px solid #E5E7EB",
            borderRadius: "9999px",
            padding: "6px 14px",
            fontSize: "13px",
            color: "#374151",
            fontWeight: "500",
            marginTop: "8px",
          }}
        >
          <Users size={14} />
          <span>Up to {property.capacity} {property.capacity === 1 ? "person" : "people"}</span>
        </div>
      ) : null}
    </div>
  );
}

const REPORT_REASONS = [
  { value: "spam", label: "Spam" },
  { value: "inappropriate", label: "Inappropriate content" },
  { value: "fraud", label: "Suspected fraud" },
  { value: "fake_listing", label: "Fake or misleading listing" },
  { value: "other", label: "Other" },
];

function ReportListingModal({ propertyId, onClose }) {
  const [reason, setReason] = useState("spam");
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    setLoading(true);
    try {
      const res = await apiFetch("/reports", {
        method: "POST",
        body: JSON.stringify({ type: "property", targetId: propertyId, reason, description }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(
          data.error === "You have already reported this"
            ? "You've already reported this listing."
            : data.error || "Failed to submit report. Please try again."
        );
        return;
      }
      toast.success("Report submitted. Our team will review it shortly.");
      onClose();
    } catch (err) {
      toast.error("Failed to submit report. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[600] flex items-center justify-center bg-black/50 px-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold text-[#0A1628]">Report this listing</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="text-[#6B7280] hover:text-[#0A1628]"
          >
            <X size={20} />
          </button>
        </div>
        <p className="mt-1 text-sm text-[#6B7280]">
          Let us know what's wrong with this listing. Our team will review it.
        </p>

        <label htmlFor="report-reason" className="mt-4 block text-xs font-semibold uppercase tracking-wide text-[#6B7280]">
          Reason
        </label>
        <select
          id="report-reason"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          className="mt-1 w-full rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm text-[#111827]"
        >
          {REPORT_REASONS.map((r) => (
            <option key={r.value} value={r.value}>{r.label}</option>
          ))}
        </select>

        <label htmlFor="report-description" className="mt-4 block text-xs font-semibold uppercase tracking-wide text-[#6B7280]">
          Details (optional)
        </label>
        <textarea
          id="report-description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={1000}
          rows={4}
          placeholder="Tell us more about the issue..."
          className="mt-1 w-full rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm text-[#111827]"
        />

        <div className="mt-5 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#E5E7EB] px-4 py-2 text-sm font-semibold text-[#111827]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={loading}
            className="rounded-lg bg-[#0A1628] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
          >
            {loading ? "Submitting..." : "Submit Report"}
          </button>
        </div>
      </div>
    </div>
  );
}

function HostSection({ property }) {
  return (() => {
    const hostName = hostPublicName(property?.host);

    const hostInitials = hostName
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);

    const hasRealAvatar = property?.host?.profileImage &&
      !property.host.profileImage.includes("gravatar") &&
      !property.host.profileImage.includes("00000000000000000000000000000000");

    const hostLink = property?.host?.slug || property?.host?._id;

    return (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "16px",
          padding: "20px 0",
          borderTop: "1px solid #E5E7EB",
          borderBottom: "1px solid #E5E7EB",
          margin: "24px 0",
        }}
      >
        <Link
          to={hostLink ? `/host/${hostLink}` : "#"}
          style={{
            display: "flex",
            alignItems: "center",
            gap: "16px",
            textDecoration: "none",
            pointerEvents: hostLink ? "auto" : "none",
          }}
        >
          <div
            style={{
              width: "56px",
              height: "56px",
              borderRadius: "50%",
              overflow: "hidden",
              flexShrink: 0,
              background: hasRealAvatar ? "transparent" : "#0A1628",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {hasRealAvatar ? (
              <img
                src={property.host.profileImage}
                alt={hostName}
                style={{ width: "100%", height: "100%", objectFit: "cover" }}
              />
            ) : (
              <span style={{ color: "#fff", fontSize: "18px", fontWeight: "700" }}>
                {hostInitials}
              </span>
            )}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <p style={{ fontSize: "16px", fontWeight: "700", color: "#0A1628", margin: 0, overflowWrap: "break-word" }}>
              {hostName}
            </p>
          <p style={{ fontSize: "13px", color: "#6B7280", margin: "2px 0 0" }}>
            {property?.host?.isVerified ? (
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "4px",
                }}
              >
                <Check size={12} />
                Verified Host
              </span>
            ) : (
              "Host"
            )}{" "}
            · Hosting since{" "}
            {new Date(property?.host?.createdAt || property?.createdAt).toLocaleDateString(
              "en-GB",
              { month: "long", year: "numeric" }
            )}
          </p>
          </div>
        </Link>
        <button
          onClick={async () => {
            const token = localStorage.getItem("vencome_token");
            if (!token) {
              window.location.href = "/login";
              return;
            }
            try {
              const res = await apiFetch(`/messages/property/${property?._id}`);
              const data = await res.json();
              window.location.href = `/customer/messages/${data.conversation._id}`;
            } catch (err) {
              console.error("Failed to open conversation:", err);
            }
          }}
          style={{
            padding: "10px 20px",
            borderRadius: "8px",
            border: "1.5px solid #0A1628",
            background: "#fff",
            color: "#0A1628",
            fontSize: "14px",
            fontWeight: "600",
            cursor: "pointer",
          }}
        >
          Contact Host
        </button>
      </div>
    );
  })();
}

function DescriptionSection({ description, expanded, onToggle }) {
  const textRef = useRef(null);
  const [isLong, setIsLong] = useState(false);

  // "Show more" only when the shortened text really hides something. Expanded
  // text has no height limit, so a long description is never cut off.
  useEffect(() => {
    const text = textRef.current;
    if (!text || expanded) return;
    const measure = () => setIsLong(text.scrollHeight > text.clientHeight + 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(text);
    return () => observer.disconnect();
  }, [description, expanded]);

  return (
    <div className="border-b border-[#E5E7EB] py-6">
      <h2 className="text-[20px] font-bold text-[#0A1628]">About This Space</h2>

      <p
        ref={textRef}
        className={`mt-4 whitespace-pre-line break-words text-[15px] leading-7 text-[#374151] ${expanded ? "" : "line-clamp-[8]"}`}
      >
        {description}
      </p>

      {isLong ? (
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={expanded}
          className="mt-4 text-[14px] font-semibold text-[#305CDE]"
        >
          {expanded ? "Show less" : "Show more"}
        </button>
      ) : null}
    </div>
  );
}

function AmenitiesSection({ property }) {
  const items = includedItems(property);
  const addOns = addOnsOf(property);

  return (
    <>
    <div className="border-b border-[#E5E7EB] py-6">
      <h2 className="text-[20px] font-bold text-[#0A1628]">What's Included</h2>

      <div className="mt-5">
        {items.length > 0 ? (
          <ul
            style={{
              listStyle: "none",
              padding: 0,
              margin: 0,
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
              gap: "10px",
            }}
          >
            {items.map((item, index) => (
              <li
                key={index}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                  fontSize: "14px",
                  color: "#374151",
                }}
              >
                <span
                  style={{
                    width: "20px",
                    height: "20px",
                    borderRadius: "50%",
                    background: "#F0FDF4",
                    border: "1px solid #86EFAC",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                    fontSize: "11px",
                    color: "#16A34A",
                    fontWeight: "700",
                  }}
                >
                  <Check size={12} />
                </span>
                {item.trim()}
              </li>
            ))}
          </ul>
        ) : (
          <p style={{ fontSize: "14px", color: "#9CA3AF", fontStyle: "italic" }}>
            Details provided on request
          </p>
        )}
      </div>
    </div>

      {/* A section of its own, so paid extras can't be read as included. */}
      {addOns.length > 0 ? (
        <div className="border-b border-[#E5E7EB] py-6">
          <h2 className="text-[20px] font-bold text-[#0A1628]">Optional add-ons</h2>
          <p className="mt-1 text-[13px] text-[#6B7280]">Not included in the price. Choose them when you book.</p>
          <ul className="mt-3 grid grid-cols-1 gap-x-8 gap-y-2 sm:grid-cols-2">
            {addOns.map((extra) => (
              <li key={extra.name} className="flex justify-between gap-4 text-[14px] text-[#374151]">
                <span className="min-w-0 break-words">{extra.name}</span>
                <span className="shrink-0 font-semibold text-[#0A1628]">{addOnPrice(extra)}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </>
  );
}

// One card per identical bookable unit (Property.unitsCount, e.g. "5
// identical chairs" on one listing). Before dates are picked, every card
// just shows as a normal unit. Once unitAvailability has loaded for a real
// date range, cards whose number appears in takenUnits gray out with a
// "Booked" lock -- so a guest can see at a glance exactly which units are
// free for the dates they're considering, not just an aggregate count.
function UnitsAvailableSection({ unitsCount, unitAvailability, hasDatesSelected }) {
  if (!unitsCount || unitsCount <= 1) return null;

  const takenUnits = new Set(unitAvailability?.takenUnits || []);

  return (
    <div className="border-b border-[#E5E7EB] py-6">
      <h2 className="text-[20px] font-bold text-[#0A1628]">Units Available</h2>
      <p className="mt-1 text-[13px] text-[#6B7280]">
        This space has {unitsCount} identical units. {hasDatesSelected ? "Availability shown for your selected dates." : "Pick your dates to see which are free."}
      </p>

      <div
        style={{
          marginTop: "16px",
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(96px, 1fr))",
          gap: "10px",
        }}
      >
        {Array.from({ length: unitsCount }, (_, i) => i + 1).map((unitNumber) => {
          const isTaken = hasDatesSelected && takenUnits.has(unitNumber);
          return (
            <div
              key={unitNumber}
              style={{
                borderRadius: "12px",
                border: `1.5px solid ${isTaken ? "#E5E7EB" : "#BFDBFE"}`,
                background: isTaken ? "#F9FAFB" : "#F0F6FF",
                padding: "14px 10px",
                textAlign: "center",
                opacity: isTaken ? 0.5 : 1,
                filter: isTaken ? "grayscale(0.6)" : "none",
                transition: "opacity 0.2s, filter 0.2s",
              }}
            >
              <div
                style={{
                  width: "32px",
                  height: "32px",
                  borderRadius: "50%",
                  margin: "0 auto 8px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  background: isTaken ? "#E5E7EB" : "#DBEAFE",
                  color: isTaken ? "#9CA3AF" : "#2563EB",
                }}
              >
                {isTaken ? <Lock size={15} /> : <Users size={15} />}
              </div>
              <div style={{ fontSize: "13px", fontWeight: "700", color: isTaken ? "#9CA3AF" : "#0A1628" }}>
                Unit {unitNumber}
              </div>
              <div
                style={{
                  fontSize: "11px",
                  fontWeight: "600",
                  marginTop: "2px",
                  color: isTaken ? "#9CA3AF" : "#16A34A",
                }}
              >
                {isTaken ? "Booked" : "Available"}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function PricingSection({ pricing, selectedPricingTier, onSelectTier, minimumTermMonths = 0, vat }) {
  return (
    <div className="border-b border-[#E5E7EB] py-6">
      <h2 className="text-[20px] font-bold text-[#0A1628]">Pricing Options</h2>

      <div style={{ display: "flex", flexWrap: "wrap", gap: "16px", marginTop: "16px" }}>
        {pricing.map((tier, index) => {
          const keyMap = {
            "Per Hour": "hourly",
            "Per Day": "daily",
            "Per Week": "weekly",
            "Per Month": "monthly",
            "Per Year": "annual",
          };
          const key = keyMap[tier.label];
          const displayQuote = quotePrice({
            corePence: Math.round(tier.price * 100),
            quantity: 1,
            tax: vat?.[key],
          });
          const labels = {
            hourly: "PER HOUR",
            daily: "PER DAY",
            weekly: "PER WEEK",
            monthly: "PER MONTH",
            annual: "PER YEAR",
          };
          const units = {
            hourly: "/ hour",
            daily: "/ day",
            weekly: "/ week",
            monthly: "/ month",
            annual: "/ year",
          };
          const descriptions = {
            hourly: "1 hour minimum",
            daily: "Full day booking",
            weekly: "Weekly arrangement",
            monthly: minimumTermMonths > 0 ? `${minimumTermMonths}-month minimum` : "Monthly rolling",
            annual: "Annual lease",
          };

          return (
            <div
              key={key || `${tier.unit}-${index}`}
              onClick={() => onSelectTier(index)}
              style={{
                border: "1px solid #E5E7EB",
                borderRadius: "12px",
                padding: "20px 24px",
                minWidth: "160px",
                flex: "1",
                cursor: "pointer",
              }}
            >
              <p
                style={{
                  fontSize: "11px",
                  fontWeight: "700",
                  color: "#6B7280",
                  letterSpacing: "1px",
                  marginBottom: "8px",
                }}
              >
                {labels[key]}
              </p>
              <p
                style={{
                  fontSize: "24px",
                  fontWeight: "800",
                  color: "#0A1628",
                  marginBottom: "4px",
                }}
              >
                £{(displayQuote.totalPence / 100).toLocaleString("en-GB", { minimumFractionDigits: displayQuote.totalPence % 100 ? 2 : 0, maximumFractionDigits: 2 })}
                <span
                  style={{
                    fontSize: "14px",
                    fontWeight: "400",
                    color: "#6B7280",
                  }}
                >
                  {" "}
                  {units[key]}{displayQuote.vatRatePct > 0 ? " inc. VAT" : ""}
                </span>
              </p>
              {displayQuote.utilitiesPence > 0 && (
                <p className="text-[12px] text-[#6B7280]">Includes utilities</p>
              )}
              <p style={{ fontSize: "12px", color: "#9CA3AF" }}>{descriptions[key]}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function AvailabilitySection({
  visibleMonth,
  onMonthChange,
  calendarDays,
  selectedStartDate,
  selectedEndDate,
  unavailableDates,
  onDateSelect,
  today,
  selectedDays,
  availabilityTotal,
  availabilityBreakdown,
  openDaysLabel,
  openHours,
  dayHoursList,
}) {
  return (
    <div className="border-b border-[#E5E7EB] py-6">
      <h2 className="text-[20px] font-bold text-[#0A1628]">Availability</h2>
      <p className="mt-1 text-[13px] text-[#6B7280]">{openDaysLabel}</p>
      {dayHoursList ? (
        <div className="mt-2 grid max-w-xs grid-cols-[auto_1fr] gap-x-4 gap-y-1">
          {dayHoursList.map(({ day, label }) => (
            <p key={day} className="contents text-[13px] text-[#6B7280]">
              <span className="font-medium text-[#374151]">{day}</span>
              <span>{label}</span>
            </p>
          ))}
        </div>
      ) : (
        <p className="mt-1 text-[13px] text-[#6B7280]">{openHours}</p>
      )}

      <div className="mt-5 rounded-[18px] border border-[#E5E7EB] bg-white p-4">
        <div className="mb-5 flex items-center justify-between">
          <button
            type="button"
            onClick={() =>
              onMonthChange(
                new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() - 1, 1)
              )
            }
            className="flex h-10 w-10 items-center justify-center rounded-full border border-[#E5E7EB] text-[#0A1628]"
          >
            <ChevronLeft size={18} />
          </button>

          <h3 className="text-[18px] font-bold text-[#0A1628]">
            {visibleMonth.toLocaleDateString("en-GB", {
              month: "long",
              year: "numeric",
            })}
          </h3>

          <button
            type="button"
            onClick={() =>
              onMonthChange(
                new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() + 1, 1)
              )
            }
            className="flex h-10 w-10 items-center justify-center rounded-full border border-[#E5E7EB] text-[#0A1628]"
          >
            <ChevronRight size={18} />
          </button>
        </div>

        <div className="grid grid-cols-7 gap-2 text-center text-[12px] font-medium text-[#6B7280]">
          {WEEKDAY_LABELS.map((label) => (
            <span key={label} className="py-2">
              {label}
            </span>
          ))}
        </div>

        <div className="mt-2 grid grid-cols-7 gap-2">
          {calendarDays.map((item) => {
            if (!item.date) {
              return <span key={item.key} className="h-10 w-10" />;
            }

            const date = startOfDay(item.date);
            const unavailable = unavailableDates.has(date.toDateString());
            const past = date < today;
            const isStart = isSameDay(date, selectedStartDate);
            const isEnd = isSameDay(date, selectedEndDate);
            const inRange = isBetweenDates(date, selectedStartDate, selectedEndDate);
            const isToday = isSameDay(date, today);

            const rangeClasses = isStart && isEnd
              ? "rounded-full bg-[#0A1628] text-white"
              : isStart
              ? "rounded-l-full rounded-r-none bg-[#0A1628] text-white"
              : isEnd
              ? "rounded-r-full rounded-l-none bg-[#0A1628] text-white"
              : inRange
              ? "rounded-none bg-[rgba(10,22,40,0.08)] text-[#111827]"
              : unavailable
              ? "rounded-full bg-[#F3F4F6] text-[#D1D5DB] line-through"
              : "rounded-full bg-white text-[#111827] hover:bg-[#F8F6F0]";

            return (
              <button
                key={item.key}
                type="button"
                onClick={() => onDateSelect(date)}
                disabled={unavailable || past}
                className={`flex h-10 w-10 items-center justify-center text-[14px] transition ${rangeClasses} ${
                  past ? "cursor-not-allowed opacity-35" : ""
                } ${isToday ? "border-2 border-[#305CDE]" : ""}`}
              >
                {date.getDate()}
              </button>
            );
          })}
        </div>

        {selectedDays > 0 ? (
          <p className="mt-5 rounded-xl bg-[#F8F6F0] px-4 py-3 text-[14px] font-medium text-[#0A1628]">
            {availabilityBreakdown || `${selectedDays} day${selectedDays !== 1 ? "s" : ""} selected — ${formatCurrency(availabilityTotal)} total`}
          </p>
        ) : null}
      </div>
    </div>
  );
}

function HouseRulesSection({ property }) {
  return (
    <div className="border-b border-[#E5E7EB] py-6">
      <h2 className="text-[20px] font-bold text-[#0A1628]">Space Rules</h2>

      <div className="mt-5">
        {(() => {
          const rules =
            property?.features?.houseRules ||
            property?.features?.spaceRules ||
            property?.spaceRules ||
            property?.houseRules;
          return rules ? (
            <p
              style={{
                fontSize: "15px",
                color: "#374151",
                lineHeight: "1.8",
                whiteSpace: "pre-line",
              }}
            >
              {rules}
            </p>
          ) : (
            <p style={{ fontSize: "14px", color: "#9CA3AF", fontStyle: "italic" }}>
              No specific rules provided
            </p>
          );
        })()}
      </div>
    </div>
  );
}

// Shows a compact preview of the host's listing-specific terms (separate
// from VenCome's platform Terms & Conditions) with a "Read More" button that
// opens the full text in a scrollable modal. Renders nothing if the host
// hasn't set any terms for this listing -- this section, and the checkout
// agreement gate in BookingSidebar, both key off the same field.
function ListingTermsSection({ property }) {
  const [isOpen, setIsOpen] = useState(false);
  const terms = property?.listingTerms?.trim();

  if (!terms) return null;

  const preview = terms.length > 220 ? `${terms.slice(0, 220).trim()}...` : terms;

  return (
    <div className="border-b border-[#E5E7EB] py-6">
      <h2 className="text-[20px] font-bold text-[#0A1628]">Listing Terms</h2>
      <p className="mt-1 text-[13px] text-[#6B7280]">
        Set by the host for this specific space, in addition to VenCome's platform Terms &amp; Conditions.
      </p>

      <div className="mt-4">
        <p style={{ fontSize: "15px", color: "#374151", lineHeight: "1.8", whiteSpace: "pre-line" }}>
          {preview}
        </p>
        {terms.length > 220 && (
          <button
            type="button"
            onClick={() => setIsOpen(true)}
            style={{
              marginTop: "8px",
              background: "none",
              border: "none",
              padding: 0,
              color: "#0A1628",
              fontWeight: "700",
              fontSize: "14px",
              textDecoration: "underline",
              cursor: "pointer",
            }}
          >
            Read More
          </button>
        )}
      </div>

      {isOpen && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 9999,
            padding: "20px",
          }}
          onClick={() => setIsOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: "#fff",
              borderRadius: "20px",
              padding: "32px",
              maxWidth: "560px",
              width: "100%",
              maxHeight: "80vh",
              display: "flex",
              flexDirection: "column",
              boxShadow: "0 20px 60px rgba(0,0,0,0.2)",
            }}
          >
            <h2 style={{ fontSize: "20px", fontWeight: "700", color: "#0A1628", marginBottom: "16px" }}>
              Listing Terms
            </h2>
            <div style={{ overflowY: "auto" }}>
              <p style={{ fontSize: "14px", color: "#374151", lineHeight: "1.8", whiteSpace: "pre-line" }}>
                {terms}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              style={{
                marginTop: "20px",
                width: "100%",
                background: "#0A1628",
                color: "#fff",
                border: "none",
                borderRadius: "10px",
                padding: "14px",
                fontSize: "15px",
                fontWeight: "700",
                cursor: "pointer",
              }}
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function LocationSection({ property }) {
  return (
    <div className="border-b border-[#E5E7EB] py-6">
      <h2 className="text-[20px] font-bold text-[#0A1628]">Location</h2>

      <div className="mt-5 overflow-hidden rounded-2xl border border-[#E5E7EB] bg-[#E5E7EB]">
        <div
          id="property-detail-map"
          style={{
            width: "100%",
            height: "320px",
            borderRadius: "16px",
            overflow: "hidden",
            border: "1px solid #E5E7EB",
            background: "#f3f4f6",
          }}
        />
      </div>

      {property.location_detail?.description ? (
        <p className="mt-5 text-[14px] leading-7 text-[#6B7280]">
          {property.location_detail.description}
        </p>
      ) : null}
    </div>
  );
}

function ReviewsSection({
  property,
  displayedReviews,
  showAllReviews,
  onToggleShowAll,
  expandedReviews,
  onToggleReview,
  reviewPercentages,
}) {
  return (
    <div className="py-6">
      <div className="flex flex-col gap-8 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <p className="text-[64px] font-extrabold leading-none text-[#0A1628]">
            {property.rating}
          </p>
          <p className="mt-3 flex items-center gap-2 text-[14px] font-semibold text-[#305CDE]">
            <Star size={16} className="fill-current" />
            Exceptional
          </p>
          <p className="mt-2 text-[13px] text-[#6B7280]">
            Based on {property.reviewCount} reviews
          </p>
        </div>

        <div className="w-full max-w-[420px] space-y-3">
          {reviewPercentages.map((item) => (
            <div key={item.score} className="grid grid-cols-[36px_1fr_44px] items-center gap-3">
              <span className="inline-flex items-center gap-1 text-[12px] text-[#111827]">
                {item.score}
                <Star size={12} color="#C9A84C" fill="#C9A84C" />
              </span>
              <div className="h-1 rounded-full bg-[#E5E7EB]">
                <div
                  className="h-1 rounded-full bg-[#0A1628]"
                  style={{ width: `${item.percentage}%` }}
                />
              </div>
              <span className="text-right text-[12px] text-[#6B7280]">
                {item.percentage}%
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2">
        {displayedReviews.map((review) => {
          const expanded = expandedReviews[review.id];
          const shouldToggle = review.text.length > 160;

          return (
            <div
              key={review.id}
              className="rounded-[14px] border border-[#E5E7EB] bg-white p-5"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <img
                    src={review.avatar}
                    alt={review.author}
                    className="h-10 w-10 rounded-full object-cover"
                  />
                  <div>
                    <p className="text-[14px] font-semibold text-[#111827]">
                      {review.author}
                    </p>
                    <div className="mt-1 flex items-center gap-1 text-[#305CDE]">
                      {Array.from({ length: review.rating }).map((_, index) => (
                        <Star key={index} size={14} className="fill-current" />
                      ))}
                    </div>
                  </div>
                </div>

                <p className="text-right text-[12px] text-[#6B7280]">{review.date}</p>
              </div>

              <p
                className={`mt-4 text-[14px] leading-7 text-[#374151] ${
                  expanded ? "" : "line-clamp-3"
                }`}
              >
                {review.text}
              </p>

              {shouldToggle ? (
                <button
                  type="button"
                  onClick={() => onToggleReview(review.id)}
                  className="mt-3 text-[13px] font-semibold text-[#305CDE]"
                >
                  {expanded ? "Read less" : "Read more"}
                </button>
              ) : null}
            </div>
          );
        })}
      </div>

      {property.reviewCount > 0 ? (
        <button
          type="button"
          onClick={onToggleShowAll}
          className="mt-8 w-full rounded-[10px] border-[1.5px] border-[#0A1628] px-4 py-3 text-[14px] font-semibold text-[#0A1628] transition hover:bg-[#0A1628] hover:text-white"
        >
          {showAllReviews ? "Show fewer reviews" : `Show all ${property.reviewCount} reviews`}
        </button>
      ) : null}
    </div>
  );
}

const WEEKDAY_CHIPS = [
  { day: 1, label: "Mon" },
  { day: 2, label: "Tue" },
  { day: 3, label: "Wed" },
  { day: 4, label: "Thu" },
  { day: 5, label: "Fri" },
  { day: 6, label: "Sat" },
  { day: 0, label: "Sun" },
];
// pricing.vat key for a price tier's unit (annual has no VAT settings).
const VAT_KEY_BY_UNIT = { hour: "hourly", halfday: "halfDay", day: "daily", week: "weekly", month: "monthly" };

// Core / utilities / VAT lines for the booking panel, when there is more
// than the core price to show.
function PriceBreakdownLines({ q }) {
  if (!q || (!q.utilitiesPence && !q.vatPence && !q.extrasPence)) return null;
  const gbp = (pence) => `£${(pence / 100).toFixed(2)}`;
  const rows = [
    ["Core price", q.corePence],
    ...(q.utilitiesPence ? [["Utilities", q.utilitiesPence]] : []),
    ...(q.extrasPence ? [["Add-ons", q.extrasPence]] : []),
    ...(q.vatPence ? [[q.extrasVatPence ? "VAT" : `VAT at ${q.vatRatePct}%`, q.vatPence]] : []),
  ];
  return rows.map(([label, amount]) => (
    <div key={label} style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", color: "#6B7280", marginBottom: "4px" }}>
      <span>{label}</span>
      <span>{gbp(amount)}</span>
    </div>
  ));
}

// Weekly and fortnightly both count calendar weeks from the start date.
const PERIOD_LABEL = { weekly: "How many weeks", biweekly: "How many weeks", monthly: "How many months" };
const PERIOD_WORD = { weekly: "weeks", biweekly: "weeks", monthly: "months" };
const RECURRING_LIST_LIMIT = 8;
const RECURRING_HELP = {
  startDate: "Your first day in the space.",
  repeatOn: "The days you need the space each week.",
  repeatEvery: "How often the pattern repeats, for example every week or every 2 weeks.",
  howMany: "How long the booking runs in total.",
};

// A small "?" beside a form label: the explanation shows on hover, and on
// tap for touch screens.
function HelpTip({ text }) {
  const [open, setOpen] = useState(false);
  return (
    <span
      style={{ position: "relative", display: "inline-flex", marginLeft: 6, verticalAlign: "middle" }}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        aria-label={text}
        onClick={(event) => {
          event.preventDefault();
          setOpen((current) => !current);
        }}
        onBlur={() => setOpen(false)}
        style={{
          width: 16,
          height: 16,
          borderRadius: "50%",
          border: "1px solid #9CA3AF",
          background: "#fff",
          color: "#6B7280",
          fontSize: 10,
          fontWeight: 700,
          lineHeight: "14px",
          padding: 0,
          cursor: "help",
        }}
      >
        ?
      </button>
      {open && (
        <span
          role="tooltip"
          style={{
            position: "absolute",
            bottom: "calc(100% + 6px)",
            left: -8,
            width: 220,
            background: "#0A1628",
            color: "#fff",
            fontSize: 12,
            fontWeight: 500,
            lineHeight: 1.4,
            padding: "6px 10px",
            borderRadius: 6,
            zIndex: 30,
          }}
        >
          {text}
        </span>
      )}
    </span>
  );
}

// Every date a recurring booking will make, the last date and the total, so
// the guest knows exactly what they're booking before they click.
function RecurringSummary({ preview }) {
  const { items, total, unit } = preview;
  const samePrice = items.every((item) => item.price === items[0].price);
  const last = items[items.length - 1];
  const gbp = (amount) => `£${Number(amount.toFixed(2)).toLocaleString()}`;
  return (
    <div style={{ marginTop: "12px", background: "#F5F7FF", borderRadius: "10px", padding: "12px 14px", fontSize: "13px", color: "#374151" }}>
      <p style={{ fontWeight: "700", color: "#0A1628", margin: "0 0 6px" }}>
        {items.length} booking{items.length !== 1 ? "s" : ""}
      </p>
      <ul style={{ margin: 0, paddingLeft: "18px", lineHeight: 1.7 }}>
        {items.slice(0, RECURRING_LIST_LIMIT).map((item) => (
          <li key={item.checkIn.toISOString()}>
            {formatOccurrence(item, unit)}
            {!samePrice && <span style={{ color: "#6B7280" }}> · {gbp(item.price)}</span>}
          </li>
        ))}
      </ul>
      {items.length > RECURRING_LIST_LIMIT && (
        <p style={{ margin: "4px 0 0", color: "#6B7280" }}>+ {items.length - RECURRING_LIST_LIMIT} more</p>
      )}
      {preview.standardHours && (
        <p style={{ margin: "6px 0 0", color: "#6B7280" }}>Booked 09:00–17:00 each day (the host hasn't set opening hours).</p>
      )}
      <p style={{ margin: "8px 0 0", color: "#6B7280" }}>
        Last booking: {last.checkIn.toLocaleDateString("en-GB", { timeZone: "Europe/London", weekday: "short", day: "numeric", month: "short", year: "numeric" })}
      </p>
      <div style={{ marginTop: "8px" }}>
        <PriceBreakdownLines q={preview.totals} />
      </div>
      <p style={{ margin: "8px 0 0", paddingTop: "8px", borderTop: "1px solid #E0E7FF", fontWeight: "800", color: "#0A1628", fontSize: "14px" }}>
        {samePrice
          ? `${items.length} booking${items.length !== 1 ? "s" : ""} × ${gbp(items[0].price)} = ${gbp(total)}`
          : `Total ${gbp(total)}`}
      </p>
    </div>
  );
}

// Lease: when it starts, how many months (at least the listing's minimum),
// and what's paid when -- month 1 at checkout, then each month on its own.
function LeaseFields({ quote, minimum, months, config, onChange, unavailableDates }) {
  const gbp = (pence) => `£${(pence / 100).toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const stepButton = {
    width: "36px",
    height: "36px",
    borderRadius: "50%",
    border: "1.5px solid #E5E7EB",
    background: "#fff",
    fontSize: "18px",
    cursor: "pointer",
  };
  return (
    <div style={{ marginBottom: "20px" }}>
      <p style={{ margin: "0 0 12px", fontSize: "13px", color: "#374151", background: "#F5F7FF", borderRadius: "10px", padding: "10px 12px" }}>
        <strong>{minimum}-month minimum.</strong> Paid monthly — you pay the first month now, then each month is taken from
        your card 3 days before it starts.
      </p>
      <label style={{ fontSize: "13px", fontWeight: "600", color: "#374151", display: "block", marginBottom: "6px" }}>Lease starts</label>
      <CalendarPicker
        value={config.startDate}
        onChange={(value) => onChange({ ...config, startDate: value })}
        placeholder="Select a start date"
        unavailableDates={unavailableDates}
      />
      <label style={{ fontSize: "13px", fontWeight: "600", color: "#374151", display: "block", margin: "12px 0 6px" }}>Months</label>
      <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
        <button
          type="button"
          aria-label="Fewer months"
          onClick={() => onChange({ ...config, months: Math.max(minimum, months - 1) })}
          disabled={months <= minimum}
          style={{ ...stepButton, opacity: months <= minimum ? 0.4 : 1 }}
        >
          −
        </button>
        <span style={{ fontSize: "18px", fontWeight: "700", color: "#0A1628", minWidth: "32px", textAlign: "center" }}>{months}</span>
        <button
          type="button"
          aria-label="More months"
          onClick={() => onChange({ ...config, months: Math.min(36, months + 1) })}
          disabled={months >= 36}
          style={{ ...stepButton, opacity: months >= 36 ? 0.4 : 1 }}
        >
          +
        </button>
      </div>
      <div style={{ marginTop: "14px", borderRadius: "12px", padding: "14px 16px", border: "1.5px solid #E5E7EB" }}>
        <PriceBreakdownLines q={quote} />
        <div style={{ display: "flex", justifyContent: "space-between", fontWeight: "800", color: "#0A1628", fontSize: "15px" }}>
          <span>Due today (month 1)</span>
          <span>{gbp(quote.totalPence)}</span>
        </div>
        <p style={{ margin: "8px 0 0", fontSize: "13px", color: "#6B7280" }}>
          Then {months - 1} monthly payment{months - 1 === 1 ? "" : "s"} of {gbp(quote.totalPence)}. Lease total{" "}
          {gbp(quote.totalPence * months)} over {months} months.
        </p>
      </div>
    </div>
  );
}

function BookingSidebar({
  property,
  enabledPricingOptions,
  selectedDurationType,
  onSelectDurationType,
  takenRanges,
  bookingMode,
  onBookingModeChange,
  checkIn,
  checkOut,
  onCheckInChange,
  onCheckOutChange,
  selectedDates,
  onSelectedDatesChange,
  recurringConfig,
  onRecurringConfigChange,
  recurringPreview,
  activity,
  onActivityChange,
  guests,
  onGuestsChange,
  chosenAddOns,
  addOnSelection,
  onAddOnAmountChange,
  onChosenAddOnsChange,
  bookingReason,
  onBookingReasonChange,
  bookingLoading,
  bookingError,
  onBook,
  onEnquiry,
  bookingMetrics,
  bookingQuote,
  bookingTotal,
  platformFee,
  unavailableDates,
  unitAvailability,
  leaseQuote,
  leaseMinimum,
  leaseMonths,
  leaseConfig,
  onLeaseConfigChange,
}) {
  const t = useSiteText();
  const minDateTime = new Date().toISOString().slice(0, 16);
  const minDate = new Date().toISOString().slice(0, 10);
  const maxCapacity =
    property?.features?.capacity ||
    property?.features?.seatCapacity ||
    property?.features?.maxGuests ||
    100;
  const selectedOption = enabledPricingOptions.find(
    (option) => option.key === selectedDurationType
  );
  // Hourly shows the usual rate for the chosen activity, not the cheapest one.
  const shownRate = selectedOption?.key === "hourly"
    ? baseHourlyRate(property?.pricing, activity) || selectedOption.price
    : selectedOption?.price;
  const selectedPriceQuote = selectedOption ? quotePrice({
    corePence: Math.round(shownRate * 100),
    tax: property?.pricing?.vat?.[selectedOption.key],
  }) : null;
  const hourlyDisplayRate = (rate) => {
    const q = quotePrice({ corePence: Math.round(rate * 100), tax: property?.pricing?.vat?.hourly });
    return `£${(q.totalPence / 100).toLocaleString("en-GB", { minimumFractionDigits: q.totalPence % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;
  };
  // Recurring needs a start date (and times, for hourly) before it can book.
  const recurringIncomplete = bookingMode === "recurring" && !recurringPreview?.items.length;
  // Repeat days on offer: only days the space is open.
  const fixedHourly = selectedDurationType === "hourly" && !!property?.availability?.fixedSlots;
  useEffect(() => {
    if (fixedHourly && bookingMode !== "single") onBookingModeChange("single");
  }, [fixedHourly, bookingMode, onBookingModeChange]);
  const repeatDayChips = WEEKDAY_CHIPS.filter(({ day }) => openWeekdays(property?.availability?.openDays || []).includes(day));

  return (
    <div
      style={{
        background: "#fff",
        borderRadius: "16px",
        border: "1px solid #E5E7EB",
        padding: "24px",
        position: "sticky",
        top: "100px",
        boxShadow: "0 4px 24px rgba(0,0,0,0.08)",
      }}
    >
      {enabledPricingOptions.length > 0 && (
        <div style={{ marginBottom: "20px" }}>
          <p
            style={{
              fontSize: "13px",
              fontWeight: "600",
              color: "#6B7280",
              marginBottom: "8px",
              textTransform: "uppercase",
              letterSpacing: "0.5px",
            }}
          >
            Duration Type
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
            {enabledPricingOptions.map((option) => (
              <button
                key={option.key}
                onClick={() => onSelectDurationType(option.key)}
                style={{
                  padding: "8px 16px",
                  borderRadius: "9999px",
                  border: `2px solid ${
                    selectedDurationType === option.key ? "#0A1628" : "#E5E7EB"
                  }`,
                  background: selectedDurationType === option.key ? "#0A1628" : "#fff",
                  color: selectedDurationType === option.key ? "#fff" : "#0A1628",
                  fontSize: "13px",
                  fontWeight: "600",
                  cursor: "pointer",
                  transition: "all 0.15s ease",
                }}
              >
                {option.label}
              </button>
            ))}
          </div>
          {selectedDurationType && selectedOption ? (
            <p
              style={{
                marginTop: "8px",
                fontSize: "22px",
                fontWeight: "800",
                color: "#0A1628",
              }}
            >
              £{(selectedPriceQuote.totalPence / 100).toLocaleString("en-GB", { minimumFractionDigits: selectedPriceQuote.totalPence % 100 ? 2 : 0, maximumFractionDigits: 2 })}
              <span
                style={{
                  fontSize: "14px",
                  fontWeight: "400",
                  color: "#6B7280",
                }}
              >
                {" "}
                {selectedOption.unit}{selectedPriceQuote.vatRatePct > 0 ? " inc. VAT" : ""}{selectedPriceQuote.utilitiesPence > 0 ? " incl. utilities" : ""}
              </span>
            </p>
          ) : null}
          {selectedDurationType === "hourly" && minBookingHoursOf(property) > 0 && (
            <p style={{ marginTop: "4px", fontSize: "13px", fontWeight: "600", color: "#6B7280" }}>
              Minimum {minBookingHoursOf(property)} hour{minBookingHoursOf(property) === 1 ? "" : "s"}
            </p>
          )}
          {selectedDurationType === "hourly" && (
            <ActivityPicker pricing={property?.pricing} activity={activity} onChange={onActivityChange} show={hourlyDisplayRate} />
          )}
        </div>
      )}

      {selectedDurationType === "daily" && property?.availability?.openTime && property?.availability?.closeTime && (
        <p style={{ margin: "-12px 0 16px", fontSize: "13px", fontWeight: "600", color: "#6B7280" }}>
          Full day: {property.availability.openTime}–{property.availability.closeTime}
        </p>
      )}
      {selectedDurationType === "halfDay" ? (
        <HalfDayPicker
          slots={halfDaySlots(property?.pricing)}
          flexHours={flexibleHours(property?.pricing)}
          availability={property?.availability}
          taken={takenRanges}
          openDays={property?.availability?.openDays}
          checkIn={checkIn}
          onPick={(start, end) => {
            onCheckInChange(start);
            onCheckOutChange(end);
          }}
        />
      ) : leaseQuote ? (
        <LeaseFields
          quote={leaseQuote}
          minimum={leaseMinimum}
          months={leaseMonths}
          config={leaseConfig}
          onChange={onLeaseConfigChange}
          unavailableDates={unavailableDates}
        />
      ) : (
      <>
      <div style={{ marginBottom: "20px" }}>
        <p
          style={{
            fontSize: "13px",
            fontWeight: "600",
            color: "#6B7280",
            marginBottom: "8px",
            textTransform: "uppercase",
            letterSpacing: "0.5px",
          }}
        >
          Booking Type
        </p>
        <div style={{ display: "flex", gap: "8px" }}>
          {[
            { key: "single", label: "Single" },
            { key: "multiple", label: "Multiple Dates" },
            { key: "recurring", label: "Recurring" },
          ].filter((mode) => !fixedHourly || mode.key === "single").map((mode) => (
            <button
              key={mode.key}
              onClick={() => onBookingModeChange(mode.key)}
              style={{
                flex: 1,
                padding: "8px 4px",
                borderRadius: "8px",
                border: `2px solid ${
                  bookingMode === mode.key ? "#0A1628" : "#E5E7EB"
                }`,
                background: bookingMode === mode.key ? "#0A1628" : "#fff",
                color: bookingMode === mode.key ? "#fff" : "#0A1628",
                fontSize: "12px",
                fontWeight: "600",
                cursor: "pointer",
                transition: "all 0.15s ease",
              }}
            >
              {mode.label}
            </button>
          ))}
        </div>
      </div>

      {bookingMode === "single" && selectedDurationType === "hourly" && (
        <HourPicker
          availability={property?.availability}
          taken={takenRanges}
          openDays={property?.availability?.openDays}
          minHours={minBookingHoursOf(property)}
          checkIn={checkIn}
          checkOut={checkOut}
          onPick={(start, end) => {
            onCheckInChange(start);
            onCheckOutChange(end);
          }}
        />
      )}

      {bookingMode === "single" && selectedDurationType !== "hourly" && (
        <div style={{ marginBottom: "16px" }}>
          <div>
            <label style={{ fontSize: "13px", fontWeight: "600", color: "#374151", display: "block", marginBottom: "6px" }}>
              {selectedDurationType === "hourly" ? "Start Date & Time" : "Check In"}
            </label>
            <CalendarPicker
              value={checkIn}
              onChange={onCheckInChange}
              isHourly={selectedDurationType === "hourly"}
              placeholder={selectedDurationType === "hourly" ? "Select start date & time" : "Select check-in date"}
              openTime={property?.availability?.openTime || null}
              closeTime={property?.availability?.closeTime || null}
              unavailableDates={unavailableDates}
            />
          </div>
          <div style={{ marginTop: "12px" }}>
            <label style={{ fontSize: "13px", fontWeight: "600", color: "#374151", display: "block", marginBottom: "6px" }}>
              {selectedDurationType === "hourly" ? "End Date & Time" : "Check Out"}
            </label>
            <CalendarPicker
              value={checkOut}
              onChange={onCheckOutChange}
              isHourly={selectedDurationType === "hourly"}
              minDate={checkIn || undefined}
              placeholder={selectedDurationType === "hourly" ? "Select end date & time" : "Select check-out date"}
              openTime={property?.availability?.openTime || null}
              closeTime={property?.availability?.closeTime || null}
              unavailableDates={unavailableDates}
            />
          </div>
        </div>
      )}

      {bookingMode === "multiple" && (
        <div style={{ marginBottom: "16px" }}>
          <p
            style={{
              fontSize: "13px",
              fontWeight: "600",
              color: "#374151",
              marginBottom: "8px",
            }}
          >
            Select Dates
          </p>
          <p style={{ fontSize: "12px", color: "#6B7280", marginBottom: "12px" }}>
            Add each date or date range you want to book
          </p>
          {selectedDates.map((dateRange, index) => (
            <div
              key={`${dateRange.start}-${dateRange.end}-${index}`}
              style={{
                display: "flex",
                gap: "8px",
                marginBottom: "8px",
                alignItems: "center",
              }}
            >
              <input
                type="date"
                value={dateRange.start}
                onChange={(event) => {
                  const updated = [...selectedDates];
                  updated[index] = { ...updated[index], start: event.target.value };
                  onSelectedDatesChange(updated);
                }}
                style={{
                  flex: 1,
                  padding: "8px",
                  borderRadius: "8px",
                  border: "1.5px solid #E5E7EB",
                  fontSize: "13px",
                  outline: "none",
                }}
              />
              <span style={{ color: "#6B7280", fontSize: "12px" }}>to</span>
              <input
                type="date"
                value={dateRange.end}
                onChange={(event) => {
                  const updated = [...selectedDates];
                  updated[index] = { ...updated[index], end: event.target.value };
                  onSelectedDatesChange(updated);
                }}
                style={{
                  flex: 1,
                  padding: "8px",
                  borderRadius: "8px",
                  border: "1.5px solid #E5E7EB",
                  fontSize: "13px",
                  outline: "none",
                }}
              />
              <button
                aria-label="Remove date range"
                onClick={() =>
                  onSelectedDatesChange(selectedDates.filter((_, i) => i !== index))
                }
                style={{
                  background: "none",
                  border: "none",
                  color: "#DC2626",
                  cursor: "pointer",
                  fontSize: "16px",
                  padding: "4px",
                }}
              >
                <X size={16} />
              </button>
            </div>
          ))}
          <button
            onClick={() => onSelectedDatesChange([...selectedDates, { start: "", end: "" }])}
            style={{
              width: "100%",
              padding: "10px",
              borderRadius: "8px",
              border: "1.5px dashed #D1D5DB",
              background: "#F9FAFB",
              color: "#374151",
              fontSize: "13px",
              fontWeight: "600",
              cursor: "pointer",
              marginTop: "4px",
            }}
          >
            + Add Date Range
          </button>
        </div>
      )}

      {bookingMode === "recurring" && (
        <div style={{ marginBottom: "16px" }}>
          <div style={{ marginBottom: "12px" }}>
            <label
              style={{
                fontSize: "13px",
                fontWeight: "600",
                color: "#374151",
                display: "block",
                marginBottom: "6px",
              }}
            >
              Start date
              <HelpTip text={RECURRING_HELP.startDate} />
            </label>
            <input
              type="date"
              value={recurringConfig.startDate}
              onChange={(event) =>
                onRecurringConfigChange({
                  ...recurringConfig,
                  startDate: event.target.value,
                })
              }
              min={minDate}
              style={{
                width: "100%",
                padding: "10px 12px",
                borderRadius: "8px",
                border: "1.5px solid #E5E7EB",
                fontSize: "14px",
                outline: "none",
                boxSizing: "border-box",
              }}
            />
          </div>
          <div style={{ marginBottom: "12px" }}>
            <label
              style={{
                fontSize: "13px",
                fontWeight: "600",
                color: "#374151",
                display: "block",
                marginBottom: "6px",
              }}
            >
              Repeat every
              <HelpTip text={RECURRING_HELP.repeatEvery} />
            </label>
            <select
              value={recurringConfig.frequency}
              onChange={(event) =>
                onRecurringConfigChange({
                  ...recurringConfig,
                  frequency: event.target.value,
                })
              }
              style={{
                width: "100%",
                padding: "10px 12px",
                borderRadius: "8px",
                border: "1.5px solid #E5E7EB",
                fontSize: "14px",
                outline: "none",
                background: "#fff",
                boxSizing: "border-box",
              }}
            >
              <option value="weekly">Every Week</option>
              <option value="biweekly">Every 2 Weeks</option>
              <option value="monthly">Every Month</option>
            </select>
          </div>
          {recurringConfig.frequency !== "monthly" && ["hour", "day"].includes(recurringPreview?.unit) && (
            <div style={{ marginBottom: "12px" }}>
              <label style={{ fontSize: "13px", fontWeight: "600", color: "#374151", display: "block", marginBottom: "6px" }}>
                Repeat on
                <HelpTip text={RECURRING_HELP.repeatOn} />
              </label>
              <div style={{ display: "flex", gap: "4px" }}>
                {repeatDayChips.map(({ day, label }) => {
                  const selected = recurringConfig.weekdays.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      aria-pressed={selected}
                      onClick={() =>
                        onRecurringConfigChange({
                          ...recurringConfig,
                          weekdays: selected
                            ? recurringConfig.weekdays.filter((d) => d !== day)
                            : [...recurringConfig.weekdays, day],
                        })
                      }
                      style={{
                        flex: 1,
                        padding: "8px 0",
                        borderRadius: "8px",
                        border: `1.5px solid ${selected ? "#0A1628" : "#E5E7EB"}`,
                        background: selected ? "#0A1628" : "#fff",
                        color: selected ? "#fff" : "#0A1628",
                        fontSize: "12px",
                        fontWeight: "600",
                        cursor: "pointer",
                      }}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
              <p style={{ fontSize: "12px", color: "#6B7280", marginTop: "6px" }}>
                Your start date is always booked. Repeat days apply from the start date on.
              </p>
            </div>
          )}
          <div>
            <label
              style={{
                fontSize: "13px",
                fontWeight: "600",
                color: "#374151",
                display: "block",
                marginBottom: "6px",
              }}
            >
              {PERIOD_LABEL[recurringConfig.frequency]}
              <HelpTip text={RECURRING_HELP.howMany} />
            </label>
            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              <button
                aria-label={`Fewer ${PERIOD_WORD[recurringConfig.frequency]}`}
                onClick={() =>
                  onRecurringConfigChange({
                    ...recurringConfig,
                    occurrences: Math.max(1, recurringConfig.occurrences - 1),
                  })
                }
                style={{
                  width: "36px",
                  height: "36px",
                  borderRadius: "50%",
                  border: "1.5px solid #E5E7EB",
                  background: "#fff",
                  fontSize: "18px",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                −
              </button>
              <span
                style={{
                  fontSize: "18px",
                  fontWeight: "700",
                  color: "#0A1628",
                  minWidth: "32px",
                  textAlign: "center",
                }}
              >
                {recurringConfig.occurrences}
              </span>
              <button
                aria-label={`More ${PERIOD_WORD[recurringConfig.frequency]}`}
                onClick={() =>
                  onRecurringConfigChange({
                    ...recurringConfig,
                    occurrences: Math.min(52, recurringConfig.occurrences + 1),
                  })
                }
                style={{
                  width: "36px",
                  height: "36px",
                  borderRadius: "50%",
                  border: "1.5px solid #E5E7EB",
                  background: "#fff",
                  fontSize: "18px",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                +
              </button>
            </div>
            {recurringPreview?.startClosed && (
              <p style={{ fontSize: "12px", color: "#DC2626", marginTop: "8px" }}>
                The space is closed on your start date. Please choose a day it&apos;s open.
              </p>
            )}
            {recurringPreview?.items.length > 0 && (
              <RecurringSummary preview={recurringPreview} />
            )}
          </div>
        </div>
      )}
      </>
      )}

      <div style={{ marginBottom: "20px" }}>
        <label
          style={{
            fontSize: "13px",
            fontWeight: "600",
            color: "#374151",
            display: "block",
            marginBottom: "8px",
          }}
        >
          People / Workstations
        </label>
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <button
            aria-label="Decrease guest count"
            onClick={() => onGuestsChange(Math.max(1, guests - 1))}
            style={{
              width: "36px",
              height: "36px",
              borderRadius: "50%",
              border: "1.5px solid #E5E7EB",
              background: "#fff",
              fontSize: "18px",
              cursor: "pointer",
            }}
          >
            −
          </button>
          <span
            style={{
              fontSize: "18px",
              fontWeight: "700",
              color: "#0A1628",
              minWidth: "32px",
              textAlign: "center",
            }}
          >
            {guests}
          </span>
          <button
            aria-label="Increase guest count"
            onClick={() => onGuestsChange(Math.min(maxCapacity, guests + 1))}
            disabled={guests >= maxCapacity}
            style={{
              width: "36px",
              height: "36px",
              borderRadius: "50%",
              border: "1.5px solid #E5E7EB",
              background: guests >= maxCapacity ? "#F3F4F6" : "#fff",
              fontSize: "18px",
              cursor: guests >= maxCapacity ? "not-allowed" : "pointer",
              color: guests >= maxCapacity ? "#9CA3AF" : "#0A1628",
            }}
          >
            +
          </button>
        </div>
        {guests >= maxCapacity ? (
          <p style={{ fontSize: "12px", color: "#D97706", marginTop: "6px", fontWeight: "500" }}>
            Maximum capacity reached ({maxCapacity} people)
          </p>
        ) : null}
      </div>

      {!leaseQuote && bookingMode === "single" && (property?.extras || []).some((e) => e.name) && (
        <div style={{ marginBottom: 16 }}>
          <p style={{ fontSize: 13, fontWeight: 600, color: "#374151", margin: "0 0 8px" }}>Add-ons</p>
          {property.extras.filter((e) => e.name).map((extra) => {
            const amount = addOnSelection.find((s) => s.name === extra.name)?.quantity;
            return (
              <div key={extra.name} style={{ marginBottom: 6 }}>
                <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14, cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    checked={chosenAddOns.includes(extra.name)}
                    onChange={(e) =>
                      onChosenAddOnsChange(e.target.checked ? [...chosenAddOns, extra.name] : chosenAddOns.filter((n) => n !== extra.name))
                    }
                  />
                  <span style={{ flex: 1 }}>{extra.name}</span>
                  <span style={{ color: "#6B7280" }}>
                    {addOnPrice(extra)}
                  </span>
                </label>
                {amount !== undefined && (
                  <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "#374151", margin: "4px 0 0 24px" }}>
                    How many {extra.per === "hour" ? "hours" : "days"}?
                    <input
                      type="number"
                      min="1"
                      value={amount}
                      onChange={(e) => onAddOnAmountChange(extra.name, e.target.value)}
                      style={{ width: 70, padding: "4px 8px", borderRadius: 6, border: "1.5px solid #E5E7EB" }}
                    />
                  </label>
                )}
              </div>
            );
          })}
        </div>
      )}

      {property?.unitsCount > 1 && unitAvailability ? (
        <div
          style={{
            marginBottom: "14px",
            padding: "10px 14px",
            borderRadius: "10px",
            fontSize: "13px",
            fontWeight: "600",
            textAlign: "center",
            background: unitAvailability.unitsAvailable > 0 ? "#F0FDF4" : "#FEF2F2",
            color: unitAvailability.unitsAvailable > 0 ? "#16A34A" : "#DC2626",
            border: `1.5px solid ${
              unitAvailability.unitsAvailable > 0 ? "#86EFAC" : "#FECACA"
            }`,
          }}
        >
          {unitAvailability.unitsAvailable > 0
            ? `${unitAvailability.unitsAvailable} of ${unitAvailability.unitsCount} available for these dates`
            : "Fully booked for these dates"}
        </div>
      ) : null}

      {!leaseQuote && bookingMode !== "recurring" && bookingMetrics?.subtotal > 0 && (
        <div style={{ background: "#FFFFFF", borderRadius: "12px", padding: "14px 16px", marginBottom: "14px", border: "1.5px solid #E5E7EB" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
            <span style={{ fontSize: "13px", color: "#6B7280" }}>
              {bookingMetrics.breakdown || bookingMetrics.label}
            </span>
          </div>
          <PriceBreakdownLines q={bookingQuote} />
          <div style={{ borderTop: "1px solid #E5E7EB", paddingTop: "8px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: "14px", fontWeight: "700", color: "#0A1628" }}>Total</span>
            <span style={{ fontSize: "16px", fontWeight: "800", color: "#0A1628" }}>
              £{(bookingQuote ? bookingQuote.totalPence / 100 : bookingMetrics.subtotal).toLocaleString(undefined, { maximumFractionDigits: 2 })}
            </span>
          </div>
        </div>
      )}
      <div style={{ marginBottom: "14px" }}>
        <label htmlFor="booking-reason" style={{ fontSize: "13px", fontWeight: "600", color: "#374151", display: "block", marginBottom: "6px" }}>
          What are you booking the space for?
        </label>
        <input
          id="booking-reason"
          type="text"
          value={bookingReason}
          onChange={(event) => onBookingReasonChange(event.target.value)}
          maxLength={200}
          required
          aria-describedby="booking-reason-hint"
          placeholder="e.g. Recording a two-person podcast"
          style={{
            width: "100%",
            padding: "10px 12px",
            borderRadius: "8px",
            border: "1.5px solid #E5E7EB",
            fontSize: "14px",
            boxSizing: "border-box",
          }}
        />
        <p id="booking-reason-hint" style={{ fontSize: "12px", color: "#6B7280", margin: "6px 0 0" }}>
          One sentence is enough. The host sees this with your booking.
        </p>
      </div>

      <button
        onClick={onBook}
        disabled={bookingLoading || recurringIncomplete}
        style={{
          width: "100%",
          background: bookingLoading || recurringIncomplete ? "#9CA3AF" : "#0A1628",
          color: "#fff",
          border: "none",
          borderRadius: "10px",
          padding: "16px",
          fontSize: "16px",
          fontWeight: "700",
          cursor: bookingLoading || recurringIncomplete ? "not-allowed" : "pointer",
          marginBottom: "12px",
        }}
      >
        {bookingLoading
          ? "Processing..."
          : property?.bookingSettings?.instantBook
          ? "Book Now"
          : "Request to Book"}
      </button>

      {bookingError ? (
        <p
          style={{
            color: "#EF4444",
            fontSize: "13px",
            textAlign: "center",
            marginBottom: "8px",
          }}
        >
          {bookingError}
        </p>
      ) : null}

      <button
        onClick={onEnquiry}
        style={{
          width: "100%",
          background: "#fff",
          color: "#0A1628",
          border: "1.5px solid #0A1628",
          borderRadius: "10px",
          padding: "14px",
          fontSize: "15px",
          fontWeight: "600",
          cursor: "pointer",
          marginBottom: "16px",
        }}
      >
        Send Enquiry
      </button>

      <p style={{ fontSize: "12px", color: "#9CA3AF", textAlign: "center" }}>
        {t("listing.booking.note")}
      </p>
    </div>
  );
}

function SimilarSpaces({ spaces }) {
  if (!spaces.length) return null;

  return (
    <section className="mx-auto max-w-[1280px] px-4 pb-16 pt-4 md:px-6">
      <h2 className="text-[24px] font-bold text-[#0A1628]">
        Similar Spaces You Might Like
      </h2>

      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-3 lg:gap-6">
        {spaces.length > 0
          ? spaces.map((space) => {
              const p = space.pricing || {};
              const price =
                p.hourly || p.hourlyPrice || p.daily || p.weekdayPrice || p.weekly || p.monthly || 0;
              const unit = p.hourly || p.hourlyPrice
                ? "/hr"
                : p.daily || p.weekdayPrice
                ? "/day"
                : p.weekly
                ? "/week"
                : p.monthly
                ? "/month"
                : "/day";
              // A building has no price of its own: "From £X/month" from its
              // cheapest room. Anything with no price at all says POA, never £0.
              const buildingFrom = isBuilding(space) ? fromPrice(space) : null;
              const hasPrice = isBuilding(space) ? Boolean(buildingFrom) : price > 0;
              const priceText = isBuilding(space) ? (buildingFrom ? `From ${buildingFrom.price}` : "POA") : price > 0 ? `£${price.toLocaleString()}` : "POA";
              const unitText = hasPrice ? (isBuilding(space) ? buildingFrom.unit : unit) : "";

              return (
                <Link
                  key={space._id}
                  to={`/property/${space.slug || space._id}`}
                  style={{
                    display: "block",
                    borderRadius: "16px",
                    overflow: "hidden",
                    border: "1px solid #E5E7EB",
                    background: "#fff",
                    transition: "box-shadow 0.2s ease",
                  }}
                  onMouseEnter={(event) => {
                    event.currentTarget.style.boxShadow = "0 8px 24px rgba(0,0,0,0.1)";
                  }}
                  onMouseLeave={(event) => {
                    event.currentTarget.style.boxShadow = "none";
                  }}
                >
                  <img
                    src={optimizedImageUrl(space.coverImage, 480)}
                    loading="lazy"
                    alt={space.title}
                    style={{ width: "100%", height: "200px", objectFit: "cover" }}
                  />
                  <div style={{ padding: "16px" }}>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "flex-start",
                        marginBottom: "4px",
                      }}
                    >
                      <p style={{ fontSize: "13px", color: "#6B7280", margin: 0 }}>
                        {space.location?.city}, {space.location?.country}
                      </p>
                      <p
                        style={{
                          fontSize: "13px",
                          color: "#374151",
                          margin: 0,
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "4px",
                        }}
                      >
                        <Star size={13} fill="currentColor" />
                        {space.rating > 0 ? space.rating.toFixed(2) : "New"}
                      </p>
                    </div>
                    <p
                      style={{
                        fontSize: "15px",
                        fontWeight: "700",
                        color: "#0A1628",
                        margin: "4px 0",
                      }}
                    >
                      {space.title}
                    </p>
                    <p style={{ fontSize: "12px", color: "#6B7280", margin: "0 0 8px" }}>
                      {space.category?.name || ""}
                    </p>
                    <p style={{ fontSize: "16px", fontWeight: "700", color: "#0A1628", margin: 0 }}>
                      {priceText}
                      <span
                        style={{
                          fontSize: "13px",
                          fontWeight: "400",
                          color: "#6B7280",
                        }}
                      >
                        {" "}
                        {unitText}
                      </span>
                    </p>
                  </div>
                </Link>
              );
            })
          : null}
      </div>
    </section>
  );
}

function MobileBookingBar({ selectedTier, rating, onBookNow }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-[100] border-t border-[#E5E7EB] bg-white px-5 py-3 md:hidden">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-[14px] font-bold text-[#0A1628] md:text-[16px]">
            {selectedTier ? formatCurrency(selectedTier.price) : "POA"}
            {selectedTier ? (
              <span className="ml-1 text-[13px] font-normal text-[#6B7280]">
                / {selectedTier.unit}
              </span>
            ) : null}
          </p>
          <p className="mt-1 inline-flex items-center gap-1 text-[13px] text-[#6B7280]">
            <Star size={13} className="fill-[#305CDE] text-[#305CDE]" />
            {rating}
          </p>
        </div>

        <button
          type="button"
          onClick={onBookNow}
          className="min-h-[44px] rounded-lg bg-[#305CDE] px-4 py-2.5 text-[14px] font-semibold text-white md:px-5"
        >
          Book Now
        </button>
      </div>
    </div>
  );
}

const LIGHTBOX_VARIANTS = {
  enter: (dir) => ({ x: dir * 300, opacity: 0 }),
  center: { x: 0, opacity: 1 },
  exit: (dir) => ({ x: dir * -300, opacity: 0 }),
};

function Lightbox({
  images,
  activeImageIndex,
  direction,
  isOpen,
  hideNavbar,
  onClose,
  onChangeImage,
}) {
  const [zoomLevel, setZoomLevel] = useState(1);
  const currentLightboxImage = images[activeImageIndex];
  // Single tap used to cycle zoom on every click, which fought with the swipe
  // gesture below -- on mobile a swipe that didn't clear the drag threshold
  // still fired as a tap, so swiping to the next photo randomly zoomed in
  // instead (reported by the team: "sometimes it will zoom in instead of
  // moving pictures"). Zooming now needs a deliberate double-tap, same as
  // any native photo viewer; the +/- buttons below remain for explicit zoom.
  const lastTapRef = useRef(0);
  const [loadedSet, setLoadedSet] = useState(() => new Set());
  const markLoaded = (src) =>
    setLoadedSet((prev) => (prev.has(src) ? prev : new Set(prev).add(src)));
  const isCurrentLoaded = loadedSet.has(currentLightboxImage);

  // Swiping/clicking next always advances the active index immediately --
  // the swap to the next photo shouldn't wait on it finishing loading. This
  // preloads the neighbours so stepping through photos you've already
  // passed is instant, and shows a loading state below for a genuinely new
  // one instead of a blank/broken-looking gap. Also probes the CURRENT
  // photo (not just neighbours) via .complete -- if it's already in the
  // browser's cache (e.g. the same photo was just shown in the hero behind
  // this lightbox), a plain onLoad handler can miss it entirely because the
  // image finishes before the handler is attached, leaving the loading
  // state stuck on indefinitely.
  useEffect(() => {
    if (!isOpen) return;
    [activeImageIndex, activeImageIndex - 1, activeImageIndex + 1].forEach((i) => {
      const src = images[i];
      if (!src || loadedSet.has(src)) return;
      const probe = new window.Image();
      probe.onload = () => markLoaded(src);
      probe.src = optimizedImageUrl(src, 1600);
      if (probe.complete) markLoaded(src);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeImageIndex, images, isOpen]);

  useEffect(() => {
    const navbar =
      document.querySelector("nav") ||
      document.querySelector("header") ||
      document.querySelector('[class*="navbar"]') ||
      document.querySelector('[class*="Navbar"]');

    if (navbar) {
      navbar.style.zIndex = isOpen && hideNavbar ? "-1" : "1000";
      navbar.style.visibility = isOpen && hideNavbar ? "hidden" : "";
    }

    document.body.style.overflow = isOpen ? "hidden" : "";

    return () => {
      if (navbar) {
        navbar.style.zIndex = "1000";
        navbar.style.visibility = "";
      }
      document.body.style.overflow = "";
    };
  }, [hideNavbar, isOpen]);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) setZoomLevel(1);
  }, [isOpen]);

  return (
    <AnimatePresence>
      {isOpen ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[500] bg-black/90"
        >
          <button
            aria-label="Close"
            onClick={onClose}
            style={{
              position: "fixed",
              top: "20px",
              right: "20px",
              width: "44px",
              height: "44px",
              borderRadius: "50%",
              background: "rgba(0,0,0,0.6)",
              border: "none",
              color: "#fff",
              fontSize: "20px",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              zIndex: 10001,
              backdropFilter: "blur(4px)",
            }}
          >
            <X size={20} />
          </button>

          <button
            type="button"
            aria-label="Previous image"
            onClick={() => onChangeImage(-1)}
            className="absolute left-3 top-1/2 z-20 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-sm md:left-4 md:h-12 md:w-12"
          >
            <ChevronLeft size={32} />
          </button>

          <button
            type="button"
            aria-label="Next image"
            onClick={() => onChangeImage(1)}
            className="absolute right-3 top-1/2 z-20 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-sm md:right-4 md:h-12 md:w-12"
          >
            <ChevronRight size={32} />
          </button>

          <div className="flex h-full items-center justify-center px-6">
            <AnimatePresence mode="wait">
              <motion.div
                key={currentLightboxImage}
                custom={direction}
                variants={LIGHTBOX_VARIANTS}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ type: "spring", stiffness: 220, damping: 24 }}
              >
                <div
                  style={{
                    position: "relative",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    width: "100%",
                    height: "100%",
                  }}
                >
                  {!isCurrentLoaded ? (
                    <div
                      style={{
                        position: "absolute",
                        width: "90vw",
                        height: "90vh",
                        maxWidth: 600,
                        maxHeight: 600,
                        borderRadius: 12,
                        background: "rgba(255,255,255,0.08)",
                      }}
                      className="animate-pulse"
                    />
                  ) : null}
                  <motion.img
                    src={optimizedImageUrl(currentLightboxImage, 1600)}
                    alt={`Property image ${activeImageIndex + 1}`}
                    drag="x"
                    dragConstraints={{ left: 0, right: 0 }}
                    onDragEnd={(_, info) => {
                      if (info.offset.x > 80) onChangeImage(-1);
                      if (info.offset.x < -80) onChangeImage(1);
                    }}
                    onLoad={() => markLoaded(currentLightboxImage)}
                    style={{
                      maxWidth: zoomLevel === 1 ? "90vw" : "none",
                      maxHeight: zoomLevel === 1 ? "90vh" : "none",
                      width: zoomLevel > 1 ? `${zoomLevel * 60}vw` : "auto",
                      transform: `scale(${zoomLevel})`,
                      transformOrigin: "center",
                      borderRadius: zoomLevel === 1 ? "12px" : "0",
                      transition: "transform 0.2s ease",
                      cursor: zoomLevel > 1 ? "zoom-out" : "zoom-in",
                      userSelect: "none",
                      touchAction: "pan-y",
                      opacity: isCurrentLoaded ? 1 : 0,
                    }}
                    onClick={() => {
                      const now = Date.now();
                      if (now - lastTapRef.current < 300) {
                        setZoomLevel((prev) => (prev === 1 ? 2 : prev === 2 ? 3 : 1));
                      }
                      lastTapRef.current = now;
                    }}
                  />
                </div>
              </motion.div>
            </AnimatePresence>
          </div>

          <div
            style={{
              position: "fixed",
              bottom: "24px",
              left: "50%",
              transform: "translateX(-50%)",
              display: "flex",
              gap: "12px",
              zIndex: 10001,
            }}
          >
            <button
              aria-label="Zoom out"
              onClick={() => setZoomLevel((prev) => Math.max(1, prev - 1))}
              style={{
                width: "40px",
                height: "40px",
                borderRadius: "50%",
                background: "rgba(0,0,0,0.6)",
                border: "none",
                color: "#fff",
                fontSize: "20px",
                cursor: "pointer",
                backdropFilter: "blur(4px)",
              }}
            >
              -
            </button>
            <button
              onClick={() => setZoomLevel(1)}
              style={{
                padding: "0 16px",
                height: "40px",
                borderRadius: "20px",
                background: "rgba(0,0,0,0.6)",
                border: "none",
                color: "#fff",
                fontSize: "13px",
                fontWeight: "600",
                cursor: "pointer",
                backdropFilter: "blur(4px)",
              }}
            >
              {Math.round(zoomLevel * 100)}%
            </button>
            <button
              aria-label="Zoom in"
              onClick={() => setZoomLevel((prev) => Math.min(3, prev + 1))}
              style={{
                width: "40px",
                height: "40px",
                borderRadius: "50%",
                background: "rgba(0,0,0,0.6)",
                border: "none",
                color: "#fff",
                fontSize: "20px",
                cursor: "pointer",
                backdropFilter: "blur(4px)",
              }}
            >
              +
            </button>
          </div>

          <p className="absolute bottom-6 left-1/2 -translate-x-1/2 text-[14px] text-white">
            {activeImageIndex + 1} / {images.length}
          </p>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
