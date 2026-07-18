import { useState, type FormEvent } from "react";
import { createTask, updateTask } from "../lib/tasks";
import {
  TASK_PRIORITIES,
  type Task,
  type TaskPriority,
  type TaskStage,
} from "../lib/types";
import { useToast } from "./Toast";
import { Modal } from "./Modal";
import { TagInput } from "./TagInput";

interface TaskFormModalProps {
  task: Task | null;
  stages: TaskStage[];
  /** Stage preselected when creating (e.g. the column's + button). */
  initialStatus?: string;
  /** Order to assign to a newly created task. */
  nextOrder: number;
  onClose: () => void;
}

export function TaskFormModal({
  task,
  stages,
  initialStatus,
  nextOrder,
  onClose,
}: TaskFormModalProps) {
  const showToast = useToast();

  const [title, setTitle] = useState(task?.title ?? "");
  const [description, setDescription] = useState(task?.description ?? "");
  const [status, setStatus] = useState(
    task?.status ?? initialStatus ?? stages[0]?.name ?? ""
  );
  const [priority, setPriority] = useState<TaskPriority>(
    task?.priority ?? "Medium"
  );
  const [dueDate, setDueDate] = useState(task?.dueDate ?? "");
  const [tags, setTags] = useState<string[]>(task?.tags ?? []);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const inputClass =
    "w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20";

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError("Title is required.");
      return;
    }
    if (!status) {
      setError("Pick a stage first.");
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const input = {
        title: title.trim(),
        description: description.trim(),
        status,
        priority,
        dueDate,
        tags,
        order: task?.order ?? nextOrder,
      };
      if (task) {
        await updateTask(task.id, {
          ...input,
          // Moving stage via the form sends the task to that column's end.
          order: task.status === status ? task.order : nextOrder,
        });
      } else {
        await createTask(input);
      }
      showToast(task ? "Task updated" : "Task created");
      onClose();
    } catch {
      setError("Saving failed. Please check your connection and try again.");
      setSaving(false);
    }
  };

  return (
    <Modal title={task ? "Edit task" : "New task"} onClose={onClose} maxWidth="max-w-xl">
      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <label htmlFor="task-title" className="mb-1 block text-sm font-medium text-slate-700">
            Title
          </label>
          <input
            id="task-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Process endorsement for ABC Trucking"
            autoFocus
            className={inputClass}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="task-status" className="mb-1 block text-sm font-medium text-slate-700">
              Stage
            </label>
            <select
              id="task-status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className={`${inputClass} bg-white`}
            >
              {status && !stages.some((s) => s.name === status) && (
                <option value={status}>{status}</option>
              )}
              {stages.map((s) => (
                <option key={s.id} value={s.name}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="task-priority" className="mb-1 block text-sm font-medium text-slate-700">
              Priority
            </label>
            <select
              id="task-priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as TaskPriority)}
              className={`${inputClass} bg-white`}
            >
              {TASK_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="task-due" className="mb-1 block text-sm font-medium text-slate-700">
              Due date{" "}
              <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <input
              id="task-due"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className={inputClass}
            />
          </div>
        </div>

        <div>
          <label htmlFor="task-desc" className="mb-1 block text-sm font-medium text-slate-700">
            Description{" "}
            <span className="font-normal text-slate-400">(optional)</span>
          </label>
          <textarea
            id="task-desc"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={4}
            placeholder="Details, policy numbers, follow-up steps…"
            className={`${inputClass} resize-y`}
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
            {saving ? "Saving…" : task ? "Save changes" : "Create task"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
