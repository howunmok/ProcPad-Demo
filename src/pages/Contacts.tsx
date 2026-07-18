import { useEffect, useMemo, useState } from "react";
import { deleteContact, subscribeContacts } from "../lib/contacts";
import { contactDisplayName, type Contact } from "../lib/types";
import { useAuth } from "../context/AuthContext";
import { useCopyToClipboard } from "../hooks/useCopyToClipboard";
import { useToast } from "../components/Toast";
import { Spinner } from "../components/Spinner";
import { EmptyState } from "../components/EmptyState";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { ContactFormModal } from "../components/ContactFormModal";
import {
  ContactsIcon,
  CopyIcon,
  EnvelopeIcon,
  PencilIcon,
  PhoneIcon,
  PlusIcon,
  SearchIcon,
  TrashIcon,
} from "../components/icons";

export function Contacts() {
  const showToast = useToast();
  const copy = useCopyToClipboard();
  const { user } = useAuth();
  const canEdit = user !== null;

  const [contacts, setContacts] = useState<Contact[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [search, setSearch] = useState("");
  const [tagFilter, setTagFilter] = useState("All");

  const [editorTarget, setEditorTarget] = useState<Contact | null | "new">(null);
  const [deleteTarget, setDeleteTarget] = useState<Contact | null>(null);

  useEffect(() => {
    return subscribeContacts(setContacts, () => setLoadError(true));
  }, []);

  const allTags = useMemo(() => {
    if (!contacts) return [];
    return [...new Set(contacts.flatMap((c) => c.tags))].sort((a, b) =>
      a.localeCompare(b)
    );
  }, [contacts]);

  const filtered = useMemo(() => {
    if (!contacts) return [];
    const term = search.trim().toLowerCase();
    return contacts.filter((c) => {
      if (tagFilter !== "All" && !c.tags.includes(tagFilter)) return false;
      if (!term) return true;
      return (
        c.name.toLowerCase().includes(term) ||
        c.company.toLowerCase().includes(term) ||
        c.email.toLowerCase().includes(term) ||
        c.phone.toLowerCase().includes(term) ||
        c.notes.toLowerCase().includes(term) ||
        c.tags.some((tag) => tag.toLowerCase().includes(term))
      );
    });
  }, [contacts, search, tagFilter]);

  const copyValue = async (value: string, label: string) => {
    const ok = await copy(value);
    showToast(
      ok ? `${label} copied` : "Copy failed — try again",
      ok ? "success" : "error"
    );
  };

  return (
    <div>
      {/* Page header */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Contacts</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Underwriter directory — copy an email or phone number in one click.
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={() => setEditorTarget("new")}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-700"
          >
            <PlusIcon className="h-4 w-4" />
            New contact
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="mb-5 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1 sm:max-w-xs">
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search contacts…"
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>
        <select
          value={tagFilter}
          onChange={(e) => setTagFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 sm:w-52"
        >
          <option value="All">All tags</option>
          {allTags.map((tag) => (
            <option key={tag} value={tag}>
              {tag}
            </option>
          ))}
        </select>
      </div>

      {/* Content */}
      {loadError ? (
        <EmptyState
          icon={<ContactsIcon className="h-7 w-7" />}
          title="Couldn't load contacts"
          description="Check your connection and Firestore rules, then reload the page."
        />
      ) : contacts === null ? (
        <Spinner label="Loading contacts…" />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<ContactsIcon className="h-7 w-7" />}
          title={contacts.length === 0 ? "No contacts yet" : "No matches found"}
          description={
            contacts.length === 0
              ? "Add the underwriters you deal with so their details are always one click away."
              : "Try a different search term or tag."
          }
          action={
            contacts.length === 0 && canEdit ? (
              <button
                type="button"
                onClick={() => setEditorTarget("new")}
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-700"
              >
                <PlusIcon className="h-4 w-4" />
                New contact
              </button>
            ) : undefined
          }
        />
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Name</th>
                  <th className="px-4 py-3 font-medium">Email</th>
                  <th className="px-4 py-3 font-medium">Phone</th>
                  <th className="px-4 py-3 font-medium">Tags</th>
                  <th className="px-4 py-3 font-medium">Notes</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((contact) => (
                  <tr key={contact.id} className="group hover:bg-slate-50/70">
                    <td className="px-4 py-3 align-top">
                      <div className="font-medium text-slate-900">
                        {contactDisplayName(contact)}
                      </div>
                      {contact.name && contact.company && (
                        <div className="text-xs text-slate-500">
                          {contact.company}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 align-top">
                      {contact.email ? (
                        <CopyableValue
                          value={contact.email}
                          onCopy={() => void copyValue(contact.email, "Email")}
                        />
                      ) : (
                        <span className="text-slate-300">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 align-top">
                      {contact.phone ? (
                        <CopyableValue
                          value={contact.phone}
                          onCopy={() => void copyValue(contact.phone, "Phone")}
                        />
                      ) : (
                        <span className="text-slate-300">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 align-top">
                      <div className="flex flex-wrap gap-1">
                        {contact.tags.map((tag) => (
                          <span
                            key={tag}
                            className="rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="max-w-[16rem] px-4 py-3 align-top">
                      <p
                        className="line-clamp-2 text-xs text-slate-500"
                        title={contact.notes}
                      >
                        {contact.notes || "—"}
                      </p>
                    </td>
                    <td className="px-4 py-3 align-top">
                      {canEdit && (
                        <RowActions
                          onEdit={() => setEditorTarget(contact)}
                          onDelete={() => setDeleteTarget(contact)}
                        />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="space-y-3 md:hidden">
            {filtered.map((contact) => (
              <div
                key={contact.id}
                className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold text-slate-900">
                      {contactDisplayName(contact)}
                    </div>
                    {contact.name && contact.company && (
                      <div className="text-xs text-slate-500">
                        {contact.company}
                      </div>
                    )}
                  </div>
                  {canEdit && (
                    <RowActions
                      onEdit={() => setEditorTarget(contact)}
                      onDelete={() => setDeleteTarget(contact)}
                    />
                  )}
                </div>

                <div className="mt-3 space-y-2 text-sm">
                  {contact.email && (
                    <div className="flex min-w-0 items-center gap-2">
                      <EnvelopeIcon className="h-4 w-4 shrink-0 text-slate-400" />
                      <CopyableValue
                        value={contact.email}
                        alwaysShowCopy
                        onCopy={() => void copyValue(contact.email, "Email")}
                      />
                    </div>
                  )}
                  {contact.phone && (
                    <div className="flex min-w-0 items-center gap-2">
                      <PhoneIcon className="h-4 w-4 shrink-0 text-slate-400" />
                      <CopyableValue
                        value={contact.phone}
                        alwaysShowCopy
                        onCopy={() => void copyValue(contact.phone, "Phone")}
                      />
                    </div>
                  )}
                </div>

                {contact.tags.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1">
                    {contact.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                )}

                {contact.notes && (
                  <p className="mt-3 text-xs leading-relaxed text-slate-500">
                    {contact.notes}
                  </p>
                )}
              </div>
            ))}
          </div>
        </>
      )}

      {/* Dialogs */}
      {editorTarget !== null && (
        <ContactFormModal
          contact={editorTarget === "new" ? null : editorTarget}
          onClose={() => setEditorTarget(null)}
        />
      )}

      {deleteTarget && (
        <ConfirmDialog
          title="Delete contact"
          message={`"${contactDisplayName(deleteTarget)}" will be permanently deleted.`}
          onConfirm={async () => {
            await deleteContact(deleteTarget.id);
            showToast("Contact deleted");
            setDeleteTarget(null);
          }}
          onClose={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}

function CopyableValue({
  value,
  onCopy,
  alwaysShowCopy = false,
}: {
  value: string;
  onCopy: () => void;
  alwaysShowCopy?: boolean;
}) {
  return (
    <span className="inline-flex min-w-0 max-w-full items-center gap-1.5">
      <span className="truncate text-slate-700">{value}</span>
      <button
        type="button"
        aria-label={`Copy ${value}`}
        onClick={onCopy}
        className={`shrink-0 rounded-md p-1 text-slate-400 transition hover:bg-indigo-50 hover:text-indigo-600 ${
          alwaysShowCopy ? "" : "opacity-0 group-hover:opacity-100 focus:opacity-100"
        }`}
      >
        <CopyIcon className="h-4 w-4" />
      </button>
    </span>
  );
}

function RowActions({
  onEdit,
  onDelete,
}: {
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="flex justify-end gap-0.5">
      <button
        type="button"
        aria-label="Edit contact"
        onClick={onEdit}
        className="rounded-md p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
      >
        <PencilIcon className="h-4 w-4" />
      </button>
      <button
        type="button"
        aria-label="Delete contact"
        onClick={onDelete}
        className="rounded-md p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
      >
        <TrashIcon className="h-4 w-4" />
      </button>
    </div>
  );
}
