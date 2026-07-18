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
  where,
  writeBatch,
  type Unsubscribe,
} from "firebase/firestore";
import { db } from "./firebase";
import { DEFAULT_NOTE_TYPES, type NoteTypeDoc } from "./types";

const noteTypesCol = collection(db, "noteTypes");
const notesCol = collection(db, "notes");

export function subscribeNoteTypes(
  onData: (types: NoteTypeDoc[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const q = query(noteTypesCol, orderBy("order", "asc"));
  return onSnapshot(
    q,
    (snapshot) => {
      onData(
        snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as NoteTypeDoc)
      );
    },
    onError
  );
}

// Guard so React StrictMode's double effect run can't seed twice.
let seedStarted = false;

/** Creates the default note types once, when the collection is empty. */
export async function seedDefaultNoteTypes(): Promise<void> {
  if (seedStarted) return;
  seedStarted = true;
  const batch = writeBatch(db);
  DEFAULT_NOTE_TYPES.forEach((name, index) => {
    batch.set(doc(noteTypesCol), {
      name,
      order: index,
      createdAt: serverTimestamp(),
    });
  });
  await batch.commit();
}

export async function addNoteType(name: string): Promise<void> {
  await addDoc(noteTypesCol, {
    name,
    // Appends after everything else; seeded defaults use 0..n.
    order: Date.now(),
    createdAt: serverTimestamp(),
  });
}

/** Renames a note type and updates every note that uses the old name. */
export async function renameNoteType(
  id: string,
  oldName: string,
  newName: string
): Promise<void> {
  const inUse = await getDocs(query(notesCol, where("type", "==", oldName)));
  const batch = writeBatch(db);
  batch.update(doc(db, "noteTypes", id), { name: newName });
  inUse.docs.forEach((d) => batch.update(d.ref, { type: newName }));
  await batch.commit();
}

/** Deletes a note type unless notes still use it. */
export async function deleteNoteType(
  id: string,
  name: string
): Promise<"deleted" | "in-use"> {
  const inUse = await getDocs(
    query(notesCol, where("type", "==", name), limit(1))
  );
  if (!inUse.empty) return "in-use";
  await deleteDoc(doc(db, "noteTypes", id));
  return "deleted";
}
