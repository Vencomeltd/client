// The monthly memberships a host offers on this space, if any: a choice when
// there are several, what the chosen one includes, the agreement, and the first
// payment. Stripe is only loaded once someone
// actually gets to the card step.
import { lazy, Suspense, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import apiFetch from "../utils/apiClient";
import { amountText } from "../utils/money";
import MembershipCard, { MembershipDetails } from "./MembershipCard";

const PaymentElementForm = lazy(() =>
  import("./PaymentForms").then((module) => ({ default: module.PaymentElementForm })),
);

const money = (value) => `£${amountText(value)}`;
const button = "w-full rounded-lg bg-[#305CDE] px-4 py-3 text-sm font-bold text-white disabled:bg-gray-400";

export default function MembershipOffer({ propertyId }) {
  const navigate = useNavigate();
  const [offers, setOffers] = useState([]);
  const [chosen, setChosen] = useState(null); // a plan id
  const [agreed, setAgreed] = useState(false);
  const [payment, setPayment] = useState(null); // { membershipId, clientSecret, amount }
  const [joined, setJoined] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let current = true;
    setOffers([]);
    setPayment(null);
    setJoined(false);
    setAgreed(false);
    fetch(`${import.meta.env.VITE_API_URL}/memberships/public/${propertyId}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        const found = data?.offers || [];
        if (!current || !found.length) return;
        setOffers(found);
        setChosen((found.find((o) => o.placesLeft > 0) || found[0]).id);
      })
      .catch(() => {}); // no membership box is better than a broken listing
    return () => {
      current = false;
    };
  }, [propertyId]);

  const offer = offers.find((o) => o.id === chosen);
  if (!offer) return null;

  const choose = (id) => {
    setChosen(id);
    setAgreed(false); // each has its own agreement
    setError("");
  };

  const join = async () => {
    if (!localStorage.getItem("vencome_token")) return navigate("/login");
    setBusy(true);
    setError("");
    try {
      const res = await apiFetch(`/memberships/join/${propertyId}`, { method: "POST", body: JSON.stringify({ agreed, planId: offer.id }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not start the membership.");
      setPayment(data);
    } catch (err) {
      setError(err.message || "Could not start the membership.");
    }
    setBusy(false);
  };

  const paid = async () => {
    setJoined(true);
    // The payment webhook does this too; this just saves the member waiting.
    await apiFetch(`/memberships/${payment.membershipId}/confirm`, { method: "POST" }).catch(() => {});
  };

  const full = offer.placesLeft < 1;

  const joining = (
    <>
      {joined ? (
        <p role="status" className="rounded-lg bg-green-50 p-3 text-sm text-green-800">
          You're a member. <Link to="/memberships" className="font-semibold underline">See your membership</Link>
        </p>
      ) : payment ? (
        <Suspense fallback={<p className="text-sm text-gray-500">Loading payment…</p>}>
          <PaymentElementForm
            clientSecret={payment.clientSecret}
            onSuccess={paid}
            payLabel={`Pay ${money(payment.amount)}`}
            consentText={offer.agreement}
          />
        </Suspense>
      ) : full ? (
        <p className="rounded-lg bg-gray-50 p-3 text-sm text-gray-600">No places left at the moment.</p>
      ) : (
        <>
          <label className="mb-3 flex items-start gap-2 text-xs leading-relaxed text-gray-600">
            <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5" />
            <span>I agree: {offer.agreement}</span>
          </label>
          <button type="button" onClick={join} disabled={!agreed || busy} className={button}>
            {busy ? "Starting…" : "Join membership"}
          </button>
        </>
      )}
      {error && <p role="alert" className="mt-2 text-sm text-red-600">{error}</p>}
    </>
  );

  if (offers.length === 1) return <MembershipCard offer={offer}>{joining}</MembershipCard>;

  return (
    <section aria-labelledby="memberships-title" className="mt-4 rounded-2xl border border-gray-200 bg-white p-5">
      <h2 id="memberships-title" className="text-base font-bold text-gray-900">Monthly memberships</h2>
      <fieldset disabled={busy || Boolean(payment)} className="mt-3 mb-4 space-y-2 disabled:opacity-60">
        <legend className="sr-only">Choose a membership</legend>
        {offers.map((o) => (
          <label
            key={o.id}
            className={`flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 text-sm ${
              o.id === chosen ? "border-[#305CDE] bg-[#EEF2FF]" : "border-gray-200"
            }`}
          >
            <input type="radio" name="membership" checked={o.id === chosen} onChange={() => choose(o.id)} />
            <span className="min-w-0 flex-1 break-words font-semibold text-gray-900">
              {o.name || `${o.daysPerMonth} days a month`}
            </span>
            <span className="shrink-0 text-gray-600">{o.placesLeft < 1 ? "Full" : money(o.monthly.total)}</span>
          </label>
        ))}
      </fieldset>
      <MembershipDetails offer={offer} />
      {joining}
    </section>
  );
}
