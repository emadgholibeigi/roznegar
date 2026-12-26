import type {
  CustomCategory,
  RecurrenceType,
  Task,
  TaskCategory,
  TaskPriority,
} from '../types/app';
import { generateId, getCategoryLabel } from './analytics';

export interface TaskDraft {
  id: string;
  title: string;
  dueDate: string;
  dueTime: string;
  priority: TaskPriority;
  category: TaskCategory;
  recurrence: RecurrenceType;
  project: string;
  description: string;
}

export function createEmptyDraft(
  defaults: Partial<Pick<TaskDraft, 'dueDate' | 'dueTime' | 'priority' | 'category' | 'recurrence'>> = {}
): TaskDraft {
  return {
    id: generateId('draft'),
    title: '',
    dueDate: defaults.dueDate ?? '',
    dueTime: defaults.dueTime ?? '',
    priority: defaults.priority ?? 'p3',
    category: defaults.category ?? 'personal',
    recurrence: defaults.recurrence ?? 'none',
    project: '',
    description: '',
  };
}

/**
 * Splits a multi-line pasted block into clean task titles.
 * Strips common bullet/number prefixes (-, *, •, 1., 1), checkboxes).
 */
export function parseDraftLines(rawText: string): string[] {
  return rawText
    .split(/\r?\n/)
    .map((line) =>
      line
        .trim()
        .replace(/^(?:[-*•▪▸]+|\d+[.)\-–]|\[[ xX]?\])\s+/, '')
        .trim()
    )
    .filter((line) => line.length > 0);
}

/**
 * Converts editable draft rows into persisted Task entities.
 * Rows with empty/whitespace-only titles are skipped.
 */
export function draftsToTasks(
  drafts: TaskDraft[],
  customCategories: CustomCategory[],
  nowIso: string = new Date().toISOString()
): Task[] {
  const result: Task[] = [];
  for (const d of drafts) {
    const title = d.title.trim();
    if (!title) continue;
    const dueTime = d.dueTime.trim() || undefined;
    result.push({
      id: generateId('t'),
      title,
      description: d.description.trim(),
      dueDate: d.dueDate,
      dueTime,
      priority: d.priority,
      status: 'todo',
      category: d.category,
      project: d.project.trim() || getCategoryLabel(d.category, customCategories),
      recurrence: d.recurrence,
      recurrenceRule:
        d.recurrence === 'none'
          ? undefined
          : {
              type: d.recurrence,
              interval: 1,
              times: dueTime ? [dueTime] : undefined,
            },
      subtasks: [],
      createdAt: nowIso,
    });
  }
  return result;
}
