import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Loader2, Repeat } from "lucide-react";
import DashboardLayout from "../layouts/DashboardLayout";
import { amountText } from "../utils/money";
import MembershipCard from "../components/MembershipCard";
import apiFetch from "../utils/apiClient";
import { unitPrice } from "../utils/vatPricing";

const money = (value) => `£${amountText(value)}`;
const MOST_PLANS = 6; // the server's limit too
const NEW = "new"; // stands for the plan being added, which has no id yet
const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const FIELD = "w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-900";
const SECONDARY = "rounded-lg border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-800 disabled:opacity-50";
const LABEL = "mb-1.5 block text-xs font-semibold text-gray-600";

// The form for a saved plan, or sensible starting values taken from the
// listing's own opening days and hours.
const formFrom = (listing, plan) => {
  return {
    name: plan?.name ?? "",
    monthlyPrice: plan?.monthlyPrice ?? "",
    vatStatus: plan?.vatStatus ?? "none",
    daysPerMonth: plan?.daysPerMonth ?? 10,
    weekdays: plan?.weekdays ?? (listing.openDays.length ? listing.openDays : WEEKDAYS.slice(0, 5)),
    openTime: plan?.openTime ?? (listing.openTime || "09:00"),
    closeTime: plan?.closeTime ?? (listing.closeTime || "17:00"),
    places: plan?.places ?? 1,
    minimumMonths: plan?.minimumMonths ?? 1,
    deposit: plan?.deposit || "",
    notes: plan?.notes ?? "",
    active: plan?.active ?? true,
  };
};

const planPath = (listing, plan) =>
  `/memberships/${listing.isDraft ? "draft-plans" : "plans"}/${listing.id}${plan ? `/${plan.id}` : ""}`;

