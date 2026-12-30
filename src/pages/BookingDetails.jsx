// import { useEffect, useState, useCallback } from "react";
// import { useParams, useNavigate } from "react-router-dom";
// import { apiFetch } from "../utils/api";
// import VencomeLoader from "../components/Loader";

// const STATUS_CONFIG = {
//   confirmed: {
//     label: "Confirmed",
//     classes: "bg-emerald-50 text-emerald-700 border border-emerald-200",
//     dot: "bg-emerald-500",
//   },
//   pending: {
//     label: "Pending",
//     classes: "bg-amber-50 text-amber-700 border border-amber-200",
//     dot: "bg-amber-400",
//   },
//   cancelled: {
//     label: "Cancelled",
//     classes: "bg-red-50 text-red-600 border border-red-200",
//     dot: "bg-red-500",
//   },
// };

// function ConfirmModal({
//   title,
//   message,
//   confirmLabel,
//   confirmClass,
//   onConfirm,
//   onCancel,
//   loading,
// }) {
//   return (
//     <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm">
//       <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm mx-4 p-8">
//         <div className="text-4xl text-center mb-4">
//           {confirmClass?.includes("red") ? "Warning" : "Confirm"}
//         </div>
//         <h3 className="text-xl font-semibold text-slate-900 text-center mb-2">
//           {title}
//         </h3>
//         <p className="text-sm text-slate-500 text-center leading-relaxed mb-8">
//           {message}
//         </p>
//         <div className="flex gap-3">
//           <button
//             onClick={onCancel}
//             disabled={loading}
//             className="flex-1 py-2.5 rounded-xl border border-slate-200 text-slate-600 text-sm font-semibold hover:bg-slate-50 transition disabled:opacity-50 cursor-pointer"
//           >
//             Go Back
//           </button>
//           <button
//             onClick={onConfirm}
//             disabled={loading}
//             className={`flex-1 py-2.5 rounded-xl text-white text-sm font-semibold transition disabled:opacity-50 cursor-pointer ${confirmClass}`}
//           >
//             {loading ? "Processing…" : confirmLabel}
//           </button>
//         </div>
//       </div>
//     </div>
//   );
// }

// function InfoRow({ label, value }) {
//   return (
//     <div className="flex justify-between items-center py-3 border-b border-slate-50 last:border-0">
//       <span className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">
//         {label}
//       </span>
//       <span className="text-sm text-slate-800 font-medium">{value || "—"}</span>
//     </div>
//   );
// }

// export default function BookingDetails() {
//   const { id } = useParams();
//   const navigate = useNavigate();
//   const [booking, setBooking] = useState(null);
//   const [property, setProperty] = useState(null);
//   const [guest, setGuest] = useState(null);
//   const [loading, setLoading] = useState(true);
//   const [modal, setModal] = useState(null);
//   const [actionLoading, setActionLoading] = useState(false);
//   const [toast, setToast] = useState(null);

//   useEffect(() => {
//     const fetchBooking = async () => {
//       try {
//         const data = await apiFetch({
//           endpoint: `/bookings/${id}`,
//           method: "GET",
//           cacheable: true,
//         });
//         if (data.status === 401) {
//           navigate("/login");
//           return;
//         }
//         setBooking(data);

//         // Both property and guest are raw ObjectId strings — fetch in parallel
//         const propertyId =
//           typeof data.property === "object" ? data.property._id : data.property;
//         const guestId =
//           typeof data.guest === "object" ? data.guest._id : data.guest;

//         const [propertyData, guestData] = await Promise.allSettled([
//           propertyId
//             ? apiFetch({
//                 endpoint: `/properties/${propertyId}`,
//                 method: "GET",
//                 cacheable: true,
//               })
//             : null,
//           guestId
//             ? apiFetch({
//                 endpoint: `/profile/${guestId}`,
//                 method: "GET",
//                 cacheable: true,
//               })
//             : null,
//         ]);

//         if (propertyData.status === "fulfilled" && propertyData.value)
//           setProperty(propertyData.value.property);
//         if (guestData.status === "fulfilled" && guestData.value)
//           setGuest(guestData.value);
//       } catch (err) {
//         console.error(err);
//       } finally {
//         setLoading(false);
//       }
//     };
//     fetchBooking();
//   }, [id]);

//   const showToast = (message, type = "success") => {
//     setToast({ message, type });
//     setTimeout(() => setToast(null), 4000);
//   };

//   const handleAccept = useCallback(async () => {
//     setActionLoading(true);
//     try {
//       await apiFetch({
//         endpoint: `/bookings/${id}/status`,
//         method: "PUT",
//         body: { status: "confirmed" },
//       });
//       setBooking((prev) => ({ ...prev, status: "confirmed" }));
//       setModal(null);
//       showToast("Booking confirmed successfully.");
//     } catch {
//       showToast("Failed to confirm booking.", "error");
//     } finally {
//       setActionLoading(false);
//     }
//   }, [id]);

//   const handleCancel = useCallback(async () => {
//     setActionLoading(true);
//     try {
//       await apiFetch({ endpoint: `/bookings/${id}/cancel`, method: "DELETE" });
//       setBooking((prev) => ({ ...prev, status: "cancelled" }));
//       setModal(null);
//       showToast("Booking cancelled.");
//     } catch {
//       showToast("Failed to cancel booking.", "error");
//     } finally {
//       setActionLoading(false);
//     }
//   }, [id]);

//   if (loading) return <VencomeLoader />;
//   if (!booking)
//     return <div className="p-8 text-slate-400">Booking not found.</div>;

//   const { checkIn, checkOut, totalPrice, status, guests } = booking;
//   const nights =
//     booking.totalNights ??
//     Math.round((new Date(checkOut) - new Date(checkIn)) / 86400000);
//   const statusCfg = STATUS_CONFIG[status] || STATUS_CONFIG.pending;
//   const canAccept = status === "pending";
//   const canCancel = status !== "cancelled";
//   const initials = `${guest?.firstName?.[0] || ""}${
//     guest?.lastName?.[0] || ""
//   }`;

//   return (
//     <div className="min-h-screen bg-slate-50">
//       {/* Toast */}
//       {toast && (
//         <div
//           className={`fixed top-5 right-5 z-50 flex items-center gap-3 px-5 py-3.5 rounded-2xl shadow-xl text-white text-sm font-medium ${
//             toast.type === "error" ? "bg-red-600" : "bg-slate-900"
//           }`}
//         >
//           <span>{toast.type === "error" ? "Error" : "Success"}</span>
//           {toast.message}
//         </div>
//       )}

//       {/* Modals */}
//       {modal === "accept" && (
//         <ConfirmModal
//           title="Confirm this booking?"
//           message="The guest will be notified and the booking status will update to Confirmed."
//           confirmLabel="Yes, Confirm"
//           confirmClass="bg-emerald-600 hover:bg-emerald-700"
//           onConfirm={handleAccept}
//           onCancel={() => setModal(null)}
//           loading={actionLoading}
//         />
//       )}
//       {modal === "cancel" && (
//         <ConfirmModal
//           title="Cancel this booking?"
//           message="This may trigger a refund based on your cancellation policy. This cannot be undone."
//           confirmLabel="Yes, Cancel"
//           confirmClass="bg-red-600 hover:bg-red-700"
//           onConfirm={handleCancel}
//           onCancel={() => setModal(null)}
//           loading={actionLoading}
//         />
//       )}

