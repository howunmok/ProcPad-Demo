import { useEffect, useMemo, useState } from "react";
import { deleteNote, subscribeNotes } from "../lib/notes";
import {
  seedDefaultNoteTypes,
  subscribeNoteTypes,
} from "../lib/noteTypes";
import { categoryBadgeClass } from "../lib/colors";
import { htmlToPlainText, sanitizeRichHtml } from "../lib/richText";
import type { Note, NoteTypeDoc } from "../lib/types";
import { useAuth, useCanEdit } from "../context/AuthContext";
import { useCopyToClipboard } from "../hooks/useCopyToClipboard";
import { useToast } from "../components/Toast";
import { EmptyState } from "../components/EmptyState";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { NoteFormModal } from "../components/NoteFormModal";
import { ManageNoteTypesModal } from "../components/ManageNoteTypesModal";
import { Modal } from "../components/Modal";
import { Lightbox } from "../components/Lightbox";
import { getCachedImage, StoredImage } from "../components/StoredImage";
import { SearchInput } from "../components/SearchInput";
import { PageHeader } from "../components/PageHeader";
import { Button, IconButton } from "../components/Button";
import { FilterPill } from "../components/FilterPill";
import { SkeletonCards } from "../components/Skeleton";
import {
  CalendarIcon,
  CopyIcon,
  NotesIcon,
  PencilIcon,
  PlusIcon,
  TrashIcon,
} from "../components/icons";

const FALLBACK_BADGE = "bg-slate-100 text-slate-600 ring-slate-500/20";

// Preview cards show at most this many body characters/lines before "See more".
const PREVIEW_CHAR_LIMIT = 220;
const PREVIEW_LINE_LIMIT = 5;

/** Readable plain text for previews, truncation checks and search. */
function noteText(note: Note): string {
  return note.bodyIsHtml ? htmlToPlainText(note.body) : note.body;
}

function isTruncated(text: string): boolean {
  return (
    text.length > PREVIEW_CHAR_LIMIT ||
    text.split("\n").length > PREVIEW_LINE_LIMIT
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
  const copy = useCopyToClipboard();
  const { user, isAdmin } = useAuth();
  // Any signed-in user can create; only a note's creator can change it.
  const canEdit = user !== null;
  const canEditItem = useCanEdit();

  /** Copies a note's body, keeping bold/lists when pasted into Outlook/Word. */
  const copyNote = async (note: Note) => {
    const html = note.bodyIsHtml ? sanitizeRichHtml(note.body) : undefined;
    const ok = await copy(noteText(note), html);
    showToast(
      ok ? "Note copied" : "Copy failed — try again",
      ok ? "success" : "error"
    );
  };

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
    return subscribeNoteTypes(setNoteTypes, () => setLoadError(true));
  }, []);

  // First run on a fresh project: create the default types (only the admin
  // may write the shared note-type list).
  useEffect(() => {
    if (noteTypes?.length === 0 && isAdmin) void seedDefaultNoteTypes();
  }, [noteTypes, isAdmin]);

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
        noteText(n).toLowerCase().includes(term) ||
        n.tags.some((tag) => tag.toLowerCase().includes(term))
      );
    });
  }, [notes, typeFilter, tagFilter, search]);

  const loading = notes === null || noteTypes === null;
  const filtersActive =
    typeFilter !== "All" || tagFilter !== "All" || search.trim() !== "";

  const clearFilters = () => {
    setTypeFilter("All");
    setTagFilter("All");
    setSearch("");
  };

  return (
    <div>
      <PageHeader
        icon={<NotesIcon className="h-5 w-5" />}
        title="Notes"
        description="Meeting minutes, training takeaways and quick reminders."
        count={notes?.length}
        countLabel="notes saved"
        actions={
          canEdit && (
            <Button
              onClick={() => setEditorTarget("new")}
              icon={<PlusIcon className="h-4 w-4" />}
            >
              New note
            </Button>
          )
        }
      />

      {/* Filters */}
      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {["All", ...(noteTypes ?? []).map((t) => t.name)].map((t) => (
            <FilterPill
              key={t}
              active={typeFilter === t}
              count={
                t === "All"
                  ? notes?.length ?? 0
                  : (notes ?? []).filter((n) => n.type === t).length
              }
              onClick={() => setTypeFilter(t)}
            >
              {t}
            </FilterPill>
          ))}
          {isAdmin && (
            <button
              type="button"
              onClick={() => setManagingTypes(true)}
              title="Rename, add or delete note types"
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium text-indigo-600 ring-1 ring-indigo-200 transition hover:bg-indigo-50 hover:ring-indigo-300"
            >
              <PencilIcon className="h-3.5 w-3.5" />
              Edit
            </button>
          )}
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search title, body or tags…"
            className="sm:w-64"
          />
          <select
            value={tagFilter}
            onChange={(e) => setTagFilter(e.target.value)}
            aria-label="Filter by tag"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm shadow-sm outline-none transition-all duration-150 hover:border-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 sm:w-44"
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
        <SkeletonCards />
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
            notes.length === 0 ? (
              canEdit ? (
                <Button
                  onClick={() => setEditorTarget("new")}
                  icon={<PlusIcon className="h-4 w-4" />}
                >
                  New note
                </Button>
              ) : undefined
            ) : filtersActive ? (
              <Button variant="secondary" onClick={clearFilters}>
                Clear filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((note) => (
            <NoteCard
              key={note.id}
              note={note}
              canEdit={canEditItem(note)}
              onCopy={() => void copyNote(note)}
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
          canAddTypes={isAdmin}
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
          onCopy={() => void copyNote(viewTarget)}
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
  onCopy: () => void;
  onSeeMore: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onImageClick: (url: string) => void;
}

function NoteCard({
  note,
  canEdit,
  badgeClass,
  onCopy,
  onSeeMore,
  onEdit,
  onDelete,
  onImageClick,
}: NoteCardProps) {
  const plainBody = noteText(note);
  const truncated = isTruncated(plainBody);
  const imageIds = note.imageIds ?? [];

  return (
    <article className="surface animate-fade-in flex flex-col p-4 transition-all duration-150 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md">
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
        <div className="flex gap-0.5">
          {note.body && (
            <IconButton label="Copy note" onClick={onCopy}>
              <CopyIcon className="h-4 w-4" />
            </IconButton>
          )}
          {canEdit && (
            <>
              <IconButton label="Edit note" onClick={onEdit}>
                <PencilIcon className="h-4 w-4" />
              </IconButton>
              <IconButton label="Delete note" tone="danger" onClick={onDelete}>
                <TrashIcon className="h-4 w-4" />
              </IconButton>
            </>
          )}
        </div>
      </div>

      <h3 className="mt-2 break-words text-sm font-semibold text-slate-900">
        {note.title}
      </h3>

      {plainBody && (
        <p className="mt-1.5 line-clamp-5 whitespace-pre-wrap break-words text-[13px] leading-relaxed text-slate-600">
          {plainBody}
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
  onCopy: () => void;
  onClose: () => void;
  onImageClick: (url: string) => void;
}

function NoteViewModal({
  note,
  badgeClass,
  onCopy,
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
        {note.body && (
          <Button
            size="sm"
            variant="soft"
            onClick={onCopy}
            icon={<CopyIcon className="h-3.5 w-3.5" />}
            className="ml-auto"
          >
            Copy
          </Button>
        )}
      </div>

      {note.body &&
        (note.bodyIsHtml ? (
          <div
            className="rich-content mt-3 break-words text-sm leading-relaxed text-slate-700"
            dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(note.body) }}
          />
        ) : (
          <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-700">
            {note.body}
          </p>
        ))}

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
