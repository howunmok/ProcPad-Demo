import { useCallback } from "react";

/**
 * Returns a `copy` function that writes text to the clipboard. When `html`
 * is given, both a rich (text/html) and a plain-text representation are
 * written together, so pasting into Outlook/Word keeps bold/italic/lists
 * while pasting into a plain-text field falls back to the text version.
 * Resolves to true on success so callers can show a toast.
 */
export function useCopyToClipboard(): (
  text: string,
  html?: string
) => Promise<boolean> {
  return useCallback(async (text: string, html?: string) => {
    try {
      if (html && "ClipboardItem" in window && navigator.clipboard?.write) {
        await navigator.clipboard.write([
          new ClipboardItem({
            "text/plain": new Blob([text], { type: "text/plain" }),
            "text/html": new Blob([html], { type: "text/html" }),
          }),
        ]);
        return true;
      }
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback for non-secure contexts / older browsers (plain text only).
      try {
        const textarea = document.createElement("textarea");
        textarea.value = text;
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.select();
        const ok = document.execCommand("copy");
        document.body.removeChild(textarea);
        return ok;
      } catch {
        return false;
      }
    }
  }, []);
}
