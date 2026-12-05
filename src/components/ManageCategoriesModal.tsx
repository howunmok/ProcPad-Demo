import { useState, type FormEvent } from "react";
import {
  addCategory,
  deleteCategory,
  deleteSubcategory,
  renameCategory,
  renameSubcategory,
  setCategoryColor,
} from "../lib/categories";
import {
  CATEGORY_COLOR_KEYS,
  CATEGORY_COLORS,
  isCategoryColor,
  type CategoryColor,
} from "../lib/colors";
import type { Category } from "../lib/types";
import { useToast } from "./Toast";
import { Modal } from "./Modal";
import { CheckCircleIcon, PencilIcon, PlusIcon, TrashIcon, XIcon } from "./icons";

interface ManageCategoriesModalProps {
  categories: Category[];
  onClose: () => void;
}

function colorOf(category: Category, index: number): CategoryColor {
  return isCategoryColor(category.color)
    ? category.color
    : CATEGORY_COLOR_KEYS[index % CATEGORY_COLOR_KEYS.length];
}

export function ManageCategoriesModal({
  categories,
  onClose,
}: ManageCategoriesModalProps) {
  const showToast = useToast();

  const parents = categories.filter((c) => !c.parentId);
  const childrenOf = (parentId: string) =>
    categories.filter((c) => c.parentId === parentId);

  const [newName, setNewName] = useState("");
  const [newColor, setNewColor] = useState<CategoryColor>(
    CATEGORY_COLOR_KEYS[parents.length % CATEGORY_COLOR_KEYS.length]
  );
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");
  const [draftColor, setDraftColor] = useState<CategoryColor>("sky");
  const [addingSubFor, setAddingSubFor] = useState<string | null>(null);
  const [newSubName, setNewSubName] = useState("");
  const [busy, setBusy] = useState(false);

  const parentNameExists = (name: string, exceptId?: string) =>
    parents.some(
      (c) => c.id !== exceptId && c.name.toLowerCase() === name.toLowerCase()
    );
  const siblingNameExists = (parentId: string, name: string, exceptId?: string) =>
    childrenOf(parentId).some(
      (c) => c.id !== exceptId && c.name.toLowerCase() === name.toLowerCase()
    );

  const onAddParent = async (e: FormEvent) => {
    e.preventDefault();
    const name = newName.trim();
    if (!name) return;
    if (parentNameExists(name)) {
      showToast("That category already exists", "error");
      return;
    }
    setBusy(true);
    try {
      await addCategory(name, newColor);
      setNewName("");
      setNewColor(
        CATEGORY_COLOR_KEYS[(parents.length + 1) % CATEGORY_COLOR_KEYS.length]
      );
      showToast("Category added");
    } catch {
      showToast("Adding failed — try again", "error");
    } finally {
      setBusy(false);
    }
  };

  const onAddSub = async (parent: Category, parentIndex: number) => {
    const name = newSubName.trim();
    if (!name) return;
    if (siblingNameExists(parent.id, name)) {
      showToast("That subcategory already exists", "error");
      return;
    }
    setBusy(true);
    try {
      await addCategory(name, colorOf(parent, parentIndex), parent.id);
      setNewSubName("");
      setAddingSubFor(null);
      showToast("Subcategory added");
    } catch {
      showToast("Adding failed — try again", "error");
    } finally {
      setBusy(false);
    }
  };

  const startEditing = (category: Category, index: number) => {
    setEditingId(category.id);
    setDraftName(category.name);
    setDraftColor(colorOf(category, index));
  };

  const onSaveEdit = async (category: Category, index: number) => {
    const name = draftName.trim();
    if (!name) return;
    const isSub = Boolean(category.parentId);
    const parent = isSub
      ? categories.find((c) => c.id === category.parentId)
      : undefined;

    const duplicate = isSub
      ? category.parentId
        ? siblingNameExists(category.parentId, name, category.id)
        : false
      : parentNameExists(name, category.id);
    if (name !== category.name && duplicate) {
      showToast(`That ${isSub ? "subcategory" : "category"} already exists`, "error");
      return;
    }

    setBusy(true);
    try {
      if (name !== category.name) {
        if (isSub && parent) {
          await renameSubcategory(category.id, parent.name, category.name, name);
        } else {
          await renameCategory(category.id, category.name, name);
        }
      }
      if (!isSub && draftColor !== colorOf(category, index)) {
        await setCategoryColor(category.id, draftColor);
      }
      showToast(isSub ? "Subcategory updated" : "Category updated");
      setEditingId(null);
    } catch {
      showToast("Saving failed — try again", "error");
    } finally {
      setBusy(false);
    }
  };

  const onDeleteParent = async (category: Category) => {
    setBusy(true);
    try {
      const result = await deleteCategory(
        category.id,
        category.name,
        childrenOf(category.id).length > 0
      );
      if (result === "has-subcategories") {
        showToast(
          `Delete the subcategories of "${category.name}" first`,
          "error"
        );
      } else if (result === "in-use") {
        showToast(
          `"${category.name}" still has templates — move or delete them first`,
          "error"
        );
      } else {
        showToast("Category deleted");
      }
    } catch {
      showToast("Deleting failed — try again", "error");
    } finally {
      setBusy(false);
    }
  };

  const onDeleteSub = async (sub: Category) => {
    const parent = categories.find((c) => c.id === sub.parentId);
    if (!parent) return;
    setBusy(true);
    try {
      const result = await deleteSubcategory(sub.id, parent.name, sub.name);
      if (result === "in-use") {
        showToast(
          `"${sub.name}" still has templates — move or delete them first`,
          "error"
        );
      } else {
        showToast("Subcategory deleted");
      }
    } catch {
      showToast("Deleting failed — try again", "error");
    } finally {
      setBusy(false);
    }
  };

  const editForm = (category: Category, index: number, isSub: boolean) => (
    <div className="flex-1 space-y-2.5">
      <div className="flex items-center gap-2">
        <input
          value={draftName}
          onChange={(e) => setDraftName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              void onSaveEdit(category, index);
            }
          }}
          autoFocus
          className="flex-1 rounded-md border border-slate-300 px-2 py-1 text-sm outline-none transition-all duration-150 hover:border-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
        />
        <button
          type="button"
          aria-label="Save"
          disabled={busy}
          onClick={() => void onSaveEdit(category, index)}
          className="rounded-md p-1.5 text-emerald-600 transition hover:bg-emerald-50 disabled:opacity-50"
        >
          <CheckCircleIcon className="h-4 w-4" />
        </button>
        <button
          type="button"
          aria-label="Cancel editing"
          onClick={() => setEditingId(null)}
          className="rounded-md p-1.5 text-slate-400 transition hover:bg-slate-100"
        >
          <XIcon className="h-4 w-4" />
        </button>
      </div>
      {!isSub && <ColorPicker value={draftColor} onChange={setDraftColor} />}
    </div>
  );

  return (
    <Modal title="Manage categories" onClose={onClose} maxWidth="max-w-md">
      <p className="mb-4 text-sm text-slate-500">
        Categories can hold subcategories for finer classification. Renaming
        updates every template that uses it; deleting requires the category to
        be empty first.
      </p>

      <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
        {parents.map((parent, parentIndex) => (
          <li key={parent.id} className="px-3 py-2">
            {/* Parent row */}
            {editingId === parent.id ? (
              editForm(parent, parentIndex, false)
            ) : (
              <div className="flex items-center gap-2.5">
                <span
                  className={`h-3 w-3 shrink-0 rounded-full ${CATEGORY_COLORS[colorOf(parent, parentIndex)].swatch}`}
                  aria-hidden
                />
                <span className="flex-1 truncate text-sm font-medium text-slate-700">
                  {parent.name}
                </span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setAddingSubFor(parent.id);
                    setNewSubName("");
                  }}
                  className="rounded-md px-1.5 py-1 text-[11px] font-semibold text-indigo-600 transition hover:bg-indigo-50 disabled:opacity-50"
                >
                  + Sub
                </button>
                <button
                  type="button"
                  aria-label={`Edit ${parent.name}`}
                  disabled={busy}
                  onClick={() => startEditing(parent, parentIndex)}
                  className="rounded-md p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
                >
                  <PencilIcon className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label={`Delete ${parent.name}`}
                  disabled={busy}
                  onClick={() => void onDeleteParent(parent)}
                  className="rounded-md p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                >
                  <TrashIcon className="h-4 w-4" />
                </button>
              </div>
            )}

            {/* Subcategory rows */}
            {(childrenOf(parent.id).length > 0 || addingSubFor === parent.id) && (
              <ul className="mt-1.5 space-y-1 border-l-2 border-slate-100 pl-4">
                {childrenOf(parent.id).map((sub) => (
                  <li key={sub.id} className="py-0.5">
                    {editingId === sub.id ? (
                      editForm(sub, parentIndex, true)
                    ) : (
                      <div className="flex items-center gap-2">
                        <span className="flex-1 truncate text-sm text-slate-600">
                          {sub.name}
                        </span>
                        <button
                          type="button"
                          aria-label={`Edit ${sub.name}`}
                          disabled={busy}
                          onClick={() => startEditing(sub, parentIndex)}
                          className="rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
                        >
                          <PencilIcon className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${sub.name}`}
                          disabled={busy}
                          onClick={() => void onDeleteSub(sub)}
                          className="rounded-md p-1 text-slate-400 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                        >
                          <TrashIcon className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </li>
                ))}
                {addingSubFor === parent.id && (
                  <li className="flex items-center gap-2 py-0.5">
                    <input
                      value={newSubName}
                      onChange={(e) => setNewSubName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          void onAddSub(parent, parentIndex);
                        }
                      }}
                      autoFocus
                      placeholder="New subcategory name"
                      className="flex-1 rounded-md border border-slate-300 px-2 py-1 text-sm outline-none transition-all duration-150 hover:border-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                    />
                    <button
                      type="button"
                      aria-label="Add subcategory"
                      disabled={busy || !newSubName.trim()}
                      onClick={() => void onAddSub(parent, parentIndex)}
                      className="rounded-md p-1.5 text-emerald-600 transition hover:bg-emerald-50 disabled:opacity-50"
                    >
                      <CheckCircleIcon className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label="Cancel adding subcategory"
                      onClick={() => setAddingSubFor(null)}
                      className="rounded-md p-1.5 text-slate-400 transition hover:bg-slate-100"
                    >
                      <XIcon className="h-4 w-4" />
                    </button>
                  </li>
                )}
              </ul>
            )}
          </li>
        ))}
        {parents.length === 0 && (
          <li className="px-3 py-4 text-center text-sm text-slate-400">
            No categories — add one below.
          </li>
        )}
      </ul>

      <form
        onSubmit={onAddParent}
        className="mt-4 space-y-2.5 rounded-lg border border-slate-200 bg-slate-50/60 p-3"
      >
        <div className="flex gap-2">
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="New category name"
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
        </div>
        <ColorPicker value={newColor} onChange={setNewColor} />
      </form>
    </Modal>
  );
}

function ColorPicker({
  value,
  onChange,
}: {
  value: CategoryColor;
  onChange: (color: CategoryColor) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {CATEGORY_COLOR_KEYS.map((key) => (
        <button
          key={key}
          type="button"
          aria-label={`Color ${key}`}
          title={key}
          onClick={() => onChange(key)}
          className={`h-6 w-6 rounded-full transition ${CATEGORY_COLORS[key].swatch} ${
            value === key
              ? "ring-2 ring-slate-900 ring-offset-2"
              : "hover:scale-110"
          }`}
        />
      ))}
    </div>
  );
}
