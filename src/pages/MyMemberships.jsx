import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import DashboardLayout from "../layouts/DashboardLayout";
import apiFetch from "../utils/apiClient";
import { amountText } from "../utils/money";

const PaymentElementForm = lazy(() =>
  import("../components/PaymentForms").then((module) => ({ default: module.PaymentElementForm })),
);

const money = (value) => `£${amountText(value)}`;
const date = (value) => new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
const secondary = "rounded-lg border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-800 disabled:opacity-50";

const statusLine = (m) => {
  if (m.status === "ended") return `Ended ${date(m.endedAt)}`;
  if (m.paymentFailed) return "Your last payment didn't go through";
  if (m.endsAt) return `Cancelled. Ends ${date(m.endsAt)}`;
  return m.paidUntil ? `Active. Paid until ${date(m.paidUntil)}` : "Active";
};

export default function MyMemberships() {
  const [memberships, setMemberships] = useState(null);
  const [error, setError] = useState("");
  const [confirming, setConfirming] = useState(null);
  const [payment, setPayment] = useState(null); // { id, clientSecret, amount }
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await apiFetch("/memberships/mine");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not load your memberships.");
      setMemberships(data.memberships);
    } catch (err) {
      setError(err.message || "Could not load your memberships.");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const post = async (path) => {
    setBusy(true);
    setError("");
    try {
      const res = await apiFetch(path, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Something went wrong.");
      return data;
    } catch (err) {
      setError(err.message || "Something went wrong.");
      return null;
    } finally {
      setBusy(false);
    }
  };

  const cancel = async (id) => {
    if (await post(`/memberships/${id}/cancel`)) await load();
    setConfirming(null);
  };

  const startPayment = async (id) => {
    const data = await post(`/memberships/${id}/card`);
    if (data) setPayment({ id, ...data });
  };

  const paid = async () => {
    await post(`/memberships/${payment.id}/confirm`);
    setPayment(null);
    await load();
  };

  return (
    <DashboardLayout title="My Memberships">
      <div className="mx-auto flex max-w-3xl flex-col gap-4">
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        {!memberships && !error && (
          <div className="flex justify-center py-16">
            <Loader2 size={32} className="animate-spin" color="#2E58EC" />
          </div>
        )}
        {memberships?.length === 0 && (
          <p className="rounded-2xl border border-gray-200 bg-white p-8 text-center text-sm text-gray-500">
            You haven't joined a membership yet. Spaces that offer one show it on their page.
          </p>
        )}

        {memberships?.map((m) => (
          <section key={m.id} className="rounded-2xl border border-gray-200 bg-white p-4 sm:p-5">
            <h2 className="break-words text-base font-bold text-gray-900">{m.spaceName}</h2>
            <p className="mt-1 text-sm text-gray-600">{money(m.monthly)} a month · {m.daysPerMonth} days a month</p>
            <p className={`mt-1 text-sm ${m.paymentFailed ? "font-semibold text-red-600" : "text-gray-500"}`}>{statusLine(m)}</p>

            {m.status === "active" && (
              <div className="mt-3 flex flex-wrap items-center gap-3">
                {m.paymentFailed && payment?.id !== m.id && (
                  <button type="button" disabled={busy} onClick={() => startPayment(m.id)} className={secondary}>
                    Pay with another card
                  </button>
                )}
                {!m.endsAt && confirming !== m.id && (
                  <button type="button" onClick={() => setConfirming(m.id)} className={secondary}>Cancel membership</button>
                )}
              </div>
            )}

            {confirming === m.id && (
              <div className="mt-3 rounded-lg bg-gray-50 p-3">
                <p className="text-sm text-gray-700">
                  Your membership stays until {date(m.earliestEnd)}, then ends. No more payments are taken after that.
                </p>
                <div className="mt-2 flex flex-wrap gap-3">
                  <button type="button" disabled={busy} onClick={() => cancel(m.id)} className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
                    Yes, cancel
                  </button>
                  <button type="button" onClick={() => setConfirming(null)} className={secondary}>Keep it</button>
                </div>
              </div>
            )}

            {payment?.id === m.id && (
              <Suspense fallback={<p className="mt-3 text-sm text-gray-500">Loading payment…</p>}>
                <PaymentElementForm clientSecret={payment.clientSecret} onSuccess={paid} payLabel={`Pay ${money(payment.amount)}`} />
              </Suspense>
            )}
          </section>
        ))}
      </div>
    </DashboardLayout>
  );
}
