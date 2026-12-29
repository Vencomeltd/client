import { useEffect, useState } from "react";
import { getAdminToken } from "../../utils/adminSession";

// Admin -> Messages: every host/guest conversation. Opening one doesn't mark it
// read or notify anyone; a reply goes to both sides as VenCome (see
// /admin/conversations).

const API = import.meta.env.VITE_API_URL;
const authed = () => ({ headers: { Authorization: `Bearer ${getAdminToken()}` } });

const personName = (person) =>
  person?.displayName || [person?.firstName, person?.lastName].filter(Boolean).join(" ") || person?.email || "Deleted account";

const when = (date) =>
  date ? new Date(date).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "";

export default function AdminMessagesSection() {
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [list, setList] = useState({ conversations: [], total: 0, pages: 1 });
  const [listState, setListState] = useState("loading");
  const [selectedId, setSelectedId] = useState(null);
  const [thread, setThread] = useState(null);
  const [threadError, setThreadError] = useState("");
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");

  const sendReply = async (event) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text || sending) return;
    setSending(true);
    setSendError("");
    try {
      const res = await fetch(`${API}/admin/conversations/${selectedId}/messages`, {
        method: "POST",
        headers: { ...authed().headers, "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error);
      // Only into the conversation it was written for.
      setThread((current) =>
        current?.conversation?._id === data.message.conversation
          ? { ...current, messages: [...current.messages, data.message] }
          : current,
      );
      setDraft("");
    } catch (err) {
      setSendError(err.message || "Couldn't send. Please try again.");
    } finally {
      setSending(false);
    }
  };

  // Search waits for a pause in typing.
  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setListState("loading");
      try {
        const res = await fetch(`${API}/admin/conversations?page=${page}&search=${encodeURIComponent(query)}`, authed());
        if (!res.ok) throw new Error();
        const data = await res.json();
        if (!cancelled) {
          setList(data);
          setListState("ready");
        }
      } catch {
        if (!cancelled) setListState("error");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [page, query]);

  useEffect(() => {
    if (!selectedId) return;
    let cancelled = false;
    (async () => {
      setThread(null);
      setThreadError("");
      setDraft("");
      setSendError("");
      try {
        const res = await fetch(`${API}/admin/conversations/${selectedId}`, authed());
        if (!res.ok) throw new Error();
        const data = await res.json();
        if (!cancelled) setThread(data);
      } catch {
        if (!cancelled) setThreadError("Couldn't load this conversation. Please try again.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [selectedId]);

  const hostId = thread?.conversation?.host?._id;

  return (
    <div>
      <div className="mb-4">
        <h2 className="text-[22px] font-extrabold text-[#0A1628]">Messages</h2>
        <p className="mt-1 text-[13px] text-[#6B7280]">
          Conversations between hosts and guests. Reading notifies nobody. A reply is shown to both as VenCome.
        </p>
      </div>

      <input
        type="search"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder="Search by name, email, listing or last message"
        aria-label="Search conversations"
        className="mb-4 w-full max-w-md rounded-[10px] border border-[#E5E7EB] bg-white px-3 py-2.5 text-[14px] outline-none focus:border-[#305CDE]"
      />

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)]">
        <div className={`rounded-xl border border-[#E5E7EB] bg-white ${selectedId ? "hidden lg:block" : ""}`}>
          {listState === "error" ? (
            <p className="p-4 text-[13px] text-[#DC2626]">Couldn't load conversations. Please refresh.</p>
          ) : listState === "loading" ? (
            <p className="p-4 text-[13px] text-[#6B7280]">Loading...</p>
          ) : list.conversations.length === 0 ? (
            <p className="p-4 text-[13px] text-[#6B7280]">{query ? "No conversations match that search." : "No conversations yet."}</p>
          ) : (
            list.conversations.map((conversation) => (
              <button
                key={conversation._id}
                type="button"
                onClick={() => setSelectedId(conversation._id)}
                className={`block w-full border-b border-[#F3F4F6] px-4 py-3 text-left last:border-b-0 hover:bg-[#F8F6F0] ${
                  selectedId === conversation._id ? "bg-[#F8F6F0]" : ""
                }`}
              >
                <span className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 truncate text-[13px] font-bold text-[#0A1628]">
                    {personName(conversation.guest)} → {personName(conversation.host)}
                  </span>
                  <span className="shrink-0 text-[11px] text-[#9CA3AF]">{when(conversation.lastMessageAt)}</span>
                </span>
                <span className="mt-0.5 block truncate text-[12px] text-[#305CDE]">{conversation.property?.title || "No listing"}</span>
                <span className="mt-0.5 block truncate text-[12px] text-[#6B7280]">{conversation.lastMessage}</span>
              </button>
            ))
          )}
          {list.pages > 1 ? (
            <div className="flex items-center justify-between border-t border-[#E5E7EB] px-4 py-2 text-[12px] text-[#6B7280]">
              <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} className="font-semibold text-[#305CDE] disabled:text-[#D1D5DB]">
                Previous
              </button>
              <span>
                Page {page} of {list.pages}
              </span>
              <button type="button" disabled={page >= list.pages} onClick={() => setPage(page + 1)} className="font-semibold text-[#305CDE] disabled:text-[#D1D5DB]">
                Next
              </button>
            </div>
          ) : null}
        </div>

        <div className={`rounded-xl border border-[#E5E7EB] bg-white p-4 ${selectedId ? "" : "hidden lg:block"}`}>
          {!selectedId ? (
            <p className="text-[13px] text-[#6B7280]">Choose a conversation to read it.</p>
          ) : (
            <>
              <button type="button" onClick={() => setSelectedId(null)} className="mb-3 text-[13px] font-semibold text-[#305CDE] lg:hidden">
                ← All conversations
              </button>
              {threadError ? (
                <p className="text-[13px] text-[#DC2626]">{threadError}</p>
              ) : !thread ? (
                <p className="text-[13px] text-[#6B7280]">Loading...</p>
              ) : (
                <>
                  <div className="mb-3 border-b border-[#F3F4F6] pb-3 text-[12px] text-[#6B7280]">
                    <p className="text-[14px] font-bold text-[#0A1628]">{thread.conversation.property?.title || "No listing"}</p>
                    <p>
                      Guest: {personName(thread.conversation.guest)} ({thread.conversation.guest?.email || "no email"})
                    </p>
                    <p>
                      Host: {personName(thread.conversation.host)} ({thread.conversation.host?.email || "no email"})
                    </p>
                  </div>
                  <div className="flex max-h-[60vh] flex-col gap-2 overflow-y-auto">
                    {thread.messages.map((message) => {
                      const fromVenCome = message.fromVenCome;
                      const fromHost = !fromVenCome && message.sender?._id === hostId;
                      return (
                        <div key={message._id} className={`max-w-[85%] ${fromVenCome ? "self-center" : fromHost ? "self-end" : "self-start"}`}>
                          <p className="mb-0.5 text-[11px] text-[#9CA3AF]">
                            {fromVenCome ? `VenCome${message.automated ? " · Automatic reply" : ""}` : `${personName(message.sender)} · ${fromHost ? "Host" : "Guest"}`} · {when(message.createdAt)}
                          </p>
                          <p className={`whitespace-pre-line break-words rounded-xl px-3 py-2 text-[13px] text-[#111827] ${fromVenCome ? "border border-[#FDE68A] bg-[#FFFBEB]" : fromHost ? "bg-[#EFF6FF]" : "bg-[#F3F4F6]"}`}>
                            {message.text}
                          </p>
                          {message.blocked ? (
                            <p className="mt-0.5 text-[11px] font-semibold text-[#DC2626]">Blocked: {message.blockReason || "message filter"}</p>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                  <form onSubmit={sendReply} className="mt-3 border-t border-[#F3F4F6] pt-3">
                    <textarea
                      value={draft}
                      onChange={(event) => setDraft(event.target.value)}
                      rows={3}
                      maxLength={2000}
                      aria-label="Reply as VenCome"
                      placeholder="Reply as VenCome"
                      className="w-full rounded-[10px] border border-[#E5E7EB] px-3 py-2 text-[13px] outline-none focus:border-[#305CDE]"
                    />
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[12px] text-[#6B7280]">The guest and the host both see this and get an email.</span>
                      <button type="submit" disabled={!draft.trim() || sending} className="rounded-[10px] bg-[#305CDE] px-4 py-2 text-[13px] font-semibold text-white disabled:bg-[#D1D5DB]">
                        {sending ? "Sending..." : "Send reply"}
                      </button>
                    </div>
                    {sendError ? <p className="mt-2 text-[12px] text-[#DC2626]">{sendError}</p> : null}
                  </form>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
