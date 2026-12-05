import { useMemo, useState } from "react";
import {
  extractPlaceholderFields,
  fillPlaceholders,
} from "../lib/placeholders";
import type { Template } from "../lib/types";
import { useCopyToClipboard } from "../hooks/useCopyToClipboard";
import { useToast } from "./Toast";
import { Modal } from "./Modal";
import { PlaceholderFieldsForm } from "./PlaceholderFieldsForm";
import { CheckCircleIcon, CopyIcon } from "./icons";

/** Splits a group template's body into its copyable items (one per line). */
export function groupItems(body: string): string[] {
  return body
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

interface GroupCopyDialogProps {
  template: Template;
  onClose: () => void;
}

/**
 * Popup for "group" templates: lists every line with its own Copy button.
 * Placeholders are filled once at the top and applied to all lines.
 * Stays open until closed manually, so items can be copied one by one.
 */
export function GroupCopyDialog({ template, onClose }: GroupCopyDialogProps) {
  const copy = useCopyToClipboard();
  const showToast = useToast();

  const items = useMemo(() => groupItems(template.body), [template.body]);
  const [values, setValues] = useState<Record<string, string>>({});

  // Recomputed as choices change: a chosen option can carry its own fields.
  const fields = useMemo(
    () => extractPlaceholderFields(template.body, values),
    [template.body, values]
  );
  const [copiedIndexes, setCopiedIndexes] = useState<Set<number>>(new Set());

  const filledItems = useMemo(
    () => items.map((item) => fillPlaceholders(item, fields, values)),
    [items, fields, values]
  );

  const setValue = (key: string, value: string) =>
    setValues((prev) => ({ ...prev, [key]: value }));

  const copyItem = async (index: number) => {
    const ok = await copy(filledItems[index]);
    showToast(ok ? "Copied" : "Copy failed — try again", ok ? "success" : "error");
    if (ok) {
      setCopiedIndexes((prev) => new Set(prev).add(index));
    }
  };

  const copyAll = async () => {
    const ok = await copy(filledItems.join("\n"));
    showToast(
      ok ? "All items copied" : "Copy failed — try again",
      ok ? "success" : "error"
    );
    if (ok) {
      setCopiedIndexes(new Set(filledItems.map((_, i) => i)));
    }
  };

  return (
    <Modal title={template.title} onClose={onClose} maxWidth="max-w-lg">
      {fields.length > 0 && (
        <div className="mb-4 space-y-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
            Fill in once — applied to every item
          </p>
          <PlaceholderFieldsForm
            fields={fields}
            values={values}
            onChange={setValue}
            idPrefix="gp"
          />
        </div>
      )}

      <div className="mb-2 flex items-center justify-between">
        <span className="text-xs font-medium uppercase tracking-wide text-slate-400">
          {items.length} item{items.length !== 1 ? "s" : ""} — copy one by one
        </span>
        <button
          type="button"
          onClick={() => void copyAll()}
          className="text-xs font-semibold text-indigo-600 transition hover:text-indigo-700"
        >
          Copy all
        </button>
      </div>

      <ul className="space-y-1.5">
        {filledItems.map((text, index) => {
          const isCopied = copiedIndexes.has(index);
          return (
            <li
              key={index}
              className={`flex items-center gap-2 rounded-lg border px-3 py-2 transition ${
                isCopied
                  ? "border-emerald-200 bg-emerald-50/70"
                  : "border-slate-200 bg-white"
              }`}
            >
              <span className="min-w-0 flex-1 break-words font-mono text-[13px] text-slate-700">
                {text}
              </span>
              {isCopied && (
                <CheckCircleIcon className="h-4 w-4 shrink-0 text-emerald-500" />
              )}
              <button
                type="button"
                onClick={() => void copyItem(index)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                  isCopied
                    ? "bg-emerald-100 text-emerald-700 hover:bg-emerald-200"
                    : "bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
                }`}
              >
                <CopyIcon className="h-3.5 w-3.5" />
                {isCopied ? "Again" : "Copy"}
              </button>
            </li>
          );
        })}
      </ul>

      <div className="mt-5 flex justify-end border-t border-slate-100 pt-4">
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-slate-300 bg-white px-5 py-2 text-sm font-medium text-slate-700 transition-all duration-150 hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 disabled:opacity-50"
        >
          Close
        </button>
      </div>
    </Modal>
  );
}
