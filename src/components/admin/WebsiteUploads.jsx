import { useEffect, useState } from "react";
import { FileText, Film, Search } from "lucide-react";

// Admin -> Documents -> Website uploads: a card for every file uploaded through
// the website. View only. Server: GET /admin/documents/uploads.
const KINDS = [
  ["all", "All"],
  ["listings", "Listings"],
  ["blogs", "Blogs"],
  ["leases", "Leases"],
  ["other", "Other"],
];

// Listing photos are stored in several sizes; the card only needs the small one.
const thumbnail = (url) => url.replace(/-w1600\.webp$/, "-w480.webp");

export default function WebsiteUploads() {
  const [kind, setKind] = useState("all");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    // Typing waits for a pause before searching.
    const timer = setTimeout(async () => {
      setError("");
      try {
        const params = new URLSearchParams({ kind, q: query.trim(), page });
        const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/documents/uploads?${params}`, {
          headers: { Authorization: `Bearer ${localStorage.getItem("vencome_token")}` },
        });
        if (!res.ok) throw new Error();
        const body = await res.json();
        if (!cancelled) setData(body);
      } catch {
        if (!cancelled) setError("Couldn't load the uploads. Please try again.");
      }
    }, query ? 300 : 0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [kind, query, page]);

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {KINDS.map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => {
              setKind(value);
              setPage(1);
            }}
            aria-pressed={kind === value}
            className={`h-9 rounded-lg border px-3 text-[13px] font-semibold ${kind === value ? "border-[#0A1628] bg-[#0A1628] text-white" : "border-[#E5E7EB] bg-white text-[#0A1628]"}`}
          >
            {label}
            {data ? ` (${data.counts[value]})` : ""}
          </button>
        ))}
        <div className="relative ml-auto">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B7280]" />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Search by file or listing name"
            aria-label="Search uploads"
            className="h-10 w-[260px] rounded-lg border border-[#E5E7EB] bg-white pl-8 pr-3 text-[13px] outline-none focus:border-[#0A1628]"
          />
        </div>
      </div>

      {error ? (
        <p className="text-[13px] text-[#DC2626]">{error}</p>
      ) : !data ? (
        <p className="text-[13px] text-[#6B7280]">Loading…</p>
      ) : data.files.length === 0 ? (
        <p className="text-[13px] text-[#6B7280]">No uploads match.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
          {data.files.map((file) => (
            <li key={file.url}>
              <a href={file.url} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-xl border border-[#E5E7EB] bg-white hover:border-[#305CDE]">
                <span className="flex aspect-[4/3] items-center justify-center bg-[#F3F4F6] text-[#6B7280]">
                  {file.type === "image" ? (
                    <img
                      src={thumbnail(file.url)}
                      alt=""
                      loading="lazy"
                      className="h-full w-full object-cover"
                      onError={(e) => {
                        // No small copy of this photo: show the original.
                        if (e.currentTarget.src !== file.url) e.currentTarget.src = file.url;
                      }}
                    />
                  ) : file.type === "video" ? (
                    <Film size={32} />
                  ) : (
                    <FileText size={32} />
                  )}
                </span>
                <span className="block px-3 py-2">
                  <span className="block truncate text-[13px] font-semibold text-[#0A1628]" title={file.name}>{file.name}</span>
                  <span className="block truncate text-[12px] text-[#305CDE]" title={file.usedFor}>{file.usedFor}</span>
                  <span className="block text-[11px] text-[#6B7280]">{file.label}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}

      {data && data.pages > 1 ? (
        <div className="mt-4 flex items-center justify-center gap-4 text-[13px] text-[#6B7280]">
          <button type="button" disabled={data.page <= 1} onClick={() => setPage(data.page - 1)} className="font-semibold text-[#305CDE] disabled:text-[#D1D5DB]">
            Previous
          </button>
          <span>
            Page {data.page} of {data.pages}
          </span>
          <button type="button" disabled={data.page >= data.pages} onClick={() => setPage(data.page + 1)} className="font-semibold text-[#305CDE] disabled:text-[#D1D5DB]">
            Next
          </button>
        </div>
      ) : null}
    </>
  );
}
