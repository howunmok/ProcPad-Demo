export interface PlaceholderOption {
  /** Text substituted into the body; "" for the blank ("insert nothing") choice. */
  value: string;
  /** Text shown in the dropdown. */
  label: string;
}

export interface PlaceholderField {
  /** Raw inner text of the token — used to match it when filling. */
  key: string;
  /** Human label shown in the fill-in dialog. */
  label: string;
  /** When set, render a dropdown of these options instead of a text input. */
  options?: PlaceholderOption[];
  /** When true, `options` are checkboxes and any number can be ticked. */
  multi?: boolean;
}

/**
 * A multi-select value is stored as a JSON array of the ticked option values
 * (in list order), since field values are plain strings.
 */
export function parseSelection(raw: string | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((v): v is string => typeof v === "string")
      : [];
  } catch {
    return [];
  }
}

export function serializeSelection(selected: string[]): string {
  return JSON.stringify(selected);
}

/** What ticked items are joined with in the final text. */
const SELECTION_SEPARATOR = ", ";

/** Guards against runaway recursion if a token somehow references itself. */
const MAX_DEPTH = 6;

interface Token {
  start: number;
  end: number;
  /** Text between the outer {{ and }}, which may contain nested tokens. */
  inner: string;
}

/** Finds {{…}} tokens at the top level, allowing nested {{…}} inside them. */
function findTokens(text: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < text.length - 1) {
    if (text[i] === "{" && text[i + 1] === "{") {
      let depth = 1;
      let j = i + 2;
      while (j < text.length - 1 && depth > 0) {
        if (text[j] === "{" && text[j + 1] === "{") {
          depth++;
          j += 2;
        } else if (text[j] === "}" && text[j + 1] === "}") {
          depth--;
          j += 2;
        } else {
          j++;
        }
      }
      if (depth === 0) {
        tokens.push({ start: i, end: j, inner: text.slice(i + 2, j - 2) });
        i = j;
        continue;
      }
    }
    i++;
  }
  return tokens;
}

/** Splits dropdown options on "|", ignoring pipes inside nested tokens. */
function splitOptions(inner: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = "";
  for (let i = 0; i < inner.length; i++) {
    if (inner[i] === "{" && inner[i + 1] === "{") {
      depth++;
      current += "{{";
      i++;
    } else if (inner[i] === "}" && inner[i + 1] === "}") {
      depth = Math.max(0, depth - 1);
      current += "}}";
      i++;
    } else if (inner[i] === "|" && depth === 0) {
      parts.push(current);
      current = "";
    } else {
      current += inner[i];
    }
  }
  parts.push(current);
  return parts;
}

/**
 * "Hello {{name}}" → "Hello [name]", so dropdown labels stay readable.
 * Formatting tags are dropped from the label only — the option's value keeps
 * them so bold/italic survives into the copied text.
 */
function prettifyLabel(text: string): string {
  return text
    .replace(/<[^>]+>/g, "")
    .replace(/\{\{\s*([^{}|]*?)\s*\}\}/g, "[$1]")
    .trim();
}

function toOption(part: string): PlaceholderOption {
  const trimmed = part.trim();
  return trimmed === ""
    ? { value: "", label: "(blank — inserts nothing)" }
    : { value: trimmed, label: prettifyLabel(trimmed) };
}

function parseDropdown(parts: string[]): {
  label: string;
  options: PlaceholderOption[];
} {
  let label = "Choose an option";
  let first = parts[0];
  const braceIndex = first.indexOf("{{");
  const colonIndex = first.indexOf(":");
  // A colon only names the field when it comes before any nested token.
  if (colonIndex > 0 && (braceIndex === -1 || colonIndex < braceIndex)) {
    label = first.slice(0, colonIndex).trim();
    first = first.slice(colonIndex + 1);
  }
  return { label, options: [first, ...parts.slice(1)].map(toOption) };
}

/**
 * Recognises `{{[A | B | C]}}` and `{{label: [A | B | C]}}` — a checklist
 * where several items can be ticked. Returns null for any other token.
 */
