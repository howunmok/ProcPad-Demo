import { useState, type FormEvent } from "react";
import {
  addTaskStage,
  deleteTaskStage,
  renameTaskStage,
  setTaskStageColor,
  setTaskStageHidden,
} from "../lib/taskStages";
import { stageHidesTasks } from "../lib/types";
import {
  CATEGORY_COLOR_KEYS,
  CATEGORY_COLORS,
  isCategoryColor,
  type CategoryColor,
} from "../lib/colors";
import type { TaskStage } from "../lib/types";
import { useToast } from "./Toast";
import { Modal } from "./Modal";
import { CheckCircleIcon, PencilIcon, PlusIcon, TrashIcon, XIcon } from "./icons";

interface ManageStagesModalProps {
  stages: TaskStage[];
  onClose: () => void;
}

function colorOf(stage: TaskStage, index: number): CategoryColor {
  return isCategoryColor(stage.color)
    ? stage.color
    : CATEGORY_COLOR_KEYS[index % CATEGORY_COLOR_KEYS.length];
}

export function ManageStagesModal({ stages, onClose }: ManageStagesModalProps) {
  const showToast = useToast();

  const [newName, setNewName] = useState("");
  const [newColor, setNewColor] = useState<CategoryColor>(
    CATEGORY_COLOR_KEYS[stages.length % CATEGORY_COLOR_KEYS.length]
  );
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");
  const [draftColor, setDraftColor] = useState<CategoryColor>("sky");
  const [draftHidden, setDraftHidden] = useState(false);
  const [busy, setBusy] = useState(false);

  const nameExists = (name: string, exceptId?: string) =>
    stages.some(
      (s) => s.id !== exceptId && s.name.toLowerCase() === name.toLowerCase()
    );

  const onAdd = async (e: FormEvent) => {
    e.preventDefault();
    const name = newName.trim();
    if (!name) return;
    if (nameExists(name)) {
      showToast("That stage already exists", "error");
      return;
    }
    setBusy(true);
    try {
      await addTaskStage(name, newColor);
      setNewName("");
      setNewColor(
        CATEGORY_COLOR_KEYS[(stages.length + 1) % CATEGORY_COLOR_KEYS.length]
      );
      showToast("Stage added");
    } catch {
      showToast("Adding failed — try again", "error");
    } finally {
      setBusy(false);
    }
  };

  const onSaveEdit = async (stage: TaskStage, index: number) => {
    const name = draftName.trim();
    if (!name) return;
    if (name !== stage.name && nameExists(name, stage.id)) {
      showToast("That stage already exists", "error");
      return;
    }
    setBusy(true);
    try {
      if (name !== stage.name) {
        await renameTaskStage(stage.id, stage.name, name);
      }
      if (draftColor !== colorOf(stage, index)) {
        await setTaskStageColor(stage.id, draftColor);
      }
      if (draftHidden !== stageHidesTasks(stage)) {
        await setTaskStageHidden(stage.id, draftHidden);
      }
      showToast("Stage updated");
      setEditingId(null);
    } catch {
      showToast("Saving failed — try again", "error");
    } finally {
      setBusy(false);
    }
  };

  const onDelete = async (stage: TaskStage) => {
    setBusy(true);
    try {
      const result = await deleteTaskStage(stage.id, stage.name);
      if (result === "in-use") {
        showToast(
          `"${stage.name}" still has tasks — move or delete them first`,
          "error"
        );
      } else {
        showToast("Stage deleted");
      }
    } catch {
      showToast("Deleting failed — try again", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title="Manage stages" onClose={onClose} maxWidth="max-w-md">
      <p className="mb-4 text-sm text-slate-500">
        Stages are the columns of your board. Renaming a stage updates every
        task in it; a stage can only be deleted when it's empty.
      </p>

      <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
        {stages.map((stage, index) => (
          <li key={stage.id} className="px-3 py-2">
            {editingId === stage.id ? (
              <div className="space-y-2.5">
                <div className="flex items-center gap-2">
                  <input
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        void onSaveEdit(stage, index);
                      }
                    }}
                    autoFocus
                    className="flex-1 rounded-md border border-slate-300 px-2 py-1 text-sm outline-none transition-all duration-150 hover:border-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                  />
                  <button
                    type="button"
                    aria-label="Save stage"
                    disabled={busy}
                    onClick={() => void onSaveEdit(stage, index)}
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
                <ColorPicker value={draftColor} onChange={setDraftColor} />
                <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-600">
                  <input
                    type="checkbox"
                    checked={draftHidden}
                    onChange={(e) => setDraftHidden(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 accent-indigo-600"
                  />
                  Hide tasks in this stage (completed work)
                </label>
              </div>
            ) : (
              <div className="flex items-center gap-2.5">
                <span
                  className={`h-3 w-3 shrink-0 rounded-full ${CATEGORY_COLORS[colorOf(stage, index)].swatch}`}
                  aria-hidden
                />
                <span className="min-w-0 flex-1 truncate text-sm text-slate-700">
                  {stage.name}
                  {stageHidesTasks(stage) && (
                    <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-slate-400">
                      hides tasks
                    </span>
                  )}
                </span>
                <button
                  type="button"
                  aria-label={`Edit ${stage.name}`}
                  disabled={busy}
                  onClick={() => {
                    setEditingId(stage.id);
                    setDraftName(stage.name);
                    setDraftColor(colorOf(stage, index));
                    setDraftHidden(stageHidesTasks(stage));
                  }}
                  className="rounded-md p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
                >
                  <PencilIcon className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label={`Delete ${stage.name}`}
                  disabled={busy}
                  onClick={() => void onDelete(stage)}
                  className="rounded-md p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                >
                  <TrashIcon className="h-4 w-4" />
                </button>
              </div>
            )}
          </li>
        ))}
        {stages.length === 0 && (
          <li className="px-3 py-4 text-center text-sm text-slate-400">
            No stages — add one below.
          </li>
        )}
      </ul>

      <form
        onSubmit={onAdd}
        className="mt-4 space-y-2.5 rounded-lg border border-slate-200 bg-slate-50/60 p-3"
      >
        <div className="flex gap-2">
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="New stage name"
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
