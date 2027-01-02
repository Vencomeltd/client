import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import DashboardLayout from "../layouts/DashboardLayout";
import DayOfWeekPricing from "../components/DayOfWeekPricing";
import BlockDatesEditor from "../components/BlockDatesEditor";
import { COUNTRIES } from "../components/CountrySelect";
import DepositSection, { depositPolicyPayload, depositPolicyFromListing } from "../components/DepositSection";
import PriceTaxFields from "../components/PriceTaxFields";
import { vatPayload, vatFormState, minimumTermPayload } from "../utils/vatForm";
import { includedItems } from "../utils/includedItems";
import { addHalfDay, halfDayFormState, halfDayProblem } from "../utils/halfDay";
import ExtraVatFields from "../components/ExtraVatFields";
import HalfDayFields from "../components/HalfDayFields";
import HourlyRateFields from "../components/HourlyRateFields";
import { addSpecialRates, specialRatesFormState, specialRatesProblem } from "../utils/specialRates";
import TimeBlocks from "../components/TimeBlocks";
import FixedSlotsSwitch from "../components/FixedSlotsSwitch";
import { cleanBlocks, flatDayHours, groupDayHours } from "../utils/openingHours";
import WeeklySlotsFields from "../components/WeeklySlotsFields";
import { ListingMemberships } from "./HostMemberships";
import { addWeeklySlots, weeklySlotsFormState, weeklySlotsProblem } from "../utils/weeklySlots";
import { minBookingHoursPayload } from "../utils/minBookingHours";
import BuildingRoomsEditor from "../components/BuildingRoomsEditor";
import MemberDaysNotice from "../components/MemberDaysNotice";
import { downloadPrivateFile, leaseFileName } from "../utils/privateFile";
import { BUILDING_SKIPPED_FIELDS, ROOM_SKIPPED_FIELDS, roomFeaturesProblem, roomUnitDetails } from "../utils/buildingListing";

// Price options that have VAT / utilities settings (annual has none).
const VAT_UNIT = { hourly: "hour", daily: "day", weekly: "week", monthly: "month" };

