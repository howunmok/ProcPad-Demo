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
import {
  contactDisplayName,
  contactSecondaryName,
  type Contact,
  type ContactInput,
} from "./types";

const contactsCol = collection(db, "contacts");

export function subscribeContacts(
  onData: (contacts: Contact[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  // Sorted client-side by company, then by underwriter name within a
  // company. Either field may be empty, which Firestore would sort first.
  return onSnapshot(
    contactsCol,
    (snapshot) => {
      const contacts = snapshot.docs.map(
        (d) => ({ id: d.id, ...d.data() }) as Contact
      );
      const compare = (x: string, y: string) =>
        x.localeCompare(y, undefined, { sensitivity: "base" });
      contacts.sort(
        (a, b) =>
          compare(contactDisplayName(a), contactDisplayName(b)) ||
          compare(contactSecondaryName(a), contactSecondaryName(b))
      );
      onData(contacts);
    },
    onError
  );
}

export async function createContact(input: ContactInput): Promise<void> {
  await addDoc(contactsCol, {
    ...input,
    ...ownerStamp(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function updateContact(
  id: string,
  input: ContactInput
): Promise<void> {
  await updateDoc(doc(db, "contacts", id), {
    ...input,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteContact(id: string): Promise<void> {
  await deleteDoc(doc(db, "contacts", id));
}
