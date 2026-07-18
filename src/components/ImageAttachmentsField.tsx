import { useRef, type ReactNode } from "react";
import { StoredImage } from "./StoredImage";
import { ImageIcon, XIcon } from "./icons";

export interface PendingImage {
  file: File;
  previewUrl: string;
}

interface ImageAttachmentsFieldProps {
  /** Ids of already-uploaded images (from the doc being edited). */
  existingIds: string[];
  /** Files picked in this session, not yet uploaded. */
  pending: PendingImage[];
  onRemoveExisting: (id: string) => void;
  onRemovePending: (previewUrl: string) => void;
  onAddFiles: (files: FileList | null) => void;
}

/** Thumbnail grid + add button used by the template and note forms. */
export function ImageAttachmentsField({
  existingIds,
  pending,
  onRemoveExisting,
  onRemovePending,
  onAddFiles,
}: ImageAttachmentsFieldProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  return (
    <div>
      <div className="flex flex-wrap gap-3">
        {existingIds.map((id) => (
          <ThumbFrame key={id} onRemove={() => onRemoveExisting(id)}>
            <StoredImage
              id={id}
              alt="Attachment"
              className="h-full w-full rounded-lg border border-slate-200 object-cover"
            />
          </ThumbFrame>
        ))}
        {pending.map((img) => (
          <ThumbFrame
            key={img.previewUrl}
            onRemove={() => onRemovePending(img.previewUrl)}
          >
            <img
              src={img.previewUrl}
              alt="Attachment"
              className="h-full w-full rounded-lg border border-slate-200 object-cover"
            />
          </ThumbFrame>
        ))}
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="flex h-20 w-20 flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-slate-300 text-slate-400 transition hover:border-indigo-400 hover:text-indigo-500"
        >
          <ImageIcon className="h-6 w-6" />
          <span className="text-[11px] font-medium">Add</span>
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            onAddFiles(e.target.files);
            e.target.value = "";
          }}
        />
      </div>
      <p className="mt-1 text-xs text-slate-500">
        Images are resized and compressed automatically before saving.
      </p>
    </div>
  );
}

function ThumbFrame({
  onRemove,
  children,
}: {
  onRemove: () => void;
  children: ReactNode;
}) {
  return (
    <div className="group relative h-20 w-20">
      {children}
      <button
        type="button"
        aria-label="Remove image"
        onClick={onRemove}
        className="absolute -right-1.5 -top-1.5 rounded-full bg-navy-950 p-0.5 text-white opacity-0 shadow transition group-hover:opacity-100"
      >
        <XIcon className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
