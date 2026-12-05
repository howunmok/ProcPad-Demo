import { useState, type FormEvent } from "react";
import {
  addNoteType,
  deleteNoteType,
  renameNoteType,
} from "../lib/noteTypes";
import type { NoteTypeDoc } from "../lib/types";
import { useToast } from "./Toast";
import { Modal } from "./Modal";
import { CheckCircleIcon, PencilIcon, PlusIcon, TrashIcon, XIcon } from "./icons";

interface ManageNoteTypesModalProps {
  noteTypes: NoteTypeDoc[];
  onClose: () => void;
}

export function ManageNoteTypesModal({
  noteTypes,
  onClose,
}: ManageNoteTypesModalProps) {
  const showToast = useToast();

  const [newName, setNewName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);

  const nameExists = (name: string, exceptId?: string) =>
    noteTypes.some(
      (t) => t.id !== exceptId && t.name.toLowerCase() === name.toLowerCase()
    );

  const onAdd = async (e: FormEvent) => {
    e.preventDefault();
    const name = newName.trim();
    if (!name) return;
    if (nameExists(name)) {
      showToast("That type already exists", "error");
      return;
    }
    setBusy(true);
    try {
      await addNoteType(name);
      setNewName("");
      showToast("Type added");
    } catch {
      showToast("Adding failed — try again", "error");
    } finally {
      setBusy(false);
    }
  };

  const onRename = async (noteType: NoteTypeDoc) => {
    const name = draft.trim();
    if (!name || name === noteType.name) {
      setEditingId(null);
      return;
    }
    if (nameExists(name, noteType.id)) {
      showToast("That type already exists", "error");
      return;
    }
    setBusy(true);
    try {
      await renameNoteType(noteType.id, noteType.name, name);
      showToast("Type renamed — notes updated");
      setEditingId(null);
    } catch {
      showToast("Renaming failed — try again", "error");
    } finally {
      setBusy(false);
    }
  };

  const onDelete = async (noteType: NoteTypeDoc) => {
    setBusy(true);
    try {
      const result = await deleteNoteType(noteType.id, noteType.name);
      if (result === "in-use") {
        showToast(
          `"${noteType.name}" still has notes — move or delete them first`,
          "error"
        );
      } else {
        showToast("Type deleted");
      }
    } catch {
      showToast("Deleting failed — try again", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title="Manage note types" onClose={onClose} maxWidth="max-w-md">
      <p className="mb-4 text-sm text-slate-500">
        Renaming a type also updates every note that uses it. A type can only
        be deleted when no notes use it.
      </p>

      <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
        {noteTypes.map((noteType) => (
          <li key={noteType.id} className="flex items-center gap-2 px-3 py-2">
            {editingId === noteType.id ? (
              <>
                <input
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void onRename(noteType);
                    }
                  }}
                  autoFocus
                  className="flex-1 rounded-md border border-slate-300 px-2 py-1 text-sm outline-none transition-all duration-150 hover:border-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                />
                <button
                  type="button"
                  aria-label="Save name"
                  disabled={busy}
                  onClick={() => void onRename(noteType)}
                  className="rounded-md p-1.5 text-emerald-600 transition hover:bg-emerald-50 disabled:opacity-50"
                >
                  <CheckCircleIcon className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="Cancel renaming"
                  onClick={() => setEditingId(null)}
                  className="rounded-md p-1.5 text-slate-400 transition hover:bg-slate-100"
                >
                  <XIcon className="h-4 w-4" />
                </button>
              </>
            ) : (
              <>
                <span className="flex-1 truncate text-sm text-slate-700">
                  {noteType.name}
                </span>
                <button
                  type="button"
                  aria-label={`Rename ${noteType.name}`}
                  disabled={busy}
                  onClick={() => {
                    setEditingId(noteType.id);
                    setDraft(noteType.name);
                  }}
                  className="rounded-md p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
                >
                  <PencilIcon className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label={`Delete ${noteType.name}`}
                  disabled={busy}
                  onClick={() => void onDelete(noteType)}
                  className="rounded-md p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                >
                  <TrashIcon className="h-4 w-4" />
                </button>
              </>
            )}
          </li>
        ))}
        {noteTypes.length === 0 && (
          <li className="px-3 py-4 text-center text-sm text-slate-400">
            No types — add one below.
          </li>
        )}
      </ul>

      <form onSubmit={onAdd} className="mt-4 flex gap-2">
        <input
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="New type name"
          className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none transition-all duration-150 placeholder:text-slate-400 hover:border-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
        />
        <button
          type="submit"
          disabled={busy || !newName.trim()}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:opacity-50"
        >
          <PlusIcon className="h-4 w-4" />
          Add
        </button>
      </form>
    </Modal>
  );
}
