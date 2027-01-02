import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Building2, Edit2, Eye, Loader2, MapPin, Plus } from "lucide-react";
import DashboardLayout from "../layouts/DashboardLayout";

export default function MyListings() {
  const navigate = useNavigate();
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [togglingId, setTogglingId] = useState(null);
  // Started in the listing form and saved, but never published.
  const [drafts, setDrafts] = useState([]);
  const [draftsFailed, setDraftsFailed] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const deleteDraft = async (draft) => {
    if (!window.confirm(`Delete the draft "${draft.title}"? This can't be undone.`)) return;
    setDeletingId(draft._id);
    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/drafts/${draft._id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${localStorage.getItem("vencome_token")}` },
      });
      if (!response.ok) throw new Error();
      setDrafts((current) => current.filter((item) => item._id !== draft._id));
    } catch {
      alert("Couldn't delete the draft. Please try again.");
    } finally {
      setDeletingId(null);
    }
  };

  const draftSummary = (draft) => {
    const building = listings.find((listing) => listing._id === draft.formData?.parentBuilding);
    const what =
      draft.formData?.listingType === "unit" ? `Room${building ? ` in ${building.title}` : ""}` : draft.formData?.listingType === "building" ? "Building" : "";
    const saved = new Date(draft.updatedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
    return [what, `Last saved ${saved}`].filter(Boolean).join(" · ");
  };

  // Unpublishing a listing just flips isActive to false on the same
  // Property document -- same listing ID, same booking/review history,
  // it just stops showing up in search/booking until republished. The
  // host can still edit and preview it while unpublished.
  const toggleListingStatus = async (listing) => {
    setTogglingId(listing._id);
    try {
      const token = localStorage.getItem("vencome_token");
      const nextIsActive = !listing.isActive;
      const response = await fetch(
        `${import.meta.env.VITE_API_URL}/properties/${listing._id}/status`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ isActive: nextIsActive }),
        }
      );
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Failed to update listing status");
      setListings((current) =>
        current.map((item) =>
          item._id === listing._id ? { ...item, isActive: nextIsActive } : item
        )
      );
    } catch (err) {
      // The server now has real, specific reasons this can fail (still
      // awaiting approval, or was rejected) -- show those instead of a
      // generic message that hides why.
      alert(err.message || "Failed to update listing status. Please try again.");
    } finally {
      setTogglingId(null);
    }
  };

  // isActive alone can't tell a host why their listing isn't live -- it's
  // false for a brand new listing awaiting its first review, a rejected
  // one, or an already-approved one they (or the zero-photos auto-
  // unpublish) simply turned off. moderationStatus disambiguates.
  const getListingStatusInfo = (listing) => {
    // A building with no published room is switched on but hidden from guests.
    if (listing.isActive && listing.listingType === "building" && !((listing.liveRooms ?? listing.unitsAvailable) > 0))
      return { label: "Hidden: no rooms", className: "bg-[#D97706] text-white" };
    if (listing.isActive) return { label: "Live", className: "bg-[#16A34A] text-white" };
    if (listing.moderationStatus === "pending_review")
      return { label: "Pending Review", className: "bg-[#D97706] text-white" };
    if (listing.moderationStatus === "rejected")
      return { label: "Not Approved", className: "bg-[#DC2626] text-white" };
    return { label: "Unpublished", className: "bg-[#6B7280] text-white" };
  };

  useEffect(() => {
    const fetchMyListings = async () => {
      try {
        const token = localStorage.getItem("vencome_token");
        const headers = { Authorization: `Bearer ${token}` };
        const [response, draftsResponse] = await Promise.all([
          fetch(`${import.meta.env.VITE_API_URL}/properties/me`, { headers }),
          fetch(`${import.meta.env.VITE_API_URL}/drafts`, { headers }).catch(() => null),
        ]);

        if (!response.ok) throw new Error("Failed to fetch listings");

        if (draftsResponse?.ok) setDrafts((await draftsResponse.json()).drafts || []);
        else setDraftsFailed(true);

        const data = await response.json();
        setListings(data.properties || []);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchMyListings();
  }, []);

  return (
    <DashboardLayout title="My Listings">
      <div className="mb-7 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h2 className="text-[24px] font-extrabold text-[#0A1628]">My Listings</h2>
          <p className="mt-1 text-[14px] text-[#6B7280]">
            {listings.length} space{listings.length === 1 ? "" : "s"} in your portfolio
            {drafts.length ? `, ${drafts.length} draft${drafts.length === 1 ? "" : "s"} to finish` : ""}
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate("/create-space")}
          className="inline-flex items-center gap-2 rounded-[10px] bg-[#305CDE] px-5 py-3 text-[14px] font-semibold text-white transition hover:bg-[#254FC7]"
        >
          <Plus size={16} />
          <span>Add New Space</span>
        </button>
      </div>

      {draftsFailed ? (
        <p role="alert" className="mb-4 text-[13px] text-[#B45309]">We couldn't load your saved drafts. Refresh the page to try again.</p>
      ) : null}

      {drafts.length > 0 ? (
        <section aria-labelledby="drafts-heading" className="mb-6 rounded-[20px] border border-[#E5E7EB] bg-white px-6 py-6">
          <h3 id="drafts-heading" className="text-[16px] font-bold text-[#0A1628]">Drafts</h3>
          <p className="mt-1 text-[13px] text-[#6B7280]">Guests can't see these yet. Finish and publish one to make it live. Drafts not edited for 30 days are removed, and we email you first.</p>
          <ul className="mt-4 divide-y divide-[#F3F4F6]">
            {drafts.map((draft) => (
              <li key={draft._id} className="flex flex-wrap items-center gap-x-4 gap-y-3 py-4 last:pb-0">
                {draft.coverImage ? (
                  <img src={draft.coverImage} alt="" className="h-16 w-20 shrink-0 rounded-lg object-cover" />
                ) : (
                  <div className="flex h-16 w-20 shrink-0 items-center justify-center rounded-lg bg-[#F8F6F0] text-[#6B7280]">
                    <Building2 size={22} />
                  </div>
                )}
                <div className="min-w-0 flex-1 basis-[160px]">
                  <p className="break-words text-[15px] font-bold text-[#0A1628]">{draft.title || "Untitled space"}</p>
                  <p className="mt-0.5 text-[13px] text-[#6B7280]">{draftSummary(draft)}</p>
                </div>
                <div className="flex items-center gap-3">
                  <a
                    href={`/create-space?draft=${draft._id}`}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#305CDE] px-4 py-2 text-[13px] font-semibold text-white transition hover:bg-[#254FC7]"
                  >
                    <Edit2 size={14} />
                    Continue
                  </a>
                  <button
                    type="button"
                    onClick={() => deleteDraft(draft)}
                    disabled={deletingId === draft._id}
                    className="rounded-lg px-2 py-2 text-[13px] font-medium text-[#DC2626] hover:underline disabled:opacity-60"
                  >
                    {deletingId === draft._id ? "Deleting..." : "Delete"}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {listings.length === 0 && drafts.length > 0 && !error ? null : (
      <div className="rounded-[20px] border border-[#E5E7EB] bg-white px-6 py-6">
        {loading ? (
          <div style={{ textAlign: "center", padding: "60px 0", color: "#6B7280" }}>
            Loading your listings...
          </div>
        ) : error ? (
          <div style={{ textAlign: "center", padding: "60px 0", color: "#EF4444" }}>
            {error}
          </div>
        ) : listings.length === 0 ? (
          <div style={{ textAlign: "center", padding: "60px 0" }}>
            <p style={{ color: "#6B7280", marginBottom: "16px" }}>
              You haven&apos;t listed any spaces yet.
            </p>
            <a
              href="/create-space"
              style={{
                background: "#0A1628",
                color: "#fff",
                padding: "12px 24px",
                borderRadius: "8px",
                textDecoration: "none",
                fontWeight: "600",
              }}
            >
              Add Your First Space
            </a>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            {listings.map((listing) => (
              <div
                key={listing._id}
                className="group overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white transition hover:shadow-[0_8px_28px_rgba(0,0,0,0.1)]"
              >
                <div className="relative h-[180px] overflow-hidden md:h-[200px]">
                  {listing.coverImage ? (
                    <img
                      src={listing.coverImage}
                      alt={listing.title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-[#F8F6F0] text-[#6B7280]">
                      <Building2 size={40} />
                    </div>
                  )}
                  <span
                    className={`absolute left-3 top-3 rounded-full px-3 py-1 text-[11px] font-bold ${
                      getListingStatusInfo(listing).className
                    }`}
                  >
                    {getListingStatusInfo(listing).label}
                  </span>
                </div>

                <div className="px-5 py-[18px]">
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="text-[16px] font-bold text-[#0A1628]">{listing.title}</h3>
                    <p className="text-right text-[14px] font-semibold text-[#305CDE]">
                      {listing.pricing?.hourly
                        ? `\u00A3${listing.pricing.hourly}/hr`
                        : ""}
                    </p>
                  </div>

                  <div className="mt-2 flex items-center gap-1.5 text-[13px] text-[#6B7280]">
                    <MapPin size={12} />
                    <span>{`${listing.location?.city || ""}, ${listing.location?.country || ""}`}</span>
                  </div>

                  {listing.listingType === "building" && !((listing.liveRooms ?? listing.unitsAvailable) > 0) ? (
                    <p className="mt-3 rounded-lg bg-[#FEF3C7] px-3 py-2 text-[12px] font-semibold text-[#92400E]">
                      Add a room to make this building visible.
                    </p>
                  ) : null}

                  <div className="mt-4 border-t border-[#F3F4F6] pt-4">
                    <div className="flex flex-wrap items-center gap-3">
                      <a
                        href={`/edit-space/${listing._id}`}
                        className="inline-flex items-center gap-1.5 rounded-lg border-[1.5px] border-[#E5E7EB] bg-white px-3.5 py-2 text-[13px] font-medium text-[#111827] transition hover:border-[#0A1628]"
                      >
                        <Edit2 size={14} />
                        Edit
                      </a>
                      <a
                        href={`/property/${listing.slug || listing._id}`}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#0A1628] px-3.5 py-2 text-[13px] font-medium text-white transition hover:bg-[#13243f]"
                      >
                        <Eye size={14} />
                        View
                      </a>
                      {listing.isActive || listing.moderationStatus === "approved" ? (
                        <button
                          type="button"
                          onClick={() => toggleListingStatus(listing)}
                          disabled={togglingId === listing._id}
                          className={`inline-flex items-center gap-1.5 rounded-lg border-[1.5px] px-3.5 py-2 text-[13px] font-medium transition disabled:cursor-not-allowed disabled:opacity-60 ${
                            listing.isActive
                              ? "border-[#E5E7EB] text-[#DC2626] hover:border-[#DC2626]"
                              : "border-[#E5E7EB] text-[#16A34A] hover:border-[#16A34A]"
                          }`}
                        >
                          {togglingId === listing._id ? (
                            <Loader2 size={14} className="animate-spin" />
                          ) : null}
                          {listing.isActive ? "Unpublish" : "Republish"}
                        </button>
                      ) : (
                        <span className="text-[13px] text-[#9CA3AF]">
                          {listing.moderationStatus === "rejected"
                            ? "Edit and resubmit for review"
                            : "Awaiting admin approval"}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      )}
    </DashboardLayout>
  );
}
