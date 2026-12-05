import { useEffect, useRef, useState, type FormEvent } from "react";
import { createTemplate, updateTemplate } from "../lib/templates";
import { addCategory } from "../lib/categories";
import { CATEGORY_COLOR_KEYS } from "../lib/colors";
import { deleteImageById, uploadTemplateImage } from "../lib/images";
import {
  htmlToPlainText,
  plainTextToHtml,
  sanitizeRichHtml,
} from "../lib/richText";
import type { Category, Template, TemplateKind } from "../lib/types";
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

const ADD_CATEGORY_VALUE = "__add_category__";
const ADD_SUBCATEGORY_VALUE = "__add_subcategory__";

interface TemplateFormModalProps {
  /** When set, the modal edits this template; otherwise it creates a new one. */
  template: Template | null;
  categories: Category[];
  /** Whether to offer "Add new (sub)category" — the category list is admin-only. */
  canAddCategories: boolean;
  onClose: () => void;
}

export function TemplateFormModal({
  template,
  categories,
  canAddCategories,
  onClose,
}: TemplateFormModalProps) {
  const showToast = useToast();
  const groupBodyRef = useRef<HTMLTextAreaElement>(null);
  const richEditorRef = useRef<HTMLDivElement>(null);

  const topCategories = categories.filter((c) => !c.parentId);

  const [title, setTitle] = useState(template?.title ?? "");
  const [kind, setKind] = useState<TemplateKind>(template?.kind ?? "single");
  const [category, setCategory] = useState(
    template?.category ?? topCategories[0]?.name ?? ""
  );
  const [subcategory, setSubcategory] = useState(template?.subcategory ?? "");
  const [addingCategory, setAddingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [addingSubcategory, setAddingSubcategory] = useState(false);
  const [newSubcategoryName, setNewSubcategoryName] = useState("");

  const parentCategory = topCategories.find((c) => c.name === category);
  const subcategories = categories.filter(
    (c) => c.parentId && c.parentId === parentCategory?.id
  );
  const [body, setBody] = useState(() => {
    if (!template) return "";
    if (template.kind === "group") return template.body;
    // Single-kind bodies are edited as HTML; migrate legacy plain text once.
    return template.bodyIsHtml ? template.body : plainTextToHtml(template.body);
  });
  const [hasEmailTitle, setHasEmailTitle] = useState(
    template?.hasEmailTitle ?? false
  );
  const [emailTitle, setEmailTitle] = useState(template?.emailTitle ?? "");
  const [note, setNote] = useState(template?.note ?? "");
  const [tags, setTags] = useState<string[]>(template?.tags ?? []);
  const [existingIds, setExistingIds] = useState<string[]>(
    template?.imageIds ?? []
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

  /** Replaces the textarea selection with `build(selectedText)` and refocuses (group kind). */
  const insertInGroupBody = (build: (selected: string) => string) => {
    const el = groupBodyRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const inserted = build(body.slice(start, end));
    setBody(body.slice(0, start) + inserted + body.slice(end));
    requestAnimationFrame(() => {
      el.focus();
      const cursor = start + inserted.length;
      el.setSelectionRange(cursor, cursor);
    });
  };

  /** Inserts `build(selectedText)` at the caret in the rich editor (single kind). */
  const insertInRichBody = (build: (selected: string) => string) => {
    const el = richEditorRef.current;
    const selection = window.getSelection();
    const hasSelectionInEditor =
      el && selection && !selection.isCollapsed && el.contains(selection.anchorNode);
    const snippet = build(hasSelectionInEditor ? selection!.toString() : "");
    el?.focus();
    document.execCommand("insertText", false, snippet);
    // The editor's onInput fires for execCommand-driven changes, syncing `body`.
  };

  const insertSnippet = (build: (selected: string) => string) => {
    if (kind === "group") insertInGroupBody(build);
    else insertInRichBody(build);
  };

  const onAddSubcategory = async () => {
    const name = newSubcategoryName.trim();
    if (!name || !parentCategory) return;
    const existing = subcategories.find(
      (c) => c.name.toLowerCase() === name.toLowerCase()
    );
    if (existing) {
      setSubcategory(existing.name);
    } else {
      try {
        await addCategory(
          name,
          CATEGORY_COLOR_KEYS[0],
          parentCategory.id
        );
        setSubcategory(name);
        showToast(`Subcategory "${name}" added`);
      } catch {
        showToast("Adding subcategory failed — try again", "error");
        return;
      }
    }
    setNewSubcategoryName("");
    setAddingSubcategory(false);
  };

  const onAddCategory = async () => {
    const name = newCategoryName.trim();
    if (!name) return;
    const existing = topCategories.find(
      (c) => c.name.toLowerCase() === name.toLowerCase()
    );
    if (existing) {
      setCategory(existing.name);
      setSubcategory("");
    } else {
      try {
        // Auto-assign the next palette color; it can be changed in Manage categories.
        await addCategory(
          name,
          CATEGORY_COLOR_KEYS[topCategories.length % CATEGORY_COLOR_KEYS.length]
        );
        setCategory(name);
        setSubcategory("");
        showToast(`Category "${name}" added`);
      } catch {
        showToast("Adding category failed — try again", "error");
        return;
      }
    }
    setNewCategoryName("");
    setAddingCategory(false);
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const isBodyEmpty =
      kind === "group" ? !body.trim() : htmlToPlainText(body) === "";
    if (!title.trim() || isBodyEmpty) {
      setError("Title and body are required.");
      return;
    }
    if (!category) {
      setError("Pick or add a category first.");
      return;
    }
    if (kind === "single" && hasEmailTitle && !emailTitle.trim()) {
      setError("Enter the email title, or uncheck the email title option.");
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const uploadedIds = await Promise.all(
        pendingImages.map((p) => uploadTemplateImage(p.file))
      );
      const useEmailTitle = kind === "single" && hasEmailTitle;
      const isRichBody = kind === "single";
      const input = {
        title: title.trim(),
        kind,
        body: isRichBody ? sanitizeRichHtml(body) : body,
        bodyIsHtml: isRichBody,
        category,
        subcategory,
        hasEmailTitle: useEmailTitle,
        emailTitle: useEmailTitle ? emailTitle.trim() : "",
        note: note.trim(),
        tags,
        imageIds: [...existingIds, ...uploadedIds],
      };
      if (template) {
        await updateTemplate(template.id, input);
      } else {
        await createTemplate(input);
      }
      // Clean up images the user removed from an existing template.
      await Promise.allSettled(removedIds.map(deleteImageById));
      showToast(template ? "Template updated" : "Template created");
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
      title={template ? "Edit template" : "New template"}
      onClose={onClose}
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="tpl-title" className="mb-1 block text-sm font-medium text-slate-700">
              Title
            </label>
            <input
              id="tpl-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Request for updated vehicle list"
              autoFocus
              className={FORM_INPUT_CLASS}
            />
          </div>
          <div>
            <label htmlFor="tpl-category" className="mb-1 block text-sm font-medium text-slate-700">
              Category
            </label>
            {addingCategory ? (
              <div className="flex gap-2">
                <input
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void onAddCategory();
                    }
                  }}
                  autoFocus
                  placeholder="New category name"
                  className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none transition-all duration-150 placeholder:text-slate-400 hover:border-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                />
                <button
                  type="button"
                  aria-label="Add category"
                  onClick={() => void onAddCategory()}
                  className="rounded-lg bg-indigo-600 px-3 text-white transition hover:bg-indigo-700"
                >
                  <PlusIcon className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="Cancel adding category"
                  onClick={() => {
                    setAddingCategory(false);
                    setNewCategoryName("");
                  }}
                  className="rounded-lg border border-slate-300 px-3 text-slate-500 transition hover:bg-slate-50"
                >
                  <XIcon className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <select
                id="tpl-category"
                value={category}
                onChange={(e) => {
                  if (e.target.value === ADD_CATEGORY_VALUE) {
                    setAddingCategory(true);
                  } else {
                    setCategory(e.target.value);
                    setSubcategory("");
                    setAddingSubcategory(false);
                  }
                }}
                className={`${FORM_INPUT_CLASS} bg-white`}
              >
                {/* Keep an unknown current value selectable (e.g. category renamed elsewhere). */}
                {category && !topCategories.some((c) => c.name === category) && (
                  <option value={category}>{category}</option>
                )}
                {topCategories.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))}
                {canAddCategories && (
                  <option value={ADD_CATEGORY_VALUE}>＋ Add new category…</option>
                )}
              </select>
            )}
          </div>
          <div>
            <label htmlFor="tpl-subcategory" className="mb-1 block text-sm font-medium text-slate-700">
              Subcategory{" "}
              <span className="font-normal text-slate-400">(optional)</span>
            </label>
            {addingSubcategory ? (
              <div className="flex gap-2">
                <input
                  value={newSubcategoryName}
                  onChange={(e) => setNewSubcategoryName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void onAddSubcategory();
                    }
                  }}
                  autoFocus
                  placeholder="New subcategory name"
                  className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none transition-all duration-150 placeholder:text-slate-400 hover:border-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                />
                <button
                  type="button"
                  aria-label="Add subcategory"
                  onClick={() => void onAddSubcategory()}
                  className="rounded-lg bg-indigo-600 px-3 text-white transition hover:bg-indigo-700"
                >
                  <PlusIcon className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="Cancel adding subcategory"
                  onClick={() => {
                    setAddingSubcategory(false);
                    setNewSubcategoryName("");
                  }}
                  className="rounded-lg border border-slate-300 px-3 text-slate-500 transition hover:bg-slate-50"
                >
                  <XIcon className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <select
                id="tpl-subcategory"
                value={subcategory}
                onChange={(e) => {
                  if (e.target.value === ADD_SUBCATEGORY_VALUE) {
                    setAddingSubcategory(true);
                  } else {
                    setSubcategory(e.target.value);
                  }
                }}
                className={`${FORM_INPUT_CLASS} bg-white`}
              >
                <option value="">None</option>
                {subcategory &&
                  !subcategories.some((c) => c.name === subcategory) && (
                    <option value={subcategory}>{subcategory}</option>
                  )}
                {subcategories.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))}
                {parentCategory && canAddCategories && (
                  <option value={ADD_SUBCATEGORY_VALUE}>
                    ＋ Add new subcategory…
                  </option>
                )}
              </select>
            )}
          </div>
        </div>

        <div>
          <span className="mb-1 block text-sm font-medium text-slate-700">
            Template type
          </span>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setKind("single")}
              className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
                kind === "single"
                  ? "bg-navy-900 text-white shadow-sm"
                  : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
              }`}
            >
              Single wording
            </button>
            <button
              type="button"
              onClick={() => setKind("group")}
              className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
                kind === "group"
                  ? "bg-navy-900 text-white shadow-sm"
                  : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
              }`}
            >
              Group list (copy one by one)
            </button>
          </div>
          {kind === "group" && (
            <p className="mt-1 text-xs text-slate-500">
              For sets like e-doc file names: each line becomes its own item
              with a Copy button in a popup.
            </p>
          )}
        </div>

        {kind === "single" && (
          <div>
            <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={hasEmailTitle}
                onChange={(e) => setHasEmailTitle(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 accent-indigo-600"
              />
              This template has a separate email title (subject line)
            </label>
            {hasEmailTitle && (
              <div className="mt-2">
                <label htmlFor="tpl-email-title" className="mb-1 block text-sm font-medium text-slate-700">
                  Email title
                </label>
                <input
                  id="tpl-email-title"
                  value={emailTitle}
                  onChange={(e) => setEmailTitle(e.target.value)}
                  placeholder="e.g. CARRIER1 NB EFF {{DATE}} — {{INSURED NAME}}"
                  className={FORM_INPUT_CLASS}
                />
                <p className="mt-1 text-xs text-slate-500">
                  Copy will show the title and body as two separate items to
                  copy one after the other.
                </p>
              </div>
            )}
          </div>
        )}

        <div>
          <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="tpl-body" className="block text-sm font-medium text-slate-700">
              {kind === "group" ? "Items — one per line" : hasEmailTitle ? "Content" : "Body"}
            </label>
            <div className="flex gap-1.5">
              <button
                type="button"
                title="Insert a fill-in field (or select text first to turn it into one)"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() =>
                  insertSnippet((sel) => `{{${sel || "field name"}}}`)
                }
                className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-200"
              >
                + Fill-in field
              </button>
              <button
                type="button"
                title="Insert a dropdown of wordings (select text first to make it the first option)"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() =>
                  insertSnippet(
                    (sel) => `{{${sel || "first option"} | second option}}`
                  )
                }
                className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-200"
              >
                + Dropdown choices
              </button>
              <button
                type="button"
                title="Insert a checklist where several items can be ticked (select text first to make it the first item)"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() =>
                  insertSnippet(
                    (sel) =>
                      `{{[${sel || "first item"} | second item | third item]}}`
                  )
                }
                className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-200"
              >
                + Selection
              </button>
            </div>
          </div>
          {kind === "group" ? (
            <textarea
              id="tpl-body"
              ref={groupBodyRef}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={9}
              placeholder={
                "CARRIER1 NB EFF {{DATE}}\nCARRIER1 RWL EFF {{DATE}}\nCARRIER1 CNX EFF {{DATE}}\nNOTICE EFF {{DATE}}"
              }
              className={`${FORM_INPUT_CLASS} resize-y font-mono`}
            />
          ) : (
            <>
              <RichTextEditor
                ref={richEditorRef}
                value={body}
                onChange={setBody}
                placeholder="Hi {{underwriter name}}, please find attached…"
              />
              <p className="mt-1 text-xs text-slate-500">
                Bold, italic, underline, lists and indent — this formatting
                is preserved when pasted into Outlook or Word.
              </p>
            </>
          )}
          <p className="mt-1 text-xs leading-relaxed text-slate-500">
            <code className="rounded bg-slate-100 px-1 py-0.5">{"{{insured name}}"}</code>{" "}
            asks you to type a value when copying
            {kind === "group" && " (once, applied to every line)"}.{" "}
            <code className="rounded bg-slate-100 px-1 py-0.5">{"{{Hi | Hello | Good day}}"}</code>{" "}
            shows a dropdown to pick one wording — so one template covers all
            its small variations. Leave one option empty, e.g.{" "}
            <code className="rounded bg-slate-100 px-1 py-0.5">{"{{Hi | | Hello}}"}</code>,
            to add a "(blank)" choice that inserts nothing. Options can contain
            their own fill-in fields too —{" "}
            <code className="rounded bg-slate-100 px-1 py-0.5">
              {"{{Hi {{name}} | Dear {{name}} | To whom it may concern}}"}
            </code>{" "}
            asks for the name only when you pick an option that uses it.
            Wrap the options in square brackets, e.g.{" "}
            <code className="rounded bg-slate-100 px-1 py-0.5">
              {"{{documents: [Policy | Invoice | Receipt]}}"}
            </code>
            , to get a checklist: tick any number of items and they are
            inserted together, separated by commas.
          </p>
        </div>

        <div>
          <label htmlFor="tpl-note" className="mb-1 block text-sm font-medium text-slate-700">
            Usage note{" "}
            <span className="font-normal text-slate-400">(optional)</span>
          </label>
          <textarea
            id="tpl-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={2}
            placeholder="e.g. Only for fleet renewals — double-check the policy number before sending"
            className={`${FORM_INPUT_CLASS} resize-y`}
          />
          <p className="mt-1 text-xs text-slate-500">
            Shown when you hover the template in the list — a reminder of how
            or when to use it.
          </p>
        </div>

        <div>
          <span className="mb-1 block text-sm font-medium text-slate-700">Tags</span>
          <TagInput tags={tags} onChange={setTags} />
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
            {saving
              ? "Saving…"
              : template
                ? "Save changes"
                : "Create template"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
