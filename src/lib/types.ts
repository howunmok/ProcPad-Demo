import type { Timestamp } from "firebase/firestore";
import type { Owned } from "./ownership";

/* --------------------------------- Categories --------------------------------- */

/** Seeded into the `categories` collection on first run; editable afterwards. */
export const DEFAULT_TEMPLATE_CATEGORIES = [
  "Email",
  "BMS Filing",
  "Underwriting Requirement",
  "Policy Change Request",
] as const;

export interface Category {
  id: string;
  name: string;
  /** Key into CATEGORY_COLORS (see lib/colors.ts); may be absent on old docs. */
  color?: string;
  /** Id of the parent category — set only on subcategories. */
  parentId?: string | null;
  /** Display position (lower first). */
  order: number;
  createdAt: Timestamp | null;
}

/* ---------------------------------- Templates --------------------------------- */

export type TemplateKind = "single" | "group";

export interface Template extends Owned {
  id: string;
  title: string;
  /**
   * "single" (default): body is one copyable wording.
   * "group": each non-empty line of the body is a separate copyable item
   * (e.g. a set of e-doc file names), copied one by one from a popup.
   * Absent on old docs — treat as "single".
   */
  kind?: TemplateKind;
  body: string;
  /**
   * True when `body` is rich-text HTML (bold/italic/underline/lists/indent)
   * rather than plain text. Only used for kind "single" — group items and
   * the email title are always plain text. Absent on old docs.
   */
  bodyIsHtml?: boolean;
  /** Name of a document in the `categories` collection. */
  category: string;
  /** Optional subcategory name (a child of `category`); "" when none. */
  subcategory: string;
  /**
   * When true, the template has a separate email title (subject line),
   * copied independently from the body via a two-part copy dialog.
   */
  hasEmailTitle?: boolean;
  /** The email title/subject text; meaningful only when hasEmailTitle is true. */
  emailTitle?: string;
  /** Procedure/usage reminder shown on hover and when the row is expanded. */
  note: string;
  tags: string[];
  /** Ids of documents in the `images` collection (see lib/images.ts). */
  imageIds: string[];
  /** Null while a local write is pending (serverTimestamp not yet resolved). */
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export type TemplateInput = Omit<
  Template,
  "id" | "ownerId" | "createdAt" | "updatedAt"
>;

/* ---------------------------------- Contacts ---------------------------------- */

export interface Contact extends Owned {
  id: string;
  /** Optional — a contact needs a name or a company, not necessarily both. */
  name: string;
  company: string;
  email: string;
  phone: string;
  tags: string[];
  notes: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export type ContactInput = Omit<
  Contact,
  "id" | "ownerId" | "createdAt" | "updatedAt"
>;

/**
 * The contact's primary line: the company, so the directory reads A–Z by
 * company with each company's underwriters together. Falls back to the
 * person's name for contacts without a company.
 */
export function contactDisplayName(contact: Contact): string {
  return contact.company || contact.name;
}

/** The underwriter's name when it's shown under the company; "" otherwise. */
export function contactSecondaryName(contact: Contact): string {
  return contact.company ? contact.name : "";
}

/* --------------------------------- Guidelines --------------------------------- */

export interface Guideline extends Owned {
  id: string;
  title: string;
  body: string;
  /** True when `body` is rich-text HTML rather than plain text. */
  bodyIsHtml?: boolean;
  tags: string[];
  /** Ids of documents in the `images` collection. */
  imageIds: string[];
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export type GuidelineInput = Omit<
  Guideline,
  "id" | "ownerId" | "createdAt" | "updatedAt"
>;

/* ------------------------------------ Tasks ----------------------------------- */

/** Seeded into the `taskStages` collection on first run; editable afterwards. */
export const DEFAULT_TASK_STAGES = [
  "To Do",
  "In Progress",
  "Waiting",
  "Done",
] as const;

export interface TaskStage {
  id: string;
  name: string;
  /** Key into CATEGORY_COLORS (see lib/colors.ts); may be absent on old docs. */
  color?: string;
  /**
   * When true, tasks in this stage are hidden from the board (completed
   * work); they stay in the database. Absent on old docs — a stage named
   * "Done" defaults to hidden.
   */
  hideTasks?: boolean;
  /** Display position (lower first). */
  order: number;
  createdAt: Timestamp | null;
}

/** Whether a stage hides its tasks (see TaskStage.hideTasks). */
export function stageHidesTasks(stage: TaskStage): boolean {
  return stage.hideTasks ?? stage.name === "Done";
}

export const TASK_PRIORITIES = ["High", "Medium", "Low"] as const;

export type TaskPriority = (typeof TASK_PRIORITIES)[number];

export interface Task extends Owned {
  id: string;
  title: string;
  description: string;
  /** Name of a document in the `taskStages` collection. */
  status: string;
  priority: TaskPriority;
  /** ISO date string (yyyy-mm-dd); "" when no due date. */
  dueDate: string;
  tags: string[];
  /** Position within its stage column (lower first). */
  order: number;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export type TaskInput = Omit<
  Task,
  "id" | "ownerId" | "createdAt" | "updatedAt"
>;

/* ------------------------------------ Notes ----------------------------------- */

/** Seeded into the `noteTypes` collection on first run; editable afterwards. */
export const DEFAULT_NOTE_TYPES = ["Meeting", "Training", "Quick Note"] as const;

export interface NoteTypeDoc {
  id: string;
  name: string;
  /** Display position (lower first). */
  order: number;
  createdAt: Timestamp | null;
}

export interface Note extends Owned {
  id: string;
  /** Name of a document in the `noteTypes` collection. */
  type: string;
  /** ISO date string (yyyy-mm-dd) so lexicographic sort == chronological sort. */
  date: string;
  title: string;
  body: string;
  /** True when `body` is rich-text HTML rather than plain text. */
  bodyIsHtml?: boolean;
  tags: string[];
  /** Ids of documents in the `images` collection; may be absent on old docs. */
  imageIds?: string[];
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export type NoteInput = Omit<
  Note,
  "id" | "ownerId" | "createdAt" | "updatedAt"
>;
