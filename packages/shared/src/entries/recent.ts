// Suggestions for quick start: the most recently used title/Jira-ID combinations (UC-01, UC-11).

import type { Category, Entry } from '../schemas/entry';

export interface TitleSuggestion {
  title: string;
  jiraId: string | null;
}

/** Distinct title/Jira-ID combinations of a category, most recently started first. */
export function recentTitles(
  entries: readonly Pick<Entry, 'start' | 'category' | 'title' | 'jiraId' | 'deletedAt'>[],
  category: Category,
  limit = 5,
): TitleSuggestion[] {
  const sorted = entries
    .filter((e) => e.deletedAt === null && e.category === category)
    .sort((a, b) => Date.parse(b.start) - Date.parse(a.start));
  const seen = new Set<string>();
  const result: TitleSuggestion[] = [];
  for (const e of sorted) {
    if (result.length >= limit) break;
    const key = JSON.stringify([e.title, e.jiraId]);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({ title: e.title, jiraId: e.jiraId });
  }
  return result;
}
