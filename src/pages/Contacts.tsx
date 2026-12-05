import { Fragment, useEffect, useMemo, useState, type ReactNode } from "react";
import { deleteContact, subscribeContacts } from "../lib/contacts";
import {
  contactDisplayName,
  contactSecondaryName,
  type Contact,
} from "../lib/types";
import { CATEGORY_COLORS, CATEGORY_COLOR_KEYS } from "../lib/colors";
import { useAuth, useCanEdit } from "../context/AuthContext";
import { useCopyToClipboard } from "../hooks/useCopyToClipboard";
import { useToast } from "../components/Toast";
import { EmptyState } from "../components/EmptyState";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { ContactFormModal } from "../components/ContactFormModal";
import { SearchInput } from "../components/SearchInput";
import { PageHeader } from "../components/PageHeader";
import { Button, IconButton } from "../components/Button";
import { SkeletonTable } from "../components/Skeleton";
import {
  ChevronDownIcon,
  ContactsIcon,
  CopyIcon,
  EnvelopeIcon,
  PencilIcon,
  PhoneIcon,
  PlusIcon,
  TrashIcon,
} from "../components/icons";

export function Contacts() {
  const showToast = useToast();
  const copy = useCopyToClipboard();
  const { user } = useAuth();
  // Any signed-in user can create; only a contact's creator can change it.
  const canEdit = user !== null;
  const canEditItem = useCanEdit();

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

  // Contacts sharing a company (case-insensitive) are listed under one
  // collapsible company row; `contacts` is already sorted by company.
  const groups = useMemo(() => {
    const map = new Map<string, ContactGroup>();
    for (const contact of filtered) {
      const company = contact.company.trim();
      const key = company ? `company:${company.toLowerCase()}` : `contact:${contact.id}`;
      const group = map.get(key);
      if (group) {
        group.contacts.push(contact);
      } else {
        map.set(key, { key, company, contacts: [contact] });
      }
    }
    return [...map.values()];
  }, [filtered]);

  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set());
  const searching = search.trim() !== "";
  // While searching, every matching company is opened so hits are visible.
  const isExpanded = (key: string) => searching || expandedGroups.has(key);
  const toggleGroup = (key: string) => {
    if (searching) return;
    setExpandedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  const filtersActive = tagFilter !== "All" || search.trim() !== "";

  const clearFilters = () => {
    setTagFilter("All");
    setSearch("");
  };

  const copyValue = async (value: string, label: string) => {
    const ok = await copy(value);
    showToast(
      ok ? `${label} copied` : "Copy failed — try again",
      ok ? "success" : "error"
    );
  };

  const rowHandlers = (contact: Contact) => ({
    canEdit: canEditItem(contact),
    onEdit: () => setEditorTarget(contact),
    onDelete: () => setDeleteTarget(contact),
    onCopy: (value: string, label: string) => void copyValue(value, label),
  });

  return (
    <div>
      <PageHeader
        icon={<ContactsIcon className="h-5 w-5" />}
        title="Contacts"
        description="Underwriter directory — copy an email or phone number in one click."
        count={contacts?.length}
        countLabel="contacts saved"
        actions={
          canEdit && (
            <Button
              onClick={() => setEditorTarget("new")}
              icon={<PlusIcon className="h-4 w-4" />}
            >
              New contact
            </Button>
          )
        }
      />

      {/* Filters */}
      <div className="mb-5 flex flex-col gap-3 sm:flex-row">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search contacts…"
          className="flex-1 sm:max-w-xs"
        />
        <select
          value={tagFilter}
          onChange={(e) => setTagFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm shadow-sm outline-none transition-all duration-150 hover:border-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 sm:w-52"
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
        <SkeletonTable />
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
            contacts.length === 0 ? (
              canEdit ? (
                <Button
                  onClick={() => setEditorTarget("new")}
                  icon={<PlusIcon className="h-4 w-4" />}
                >
                  New contact
                </Button>
              ) : undefined
            ) : filtersActive ? (
              <Button variant="secondary" onClick={clearFilters}>
                Clear filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          {/* Desktop table */}
          <div className="surface animate-fade-in hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Company / Underwriter</th>
                  <th className="px-4 py-3 font-medium">Email</th>
                  <th className="px-4 py-3 font-medium">Phone</th>
                  <th className="px-4 py-3 font-medium">Tags</th>
                  <th className="px-4 py-3 font-medium">Notes</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {groups.map((group) => {
                  if (group.contacts.length === 1) {
                    const contact = group.contacts[0];
                    return (
                      <ContactRow
                        key={contact.id}
                        contact={contact}
                        {...rowHandlers(contact)}
                      />
                    );
                  }
                  const open = isExpanded(group.key);
                  return (
                    <Fragment key={group.key}>
                      <GroupRow
                        group={group}
                        open={open}
                        onToggle={() => toggleGroup(group.key)}
                      />
                      {open &&
                        group.contacts.map((contact, i) => (
                          <ContactRow
                            key={contact.id}
                            contact={contact}
                            nested={i === group.contacts.length - 1 ? "last" : "middle"}
                            {...rowHandlers(contact)}
                          />
                        ))}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="space-y-3 md:hidden">
            {groups.map((group) => {
              if (group.contacts.length === 1) {
                const contact = group.contacts[0];
                return (
                  <div key={contact.id} className="surface p-4">
                    <ContactDetails
                      contact={contact}
                      leading={
                        <Monogram
                          text={contactDisplayName(contact)}
                          person={!contact.company}
                        />
                      }
                      title={contactDisplayName(contact)}
                      subtitle={contactSecondaryName(contact)}
                      {...rowHandlers(contact)}
                    />
                  </div>
                );
              }
              const open = isExpanded(group.key);
              return (
                <div key={group.key} className="surface overflow-hidden">
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.key)}
                    aria-expanded={open}
                    className={`flex w-full items-center gap-3 p-4 text-left transition-colors duration-150 ${
                      open ? "bg-indigo-50/40" : "hover:bg-slate-50"
                    }`}
                  >
                    <Monogram text={group.company} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold text-slate-900">
                        {group.company}
                      </div>
                      <div className="text-xs text-slate-500">
                        {group.contacts.length} underwriters
                      </div>
                    </div>
                    <PeopleStack contacts={group.contacts} max={3} />
                    <Chevron open={open} />
                  </button>
                  {open && (
                    <div className="divide-y divide-slate-100 border-t border-slate-100">
                      {group.contacts.map((contact) => (
                        <div key={contact.id} className="px-4 py-3">
                          <ContactDetails
                            contact={contact}
                            leading={<PersonAvatar name={contact.name} />}
                            title={contact.name || UNNAMED}
                            muted={!contact.name}
                            indentDetails
                            {...rowHandlers(contact)}
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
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
          message={`"${[contactSecondaryName(deleteTarget), contactDisplayName(deleteTarget)].filter(Boolean).join(" — ")}" will be permanently deleted.`}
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

/** Shown in place of the name for a company contact saved without one. */
const UNNAMED = "(No name)";

interface ContactGroup {
  key: string;
  /** "" for a contact without a company (always a group of one). */
  company: string;
  contacts: Contact[];
}

interface ContactActionProps {
  canEdit: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onCopy: (value: string, label: string) => void;
}

/** "ABC Insurance Co." → "AI"; "Intact" → "I". */
function initials(text: string): string {
  const words = text.match(/[\p{L}\p{N}]+/gu) ?? [];
  return words
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}

/** A stable palette color per company, so its monogram looks the same everywhere. */
const MONOGRAM_COLORS = CATEGORY_COLOR_KEYS.filter((k) => k !== "slate");

function monogramClass(text: string): string {
  let hash = 0;
  for (const ch of text.toLowerCase()) hash = (hash * 31 + ch.charCodeAt(0)) | 0;
  const key = MONOGRAM_COLORS[Math.abs(hash) % MONOGRAM_COLORS.length];
  return CATEGORY_COLORS[key].badge;
}

/**
 * Leading badge on every top-level row: a colored square for a company, or a
 * round avatar for a person saved without one. Fixed width keeps names aligned.
 */
function Monogram({ text, person = false }: { text: string; person?: boolean }) {
  return (
    <span
      aria-hidden
      className={`flex h-9 w-9 shrink-0 items-center justify-center text-xs font-semibold tracking-wide ring-1 ring-inset ${
        person ? "rounded-full" : "rounded-lg"
      } ${monogramClass(text)}`}
    >
      {initials(text) || "?"}
    </span>
  );
}

function PersonAvatar({ name, className = "" }: { name: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[10px] font-semibold text-slate-600 ring-1 ring-inset ring-slate-200 ${className}`}
    >
      {initials(name) || "–"}
    </span>
  );
}

/** Overlapping avatars of a company's underwriters, as a collapsed preview. */
function PeopleStack({ contacts, max }: { contacts: Contact[]; max: number }) {
  const extra = contacts.length - max;
  return (
    <div className="flex shrink-0 -space-x-1.5">
      {contacts.slice(0, max).map((c) => (
        <PersonAvatar key={c.id} name={c.name} className="ring-2 ring-white" />
      ))}
      {extra > 0 && (
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-[10px] font-semibold text-slate-500 ring-2 ring-white">
          <span className="flex h-full w-full items-center justify-center rounded-full bg-slate-50 ring-1 ring-inset ring-slate-200">
            +{extra}
          </span>
        </span>
      )}
    </div>
  );
}

function Chevron({ open }: { open: boolean }) {
  return (
    <span
      aria-hidden
      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-all duration-200 ${
        open
          ? "bg-indigo-100 text-indigo-600"
          : "bg-slate-100 text-slate-500 group-hover:bg-slate-200"
      }`}
    >
      <ChevronDownIcon
        className={`h-4 w-4 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
      />
    </span>
  );
}

/** Collapsible company header in the desktop table. */
function GroupRow({
  group,
  open,
  onToggle,
}: {
  group: ContactGroup;
  open: boolean;
  onToggle: () => void;
}) {
  const names = group.contacts.map((c) => c.name || UNNAMED);
  const preview =
    names.length > 3
      ? `${names.slice(0, 3).join(", ")} +${names.length - 3} more`
      : names.join(", ");
  return (
    <tr
      onClick={onToggle}
      className={`group cursor-pointer transition-colors duration-150 ${
        open ? "bg-indigo-50/40" : "hover:bg-slate-50/80"
      }`}
    >
      <td className="px-4 py-3 align-middle">
        <div className="flex items-center gap-3">
          <Monogram text={group.company} />
          <div className="min-w-0">
            {/* The real control for keyboard / screen-reader users. */}
            <button
              type="button"
              aria-expanded={open}
              onClick={(e) => {
                e.stopPropagation();
                onToggle();
              }}
              className="text-left font-semibold text-slate-900 outline-none focus-visible:underline"
            >
              {group.company}
            </button>
            <div className="text-xs text-slate-500">
              {group.contacts.length} underwriters
            </div>
          </div>
        </div>
      </td>
      <td colSpan={4} className="px-4 py-3 align-middle">
        <div
          className={`flex items-center gap-2.5 transition-opacity duration-150 ${
            open ? "opacity-0" : ""
          }`}
        >
          <PeopleStack contacts={group.contacts} max={4} />
          <span className="truncate text-xs text-slate-500">{preview}</span>
        </div>
      </td>
      <td className="px-4 py-3 align-middle">
        <div className="flex justify-end">
          <Chevron open={open} />
        </div>
      </td>
    </tr>
  );
}

/**
 * One contact in the desktop table — standalone, or nested under its
 * company ("middle"/"last" draws the tree connector down to it).
 */
function ContactRow({
  contact,
  nested,
  canEdit,
  onEdit,
  onDelete,
  onCopy,
}: { contact: Contact; nested?: "middle" | "last" } & ContactActionProps) {
  return (
    <tr
      className={`group transition-colors duration-150 ${
        nested ? "bg-slate-50/50 hover:bg-slate-100/60" : "hover:bg-slate-50/80"
      }`}
    >
      <td className={`relative px-4 py-3 align-middle ${nested ? "pl-[4.25rem]" : ""}`}>
        {nested ? (
          <>
            {/* Connector from the company monogram (centered at 34px) to this row's avatar. */}
            <span
              aria-hidden
              className={`absolute left-[33px] top-0 w-px bg-indigo-200 ${
                nested === "last" ? "h-1/2" : "bottom-0"
              }`}
            />
            <span aria-hidden className="absolute left-[33px] top-1/2 h-px w-[34px] bg-indigo-200" />
            <div className="flex items-center gap-2.5">
              <PersonAvatar name={contact.name} />
              <span
                className={
                  contact.name ? "font-medium text-slate-800" : "italic text-slate-400"
                }
              >
                {contact.name || UNNAMED}
              </span>
            </div>
          </>
        ) : (
          <div className="flex items-center gap-3">
            <Monogram text={contactDisplayName(contact)} person={!contact.company} />
            <div className="min-w-0">
              <div className="font-semibold text-slate-900">
                {contactDisplayName(contact)}
              </div>
              {contactSecondaryName(contact) && (
                <div className="text-xs text-slate-500">
                  {contactSecondaryName(contact)}
                </div>
              )}
            </div>
          </div>
        )}
      </td>
      <td className="px-4 py-3 align-middle">
        {contact.email ? (
          <CopyableValue
            value={contact.email}
            onCopy={() => onCopy(contact.email, "Email")}
          />
        ) : (
          <span className="text-slate-300">—</span>
        )}
      </td>
      <td className="px-4 py-3 align-middle">
        {contact.phone ? (
          <CopyableValue
            value={contact.phone}
            onCopy={() => onCopy(contact.phone, "Phone")}
          />
        ) : (
          <span className="text-slate-300">—</span>
        )}
      </td>
      <td className="px-4 py-3 align-middle">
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
      <td className="max-w-[16rem] px-4 py-3 align-middle">
        <p className="line-clamp-2 text-xs text-slate-500" title={contact.notes}>
          {contact.notes || "—"}
        </p>
      </td>
      <td className="px-4 py-3 align-middle">
        {canEdit && <RowActions onEdit={onEdit} onDelete={onDelete} />}
      </td>
    </tr>
  );
}

/** One contact's details on mobile — a whole card, or an entry in a company card. */
function ContactDetails({
  contact,
  leading,
  title,
  subtitle,
  muted = false,
  indentDetails = false,
  canEdit,
  onEdit,
  onDelete,
  onCopy,
}: {
  contact: Contact;
  /** Monogram/avatar shown left of the title. */
  leading: ReactNode;
  title: string;
  subtitle?: string;
  /** Greys out the title (used for the "(No name)" placeholder). */
  muted?: boolean;
  /** Lines the details up under the title instead of under the avatar. */
  indentDetails?: boolean;
  } & ContactActionProps) {
  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-3">
          {leading}
          <div className="min-w-0">
            <div
              className={`truncate text-sm font-semibold ${muted ? "italic text-slate-400" : "text-slate-900"}`}
            >
              {title}
            </div>
            {subtitle && <div className="truncate text-xs text-slate-500">{subtitle}</div>}
          </div>
        </div>
        {canEdit && <RowActions onEdit={onEdit} onDelete={onDelete} />}
      </div>

      <div className={indentDetails ? "pl-10" : ""}>
        {(contact.email || contact.phone) && (
          <div className="mt-3 space-y-2 text-sm">
            {contact.email && (
              <div className="flex min-w-0 items-center gap-2">
                <EnvelopeIcon className="h-4 w-4 shrink-0 text-slate-400" />
                <CopyableValue
                  value={contact.email}
                  alwaysShowCopy
                  onCopy={() => onCopy(contact.email, "Email")}
                />
              </div>
            )}
            {contact.phone && (
              <div className="flex min-w-0 items-center gap-2">
                <PhoneIcon className="h-4 w-4 shrink-0 text-slate-400" />
                <CopyableValue
                  value={contact.phone}
                  alwaysShowCopy
                  onCopy={() => onCopy(contact.phone, "Phone")}
                />
              </div>
            )}
          </div>
        )}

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
    </>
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
      <IconButton label="Edit contact" onClick={onEdit}>
        <PencilIcon className="h-4 w-4" />
      </IconButton>
      <IconButton label="Delete contact" tone="danger" onClick={onDelete}>
        <TrashIcon className="h-4 w-4" />
      </IconButton>
    </div>
  );
}
