import { useEffect, useMemo, useState } from "react";
import { deleteTemplate, subscribeTemplates } from "../lib/templates";
import {
  seedDefaultCategories,
  subscribeCategories,
} from "../lib/categories";
import { extractPlaceholderFields } from "../lib/placeholders";
import { categoryBadgeClass } from "../lib/colors";
import { htmlToPlainText, sanitizeRichHtml } from "../lib/richText";
import type { Category, Template } from "../lib/types";
import { useAuth, useCanEdit } from "../context/AuthContext";
import { useCopyToClipboard } from "../hooks/useCopyToClipboard";
import { useToast } from "../components/Toast";
import { EmptyState } from "../components/EmptyState";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { TemplateFormModal } from "../components/TemplateFormModal";
import { ManageCategoriesModal } from "../components/ManageCategoriesModal";
import { PlaceholderDialog } from "../components/PlaceholderDialog";
import { GroupCopyDialog, groupItems } from "../components/GroupCopyDialog";
import { EmailCopyDialog } from "../components/EmailCopyDialog";
import { Lightbox } from "../components/Lightbox";
import { getCachedImage, StoredImage } from "../components/StoredImage";
import { SearchInput } from "../components/SearchInput";
import { PageHeader } from "../components/PageHeader";
import { Button, IconButton } from "../components/Button";
import { FilterPill } from "../components/FilterPill";
import { SkeletonRows } from "../components/Skeleton";
import {
  ChevronDownIcon,
  CopyIcon,
  EnvelopeIcon,
  InfoIcon,
  PencilIcon,
  PlusIcon,
  StackIcon,
  TemplatesIcon,
  TrashIcon,
} from "../components/icons";

const FALLBACK_BADGE = "bg-slate-100 text-slate-600 ring-slate-500/20";

