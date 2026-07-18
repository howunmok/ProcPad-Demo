import { useEffect, useState, type FormEvent } from "react";
import { createGuideline, updateGuideline } from "../lib/guidelines";
import { deleteImageById, uploadTemplateImage } from "../lib/images";
import type { Guideline } from "../lib/types";
import { useToast } from "./Toast";
import { Modal } from "./Modal";
import { TagInput } from "./TagInput";
import {
  ImageAttachmentsField,
  type PendingImage,
} from "./ImageAttachmentsField";

interface GuidelineFormModalProps {
  guideline: Guideline | null;
  onClose: () => void;
}

export function GuidelineFormModal({
  guideline,
  onClose,
}: GuidelineFormModalProps) {
  const showToast = useToast();

  const [title, setTitle] = useState(guideline?.title ?? "");
  const [body, setBody] = useState(guideline?.body ?? "");
  const [tags, setTags] = useState<string[]>(guideline?.tags ?? []);
  const [existingIds, setExistingIds] = useState<string[]>(
    guideline?.imageIds ?? []
  );
  const [removedIds, setRemovedIds] = useState<string[]>([]);
  const [pendingImages, setPendingImages] = useState<PendingImage[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Release object URLs when the modal unmounts.
  useEffect(() => {
    return () => {
      pendingImages.forEach((p) => URL.revokeObjectURL(p.previewUrl));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const addFiles = (files: FileList | null) => {
    if (!files) return;
    const images = Array.from(files).filter((f) => f.type.startsWith("image/"));
    setPendingImages((prev) => [
      ...prev,
      ...images.map((file) => ({ file, previewUrl: URL.createObjectURL(file) })),
    ]);
  };

  const inputClass =
    "w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20";

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) {
      setError("Title and procedure are required.");
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const uploadedIds = await Promise.all(
        pendingImages.map((p) => uploadTemplateImage(p.file))
      );
      const input = {
        title: title.trim(),
        body,
        tags,
        imageIds: [...existingIds, ...uploadedIds],
      };
      if (guideline) {
        await updateGuideline(guideline.id, input);
      } else {
        await createGuideline(input);
      }
      // Clean up images the user removed from an existing guideline.
      await Promise.allSettled(removedIds.map(deleteImageById));
      showToast(guideline ? "Guideline updated" : "Guideline created");
      onClose();
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : "Saving failed. Please check your connection and try again."
      );
      setSaving(false);
    }
  };

  return (
    <Modal
      title={guideline ? "Edit guideline" : "New guideline"}
      onClose={onClose}
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <label htmlFor="gl-title" className="mb-1 block text-sm font-medium text-slate-700">
            Title
          </label>
          <input
            id="gl-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. How to process a fleet policy renewal"
            autoFocus
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="gl-body" className="mb-1 block text-sm font-medium text-slate-700">
            Procedure
          </label>
          <textarea
            id="gl-body"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={12}
            placeholder={"1. Open the client file in the BMS…\n2. Verify the policy number and effective date…\n3. …"}
            className={`${inputClass} resize-y leading-relaxed`}
          />
          <p className="mt-1 text-xs text-slate-500">
            Write the steps line by line — numbering them (1. 2. 3.) keeps the
            procedure easy to follow.
          </p>
        </div>

        <div>
          <span className="mb-1 block text-sm font-medium text-slate-700">
            Screenshots / images
          </span>
          <ImageAttachmentsField
            existingIds={existingIds}
            pending={pendingImages}
            onRemoveExisting={(id) => {
              setExistingIds((prev) => prev.filter((i) => i !== id));
              setRemovedIds((prev) => [...prev, id]);
            }}
            onRemovePending={(previewUrl) => {
              URL.revokeObjectURL(previewUrl);
              setPendingImages((prev) =>
                prev.filter((p) => p.previewUrl !== previewUrl)
              );
            }}
            onAddFiles={addFiles}
          />
        </div>

        <div>
          <span className="mb-1 block text-sm font-medium text-slate-700">Tags</span>
          <TagInput tags={tags} onChange={setTags} />
        </div>

        {error && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:opacity-60"
          >
            {saving ? "Saving…" : guideline ? "Save changes" : "Create guideline"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
