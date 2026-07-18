import type { Timestamp } from "firebase/firestore";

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

export interface Template {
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
  /** Name of a document in the `categories` collection. */
  category: string;
  /** Optional subcategory name (a child of `category`); "" when none. */
  subcategory: string;
  /** Procedure/usage reminder shown on hover and when the row is expanded. */
  note: string;
  tags: string[];
  /** Ids of documents in the `images` collection (see lib/images.ts). */
  imageIds: string[];
  /** Null while a local write is pending (serverTimestamp not yet resolved). */
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export type TemplateInput = Omit<Template, "id" | "createdAt" | "updatedAt">;

/* ---------------------------------- Contacts ---------------------------------- */

export interface Contact {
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

export type ContactInput = Omit<Contact, "id" | "createdAt" | "updatedAt">;

/** What to show as the contact's primary line. */
export function contactDisplayName(contact: Contact): string {
  return contact.name || contact.company;
}

/* --------------------------------- Guidelines --------------------------------- */

export interface Guideline {
  id: string;
  title: string;
  body: string;
  tags: string[];
  /** Ids of documents in the `images` collection. */
  imageIds: string[];
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export type GuidelineInput = Omit<Guideline, "id" | "createdAt" | "updatedAt">;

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

export interface Task {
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

export type TaskInput = Omit<Task, "id" | "createdAt" | "updatedAt">;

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

export interface Note {
  id: string;
  /** Name of a document in the `noteTypes` collection. */
  type: string;
  /** ISO date string (yyyy-mm-dd) so lexicographic sort == chronological sort. */
  date: string;
  title: string;
  body: string;
  tags: string[];
  /** Ids of documents in the `images` collection; may be absent on old docs. */
  imageIds?: string[];
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export type NoteInput = Omit<Note, "id" | "createdAt" | "updatedAt">;
