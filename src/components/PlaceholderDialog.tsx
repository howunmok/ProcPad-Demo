import { useMemo, useState } from "react";
import {
  extractPlaceholderFields,
  fillPlaceholders,
} from "../lib/placeholders";
import { htmlToPlainText, sanitizeRichHtml } from "../lib/richText";
import { Modal } from "./Modal";
import { PlaceholderFieldsForm } from "./PlaceholderFieldsForm";
import { CopyIcon } from "./icons";

interface PlaceholderDialogProps {
  templateTitle: string;
  body: string;
  /** When true, `body` is rich-text HTML — preview and copy honor formatting. */
  bodyIsHtml?: boolean;
  onCopy: (finalText: string, finalHtml?: string) => void;
  onClose: () => void;
}

/**
 * Shown when a template body contains {{…}} tokens: free-text tokens get an
 * input, |-separated tokens get a dropdown; previews the result, then copies.
 */
export function PlaceholderDialog({
  templateTitle,
  body,
  bodyIsHtml,
  onCopy,
  onClose,
}: PlaceholderDialogProps) {
  // Dropdowns fall back to their first option; text fields start empty.
  const [values, setValues] = useState<Record<string, string>>({});

  // Recomputed as choices change: picking an option can reveal its own
  // fill-in fields (e.g. {{Hi {{name}} | Dear Sir}}).
  const fields = useMemo(
    () => extractPlaceholderFields(body, values),
    [body, values]
  );

  const rawPreview = useMemo(
    () => fillPlaceholders(body, fields, values),
    [body, fields, values]
  );
  const finalHtml = bodyIsHtml ? sanitizeRichHtml(rawPreview) : undefined;
  const finalText = finalHtml ? htmlToPlainText(finalHtml) : rawPreview;

  const setValue = (key: string, value: string) =>
    setValues((prev) => ({ ...prev, [key]: value }));

  return (
    <Modal title={`Fill in: ${templateTitle}`} onClose={onClose} maxWidth="max-w-lg">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onCopy(finalText, finalHtml);
        }}
        className="space-y-4"
      >
        <PlaceholderFieldsForm
          fields={fields}
          values={values}
          onChange={setValue}
          idPrefix="ph"
        />

        <div>
          <span className="mb-1 block text-sm font-medium text-slate-700">
            Preview
          </span>
          {finalHtml !== undefined ? (
            <div
              className="rich-content max-h-48 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600"
              dangerouslySetInnerHTML={{ __html: finalHtml }}
            />
          ) : (
            <div className="max-h-48 overflow-y-auto whitespace-pre-wrap break-words rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600">
              {finalText}
            </div>
          )}
        </div>

        <div className="flex justify-end gap-3 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-all duration-150 hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition-all duration-150 hover:bg-indigo-700 hover:shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 disabled:opacity-60"
          >
            <CopyIcon className="h-4 w-4" />
            Copy text
          </button>
        </div>
      </form>
    </Modal>
  );
}