function PlanForm({ listing, plan, onSaved, onCancel }) {
  const [form, setForm] = useState(() => formFrom(listing, plan));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const set = (key) => (event) => setForm((prev) => ({ ...prev, [key]: event.target.value }));
  const toggleDay = (day) =>
    setForm((prev) => ({
      ...prev,
      weekdays: prev.weekdays.includes(day) ? prev.weekdays.filter((d) => d !== day) : [...prev.weekdays, day],
    }));

  const price = Number(form.monthlyPrice) || 0;
  const { netPence, vatPence, grossPence } = unitPrice({ enteredPence: Math.round(price * 100), status: form.vatStatus });
  const preview = {
    ...form,
    monthly: { net: netPence / 100, vat: vatPence / 100, total: grossPence / 100 },
    minimumMonths: Number(form.minimumMonths),
    deposit: Number(form.deposit),
  };

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const res = await apiFetch(planPath(listing, plan), { method: plan ? "PUT" : "POST", body: JSON.stringify(form) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not save the plan.");
      await onSaved();
    } catch (err) {
      setError(err.message || "Could not save the plan.");
      setSaving(false);
    }
  };

  const number = (key, label, extra = {}) => (
    <label className="block">
      <span className={LABEL}>{label}</span>
      <input className={FIELD} type="number" inputMode="decimal" value={form[key]} onChange={set(key)} {...extra} />
    </label>
  );

  return (
    <form onSubmit={save} className="mt-4 space-y-4 border-t border-gray-100 pt-4">
      <label className="block">
        <span className={LABEL}>Name (optional)</span>
        <input className={FIELD} type="text" maxLength={60} placeholder="Part-time" value={form.name} onChange={set("name")} />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        {number("monthlyPrice", "Price per month (£)", { min: 1, step: "0.01", required: true })}
        <label className="block">
          <span className={LABEL}>VAT</span>
          <select className={FIELD} value={form.vatStatus} onChange={set("vatStatus")}>
            <option value="none">I don't charge VAT</option>
            <option value="includes">Price includes VAT (20%)</option>
            <option value="excludes">Add VAT (20%) on top</option>
          </select>
        </label>
        {number("daysPerMonth", "Days a member gets each month", { min: 1, max: 28, required: true })}
        {number("places", "Most members at once", { min: 1, required: true })}
        <label className="block">
          <span className={LABEL}>From</span>
          <input className={FIELD} type="time" value={form.openTime} onChange={set("openTime")} required />
        </label>
        <label className="block">
          <span className={LABEL}>Until</span>
          <input className={FIELD} type="time" value={form.closeTime} onChange={set("closeTime")} required />
        </label>
        {number("minimumMonths", "Minimum months", { min: 1, max: 24, required: true })}
        {number("deposit", "Refundable deposit (£, optional)", { min: 0, step: "0.01" })}
      </div>

      <fieldset>
        <legend className={LABEL}>Days members can pick</legend>
        <div className="flex flex-wrap gap-2">
          {WEEKDAYS.map((day) => {
            const on = form.weekdays.includes(day);
            const closed = listing.openDays.length > 0 && !listing.openDays.includes(day);
            return (
              <button
                key={day}
                type="button"
                aria-pressed={on}
                disabled={closed && !on}
                onClick={() => toggleDay(day)}
                className={`rounded-full border px-3.5 py-2 text-sm font-medium disabled:opacity-40 ${
                  on ? "border-[#2E58EC] bg-[#2E58EC] text-white" : "border-gray-200 bg-white text-gray-700"
                }`}
              >
                {day.slice(0, 3)}
              </button>
            );
          })}
        </div>
      </fieldset>

      <label className="block">
        <span className={LABEL}>Anything members should know (optional)</span>
        <textarea className={FIELD} rows={3} maxLength={1000} value={form.notes} onChange={set("notes")} />
      </label>

      {plan && (
        <label className="flex items-center gap-2 text-sm text-gray-700">
          <input
            type="checkbox"
            checked={form.active}
            onChange={(event) => setForm((prev) => ({ ...prev, active: event.target.checked }))}
          />
          Taking new members
        </label>
      )}

      {price > 0 && (
        <div>
          <p className="text-sm text-gray-600">
            A member pays <strong className="text-gray-900">{money(preview.monthly.total)}</strong> a month. Days they don't use are lost.
          </p>
          <p className="mt-4 text-xs font-semibold text-gray-600">What members will see on your listing</p>
          <MembershipCard offer={preview} className="mt-1.5 max-w-sm" />
        </div>
      )}
      {error && <p role="alert" className="text-sm font-medium text-red-600">{error}</p>}

      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={saving} className="flex items-center gap-2 rounded-lg bg-[#2E58EC] px-5 py-2.5 text-sm font-bold text-white disabled:opacity-60">
          {saving && <Loader2 size={14} className="animate-spin" />}
          Save plan
        </button>
        <button type="button" onClick={onCancel} className="rounded-lg border border-gray-200 px-5 py-2.5 text-sm font-semibold text-gray-700">
          Cancel
        </button>
      </div>
    </form>
  );
}

