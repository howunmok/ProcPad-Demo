import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "./firebase";
import { ownerStamp } from "./ownership";

/**
 * Images are stored inside Firestore as compressed base64 data URLs
 * (one document per image in the `images` collection) instead of
 * Firebase Storage, which requires the paid Blaze plan on new projects.
 */

const imagesCol = collection(db, "images");

const MAX_DIMENSION = 1400;
// Firestore documents max out at 1 MiB; leave headroom for field overhead.
const MAX_DATA_LENGTH = 750_000;

async function compressToDataUrl(file: File): Promise<string> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error(
      `"${file.name}" couldn't be read as an image. Use JPG or PNG.`
    );
  }

  const scale = Math.min(
    1,
    MAX_DIMENSION / Math.max(bitmap.width, bitmap.height)
  );
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext("2d")!;
  // JPEG has no alpha channel — avoid transparent PNGs turning black.
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  let quality = 0.8;
  let dataUrl = canvas.toDataURL("image/jpeg", quality);
  while (dataUrl.length > MAX_DATA_LENGTH && quality > 0.3) {
    quality -= 0.1;
    dataUrl = canvas.toDataURL("image/jpeg", quality);
  }
  if (dataUrl.length > MAX_DATA_LENGTH) {
    throw new Error(`"${file.name}" is too large even after compression.`);
  }
  return dataUrl;
}

/** Compresses and stores an image; returns the new image document's id. */
export async function uploadTemplateImage(file: File): Promise<string> {
  const data = await compressToDataUrl(file);
  const ref = await addDoc(imagesCol, {
    data,
    ...ownerStamp(),
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

/** Returns the image's data URL, or null if it doesn't exist / can't load. */
export async function fetchImageData(id: string): Promise<string | null> {
  try {
    const snapshot = await getDoc(doc(db, "images", id));
    const data = snapshot.data()?.data;
    return typeof data === "string" ? data : null;
  } catch {
    return null;
  }
}

/** Best-effort delete of a stored image document. */
export async function deleteImageById(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, "images", id));
  } catch {
    // Ignore: the image may already be gone.
  }
}
