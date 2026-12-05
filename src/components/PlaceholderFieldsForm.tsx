import {
  parseSelection,
  serializeSelection,
  type PlaceholderField,
} from "../lib/placeholders";
import { ClearableInput } from "./ClearableInput";
import { FORM_INPUT_CLASS } from "./formStyles";

interface PlaceholderFieldsFormProps {
  fields: PlaceholderField[];
  values: Record<string, string>;
  onChange: (key: string, value: string) => void;
  /** Prefixes each input's id so labels stay unique across dialogs on the page. */
  idPrefix: string;
}

/**
 * Renders one input per {{…}} field — a dropdown for options, a clearable
 * text box otherwise. Shared by PlaceholderDialog, GroupCopyDialog and
 * EmailCopyDialog, which all fill the same kind of template body.
 */
export function PlaceholderFieldsForm({
  fields,
  values,
  onChange,
  idPrefix,
}: PlaceholderFieldsFormProps) {
  return (
    <>
      {fields.map((field, i) =>
        field.multi && field.options ? (
          <fieldset key={field.key}>
            <legend className="mb-1 block text-sm font-medium text-slate-700">
              {field.label}
            </legend>
            <div className="max-h-48 space-y-0.5 overflow-y-auto rounded-lg border border-slate-300 bg-white p-1.5">
              {field.options.map((option, oi) => {
                const selected = parseSelection(values[field.key]);
                const checked = selected.includes(option.value);
                return (
                  <label
                    key={`${option.value}-${oi}`}
                    className="flex cursor-pointer items-start gap-2 rounded-md px-2 py-1 text-sm text-slate-700 hover:bg-slate-50"
                  >
                    <input
                      type="checkbox"
                      autoFocus={i === 0 && oi === 0}
                      checked={checked}
                      onChange={() => {
                        // Keep the template's item order, whatever order they were ticked in.
                        const next = field
                          .options!.map((o) => o.value)
                          .filter((v) =>
                            v === option.value ? !checked : selected.includes(v)
                          );
                        onChange(field.key, serializeSelection(next));
                      }}
                      className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 accent-indigo-600"
                    />
                    <span className="min-w-0 break-words">{option.label}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        ) : (
        <div key={field.key}>
          <label
            htmlFor={`${idPrefix}-${i}`}
            className="mb-1 block text-sm font-medium text-slate-700"
          >
            {field.label}
          </label>
          {field.options ? (
            <select
              id={`${idPrefix}-${i}`}
              autoFocus={i === 0}
              value={values[field.key] ?? field.options[0].value}
              onChange={(e) => onChange(field.key, e.target.value)}
              className={`${FORM_INPUT_CLASS} bg-white`}
            >
              {field.options.map((option, oi) => (
                <option key={`${option.value}-${oi}`} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          ) : (
            <ClearableInput
              id={`${idPrefix}-${i}`}
              autoFocus={i === 0}
              value={values[field.key] ?? ""}
              onChange={(value) => onChange(field.key, value)}
              placeholder={`Value for {{${field.label}}}`}
            />
          )}
        </div>
        )
      )}
    </>
  );
}
