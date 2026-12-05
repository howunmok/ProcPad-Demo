import { useEffect, useState, type FormEvent } from "react";
import { createNote, updateNote } from "../lib/notes";
import { addNoteType } from "../lib/noteTypes";
import { deleteImageById, uploadTemplateImage } from "../lib/images";
import { plainTextToHtml, sanitizeRichHtml } from "../lib/richText";
import type { Note, NoteTypeDoc } from "../lib/types";
import { useToast } from "./Toast";
import { Modal } from "./Modal";
import { TagInput } from "./TagInput";
import { RichTextEditor } from "./RichTextEditor";
import {
  ImageAttachmentsField,
  type PendingImage,
} from "./ImageAttachmentsField";
import { FORM_INPUT_CLASS } from "./formStyles";
import { PlusIcon, XIcon } from "./icons";

const ADD_TYPE_VALUE = "__add_type__";

function todayISO(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

interface NoteFormModalProps {
  note: Note | null;
  noteTypes: NoteTypeDoc[];
  /** Whether to offer "Add new type" — the note-type list is admin-only. */
  canAddTypes: boolean;
  onClose: () => void;
}

export function NoteFormModal({
  note,
  noteTypes,
  canAddTypes,
  onClose,
}: NoteFormModalProps) {
  const showToast = useToast();

  const [type, setType] = useState(note?.type ?? noteTypes[0]?.name ?? "");
  const [addingType, setAddingType] = useState(false);
  const [newTypeName, setNewTypeName] = useState("");
  const [date, setDate] = useState(note?.date ?? todayISO());
  const [title, setTitle] = useState(note?.title ?? "");
  const [body, setBody] = useState(() => {
    if (!note) return "";
    // Bodies are edited as HTML; migrate legacy plain text once.
    return note.bodyIsHtml ? note.body : plainTextToHtml(note.body);
  });
  const [tags, setTags] = useState<string[]>(note?.tags ?? []);
  const [existingIds, setExistingIds] = useState<string[]>(
    note?.imageIds ?? []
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

  const onAddType = async () => {
    const name = newTypeName.trim();
    if (!name) return;
    const existing = noteTypes.find(
      (t) => t.name.toLowerCase() === name.toLowerCase()
    );
    if (existing) {
      setType(existing.name);
    } else {
      try {
        await addNoteType(name);
        setType(name);
        showToast(`Type "${name}" added`);
      } catch {
        showToast("Adding type failed — try again", "error");
        return;
      }
    }
    setNewTypeName("");
    setAddingType(false);
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !date) {
      setError("Title and date are required.");
      return;
    }
    if (!type) {
      setError("Pick or add a note type first.");
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const uploadedIds = await Promise.all(
        pendingImages.map((p) => uploadTemplateImage(p.file))
      );
      const input = {
        type,
        date,
        title: title.trim(),
        body: sanitizeRichHtml(body),
        bodyIsHtml: true,
        tags,
        imageIds: [...existingIds, ...uploadedIds],
      };
      if (note) {
        await updateNote(note.id, input);
      } else {
        await createNote(input);
      }
      // Clean up images the user removed from an existing note.
      await Promise.allSettled(removedIds.map(deleteImageById));
      showToast(note ? "Note updated" : "Note created");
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
    <Modal title={note ? "Edit note" : "New note"} onClose={onClose} maxWidth="max-w-xl">
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="note-type" className="mb-1 block text-sm font-medium text-slate-700">
              Type
            </label>
            {addingType ? (
              <div className="flex gap-2">
                <input
                  value={newTypeName}
                  onChange={(e) => setNewTypeName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void onAddType();
                    }
                  }}
                  autoFocus
                  placeholder="New type name"
                  className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none transition-all duration-150 placeholder:text-slate-400 hover:border-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                />
                <button
                  type="button"
                  aria-label="Add type"
                  onClick={() => void onAddType()}
                  className="rounded-lg bg-indigo-600 px-3 text-white transition hover:bg-indigo-700"
                >
                  <PlusIcon className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="Cancel adding type"
                  onClick={() => {
                    setAddingType(false);
                    setNewTypeName("");
                  }}
                  className="rounded-lg border border-slate-300 px-3 text-slate-500 transition hover:bg-slate-50"
                >
                  <XIcon className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <select
                id="note-type"
                value={type}
                onChange={(e) => {
                  if (e.target.value === ADD_TYPE_VALUE) {
                    setAddingType(true);
                  } else {
                    setType(e.target.value);
                  }
                }}
                className={`${FORM_INPUT_CLASS} bg-white`}
              >
                {/* Keep an unknown current value selectable (e.g. type renamed elsewhere). */}
                {type && !noteTypes.some((t) => t.name === type) && (
                  <option value={type}>{type}</option>
                )}
                {noteTypes.map((t) => (
                  <option key={t.id} value={t.name}>
                    {t.name}
                  </option>
                ))}
                {canAddTypes && (
                  <option value={ADD_TYPE_VALUE}>＋ Add new type…</option>
                )}
              </select>
            )}
          </div>
          <div>
            <label htmlFor="note-date" className="mb-1 block text-sm font-medium text-slate-700">
              Date
            </label>
            <input
              id="note-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className={FORM_INPUT_CLASS}
            />
          </div>
        </div>

        <div>
          <label htmlFor="note-title" className="mb-1 block text-sm font-medium text-slate-700">
            Title
          </label>
          <input
            id="note-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Fleet renewal training with Intact"
            autoFocus
            className={FORM_INPUT_CLASS}
          />
        </div>

        <div>
          <span className="mb-1 block text-sm font-medium text-slate-700">
            Body
          </span>
          <RichTextEditor
            value={body}
            onChange={setBody}
            placeholder="Write your notes here…"
          />
          <p className="mt-1 text-xs text-slate-500">
            Bold, italic, underline, lists and indent — this formatting is kept
            when the note is copied into Outlook or Word.
          </p>
        </div>

        <div>
          <span className="mb-1 block text-sm font-medium text-slate-700">
            Images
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
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-all duration-150 hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-medium text-white shadow-sm transition-all duration-150 hover:bg-indigo-700 hover:shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 disabled:opacity-60"
          >
            {saving ? "Saving…" : note ? "Save changes" : "Create note"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
