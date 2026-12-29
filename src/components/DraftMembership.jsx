// The memberships set up on a draft listing, on the wizard's Preview step: what
// members will see, or a way to set one up. They go live when the draft does.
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
  const { plans } = draft;

  return (
    <div className="rounded-2xl border border-[#E5E7EB] p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-[16px] font-bold text-[#0A1628]">Memberships</h3>
        <button type="button" onClick={onEdit} className="min-h-[44px] rounded-lg border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-800">
          {plans.length ? "Add or edit memberships" : "Set up a membership"}
        </button>
      </div>
      {plans.map((plan) => (
        <div key={plan.id} className="mt-4">
          <p className="text-[13px] text-gray-600">
            {plan.active && !plan.problem
              ? "This is what members will see. They can join once your listing is live."
              : "This membership is paused. Nobody can join it when your listing goes live."}
          </p>
          {plan.problem && <p role="alert" className="mt-2 text-sm font-medium text-red-600">Please fix it first: {plan.problem}</p>}
          <MembershipCard offer={plan} className="mt-2" />
        </div>
      ))}
      {plans.length === 0 && (
        <p className="mt-1 text-[13px] text-gray-600">
          Optional. Members pay every month and pick their days. You can offer several, and they go live together with
          your listing.
        </p>
      )}
    </div>
  );
}
