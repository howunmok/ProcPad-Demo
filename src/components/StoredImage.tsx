import { useEffect, useState } from "react";
import { fetchImageData } from "../lib/images";

// Session-wide cache so the same image isn't fetched twice.
const cache = new Map<string, string>();

/** Returns the cached data URL for an image id, if already loaded. */
export function getCachedImage(id: string): string | undefined {
  return cache.get(id);
}

interface StoredImageProps {
  id: string;
  alt: string;
  className?: string;
}

/** Renders an image stored in the Firestore `images` collection. */
export function StoredImage({ id, alt, className }: StoredImageProps) {
  const [data, setData] = useState<string | null>(cache.get(id) ?? null);

  useEffect(() => {
    const cached = cache.get(id);
    if (cached) {
      setData(cached);
      return;
    }
    let cancelled = false;
    void fetchImageData(id).then((result) => {
      if (result) cache.set(id, result);
      if (!cancelled) setData(result);
    });
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (!data) {
    return <div className={`animate-pulse bg-slate-200 ${className ?? ""}`} />;
  }
  return <img src={data} alt={alt} className={className} />;
}
