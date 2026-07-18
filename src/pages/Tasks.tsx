import { useEffect, useMemo, useState, type DragEvent } from "react";
import { deleteTask, moveTask, subscribeTasks } from "../lib/tasks";
import {
  seedDefaultTaskStages,
  subscribeTaskStages,
} from "../lib/taskStages";
import {
  CATEGORY_COLOR_KEYS,
  CATEGORY_COLORS,
  isCategoryColor,
} from "../lib/colors";
import { auth } from "../lib/firebase";
import {
  stageHidesTasks,
  type Task,
  type TaskPriority,
  type TaskStage,
} from "../lib/types";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../components/Toast";
import { Spinner } from "../components/Spinner";
import { EmptyState } from "../components/EmptyState";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { TaskFormModal } from "../components/TaskFormModal";
import { ManageStagesModal } from "../components/ManageStagesModal";
import {
  BoardIcon,
  CalendarIcon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
  TrashIcon,
} from "../components/icons";

const PRIORITY_BADGE: Record<TaskPriority, string> = {
  High: "bg-rose-50 text-rose-700 ring-rose-600/20",
  Medium: "bg-amber-50 text-amber-700 ring-amber-600/20",
  Low: "bg-slate-100 text-slate-600 ring-slate-500/20",
};

function stageSwatch(stage: TaskStage, index: number): string {
  const key = isCategoryColor(stage.color)
    ? stage.color
    : CATEGORY_COLOR_KEYS[index % CATEGORY_COLOR_KEYS.length];
  return CATEGORY_COLORS[key].swatch;
}

