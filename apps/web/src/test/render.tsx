import { QueryClient } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../App';
import type { Api } from '../api/api';

/** Renders the whole app at a hash route with a fresh query client. */
export function renderApp(api: Api, hash = '#/tag/2026-12-09') {
  window.location.hash = hash;
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const user = userEvent.setup();
  return { user, ...render(<App api={api} queryClient={queryClient} />) };
}
