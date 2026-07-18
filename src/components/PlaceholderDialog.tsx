import { useMemo, useState } from "react";
import { fillPlaceholders, type PlaceholderField } from "../lib/placeholders";
import { Modal } from "./Modal";
import { CopyIcon } from "./icons";

interface PlaceholderDialogProps {
  templateTitle: string;
  body: string;
  fields: PlaceholderField[];
  onCopy: (finalText: string) => void;
  onClose: () => void;
}

/**
 * Shown when a template body contains {{…}} tokens: free-text tokens get an
 * input, |-separated tokens get a dropdown; previews the result, then copies.
 */
export function PlaceholderDialog({
  templateTitle,
  body,
  fields,
  onCopy,
  onClose,
}: PlaceholderDialogProps) {
  const [values, setValues] = useState<Record<string, string>>(() =>
    // Dropdowns default to their first option; text fields start empty.
    Object.fromEntries(fields.map((f) => [f.key, f.options?.[0] ?? ""]))
  );

  const preview = useMemo(() => fillPlaceholders(body, values), [body, values]);

  const setValue = (key: string, value: string) =>
    setValues((prev) => ({ ...prev, [key]: value }));

  const inputClass =
    "w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20";

  return (
    <Modal title={`Fill in: ${templateTitle}`} onClose={onClose} maxWidth="max-w-lg">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onCopy(preview);
        }}
        className="space-y-4"
      >
        {fields.map((field, i) => (
          <div key={field.key}>
            <label
              htmlFor={`ph-${i}`}
              className="mb-1 block text-sm font-medium text-slate-700"
            >
              {field.label}
            </label>
            {field.options ? (
              <select
                id={`ph-${i}`}
                autoFocus={i === 0}
                value={values[field.key] ?? field.options[0]}
                onChange={(e) => setValue(field.key, e.target.value)}
                className={`${inputClass} bg-white`}
              >
                {field.options.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            ) : (
              <input
                id={`ph-${i}`}
                autoFocus={i === 0}
                value={values[field.key] ?? ""}
                onChange={(e) => setValue(field.key, e.target.value)}
                placeholder={`Value for {{${field.label}}}`}
                className={inputClass}
              />
            )}
          </div>
        ))}

        <div>
          <span className="mb-1 block text-sm font-medium text-slate-700">
            Preview
          </span>
          <div className="max-h-48 overflow-y-auto whitespace-pre-wrap break-words rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600">
            {preview}
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-700"
          >
            <CopyIcon className="h-4 w-4" />
            Copy text
          </button>
        </div>
      </form>
    </Modal>
  );
}