function todayISO(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

function formatDate(iso: string): string {
  const date = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

interface EditorState {
  task: Task | null;
  initialStatus?: string;
}

export function Tasks() {
  const showToast = useToast();
  const { user } = useAuth();
  const canEdit = user !== null;

  const [tasks, setTasks] = useState<Task[] | null>(null);
  const [stages, setStages] = useState<TaskStage[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [search, setSearch] = useState("");
  const [mobileStageFilter, setMobileStageFilter] = useState("All");
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<string | null>(null);
  /** Hidden ("Done") stages whose tasks are temporarily revealed. */
  const [revealedStages, setRevealedStages] = useState<Set<string>>(new Set());

  const toggleReveal = (name: string) =>
    setRevealedStages((prev) => {
      const next = new Set(prev);
      if (next.has(name)) {
        next.delete(name);
      } else {
        next.add(name);
      }
      return next;
    });

  const [editor, setEditor] = useState<EditorState | null>(null);
  const [managingStages, setManagingStages] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Task | null>(null);

  useEffect(() => {
    return subscribeTasks(setTasks, () => setLoadError(true));
  }, []);

  useEffect(() => {
    return subscribeTaskStages((list) => {
      setStages(list);
      // First run on a fresh project: create the default stages
      // (requires a signed-in user, since writes are authenticated).
      if (list.length === 0 && auth.currentUser) void seedDefaultTaskStages();
    }, () => setLoadError(true));
  }, []);

  const filteredTasks = useMemo(() => {
    if (!tasks) return [];
    const term = search.trim().toLowerCase();
    if (!term) return tasks;
    return tasks.filter(
      (t) =>
        t.title.toLowerCase().includes(term) ||
        t.description.toLowerCase().includes(term) ||
        t.tags.some((tag) => tag.toLowerCase().includes(term))
    );
  }, [tasks, search]);

  const tasksByStage = useMemo(() => {
    const map = new Map<string, Task[]>();
    (stages ?? []).forEach((s) => map.set(s.name, []));
    filteredTasks.forEach((t) => {
      const list = map.get(t.status);
      if (list) list.push(t);
      // Tasks whose stage was deleted/renamed elsewhere are hidden until edited.
    });
    return map;
  }, [filteredTasks, stages]);

  const nextOrder = useMemo(() => {
    if (!tasks || tasks.length === 0) return 1000;
    return Math.max(...tasks.map((t) => t.order)) + 1000;
  }, [tasks]);

  const endOrderFor = (stageName: string): number => {
    const list = tasksByStage.get(stageName) ?? [];
    return list.length > 0 ? list[list.length - 1].order + 1000 : 1000;
  };

  /** Drop on a column body: append the dragged task to that stage's end. */
  const onDropOnStage = (e: DragEvent, stageName: string) => {
    e.preventDefault();
    setDragOverStage(null);
    const id = e.dataTransfer.getData("text/plain");
    if (!id) return;
    const task = tasks?.find((t) => t.id === id);
    if (!task) return;
    const list = tasksByStage.get(stageName) ?? [];
    if (task.status === stageName && list[list.length - 1]?.id === id) return;
    void moveTask(id, stageName, endOrderFor(stageName));
    const targetStage = stages?.find((s) => s.name === stageName);
    if (
      task.status !== stageName &&
      targetStage &&
      stageHidesTasks(targetStage) &&
      !revealedStages.has(stageName)
    ) {
      showToast("Task done — hidden from the board (kept in the database)");
    }
  };

  /** Drop on a card: insert the dragged task just above it. */
  const onDropOnCard = (e: DragEvent, target: Task) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOverStage(null);
    const id = e.dataTransfer.getData("text/plain");
    if (!id || id === target.id) return;
    const list = (tasksByStage.get(target.status) ?? []).filter(
      (t) => t.id !== id
    );
    const index = list.findIndex((t) => t.id === target.id);
    if (index === -1) return;
    const prevOrder = index > 0 ? list[index - 1].order : target.order - 2000;
    void moveTask(id, target.status, (prevOrder + target.order) / 2);
  };

  const onMobileMove = (task: Task, stageName: string) => {
    if (stageName === task.status) return;
    void moveTask(task.id, stageName, endOrderFor(stageName));
    const targetStage = stages?.find((s) => s.name === stageName);
    if (targetStage && stageHidesTasks(targetStage)) {
      showToast("Task done — hidden from the list (kept in the database)");
    } else {
      showToast(`Moved to ${stageName}`);
    }
  };

  const loading = tasks === null || stages === null;
  const today = todayISO();

  return (
    <div>
      {/* Page header */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Tasks</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Your work at a glance — move tasks through the stages as you go.
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={() => setEditor({ task: null })}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-700"
          >
            <PlusIcon className="h-4 w-4" />
            New task
          </button>
        )}
      </div>

      {/* Toolbar */}
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative sm:w-72">
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tasks…"
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={() => setManagingStages(true)}
            className="inline-flex items-center gap-1.5 self-start rounded-full px-3 py-1.5 text-sm font-medium text-indigo-600 ring-1 ring-indigo-200 transition hover:bg-indigo-50"
          >
            <PencilIcon className="h-3.5 w-3.5" />
            Edit stages
          </button>
        )}
      </div>

      {/* Content */}
      {loadError ? (
        <EmptyState
          icon={<BoardIcon className="h-7 w-7" />}
          title="Couldn't load tasks"
          description="Check your connection and Firestore rules, then reload the page."
        />
      ) : loading ? (
        <Spinner label="Loading board…" />
      ) : (stages.length === 0 || tasks.length === 0) && filteredTasks.length === 0 ? (
        <EmptyState
          icon={<BoardIcon className="h-7 w-7" />}
          title={tasks.length === 0 ? "No tasks yet" : "No matches found"}
          description={
            tasks.length === 0
              ? "Add your first task and move it across the board as it progresses."
              : "Try a different search term."
          }
          action={
            tasks.length === 0 && canEdit ? (
              <button
                type="button"
                onClick={() => setEditor({ task: null })}
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-700"
              >
                <PlusIcon className="h-4 w-4" />
                New task
              </button>
            ) : undefined
          }
        />
      ) : (
        <>
          {/* ------------------- Desktop: Kanban board ------------------- */}
          <div className="hidden items-start gap-3 overflow-x-auto pb-4 lg:flex">
            {stages.map((stage, index) => {
              const list = tasksByStage.get(stage.name) ?? [];
              const hides = stageHidesTasks(stage);
              const revealed = revealedStages.has(stage.name);
              const showTasks = !hides || revealed;
              return (
                <section
                  key={stage.id}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverStage(stage.name);
                  }}
                  onDragLeave={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                      setDragOverStage(null);
                    }
                  }}
                  onDrop={(e) => onDropOnStage(e, stage.name)}
                  className={`min-w-[13rem] max-w-sm flex-1 basis-0 rounded-xl border bg-white/70 p-2.5 transition ${
                    dragOverStage === stage.name
                      ? "border-indigo-400 ring-2 ring-indigo-400/30"
                      : "border-slate-200"
                  }`}
                >
                  <header className="mb-2.5 flex items-center gap-2 px-1">
                    <span
                      className={`h-2.5 w-2.5 rounded-full ${stageSwatch(stage, index)}`}
                      aria-hidden
                    />
                    <h2 className="flex-1 truncate text-sm font-semibold text-slate-700">
                      {stage.name}
                    </h2>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-500">
                      {list.length}
                    </span>
                    {canEdit && (
                      <button
                        type="button"
                        aria-label={`Add task in ${stage.name}`}
                        onClick={() =>
                          setEditor({ task: null, initialStatus: stage.name })
                        }
                        className="rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                      >
                        <PlusIcon className="h-4 w-4" />
                      </button>
                    )}
                  </header>

                  <div className="min-h-[3rem] space-y-2">
                    {showTasks ? (
                      <>
                        {list.map((task) => (
                          <TaskCard
                            key={task.id}
                            task={task}
                            canEdit={canEdit}
                            today={today}
                            dragging={draggingId === task.id}
                            onDragStart={(e) => {
                              e.dataTransfer.setData("text/plain", task.id);
                              e.dataTransfer.effectAllowed = "move";
                              setDraggingId(task.id);
                            }}
                            onDragEnd={() => setDraggingId(null)}
                            onDropOnCard={(e) => onDropOnCard(e, task)}
                            onEdit={() => setEditor({ task })}
                            onDelete={() => setDeleteTarget(task)}
                          />
                        ))}
                        {list.length === 0 && (
                          <p className="rounded-lg border border-dashed border-slate-200 px-3 py-4 text-center text-xs text-slate-400">
                            {canEdit ? "Drop tasks here" : "No tasks"}
                          </p>
                        )}
                        {hides && revealed && (
                          <button
                            type="button"
                            onClick={() => toggleReveal(stage.name)}
                            className="w-full py-1 text-center text-xs font-medium text-slate-400 transition hover:text-slate-600"
                          >
                            Hide completed
                          </button>
                        )}
                      </>
                    ) : (
                      <div className="rounded-lg border border-dashed border-slate-200 px-3 py-4 text-center text-xs text-slate-400">
                        {list.length > 0 ? (
                          <>
                            {list.length} completed task
                            {list.length !== 1 ? "s" : ""} hidden
                            <button
                              type="button"
                              onClick={() => toggleReveal(stage.name)}
                              className="mt-1 block w-full text-center font-semibold text-indigo-600 transition hover:text-indigo-700"
                            >
                              Show
                            </button>
                          </>
                        ) : canEdit ? (
                          "Drop tasks here to mark them done"
                        ) : (
                          "No tasks"
                        )}
                      </div>
                    )}
                  </div>
                </section>
              );
            })}
          </div>

          {/* ------------------- Mobile / tablet: grouped list ------------------- */}
          <div className="lg:hidden">
            <div className="mb-4 flex flex-wrap gap-1.5">
              {["All", ...stages.map((s) => s.name)].map((name) => {
                const count =
                  name === "All"
                    ? filteredTasks.length
                    : (tasksByStage.get(name) ?? []).length;
                return (
                  <button
                    key={name}
                    type="button"
                    onClick={() => setMobileStageFilter(name)}
                    className={`rounded-full px-3 py-1.5 text-sm font-medium transition ${
                      mobileStageFilter === name
                        ? "bg-navy-900 text-white shadow-sm"
                        : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    {name}
                    <span className="ml-1.5 text-xs opacity-70">{count}</span>
                  </button>
                );
              })}
            </div>

            <div className="space-y-5">
              {stages
                .filter(
                  (s) =>
                    mobileStageFilter === "All" || s.name === mobileStageFilter
                )
                .map((stage) => {
                  const list = tasksByStage.get(stage.name) ?? [];
                  if (mobileStageFilter === "All" && list.length === 0) {
                    return null;
                  }
                  const hides = stageHidesTasks(stage);
                  const showTasks =
                    mobileStageFilter === stage.name ||
                    !hides ||
                    revealedStages.has(stage.name);
                  return (
                    <section key={stage.id}>
                      <header className="mb-2 flex items-center gap-2">
                        <span
                          className={`h-2.5 w-2.5 rounded-full ${stageSwatch(stage, stages.indexOf(stage))}`}
                          aria-hidden
                        />
                        <h2 className="text-sm font-semibold text-slate-700">
                          {stage.name}
                        </h2>
                        <span className="rounded-full bg-slate-200/70 px-2 py-0.5 text-xs font-medium text-slate-500">
                          {list.length}
                        </span>
                      </header>
                      {!showTasks ? (
                        <div className="rounded-lg border border-dashed border-slate-200 bg-white/60 px-3 py-4 text-center text-xs text-slate-400">
                          {list.length} completed task
                          {list.length !== 1 ? "s" : ""} hidden
                          <button
                            type="button"
                            onClick={() => toggleReveal(stage.name)}
                            className="mt-1 block w-full text-center font-semibold text-indigo-600 transition hover:text-indigo-700"
                          >
                            Show
                          </button>
                        </div>
                      ) : list.length === 0 ? (
                        <p className="rounded-lg border border-dashed border-slate-200 bg-white/60 px-3 py-4 text-center text-xs text-slate-400">
                          No tasks in this stage
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {list.map((task) => (
                            <TaskCard
                              key={task.id}
                              task={task}
                              canEdit={canEdit}
                              today={today}
                              stagesForSelect={stages}
                              onMove={(stageName) =>
                                onMobileMove(task, stageName)
                              }
                              onEdit={() => setEditor({ task })}
                              onDelete={() => setDeleteTarget(task)}
                            />
                          ))}
                        </div>
                      )}
                    </section>
                  );
                })}
            </div>
          </div>
        </>
      )}

      {/* Dialogs */}
      {editor && (
        <TaskFormModal
          task={editor.task}
          stages={stages ?? []}
          initialStatus={editor.initialStatus}
          nextOrder={nextOrder}
          onClose={() => setEditor(null)}
        />
      )}

      {managingStages && (
        <ManageStagesModal
          stages={stages ?? []}
          onClose={() => setManagingStages(false)}
        />
      )}

      {deleteTarget && (
        <ConfirmDialog
          title="Delete task"
          message={`"${deleteTarget.title}" will be permanently deleted.`}
          onConfirm={async () => {
            await deleteTask(deleteTarget.id);
            showToast("Task deleted");
            setDeleteTarget(null);
          }}
          onClose={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}

interface TaskCardProps {
  task: Task;
  canEdit: boolean;
  today: string;
  /** Board mode: drag handlers. */
  dragging?: boolean;
  onDragStart?: (e: DragEvent) => void;
  onDragEnd?: () => void;
  onDropOnCard?: (e: DragEvent) => void;
  /** List mode: stage select. */
  stagesForSelect?: TaskStage[];
  onMove?: (stageName: string) => void;
  onEdit: () => void;
  onDelete: () => void;
}

function TaskCard({
  task,
  canEdit,
  today,
  dragging = false,
  onDragStart,
  onDragEnd,
  onDropOnCard,
  stagesForSelect,
  onMove,
  onEdit,
  onDelete,
}: TaskCardProps) {
  const overdue = task.dueDate !== "" && task.dueDate < today;
  const boardMode = onDragStart !== undefined;

  return (
    <article
      draggable={boardMode && canEdit}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onDragOver={
        boardMode
          ? (e) => {
              e.preventDefault();
              e.stopPropagation();
            }
          : undefined
      }
      onDrop={onDropOnCard}
      className={`group rounded-lg border border-slate-200 bg-white p-3 shadow-sm transition ${
        dragging ? "opacity-40" : ""
      } ${boardMode && canEdit ? "cursor-grab active:cursor-grabbing" : ""}`}
    >
      <div className="flex items-start justify-between gap-2">
        <h3 className="min-w-0 break-words text-sm font-medium text-slate-800">
          {task.title}
        </h3>
        {canEdit && (
          <div
            className={`flex shrink-0 gap-0.5 ${boardMode ? "opacity-0 transition group-hover:opacity-100" : ""}`}
          >
            <button
              type="button"
              aria-label="Edit task"
              onClick={onEdit}
              className="rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            >
              <PencilIcon className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              aria-label="Delete task"
              onClick={onDelete}
              className="rounded-md p-1 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
            >
              <TrashIcon className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      {task.description && (
        <p className="mt-1 line-clamp-2 whitespace-pre-wrap break-words text-xs leading-relaxed text-slate-500">
          {task.description}
        </p>
      )}

      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <span
          className={`inline-flex rounded-md px-1.5 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${PRIORITY_BADGE[task.priority]}`}
        >
          {task.priority}
        </span>
        {task.dueDate && (
          <span
            className={`inline-flex items-center gap-1 text-[11px] ${
              overdue ? "font-semibold text-red-600" : "text-slate-500"
            }`}
          >
            <CalendarIcon className="h-3 w-3" />
            {formatDate(task.dueDate)}
            {overdue && " · overdue"}
          </span>
        )}
        {task.tags.map((tag) => (
          <span
            key={tag}
            className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500"
          >
            {tag}
          </span>
        ))}
      </div>

      {stagesForSelect && canEdit && (
        <div className="mt-2.5 border-t border-slate-100 pt-2">
          <select
            value={task.status}
            onChange={(e) => onMove?.(e.target.value)}
            aria-label="Move to stage"
            className="w-full rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs font-medium text-slate-600 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
          >
            {!stagesForSelect.some((s) => s.name === task.status) && (
              <option value={task.status}>{task.status}</option>
            )}
            {stagesForSelect.map((s) => (
              <option key={s.id} value={s.name}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
      )}
    </article>
  );
}
