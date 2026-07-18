import { useEffect } from "react";
import { XIcon } from "./icons";

interface LightboxProps {
  url: string;
  onClose: () => void;
}

/** Full-screen image viewer for template attachments. */
export function Lightbox({ url, onClose }: LightboxProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/85 p-4"
      onClick={onClose}
    >
      <button
        type="button"
        aria-label="Close image"
        onClick={onClose}
        className="absolute right-4 top-4 rounded-full bg-white/10 p-2 text-white transition hover:bg-white/20"
      >
        <XIcon className="h-6 w-6" />
      </button>
      <img
        src={url}
        alt="Template attachment"
        className="max-h-full max-w-full rounded-lg object-contain shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      />
    </div>
  );
}
