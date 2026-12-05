import type { User } from "firebase/auth";
import { auth } from "./firebase";

/** Anything a user creates (template, contact, task, …) carries its creator. */
export interface Owned {
  /** Firebase Auth uid of the creator; absent on items made before ownership existed. */
  ownerId?: string;
}

/** Fields to add to a new document so it belongs to the signed-in user. */
export function ownerStamp(): { ownerId: string } {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error("Please sign in to save changes.");
  return { ownerId: uid };
}

/**
 * Mirrors firestore.rules: only the creator may edit or delete an item.
 * Items from before ownership existed (no ownerId) belong to the admin.
 */
export function canEditItem(
  item: Owned,
  user: User | null,
  isAdmin: boolean
): boolean {
  if (!user) return false;
  return item.ownerId ? item.ownerId === user.uid : isAdmin;
}
