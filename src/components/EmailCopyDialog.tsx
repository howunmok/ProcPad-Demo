import { useEffect, useMemo, useState } from "react";
import {
  extractPlaceholderFields,
  fillPlaceholders,
} from "../lib/placeholders";
import { htmlToPlainText, sanitizeRichHtml } from "../lib/richText";
import type { Template } from "../lib/types";
import { useCopyToClipboard } from "../hooks/useCopyToClipboard";
import { useToast } from "./Toast";
import { Modal } from "./Modal";
import { PlaceholderFieldsForm } from "./PlaceholderFieldsForm";
import { CheckCircleIcon, CopyIcon } from "./icons";

interface EmailCopyDialogProps {
  template: Template;
  onClose: () => void;
}

/**
 * Popup for templates with a separate email title: copy the title and the
 * body independently, each with its own Copy button. Closes automatically
 * once both have been copied at least once. The content half preserves rich
 * formatting (bold/italic/lists) when the template body is rich text; the
 * title is always plain, matching how email subject lines work.
 */
export function EmailCopyDialog({ template, onClose }: EmailCopyDialogProps) {
  const copy = useCopyToClipboard();
  const showToast = useToast();

  const emailTitle = template.emailTitle ?? "";
  // Placeholders can appear in either part; filled together from one set of inputs.
  const [values, setValues] = useState<Record<string, string>>({});

  // Recomputed as choices change: a chosen option can carry its own fields.
  const fields = useMemo(
    () => extractPlaceholderFields(`${emailTitle}\n${template.body}`, values),
    [emailTitle, template.body, values]
  );
  const [titleCopied, setTitleCopied] = useState(false);
  const [contentCopied, setContentCopied] = useState(false);

  const filledTitle = useMemo(
    () => fillPlaceholders(emailTitle, fields, values),
    [emailTitle, fields, values]
  );
  const rawFilledBody = useMemo(
    () => fillPlaceholders(template.body, fields, values),
    [template.body, fields, values]
  );
  const contentHtml = template.bodyIsHtml
    ? sanitizeRichHtml(rawFilledBody)
    : undefined;
  const contentText = contentHtml ? htmlToPlainText(contentHtml) : rawFilledBody;

  const setValue = (key: string, value: string) =>
    setValues((prev) => ({ ...prev, [key]: value }));

  const copyTitle = async () => {
    const ok = await copy(filledTitle);
    showToast(ok ? "Title copied" : "Copy failed — try again", ok ? "success" : "error");
    if (ok) setTitleCopied(true);
  };

  const copyContent = async () => {
    const ok = await copy(contentText, contentHtml);
    showToast(ok ? "Content copied" : "Copy failed — try again", ok ? "success" : "error");
    if (ok) setContentCopied(true);
  };

  // Auto-close once both pieces have been copied — brief delay so the
  // checkmarks are visible before the dialog disappears.
  useEffect(() => {
    if (titleCopied && contentCopied) {
      const timer = window.setTimeout(onClose, 500);
      return () => window.clearTimeout(timer);
    }
  }, [titleCopied, contentCopied, onClose]);

  return (
    <Modal title={template.title} onClose={onClose} maxWidth="max-w-lg">
      {fields.length > 0 && (
        <div className="mb-4 space-y-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
            Fill in — applied to title and content
          </p>
          <PlaceholderFieldsForm
            fields={fields}
            values={values}
            onChange={setValue}
            idPrefix="em"
          />
        </div>
      )}

      <div className="space-y-2.5">
        <EmailPart
          label="Email title"
          text={filledTitle}
          copied={titleCopied}
          onCopy={() => void copyTitle()}
        />
        <EmailPart
          label="Content"
          text={contentText}
          html={contentHtml}
          copied={contentCopied}
          onCopy={() => void copyContent()}
          multiline
        />
      </div>

      <p className="mt-4 text-xs text-slate-400">
        Copy both — this window closes automatically once the title and
        content have been copied.
      </p>

      <div className="mt-3 flex justify-end border-t border-slate-100 pt-4">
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

interface EmailPartProps {
  label: string;
  text: string;
  /** When set, renders as formatted HTML instead of monospace plain text. */
  html?: string;
  copied: boolean;
  onCopy: () => void;
  multiline?: boolean;
}

function EmailPart({ label, text, html, copied, onCopy, multiline }: EmailPartProps) {
  return (
    <div
      className={`rounded-lg border px-3 py-2.5 transition ${
        copied ? "border-emerald-200 bg-emerald-50/70" : "border-slate-200 bg-white"
      }`}
    >
      <div className="mb-1 flex items-center justify-between gap-2">
        <span className="text-xs font-medium uppercase tracking-wide text-slate-400">
          {label}
        </span>
        <div className="flex items-center gap-1.5">
          {copied && <CheckCircleIcon className="h-4 w-4 text-emerald-500" />}
          <button
            type="button"
            onClick={onCopy}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
              copied
                ? "bg-emerald-100 text-emerald-700 hover:bg-emerald-200"
                : "bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
            }`}
          >
            <CopyIcon className="h-3.5 w-3.5" />
            {copied ? "Again" : "Copy"}
          </button>
        </div>
      </div>
      {html !== undefined ? (
        <div
          className={`rich-content break-words text-[13px] text-slate-700 ${
            multiline ? "max-h-40 overflow-y-auto" : ""
          }`}
          dangerouslySetInnerHTML={{ __html: html }}
        />
      ) : (
        <p
          className={`whitespace-pre-wrap break-words font-mono text-[13px] text-slate-700 ${
            multiline ? "max-h-40 overflow-y-auto" : ""
          }`}
        >
          {text}
        </p>
      )}
    </div>
  );
}
