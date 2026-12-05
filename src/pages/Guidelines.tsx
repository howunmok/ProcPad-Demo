import { useEffect, useMemo, useState } from "react";
import type { Timestamp } from "firebase/firestore";
import { deleteGuideline, subscribeGuidelines } from "../lib/guidelines";
import { htmlToPlainText, sanitizeRichHtml } from "../lib/richText";
import type { Guideline } from "../lib/types";
import { useAuth, useCanEdit } from "../context/AuthContext";
import { useCopyToClipboard } from "../hooks/useCopyToClipboard";
import { useToast } from "../components/Toast";
import { EmptyState } from "../components/EmptyState";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { GuidelineFormModal } from "../components/GuidelineFormModal";
import { Lightbox } from "../components/Lightbox";
import { getCachedImage, StoredImage } from "../components/StoredImage";
import { SearchInput } from "../components/SearchInput";
import { PageHeader } from "../components/PageHeader";
import { Button, IconButton } from "../components/Button";
import { FORM_INPUT_CLASS } from "../components/formStyles";
import {
  ArrowLeftIcon,
  BookIcon,
  CopyIcon,
  PencilIcon,
  PlusIcon,
  TrashIcon,
} from "../components/icons";

function formatUpdated(ts: Timestamp | null): string {
  if (!ts) return "just now";
  return ts.toDate().toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

/** Readable plain text for search and the clipboard fallback. */
function guidelineText(guideline: Guideline): string {
  return guideline.bodyIsHtml
    ? htmlToPlainText(guideline.body)
    : guideline.body;
}

export function Guidelines() {
  const showToast = useToast();
  const copy = useCopyToClipboard();
  const { user } = useAuth();
  // Any signed-in user can create; only a guideline's creator can change it.
  const canEdit = user !== null;
  const canEditItem = useCanEdit();

  /** Copies a procedure, keeping its formatting for Outlook/Word. */
  const copyGuideline = async (guideline: Guideline) => {
    const html = guideline.bodyIsHtml
      ? sanitizeRichHtml(guideline.body)
      : undefined;
    const ok = await copy(guidelineText(guideline), html);
    showToast(
      ok ? "Procedure copied" : "Copy failed — try again",
      ok ? "success" : "error"
    );
  };

  const [guidelines, setGuidelines] = useState<Guideline[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [search, setSearch] = useState("");
  const [tagFilter, setTagFilter] = useState("All");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [editorTarget, setEditorTarget] = useState<Guideline | null | "new">(null);
  const [deleteTarget, setDeleteTarget] = useState<Guideline | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  useEffect(() => {
    return subscribeGuidelines(setGuidelines, () => setLoadError(true));
  }, []);

  const allTags = useMemo(() => {
    if (!guidelines) return [];
    return [...new Set(guidelines.flatMap((g) => g.tags))].sort((a, b) =>
      a.localeCompare(b)
    );
  }, [guidelines]);

  const filtered = useMemo(() => {
    if (!guidelines) return [];
    const term = search.trim().toLowerCase();
    return guidelines.filter((g) => {
      if (tagFilter !== "All" && !g.tags.includes(tagFilter)) return false;
      if (!term) return true;
      return (
        g.title.toLowerCase().includes(term) ||
        guidelineText(g).toLowerCase().includes(term) ||
        g.tags.some((tag) => tag.toLowerCase().includes(term))
      );
    });
  }, [guidelines, search, tagFilter]);

  const selected =
    (guidelines ?? []).find((g) => g.id === selectedId) ?? null;

  return (
    <div>
      <PageHeader
        icon={<BookIcon className="h-5 w-5" />}
        title="Guidelines"
        description="Your working procedures manual — step-by-step, with screenshots."
        count={guidelines?.length}
        countLabel="procedures documented"
        actions={
          canEdit && (
            <Button
              onClick={() => setEditorTarget("new")}
              icon={<PlusIcon className="h-4 w-4" />}
            >
              New guideline
            </Button>
          )
        }
      />

      {loadError ? (
        <EmptyState
          icon={<BookIcon className="h-7 w-7" />}
          title="Couldn't load guidelines"
          description="Check your connection and Firestore rules, then reload the page."
        />
      ) : guidelines === null ? (
        <div className="gap-5 lg:grid lg:grid-cols-[19rem_1fr]">
          <div className="surface space-y-3 p-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="skeleton h-5 w-full" />
            ))}
          </div>
          <div className="surface hidden space-y-3 p-6 lg:block">
            <div className="skeleton h-7 w-2/3" />
            <div className="skeleton h-3 w-full" />
            <div className="skeleton h-3 w-11/12" />
            <div className="skeleton h-3 w-4/5" />
          </div>
        </div>
      ) : guidelines.length === 0 ? (
        <EmptyState
          icon={<BookIcon className="h-7 w-7" />}
          title="No guidelines yet"
          description="Document a procedure once, and you'll never have to remember every step again."
          action={
            canEdit ? (
              <Button
                onClick={() => setEditorTarget("new")}
                icon={<PlusIcon className="h-4 w-4" />}
              >
                New guideline
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="gap-5 lg:grid lg:grid-cols-[19rem_1fr] lg:items-start">
          {/* ------------------- Index (table of contents) ------------------- */}
          <div className={selected ? "hidden lg:block" : ""}>
            <div className="space-y-2">
              <SearchInput
                value={search}
                onChange={setSearch}
                placeholder="Search guidelines…"
              />
              <select
                value={tagFilter}
                onChange={(e) => setTagFilter(e.target.value)}
                aria-label="Filter by tag"
                className={`${FORM_INPUT_CLASS} bg-white`}
              >
                <option value="All">All tags</option>
                {allTags.map((tag) => (
                  <option key={tag} value={tag}>
                    {tag}
                  </option>
                ))}
              </select>
            </div>

            <nav className="surface mt-3 overflow-hidden">
              {filtered.length === 0 ? (
                <p className="px-4 py-6 text-center text-sm text-slate-400">
                  No matches found.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {filtered.map((guideline) => {
                    const active = guideline.id === selectedId;
                    return (
                      <li key={guideline.id}>
                        <button
                          type="button"
                          onClick={() => setSelectedId(guideline.id)}
                          className={`flex w-full items-start gap-2.5 px-3.5 py-3 text-left transition ${
                            active
                              ? "border-l-[3px] border-indigo-500 bg-indigo-50/70"
                              : "border-l-[3px] border-transparent hover:bg-slate-50"
                          }`}
                        >
                          <BookIcon
                            className={`mt-0.5 h-4 w-4 shrink-0 ${
                              active ? "text-indigo-600" : "text-slate-300"
                            }`}
                          />
                          <span className="min-w-0">
                            <span
                              className={`block truncate text-sm font-medium ${
                                active ? "text-indigo-900" : "text-slate-700"
                              }`}
                            >
                              {guideline.title}
                            </span>
                            {guideline.tags.length > 0 && (
                              <span className="mt-1 flex flex-wrap gap-1">
                                {guideline.tags.slice(0, 3).map((tag) => (
                                  <span
                                    key={tag}
                                    className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500"
                                  >
                                    {tag}
                                  </span>
                                ))}
                              </span>
                            )}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </nav>
          </div>

          {/* ------------------- Document view ------------------- */}
          <div className={selected ? "" : "hidden lg:block"}>
            {selected ? (
              <article className="surface animate-fade-in">
                <header className="border-b border-slate-100 px-5 py-4 sm:px-7 sm:py-5">
                  <button
                    type="button"
                    onClick={() => setSelectedId(null)}
                    className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-indigo-600 transition hover:text-indigo-700 lg:hidden"
                  >
                    <ArrowLeftIcon className="h-4 w-4" />
                    All guidelines
                  </button>
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="break-words text-xl font-semibold text-slate-900 sm:text-2xl">
                      {selected.title}
                    </h2>
                    <div className="flex shrink-0 gap-0.5">
                      <IconButton
                        label="Copy procedure"
                        onClick={() => void copyGuideline(selected)}
                      >
                        <CopyIcon className="h-4 w-4" />
                      </IconButton>
                      {canEditItem(selected) && (
                        <>
                          <IconButton
                            label="Edit guideline"
                            onClick={() => setEditorTarget(selected)}
                          >
                            <PencilIcon className="h-4 w-4" />
                          </IconButton>
                          <IconButton
                            label="Delete guideline"
                            tone="danger"
                            onClick={() => setDeleteTarget(selected)}
                          >
                            <TrashIcon className="h-4 w-4" />
                          </IconButton>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                    <span>Last updated {formatUpdated(selected.updatedAt)}</span>
                    {selected.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-md bg-indigo-50 px-2 py-0.5 font-medium text-indigo-700"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </header>

                <div className="px-5 py-5 sm:px-7 sm:py-6">
                  {selected.bodyIsHtml ? (
                    <div
                      className="rich-content max-w-3xl break-words text-sm leading-7 text-slate-700"
                      dangerouslySetInnerHTML={{
                        __html: sanitizeRichHtml(selected.body),
                      }}
                    />
                  ) : (
                    <p className="max-w-3xl whitespace-pre-wrap break-words text-sm leading-7 text-slate-700">
                      {selected.body}
                    </p>
                  )}

                  {(selected.imageIds ?? []).length > 0 && (
                    <div className="mt-6">
                      <h3 className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-400">
                        Screenshots
                      </h3>
                      <div className="grid gap-3 sm:grid-cols-2">
                        {(selected.imageIds ?? []).map((id) => (
                          <button
                            key={id}
                            type="button"
                            onClick={() => {
                              const data = getCachedImage(id);
                              if (data) setLightboxUrl(data);
                            }}
                            className="overflow-hidden rounded-lg border border-slate-200 transition hover:ring-2 hover:ring-indigo-500/40"
                          >
                            <StoredImage
                              id={id}
                              alt="Procedure screenshot"
                              className="h-44 w-full object-cover"
                            />
                          </button>
                        ))}
                      </div>
                      <p className="mt-1.5 text-xs text-slate-400">
                        Click an image to view it full size.
                      </p>
                    </div>
                  )}
                </div>
              </article>
            ) : (
              <div className="flex h-64 flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white/60 text-center">
                <BookIcon className="mb-2 h-7 w-7 text-slate-300" />
                <p className="text-sm text-slate-500">
                  Select a guideline to read the procedure.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Dialogs */}
      {editorTarget !== null && (
        <GuidelineFormModal
          guideline={editorTarget === "new" ? null : editorTarget}
          onClose={() => setEditorTarget(null)}
        />
      )}

      {deleteTarget && (
        <ConfirmDialog
          title="Delete guideline"
          message={`"${deleteTarget.title}" and its attached images will be permanently deleted.`}
          onConfirm={async () => {
            await deleteGuideline(deleteTarget);
            if (selectedId === deleteTarget.id) setSelectedId(null);
            showToast("Guideline deleted");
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
