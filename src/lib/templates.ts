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
import type { Template, TemplateInput } from "./types";

const templatesCol = collection(db, "templates");

export function subscribeTemplates(
  onData: (templates: Template[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const q = query(templatesCol, orderBy("updatedAt", "desc"));
  return onSnapshot(
    q,
    (snapshot) => {
      onData(
        snapshot.docs.map(
          (d) => ({ id: d.id, ...d.data() }) as Template
        )
      );
    },
    onError
  );
}

export async function createTemplate(input: TemplateInput): Promise<void> {
  await addDoc(templatesCol, {
    ...input,
    ...ownerStamp(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function updateTemplate(
  id: string,
  input: TemplateInput
): Promise<void> {
  await updateDoc(doc(db, "templates", id), {
    ...input,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteTemplate(template: Template): Promise<void> {
  await deleteDoc(doc(db, "templates", template.id));
  // Best-effort cleanup of attached images; the doc is already gone.
  await Promise.allSettled(template.imageIds.map(deleteImageById));
}
