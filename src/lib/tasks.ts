import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  updateDoc,
  type Unsubscribe,
} from "firebase/firestore";
import { db } from "./firebase";
import { ownerStamp } from "./ownership";
import type { Task, TaskInput } from "./types";

const tasksCol = collection(db, "tasks");

export function subscribeTasks(
  onData: (tasks: Task[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  // Grouped by stage and sorted by `order` client-side.
  return onSnapshot(
    tasksCol,
    (snapshot) => {
      const tasks = snapshot.docs.map(
        (d) => ({ id: d.id, ...d.data() }) as Task
      );
      tasks.sort((a, b) => a.order - b.order);
      onData(tasks);
    },
    onError
  );
}

export async function createTask(input: TaskInput): Promise<void> {
  await addDoc(tasksCol, {
    ...input,
    ...ownerStamp(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function updateTask(id: string, input: TaskInput): Promise<void> {
  await updateDoc(doc(db, "tasks", id), {
    ...input,
    updatedAt: serverTimestamp(),
  });
}

/** Moves a task to a stage/position (used by drag & drop and the mobile select). */
export async function moveTask(
  id: string,
  status: string,
  order: number
): Promise<void> {
  await updateDoc(doc(db, "tasks", id), {
    status,
    order,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteTask(id: string): Promise<void> {
  await deleteDoc(doc(db, "tasks", id));
}