export function Templates() {
  const showToast = useToast();
  const copy = useCopyToClipboard();
  const { user, isAdmin } = useAuth();
  // Any signed-in user can create; only an item's creator can change it.
  const canEdit = user !== null;
  const canEditItem = useCanEdit();

  const [templates, setTemplates] = useState<Template[] | null>(null);
  const [categories, setCategories] = useState<Category[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [subFilter, setSubFilter] = useState("All");
  const [tagFilter, setTagFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const [editorTarget, setEditorTarget] = useState<Template | null | "new">(null);
  const [managingCategories, setManagingCategories] = useState(false);
  const [fillTarget, setFillTarget] = useState<Template | null>(null);
  const [groupTarget, setGroupTarget] = useState<Template | null>(null);
  const [emailTarget, setEmailTarget] = useState<Template | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Template | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  useEffect(() => {
    return subscribeTemplates(setTemplates, () => setLoadError(true));
  }, []);

  useEffect(() => {
    return subscribeCategories(setCategories, () => setLoadError(true));
  }, []);

  // First run on a fresh project: create the default categories (only the
  // admin may write the shared category list).
  useEffect(() => {
    if (categories?.length === 0 && isAdmin) void seedDefaultCategories();
  }, [categories, isAdmin]);

  const topCategories = useMemo(
    () => (categories ?? []).filter((c) => !c.parentId),
    [categories]
  );

  const subsOfSelected = useMemo(() => {
    const parent = topCategories.find((c) => c.name === categoryFilter);
    if (!parent) return [];
    return (categories ?? []).filter((c) => c.parentId === parent.id);
  }, [categories, topCategories, categoryFilter]);

  const badgeByCategory = useMemo(() => {
    const map = new Map<string, string>();
    topCategories.forEach((c, i) => {
      map.set(c.name, categoryBadgeClass(c.color, i));
    });
    return map;
  }, [topCategories]);

  const allTags = useMemo(() => {
    if (!templates) return [];
    return [...new Set(templates.flatMap((t) => t.tags))].sort((a, b) =>
      a.localeCompare(b)
    );
  }, [templates]);

  /** How many templates sit in each category, for the filter pill badges. */
  const countByCategory = useMemo(() => {
    const map = new Map<string, number>();
    (templates ?? []).forEach((t) => {
      map.set(t.category, (map.get(t.category) ?? 0) + 1);
    });
    return map;
  }, [templates]);

  const filtered = useMemo(() => {
    if (!templates) return [];
    const term = search.trim().toLowerCase();
    return templates.filter((t) => {
      if (categoryFilter !== "All" && t.category !== categoryFilter) return false;
      if (
        categoryFilter !== "All" &&
        subFilter !== "All" &&
        (t.subcategory ?? "") !== subFilter
      )
        return false;
      if (tagFilter !== "All" && !t.tags.includes(tagFilter)) return false;
      if (!term) return true;
      const searchableBody = t.bodyIsHtml ? htmlToPlainText(t.body) : t.body;
      return (
        t.title.toLowerCase().includes(term) ||
        searchableBody.toLowerCase().includes(term) ||
        (t.note ?? "").toLowerCase().includes(term) ||
        t.tags.some((tag) => tag.toLowerCase().includes(term))
      );
    });
  }, [templates, categoryFilter, subFilter, tagFilter, search]);

  const copyText = async (text: string, html?: string) => {
    const ok = await copy(text, html);
    showToast(
      ok ? "Copied to clipboard" : "Copy failed — try again",
      ok ? "success" : "error"
    );
    if (ok) setFillTarget(null);
  };

  const onCopyClick = (template: Template) => {
    if ((template.kind ?? "single") === "group") {
      setGroupTarget(template);
    } else if (template.hasEmailTitle) {
      setEmailTarget(template);
    } else if (extractPlaceholderFields(template.body).length > 0) {
      setFillTarget(template);
    } else if (template.bodyIsHtml) {
      const html = sanitizeRichHtml(template.body);
      void copyText(htmlToPlainText(html), html);
    } else {
      void copyText(template.body);
    }
  };

  const loading = templates === null || categories === null;
  const filtersActive =
    categoryFilter !== "All" ||
    subFilter !== "All" ||
    tagFilter !== "All" ||
    search.trim() !== "";

  const clearFilters = () => {
    setCategoryFilter("All");
    setSubFilter("All");
    setTagFilter("All");
    setSearch("");
  };

  return (
    <div>
      <PageHeader
        icon={<TemplatesIcon className="h-5 w-5" />}
        title="Template Wordings"
        description="Reusable wordings for emails, filings and requests — one click to copy."
        count={templates?.length}
        countLabel="templates saved"
        actions={
          canEdit && (
            <Button
              onClick={() => setEditorTarget("new")}
              icon={<PlusIcon className="h-4 w-4" />}
            >
              New template
            </Button>
          )
        }
      />

      {/* Filters */}
      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {["All", ...topCategories.map((c) => c.name)].map((cat) => (
            <FilterPill
              key={cat}
              active={categoryFilter === cat}
              count={
                cat === "All"
                  ? templates?.length ?? 0
                  : countByCategory.get(cat) ?? 0
              }
              onClick={() => {
                setCategoryFilter(cat);
                setSubFilter("All");
              }}
            >
              {cat}
            </FilterPill>
          ))}
          {isAdmin && (
            <button
              type="button"
              onClick={() => setManagingCategories(true)}
              title="Rename, add or delete categories"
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

      {/* Subcategory filter (shown when the selected category has subcategories) */}
      {subsOfSelected.length > 0 && (
        <div className="-mt-2 mb-5 flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs font-medium uppercase tracking-wide text-slate-400">
            {categoryFilter} ›
          </span>
          {["All", ...subsOfSelected.map((s) => s.name)].map((sub) => (
            <FilterPill
              key={sub}
              compact
              active={subFilter === sub}
              onClick={() => setSubFilter(sub)}
            >
              {sub}
            </FilterPill>
          ))}
        </div>
      )}

      {/* Content */}
      {loadError ? (
        <EmptyState
          icon={<TemplatesIcon className="h-7 w-7" />}
          title="Couldn't load templates"
          description="Check your connection and Firestore rules, then reload the page."
        />
      ) : loading ? (
        <SkeletonRows rows={7} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<TemplatesIcon className="h-7 w-7" />}
          title={
            templates.length === 0 ? "No templates yet" : "No matches found"
          }
          description={
            templates.length === 0
              ? "Create your first reusable wording — you'll never copy-paste from Excel again."
              : "Try a different search term or category."
          }
          action={
            templates.length === 0 ? (
              canEdit ? (
                <Button
                  onClick={() => setEditorTarget("new")}
                  icon={<PlusIcon className="h-4 w-4" />}
                >
                  New template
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
        <div className="surface animate-fade-in divide-y divide-slate-100">
          {filtered.map((template) => (
            <TemplateRow
              key={template.id}
              template={template}
              canEdit={canEditItem(template)}
              badgeClass={badgeByCategory.get(template.category) ?? FALLBACK_BADGE}
              expanded={expandedId === template.id}
              onToggle={() =>
                setExpandedId((prev) =>
                  prev === template.id ? null : template.id
                )
              }
              onCopy={() => onCopyClick(template)}
              onEdit={() => setEditorTarget(template)}
              onDelete={() => setDeleteTarget(template)}
              onImageClick={setLightboxUrl}
            />
          ))}
        </div>
      )}

      {/* Dialogs */}
      {editorTarget !== null && (
        <TemplateFormModal
          template={editorTarget === "new" ? null : editorTarget}
          categories={categories ?? []}
          canAddCategories={isAdmin}
          onClose={() => setEditorTarget(null)}
        />
      )}

      {managingCategories && (
        <ManageCategoriesModal
          categories={categories ?? []}
          onClose={() => setManagingCategories(false)}
        />
      )}

      {groupTarget && (
        <GroupCopyDialog
          template={groupTarget}
          onClose={() => setGroupTarget(null)}
        />
      )}

      {emailTarget && (
        <EmailCopyDialog
          template={emailTarget}
          onClose={() => setEmailTarget(null)}
        />
      )}

      {fillTarget && (
        <PlaceholderDialog
          templateTitle={fillTarget.title}
          body={fillTarget.body}
          bodyIsHtml={fillTarget.bodyIsHtml}
          onCopy={(text, html) => void copyText(text, html)}
          onClose={() => setFillTarget(null)}
        />
      )}

      {deleteTarget && (
        <ConfirmDialog
          title="Delete template"
          message={`"${deleteTarget.title}" and its attached images will be permanently deleted.`}
          onConfirm={async () => {
            await deleteTemplate(deleteTarget);
            showToast("Template deleted");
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

interface TemplateRowProps {
  template: Template;
  canEdit: boolean;
  badgeClass: string;
  expanded: boolean;
  onToggle: () => void;
  onCopy: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onImageClick: (url: string) => void;
}

function TemplateRow({
  template,
  canEdit,
  badgeClass,
  expanded,
  onToggle,
  onCopy,
  onEdit,
  onDelete,
  onImageClick,
}: TemplateRowProps) {
  const isGroup = (template.kind ?? "single") === "group";
  const itemCount = isGroup ? groupItems(template.body).length : 0;
  const isEmail = !isGroup && Boolean(template.hasEmailTitle);
  const fieldCount = extractPlaceholderFields(template.body).length;

  return (
    <div
      className={`first:rounded-t-xl last:rounded-b-xl ${expanded ? "bg-slate-50/60" : ""}`}
    >
      {/* Compact row */}
      <div className="group relative flex items-center gap-2 px-3 py-2 transition-colors duration-150 hover:bg-slate-50/80 sm:px-4">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={expanded}
          className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
        >
          <ChevronDownIcon
            className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${
              expanded ? "rotate-180" : ""
            }`}
          />
          <span
            className={`hidden shrink-0 rounded-md px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset sm:inline-flex ${badgeClass}`}
          >
            {template.category}
          </span>
          {template.subcategory && (
            <span className="hidden shrink-0 rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-500 sm:inline-flex">
              › {template.subcategory}
            </span>
          )}
          <span className="truncate text-sm font-medium text-slate-800">
            {template.title}
          </span>
          {template.note && (
            <InfoIcon className="h-4 w-4 shrink-0 text-amber-500" />
          )}
          {isGroup && (
            <span
              className="hidden shrink-0 items-center gap-1 rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-600 md:inline-flex"
              title={`Group list — ${itemCount} item${itemCount !== 1 ? "s" : ""} to copy one by one`}
            >
              <StackIcon className="h-3 w-3" />
              {itemCount}
            </span>
          )}
          {isEmail && (
            <span
              className="hidden shrink-0 items-center rounded-full bg-indigo-50 p-1 text-indigo-500 md:inline-flex"
              title="Has a separate email title — copy title and content separately"
            >
              <EnvelopeIcon className="h-3 w-3" />
            </span>
          )}
          {!isGroup && fieldCount > 0 && (
            <span
              className="hidden shrink-0 rounded-full bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-500 md:inline"
              title={`${fieldCount} fill-in / dropdown field${fieldCount > 1 ? "s" : ""}`}
            >
              {fieldCount}
            </span>
          )}
          <span className="hidden min-w-0 flex-1 gap-1.5 overflow-hidden lg:flex">
            {template.tags.slice(0, 3).map((tag) => (
              <span
                key={tag}
                className="shrink-0 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500"
              >
                {tag}
              </span>
            ))}
          </span>
        </button>

        <div className="flex shrink-0 items-center gap-0.5">
          <Button
            size="sm"
            variant="soft"
            onClick={onCopy}
            icon={<CopyIcon className="h-3.5 w-3.5" />}
          >
            Copy
          </Button>
          {canEdit && (
            <>
              <IconButton label="Edit template" onClick={onEdit}>
                <PencilIcon className="h-4 w-4" />
              </IconButton>
              <IconButton
                label="Delete template"
                tone="danger"
                onClick={onDelete}
              >
                <TrashIcon className="h-4 w-4" />
              </IconButton>
            </>
          )}
        </div>

        {/* Usage-note tooltip on hover */}
        {template.note && (
          <div className="pointer-events-none absolute left-3 right-3 top-full z-20 hidden group-hover:block sm:left-10 sm:right-auto sm:max-w-lg">
            <div className="mt-1 flex items-start gap-2 whitespace-pre-wrap break-words rounded-lg bg-navy-950 px-3 py-2 text-xs leading-relaxed text-slate-100 shadow-xl">
              <InfoIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
              <span>{template.note}</span>
            </div>
          </div>
        )}
      </div>

      {/* Expanded detail */}
      {expanded && (
        <div className="px-3 pb-4 sm:px-5 sm:pl-11">
          <div className="mb-2 flex flex-wrap items-center gap-1.5 sm:hidden">
            <span
              className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${badgeClass}`}
            >
              {template.category}
            </span>
            {template.subcategory && (
              <span className="inline-flex rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-500">
                › {template.subcategory}
              </span>
            )}
          </div>
          {template.note && (
            <div className="mb-2.5 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-800">
              <InfoIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span className="whitespace-pre-wrap break-words">
                {template.note}
              </span>
            </div>
          )}
          {isEmail && template.emailTitle && (
            <div className="mb-2.5">
              <span className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                Email title
              </span>
              <p className="mt-0.5 whitespace-pre-wrap break-words rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-[13px] font-medium text-slate-700">
                {template.emailTitle}
              </p>
            </div>
          )}
          {template.bodyIsHtml ? (
            <div
              className="rich-content rounded-lg border border-slate-200 bg-white px-3.5 py-3 text-[13px] leading-relaxed text-slate-600"
              dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(template.body) }}
            />
          ) : (
            <div className="whitespace-pre-wrap break-words rounded-lg border border-slate-200 bg-white px-3.5 py-3 text-[13px] leading-relaxed text-slate-600">
              {template.body}
            </div>
          )}

          {template.tags.length > 0 && (
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {template.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}

          {template.imageIds.length > 0 && (
            <div className="mt-2.5 flex flex-wrap gap-2">
              {template.imageIds.map((id) => (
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
                    alt="Template attachment thumbnail"
                    className="h-14 w-14 object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
