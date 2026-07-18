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
import { contactDisplayName, type Contact, type ContactInput } from "./types";

const contactsCol = collection(db, "contacts");

export function subscribeContacts(
  onData: (contacts: Contact[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  // Sorted client-side by display name, since `name` may be empty
  // (company-only contacts) and Firestore would sort those first.
  return onSnapshot(
    contactsCol,
    (snapshot) => {
      const contacts = snapshot.docs.map(
        (d) => ({ id: d.id, ...d.data() }) as Contact
      );
      contacts.sort((a, b) =>
        contactDisplayName(a).localeCompare(contactDisplayName(b), undefined, {
          sensitivity: "base",
        })
      );
      onData(contacts);
    },
    onError
  );
}

export async function createContact(input: ContactInput): Promise<void> {
  await addDoc(contactsCol, {
    ...input,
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
