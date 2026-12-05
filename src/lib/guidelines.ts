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
import { deleteImageById } from "./images";
import type { Guideline, GuidelineInput } from "./types";

const guidelinesCol = collection(db, "guidelines");

export function subscribeGuidelines(
  onData: (guidelines: Guideline[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  // Sorted like a manual's index: alphabetically by title.
  return onSnapshot(
    guidelinesCol,
    (snapshot) => {
      const guidelines = snapshot.docs.map(
        (d) => ({ id: d.id, ...d.data() }) as Guideline
      );
      guidelines.sort((a, b) =>
        a.title.localeCompare(b.title, undefined, { sensitivity: "base" })
      );
      onData(guidelines);
    },
    onError
  );
}

export async function createGuideline(input: GuidelineInput): Promise<void> {
  await addDoc(guidelinesCol, {
    ...input,
    ...ownerStamp(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function updateGuideline(
  id: string,
  input: GuidelineInput
): Promise<void> {
  await updateDoc(doc(db, "guidelines", id), {
    ...input,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteGuideline(guideline: Guideline): Promise<void> {
  await deleteDoc(doc(db, "guidelines", guideline.id));
  // Best-effort cleanup of attached images; the doc is already gone.
  await Promise.allSettled((guideline.imageIds ?? []).map(deleteImageById));
}