//       {/* Dark header */}
//       <div className="bg-primary px-6 pt-6 pb-10 lg:px-10">
//         <button
//           onClick={() => navigate(-1)}
//           className="text-slate-200 hover:text-slate-400 text-sm font-medium mb-6 flex items-center gap-1.5 transition cursor-pointer"
//         >
//           ← Back
//         </button>
//         <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 max-w-5xl">
//           <div>
//             <p className="text-[11px] font-bold tracking-widest text-slate-200 uppercase mb-1.5">
//               Booking #{id?.slice(-6).toUpperCase()}
//             </p>
//             <h1 className="text-2xl lg:text-3xl font-bold text-white leading-tight">
//               {property?.name || "Property Booking"}
//             </h1>
//             <p className="text-slate-200 text-sm mt-1">
//               {property?.address ||
//                 property?.location?.address ||
//                 "Address on file"}
//             </p>
//           </div>
//           <div
//             className={`flex items-center gap-2 px-4 py-2 rounded-full text-xs font-bold tracking-widest uppercase self-start shrink-0 ${statusCfg.classes}`}
//           >
//             <span className={`w-1.5 h-1.5 rounded-full ${statusCfg.dot}`} />
//             {statusCfg.label}
//           </div>
//         </div>
//       </div>

//       {/* Body */}
//       <div className="max-w-5xl mx-auto px-4 lg:px-8 -mt-4 pb-6">
//         <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
//           {/* Left — spans 2 cols */}
//           <div className="lg:col-span-2 flex flex-col gap-5">
//             {/* Property card */}
//             {property && (
//               <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
//                 {property.images?.[0] && (
//                   <img
//                     src={property.images[0]}
//                     alt={property.name}
//                     className="w-full h-44 object-cover"
//                   />
//                 )}
//                 <div className="p-6">
//                   <p className="text-[10px] font-bold tracking-widest text-slate-400 uppercase mb-3">
//                     Property
//                   </p>
//                   <p className="font-semibold text-slate-900 text-sm">
//                     {property.name}
//                   </p>
//                   <p className="text-slate-400 text-xs mt-1">
//                     {property.address ||
//                       property.location?.address ||
//                       property.location?.city ||
//                       "—"}
//                   </p>
//                   <div className="border-t border-slate-100 mt-4 pt-1">
//                     {property.category && (
//                       <InfoRow
//                         label="Category"
//                         value={property.category?.name ?? property.category}
//                       />
//                     )}
//                     {property.subcategory && (
//                       <InfoRow
//                         label="Type"
//                         value={
//                           property.subcategory?.name ?? property.subcategory
//                         }
//                       />
//                     )}
//                     {property.pricePerNight && (
//                       <InfoRow
//                         label="Price / night"
//                         value={`€${property.pricePerNight}`}
//                       />
//                     )}
//                   </div>
//                 </div>
//               </div>
//             )}

//             {/* Guest card */}
//             <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
//               <p className="text-[10px] font-bold tracking-widest text-slate-400 uppercase mb-5">
//                 Guest
//               </p>
//               <div className="flex items-center gap-4 mb-5">
//                 <div className="w-11 h-11 rounded-full bg-slate-900 text-white flex items-center justify-center text-sm font-bold shrink-0">
//                   {initials || "?"}
//                 </div>
//                 <div>
//                   <p className="font-semibold text-slate-900 text-sm">
//                     {guest?.firstName} {guest?.lastName}
//                   </p>
//                   <p className="text-slate-400 text-xs mt-0.5">
//                     {guest?.email}
//                   </p>
//                 </div>
//               </div>
//               <div className="border-t border-slate-100 pt-1">
//                 <InfoRow label="Phone" value={guest?.phoneNumber} />
//                 <InfoRow label="Guests" value={guests} />
//               </div>
//             </div>

//             {/* Stay card */}
//             <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
//               <p className="text-[10px] font-bold tracking-widest text-slate-400 uppercase mb-5">
//                 Stay Details
//               </p>
//               <div className="grid grid-cols-2 gap-3 mb-5">
//                 <div className="bg-slate-50 rounded-xl p-4">
//                   <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">
//                     Check-in
//                   </p>
//                   <p className="text-sm font-semibold text-slate-800">
//                     {new Date(checkIn).toLocaleDateString("en-GB", {
//                       day: "numeric",
//                       month: "short",
//                       year: "numeric",
//                     })}
//                   </p>
//                 </div>
//                 <div className="bg-slate-50 rounded-xl p-4">
//                   <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">
//                     Check-out
//                   </p>
//                   <p className="text-sm font-semibold text-slate-800">
//                     {new Date(checkOut).toLocaleDateString("en-GB", {
//                       day: "numeric",
//                       month: "short",
//                       year: "numeric",
//                     })}
//                   </p>
//                 </div>
//               </div>
//               <div className="border-t border-slate-100 pt-1">
//                 <InfoRow
//                   label="Duration"
//                   value={`${nights} night${nights !== 1 ? "s" : ""}`}
//                 />
//               </div>
//             </div>
//           </div>

//           {/* Sidebar */}
//           <div className="flex flex-col gap-5">
//             {/* Payment */}
//             <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
//               <p className="text-[10px] font-bold tracking-widest text-slate-400 uppercase mb-5">
//                 Payment
//               </p>
//               <p className="text-4xl font-bold text-slate-900 leading-none tracking-tight">
//                 €{totalPrice?.toLocaleString()}
//               </p>
//               <p className="text-slate-400 text-xs font-medium mt-2">
//                 Total charged
//               </p>
//               {nights > 0 && (
//                 <p className="text-slate-300 text-xs mt-1">
//                   ≈ €{Math.round(totalPrice / nights)} / night
//                 </p>
//               )}
//             </div>

//             {/* Actions */}
//             <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
//               <p className="text-[10px] font-bold tracking-widest text-slate-400 uppercase mb-5">
//                 Actions
//               </p>
//               <div className="flex flex-col gap-3">
//                 {canAccept && (
//                   <button
//                     onClick={() => setModal("accept")}
//                     className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white text-sm font-semibold transition cursor-pointer"
//                   >
//                     Accept Booking
//                   </button>
//                 )}
//                 {canCancel && (
//                   <button
//                     onClick={() => setModal("cancel")}
//                     className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-red-200 hover:bg-red-50 active:scale-95 text-red-600 text-sm font-semibold transition cursor-pointer"
//                   >
//                     ✕ Cancel Booking
//                   </button>
//                 )}
//                 <button
//                   onClick={() =>
//                     navigate(`/messages?guest=${guest?._id}&booking=${id}`)
//                   }
//                   className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 active:scale-95 text-slate-700 text-sm font-semibold transition cursor-pointer"
//                 >
//                   ✉ Message Guest
//                 </button>
//               </div>
//             </div>
//           </div>
//         </div>
//       </div>
//     </div>
//   );
// }

