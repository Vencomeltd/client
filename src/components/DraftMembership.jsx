// The membership set up on a draft listing, on the wizard's Preview step: what
// members will see, or a way to set one up. It goes live when the draft does.
import { useEffect, useState } from "react";
import apiFetch from "../utils/apiClient";
import MembershipCard from "./MembershipCard";

export default function DraftMembership({ draftId, saves, onEdit }) {
  const [draft, setDraft] = useState(null);

  useEffect(() => {
    let current = true;
    apiFetch("/memberships/listings")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => current && setDraft(data?.drafts?.find((d) => d.id === draftId) || null))
      .catch(() => {}); // the rest of the preview still works without this
    return () => {
      current = false;
    };
  }, [draftId, saves]);

  if (!draft) return null;
  const { plan, problem } = draft;

  return (
    <div className="rounded-2xl border border-[#E5E7EB] p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-[16px] font-bold text-[#0A1628]">Membership</h3>
        <button type="button" onClick={onEdit} className="min-h-[44px] rounded-lg border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-800">
          {plan ? "Edit membership" : "Set up a membership"}
        </button>
      </div>
      {plan ? (
        <>
          <p className="mt-1 text-[13px] text-gray-600">
            {plan.active && !problem
              ? "This is what members will see. They can join once your listing is live."
              : "This membership is paused. Nobody can join it when your listing goes live."}
          </p>
          {problem && <p role="alert" className="mt-2 text-sm font-medium text-red-600">Please fix it first: {problem}</p>}
          <MembershipCard offer={plan} />
        </>
      ) : (
        <p className="mt-1 text-[13px] text-gray-600">
          Optional. Members pay every month and pick their days. It goes live together with your listing.
        </p>
      )}
    </div>
  );
}
