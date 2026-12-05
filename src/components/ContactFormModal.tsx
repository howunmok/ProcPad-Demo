import { useState, type FormEvent } from "react";
import { createContact, updateContact } from "../lib/contacts";
import type { Contact } from "../lib/types";
import { useToast } from "./Toast";
import { Modal } from "./Modal";
import { TagInput } from "./TagInput";
import { FORM_INPUT_CLASS } from "./formStyles";

interface ContactFormModalProps {
  contact: Contact | null;
  onClose: () => void;
}

export function ContactFormModal({ contact, onClose }: ContactFormModalProps) {
  const showToast = useToast();

  const [name, setName] = useState(contact?.name ?? "");
  const [company, setCompany] = useState(contact?.company ?? "");
  const [email, setEmail] = useState(contact?.email ?? "");
  const [phone, setPhone] = useState(contact?.phone ?? "");
  const [tags, setTags] = useState<string[]>(contact?.tags ?? []);
  const [notes, setNotes] = useState(contact?.notes ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() && !company.trim()) {
      setError("Enter a name or a company (at least one).");
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const input = {
        name: name.trim(),
        company: company.trim(),
        email: email.trim(),
        phone: phone.trim(),
        tags,
        notes: notes.trim(),
      };
      if (contact) {
        await updateContact(contact.id, input);
      } else {
        await createContact(input);
      }
      showToast(contact ? "Contact updated" : "Contact added");
      onClose();
    } catch {
      setError("Saving failed. Please check your connection and try again.");
      setSaving(false);
    }
  };

  return (
    <Modal title={contact ? "Edit contact" : "New contact"} onClose={onClose} maxWidth="max-w-xl">
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="ct-company" className="mb-1 block text-sm font-medium text-slate-700">
              Company
            </label>
            <input
              id="ct-company"
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              placeholder="Intact, Aviva…"
              autoFocus
              className={FORM_INPUT_CLASS}
            />
          </div>
          <div>
            <label htmlFor="ct-name" className="mb-1 block text-sm font-medium text-slate-700">
              Underwriter name{" "}
              <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <input
              id="ct-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Jane Underwriter"
              className={FORM_INPUT_CLASS}
            />
          </div>
          <div>
            <label htmlFor="ct-email" className="mb-1 block text-sm font-medium text-slate-700">
              Email
            </label>
            <input
              id="ct-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="jane@insurer.com"
              className={FORM_INPUT_CLASS}
            />
          </div>
          <div>
            <label htmlFor="ct-phone" className="mb-1 block text-sm font-medium text-slate-700">
              Phone
            </label>
            <input
              id="ct-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="416-555-0123 ext. 200"
              className={FORM_INPUT_CLASS}
            />
          </div>
        </div>

        <div>
          <span className="mb-1 block text-sm font-medium text-slate-700">
            Tags
          </span>
          <TagInput
            tags={tags}
            onChange={setTags}
            placeholder='e.g. "Fleet", "Commercial Auto"'
          />
        </div>

        <div>
          <label htmlFor="ct-notes" className="mb-1 block text-sm font-medium text-slate-700">
            Notes
          </label>
          <textarea
            id="ct-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            placeholder="Preferences, turnaround times, portfolio details…"
            className={`${FORM_INPUT_CLASS} resize-y`}
          />
        </div>

        {error && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-all duration-150 hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-medium text-white shadow-sm transition-all duration-150 hover:bg-indigo-700 hover:shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 disabled:opacity-60"
          >
            {saving ? "Saving…" : contact ? "Save changes" : "Add contact"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
