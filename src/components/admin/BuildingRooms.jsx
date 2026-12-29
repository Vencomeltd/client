import { useEffect, useState } from "react";
import { getAdminToken } from "../../utils/adminSession";
import { unitAvailability, unitPriceDisplay } from "../../utils/buildingListing";

// The rooms of one building in the admin panel: published, inactive and still
// in draft. Used under a building's row in Listings and in its edit window.

const PILL = {
  Active: "bg-[#DCFCE7] text-[#166534]",
  Inactive: "bg-[#E5E7EB] text-[#374151]",
  "Pending review": "bg-[#FEF3C7] text-[#92400E]",
  Draft: "bg-[#DBEAFE] text-[#1E40AF]",
};

const roomStatus = (room) =>
  room.isActive ? "Active" : room.moderationStatus === "pending_review" ? "Pending review" : "Inactive";

const actionClass = "whitespace-nowrap rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-[12px] font-medium text-[#111827] hover:border-[#0A1628]";

export default function BuildingRooms({ building, onEditRoom, onOpenDraft, version = 0 }) {
  const [state, setState] = useState({ loading: true, rooms: [], drafts: [], error: "" });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/properties/${building._id}/rooms`, {
          headers: { Authorization: `Bearer ${getAdminToken()}` },
        });
        const data = await res.json();
        if (!res.ok) throw new Error();
        if (!cancelled) setState({ loading: false, rooms: data.rooms || [], drafts: data.drafts || [], error: "" });
      } catch {
        if (!cancelled) setState({ loading: false, rooms: [], drafts: [], error: "Couldn't load the rooms. Close this and open it again." });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [building._id, version]);

  const { loading, rooms, drafts, error } = state;
  const hostId = building.host?._id || building.host;
  const hostName = building.host?.displayName || [building.host?.firstName, building.host?.lastName].filter(Boolean).join(" ") || "the host";
  const rows = [
    ...rooms.map((room) => {
      const price = unitPriceDisplay(room);
      const availability = unitAvailability(room.unitDetails);
      return {
        id: room._id,
        name: room.unitDetails?.label || room.title,
        detail: [`${price.price}${price.suffix || ""}`, availability.label].filter(Boolean).join(" · "),
        status: roomStatus(room),
        action: "Edit",
        onClick: () => onEditRoom(room._id),
      };
    }),
    ...drafts.map((draft) => ({
      id: draft._id,
      name: draft.title || "Untitled room",
      detail: "Not published yet",
      status: "Draft",
      action: "Open draft",
      onClick: () => onOpenDraft(draft._id),
    })),
  ];

  if (loading) return <p className="py-2 text-[13px] text-[#6B7280]">Loading rooms...</p>;
  if (error) return <p role="alert" className="py-2 text-[13px] text-[#DC2626]">{error}</p>;

  return (
    <div>
      {rows.length === 0 ? <p className="py-2 text-[13px] text-[#6B7280]">No rooms yet. Guests can't see a building until it has a room.</p> : null}
      <ul className="divide-y divide-[#E5E7EB]">
        {rows.map((row) => (
          <li key={row.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2.5">
            <div className="min-w-0 flex-1 basis-[180px]">
              <p className="break-words text-[13px] font-semibold text-[#0A1628]">{row.name}</p>
              <p className="text-[12px] text-[#6B7280]">{row.detail}</p>
            </div>
            <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${PILL[row.status]}`}>{row.status}</span>
            <button type="button" onClick={row.onClick} aria-label={`${row.action}: ${row.name}`} className={actionClass}>
              {row.action}
            </button>
          </li>
        ))}
      </ul>
      {hostId ? (
        <a
          href={`/create-space?building=${building._id}&forHost=${hostId}&hostName=${encodeURIComponent(hostName)}`}
          className="mt-2 inline-block text-[13px] font-semibold text-[#305CDE] hover:underline"
        >
          + Add a room
        </a>
      ) : null}
    </div>
  );
}
