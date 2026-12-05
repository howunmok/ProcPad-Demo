import DOMPurify from "dompurify";

/**
 * Formatting tags the rich text editor can produce (bold/italic/underline,
 * lists, indent via blockquote). No attributes are allowed at all — this
 * keeps pasted-in HTML from other sites from smuggling in scripts, event
 * handlers, or styles, since the editor never needs any.
 */
const ALLOWED_TAGS = [
  "b",
  "strong",
  "i",
  "em",
  "u",
  "ul",
  "ol",
  "li",
  "br",
  "p",
  "div",
  "span",
  "blockquote",
];

/** Sanitizes rich-text HTML before it's stored or rendered/copied. */
export function sanitizeRichHtml(html: string): string {
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS,
    ALLOWED_ATTR: [],
  });
}

/** Converts HTML to a readable plain-text approximation (line breaks kept). */
export function htmlToPlainText(html: string): string {
  const container = document.createElement("div");
  container.innerHTML = html;
  container.querySelectorAll("br").forEach((br) => {
    br.replaceWith(document.createTextNode("\n"));
  });
  container.querySelectorAll("p, div, li").forEach((el) => {
    el.append(document.createTextNode("\n"));
  });
  return (container.textContent ?? "").replace(/\n{3,}/g, "\n\n").trim();
}

/** Escapes plain text into HTML, turning newlines into <br> — for migrating legacy bodies. */
export function plainTextToHtml(text: string): string {
  const container = document.createElement("div");
  container.textContent = text;
  return container.innerHTML.replace(/\n/g, "<br>");
}
