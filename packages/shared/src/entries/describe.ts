// German descriptions of entries and of proposed overlap adjustments (ADR-0015), for web and app.

import { CATEGORY_LABELS, type Entry } from '../schemas/entry';
import { toBerlinTime } from '../time/berlin';
import type { Adjustment } from './overlap';

const ADJUSTMENT_TEXT: Record<Adjustment['kind'], string> = {
  stopped: 'wird beendet',
  trimmed: 'wird gekürzt',
  split: 'wird geteilt',
  removed: 'wird gelöscht',
};

/** E.g. "Arbeit „Doku“ (08:00–16:00)"; a running entry shows "läuft" as its end. */
export function describeEntry(e: Pick<Entry, 'category' | 'title' | 'start' | 'end'>): string {
  const span = `${toBerlinTime(e.start)}–${e.end === null ? 'läuft' : toBerlinTime(e.end)}`;
  return `${CATEGORY_LABELS[e.category]}${e.title ? ` „${e.title}“` : ''} (${span})`;
}

/** Title and Jira ID joined by " · "; a Jira ID equal to the title is shown only once. */
export function titleWithJira(e: Pick<Entry, 'title' | 'jiraId'>): string {
  return [e.title, e.jiraId === e.title ? null : e.jiraId].filter(Boolean).join(' · ');
}

/** One sentence per adjustment, e.g. "Arbeit „Doku“ (08:00–16:00) wird geteilt". */
export function describeAdjustments(
  adjustments: Adjustment[],
  originals: Pick<Entry, 'id' | 'category' | 'title' | 'start' | 'end'>[],
): string[] {
  return adjustments.map((a) => {
    const original = originals.find((o) => o.id === a.id);
    return `${original ? describeEntry(original) : 'Eintrag'} ${ADJUSTMENT_TEXT[a.kind]}`;
  });
}
