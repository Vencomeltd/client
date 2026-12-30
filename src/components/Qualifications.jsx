import { useEffect, useRef, useState } from "react";
import { FileText, Loader2, Trash2 } from "lucide-react";
import apiFetch from "../utils/apiClient";
import { downloadPrivateFile } from "../utils/privateFile";

const MAX_BYTES = 5 * 1024 * 1024;

const readError = async (res, fallback) => (await res.json().catch(() => ({}))).error || fallback;

function QualificationRow({ item, onRemove, removing }) {
  const [error, setError] = useState("");
  const download = async () => {
    setError("");
    try {
      await downloadPrivateFile(`/qualifications/${item._id}/file`, item.fileName);
    } catch (err) {
      setError(err.message);
    }
  };
  return (
    <li className="py-3">
      <div className="flex items-center gap-3">
        <FileText size={18} className="shrink-0 text-[#6B7280]" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="break-words text-[14px] font-semibold text-[#0A1628]">{item.title}</p>
          <p className="truncate text-[12px] text-[#6B7280]">
            {item.fileName}, added {new Date(item.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
          </p>
        </div>
        <button type="button" onClick={download} aria-label={`Download ${item.title}`} className="shrink-0 cursor-pointer text-[13px] font-semibold text-[#305CDE]">
          Download
        </button>
        {onRemove ? (
          <button type="button" onClick={() => onRemove(item)} disabled={removing} aria-label={`Remove ${item.title}`} className="shrink-0 cursor-pointer p-1 text-[#DC2626] disabled:opacity-50">
            <Trash2 size={16} />
          </button>
        ) : null}
      </div>
      {error ? <p role="alert" className="mt-1 text-[12px] text-[#DC2626]">{error}</p> : null}
    </li>
  );
}

// On a person's own profile: add, download and remove their qualifications.
export function MyQualifications() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState("");
  const [file, setFile] = useState(null);
  const [saving, setSaving] = useState(false);
  const [removingId, setRemovingId] = useState(null);
  const [error, setError] = useState("");
  const fileRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await apiFetch("/qualifications");
        if (!res.ok) throw new Error();
        const data = await res.json();
        if (!cancelled) setItems(data);
      } catch {
        if (!cancelled) setError("Couldn't load your qualifications. Please refresh the page.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const add = async (event) => {
    event.preventDefault();
    setError("");
    if (!title.trim()) return setError("Please name this qualification.");
    if (!file) return setError("Please choose a file to upload.");
    if (file.size > MAX_BYTES) return setError("Please upload a file under 5 MB.");
    setSaving(true);
    try {
      const body = new FormData();
      body.append("title", title.trim());
      body.append("file", file);
      const res = await apiFetch("/qualifications", { method: "POST", body });
      if (!res.ok) throw new Error(await readError(res, "Couldn't upload that file. Please try again."));
      const saved = await res.json();
      setItems((current) => [saved, ...current]);
      setTitle("");
      setFile(null);
      if (fileRef.current) fileRef.current.value = "";
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (item) => {
    if (!window.confirm(`Remove "${item.title}"?`)) return;
    setError("");
    setRemovingId(item._id);
    try {
      const res = await apiFetch(`/qualifications/${item._id}`, { method: "DELETE" });
      if (!res.ok) throw new Error(await readError(res, "Couldn't remove that file. Please try again."));
      setItems((current) => current.filter((other) => other._id !== item._id));
    } catch (err) {
      setError(err.message);
    } finally {
      setRemovingId(null);
    }
  };

  return (
    <section className="rounded-2xl border border-[#E5E7EB] bg-white p-7">
      <h3 className="text-[16px] font-bold text-[#0A1628]">Qualifications</h3>
      <p className="mt-1 text-[13px] leading-5 text-[#6B7280]">
        Add certificates, licences or insurance that show you&apos;re qualified. Only hosts you book with, and VenCome, can see them.
      </p>

      {loading ? (
        <Loader2 size={20} className="mt-4 animate-spin text-[#305CDE]" aria-label="Loading qualifications" />
      ) : items.length > 0 ? (
        <ul className="mt-3 divide-y divide-[#E5E7EB]">
          {items.map((item) => (
            <QualificationRow key={item._id} item={item} onRemove={remove} removing={removingId === item._id} />
          ))}
        </ul>
      ) : null}

      <form onSubmit={add} className="mt-4 flex flex-col gap-3">
        <div>
          <label htmlFor="qualification-title" className="mb-1.5 block text-[13px] font-semibold text-[#0A1628]">Name</label>
          <input
            id="qualification-title"
            type="text"
            value={title}
            maxLength={100}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="e.g. Level 3 Massage Diploma"
            className="h-12 w-full rounded-[10px] border border-[#E5E7EB] px-4 text-[15px] text-[#111827]"
          />
        </div>
        <div>
          <label htmlFor="qualification-file" className="mb-1.5 block text-[13px] font-semibold text-[#0A1628]">File (PDF or image, up to 5 MB)</label>
          <input
            id="qualification-file"
            ref={fileRef}
            type="file"
            accept="application/pdf,image/jpeg,image/png,image/webp"
            onChange={(event) => setFile(event.target.files?.[0] || null)}
            className="w-full text-[13px] text-[#374151] file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-[#F3F4F6] file:px-4 file:py-2.5 file:text-[13px] file:font-semibold file:text-[#0A1628]"
          />
        </div>
        {error ? <p role="alert" className="text-[13px] text-[#DC2626]">{error}</p> : null}
        <button type="submit" disabled={saving} className="h-11 cursor-pointer self-start rounded-[10px] bg-[#0A1628] px-6 text-[14px] font-semibold text-white disabled:opacity-60">
          {saving ? "Uploading..." : "Add qualification"}
        </button>
      </form>
    </section>
  );
}

// On a booking, for the host: what the guest has added. Says so when there is
// nothing, since hosts ask.
export function GuestQualifications({ guestId }) {
  const [items, setItems] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setItems(null);
    (async () => {
      try {
        const res = await apiFetch(`/qualifications/guest/${guestId}`);
        const data = res.ok ? await res.json() : null;
        if (!cancelled) setItems(data);
      } catch {
        // The rest of the booking still works without this section.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [guestId]);

  if (!items) return null;
  return (
    <div className="mt-4 border-t border-slate-100 pt-4">
      <p className="text-[13px] font-bold text-[#0A1628]">Qualifications</p>
      {items.length === 0 ? (
        <p className="mt-1 text-[13px] text-[#6B7280]">This guest hasn&apos;t added any yet.</p>
      ) : (
        <>
          <p className="mt-1 text-[12px] text-[#6B7280]">Uploaded by the guest. VenCome hasn&apos;t checked them.</p>
          <ul className="divide-y divide-[#E5E7EB]">
            {items.map((item) => (
              <QualificationRow key={item._id} item={item} />
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