export default function EditSpace({ embedded = false, idOverride, onClose } = {}) {
  const { id: routeId } = useParams();
  const id = idOverride || routeId;
  const navigate = useNavigate();
  // Same "go back to the listings list" action either way -- just a
  // different list depending on whether this is the host's own page or
  // admin's embedded editor.
  const goBack = () => (embedded ? onClose?.() : navigate("/host/listings"));
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [successModal, setSuccessModal] = useState(false);
  const [memberDays, setMemberDays] = useState([]);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(null);
  const [deletingPhotoUrl, setDeletingPhotoUrl] = useState(null);
  const [photoError, setPhotoError] = useState("");
  const [viewingPhoto, setViewingPhoto] = useState(null);
  // A building listing: its id and rooms (null for a normal listing).
  const [building, setBuilding] = useState(null);
  // A room of a building: its building and its own details (null otherwise).
  const [room, setRoom] = useState(null);
  const [allCategories, setAllCategories] = useState([]);

  useEffect(() => {
    fetch(`${import.meta.env.VITE_API_URL}/categories`)
      .then((res) => res.json())
      .then((data) => setAllCategories(data.categories || (Array.isArray(data) ? data : [])))
      .catch((err) => console.error("Failed to load categories:", err));
  }, []);

  const toggleCategory = (categoryId) =>
    setFormData((prev) => {
      const next = prev.categoryIds.includes(categoryId)
        ? prev.categoryIds.filter((x) => x !== categoryId)
        : [...prev.categoryIds, categoryId];
      // A listing always sits under at least one category.
      return next.length ? { ...prev, categoryIds: next } : prev;
    });

  const [calendarUrl, setCalendarUrl] = useState("");
  const [calendarSavedUrl, setCalendarSavedUrl] = useState("");
  const [calendarLastSynced, setCalendarLastSynced] = useState(null);
  const [calendarSyncError, setCalendarSyncError] = useState(null);
  const [savingCalendar, setSavingCalendar] = useState(false);
  const [syncingCalendar, setSyncingCalendar] = useState(false);
  const [calendarMessage, setCalendarMessage] = useState("");

  const [formData, setFormData] = useState({
    title: "",
    description: "",
    whatsIncluded: "",
    category: "",
    categoryIds: [],
    address: "",
    city: "",
    country: "",
    postcode: "",
    neighborhood: "",
    subcategories: [],
    lat: null,
    lng: null,
    photos: [],
    photoUrls: [],
    extras: [],
    pricing: {
      hourly: { enabled: false, price: "" },
      daily: { enabled: false, price: "" },
      weekly: { enabled: false, price: "" },
      monthly: { enabled: false, price: "" },
      annual: { enabled: false, price: "" },
    },
    ...specialRatesFormState(),
    ...weeklySlotsFormState(),
    graduatedWeekly: { enabled: false, thresholdWeeks: "", rateAfterThreshold: "" },
    deposit: { enabled: false, amount: "" },
    depositPolicy: { mode: "none", amount: "", longStayFallback: "none" },
    singleDayOnly: false,
    minBookingHours: "",
    discounts: { newListing: false, lastMinute: false, weekly: false, monthly: false, extendedHours: 0 },
    blockedDates: [],
    leaseAgreement: null,
    video: null,
    availability: {
      openDays: [],
      openTime: "",
      closeTime: "",
      minNotice: "",
      instantBook: false,
      hoursMode: "same",
      is24Hours: false,
      dayHours: {},
      extraBlocks: [],
      fixedSlots: false,
    },
    bufferTime: { before: "", after: "" },
    capacity: "",
    wifi: false,
    restrooms: "",
    sizeSQM: "",
    seatCapacity: "",
    coverImage: "",
    unitsCount: "1",
    amenities: [],
    rules: "",
    listingTerms: "",
  });

  const toggleSubcategory = (name) =>
    setFormData((prev) => ({
      ...prev,
      subcategories: prev.subcategories.includes(name)
        ? prev.subcategories.filter((x) => x !== name)
        : [...prev.subcategories, name],
    }));

  // The chosen categories' subcategories, then any saved one that isn't among
  // them (typed by hand, or left from a category since removed).
  const offeredSubcategories = allCategories
    .filter((cat) => formData.categoryIds.includes(cat._id))
    .flatMap((cat) => (cat.subcategories || []).map((sub) => sub.name));
  const subcategoryChoices = [...new Set([...offeredSubcategories, ...formData.subcategories])];


  useEffect(() => {
    const fetchProperty = async () => {
      try {
        const token = localStorage.getItem("vencome_token");
        const response = await fetch(`${import.meta.env.VITE_API_URL}/properties/${id}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!response.ok) throw new Error("Property not found");
        const data = await response.json();
        const p = data.property || data;
        if (p.listingType === "building") setBuilding({ id: p._id, units: p.units || [] });
        if (p.listingType === "unit") {
          const details = p.unitDetails || {};
          setRoom({
            building: p.parentBuilding,
            // A room with no photos of its own is sent the building's: they are not its to edit.
            inheritedPhotos: Boolean(p.imagesInherited),
            sizeSqFt: details.sizeSqFt ? String(details.sizeSqFt) : "",
            unitFeatures: (details.features || []).join(", "),
            unitStatus: details.availability?.status || "available",
            unitAvailableFrom: details.availability?.availableFrom ? String(details.availability.availableFrom).slice(0, 10) : "",
          });
        }

        const pricing = {
          hourly: { enabled: false, price: "" },
          daily: { enabled: false, price: "" },
          weekly: { enabled: false, price: "" },
          monthly: { enabled: false, price: "" },
          annual: { enabled: false, price: "" },
        };

        if (p.pricing) {
          Object.keys(pricing).forEach((key) => {
            const val = p.pricing[key];
            if (typeof val === "object" && val !== null) {
              pricing[key] = {
                enabled: val.enabled || false,
                price: val.price?.toString() || "",
              };
            } else if (typeof val === "number" && val > 0) {
              pricing[key] = { enabled: true, price: val.toString() };
            }
            // A VAT-set price: show what the host entered, not the core.
            if (pricing[key].enabled) Object.assign(pricing[key], vatFormState(p.pricing.vat?.[key]));
          });
          if (pricing.daily.enabled) pricing.daily.halfDay = halfDayFormState(p.pricing);
          if (pricing.monthly?.enabled && p.pricing.minimumTermMonths) {
            pricing.monthly.minimumTermMonths = String(p.pricing.minimumTermMonths);
          }
        }

        setFormData({
          title: p.title || "",
          description: p.description || "",
          // Older listings saved their paid add-ons here too.
          whatsIncluded: includedItems(p).join(", "),
          category: p.category?._id || p.category || "",
          categoryIds: (p.categories?.length ? p.categories : [p.category])
            .map((c) => c?._id || c)
            .filter(Boolean),
          address: p.location?.address || "",
          city: p.location?.city || "",
          country: (p.location?.country || "").replace(/^(?:ðŸ|\p{Regional_Indicator})[^A-Za-z]*/u, ""),
          postcode: p.location?.postcode || "",
          neighborhood: p.location?.neighborhood || "",
          subcategories: p.subcategories?.length ? p.subcategories : [p.subcategory].filter(Boolean),
          lat: p.coordinates?.lat || p.coordinates?.latitude || null,
          lng: p.coordinates?.lng || p.coordinates?.longitude || null,
          photos: [],
          photoUrls: p.imagesInherited ? [] : p.images || [],
          extras: p.extras || [],
          pricing,
          ...specialRatesFormState(p.pricing),
          ...weeklySlotsFormState(p.pricing),
          graduatedWeekly: {
            enabled: p.pricing?.graduatedWeekly?.enabled || false,
            thresholdWeeks: p.pricing?.graduatedWeekly?.thresholdWeeks || "",
            rateAfterThreshold: p.pricing?.graduatedWeekly?.rateAfterThreshold || "",
          },
          deposit: {
            enabled: p.deposit?.enabled || false,
            amount: p.deposit?.amount || "",
          },
          depositPolicy: depositPolicyFromListing(p.depositPolicy),
          singleDayOnly: p.bookingSettings?.singleDayOnly || false,
          minBookingHours: p.minBookingHours ?? "",
          discounts: {
            newListing: p.pricing?.discounts?.newListing || false,
            lastMinute: p.pricing?.discounts?.lastMinute || false,
            weekly: p.pricing?.discounts?.weekly || false,
            monthly: p.pricing?.discounts?.monthly || false,
            extendedHours: p.pricing?.discounts?.extendedHours || 0,
          },
          blockedDates: p.blockedDates || [],
          leaseAgreement: p.leaseAgreement || null,
          video: p.video || null,
          availability: {
            openDays: p.availability?.openDays || [],
            openTime: p.availability?.openTime || "",
            closeTime: p.availability?.closeTime || "",
            minNotice: p.availability?.minNotice || "",
            instantBook: p.bookingSettings?.instantBook || false,
            hoursMode: p.availability?.hoursMode || "same",
            is24Hours: p.availability?.is24Hours || false,
            extraBlocks: p.availability?.extraBlocks || [],
            fixedSlots: !!p.availability?.fixedSlots,
            dayHours: groupDayHours(p.availability?.dayHours),
          },
          bufferTime: {
            before: p.bookingSettings?.bufferBefore || "",
            after: p.bookingSettings?.bufferAfter || "",
          },
          capacity:
            p.features?.capacity?.toString() ||
            p.features?.seatCapacity?.toString() ||
            "",
          wifi: !!p.features?.wifi,
          restrooms: p.features?.restrooms ? String(p.features.restrooms) : "",
          sizeSQM: p.features?.sizeSQM ? String(p.features.sizeSQM) : "",
          seatCapacity: p.features?.seatCapacity ? String(p.features.seatCapacity) : "",
          coverImage: p.imagesInherited ? "" : p.coverImage || "",
          unitsCount: (p.unitsCount || 1).toString(),
          amenities: p.features?.amenities || [],
          rules:
            p.features?.houseRules ||
            p.features?.spaceRules ||
            p.houseRules ||
            p.spaceRules ||
            "",
          listingTerms: p.listingTerms || "",
        });

        setCalendarUrl(p.icalUrl || "");
        setCalendarSavedUrl(p.icalUrl || "");
        setCalendarLastSynced(p.icalLastSyncedAt || null);
        setCalendarSyncError(p.icalLastSyncError || null);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchProperty();
  }, [id]);

  const handleSaveCalendarUrl = async () => {
    setSavingCalendar(true);
    setCalendarMessage("");
    try {
      const token = localStorage.getItem("vencome_token");
      const res = await fetch(`${import.meta.env.VITE_API_URL}/properties/${id}/calendar-sync`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ icalUrl: calendarUrl.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setCalendarMessage(data.error || "Failed to save calendar URL");
        return;
      }
      setCalendarSavedUrl(data.icalUrl || "");
      setCalendarLastSynced(null);
      setCalendarSyncError(null);
      setCalendarMessage(data.icalUrl ? "Calendar connected" : "Calendar disconnected");
    } catch {
      setCalendarMessage("Failed to save calendar URL");
    } finally {
      setSavingCalendar(false);
    }
  };

  const handleSyncNow = async () => {
    setSyncingCalendar(true);
    setCalendarMessage("");
    try {
      const token = localStorage.getItem("vencome_token");
      const res = await fetch(`${import.meta.env.VITE_API_URL}/properties/${id}/calendar-sync/run`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setCalendarSyncError(data.error || "Sync failed");
        setCalendarMessage(data.error || "Sync failed");
        return;
      }
      setCalendarLastSynced(data.lastSyncedAt);
      setCalendarSyncError(null);
      setCalendarMessage(`Synced — ${data.synced} event(s) blocked`);
    } catch {
      setCalendarMessage("Sync failed");
    } finally {
      setSyncingCalendar(false);
    }
  };

  const updateDayHours = (day, patch) => {
    setFormData((prev) => ({
      ...prev,
      availability: {
        ...prev.availability,
        dayHours: {
          ...prev.availability.dayHours,
          [day]: { openTime: "", closeTime: "", is24Hours: false, ...prev.availability.dayHours[day], ...patch },
        },
      },
    }));
  };

  const handleSave = async () => {
    const featuresProblem = room ? roomFeaturesProblem(room.unitFeatures) : "";
    if (featuresProblem) {
      alert(featuresProblem);
      return;
    }
    const halfProblem = halfDayProblem(formData.pricing.daily) || specialRatesProblem(formData) || weeklySlotsProblem(formData);
    if (halfProblem) {
      alert(halfProblem);
      return;
    }
    setSaving(true);
    try {
      const token = localStorage.getItem("vencome_token");

      const flatPricing = {};
      Object.entries(formData.pricing).forEach(([key, val]) => {
        if (val.enabled && val.price) {
          flatPricing[key] = parseFloat(val.price);
          const vat = VAT_UNIT[key] && vatPayload(val);
          if (vat) flatPricing.vat = { ...flatPricing.vat, [key]: vat };
          if (key === "monthly") flatPricing.minimumTermMonths = minimumTermPayload(val);
        }
      });
      addHalfDay(flatPricing, formData.pricing.daily);
      // Always send this explicitly (even empty) -- the server replaces
      // property.pricing wholesale on save, so omitting it here would
      // silently wipe out any customDayPricing set previously.
      addSpecialRates(flatPricing, formData);
      addWeeklySlots(flatPricing, formData);
      // Same wholesale-replace reasoning applies to graduatedWeekly.
      flatPricing.graduatedWeekly =
        formData.graduatedWeekly.enabled && formData.graduatedWeekly.thresholdWeeks && formData.graduatedWeekly.rateAfterThreshold
          ? {
              enabled: true,
              thresholdWeeks: parseInt(formData.graduatedWeekly.thresholdWeeks, 10),
              rateAfterThreshold: parseFloat(formData.graduatedWeekly.rateAfterThreshold),
            }
          : { enabled: false, thresholdWeeks: 0, rateAfterThreshold: 0 };

      const payload = new FormData();
      payload.append("title", formData.title);
      payload.append("description", formData.description);
      payload.append("whatsIncluded", formData.whatsIncluded || "");
      payload.append("listingTerms", formData.listingTerms || "");
      payload.append("pricing", JSON.stringify(flatPricing));
      payload.append(
        "location",
        JSON.stringify({
          address: formData.address,
          city: formData.city,
          country: formData.country,
          postcode: formData.postcode,
          neighborhood: formData.neighborhood || "",
        })
      );
      payload.append("subcategories", JSON.stringify(formData.subcategories));
      if (!room && formData.categoryIds.length) {
        payload.append("categories", JSON.stringify(formData.categoryIds));
      }
      payload.append(
        "deposit",
        JSON.stringify({
          enabled: !!formData.deposit?.enabled,
          amount: formData.deposit?.enabled ? parseFloat(formData.deposit.amount) || 0 : 0,
        })
      );
      payload.append("depositPolicy", JSON.stringify(depositPolicyPayload(formData.depositPolicy)));
      payload.append(
        "coordinates",
        JSON.stringify({
          lat: formData.lat,
          lng: formData.lng,
        })
      );
      payload.append(
        "features",
        JSON.stringify({
          capacity: parseInt(formData.capacity, 10) || 0,
          wifi: !!formData.wifi,
          restrooms: parseInt(formData.restrooms, 10) || 0,
          sizeSQM: parseFloat(formData.sizeSQM) || 0,
          seatCapacity: parseInt(formData.seatCapacity, 10) || 0,
          amenities: formData.amenities || [],
          houseRules: formData.rules || "",
        })
      );
      if (formData.coverImage) payload.append("coverImage", formData.coverImage);
      payload.append("unitsCount", formData.unitsCount || "1");
      // "" = no minimum. Only meaningful with hourly pricing on.
      payload.append("minBookingHours", formData.pricing.hourly?.enabled ? minBookingHoursPayload(formData.minBookingHours) : "");
      payload.append(
        "bookingSettings",
        JSON.stringify({
          instantBook: formData.availability.instantBook,
          bufferBefore: formData.bufferTime.before,
          bufferAfter: formData.bufferTime.after,
          singleDayOnly: formData.pricing.daily?.enabled ? !!formData.singleDayOnly : false,
        })
      );
      payload.append(
        "availability",
        JSON.stringify({
          openDays: formData.availability.openDays,
          openTime: formData.availability.openTime,
          closeTime: formData.availability.closeTime,
          minNotice: formData.availability.minNotice,
          hoursMode: formData.availability.hoursMode || "same",
          is24Hours: formData.availability.hoursMode === "same" ? !!formData.availability.is24Hours : false,
          extraBlocks:
            formData.availability.hoursMode !== "custom" && !formData.availability.is24Hours ? cleanBlocks(formData.availability.extraBlocks) : [],
          fixedSlots: !!formData.availability.fixedSlots,
          dayHours:
            formData.availability.hoursMode === "custom"
              ? flatDayHours(formData.availability.dayHours)
              : [],
        })
      );
      payload.append("discounts", JSON.stringify(formData.discounts || {}));
      payload.append("blockedDates", JSON.stringify(formData.blockedDates || []));
      payload.append("extras", JSON.stringify(formData.extras || []));

      if (formData.leaseAgreement instanceof File) {
        payload.append("leaseFile", formData.leaseAgreement);
      } else if (typeof formData.leaseAgreement === "string" && formData.leaseAgreement) {
        payload.append("existingLeaseAgreement", formData.leaseAgreement);
      } else if (formData.leaseRemoved) {
        // Only after Remove: an empty value takes the lease off the listing.
        payload.append("existingLeaseAgreement", "");
      }

      if (formData.video instanceof File) {
        payload.append("video", formData.video);
      } else if (typeof formData.video === "string" && formData.video) {
        payload.append("existingVideo", formData.video);
      }

      formData.photos.forEach((photo) => {
        payload.append("images", photo);
      });

      console.log(
        "Sending features:",
        JSON.stringify({
          capacity: parseInt(formData.capacity) || 0,
          amenities: formData.amenities || [],
          houseRules: formData.rules || "",
        })
      );
      console.log("Sending whatsIncluded:", formData.whatsIncluded);
      console.log("formData.rules value:", formData.rules);
      console.log("formData.capacity value:", formData.capacity);

      // Pricing, discounts and booking belong to a building's rooms.
      if (building) BUILDING_SKIPPED_FIELDS.forEach((field) => payload.delete(field));
      if (room) {
        // A room keeps its building's location, category and lease.
        ROOM_SKIPPED_FIELDS.forEach((field) => payload.delete(field));
        payload.append("unitDetails", JSON.stringify(roomUnitDetails({ ...room, title: formData.title, capacity: formData.capacity })));
      }

      const response = await fetch(`${import.meta.env.VITE_API_URL}/properties/${id}`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}` },
        body: payload,
      });

      if (!response.ok) {
        // A gateway timeout or server crash can return an HTML error page
        // instead of JSON -- response.json() would then throw its own
        // cryptic "Unexpected token <..." parse error, which is exactly
        // the kind of unclear message reported ("can these error messages
        // be clear what the reason is"). Fall back to a plain
        // status-code message instead of letting that parse error surface.
        let message = `Failed to save (server error ${response.status}). Please try again.`;
        try {
          const data = await response.json();
          if (data.error) message = data.error;
        } catch {
          // not JSON -- keep the status-code fallback above
        }
        throw new Error(message);
      }

      const saved = await response.json().catch(() => ({}));
      setMemberDays(saved.memberDays || []);
      setSuccessModal(true);
    } catch (err) {
      // fetch() itself throws a TypeError (not an HTTP error response) when
      // the request never reached the server at all -- no connection, DNS
      // failure, etc. That's the "has to do with their WiFi" case asked
      // about; everything else is a real response from our server.
      const isConnectionError = err instanceof TypeError;
      alert(
        isConnectionError
          ? "Couldn't reach the server. Check your internet connection and try again."
          : err.message
      );
    } finally {
      setSaving(false);
    }
  };

  // Deletes an already-saved photo immediately (not deferred to "Save
  // Changes") -- it hits R2 storage and the property doc directly via the
  // existing DELETE /:id/images endpoint, same as new-photo uploads are
  // immediate on Save but existing-photo removal has always been a live
  // action in this app's photo pipeline.
  const handleDeletePhoto = async (url) => {
    setPhotoError("");
    setDeletingPhotoUrl(url);
    try {
      const token = localStorage.getItem("vencome_token");
      const response = await fetch(`${import.meta.env.VITE_API_URL}/properties/${id}/images`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ imageUrls: [url] }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Failed to delete photo");
      setFormData((prev) => ({
        ...prev,
        photoUrls: prev.photoUrls.filter((u) => u !== url),
      }));
      if (data.unpublished) {
        setPhotoError(
          "This listing is now unpublished (no photos left) — it'll go live again as soon as you add a new one."
        );
      }
    } catch (err) {
      setPhotoError(err.message || "Failed to delete photo. Please try again.");
    } finally {
      setDeletingPhotoUrl(null);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    setDeleteError(null);
    try {
      const token = localStorage.getItem("vencome_token");
      const response = await fetch(`${import.meta.env.VITE_API_URL}/properties/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || "Failed to delete listing");
      }
      goBack();
    } catch (err) {
      setDeleteError(err.message || "Failed to delete listing. Please try again.");
      setDeleting(false);
    }
  };

  if (loading) {
    const loadingContent = (
      <div style={{ textAlign: "center", padding: "60px", color: "#6B7280" }}>
        Loading property...
      </div>
    );
    return embedded ? loadingContent : <DashboardLayout title="Edit Space">{loadingContent}</DashboardLayout>;
  }

  if (error) {
    const errorContent = (
      <div style={{ textAlign: "center", padding: "60px", color: "#EF4444" }}>{error}</div>
    );
    return embedded ? errorContent : <DashboardLayout title="Edit Space">{errorContent}</DashboardLayout>;
  }

  const editSpaceBody = (
      <div style={{ maxWidth: "760px", margin: "0 auto" }}>
        {embedded && (
          <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: "12px" }}>
            <button
              onClick={goBack}
              style={{
                background: "none",
                border: "none",
                color: "#6B7280",
                fontSize: "14px",
                fontWeight: "600",
                cursor: "pointer",
              }}
            >
              ✕ Close
            </button>
          </div>
        )}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "32px",
          }}
        >
          <div>
            <h1
              style={{
                fontSize: "24px",
                fontWeight: "700",
                color: "#0A1628",
                margin: 0,
              }}
            >
              Edit Listing
            </h1>
            <p style={{ color: "#6B7280", fontSize: "14px", marginTop: "4px" }}>
              Update your listing details below
            </p>
            {room?.building?._id && !embedded ? (
              <Link to={`/edit-space/${room.building._id}`} style={{ display: "inline-block", marginTop: "6px", fontSize: "13px", fontWeight: "600", color: "#305CDE" }}>
                Back to {room.building.title || "the building"}
              </Link>
            ) : null}
          </div>
          <button
            onClick={handleSave}
            disabled={saving}
            style={{
              background: saving ? "#9CA3AF" : "#0A1628",
              color: "#fff",
              border: "none",
              borderRadius: "10px",
              padding: "12px 28px",
              fontSize: "15px",
              fontWeight: "700",
              cursor: saving ? "not-allowed" : "pointer",
            }}
          >
            {saving ? "Saving..." : "Save Changes"}
          </button>
        </div>

        <div
          style={{
            background: "#fff",
            borderRadius: "16px",
            border: "1px solid #E5E7EB",
            padding: "24px",
            marginBottom: "16px",
          }}
        >
          <h3
            style={{
              fontSize: "16px",
              fontWeight: "700",
              color: "#0A1628",
              marginBottom: "16px",
            }}
          >
            Basic Details
          </h3>
          <div style={{ marginBottom: "16px" }}>
            <label
              style={{
                fontSize: "13px",
                fontWeight: "600",
                color: "#374151",
                display: "block",
                marginBottom: "6px",
              }}
            >
              Title
            </label>
            <input
              value={formData.title}
              onChange={(e) => setFormData((prev) => ({ ...prev, title: e.target.value }))}
              style={{
                width: "100%",
                padding: "10px 14px",
                borderRadius: "8px",
                border: "1.5px solid #E5E7EB",
                fontSize: "14px",
                outline: "none",
                boxSizing: "border-box",
              }}
            />
          </div>
          <div style={{ marginBottom: "16px" }}>
            <label
              style={{
                fontSize: "13px",
                fontWeight: "600",
                color: "#374151",
                display: "block",
                marginBottom: "6px",
              }}
            >
              Description
            </label>
            <textarea
              value={formData.description}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, description: e.target.value }))
              }
              rows={5}
              style={{
                width: "100%",
                padding: "10px 14px",
                borderRadius: "8px",
                border: "1.5px solid #E5E7EB",
                fontSize: "14px",
                outline: "none",
                resize: "vertical",
                fontFamily: "inherit",
                boxSizing: "border-box",
              }}
            />
          </div>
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
              What's Included
            </label>
            <textarea
              value={formData.whatsIncluded}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, whatsIncluded: e.target.value }))
              }
              rows={3}
              placeholder="e.g. High-speed WiFi, Parking, AV equipment, Kitchen access"
              style={{
                width: "100%",
                padding: "10px 14px",
                borderRadius: "8px",
                border: "1.5px solid #E5E7EB",
                fontSize: "14px",
                outline: "none",
                resize: "vertical",
                fontFamily: "inherit",
                boxSizing: "border-box",
              }}
            />
          </div>
        </div>

        {room && (
        <div
          style={{
            background: "#fff",
            borderRadius: "16px",
            border: "1px solid #E5E7EB",
            padding: "24px",
            marginBottom: "16px",
          }}
        >
          <h3 style={{ fontSize: "16px", fontWeight: "700", color: "#0A1628", marginBottom: "16px" }}>
            Room Details
          </h3>
          <div style={{ marginBottom: "16px" }}>
            <label style={{ fontSize: "13px", fontWeight: "600", color: "#374151", display: "block", marginBottom: "6px" }}>Size (sq ft)</label>
            <input
              type="number"
              min="0"
              value={room.sizeSqFt}
              onChange={(e) => setRoom((prev) => ({ ...prev, sizeSqFt: e.target.value }))}
              onWheel={(e) => e.target.blur()}
              style={{ ...{ width: "100%", padding: "10px 14px", borderRadius: "8px", border: "1.5px solid #E5E7EB", fontSize: "14px", outline: "none", boxSizing: "border-box" }, maxWidth: "200px" }}
            />
          </div>
          <div style={{ marginBottom: "16px" }}>
            <label style={{ fontSize: "13px", fontWeight: "600", color: "#374151", display: "block", marginBottom: "6px" }}>Key features (comma separated)</label>
            <textarea
              rows={2}
              value={room.unitFeatures}
              onChange={(e) => setRoom((prev) => ({ ...prev, unitFeatures: e.target.value }))}
              placeholder="e.g. Natural light, Air conditioning, Own lockable door"
              style={{ ...{ width: "100%", padding: "10px 14px", borderRadius: "8px", border: "1.5px solid #E5E7EB", fontSize: "14px", outline: "none", boxSizing: "border-box" }, fontFamily: "inherit", resize: "vertical" }}
            />
          </div>
          <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
            <div style={{ flex: "1 1 200px" }}>
              <label style={{ fontSize: "13px", fontWeight: "600", color: "#374151", display: "block", marginBottom: "6px" }}>Room status</label>
              <select
                value={room.unitStatus}
                onChange={(e) => setRoom((prev) => ({ ...prev, unitStatus: e.target.value }))}
                style={{ width: "100%", padding: "10px 14px", borderRadius: "8px", border: "1.5px solid #E5E7EB", fontSize: "14px", outline: "none", boxSizing: "border-box" }}
              >
                <option value="available">Available now</option>
                <option value="available_from">Available from a date</option>
                <option value="let">Let</option>
              </select>
            </div>
            {room.unitStatus === "available_from" && (
              <div style={{ flex: "1 1 160px" }}>
                <label style={{ fontSize: "13px", fontWeight: "600", color: "#374151", display: "block", marginBottom: "6px" }}>Available from</label>
                <input
                  type="date"
                  value={room.unitAvailableFrom}
                  onChange={(e) => setRoom((prev) => ({ ...prev, unitAvailableFrom: e.target.value }))}
                  style={{ width: "100%", padding: "10px 14px", borderRadius: "8px", border: "1.5px solid #E5E7EB", fontSize: "14px", outline: "none", boxSizing: "border-box" }}
                />
              </div>
            )}
          </div>
        </div>
        )}

        <div
          style={{
            background: "#fff",
            borderRadius: "16px",
            border: "1px solid #E5E7EB",
            padding: "24px",
            marginBottom: "16px",
          }}
        >
          <h3 style={{ fontSize: "16px", fontWeight: "700", color: "#0A1628", marginBottom: room ? "4px" : "16px" }}>
            {room ? "Photos (optional)" : "Photos"}
          </h3>
          {room ? (
            <p style={{ fontSize: "13px", color: "#6B7280", margin: "0 0 16px" }}>
              {room.inheritedPhotos || formData.photoUrls.length === 0
                ? "This room has no photos of its own, so guests see the building's photos."
                : "If you remove all of this room's photos, guests see the building's photos."}
            </p>
          ) : null}

          {photoError && (
            <p style={{ fontSize: "13px", color: "#DC2626", marginBottom: "12px" }}>{photoError}</p>
          )}

          {formData.photoUrls.length > 0 && (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))",
                gap: "12px",
                marginBottom: "16px",
              }}
            >
              {formData.photoUrls.map((url) => (
                <div
                  key={url}
                  style={{ position: "relative", borderRadius: "10px", overflow: "hidden", border: "1.5px solid #E5E7EB" }}
                >
                  <img
                    src={url}
                    alt=""
                    onClick={() => setViewingPhoto(url)}
                    style={{
                      width: "100%",
                      height: "110px",
                      objectFit: "contain",
                      background: "#F3F4F6",
                      display: "block",
                      cursor: "pointer",
                      opacity: deletingPhotoUrl === url ? 0.4 : 1,
                    }}
                  />
                  <button
                    type="button"
                    aria-label="Delete photo"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeletePhoto(url);
                    }}
                    disabled={deletingPhotoUrl === url}
                    style={{
                      position: "absolute",
                      top: "6px",
                      right: "6px",
                      width: "26px",
                      height: "26px",
                      borderRadius: "50%",
                      background: "rgba(0,0,0,0.6)",
                      color: "#fff",
                      border: "none",
                      cursor: deletingPhotoUrl === url ? "not-allowed" : "pointer",
                      fontSize: "14px",
                      fontWeight: "700",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {deletingPhotoUrl === url ? "…" : "×"}
                  </button>
                  <button
                    type="button"
                    aria-pressed={formData.coverImage === url}
                    onClick={() => setFormData((prev) => ({ ...prev, coverImage: url }))}
                    style={{ display: "block", width: "100%", padding: "6px 0", border: "none", borderTop: "1px solid #E5E7EB", background: formData.coverImage === url ? "#0A1628" : "#fff", color: formData.coverImage === url ? "#fff" : "#0A1628", fontSize: "12px", fontWeight: "600", cursor: "pointer" }}
                  >
                    {formData.coverImage === url ? "Cover photo" : "Make cover"}
                  </button>
                </div>
              ))}
            </div>
          )}

          {formData.photos.length > 0 && (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))",
                gap: "12px",
                marginBottom: "16px",
              }}
            >
              {formData.photos.map((file, index) => (
                <div
                  key={index}
                  style={{ position: "relative", borderRadius: "10px", overflow: "hidden", border: "1.5px solid #305CDE" }}
                >
                  <img
                    src={URL.createObjectURL(file)}
                    alt=""
                    onClick={() => setViewingPhoto(URL.createObjectURL(file))}
                    style={{ width: "100%", height: "110px", objectFit: "contain", background: "#F3F4F6", display: "block", cursor: "pointer" }}
                  />
                  <span
                    style={{
                      position: "absolute",
                      bottom: "4px",
                      left: "4px",
                      background: "rgba(48,92,222,0.9)",
                      color: "#fff",
                      fontSize: "10px",
                      fontWeight: "700",
                      padding: "2px 6px",
                      borderRadius: "999px",
                    }}
                  >
                    NEW
                  </span>
                  <button
                    type="button"
                    aria-label="Remove new photo"
                    onClick={(e) => {
                      e.stopPropagation();
                      const updated = formData.photos.filter((_, i) => i !== index);
                      setFormData((prev) => ({ ...prev, photos: updated }));
                    }}
                    style={{
                      position: "absolute",
                      top: "6px",
                      right: "6px",
                      width: "26px",
                      height: "26px",
                      borderRadius: "50%",
                      background: "rgba(0,0,0,0.6)",
                      color: "#fff",
                      border: "none",
                      cursor: "pointer",
                      fontSize: "14px",
                      fontWeight: "700",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}

          <label
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              padding: "28px 20px",
              border: "2px dashed #E5E7EB",
              borderRadius: "12px",
              cursor: "pointer",
              background: "#fff",
            }}
          >
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              multiple
              style={{ display: "none" }}
              onChange={(e) => {
                const files = Array.from(e.target.files || []);
                setFormData((prev) => ({ ...prev, photos: [...prev.photos, ...files] }));
                e.target.value = "";
              }}
            />
            <p style={{ fontSize: "14px", fontWeight: "600", color: "#0A1628", margin: "0 0 4px" }}>
              Click to add photos
            </p>
            <p style={{ fontSize: "13px", color: "#6B7280", margin: 0 }}>
              JPEG, PNG, WebP up to 10MB each
            </p>
          </label>

          {viewingPhoto ? (
            <div
              onClick={() => setViewingPhoto(null)}
              style={{
                position: "fixed", inset: 0, zIndex: 2000, background: "rgba(0,0,0,0.85)",
                display: "flex", alignItems: "center", justifyContent: "center", padding: 24,
              }}
            >
              <img
                src={viewingPhoto}
                alt=""
                onClick={(e) => e.stopPropagation()}
                style={{ maxWidth: "90vw", maxHeight: "90vh", objectFit: "contain", borderRadius: 8 }}
              />
              <button
                type="button"
                onClick={() => setViewingPhoto(null)}
                aria-label="Close"
                style={{
                  position: "fixed", top: 20, right: 20, width: 40, height: 40, borderRadius: "50%",
                  border: "none", background: "rgba(255,255,255,0.15)", color: "#fff", fontSize: 18,
                  cursor: "pointer", backdropFilter: "blur(4px)",
                }}
              >
                ×
              </button>
            </div>
          ) : null}
        </div>

        {building && <BuildingRoomsEditor buildingId={building.id} initialUnits={building.units} />}

        {!building && (<>
        <div
          style={{
            background: "#fff",
            borderRadius: "16px",
            border: "1px solid #E5E7EB",
            padding: "24px",
            marginBottom: "16px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "16px" }}>
            <div>
              <h3 style={{ fontSize: "16px", fontWeight: "700", color: "#0A1628", margin: 0 }}>Add-ons</h3>
              <p style={{ fontSize: "13px", color: "#6B7280", marginTop: "4px" }}>
                Optional add-ons guests can include in their booking
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setFormData((prev) => ({ ...prev, extras: [...(prev.extras || []), { name: "", price: "" }] }))
              }
              style={{
                padding: "8px 16px",
                borderRadius: "8px",
                background: "#0A1628",
                color: "#fff",
                border: "none",
                fontSize: "13px",
                fontWeight: "600",
                cursor: "pointer",
                whiteSpace: "nowrap",
              }}
            >
              + Add Add-on
            </button>
          </div>

          {(formData.extras || []).length === 0 ? (
            <div
              style={{
                padding: "24px",
                border: "1.5px dashed #E5E7EB",
                borderRadius: "12px",
                textAlign: "center",
                color: "#9CA3AF",
                fontSize: "14px",
              }}
            >
              No add-ons added yet. Click "Add Add-on" to add one.
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              {formData.extras.map((extra, index) => (
                <div key={index} style={{ display: "flex", flexWrap: "wrap", gap: "12px", alignItems: "center" }}>
                  <input
                    type="text"
                    placeholder="Add-on name (e.g. Projector, Catering)"
                    value={extra.name}
                    onChange={(e) => {
                      const updated = [...formData.extras];
                      updated[index] = { ...updated[index], name: e.target.value };
                      setFormData((prev) => ({ ...prev, extras: updated }));
                    }}
                    style={{
                      flex: 2,
                      padding: "10px 14px",
                      borderRadius: "8px",
                      border: "1.5px solid #E5E7EB",
                      fontSize: "14px",
                      outline: "none",
                    }}
                  />
                  <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                    <span style={{ fontSize: "16px", fontWeight: "700", color: "#0A1628" }}>£</span>
                    <input
                      type="number"
                      placeholder="Price"
                      value={extra.price}
                      onChange={(e) => {
                        const updated = [...formData.extras];
                        updated[index] = { ...updated[index], price: e.target.value };
                        setFormData((prev) => ({ ...prev, extras: updated }));
                      }}
                      style={{
                        width: "100px",
                        padding: "10px 14px",
                        borderRadius: "8px",
                        border: "1.5px solid #E5E7EB",
                        fontSize: "14px",
                        outline: "none",
                      }}
                    />
                  </div>
                  <ExtraVatFields
                    extra={extra}
                    onChange={(patch) => {
                      const updated = [...formData.extras];
                      updated[index] = { ...updated[index], ...patch };
                      setFormData((prev) => ({ ...prev, extras: updated }));
                    }}
                  />
                  <button
                    type="button"
                    aria-label="Remove add-on"
                    onClick={() => {
                      const updated = formData.extras.filter((_, i) => i !== index);
                      setFormData((prev) => ({ ...prev, extras: updated }));
                    }}
                    style={{
                      background: "none",
                      border: "none",
                      color: "#DC2626",
                      cursor: "pointer",
                      fontSize: "18px",
                      padding: "4px",
                    }}
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div
          style={{
            background: "#fff",
            borderRadius: "16px",
            border: "1px solid #E5E7EB",
            padding: "24px",
            marginBottom: "16px",
          }}
        >
          <h3
            style={{
              fontSize: "16px",
              fontWeight: "700",
              color: "#0A1628",
              marginBottom: "16px",
            }}
          >
            Pricing
          </h3>
          {[
            { key: "hourly", label: "Per Hour" },
            { key: "daily", label: "Per Day" },
            { key: "weekly", label: "Per Week" },
            { key: "monthly", label: "Per Month" },
            { key: "annual", label: "Per Year" },
          ].map(({ key, label }) => (
            <div
              key={key}
              style={{
                display: "flex",
                alignItems: "center",
                flexWrap: "wrap",
                gap: "12px",
                marginBottom: "12px",
              }}
            >
              <input
                type="checkbox"
                checked={formData.pricing[key]?.enabled || false}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    pricing: {
                      ...prev.pricing,
                      [key]: { ...prev.pricing[key], enabled: e.target.checked },
                    },
                  }))
                }
                style={{ width: "18px", height: "18px", cursor: "pointer" }}
              />
              <label
                style={{
                  fontSize: "14px",
                  fontWeight: "600",
                  color: "#0A1628",
                  minWidth: "90px",
                }}
              >
                {label}
              </label>
              {formData.pricing[key]?.enabled && (
                <div style={{ display: "flex", alignItems: "center", gap: "8px", flex: 1 }}>
                  <span style={{ fontWeight: "700", color: "#0A1628" }}>£</span>
                  <input
                    type="number"
                    value={formData.pricing[key]?.price || ""}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        pricing: {
                          ...prev.pricing,
                          [key]: { ...prev.pricing[key], price: e.target.value },
                        },
                      }))
                    }
                    placeholder="0"
                    style={{
                      flex: 1,
                      padding: "8px 12px",
                      borderRadius: "8px",
                      border: "1.5px solid #E5E7EB",
                      fontSize: "14px",
                      outline: "none",
                    }}
                  />
                </div>
              )}
              {formData.pricing[key]?.enabled && VAT_UNIT[key] && (
                <div style={{ flexBasis: "100%" }}>
                  <PriceTaxFields
                    unit={VAT_UNIT[key]}
                    value={formData.pricing[key]}
                    onChange={(patch) =>
                      setFormData((prev) => ({
                        ...prev,
                        pricing: { ...prev.pricing, [key]: { ...prev.pricing[key], ...patch } },
                      }))
                    }
                  />
                </div>
              )}
              {key === "daily" && formData.pricing.daily?.enabled && (
                <HalfDayFields
                  value={formData.pricing.daily.halfDay}
                  onChange={(halfDay) =>
                    setFormData((prev) => ({ ...prev, pricing: { ...prev.pricing, daily: { ...prev.pricing.daily, halfDay } } }))
                  }
                />
              )}
              {key === "hourly" && formData.pricing.hourly?.enabled && (
                <label style={{ flexBasis: "100%", display: "flex", alignItems: "center", gap: "8px", fontSize: "14px", color: "#374151" }}>
                  Minimum booking
                  <input
                    type="number"
                    min="0"
                    max="24"
                    step="1"
                    placeholder="None"
                    value={formData.minBookingHours}
                    onChange={(e) => setFormData((prev) => ({ ...prev, minBookingHours: e.target.value }))}
                    style={{ width: "80px", padding: "8px 12px", borderRadius: "8px", border: "1.5px solid #E5E7EB", fontSize: "14px", outline: "none" }}
                  />
                  hours
                </label>
              )}
              {key === "hourly" && formData.pricing.hourly?.enabled && (
                <HourlyRateFields form={formData} onChange={(patch) => setFormData((prev) => ({ ...prev, ...patch }))} />
              )}
            </div>
          ))}

          {formData.pricing.daily?.enabled && (
            <DayOfWeekPricing
              enabled={formData.customDayPricingEnabled}
              customDayPricing={formData.customDayPricing}
              onChange={(patch) => setFormData((prev) => ({ ...prev, ...patch }))}
            />
          )}

          <WeeklySlotsFields
            value={formData.weeklySlots}
            onChange={(weeklySlots) => setFormData((prev) => ({ ...prev, weeklySlots }))}
          />

          {formData.pricing.weekly?.enabled && (
            <div style={{ marginTop: "16px", border: "1.5px solid #E5E7EB", borderRadius: "12px", padding: "16px" }}>
              <label
                style={{ display: "flex", alignItems: "center", gap: "10px", cursor: "pointer" }}
                onClick={() =>
                  setFormData((prev) => ({
                    ...prev,
                    graduatedWeekly: { ...prev.graduatedWeekly, enabled: !prev.graduatedWeekly.enabled },
                  }))
                }
              >
                <input type="checkbox" checked={formData.graduatedWeekly.enabled} readOnly style={{ width: "18px", height: "18px", cursor: "pointer" }} />
                <div>
                  <p style={{ fontWeight: "700", color: "#0A1628", fontSize: "14px", margin: 0 }}>
                    Step up the rate after a number of weeks
                  </p>
                  <p style={{ color: "#6B7280", fontSize: "12px", margin: "2px 0 0" }}>
                    e.g. £80/week for the first 8 weeks, then £100/week after
                  </p>
                </div>
              </label>

              {formData.graduatedWeekly.enabled && (
                <div style={{ marginTop: "12px", display: "flex", gap: "12px", flexWrap: "wrap" }}>
                  <div style={{ flex: 1, minWidth: "140px" }}>
                    <label style={{ fontSize: "12px", fontWeight: "600", color: "#374151", display: "block", marginBottom: "4px" }}>
                      After how many weeks?
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={formData.graduatedWeekly.thresholdWeeks}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          graduatedWeekly: { ...prev.graduatedWeekly, thresholdWeeks: e.target.value },
                        }))
                      }
                      style={{ width: "100%", padding: "8px 12px", borderRadius: "8px", border: "1.5px solid #E5E7EB", fontSize: "14px", outline: "none" }}
                    />
                  </div>
                  <div style={{ flex: 1, minWidth: "140px" }}>
                    <label style={{ fontSize: "12px", fontWeight: "600", color: "#374151", display: "block", marginBottom: "4px" }}>
                      New rate per week (£)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={formData.graduatedWeekly.rateAfterThreshold}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          graduatedWeekly: { ...prev.graduatedWeekly, rateAfterThreshold: e.target.value },
                        }))
                      }
                      style={{ width: "100%", padding: "8px 12px", borderRadius: "8px", border: "1.5px solid #E5E7EB", fontSize: "14px", outline: "none" }}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          <DepositSection
            value={formData.depositPolicy}
            onChange={(depositPolicy) => setFormData((prev) => ({ ...prev, depositPolicy }))}
          >
          <div style={{ marginTop: "16px", border: "1.5px solid #E5E7EB", borderRadius: "12px", padding: "16px" }}>
            <label
              style={{ display: "flex", alignItems: "center", gap: "10px", cursor: "pointer" }}
              onClick={() => setFormData((prev) => ({ ...prev, deposit: { ...prev.deposit, enabled: !prev.deposit.enabled } }))}
            >
              <input type="checkbox" checked={formData.deposit.enabled} readOnly style={{ width: "18px", height: "18px", cursor: "pointer" }} />
              <div>
                <p style={{ fontWeight: "700", color: "#0A1628", fontSize: "14px", margin: 0 }}>
                  Require a security deposit
                </p>
                <p style={{ color: "#6B7280", fontSize: "12px", margin: "2px 0 0" }}>
                  Charged alongside rent at checkout, held until the stay ends
                </p>
              </div>
            </label>

            {formData.deposit.enabled && (
              <div style={{ marginTop: "12px" }}>
                <label style={{ fontSize: "12px", fontWeight: "600", color: "#374151", display: "block", marginBottom: "4px" }}>
                  Deposit amount (£)
                </label>
                <input
                  type="number"
                  min="0"
                  value={formData.deposit.amount}
                  onChange={(e) => setFormData((prev) => ({ ...prev, deposit: { ...prev.deposit, amount: e.target.value } }))}
                  style={{ width: "100%", padding: "8px 12px", borderRadius: "8px", border: "1.5px solid #E5E7EB", fontSize: "14px", outline: "none" }}
                />
              </div>
            )}
          </div>
          </DepositSection>

          {formData.pricing.daily?.enabled && (
            <div
              style={{ marginTop: "24px", border: "1.5px solid #E5E7EB", borderRadius: "12px", padding: "20px", display: "flex", alignItems: "center", justifyContent: "space-between", cursor: "pointer" }}
              onClick={() => setFormData((prev) => ({ ...prev, singleDayOnly: !prev.singleDayOnly }))}
            >
              <div>
                <p style={{ fontWeight: "700", color: "#0A1628", fontSize: "15px", margin: 0 }}>
                  Single-day bookings only
                </p>
                <p style={{ color: "#6B7280", fontSize: "13px", margin: "2px 0 0" }}>
                  Like a one-way flight — guests can only book one calendar day at a time, not a multi-night stay
                </p>
              </div>
              <button
                type="button"
                aria-label={formData.singleDayOnly ? "Disable single-day-only bookings" : "Enable single-day-only bookings"}
                onClick={(e) => {
                  e.stopPropagation();
                  setFormData((prev) => ({ ...prev, singleDayOnly: !prev.singleDayOnly }));
                }}
                style={{
                  width: "48px", height: "26px", borderRadius: "9999px",
                  background: formData.singleDayOnly ? "#0A1628" : "#E5E7EB",
                  border: "none", cursor: "pointer", position: "relative",
                  transition: "background 0.2s ease", flexShrink: 0,
                }}
              >
                <span
                  style={{
                    position: "absolute", top: "3px",
                    left: formData.singleDayOnly ? "25px" : "3px",
                    width: "20px", height: "20px", borderRadius: "50%",
                    background: "#fff", transition: "left 0.2s ease",
                    boxShadow: "0 1px 2px rgba(0,0,0,0.2)",
                  }}
                />
              </button>
            </div>
          )}
        </div>

        {!embedded && <ListingMemberships listingId={id} />}

        <div
          style={{
            background: "#fff",
            borderRadius: "16px",
            border: "1px solid #E5E7EB",
            padding: "24px",
            marginBottom: "16px",
          }}
        >
          <h3 style={{ fontSize: "16px", fontWeight: "700", color: "#0A1628", marginBottom: "16px" }}>
            Discounts
          </h3>
          <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            {[
              { key: "newListing", title: "New Listing Promotion (20%)", description: "Automatic 20% discount on your first few bookings." },
              { key: "lastMinute", title: "Last Minute Discount (1%)", description: "Small savings for guests booking within a few days of arrival." },
              { key: "weekly", title: "Weekly Discount (10%)", description: "Reward guests who stay for 7 days or more." },
              { key: "monthly", title: "Monthly Discount (20%)", description: "Attract long-term stays with generous monthly savings." },
            ].map((discount) => {
              const enabled = formData.discounts?.[discount.key] || false;
              return (
                <div
                  key={discount.key}
                  onClick={() =>
                    setFormData((prev) => ({
                      ...prev,
                      discounts: { ...prev.discounts, [discount.key]: !enabled },
                    }))
                  }
                  style={{
                    display: "flex",
                    alignItems: "flex-start",
                    justifyContent: "space-between",
                    gap: "16px",
                    padding: "16px",
                    borderRadius: "10px",
                    border: `1.5px solid ${enabled ? "#0A1628" : "#E5E7EB"}`,
                    background: enabled ? "rgba(10,22,40,0.02)" : "#fff",
                    cursor: "pointer",
                  }}
                >
                  <div>
                    <p style={{ fontSize: "14px", fontWeight: "700", color: "#0A1628", margin: "0 0 4px" }}>
                      {discount.title}
                    </p>
                    <p style={{ fontSize: "13px", color: "#6B7280", margin: 0, lineHeight: 1.5 }}>
                      {discount.description}
                    </p>
                  </div>
                  <div
                    style={{
                      width: "22px",
                      height: "22px",
                      borderRadius: "6px",
                      flexShrink: 0,
                      border: `2px solid ${enabled ? "#0A1628" : "#D1D5DB"}`,
                      background: enabled ? "#0A1628" : "#fff",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {enabled && (
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3">
                        <path d="M20 6L9 17l-5-5" />
                      </svg>
                    )}
                  </div>
                </div>
              );
            })}

            <div
              style={{
                display: "flex",
                alignItems: "flex-start",
                justifyContent: "space-between",
                gap: "16px",
                padding: "16px",
                borderRadius: "10px",
                border: `1.5px solid ${Number(formData.discounts?.extendedHours) > 0 ? "#0A1628" : "#E5E7EB"}`,
                background: Number(formData.discounts?.extendedHours) > 0 ? "rgba(10,22,40,0.02)" : "#fff",
              }}
            >
              <div>
                <p style={{ fontSize: "14px", fontWeight: "700", color: "#0A1628", margin: "0 0 4px" }}>
                  Extended Hours Discount
                </p>
                <p style={{ fontSize: "13px", color: "#6B7280", margin: 0, lineHeight: 1.5 }}>
                  Offer your own discount for hourly bookings longer than 3 hours. Set to 0 to disable.
                </p>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "6px", flexShrink: 0 }}>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={formData.discounts?.extendedHours || ""}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      discounts: { ...prev.discounts, extendedHours: e.target.value === "" ? 0 : Number(e.target.value) },
                    }))
                  }
                  placeholder="0"
                  style={{
                    width: "60px",
                    padding: "8px 10px",
                    borderRadius: "8px",
                    border: "1.5px solid #E5E7EB",
                    fontSize: "14px",
                    fontWeight: "600",
                    color: "#0A1628",
                    textAlign: "center",
                  }}
                />
                <span style={{ fontSize: "14px", color: "#6B7280" }}>%</span>
              </div>
            </div>
          </div>
        </div>

        </>)}

        <div
          style={{
            background: "#fff",
            borderRadius: "16px",
            border: "1px solid #E5E7EB",
            padding: "24px",
            marginBottom: "16px",
          }}
        >
          <h3
            style={{
              fontSize: "16px",
              fontWeight: "700",
              color: "#0A1628",
              marginBottom: "16px",
            }}
          >
            Availability
          </h3>
          <div style={{ marginBottom: "16px" }}>
            <label style={{ fontSize: "13px", fontWeight: "600", color: "#374151", display: "block", marginBottom: "8px" }}>
              Open Days
            </label>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
              {["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"].map((day) => {
                const selected = formData.availability.openDays.includes(day);
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() =>
                      setFormData((prev) => ({
                        ...prev,
                        availability: {
                          ...prev.availability,
                          openDays: selected
                            ? prev.availability.openDays.filter((d) => d !== day)
                            : [...prev.availability.openDays, day],
                        },
                      }))
                    }
                    style={{
                      padding: "8px 14px",
                      borderRadius: "8px",
                      border: `1.5px solid ${selected ? "#0A1628" : "#E5E7EB"}`,
                      background: selected ? "rgba(10,22,40,0.03)" : "#fff",
                      color: selected ? "#0A1628" : "#111827",
                      fontSize: "13px",
                      fontWeight: selected ? "600" : "400",
                      cursor: "pointer",
                    }}
                  >
                    {day}
                  </button>
                );
              })}
            </div>
          </div>
          <div style={{ marginBottom: "16px" }}>
            <label style={{ fontSize: "13px", fontWeight: "600", color: "#374151", display: "block", marginBottom: "8px" }}>
              Opening Hours
            </label>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginBottom: "12px" }}>
              {[
                { value: "same", label: "Same hours every day" },
                { value: "custom", label: "Different hours per day" },
              ].map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() =>
                    setFormData((prev) => ({
                      ...prev,
                      availability: { ...prev.availability, hoursMode: option.value },
                    }))
                  }
                  style={{
                    padding: "8px 14px",
                    borderRadius: "8px",
                    border: `1.5px solid ${formData.availability.hoursMode === option.value ? "#0A1628" : "#E5E7EB"}`,
                    background: formData.availability.hoursMode === option.value ? "rgba(10,22,40,0.03)" : "#fff",
                    color: formData.availability.hoursMode === option.value ? "#0A1628" : "#111827",
                    fontSize: "13px",
                    fontWeight: formData.availability.hoursMode === option.value ? "600" : "400",
                    cursor: "pointer",
                  }}
                >
                  {option.label}
                </button>
              ))}
            </div>

            {formData.availability.hoursMode === "custom" ? (
              <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                {formData.availability.openDays.length === 0 ? (
                  <p style={{ fontSize: "13px", color: "#6B7280", margin: 0 }}>
                    Select at least one open day above to set its hours.
                  </p>
                ) : (
                  formData.availability.openDays.map((day) => {
                    const hours = formData.availability.dayHours[day] || { openTime: "", closeTime: "", is24Hours: false };
                    return (
                      <div key={day} style={{ borderRadius: "10px", border: "1.5px solid #E5E7EB", padding: "12px" }}>
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "10px" }}>
                          <p style={{ fontSize: "14px", fontWeight: "700", color: "#0A1628", margin: 0 }}>{day}</p>
                          <label style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "13px", fontWeight: "500", color: "#0A1628" }}>
                            <input
                              type="checkbox"
                              checked={hours.is24Hours}
                              onChange={(e) => updateDayHours(day, { is24Hours: e.target.checked })}
                            />
                            Open 24 hours
                          </label>
                        </div>
                        {!hours.is24Hours && (
                          <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
                            <div style={{ flex: 1, minWidth: "120px" }}>
                              <label style={{ fontSize: "12px", fontWeight: "600", color: "#374151", display: "block", marginBottom: "4px" }}>
                                Start time
                              </label>
                              <input
                                type="time"
                                value={hours.openTime}
                                onChange={(e) => updateDayHours(day, { openTime: e.target.value })}
                                style={{ width: "100%", padding: "8px", borderRadius: "8px", border: "1.5px solid #E5E7EB", fontSize: "13px", outline: "none" }}
                              />
                            </div>
                            <div style={{ flex: 1, minWidth: "120px" }}>
                              <label style={{ fontSize: "12px", fontWeight: "600", color: "#374151", display: "block", marginBottom: "4px" }}>
                                End time
                              </label>
                              <input
                                type="time"
                                value={hours.closeTime}
                                onChange={(e) => updateDayHours(day, { closeTime: e.target.value })}
                                style={{ width: "100%", padding: "8px", borderRadius: "8px", border: "1.5px solid #E5E7EB", fontSize: "13px", outline: "none" }}
                              />
                            </div>
                          </div>
                        )}
                        {!hours.is24Hours && <TimeBlocks blocks={hours.extra} onChange={(extra) => updateDayHours(day, { extra })} />}
                      </div>
                    );
                  })
                )}
              </div>
            ) : (
              <>
                <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "14px", fontWeight: "500", color: "#0A1628", marginBottom: "12px" }}>
                  <input
                    type="checkbox"
                    checked={formData.availability.is24Hours}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        availability: { ...prev.availability, is24Hours: e.target.checked },
                      }))
                    }
                  />
                  Open 24 hours
                </label>
                {!formData.availability.is24Hours && (
                  <div style={{ display: "flex", gap: "16px", flexWrap: "wrap" }}>
                    <div style={{ flex: 1, minWidth: "140px" }}>
                      <label
                        style={{
                          fontSize: "13px",
                          fontWeight: "600",
                          color: "#374151",
                          display: "block",
                          marginBottom: "6px",
                        }}
                      >
                        Open Time
                      </label>
                      <input
                        type="time"
                        value={formData.availability.openTime}
                        onChange={(e) =>
                          setFormData((prev) => ({
                            ...prev,
                            availability: { ...prev.availability, openTime: e.target.value },
                          }))
                        }
                        style={{
                          width: "100%",
                          padding: "10px",
                          borderRadius: "8px",
                          border: "1.5px solid #E5E7EB",
                          fontSize: "14px",
                          outline: "none",
                        }}
                      />
                    </div>
                    <div style={{ flex: 1, minWidth: "140px" }}>
                      <label
                        style={{
                          fontSize: "13px",
                          fontWeight: "600",
                          color: "#374151",
                          display: "block",
                          marginBottom: "6px",
                        }}
                      >
                        Close Time
                      </label>
                      <input
                        type="time"
                        value={formData.availability.closeTime}
                        onChange={(e) =>
                          setFormData((prev) => ({
                            ...prev,
                            availability: { ...prev.availability, closeTime: e.target.value },
                          }))
                        }
                        style={{
                          width: "100%",
                          padding: "10px",
                          borderRadius: "8px",
                          border: "1.5px solid #E5E7EB",
                          fontSize: "14px",
                          outline: "none",
                        }}
                      />
                    </div>
                  </div>
                )}
                {!formData.availability.is24Hours && (
                  <TimeBlocks
                    blocks={formData.availability.extraBlocks}
                    onChange={(extraBlocks) => setFormData((prev) => ({ ...prev, availability: { ...prev.availability, extraBlocks } }))}
                  />
                )}
              </>
            )}
            <FixedSlotsSwitch
              checked={formData.availability.fixedSlots}
              onChange={(fixedSlots) => setFormData((prev) => ({ ...prev, availability: { ...prev.availability, fixedSlots } }))}
            />
          </div>
          {!building && (
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <input
              type="checkbox"
              checked={formData.availability.instantBook}
              onChange={(e) =>
                setFormData((prev) => ({
                  ...prev,
                  availability: { ...prev.availability, instantBook: e.target.checked },
                }))
              }
              style={{ width: "18px", height: "18px", cursor: "pointer" }}
            />
            <label style={{ fontSize: "14px", fontWeight: "600", color: "#0A1628" }}>
              Enable Instant Book
            </label>
          </div>
          )}
        </div>

        {!building && (<>
        <div
          style={{
            background: "#fff",
            borderRadius: "16px",
            border: "1px solid #E5E7EB",
            padding: "24px",
            marginBottom: "16px",
          }}
        >
          <h3 style={{ fontSize: "16px", fontWeight: "700", color: "#0A1628", marginBottom: "8px" }}>
            Block Dates
          </h3>
          <p style={{ fontSize: "13px", color: "#6B7280", marginBottom: "16px" }}>
            Click dates to mark them as unavailable. Guests cannot book these dates.
          </p>
          <BlockDatesEditor
            blockedDates={formData.blockedDates}
            onChange={(next) => setFormData((prev) => ({ ...prev, blockedDates: next }))}
            unitsCount={Number(formData.unitsCount) || 1}
          />
        </div>

        <div
          style={{
            background: "#fff",
            borderRadius: "16px",
            border: "1px solid #E5E7EB",
            padding: "24px",
            marginBottom: "16px",
          }}
        >
          <h3 style={{ fontSize: "16px", fontWeight: "700", color: "#0A1628", marginBottom: "8px" }}>
            Calendar Sync
          </h3>
          <p style={{ fontSize: "13px", color: "#6B7280", marginBottom: "16px" }}>
            Connect an external calendar (Google Calendar, Outlook, Apple iCal, Calendly, Cal.com) via its
            shareable iCal (.ics) URL. Events on that calendar will block dates on this listing automatically
            every few hours, or sync instantly with the button below.
          </p>
          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", marginBottom: "12px" }}>
            <input
              type="text"
              placeholder="https://calendar.google.com/calendar/ical/.../basic.ics"
              value={calendarUrl}
              onChange={(e) => setCalendarUrl(e.target.value)}
              style={{
                flex: 1,
                minWidth: "220px",
                padding: "10px 14px",
                borderRadius: "8px",
                border: "1.5px solid #E5E7EB",
                fontSize: "14px",
                outline: "none",
              }}
            />
            <button
              type="button"
              onClick={handleSaveCalendarUrl}
              disabled={savingCalendar || calendarUrl === calendarSavedUrl}
              style={{
                padding: "10px 18px",
                borderRadius: "8px",
                border: "1.5px solid #0A1628",
                background: "white",
                color: "#0A1628",
                fontWeight: 600,
                fontSize: "14px",
                cursor: savingCalendar || calendarUrl === calendarSavedUrl ? "not-allowed" : "pointer",
                opacity: savingCalendar || calendarUrl === calendarSavedUrl ? 0.5 : 1,
              }}
            >
              {savingCalendar ? "Saving..." : "Save"}
            </button>
            {calendarSavedUrl ? (
              <button
                type="button"
                onClick={handleSyncNow}
                disabled={syncingCalendar}
                style={{
                  padding: "10px 18px",
                  borderRadius: "8px",
                  border: "none",
                  background: "#0A1628",
                  color: "white",
                  fontWeight: 600,
                  fontSize: "14px",
                  cursor: syncingCalendar ? "not-allowed" : "pointer",
                  opacity: syncingCalendar ? 0.7 : 1,
                }}
              >
                {syncingCalendar ? "Syncing..." : "Sync Now"}
              </button>
            ) : null}
          </div>
          {calendarMessage ? (
            <p style={{ fontSize: 13, color: calendarSyncError ? "#DC2626" : "#16A34A", marginBottom: 4 }}>
              {calendarMessage}
            </p>
          ) : null}
          {calendarSavedUrl ? (
            <p style={{ fontSize: 12, color: "#9CA3AF" }}>
              {calendarLastSynced
                ? `Last synced ${new Date(calendarLastSynced).toLocaleString("en-GB")}`
                : "Not synced yet — click Sync Now"}
            </p>
          ) : null}
        </div>
        </>)}

        {!room && allCategories.length > 0 && (
        <div
          style={{
            background: "#fff",
            borderRadius: "16px",
            border: "1px solid #E5E7EB",
            padding: "24px",
            marginBottom: "16px",
          }}
        >
          <h3 style={{ fontSize: "16px", fontWeight: "700", color: "#0A1628", marginBottom: "6px" }}>
            Categories
          </h3>
          <p style={{ fontSize: "12px", color: "#6B7280", marginBottom: "16px" }}>
            Pick every category that fits your space.
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
            {allCategories
              .filter((cat) => cat.name !== "Other / Custom" || formData.categoryIds.includes(cat._id))
              .map((cat) => {
                const selected = formData.categoryIds.includes(cat._id);
                return (
                  <button
                    key={cat._id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleCategory(cat._id)}
                    style={{
                      padding: "8px 16px",
                      borderRadius: "9999px",
                      fontSize: "13px",
                      fontWeight: "600",
                      border: selected ? "1.5px solid #0A1628" : "1.5px solid #E5E7EB",
                      background: selected ? "#0A1628" : "#fff",
                      color: selected ? "#fff" : "#111827",
                      cursor: "pointer",
                    }}
                  >
                    {cat.name}
                  </button>
                );
              })}
          </div>
          {subcategoryChoices.length > 0 && (
            <>
              <h4 style={{ fontSize: "13px", fontWeight: "700", color: "#0A1628", margin: "20px 0 4px" }}>
                Subcategories <span style={{ fontWeight: 400, color: "#6B7280" }}>(optional)</span>
              </h4>
              <p style={{ fontSize: "12px", color: "#6B7280", marginBottom: "12px" }}>
                Pick all that apply. They help your space show up in searches.
              </p>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                {subcategoryChoices.map((name) => {
                  const selected = formData.subcategories.includes(name);
                  return (
                    <button
                      key={name}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => toggleSubcategory(name)}
                      style={{
                        padding: "8px 14px",
                        borderRadius: "9999px",
                        fontSize: "12px",
                        fontWeight: "600",
                        border: selected ? "1.5px solid #0A1628" : "1.5px solid #E5E7EB",
                        background: selected ? "#0A1628" : "#fff",
                        color: selected ? "#fff" : "#111827",
                        cursor: "pointer",
                      }}
                    >
                      {name}
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>
        )}

        {!room && (
        <div
          style={{
            background: "#fff",
            borderRadius: "16px",
            border: "1px solid #E5E7EB",
            padding: "24px",
            marginBottom: "16px",
          }}
        >
          <h3
            style={{
              fontSize: "16px",
              fontWeight: "700",
              color: "#0A1628",
              marginBottom: "16px",
            }}
          >
            Location
          </h3>
          <div style={{ marginBottom: "16px" }}>
            <label
              style={{
                fontSize: "13px",
                fontWeight: "600",
                color: "#374151",
                display: "block",
                marginBottom: "6px",
              }}
            >
              Address
            </label>
            <input
              type="text"
              value={formData.address}
              onChange={(e) => setFormData((prev) => ({ ...prev, address: e.target.value }))}
              placeholder="Full address"
              style={{
                width: "100%",
                padding: "10px 14px",
                borderRadius: "8px",
                border: "1.5px solid #E5E7EB",
                fontSize: "14px",
                outline: "none",
                boxSizing: "border-box",
              }}
            />
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", marginBottom: "16px" }}>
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
                City
              </label>
              <input
                type="text"
                value={formData.city}
                onChange={(e) => setFormData((prev) => ({ ...prev, city: e.target.value }))}
                placeholder="City"
                style={{
                  width: "100%",
                  padding: "10px 14px",
                  borderRadius: "8px",
                  border: "1.5px solid #E5E7EB",
                  fontSize: "14px",
                  outline: "none",
                  boxSizing: "border-box",
                }}
              />
            </div>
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
                Country
              </label>
              <select
                value={formData.country}
                onChange={(e) => setFormData((prev) => ({ ...prev, country: e.target.value }))}
                style={{
                  width: "100%",
                  padding: "10px 14px",
                  borderRadius: "8px",
                  border: "1.5px solid #E5E7EB",
                  fontSize: "14px",
                  outline: "none",
                  boxSizing: "border-box",
                  background: "#fff",
                }}
              >
                <option value="">Select country</option>
                {COUNTRIES.map((c) => (
                  <option key={c.value} value={c.label}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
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
              Neighborhood / Area <span style={{ fontWeight: 400, color: "#6B7280" }}>(optional)</span>
            </label>
            <input
              type="text"
              value={formData.neighborhood}
              onChange={(e) => setFormData((prev) => ({ ...prev, neighborhood: e.target.value }))}
              placeholder="e.g. Islington, Paddington"
              style={{
                width: "100%",
                padding: "10px 14px",
                borderRadius: "8px",
                border: "1.5px solid #E5E7EB",
                fontSize: "14px",
                outline: "none",
                boxSizing: "border-box",
              }}
            />
            <p style={{ fontSize: "12px", color: "#6B7280", marginTop: "6px" }}>
              Helps your space show up on location-specific search pages.
            </p>
          </div>
        </div>
        )}

        <div
          style={{
            background: "#fff",
            borderRadius: "16px",
            border: "1px solid #E5E7EB",
            padding: "24px",
            marginBottom: "16px",
          }}
        >
          <h3
            style={{
              fontSize: "16px",
              fontWeight: "700",
              color: "#0A1628",
              marginBottom: "16px",
            }}
          >
            Space Details
          </h3>
          <div style={{ marginBottom: "16px" }}>
            <label
              style={{
                fontSize: "13px",
                fontWeight: "600",
                color: "#374151",
                display: "block",
                marginBottom: "6px",
              }}
            >
              Capacity
            </label>
            <input
              type="number"
              value={formData.capacity}
              onChange={(e) => setFormData((prev) => ({ ...prev, capacity: e.target.value }))}
              onWheel={(e) => e.target.blur()}
              style={{
                width: "100%",
                padding: "10px 14px",
                borderRadius: "8px",
                border: "1.5px solid #E5E7EB",
                fontSize: "14px",
                outline: "none",
                boxSizing: "border-box",
              }}
            />
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: "12px", marginBottom: "16px" }}>
            {[
              ["restrooms", "Restrooms"],
              ["sizeSQM", "Size (SQM)"],
              ["seatCapacity", "Seat capacity"],
            ].map(([key, label]) => (
              <label key={key} style={{ fontSize: "13px", fontWeight: "600", color: "#374151" }}>
                {label}
                <input
                  type="number"
                  min="0"
                  value={formData[key]}
                  onChange={(e) => setFormData((prev) => ({ ...prev, [key]: e.target.value }))}
                  onWheel={(e) => e.target.blur()}
                  style={{ display: "block", width: "100%", padding: "10px 14px", marginTop: "6px", borderRadius: "8px", border: "1.5px solid #E5E7EB", fontSize: "14px", boxSizing: "border-box" }}
                />
              </label>
            ))}
          </div>
          <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "14px", fontWeight: "600", color: "#374151", marginBottom: "16px" }}>
            <input
              type="checkbox"
              checked={formData.wifi}
              onChange={(e) => setFormData((prev) => ({ ...prev, wifi: e.target.checked }))}
            />
            WiFi available
          </label>
          <label style={{ fontSize: "13px", fontWeight: "600", color: "#374151", display: "block", marginBottom: "16px" }}>
            Minimum notice before a booking starts
            <select
              value={formData.availability.minNotice}
              onChange={(e) => setFormData((prev) => ({ ...prev, availability: { ...prev.availability, minNotice: e.target.value } }))}
              style={{ display: "block", width: "100%", padding: "10px 14px", marginTop: "6px", borderRadius: "8px", border: "1.5px solid #E5E7EB", fontSize: "14px", background: "#fff", boxSizing: "border-box" }}
            >
              <option value="">Not set</option>
              <option value="none">No minimum</option>
              <option value="1hour">1 hour</option>
              <option value="2hours">2 hours</option>
              <option value="6hours">6 hours</option>
              <option value="12hours">12 hours</option>
              <option value="24hours">24 hours</option>
              <option value="48hours">48 hours</option>
              <option value="72hours">3 days</option>
              <option value="7days">7 days</option>
            </select>
          </label>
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
              Number of identical units
            </label>
            <p style={{ fontSize: "12px", color: "#6B7280", marginBottom: "8px" }}>
              If you have several identical setups (e.g. 5 identical chairs), guests can book any one
              of them independently — up to this many bookings can overlap at once.
            </p>
            <input
              type="number"
              min="1"
              value={formData.unitsCount}
              onChange={(e) => setFormData((prev) => ({ ...prev, unitsCount: e.target.value }))}
              onWheel={(e) => e.target.blur()}
              style={{
                width: "100%",
                padding: "10px 14px",
                borderRadius: "8px",
                border: "1.5px solid #E5E7EB",
                fontSize: "14px",
                outline: "none",
                boxSizing: "border-box",
              }}
            />
          </div>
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
              Space Rules
            </label>
            <textarea
              value={formData.rules}
              onChange={(e) => setFormData((prev) => ({ ...prev, rules: e.target.value }))}
              rows={3}
              placeholder="e.g. No smoking, No events after 10pm"
              style={{
                width: "100%",
                padding: "10px 14px",
                borderRadius: "8px",
                border: "1.5px solid #E5E7EB",
                fontSize: "14px",
                outline: "none",
                resize: "vertical",
                fontFamily: "inherit",
                boxSizing: "border-box",
              }}
            />
          </div>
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
              Listing Terms (optional)
            </label>
            <p style={{ fontSize: "12px", color: "#6B7280", marginBottom: "8px" }}>
              Your own terms for this space -- shown to customers as a "Read More" on
              the listing, and they'll need to agree before booking. Separate from
              VenCome's platform Terms &amp; Conditions. Leave blank if not needed.
            </p>
            <textarea
              value={formData.listingTerms}
              onChange={(e) => setFormData((prev) => ({ ...prev, listingTerms: e.target.value }))}
              rows={5}
              placeholder="e.g. All bookings require a 20% refundable damage deposit, paid separately on arrival..."
              style={{
                width: "100%",
                padding: "10px 14px",
                borderRadius: "8px",
                border: "1.5px solid #E5E7EB",
                fontSize: "14px",
                outline: "none",
                resize: "vertical",
                fontFamily: "inherit",
                boxSizing: "border-box",
              }}
            />
          </div>
        </div>

        {!room && (
        <div
          style={{
            background: "#fff",
            borderRadius: "16px",
            border: "1px solid #E5E7EB",
            padding: "24px",
            marginBottom: "16px",
          }}
        >
          <h3 style={{ fontSize: "16px", fontWeight: "700", color: "#0A1628", marginBottom: "16px" }}>
            Lease Agreement
          </h3>
          {!formData.leaseAgreement ? (
            <label
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                padding: "32px 24px",
                border: "2px dashed #E5E7EB",
                borderRadius: "12px",
                cursor: "pointer",
                background: "#fff",
              }}
            >
              <input
                type="file"
                accept=".pdf,.doc,.docx"
                style={{ display: "none" }}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) setFormData((prev) => ({ ...prev, leaseAgreement: file }));
                }}
              />
              <p style={{ fontSize: "14px", fontWeight: "600", color: "#0A1628", margin: "0 0 4px" }}>
                Click to upload lease agreement
              </p>
              <p style={{ fontSize: "13px", color: "#6B7280", margin: 0 }}>PDF, DOC or DOCX up to 10MB</p>
            </label>
          ) : (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "14px 18px",
                border: "1.5px solid #86EFAC",
                borderRadius: "10px",
                background: "#F0FDF4",
              }}
            >
              <p style={{ fontSize: "14px", fontWeight: "600", color: "#0A1628", margin: 0 }}>
                {formData.leaseAgreement instanceof File ? formData.leaseAgreement.name : "Lease agreement uploaded"}
              </p>
              {typeof formData.leaseAgreement === "string" && (
                <button
                  type="button"
                  onClick={() => downloadPrivateFile(`/properties/${id}/lease/file`, leaseFileName(formData.leaseAgreement)).catch((err) => alert(err.message))}
                  style={{ background: "none", border: "none", cursor: "pointer", color: "#305CDE", fontSize: "13px", fontWeight: "600", marginLeft: "auto", marginRight: "16px" }}
                >
                  Download
                </button>
              )}
              <button
                type="button"
                onClick={() => setFormData((prev) => ({ ...prev, leaseAgreement: null, leaseRemoved: true }))}
                style={{ background: "none", border: "none", cursor: "pointer", color: "#DC2626", fontSize: "13px", fontWeight: "600" }}
              >
                Remove
              </button>
            </div>
          )}
        </div>
        )}

        {!room && (
        <div
          style={{
            background: "#fff",
            borderRadius: "16px",
            border: "1px solid #E5E7EB",
            padding: "24px",
            marginBottom: "16px",
          }}
        >
          <h3 style={{ fontSize: "16px", fontWeight: "700", color: "#0A1628", marginBottom: "16px" }}>
            Video Tour
          </h3>
          {!formData.video ? (
            <label
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                padding: "32px 24px",
                border: "2px dashed #E5E7EB",
                borderRadius: "12px",
                cursor: "pointer",
                background: "#fff",
              }}
            >
              <input
                type="file"
                accept="video/mp4,video/quicktime,video/webm"
                style={{ display: "none" }}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) setFormData((prev) => ({ ...prev, video: file }));
                }}
              />
              <p style={{ fontSize: "14px", fontWeight: "600", color: "#0A1628", margin: "0 0 4px" }}>
                Click to upload a video tour
              </p>
              <p style={{ fontSize: "13px", color: "#6B7280", margin: 0 }}>MP4, MOV or WebM up to 100MB</p>
            </label>
          ) : (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "14px 18px",
                border: "1.5px solid #86EFAC",
                borderRadius: "10px",
                background: "#F0FDF4",
              }}
            >
              <p style={{ fontSize: "14px", fontWeight: "600", color: "#0A1628", margin: 0 }}>
                {formData.video instanceof File ? formData.video.name : "Video uploaded"}
              </p>
              <button
                type="button"
                onClick={() => setFormData((prev) => ({ ...prev, video: null }))}
                style={{ background: "none", border: "none", cursor: "pointer", color: "#DC2626", fontSize: "13px", fontWeight: "600" }}
              >
                Remove
              </button>
            </div>
          )}
        </div>
        )}

        <div style={{ display: "flex", gap: "12px", justifyContent: "space-between", paddingBottom: "40px" }}>
          <button
            onClick={() => setShowDeleteConfirm(true)}
            style={{
              background: "#fff",
              color: "#DC2626",
              border: "1.5px solid #FCA5A5",
              borderRadius: "10px",
              padding: "12px 24px",
              fontSize: "15px",
              fontWeight: "600",
              cursor: "pointer",
            }}
          >
            Delete Listing
          </button>

          <div style={{ display: "flex", gap: "12px" }}>
            <button
              onClick={goBack}
              style={{
                background: "#fff",
                color: "#0A1628",
                border: "1.5px solid #E5E7EB",
                borderRadius: "10px",
                padding: "12px 24px",
                fontSize: "15px",
                fontWeight: "600",
                cursor: "pointer",
              }}
            >
              Back to Listings
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              style={{
                background: saving ? "#9CA3AF" : "#0A1628",
                color: "#fff",
                border: "none",
                borderRadius: "10px",
                padding: "12px 24px",
                fontSize: "15px",
                fontWeight: "700",
                cursor: saving ? "not-allowed" : "pointer",
              }}
            >
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </div>

        {showDeleteConfirm ? (
          <div
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(10,22,40,0.5)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              zIndex: 1000,
              padding: "16px",
            }}
          >
            <div
              style={{
                background: "#fff",
                borderRadius: "16px",
                padding: "28px",
                maxWidth: "420px",
                width: "100%",
                boxShadow: "0 24px 64px rgba(0,0,0,0.2)",
              }}
            >
              <h2 style={{ fontSize: "20px", fontWeight: "800", color: "#0A1628", marginBottom: "10px" }}>
                Delete this listing?
              </h2>
              <p style={{ fontSize: "14px", color: "#6B7280", lineHeight: "1.6", marginBottom: "20px" }}>
                This will permanently remove the listing from VenCome. This action cannot be undone.
              </p>
              {deleteError ? (
                <p style={{ fontSize: "13px", color: "#DC2626", marginBottom: "16px" }}>
                  {deleteError}
                </p>
              ) : null}
              <div style={{ display: "flex", gap: "12px", justifyContent: "flex-end" }}>
                <button
                  onClick={() => setShowDeleteConfirm(false)}
                  disabled={deleting}
                  style={{
                    background: "#fff",
                    color: "#0A1628",
                    border: "1.5px solid #E5E7EB",
                    borderRadius: "10px",
                    padding: "12px 20px",
                    fontSize: "14px",
                    fontWeight: "600",
                    cursor: deleting ? "not-allowed" : "pointer",
                  }}
                >
                  Cancel
                </button>
                <button
                  onClick={handleDelete}
                  disabled={deleting}
                  style={{
                    background: deleting ? "#FCA5A5" : "#DC2626",
                    color: "#fff",
                    border: "none",
                    borderRadius: "10px",
                    padding: "12px 20px",
                    fontSize: "14px",
                    fontWeight: "700",
                    cursor: deleting ? "not-allowed" : "pointer",
                  }}
                >
                  {deleting ? "Deleting..." : "Yes, Delete Permanently"}
                </button>
              </div>
            </div>
          </div>
        ) : null}

        {successModal && (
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
                borderRadius: "16px",
                padding: "40px 32px",
                width: "90%",
                maxWidth: "460px",
                textAlign: "center",
                boxShadow: "0 20px 60px rgba(0,0,0,0.15)",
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
                Listing Updated
              </h2>
              <p
                style={{
                  fontSize: "15px",
                  color: "#6B7280",
                  lineHeight: "1.6",
                  marginBottom: "24px",
                }}
              >
                Your changes have been saved successfully.
              </p>
              <MemberDaysNotice days={memberDays} />
              <div style={{ display: "flex", gap: "12px", justifyContent: "center" }}>
                <button
                  onClick={goBack}
                  style={{
                    background: "#0A1628",
                    color: "#fff",
                    border: "none",
                    borderRadius: "10px",
                    padding: "12px 20px",
                    fontSize: "14px",
                    fontWeight: "700",
                    cursor: "pointer",
                  }}
                >
                  View Listings
                </button>
                <button
                  onClick={() => setSuccessModal(false)}
                  style={{
                    background: "#fff",
                    color: "#0A1628",
                    border: "1.5px solid #E5E7EB",
                    borderRadius: "10px",
                    padding: "12px 20px",
                    fontSize: "14px",
                    fontWeight: "600",
                    cursor: "pointer",
                  }}
                >
                  Stay Here
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
  );

  return embedded ? editSpaceBody : <DashboardLayout title="Edit Space">{editSpaceBody}</DashboardLayout>;
}