const shortDay = (key) =>
  new Date(`${key}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const fullDate = (value) => new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

function Members({ members }) {
  if (!members) return null;
  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-4 sm:p-5">
      <h2 className="text-base font-bold text-gray-900">Your members</h2>
      {members.length === 0 ? (
        <p className="mt-2 text-sm text-gray-500">No one has joined yet.</p>
      ) : (
        <ul className="mt-3 flex flex-col divide-y divide-gray-100">
          {members.map((member) => (
            <li key={member.id} className="py-3 first:pt-0 last:pb-0">
              <p className="break-words text-sm font-semibold text-gray-900">
                {member.name} <span className="font-normal text-gray-500">· {member.listing}{member.planName ? ` · ${member.planName}` : ""}</span>
              </p>
              <p className="mt-0.5 text-xs text-gray-500">
                Member since {fullDate(member.since)}
                {member.paidUntil ? ` · paid until ${fullDate(member.paidUntil)}` : ""}
                {member.endsAt ? ` · ends ${fullDate(member.endsAt)}` : ""}
              </p>
              <p className="mt-1.5 text-xs font-semibold text-gray-600">Days picked ahead</p>
              {member.days.length === 0 ? (
                <p className="text-xs text-gray-500">None yet.</p>
              ) : (
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {member.days.map((day) => (
                    <span key={day} className="rounded-md bg-[#EEF2FF] px-2 py-1 text-xs font-semibold text-[#305CDE]">
                      {shortDay(day)}
                    </span>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// One saved plan: what it is, with Edit and Delete.
function PlanRow({ listing, plan, onEdit, onChanged }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const name = plan.name || "Monthly membership";

  const remove = async () => {
    setBusy(true);
    setError("");
    try {
      const res = await apiFetch(planPath(listing, plan), { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not delete it.");
      await onChanged();
    } catch (err) {
      setError(err.message || "Could not delete it.");
      setConfirming(false);
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0 flex-[1_1_220px]">
        <h3 className="break-words text-sm font-semibold text-gray-900">{name}</h3>
        <p className="mt-0.5 text-sm text-gray-600">
          {`${money(plan.monthly.total)} a month · ${plan.daysPerMonth} days · up to ${plan.places} ${plan.places === 1 ? "member" : "members"}${plan.active ? "" : " · paused"}`}
        </p>
        {listing.isDraft && (
          <p className="mt-1 text-xs text-gray-500">
            {plan.active && !plan.problem
              ? "Nobody can join yet. It goes live when you publish this listing."
              : "It will stay paused when you publish this listing."}
          </p>
        )}
        {plan.problem && <p className="mt-1 text-xs font-medium text-red-600">Please fix it: {plan.problem}</p>}
        {error && <p role="alert" className="mt-1 text-xs font-medium text-red-600">{error}</p>}
      </div>
      {confirming ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-gray-700">Delete it?</span>
          <button type="button" disabled={busy} onClick={remove} className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
            Yes, delete
          </button>
          <button type="button" disabled={busy} onClick={() => setConfirming(false)} className={SECONDARY}>Keep it</button>
        </div>
      ) : (
        <div className="flex gap-2">
          <button type="button" onClick={onEdit} aria-label={`Edit ${name}`} className={SECONDARY}>Edit</button>
          <button type="button" onClick={() => setConfirming(true)} aria-label={`Delete ${name}`} className={SECONDARY}>Delete</button>
        </div>
      )}
    </div>
  );
}

// A listing or draft with its plans. `editing` is the id of the plan whose form
// is open, NEW for one being added, or null.
function ListingPlans({ listing, embedded, editing, onEdit, onClose, onChanged }) {
  const { plans } = listing;
  const form = (plan) => (
    <PlanForm
      listing={listing}
      plan={plan}
      onSaved={async () => {
        await onChanged();
        onClose();
      }}
      onCancel={onClose}
    />
  );
  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-4 sm:p-5">
      <h2 className="break-words text-base font-bold text-gray-900">
        {embedded ? "Monthly membership" : listing.title}
        {!embedded && listing.isDraft && (
          <span className="ml-2 inline-block rounded-full bg-gray-200 px-2.5 py-0.5 align-middle text-xs font-bold text-gray-700">Draft</span>
        )}
      </h2>
      {embedded ? (
        <p className="mt-0.5 text-sm text-gray-600">
          Optional. Members pay each month and pick their days, any mix of weekdays. Press Save plan before you leave this page.
        </p>
      ) : (
        listing.building && <p className="text-xs text-gray-500">{listing.building}</p>
      )}
      {plans.length === 0 && <p className="mt-1 text-sm text-gray-600">No membership yet</p>}
      {plans.length > 1 && (
        <p className="mt-1 text-xs text-gray-500">
          These share the space's days, so each person who joins one can leave fewer places on the others.
        </p>
      )}
      {!embedded && listing.isDraft && (
        <Link to={`/create-space?draft=${listing.id}`} className="mt-1 inline-block text-xs font-semibold text-[#2E58EC] hover:underline">
          Continue this draft
        </Link>
      )}

      {plans.length > 0 && (
        <ul className="mt-3 divide-y divide-gray-100 border-t border-gray-100">
          {plans.map((plan) => (
            <li key={plan.id} className="py-3">
              <PlanRow listing={listing} plan={plan} onEdit={() => onEdit(plan.id)} onChanged={onChanged} />
              {editing === plan.id && form(plan)}
            </li>
          ))}
        </ul>
      )}

      {editing === NEW
        ? form(null)
        : plans.length < MOST_PLANS && (
            <button type="button" onClick={() => onEdit(NEW)} className={`mt-3 flex items-center gap-2 ${SECONDARY}`}>
              <Repeat size={14} />
              {plans.length ? "Add another membership" : "Set up a membership"}
            </button>
          )}
    </section>
  );
}

// The same membership setup inside a listing's (or draft's) Pricing section.
// `saves` changes when the draft is saved, to re-read it.
export function ListingMemberships({ listingId, saves }) {
  const [listing, setListing] = useState(null);
  const [editing, setEditing] = useState(null); // a plan id, NEW or null

  const load = useCallback(async () => {
    try {
      const res = await apiFetch("/memberships/listings");
      if (!res.ok) return;
      const data = await res.json();
      const draft = data.drafts.find((d) => d.id === listingId);
      setListing(draft ? { ...draft, isDraft: true } : data.listings.find((l) => l.id === listingId) || null);
    } catch {
      // The rest of the pricing step still works without this.
    }
  }, [listingId]);

  useEffect(() => {
    load();
  }, [load, saves]);

  if (!listing) return null; // not loaded yet, or not the signed-in host's
  return (
    <div className="my-4">
      <ListingPlans
        embedded
        listing={listing}
        editing={editing}
        onEdit={setEditing}
        onClose={() => setEditing(null)}
        onChanged={load}
      />
    </div>
  );
}

export default function HostMemberships() {
  const [listings, setListings] = useState(null);
  const [members, setMembers] = useState(null);
  const [error, setError] = useState("");
  // ?draft=<id>: sent here from that draft's Preview step.
  const [searchParams] = useSearchParams();
  const fromDraft = searchParams.get("draft");
  const [editing, setEditing] = useState(null); // { listing, plan }

  useEffect(() => {
    (async () => {
      try {
        const res = await apiFetch("/memberships/host/members");
        const data = await res.json();
        if (res.ok) setMembers(data.members);
      } catch {
        // The plans below still work without this list.
      }
    })();
  }, []);

  const load = useCallback(async () => {
    setError("");
    try {
      const res = await apiFetch("/memberships/listings");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not load your memberships.");
      setListings([...data.drafts.map((draft) => ({ ...draft, isDraft: true })), ...data.listings]);
      return data;
    } catch (err) {
      setError(err.message || "Could not load your memberships.");
      return null;
    }
  }, []);

  useEffect(() => {
    load().then((data) => {
      const draft = data?.drafts.find((d) => d.id === fromDraft);
      if (draft) setEditing({ listing: draft.id, plan: draft.plans[0]?.id || NEW });
    });
  }, [load, fromDraft]);

  return (
    <DashboardLayout title="Memberships">
      <div className="mx-auto flex max-w-3xl flex-col gap-4">
        <p className="text-sm text-gray-600">
          Offer monthly memberships beside your other prices: members pay each month and pick their days. A picked day is
          closed to hourly and daily bookings.
        </p>

        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        {!listings && !error && (
          <div className="flex justify-center py-16">
            <Loader2 size={32} className="animate-spin" color="#2E58EC" />
          </div>
        )}
        {listings?.length === 0 && (
          <p className="rounded-2xl border border-gray-200 bg-white p-8 text-center text-sm text-gray-500">
            Add a space first, then you can set up a membership for it.
          </p>
        )}

        {listings?.map((listing) => (
          <ListingPlans
            key={listing.id}
            listing={listing}
            editing={editing?.listing === listing.id ? editing.plan : null}
            onEdit={(plan) => setEditing({ listing: listing.id, plan })}
            onClose={() => setEditing(null)}
            onChanged={load}
          />
        ))}

        <Members members={members} />
      </div>
    </DashboardLayout>
  );
}