import { downloadPrivateFile } from "../utils/privateFile";
import { useEffect, useState, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { apiFetch } from "../utils/api";
import VencomeLoader from "../components/Loader";
import SignaturePad from "../components/SignaturePad";
import DepositV2Panel from "../components/DepositV2Panel";
import LeasePanel from "../components/LeasePanel";
import { GuestQualifications } from "../components/Qualifications";
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowLeft,
  Check,
  CheckCircle2,
  FileText,
  FolderOpen,
  MessageSquare,
  Printer,
  X,
} from "lucide-react";
import { hostPublicName } from "../utils/hostName";
import { amountText } from "../utils/money";

const STATUS_CONFIG = {
  confirmed: {
    label: "Confirmed",
    classes: "bg-emerald-50 text-emerald-700 border border-emerald-200",
    dot: "bg-emerald-500",
  },
  pending: {
    label: "Pending",
    classes: "bg-amber-50 text-amber-700 border border-amber-200",
    dot: "bg-amber-400",
  },
  cancelled: {
    label: "Cancelled",
    classes: "bg-red-50 text-red-600 border border-red-200",
    dot: "bg-red-500",
  },
};

function ConfirmModal({
  title,
  message,
  confirmLabel,
  confirmClass,
  onConfirm,
  onCancel,
  loading,
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm mx-4 p-8">
        <div className="mb-4 flex justify-center">
          {confirmClass?.includes("red") ? (
            <AlertTriangle size={36} className="text-amber-500" />
          ) : (
            <CheckCircle2 size={36} className="text-emerald-600" />
          )}
        </div>
        <h3 className="text-xl font-semibold text-slate-900 text-center mb-2">
          {title}
        </h3>
        <p className="text-sm text-slate-500 text-center leading-relaxed mb-8">
          {message}
        </p>
        <div className="flex gap-3">
          <button
            onClick={onCancel}
            disabled={loading}
            className="flex-1 py-2.5 rounded-xl border border-slate-200 text-slate-600 text-sm font-semibold hover:bg-slate-50 transition disabled:opacity-50 cursor-pointer"
          >
            Go Back
          </button>
          <button
            onClick={onConfirm}
            disabled={loading}
            className={`flex-1 py-2.5 rounded-xl text-white text-sm font-semibold transition disabled:opacity-50 cursor-pointer ${confirmClass}`}
          >
            {loading ? "Processing…" : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

const DISPUTE_REASONS = [
  { value: "not_as_described", label: "Space wasn't as described" },
  { value: "no_show", label: "Host/guest didn't show up" },
  { value: "property_damage", label: "Property damage" },
  { value: "payment_issue", label: "Payment or charge issue" },
  { value: "other", label: "Other" },
];

function DisputeModal({ onSubmit, onCancel, loading }) {
  const [reason, setReason] = useState(DISPUTE_REASONS[0].value);
  const [description, setDescription] = useState("");

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm px-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-8">
        <div className="mb-4 flex justify-center">
          <AlertTriangle size={36} className="text-amber-500" />
        </div>
        <h3 className="text-xl font-semibold text-slate-900 text-center mb-2">
          Raise a dispute
        </h3>
        <p className="text-sm text-slate-500 text-center leading-relaxed mb-6">
          Tell us what went wrong. Our team will review this booking and get back to you —
          any pending payout on it is paused until then.
        </p>

        <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide mb-1.5">
          Reason
        </label>
        <select
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          className="w-full mb-4 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-slate-400"
        >
          {DISPUTE_REASONS.map((opt) => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>

        <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide mb-1.5">
          Details
        </label>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={4}
          maxLength={1000}
          placeholder="Explain what happened..."
          className="w-full mb-6 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 outline-none resize-none focus:border-slate-400"
        />

        <div className="flex gap-3">
          <button
            onClick={onCancel}
            disabled={loading}
            className="flex-1 py-2.5 rounded-xl border border-slate-200 text-slate-600 text-sm font-semibold hover:bg-slate-50 transition disabled:opacity-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            onClick={() => onSubmit({ reason, description })}
            disabled={loading || !description.trim()}
            className="flex-1 py-2.5 rounded-xl text-white text-sm font-semibold transition disabled:opacity-50 cursor-pointer bg-red-600 hover:bg-red-700"
          >
            {loading ? "Submitting…" : "Submit Dispute"}
          </button>
        </div>
      </div>
    </div>
  );
}

function DepositClaimModal({ onSubmit, onCancel, loading, depositAmount }) {
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");

  const handlePhotoSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadError("");
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch(`${import.meta.env.VITE_API_URL}/upload`, {
        method: "POST",
        headers: { Authorization: `Bearer ${localStorage.getItem("vencome_token")}` },
        body: formData,
      });
      const data = await res.json();
      if (!res.ok || !data.url) throw new Error(data.error || "Upload failed");
      setPhotoUrl(data.url);
    } catch {
      setUploadError("Failed to upload photo. Try again.");
    } finally {
      setUploading(false);
    }
  };

  const numericAmount = parseFloat(amount);
  const canSubmit = numericAmount > 0 && numericAmount <= depositAmount && reason.trim() && photoUrl;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm px-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-8">
        <div className="mb-4 flex justify-center">
          <AlertTriangle size={36} className="text-amber-500" />
        </div>
        <h3 className="text-xl font-semibold text-slate-900 text-center mb-2">
          File a damage claim
        </h3>
        <p className="text-sm text-slate-500 text-center leading-relaxed mb-6">
          The guest has 48 hours to dispute this. If they don't, the claimed amount settles
          automatically and any remainder refunds to them.
        </p>

        <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide mb-1.5">
          Claim amount (£, up to £{depositAmount})
        </label>
        <input
          type="number"
          min="0"
          max={depositAmount}
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="e.g. 50"
          className="w-full mb-4 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-slate-400"
        />

        <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide mb-1.5">
          Reason
        </label>
        <textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          rows={3}
          maxLength={1000}
          placeholder="What was damaged, and how much it cost to repair/replace..."
          className="w-full mb-4 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 outline-none resize-none focus:border-slate-400"
        />

        <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide mb-1.5">
          Photo evidence
        </label>
        <input type="file" accept="image/*" onChange={handlePhotoSelect} disabled={uploading} className="w-full mb-1 text-sm" />
        {uploading && <p className="text-xs text-slate-400 mb-4">Uploading…</p>}
        {uploadError && <p className="text-xs text-red-500 mb-4">{uploadError}</p>}
        {photoUrl && !uploading && (
          <img src={photoUrl} alt="Claim evidence" className="w-full h-32 object-cover rounded-lg mb-4" />
        )}
        {!photoUrl && !uploading && <div className="mb-4" />}

        <div className="flex gap-3">
          <button
            onClick={onCancel}
            disabled={loading}
            className="flex-1 py-2.5 rounded-xl border border-slate-200 text-slate-600 text-sm font-semibold hover:bg-slate-50 transition disabled:opacity-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            onClick={() => onSubmit({ amount: numericAmount, reason: reason.trim(), photoUrls: [photoUrl] })}
            disabled={loading || !canSubmit}
            className="flex-1 py-2.5 rounded-xl text-white text-sm font-semibold transition disabled:opacity-50 cursor-pointer bg-amber-600 hover:bg-amber-700"
          >
            {loading ? "Filing…" : "File Claim"}
          </button>
        </div>
      </div>
    </div>
  );
}

function LeaseSignModal({
  onClose,
  loading,
  isHost,
  bookingId,
  leaseUrl,
  leaseSignedAt,
  signedIp,
  onLeaseSign,
  onLeaseUpload,
}) {
  const [signed, setSigned] = useState(false);
  const [signatureValue, setSignatureValue] = useState({
    type: "drawn",
    dataUrl: null,
    typedName: null,
  });
  const [printingOrDownloading, setPrintingOrDownloading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [leaseFile, setLeaseFile] = useState(null);

  const signatureProvided =
    (signatureValue.type === "drawn" && Boolean(signatureValue.dataUrl)) ||
    (signatureValue.type === "typed" && Boolean(signatureValue.typedName?.trim()));

  const handleDownloadLease = useCallback(async () => {
    if (!leaseUrl) {
      console.error("No lease URL available");
      return;
    }
    setPrintingOrDownloading(true);
    try {
      // The lease has no public link: the server checks you are the guest,
      // the host or an admin, then sends the file.
      const extension = leaseUrl.match(/\.(pdf|docx?)$/i)?.[0] || ".pdf";
      await downloadPrivateFile(`/bookings/${bookingId}/lease/file`, `lease-agreement${extension}`);
    } catch (err) {
      console.error("Failed to download lease:", err);
    } finally {
      setPrintingOrDownloading(false);
    }
  }, [leaseUrl, bookingId]);

  const handlePrintLease = useCallback(() => {
    window.print();
  }, []);

  const handleFileUpload = useCallback(
    async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;

      setLeaseFile(file);
      setUploading(true);
      try {
        const formData = new FormData();
        formData.append("leaseFile", file);
        formData.append("bookingId", bookingId);

        // Was a relative fetch("/api/...") -- that hit the website, not the
        // API server, and sent no login, so every upload failed (405).
        const data = await apiFetch({
          endpoint: "/bookings/upload-lease",
          method: "POST",
          body: formData,
        });
        if (onLeaseUpload) {
          onLeaseUpload(data.leaseUrl);
        }
      } catch (err) {
        console.error("Failed to upload lease:", err);
        setLeaseFile(null);
      } finally {
        setUploading(false);
      }
    },
    [bookingId, onLeaseUpload]
  );

  const handleSignConfirm = useCallback(async () => {
    if (!signed || !signatureProvided) return;
    if (onLeaseSign) {
      await onLeaseSign(signatureValue);
    }
    setSigned(false);
  }, [signed, signatureProvided, signatureValue, onLeaseSign]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 p-8 max-h-[80vh] overflow-y-auto">
        <div className="mb-4 flex justify-center">
          <FileText size={36} className="text-slate-500" />
        </div>
        <h3 className="text-xl font-semibold text-slate-900 text-center mb-2">
          Lease Agreement
        </h3>

        {/* HOST VIEW - Upload Lease */}
        {isHost && (
          <>
            <p className="text-sm text-slate-500 text-center leading-relaxed mb-6">
              Upload the lease agreement file for this booking. Guests will be
              able to review, print, and e-sign it.
            </p>

            {leaseFile ? (
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 mb-6">
                <p className="text-sm font-semibold text-emerald-700 mb-1">
                  <span className="inline-flex items-center gap-2">
                    <CheckCircle2 size={16} />
                    File Uploaded
                  </span>
                </p>
                <p className="text-xs text-emerald-600">{leaseFile.name}</p>
              </div>
            ) : (
              <label className="block mb-6">
                <div className="border-2 border-dashed border-slate-300 rounded-xl p-6 text-center hover:border-slate-400 hover:bg-slate-50 transition cursor-pointer">
                  <div className="mb-2 flex justify-center text-slate-500">
                    <FolderOpen size={28} />
                  </div>
                  <p className="text-sm font-semibold text-slate-700 mb-1">
                    Click to upload lease file
                  </p>
                  <p className="text-xs text-slate-500">PDF, DOC, or DOCX</p>
                  <input
                    type="file"
                    onChange={handleFileUpload}
                    disabled={uploading}
                    className="hidden"
                    accept=".pdf,.doc,.docx"
                  />
                </div>
              </label>
            )}

            <div className="flex gap-3">
              <button
                onClick={onClose}
                disabled={loading || uploading}
                className="flex-1 py-2.5 rounded-xl border border-slate-200 text-slate-600 text-sm font-semibold hover:bg-slate-50 transition disabled:opacity-50 cursor-pointer"
              >
                Close
              </button>
              <button
                onClick={onClose}
                disabled={!leaseFile || loading || uploading}
                className={`flex-1 py-2.5 rounded-xl text-white text-sm font-semibold transition disabled:opacity-50 cursor-pointer ${
                  leaseFile && !uploading
                    ? "bg-emerald-600 hover:bg-emerald-700"
                    : "bg-slate-300 cursor-not-allowed"
                }`}
              >
                {uploading ? "Uploading…" : "Done"}
              </button>
            </div>
          </>
        )}

        {/* GUEST VIEW - Review & Sign Lease */}
        {!isHost && (
          <>
            <p className="text-sm text-slate-500 text-center leading-relaxed mb-6">
              Please review the lease agreement. You can download, print, or
              sign electronically.
            </p>

            {!leaseUrl ? (
              <>
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-6">
                  <p className="text-sm font-semibold text-amber-700 mb-1">
                    <span className="inline-flex items-center gap-2">
                      <AlertTriangle size={16} />
                      Pending Host Action
                    </span>
                  </p>
                  <p className="text-xs text-amber-600">
                    The host has not uploaded a lease agreement yet.
                  </p>
                </div>
                <button
                  onClick={onClose}
                  disabled={loading}
                  className="flex items-center px-4 py-2.5 rounded-xl border border-slate-200 text-slate-600 text-sm font-semibold hover:bg-slate-50 transition disabled:opacity-50 cursor-pointer"
                >
                  Cancel
                </button>
              </>
            ) : (
              <>
                {/* Lease Preview/Content Area */}
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 mb-6 max-h-48 overflow-y-auto text-xs text-slate-600">
                  <p className="font-semibold mb-2">LEASE AGREEMENT</p>
                  <p className="mb-2">
                    This Lease Agreement ("Agreement") is entered into between
                    the Property Owner ("Host") and the Guest.
                  </p>
                  <p className="mb-2">
                    <strong>Terms:</strong> The Guest agrees to occupy the
                    property during the specified dates and comply with all
                    space rules.
                  </p>
                  <p className="mb-2">
                    <strong>Payment:</strong> The Guest agrees to pay the total
                    amount as specified in the booking.
                  </p>
                  <p>
                    By signing below, both parties agree to the terms and
                    conditions outlined in this agreement.
                  </p>
                </div>

                {/* Download and Print Buttons - Always visible */}
                <div className="flex flex-col gap-3 mb-6">
                  <button
                    onClick={handleDownloadLease}
                    disabled={printingOrDownloading || loading}
                    className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-slate-300 hover:bg-slate-50 active:scale-95 text-slate-700 text-sm font-semibold transition disabled:opacity-50 cursor-pointer"
                  >
                    <ArrowDownToLine size={16} />
                    Download PDF
                  </button>
                  <button
                    onClick={handlePrintLease}
                    disabled={printingOrDownloading || loading}
                    className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-slate-300 hover:bg-slate-50 active:scale-95 text-slate-700 text-sm font-semibold transition disabled:opacity-50 cursor-pointer"
                  >
                    <Printer size={16} />
                    Print
                  </button>
                </div>

                {/* E-Signature Section - Only show if NOT already signed */}
                {!leaseSignedAt ? (
                  <>
                    {/* Signature Capture */}
                    <div className="mb-6">
                      <SignaturePad onChange={setSignatureValue} />
                    </div>

                    {/* E-Signature Checkbox */}
                    <div className="mb-6 flex items-start gap-3">
                      <input
                        type="checkbox"
                        id="sign-agreement"
                        checked={signed}
                        onChange={(e) => setSigned(e.target.checked)}
                        className="mt-1 w-4 h-4 rounded border-slate-300 accent-emerald-600 cursor-pointer"
                      />
                      <label
                        htmlFor="sign-agreement"
                        className="text-sm text-slate-700 cursor-pointer"
                      >
                        I have read and agree to the terms of this Lease
                        Agreement
                      </label>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex gap-3">
                      <button
                        onClick={onClose}
                        disabled={loading}
                        className="flex-1 py-2.5 rounded-xl border border-slate-200 text-slate-600 text-sm font-semibold hover:bg-slate-50 transition disabled:opacity-50 cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={handleSignConfirm}
                        disabled={!signed || !signatureProvided || loading}
                        className={`flex-1 py-2.5 rounded-xl text-white text-sm font-semibold transition disabled:opacity-50 cursor-pointer ${
                          signed && signatureProvided
                            ? "bg-emerald-600 hover:bg-emerald-700"
                            : "bg-slate-300 cursor-not-allowed"
                        }`}
                      >
                        {loading ? "Processing…" : "E-Sign & Confirm"}
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 text-center">
                    <p className="text-sm font-semibold text-emerald-700 mb-1">
                      <span className="inline-flex items-center gap-2">
                        <CheckCircle2 size={16} />
                        Agreement Signed
                      </span>
                    </p>
                    <p className="text-xs text-emerald-600">
                      You can still download or print the agreement above.
                    </p>
                    <p className="text-[11px] text-slate-400 mt-2">
                      Signed {new Date(leaseSignedAt).toLocaleString()}
                      {signedIp ? ` from IP ${signedIp}` : ""}
                    </p>
                    <button
                      onClick={onClose}
                      className="w-full mt-3 py-2.5 rounded-xl border border-emerald-300 hover:bg-emerald-100 text-emerald-700 text-sm font-semibold transition cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                )}
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function InfoRow({ label, value }) {
  return (
    <div className="flex justify-between items-center py-3 border-b border-slate-50 last:border-0">
      <span className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">
        {label}
      </span>
      <span className="text-sm text-slate-800 font-medium">{value || "—"}</span>
    </div>
  );
}

export default function BookingDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [booking, setBooking] = useState(null);
  const [property, setProperty] = useState(null);
  const [guest, setGuest] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [toast, setToast] = useState(null);
  const [leaseUrl, setLeaseUrl] = useState(null);
  const [leaseSignedAt, setLeaseSignedAt] = useState(null);
  const [signedIp, setSignedIp] = useState(null);
  const [hostContact, setHostContact] = useState(null);
  // What cancelling now would refund -- shown in the cancel confirmation.
  const [cancelPreview, setCancelPreview] = useState(null);

  useEffect(() => {
    if (modal !== "cancel") {
      setCancelPreview(null);
      return;
    }
    apiFetch({ endpoint: `/bookings/${id}/cancel-preview`, showErrorToast: false })
      .then(setCancelPreview)
      .catch(() => setCancelPreview({ error: true }));
  }, [modal, id]);

  // Determine if current user is the host
  const isHost = Boolean(
    currentUser && property?.host && currentUser._id === property.host._id
  );
  useEffect(() => {
    const fetchBooking = async () => {
      try {
        // Fetch current user first
        const userData = await apiFetch({
          endpoint: "/auth/me", // Adjust endpoint based on your API
          method: "GET",
          cacheable: true,
        });
        if (userData.status === 401) {
          navigate("/login");
          return;
        }
        setCurrentUser(userData.user || userData);

        // Fetch booking details
        const data = await apiFetch({
          endpoint: `/bookings/${id}`,
          method: "GET",
          cacheable: true,
        });
        if (data.status === 401) {
          navigate("/login");
          return;
        }
        setBooking(data);
        setLeaseUrl(data.leaseUrl || null);
        setLeaseSignedAt(data.leaseSignedAt || null);
        setSignedIp(data.signedIp || null);

        // Both property and guest are raw ObjectId strings — fetch in parallel
        const propertyId =
          typeof data.property === "object" ? data.property._id : data.property;
        const guestId =
          typeof data.guest === "object" ? data.guest._id : data.guest;

        const [propertyData, guestData] = await Promise.allSettled([
          propertyId
            ? apiFetch({
                endpoint: `/properties/${propertyId}`,
                method: "GET",
                cacheable: true,
              })
            : null,
          guestId
            ? apiFetch({
                endpoint: `/profile/${guestId}`,
                method: "GET",
                cacheable: true,
              })
            : null,
        ]);

        if (propertyData.status === "fulfilled" && propertyData.value)
          setProperty(propertyData.value.property);
        if (guestData.status === "fulfilled" && guestData.value)
          setGuest(guestData.value);

        // If the current viewer is the guest (not the host), fetch the
        // host's contact details via the counterparty-scoped profile
        // endpoint so their phone number can be shown for this booking.
        const fetchedProperty =
          propertyData.status === "fulfilled" ? propertyData.value?.property : null;
        const hostId = fetchedProperty?.host?._id;
        const currentUserId = (userData.user || userData)?._id;
        if (hostId && hostId !== currentUserId) {
          try {
            const hostData = await apiFetch({
              endpoint: `/profile/${hostId}`,
              method: "GET",
              cacheable: true,
            });
            setHostContact(hostData);
          } catch (err) {
            console.error(err);
          }
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchBooking();
  }, [id]);

  const showToast = (message, type = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  const handleAccept = useCallback(async () => {
    setActionLoading(true);
    try {
      await apiFetch({
        endpoint: `/bookings/${id}/status`,
        method: "PUT",
        body: { status: "confirmed" },
      });
      setBooking((prev) => ({ ...prev, status: "confirmed" }));
      setModal(null);
      showToast("Booking confirmed successfully.");
    } catch {
      showToast("Failed to confirm booking.", "error");
    } finally {
      setActionLoading(false);
    }
  }, [id]);

  const handleCancel = useCallback(async () => {
    setActionLoading(true);
    try {
      await apiFetch({ endpoint: `/bookings/${id}/cancel`, method: "DELETE" });
      setBooking((prev) => ({ ...prev, status: "cancelled" }));
      setModal(null);
      showToast("Booking cancelled.");
    } catch {
      showToast("Failed to cancel booking.", "error");
    } finally {
      setActionLoading(false);
    }
  }, [id]);

  const handleMessage = useCallback(async () => {
    try {
      const data = await apiFetch({
        endpoint: `/messages/booking/${id}`,
        method: "GET",
      });
      const base = isHost ? "/dashboard/messages" : "/customer/messages";
      navigate(`${base}/${data.conversation._id}`);
    } catch {
      showToast("Couldn't open the conversation.", "error");
    }
  }, [id, isHost, navigate]);

  const handleLeaseSign = useCallback(async (signature) => {
    setActionLoading(true);
    try {
      const data = await apiFetch({
        endpoint: `/bookings/sign-lease/${id}`,
        method: "PUT",
        body: {
          signatureType: signature?.type,
          signatureDataUrl: signature?.dataUrl,
          typedName: signature?.typedName,
        },
      });
      setLeaseSignedAt(data.leaseSignedAt || new Date().toISOString());
      setSignedIp(data.signedIp || null);
      setModal(null);
      showToast("Lease agreement signed successfully.");
    } catch {
      showToast("Failed to sign lease agreement.", "error");
    } finally {
      setActionLoading(false);
    }
  }, [id]);

  const handleReportDispute = useCallback(async ({ reason, description }) => {
    setActionLoading(true);
    try {
      await apiFetch({
        endpoint: "/reports",
        method: "POST",
        body: { type: "booking", targetId: id, reason, description },
        showErrorToast: false,
      });
      setModal(null);
      showToast("Dispute submitted. Our team will review it shortly.");
    } catch (err) {
      const alreadyReported = err.message?.includes("already reported");
      showToast(
        alreadyReported
          ? "You've already raised a dispute on this booking."
          : "Failed to submit dispute. Please try again.",
        "error"
      );
    } finally {
      setActionLoading(false);
    }
  }, [id]);

  const handleDepositRefund = useCallback(async () => {
    setActionLoading(true);
    try {
      const data = await apiFetch({ endpoint: `/bookings/${id}/deposit/refund`, method: "POST" });
      setBooking((prev) => ({ ...prev, deposit: data.deposit }));
      setModal(null);
      showToast("Deposit refunded to the guest.");
    } catch {
      showToast("Failed to refund deposit.", "error");
    } finally {
      setActionLoading(false);
    }
  }, [id]);

  const handleDepositClaim = useCallback(async ({ amount, reason, photoUrls }) => {
    setActionLoading(true);
    try {
      const data = await apiFetch({
        endpoint: `/bookings/${id}/deposit/claim`,
        method: "POST",
        body: { amount, reason, photoUrls },
      });
      setBooking((prev) => ({ ...prev, deposit: data.deposit }));
      setModal(null);
      showToast("Claim filed. The guest has 48 hours to dispute it.");
    } catch (err) {
      showToast(err.message || "Failed to file claim.", "error");
    } finally {
      setActionLoading(false);
    }
  }, [id]);

  const handleDepositDispute = useCallback(async () => {
    setActionLoading(true);
    try {
      const data = await apiFetch({ endpoint: `/bookings/${id}/deposit/claim/dispute`, method: "POST" });
      setBooking((prev) => ({ ...prev, deposit: data.deposit }));
      setModal(null);
      showToast("Claim disputed. VenCome support will review it.");
    } catch {
      showToast("Failed to dispute claim.", "error");
    } finally {
      setActionLoading(false);
    }
  }, [id]);

  const handleLeaseUpload = useCallback((uploadedLeaseUrl) => {
    setLeaseUrl(uploadedLeaseUrl);
    showToast("Lease agreement uploaded successfully.");
  }, []);

  if (loading) return <VencomeLoader />;
  if (!booking)
    return <div className="p-8 text-slate-400">Booking not found.</div>;

  const { checkIn, checkOut, totalPrice, status, guests } = booking;
  const nights =
    booking.totalNights ??
    Math.round((new Date(checkOut) - new Date(checkIn)) / 86400000);
  // pricingUnit/totalUnits cover every duration type (day/week/month/year/
  // hour), not just nightly stays -- falls back to the nights approximation
  // above for older bookings made before these fields existed.
  const UNIT_WORD = { hour: "hour", halfday: "half day", day: "night", week: "week", month: "month", year: "year", slot: "performance" };
  const durationUnits = booking.totalUnits ?? nights;
  const durationWord = UNIT_WORD[booking.pricingUnit] || "night";
  const durationLabel = `${durationUnits} ${durationWord}${durationUnits !== 1 ? "s" : ""}`;
  // Only set on HOURLY/DAILY bookings for a listing with day-of-week
  // pricing active (see routes/bookings.js) -- show the real per-day/slot
  // breakdown instead of the flat "N nights x £X" line when rates actually
  // varied within this booking, otherwise fall back to the flat line as
  // before (zero behavior change for bookings that don't use this).
  const priceBreakdown = booking.priceBreakdown || [];
  const hasRateVariance =
    priceBreakdown.length > 1 && priceBreakdown.some((b) => b.rate !== priceBreakdown[0].rate);
  const statusCfg = STATUS_CONFIG[status] || STATUS_CONFIG.pending;
  const canAccept = status === "pending" && isHost;
  // A lease month inside its minimum term is ended by VenCome, not cancelled
  // online (server: inLeaseMinimumTerm).
  const leaseLocked =
    Boolean(booking?.lease?.securedAt) && booking?.status === "confirmed" && booking.lease.index <= booking.lease.minimumMonths;
  const canCancel = status !== "cancelled" && isHost && !leaseLocked;
  const initials = `${guest?.firstName?.[0] || ""}${
    guest?.lastName?.[0] || ""
  }`;
  const counterpartyAvatar = isHost ? guest?.profileImage : property?.host?.profileImage;
  const hasCounterpartyAvatar = Boolean(counterpartyAvatar) && !counterpartyAvatar.includes("gravatar");

  return (
    <div className="min-h-screen bg-white">
      {/* Toast */}
      {toast && (
        <div
          className={`fixed top-5 right-5 z-50 flex items-center gap-3 px-5 py-3.5 rounded-2xl shadow-xl text-white text-sm font-medium ${
            toast.type === "error" ? "bg-red-600" : "bg-slate-900"
          }`}
        >
          {toast.type === "error" ? (
            <AlertTriangle size={16} />
          ) : (
            <CheckCircle2 size={16} />
          )}
          {toast.message}
        </div>
      )}

      {/* Modals */}
      {modal === "accept" && (
        <ConfirmModal
          title="Confirm this booking?"
          message="The guest will be notified and the booking status will update to Confirmed."
          confirmLabel="Yes, Confirm"
          confirmClass="bg-emerald-600 hover:bg-emerald-700"
          onConfirm={handleAccept}
          onCancel={() => setModal(null)}
          loading={actionLoading}
        />
      )}
      {modal === "cancel" && (
        <ConfirmModal
          title="Cancel this booking?"
          message={
            cancelPreview === null
              ? "Checking your refund…"
              : cancelPreview.error
              ? "This may trigger a refund based on your cancellation policy. This cannot be undone."
              : cancelPreview.charged
              ? `You'll be refunded £${cancelPreview.refundAmount.toFixed(2)} (${cancelPreview.percent}%). ${cancelPreview.reason}. This cannot be undone.`
              : `${cancelPreview.reason} This cannot be undone.`
          }
          confirmLabel="Yes, Cancel"
          confirmClass="bg-red-600 hover:bg-red-700"
          onConfirm={handleCancel}
          onCancel={() => setModal(null)}
          loading={actionLoading}
        />
      )}
      {modal === "lease" && (
        <LeaseSignModal
          onClose={() => setModal(null)}
          loading={actionLoading}
          isHost={isHost}
          bookingId={id}
          leaseUrl={leaseUrl}
          leaseSignedAt={leaseSignedAt}
          signedIp={signedIp}
          onLeaseSign={handleLeaseSign}
          onLeaseUpload={handleLeaseUpload}
        />
      )}
      {modal === "dispute" && (
        <DisputeModal
          onSubmit={handleReportDispute}
          onCancel={() => setModal(null)}
          loading={actionLoading}
        />
      )}
      {modal === "depositRefund" && (
        <ConfirmModal
          title="Refund the deposit?"
          message={`The full £${booking.deposit?.amount} deposit will be refunded to the guest's original payment method. This cannot be undone.`}
          confirmLabel="Yes, Refund"
          confirmClass="bg-emerald-600 hover:bg-emerald-700"
          onConfirm={handleDepositRefund}
          onCancel={() => setModal(null)}
          loading={actionLoading}
        />
      )}
      {modal === "depositClaim" && (
        <DepositClaimModal
          onSubmit={handleDepositClaim}
          onCancel={() => setModal(null)}
          loading={actionLoading}
          depositAmount={booking.deposit?.amount}
        />
      )}
      {modal === "depositDispute" && (
        <ConfirmModal
          title="Dispute this claim?"
          message="VenCome support will review the host's evidence and your response, then decide how the deposit is split. This pauses the claim until they resolve it."
          confirmLabel="Yes, Dispute"
          confirmClass="bg-red-600 hover:bg-red-700"
          onConfirm={handleDepositDispute}
          onCancel={() => setModal(null)}
          loading={actionLoading}
        />
      )}

      {/* Dark header */}
      <div className="bg-primary px-6 pt-6 pb-10 lg:px-10">
        <button
          onClick={() => navigate(-1)}
          className="text-slate-200 hover:text-slate-400 text-sm font-medium mb-6 flex items-center gap-1.5 transition cursor-pointer"
        >
          <ArrowLeft size={16} />
          Back
        </button>
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 max-w-5xl">
          <div>
            <p className="text-[11px] font-bold tracking-widest text-slate-200 uppercase mb-1.5">
              Booking #{id?.slice(-6).toUpperCase()}
            </p>
            <h1 className="text-2xl lg:text-3xl font-bold text-white leading-tight">
              {property?.title || property?.name || "Property Booking"}
            </h1>
            <p className="text-slate-200 text-sm mt-1">
              {property?.address ||
                property?.location?.address ||
                "Address on file"}
            </p>
          </div>
          <div
            className={`flex items-center gap-2 px-4 py-2 rounded-full text-xs font-bold tracking-widest uppercase self-start shrink-0 ${statusCfg.classes}`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${statusCfg.dot}`} />
            {statusCfg.label}
          </div>
        </div>
      </div>

      {/* Body */}
      <div className="max-w-5xl mx-auto px-4 lg:px-8 -mt-4 pb-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
          {/* Left — spans 2 cols */}
          <div className="lg:col-span-2 flex flex-col gap-5">
            {/* Property card */}
            {property && (
              <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
                {property.images?.[0] && (
                  <img
                    src={property.images[0]}
                    alt={property.title || property.name}
                    className="w-full h-44 object-cover"
                  />
                )}
                <div className="p-6">
                  <p className="text-[10px] font-bold tracking-widest text-slate-400 uppercase mb-3">
                    Property
                  </p>
                  <p className="font-semibold text-slate-900 text-sm">
                    {property.title || property.name}
                  </p>
                  <p className="text-slate-400 text-xs mt-1">
                    {property.address ||
                      property.location?.address ||
                      property.location?.city ||
                      "—"}
                  </p>
                  <div className="border-t border-slate-100 mt-4 pt-1">
                    {property.category && (
                      <InfoRow
                        label="Category"
                        value={property.category?.name ?? property.category}
                      />
                    )}
                    {property.subcategory && (
                      <InfoRow
                        label="Type"
                        value={
                          property.subcategory?.name ?? property.subcategory
                        }
                      />
                    )}
                    {property.pricePerNight && (
                      <InfoRow
                        label="Price / night"
                        value={`£${property.pricePerNight}`}
                      />
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Guest/Host card */}
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
              <p className="text-[10px] font-bold tracking-widest text-slate-400 uppercase mb-5">
                {isHost ? "Guest" : "Host"}
              </p>
              <div className="flex items-center gap-4 mb-5">
                {hasCounterpartyAvatar ? (
                  <img
                    src={counterpartyAvatar}
                    alt=""
                    className="w-11 h-11 rounded-full object-cover shrink-0"
                  />
                ) : (
                  <div className="w-11 h-11 rounded-full bg-slate-900 text-white flex items-center justify-center text-sm font-bold shrink-0">
                    {isHost
                      ? initials || "?"
                      : `${property?.host?.firstName?.[0] || ""}${property?.host?.lastName?.[0] || ""}` ||
                        "?"}
                  </div>
                )}
                <div>
                  <p className="font-semibold text-slate-900 text-sm">
                    {isHost
                      ? [guest?.firstName, guest?.lastName].filter(Boolean).join(" ") || "Guest"
                      : hostPublicName(property?.host)}
                  </p>
                  <p className="text-slate-400 text-xs mt-0.5">
                    {isHost ? guest?.email : hostContact?.email || ""}
                  </p>
                </div>
              </div>
              <div className="border-t border-slate-100 pt-1">
                <InfoRow
                  label={isHost ? "Phone" : "Contact"}
                  value={
                    (isHost ? guest?.phoneNumber : hostContact?.phoneNumber) || "—"
                  }
                />
                {isHost && <InfoRow label="Guests" value={guests} />}
              </div>
              {isHost && !["cancelled", "declined"].includes(status) && (
                <GuestQualifications guestId={booking.guest?._id || booking.guest} />
              )}
            </div>

            {/* Stay card */}
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
              <p className="text-[10px] font-bold tracking-widest text-slate-400 uppercase mb-5">
                Stay Details
              </p>
              <div className="grid grid-cols-2 gap-3 mb-5">
                <div className="bg-slate-50 rounded-xl p-4">
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">
                    Check-in
                  </p>
                  <p className="text-sm font-semibold text-slate-800">
                    {new Date(checkIn).toLocaleDateString("en-GB", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </p>
                </div>
                <div className="bg-slate-50 rounded-xl p-4">
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">
                    Check-out
                  </p>
                  <p className="text-sm font-semibold text-slate-800">
                    {new Date(checkOut).toLocaleDateString("en-GB", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </p>
                </div>
              </div>
              <div className="border-t border-slate-100 pt-1">
                <InfoRow
                  label="Duration"
                  value={durationLabel}
                />
                {(booking.activity || booking.slotName) && <InfoRow label="Booked for" value={booking.activity || booking.slotName} />}
              </div>
              {booking.reason && (
                <div className="pt-3">
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Reason for booking</p>
                  <p className="mt-1 break-words text-sm text-slate-800">{booking.reason}</p>
                </div>
              )}
            </div>
          </div>

          {/* Sidebar */}
          <div className="flex flex-col gap-5">
            {/* Payment */}
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
              <p className="text-[10px] font-bold tracking-widest text-slate-400 uppercase mb-5">
                Payment
              </p>
              <p className="text-4xl font-bold text-slate-900 leading-none tracking-tight">
                £{amountText(totalPrice)}
              </p>
              <p className="text-slate-400 text-xs font-medium mt-2">
                Total charged
              </p>
              {hasRateVariance ? (
                <div className="mt-2 flex flex-col gap-0.5">
                  {priceBreakdown.map((entry, i) => (
                    <p key={i} className="text-slate-300 text-xs">
                      {new Date(entry.date).toLocaleDateString("en-GB", {
                        weekday: "short",
                        day: "numeric",
                        month: "short",
                      })}
                      {" — "}£{amountText(entry.rate)}
                    </p>
                  ))}
                </div>
              ) : (
                durationUnits > 0 && (
                  <p className="text-slate-300 text-xs mt-1">
                    {durationLabel} × £{Math.round(totalPrice / durationUnits)}/{durationWord} = £{amountText(totalPrice)}
                  </p>
                )
              )}
            </div>

            <LeasePanel
              booking={booking}
              isHost={isHost}
              onUpdate={(patch) => setBooking((prev) => ({ ...prev, ...patch }))}
              showToast={showToast}
            />

            <DepositV2Panel
              booking={booking}
              isHost={isHost}
              onUpdate={(patch) => setBooking((prev) => ({ ...prev, ...patch }))}
              showToast={showToast}
            />

            {/* Actions */}
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
              <p className="text-[10px] font-bold tracking-widest text-slate-400 uppercase mb-5">
                Actions
              </p>
              <div className="flex flex-col gap-3">
                {/* Host-only actions */}
                {isHost && (
                  <>
                    {canAccept && (
                      <button
                        onClick={() => setModal("accept")}
                        className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white text-sm font-semibold transition cursor-pointer"
                      >
                        <Check size={16} />
                        Accept Booking
                      </button>
                    )}
                    {canCancel && (
                      <button
                        onClick={() => setModal("cancel")}
                        className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-red-200 hover:bg-red-50 active:scale-95 text-red-600 text-sm font-semibold transition cursor-pointer"
                      >
                        <X size={16} />
                        Cancel Booking
                      </button>
                    )}
                    <button
                      onClick={handleMessage}
                      className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 active:scale-95 text-slate-700 text-sm font-semibold transition cursor-pointer"
                    >
                      <MessageSquare size={16} />
                      Message Guest
                    </button>
                    {booking.deposit?.status === "charged" && (
                      <>
                        <button
                          onClick={() => setModal("depositRefund")}
                          className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-emerald-200 hover:bg-emerald-50 active:scale-95 text-emerald-700 text-sm font-semibold transition cursor-pointer"
                        >
                          <Check size={16} />
                          Refund Deposit (£{booking.deposit.amount})
                        </button>
                        <button
                          onClick={() => setModal("depositClaim")}
                          className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-amber-200 hover:bg-amber-50 active:scale-95 text-amber-700 text-sm font-semibold transition cursor-pointer"
                        >
                          <AlertTriangle size={16} />
                          File Damage Claim
                        </button>
                      </>
                    )}
                  </>
                )}

                {/* Guest-only actions */}
                {!isHost && (
                  <>
                    <button
                      onClick={handleMessage}
                      className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 active:scale-95 text-slate-700 text-sm font-semibold transition cursor-pointer"
                    >
                      <MessageSquare size={16} />
                      Message Host
                    </button>
                    <button
                      onClick={() => setModal("lease")}
                      disabled={leaseSignedAt}
                      className={`w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold transition cursor-pointer ${
                        leaseSignedAt
                          ? "border border-emerald-200 bg-emerald-50 text-emerald-700"
                          : "border border-blue-200 hover:bg-blue-50 active:scale-95 text-blue-600"
                      }`}
                    >
                      {leaseSignedAt ? (
                        <>
                          <CheckCircle2 size={16} />
                          Lease Signed
                        </>
                      ) : (
                        <>
                          <FileText size={16} />
                          Lease Agreement
                        </>
                      )}
                    </button>
                    {canCancel && (
                      <button
                        onClick={() => setModal("cancel")}
                        className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-red-200 hover:bg-red-50 active:scale-95 text-red-600 text-sm font-semibold transition cursor-pointer"
                      >
                        <X size={16} />
                        Cancel Booking
                      </button>
                    )}
                    {["claimed", "partially_claimed"].includes(booking.deposit?.status) &&
                      booking.deposit.claim?.disputeStatus === "none" &&
                      new Date() < new Date(booking.deposit.claim.disputeDeadline) && (
                        <button
                          onClick={() => setModal("depositDispute")}
                          className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-red-200 hover:bg-red-50 active:scale-95 text-red-600 text-sm font-semibold transition cursor-pointer"
                        >
                          <AlertTriangle size={16} />
                          Dispute Deposit Claim (£{booking.deposit.claim.amount})
                        </button>
                      )}
                  </>
                )}

                {/* Available to both host and guest */}
                <button
                  onClick={() => setModal("dispute")}
                  className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-amber-200 hover:bg-amber-50 active:scale-95 text-amber-700 text-sm font-semibold transition cursor-pointer"
                >
                  <AlertTriangle size={16} />
                  Report an Issue
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
