import type { ReactNode } from 'react';
import { useApi } from '../api/context';
import { useChange } from '../api/queries';
import { routeToHash, today, type Route } from '../router';

const LINKS: { label: string; route: Route; match: Route['view'] }[] = [
  { label: 'Tag', route: { view: 'day', date: '' }, match: 'day' },
  { label: 'Report', route: { view: 'report', period: 'woche', date: '' }, match: 'report' },
  { label: 'Abwesenheiten', route: { view: 'absences' }, match: 'absences' },
  { label: 'Einstellungen', route: { view: 'settings' }, match: 'settings' },
  { label: 'Export', route: { view: 'export' }, match: 'export' },
];

function withToday(route: Route): Route {
  return 'date' in route ? { ...route, date: today() } : route;
}

export function Layout({
  route,
  username,
  children,
}: {
  route: Route;
  username: string;
  children: ReactNode;
}) {
  const api = useApi();
  const logout = useChange(() => api.logout());
  return (
    <div className="layout">
      <header className="topbar">
        <span className="brand">WorkTimeTracker</span>
        <nav aria-label="Hauptnavigation">
          {LINKS.map((link) => (
            <a
              key={link.match}
              href={routeToHash(withToday(link.route))}
              aria-current={route.view === link.match ? 'page' : undefined}
            >
              {link.label}
            </a>
          ))}
        </nav>
        <span className="user">
          {username}
          <button type="button" className="link" onClick={() => logout.mutate(undefined)}>
            Abmelden
          </button>
        </span>
      </header>
      <main>{children}</main>
    </div>
  );
}
