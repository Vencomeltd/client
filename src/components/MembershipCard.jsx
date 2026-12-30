// What a membership includes, as members see it on a listing. Also the host's
// preview of it, before anyone can join.
import { useId } from "react";
import { amountText } from "../utils/money";

const money = (value) => `£${amountText(value)}`;

export default function MembershipCard({ offer, className = "mt-4", children }) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className={`${className} rounded-2xl border border-gray-200 bg-white p-5`}>
      <h2 id={headingId} className="break-words text-base font-bold text-gray-900">{offer.name || "Monthly membership"}</h2>
      <MembershipDetails offer={offer} />
      {children}
    </section>
  );
}

export function MembershipDetails({ offer }) {
  const days = offer.weekdays.map((day) => day.slice(0, 3)).join(", ");
  return (
    <>
      <p className="mt-1 text-2xl font-extrabold text-gray-900">
        {money(offer.monthly.total)} <span className="text-sm font-medium text-gray-500">a month</span>
      </p>
      {offer.monthly.vat > 0 && <p className="text-xs text-gray-500">Includes {money(offer.monthly.vat)} VAT</p>}
      <ul className="my-3 space-y-1 text-sm text-gray-700">
        <li>{offer.daysPerMonth} days a month, picked by you</li>
        <li>{days} · {offer.openTime} to {offer.closeTime}</li>
        {offer.minimumMonths > 1 && <li>Minimum {offer.minimumMonths} months</li>}
        {offer.deposit > 0 && <li>{money(offer.deposit)} refundable deposit</li>}
        {offer.notes && <li className="whitespace-pre-line break-words text-gray-500">{offer.notes}</li>}
      </ul>
    </>
  );
}
