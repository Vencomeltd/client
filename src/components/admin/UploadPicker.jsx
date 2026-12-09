import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import WebsiteUploads from "./WebsiteUploads";

// Pick a picture that is already on the site (listing, blog and category
// pictures) instead of uploading it again. Server: GET /admin/upload-images.

export function UploadPickerModal({ onPick, onClose }) {
  const closeButton = useRef(null);

  useEffect(() => {
    closeButton.current?.focus();
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    // Above the rich-text editor's own dialogs.
    <div
      className="fixed inset-0 z-[100000] flex items-center justify-center bg-black/50 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div role="dialog" aria-modal="true" aria-label="Choose an image" className="flex max-h-[85vh] w-full max-w-[960px] flex-col rounded-2xl bg-[#F8F6F0] p-5 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-[16px] font-bold text-[#0A1628]">Choose an image</h2>
          <button ref={closeButton} type="button" onClick={onClose} aria-label="Close" className="flex h-8 w-8 items-center justify-center rounded-lg text-[#6B7280] hover:bg-white">
            <X size={18} />
          </button>
        </div>
        <div className="overflow-y-auto">
          <WebsiteUploads onPick={onPick} />
        </div>
      </div>
    </div>
  );
}

// A "Choose" button that opens the picker and hands back the picture's address.
export default function ChooseFromUploads({ onPick, style }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} style={style}>
        Choose
      </button>
      {open ? (
        <UploadPickerModal
          onClose={() => setOpen(false)}
          onPick={(url) => {
            onPick(url);
            setOpen(false);
          }}
        />
      ) : null}
    </>
  );
}
