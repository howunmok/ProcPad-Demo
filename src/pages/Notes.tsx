import { useEffect, useMemo, useState } from "react";
import { deleteNote, subscribeNotes } from "../lib/notes";
import {
  seedDefaultNoteTypes,
  subscribeNoteTypes,
} from "../lib/noteTypes";
import { categoryBadgeClass } from "../lib/colors";
import { auth } from "../lib/firebase";
import type { Note, NoteTypeDoc } from "../lib/types";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../components/Toast";
import { Spinner } from "../components/Spinner";
import { EmptyState } from "../components/EmptyState";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { NoteFormModal } from "../components/NoteFormModal";
import { ManageNoteTypesModal } from "../components/ManageNoteTypesModal";
import { Modal } from "../components/Modal";
import { Lightbox } from "../components/Lightbox";
import { getCachedImage, StoredImage } from "../components/StoredImage";
import {
  CalendarIcon,
  NotesIcon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
  TrashIcon,
} from "../components/icons";

const FALLBACK_BADGE = "bg-slate-100 text-slate-600 ring-slate-500/20";

// Preview cards show at most this many body characters/lines before "See more".
const PREVIEW_CHAR_LIMIT = 220;
const PREVIEW_LINE_LIMIT = 5;

function isTruncated(body: string): boolean {
  return (
    body.length > PREVIEW_CHAR_LIMIT ||
    body.split("\n").length > PREVIEW_LINE_LIMIT
  );
}

