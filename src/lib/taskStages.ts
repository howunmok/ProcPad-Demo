import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from "firebase/firestore";
import { db } from "./firebase";
import { CATEGORY_COLOR_KEYS, type CategoryColor } from "./colors";
import { DEFAULT_TASK_STAGES, type TaskStage } from "./types";

const stagesCol = collection(db, "taskStages");
const tasksCol = collection(db, "tasks");

export function subscribeTaskStages(
  onData: (stages: TaskStage[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const q = query(stagesCol, orderBy("order", "asc"));
  return onSnapshot(
    q,
    (snapshot) => {
      onData(
        snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as TaskStage)
      );
    },
    onError
  );
}

// Guard so React StrictMode's double effect run can't seed twice.
let seedStarted = false;

/** Creates the default stages once, when the collection is empty. */
export async function seedDefaultTaskStages(): Promise<void> {
  if (seedStarted) return;
  seedStarted = true;
  const batch = writeBatch(db);
  DEFAULT_TASK_STAGES.forEach((name, index) => {
    batch.set(doc(stagesCol), {
      name,
      color: CATEGORY_COLOR_KEYS[index % CATEGORY_COLOR_KEYS.length],
      hideTasks: name === "Done",
      order: index,
      createdAt: serverTimestamp(),
    });
  });
  await batch.commit();
}

/** Toggles whether tasks in this stage are hidden from the board. */
export async function setTaskStageHidden(
  id: string,
  hidden: boolean
): Promise<void> {
  await updateDoc(doc(db, "taskStages", id), { hideTasks: hidden });
}

export async function addTaskStage(
  name: string,
  color: CategoryColor
): Promise<void> {
  await addDoc(stagesCol, {
    name,
    color,
    // Appends after everything else; seeded defaults use 0..n.
    order: Date.now(),
    createdAt: serverTimestamp(),
  });
}

export async function setTaskStageColor(
  id: string,
  color: CategoryColor
): Promise<void> {
  await updateDoc(doc(db, "taskStages", id), { color });
}

/** Renames a stage and updates every task that uses the old name. */
export async function renameTaskStage(
  id: string,
  oldName: string,
  newName: string
): Promise<void> {
  const inUse = await getDocs(query(tasksCol, where("status", "==", oldName)));
  const batch = writeBatch(db);
  batch.update(doc(db, "taskStages", id), { name: newName });
  inUse.docs.forEach((d) => batch.update(d.ref, { status: newName }));
  await batch.commit();
}

/** Deletes a stage unless tasks still use it. */
export async function deleteTaskStage(
  id: string,
  name: string
): Promise<"deleted" | "in-use"> {
  const inUse = await getDocs(
    query(tasksCol, where("status", "==", name), limit(1))
  );
  if (!inUse.empty) return "in-use";
  await deleteDoc(doc(db, "taskStages", id));
  return "deleted";
}