function parseMultiSelect(
  raw: string
): { label: string; options: PlaceholderOption[] } | null {
  let label = "Select items";
  let rest = raw;
  const braceIndex = rest.indexOf("{{");
  const colonIndex = rest.indexOf(":");
  if (colonIndex > 0 && (braceIndex === -1 || colonIndex < braceIndex)) {
    label = rest.slice(0, colonIndex).trim() || label;
    rest = rest.slice(colonIndex + 1);
  }
  rest = rest.trim();
  if (rest.length < 2 || !rest.startsWith("[") || !rest.endsWith("]")) {
    return null;
  }
  const options = splitOptions(rest.slice(1, -1))
    .map(toOption)
    .filter((o) => o.value !== "");
  return options.length > 0 ? { label, options } : null;
}

/**
 * Parses the {{…}} tokens that currently need input, in order of appearance.
 *
 * - `{{[Policy | Invoice | Receipt]}}` → checklist; ticked items are joined
 *   into the text (nothing ticked inserts nothing). Also accepts a label:
 *   `{{documents: [Policy | Invoice]}}`
 *
 * - `{{insured name}}`            → free-text input
 * - `{{Hi | Hello | Good day}}`   → dropdown of the |-separated options
 * - `{{greeting: Hi | Hello}}`    → dropdown with a custom label ("greeting")
 * - `{{Hi | | Hello}}`            → an empty option becomes "(blank)", so the
 *   dropdown can insert nothing at all when chosen
 * - `{{Hi {{name}} | Dear {{name}}}}` → the chosen option's own {{…}} tokens
 *   become extra fields, so a dropdown choice can contain a fill-in blank
 *
 * `values` is needed because nested fields depend on which option is selected.
 */
export function extractPlaceholderFields(
  body: string,
  values: Record<string, string> = {}
): PlaceholderField[] {
  const fields: PlaceholderField[] = [];
  const seen = new Set<string>();

  const walk = (text: string, depth: number) => {
    if (depth > MAX_DEPTH) return;
    for (const token of findTokens(text)) {
      const raw = token.inner;
      const multi = parseMultiSelect(raw);
      const parts = splitOptions(raw);

      if (multi) {
        if (!seen.has(raw)) {
          seen.add(raw);
          fields.push({ key: raw, label: multi.label, options: multi.options, multi: true });
        }
        // Each ticked item may carry its own fill-in fields.
        for (const item of parseSelection(values[raw])) walk(item, depth + 1);
      } else if (parts.length > 1) {
        const { label, options } = parseDropdown(parts);
        if (!seen.has(raw)) {
          seen.add(raw);
          fields.push({ key: raw, label, options });
        }
        // Whatever option is selected may carry its own fill-in fields.
        walk(values[raw] ?? options[0].value, depth + 1);
      } else if (!seen.has(raw)) {
        seen.add(raw);
        fields.push({ key: raw, label: raw.trim() });
      }
    }
  };

  walk(body, 0);
  return fields;
}

/**
 * Replaces every {{…}} token with its chosen/typed value.
 *
 * Dropdown fields always substitute their selected option — including the
 * blank one, which removes the token entirely — and any {{…}} inside that
 * option is resolved too. Free-text fields only substitute once something has
 * been typed, so an unfilled field still shows its `{{token}}` as a reminder.
 */
export function fillPlaceholders(
  body: string,
  fields: PlaceholderField[],
  values: Record<string, string>
): string {
  const resolve = (text: string, depth: number): string => {
    if (depth > MAX_DEPTH) return text;
    const tokens = findTokens(text);
    if (tokens.length === 0) return text;

    let out = "";
    let last = 0;
    for (const token of tokens) {
      out += text.slice(last, token.start);
      const raw = token.inner;
      const field = fields.find((f) => f.key === raw);
      const value = values[raw];

      if (field?.multi) {
        out += parseSelection(value)
          .map((item) => resolve(item, depth + 1))
          .join(SELECTION_SEPARATOR);
      } else if (field?.options) {
        out += resolve(value ?? field.options[0].value, depth + 1);
      } else if (value) {
        out += value;
      } else {
        // Not filled in yet — leave the token visible in the preview.
        out += text.slice(token.start, token.end);
      }
      last = token.end;
    }
    return out + text.slice(last);
  };

  return resolve(body, 0);
}
