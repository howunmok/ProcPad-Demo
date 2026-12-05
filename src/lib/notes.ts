import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  type Unsubscribe,
} from "firebase/firestore";
import { db } from "./firebase";
import { ownerStamp } from "./ownership";
import { deleteImageById } from "./images";
import type { Note, NoteInput } from "./types";

const notesCol = collection(db, "notes");

export function subscribeNotes(
  onData: (notes: Note[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  // `date` is a yyyy-mm-dd string, so descending order == newest first.
  const q = query(notesCol, orderBy("date", "desc"));
  return onSnapshot(
    q,
    (snapshot) => {
      onData(snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as Note));
    },
    onError
  );
}

export async function createNote(input: NoteInput): Promise<void> {
  await addDoc(notesCol, {
    ...input,
    ...ownerStamp(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function updateNote(id: string, input: NoteInput): Promise<void> {
  await updateDoc(doc(db, "notes", id), {
    ...input,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteNote(note: Note): Promise<void> {
  await deleteDoc(doc(db, "notes", note.id));
  // Best-effort cleanup of attached images; the doc is already gone.
  await Promise.allSettled((note.imageIds ?? []).map(deleteImageById));
}
