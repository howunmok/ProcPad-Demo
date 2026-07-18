const PLACEHOLDER_RE = /\{\{\s*([^{}]+?)\s*\}\}/g;

export interface PlaceholderField {
  /** Raw inner text of the token — used to match it when filling. */
  key: string;
  /** Human label shown in the fill-in dialog. */
  label: string;
  /** When set, render a dropdown of these options instead of a text input. */
  options?: string[];
}

/**
 * Parses the unique {{…}} tokens in a template body, in order of appearance.
 *
 * - `{{insured name}}`            → free-text input
 * - `{{Hi | Hello | Good day}}`   → dropdown of the |-separated options
 * - `{{greeting: Hi | Hello}}`    → dropdown with a custom label ("greeting")
 */
export function extractPlaceholderFields(body: string): PlaceholderField[] {
  const fields: PlaceholderField[] = [];
  const seen = new Set<string>();

  for (const match of body.matchAll(PLACEHOLDER_RE)) {
    const raw = match[1];
    if (seen.has(raw)) continue;
    seen.add(raw);

    if (raw.includes("|")) {
      const parts = raw
        .split("|")
        .map((p) => p.trim())
        .filter(Boolean);
      if (parts.length === 0) continue;

      let label = "Choose an option";
      let options = parts;
      const colonIndex = parts[0].indexOf(":");
      if (colonIndex > 0) {
        label = parts[0].slice(0, colonIndex).trim();
        const firstOption = parts[0].slice(colonIndex + 1).trim();
        options = [firstOption, ...parts.slice(1)].filter(Boolean);
      }
      if (options.length > 0) fields.push({ key: raw, label, options });
    } else {
      fields.push({ key: raw, label: raw });
    }
  }
  return fields;
}

/**
 * Replaces every {{…}} token with its chosen/typed value.
 * Values are keyed by the token's raw inner text; missing values are left as-is.
 */
export function fillPlaceholders(
  body: string,
  values: Record<string, string>
): string {
  return body.replace(PLACEHOLDER_RE, (token, raw: string) => {
    const value = values[raw];
    return value !== undefined && value !== "" ? value : token;
  });
}
