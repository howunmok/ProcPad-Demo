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
import { DEFAULT_TEMPLATE_CATEGORIES, type Category } from "./types";

const categoriesCol = collection(db, "categories");
const templatesCol = collection(db, "templates");

export function subscribeCategories(
  onData: (categories: Category[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const q = query(categoriesCol, orderBy("order", "asc"));
  return onSnapshot(
    q,
    (snapshot) => {
      onData(
        snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as Category)
      );
    },
    onError
  );
}

// Guard so React StrictMode's double effect run can't seed twice.
let seedStarted = false;

/** Creates the default categories once, when the collection is empty. */
export async function seedDefaultCategories(): Promise<void> {
  if (seedStarted) return;
  seedStarted = true;
  const batch = writeBatch(db);
  DEFAULT_TEMPLATE_CATEGORIES.forEach((name, index) => {
    batch.set(doc(categoriesCol), {
      name,
      color: CATEGORY_COLOR_KEYS[index % CATEGORY_COLOR_KEYS.length],
      parentId: null,
      order: index,
      createdAt: serverTimestamp(),
    });
  });
  await batch.commit();
}

export async function addCategory(
  name: string,
  color: CategoryColor,
  parentId: string | null = null
): Promise<void> {
  await addDoc(categoriesCol, {
    name,
    color,
    parentId,
    // Appends after everything else; seeded defaults use 0..n.
    order: Date.now(),
    createdAt: serverTimestamp(),
  });
}

export async function setCategoryColor(
  id: string,
  color: CategoryColor
): Promise<void> {
  await updateDoc(doc(db, "categories", id), { color });
}

/** Renames a category and updates every template that uses the old name. */
export async function renameCategory(
  id: string,
  oldName: string,
  newName: string
): Promise<void> {
  const inUse = await getDocs(
    query(templatesCol, where("category", "==", oldName))
  );
  const batch = writeBatch(db);
  batch.update(doc(db, "categories", id), { name: newName });
  inUse.docs.forEach((d) => batch.update(d.ref, { category: newName }));
  await batch.commit();
}

/** Deletes a top-level category unless templates use it or it has subcategories. */
export async function deleteCategory(
  id: string,
  name: string,
  hasSubcategories: boolean
): Promise<"deleted" | "in-use" | "has-subcategories"> {
  if (hasSubcategories) return "has-subcategories";
  const inUse = await getDocs(
    query(templatesCol, where("category", "==", name), limit(1))
  );
  if (!inUse.empty) return "in-use";
  await deleteDoc(doc(db, "categories", id));
  return "deleted";
}

/** Renames a subcategory and updates every template that uses it. */
export async function renameSubcategory(
  id: string,
  parentName: string,
  oldName: string,
  newName: string
): Promise<void> {
  const inUse = await getDocs(
    query(
      templatesCol,
      where("category", "==", parentName),
      where("subcategory", "==", oldName)
    )
  );
  const batch = writeBatch(db);
  batch.update(doc(db, "categories", id), { name: newName });
  inUse.docs.forEach((d) => batch.update(d.ref, { subcategory: newName }));
  await batch.commit();
}

/** Deletes a subcategory unless templates still use it. */
export async function deleteSubcategory(
  id: string,
  parentName: string,
  name: string
): Promise<"deleted" | "in-use"> {
  const inUse = await getDocs(
    query(
      templatesCol,
      where("category", "==", parentName),
      where("subcategory", "==", name),
      limit(1)
    )
  );
  if (!inUse.empty) return "in-use";
  await deleteDoc(doc(db, "categories", id));
  return "deleted";
}