function formatDate(iso: string): string {
  const date = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function Notes() {
  const showToast = useToast();
  const { user } = useAuth();
  const canEdit = user !== null;

  const [notes, setNotes] = useState<Note[] | null>(null);
  const [noteTypes, setNoteTypes] = useState<NoteTypeDoc[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [typeFilter, setTypeFilter] = useState("All");
  const [tagFilter, setTagFilter] = useState("All");
  const [search, setSearch] = useState("");

  const [editorTarget, setEditorTarget] = useState<Note | null | "new">(null);
  const [managingTypes, setManagingTypes] = useState(false);
  const [viewTarget, setViewTarget] = useState<Note | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Note | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  useEffect(() => {
    return subscribeNotes(setNotes, () => setLoadError(true));
  }, []);

  useEffect(() => {
    return subscribeNoteTypes((list) => {
      setNoteTypes(list);
      // First run on a fresh project: create the default types
      // (requires a signed-in user, since writes are authenticated).
      if (list.length === 0 && auth.currentUser) void seedDefaultNoteTypes();
    }, () => setLoadError(true));
  }, []);

  const badgeByType = useMemo(() => {
    const map = new Map<string, string>();
    (noteTypes ?? []).forEach((t, i) => {
      map.set(t.name, categoryBadgeClass(undefined, i));
    });
    return map;
  }, [noteTypes]);

  const allTags = useMemo(() => {
    if (!notes) return [];
    return [...new Set(notes.flatMap((n) => n.tags))].sort((a, b) =>
      a.localeCompare(b)
    );
  }, [notes]);

  // Query already returns newest-first by date.
  const filtered = useMemo(() => {
    if (!notes) return [];
    const term = search.trim().toLowerCase();
    return notes.filter((n) => {
      if (typeFilter !== "All" && n.type !== typeFilter) return false;
      if (tagFilter !== "All" && !n.tags.includes(tagFilter)) return false;
      if (!term) return true;
      return (
        n.title.toLowerCase().includes(term) ||
        n.body.toLowerCase().includes(term) ||
        n.tags.some((tag) => tag.toLowerCase().includes(term))
      );
    });
  }, [notes, typeFilter, tagFilter, search]);

  const loading = notes === null || noteTypes === null;

  return (
    <div>
      {/* Page header */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Notes</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Meeting minutes, training takeaways and quick reminders.
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={() => setEditorTarget("new")}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-700"
          >
            <PlusIcon className="h-4 w-4" />
            New note
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {["All", ...(noteTypes ?? []).map((t) => t.name)].map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTypeFilter(t)}
              className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
                typeFilter === t
                  ? "bg-navy-900 text-white shadow-sm"
                  : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
              }`}
            >
              {t}
            </button>
          ))}
          {canEdit && (
            <button
              type="button"
              onClick={() => setManagingTypes(true)}
              title="Rename, add or delete note types"
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium text-indigo-600 ring-1 ring-indigo-200 transition hover:bg-indigo-50"
            >
              <PencilIcon className="h-3.5 w-3.5" />
              Edit
            </button>
          )}
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative sm:w-64">
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title, body or tags…"
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
          <select
            value={tagFilter}
            onChange={(e) => setTagFilter(e.target.value)}
            aria-label="Filter by tag"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 sm:w-44"
          >
            <option value="All">All tags</option>
            {allTags.map((tag) => (
              <option key={tag} value={tag}>
                {tag}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Content */}
      {loadError ? (
        <EmptyState
          icon={<NotesIcon className="h-7 w-7" />}
          title="Couldn't load notes"
          description="Check your connection and Firestore rules, then reload the page."
        />
      ) : loading ? (
        <Spinner label="Loading notes…" />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<NotesIcon className="h-7 w-7" />}
          title={notes.length === 0 ? "No notes yet" : "No matches found"}
          description={
            notes.length === 0
              ? "Capture meeting minutes and training takeaways so nothing gets lost."
              : "Try a different type, tag or search term."
          }
          action={
            notes.length === 0 && canEdit ? (
              <button
                type="button"
                onClick={() => setEditorTarget("new")}
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-700"
              >
                <PlusIcon className="h-4 w-4" />
                New note
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((note) => (
            <NoteCard
              key={note.id}
              note={note}
              canEdit={canEdit}
              badgeClass={badgeByType.get(note.type) ?? FALLBACK_BADGE}
              onSeeMore={() => setViewTarget(note)}
              onEdit={() => setEditorTarget(note)}
              onDelete={() => setDeleteTarget(note)}
              onImageClick={setLightboxUrl}
            />
          ))}
        </div>
      )}

      {/* Dialogs */}
      {editorTarget !== null && (
        <NoteFormModal
          note={editorTarget === "new" ? null : editorTarget}
          noteTypes={noteTypes ?? []}
          onClose={() => setEditorTarget(null)}
        />
      )}

      {managingTypes && (
        <ManageNoteTypesModal
          noteTypes={noteTypes ?? []}
          onClose={() => setManagingTypes(false)}
        />
      )}

      {viewTarget && (
        <NoteViewModal
          note={viewTarget}
          badgeClass={badgeByType.get(viewTarget.type) ?? FALLBACK_BADGE}
          onClose={() => setViewTarget(null)}
          onImageClick={setLightboxUrl}
        />
      )}

      {deleteTarget && (
        <ConfirmDialog
          title="Delete note"
          message={`"${deleteTarget.title}" and its attached images will be permanently deleted.`}
          onConfirm={async () => {
            await deleteNote(deleteTarget);
            showToast("Note deleted");
            setDeleteTarget(null);
          }}
          onClose={() => setDeleteTarget(null)}
        />
      )}

      {lightboxUrl && (
        <Lightbox url={lightboxUrl} onClose={() => setLightboxUrl(null)} />
      )}
    </div>
  );
}

interface NoteCardProps {
  note: Note;
  canEdit: boolean;
  badgeClass: string;
  onSeeMore: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onImageClick: (url: string) => void;
}

function NoteCard({
  note,
  canEdit,
  badgeClass,
  onSeeMore,
  onEdit,
  onDelete,
  onImageClick,
}: NoteCardProps) {
  const truncated = isTruncated(note.body);
  const imageIds = note.imageIds ?? [];

  return (
    <article className="flex flex-col rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition hover:shadow-md">
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${badgeClass}`}
          >
            {note.type}
          </span>
          <span className="inline-flex items-center gap-1 text-xs text-slate-500">
            <CalendarIcon className="h-3.5 w-3.5" />
            {formatDate(note.date)}
          </span>
        </div>
        {canEdit && (
          <div className="flex gap-0.5">
            <button
              type="button"
              aria-label="Edit note"
              onClick={onEdit}
              className="rounded-md p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            >
              <PencilIcon className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Delete note"
              onClick={onDelete}
              className="rounded-md p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
            >
              <TrashIcon className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      <h3 className="mt-2 break-words text-sm font-semibold text-slate-900">
        {note.title}
      </h3>

      {note.body && (
        <p className="mt-1.5 line-clamp-5 whitespace-pre-wrap break-words text-[13px] leading-relaxed text-slate-600">
          {note.body}
        </p>
      )}

      {truncated && (
        <button
          type="button"
          onClick={onSeeMore}
          className="mt-1 self-start text-xs font-semibold text-indigo-600 transition hover:text-indigo-700"
        >
          …See more
        </button>
      )}

      {imageIds.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {imageIds.map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                const data = getCachedImage(id);
                if (data) onImageClick(data);
              }}
              className="overflow-hidden rounded-md border border-slate-200 transition hover:ring-2 hover:ring-indigo-500/40"
            >
              <StoredImage
                id={id}
                alt="Note attachment thumbnail"
                className="h-12 w-12 object-cover"
              />
            </button>
          ))}
        </div>
      )}

      {note.tags.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {note.tags.map((tag) => (
            <span
              key={tag}
              className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600"
            >
              {tag}
            </span>
          ))}
        </div>
      )}
    </article>
  );
}

interface NoteViewModalProps {
  note: Note;
  badgeClass: string;
  onClose: () => void;
  onImageClick: (url: string) => void;
}

function NoteViewModal({
  note,
  badgeClass,
  onClose,
  onImageClick,
}: NoteViewModalProps) {
  const imageIds = note.imageIds ?? [];

  return (
    <Modal title={note.title} onClose={onClose}>
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${badgeClass}`}
        >
          {note.type}
        </span>
        <span className="inline-flex items-center gap-1 text-xs text-slate-500">
          <CalendarIcon className="h-3.5 w-3.5" />
          {formatDate(note.date)}
        </span>
      </div>

      {note.body && (
        <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-700">
          {note.body}
        </p>
      )}

      {imageIds.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {imageIds.map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                const data = getCachedImage(id);
                if (data) onImageClick(data);
              }}
              className="overflow-hidden rounded-md border border-slate-200 transition hover:ring-2 hover:ring-indigo-500/40"
            >
              <StoredImage
                id={id}
                alt="Note attachment"
                className="h-20 w-20 object-cover"
              />
            </button>
          ))}
        </div>
      )}

      {note.tags.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-1.5">
          {note.tags.map((tag) => (
            <span
              key={tag}
              className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600"
            >
              {tag}
            </span>
          ))}
        </div>
      )}
    </Modal>
  );
}
