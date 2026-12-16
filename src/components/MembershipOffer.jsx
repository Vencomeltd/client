// The monthly membership a host offers on this space, if any: what it includes,
// the agreement, and the first payment. Stripe is only loaded once someone
// actually gets to the card step.
import { lazy, Suspense, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import apiFetch from "../utils/apiClient";
import { amountText } from "../utils/money";

const PaymentElementForm = lazy(() =>
  import("./PaymentForms").then((module) => ({ default: module.PaymentElementForm })),
);

const money = (value) => `£${amountText(value)}`;
const button = "w-full rounded-lg bg-[#305CDE] px-4 py-3 text-sm font-bold text-white disabled:bg-gray-400";

export default function MembershipOffer({ propertyId }) {
  const navigate = useNavigate();
  const [offer, setOffer] = useState(null);
  const [agreed, setAgreed] = useState(false);
  const [payment, setPayment] = useState(null); // { membershipId, clientSecret, amount }
  const [joined, setJoined] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let current = true;
    setOffer(null);
    setPayment(null);
    setJoined(false);
    setAgreed(false);
    fetch(`${import.meta.env.VITE_API_URL}/memberships/public/${propertyId}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => current && setOffer(data?.offer || null))
      .catch(() => {}); // no membership box is better than a broken listing
    return () => {
      current = false;
    };
  }, [propertyId]);

  if (!offer) return null;

  const join = async () => {
    if (!localStorage.getItem("vencome_token")) return navigate("/login");
    setBusy(true);
    setError("");
    try {
      const res = await apiFetch(`/memberships/join/${propertyId}`, { method: "POST", body: JSON.stringify({ agreed }) });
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
  const days = offer.weekdays.map((day) => day.slice(0, 3)).join(", ");

  return (
    <section aria-labelledby="membership-heading" className="mt-4 rounded-2xl border border-gray-200 bg-white p-5">
      <h2 id="membership-heading" className="text-base font-bold text-gray-900">Monthly membership</h2>
      <p className="mt-1 text-2xl font-extrabold text-gray-900">
        {money(offer.monthly.total)} <span className="text-sm font-medium text-gray-500">a month</span>
      </p>
      {offer.monthly.vat > 0 && <p className="text-xs text-gray-500">Includes {money(offer.monthly.vat)} VAT</p>}
      <ul className="my-3 space-y-1 text-sm text-gray-700">
        <li>{offer.daysPerMonth} days a month, picked by you</li>
        <li>{days} · {offer.openTime} to {offer.closeTime}</li>
        {offer.minimumMonths > 1 && <li>Minimum {offer.minimumMonths} months</li>}
        {offer.deposit > 0 && <li>{money(offer.deposit)} refundable deposit</li>}
        {offer.notes && <li className="whitespace-pre-line text-gray-500">{offer.notes}</li>}
      </ul>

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
    </section>
  );
}
