// Minimal hash router: #/tag/2026-12-09, #/report/woche/2026-12-09, #/abwesenheiten, …

import { useSyncExternalStore } from 'react';
import { isIsoDate, toBerlinDate, type IsoDate } from '@wtt/shared';

export type Period = 'tag' | 'woche' | 'monat';

export type Route =
  | { view: 'day'; date: IsoDate }
  | { view: 'report'; period: Period; date: IsoDate }
  | { view: 'absences' }
  | { view: 'settings' }
  | { view: 'export' };

export const today = (): IsoDate => toBerlinDate(new Date());

export function parseRoute(hash: string): Route {
  const [view, a, b] = hash.replace(/^#\/?/, '').split('/');
  switch (view) {
    case 'report': {
      const period = a === 'tag' || a === 'monat' ? a : 'woche';
      return { view: 'report', period, date: b && isIsoDate(b) ? b : today() };
    }
    case 'abwesenheiten':
      return { view: 'absences' };
    case 'einstellungen':
      return { view: 'settings' };
    case 'export':
      return { view: 'export' };
    default:
      return { view: 'day', date: view === 'tag' && a && isIsoDate(a) ? a : today() };
  }
}

export function routeToHash(route: Route): string {
  switch (route.view) {
    case 'day':
      return `#/tag/${route.date}`;
    case 'report':
      return `#/report/${route.period}/${route.date}`;
    case 'absences':
      return '#/abwesenheiten';
    case 'settings':
      return '#/einstellungen';
    case 'export':
      return '#/export';
  }
}

export function navigate(route: Route): void {
  window.location.hash = routeToHash(route);
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash);
  return parseRoute(hash);
}
