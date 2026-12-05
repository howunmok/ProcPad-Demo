import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import {
  BoldIcon,
  BulletListIcon,
  IndentDecreaseIcon,
  IndentIncreaseIcon,
  ItalicIcon,
  NumberedListIcon,
  UnderlineIcon,
} from "./icons";

const TOOLBAR_BUTTONS = [
  { command: "bold", icon: BoldIcon, label: "Bold" },
  { command: "italic", icon: ItalicIcon, label: "Italic" },
  { command: "underline", icon: UnderlineIcon, label: "Underline" },
  { command: "insertUnorderedList", icon: BulletListIcon, label: "Bullet list" },
  { command: "insertOrderedList", icon: NumberedListIcon, label: "Numbered list" },
  { command: "outdent", icon: IndentDecreaseIcon, label: "Decrease indent" },
  { command: "indent", icon: IndentIncreaseIcon, label: "Increase indent" },
] as const;

interface RichTextEditorProps {
  /** HTML content. */
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
}

/**
 * A lightweight WYSIWYG editor for template bodies — bold/italic/underline,
 * bullet/numbered lists and indent, matching what Outlook/Word support so
 * formatting survives a copy-paste into an email.
 *
 * Exposes its contentEditable DOM node via ref so a parent toolbar (e.g. the
 * "+ Fill-in field" buttons) can read the current selection and insert text.
 */
export const RichTextEditor = forwardRef<HTMLDivElement, RichTextEditorProps>(
  function RichTextEditor({ value, onChange, placeholder }, forwardedRef) {
    const innerRef = useRef<HTMLDivElement>(null);
    useImperativeHandle(forwardedRef, () => innerRef.current!, []);

    const lastValueRef = useRef(value);

    // Mount + sync external value changes (e.g. switching templates) without
    // clobbering the cursor on every keystroke.
    useEffect(() => {
      const el = innerRef.current;
      if (el && value !== lastValueRef.current && document.activeElement !== el) {
        el.innerHTML = value;
        lastValueRef.current = value;
      }
    }, [value]);

    useEffect(() => {
      if (innerRef.current) innerRef.current.innerHTML = value;
      // Initial mount only.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const handleInput = () => {
      const html = innerRef.current?.innerHTML ?? "";
      lastValueRef.current = html;
      onChange(html);
    };

    const exec = (command: string) => {
      innerRef.current?.focus();
      document.execCommand(command);
      handleInput();
    };

    const isEmpty = value.replace(/<[^>]*>/g, "").trim() === "";

    return (
      <div className="overflow-hidden rounded-lg border border-slate-300 focus-within:border-indigo-500 focus-within:ring-2 focus-within:ring-indigo-500/20">
        <div className="flex flex-wrap gap-0.5 border-b border-slate-200 bg-slate-50 px-1.5 py-1">
          {TOOLBAR_BUTTONS.map(({ command, icon: Icon, label }) => (
            <button
              key={command}
              type="button"
              title={label}
              aria-label={label}
              // Prevent the editor from losing focus/selection before the click fires.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => exec(command)}
              className="rounded-md p-1.5 text-slate-500 transition hover:bg-slate-200 hover:text-slate-800"
            >
              <Icon className="h-4 w-4" />
            </button>
          ))}
        </div>
        <div className="relative">
          {isEmpty && placeholder && (
            <span className="pointer-events-none absolute left-3 top-2 text-sm text-slate-400">
              {placeholder}
            </span>
          )}
          <div
            ref={innerRef}
            contentEditable
            suppressContentEditableWarning
            onInput={handleInput}
            className="rich-content min-h-[12rem] max-h-[28rem] overflow-y-auto px-3 py-2 text-sm leading-relaxed outline-none"
          />
        </div>
      </div>
    );
  }
);
