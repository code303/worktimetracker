import { QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
import { httpApi, type Api } from './api/api';
import { ApiError } from './api/client';
import { ApiProvider } from './api/context';
import { useMe } from './api/queries';
import { Layout } from './components/Layout';
import { useRoute } from './router';
import { Absences } from './views/Absences';
import { Day } from './views/Day';
import { Export } from './views/Export';
import { Login } from './views/Login';
import { Report } from './views/Report';
import { Settings } from './views/Settings';

export function createQueryClient(): QueryClient {
  const client: QueryClient = new QueryClient({
    // A 401 anywhere means the session ended: ask "me" again, which shows the login.
    queryCache: new QueryCache({
      onError: (error, query) => {
        if (error instanceof ApiError && error.status === 401 && query.queryKey[0] !== 'me') {
          void client.invalidateQueries({ queryKey: ['me'] });
        }
      },
    }),
    defaultOptions: {
      queries: {
        retry: (count, error) => !(error instanceof ApiError && error.status < 500) && count < 2,
        refetchOnWindowFocus: true,
      },
    },
  });
  return client;
}

function Screens() {
  const me = useMe();
  const route = useRoute();
  if (me.isPending) return <p className="loading">Lädt …</p>;
  if (me.isError) {
    const unauthorized = me.error instanceof ApiError && me.error.status === 401;
    return unauthorized ? (
      <Login />
    ) : (
      <p className="error">Server nicht erreichbar: {me.error.message}</p>
    );
  }
  return (
    <Layout route={route} username={me.data.username}>
      {route.view === 'day' && <Day date={route.date} />}
      {route.view === 'report' && <Report period={route.period} date={route.date} />}
      {route.view === 'absences' && <Absences />}
      {route.view === 'settings' && <Settings />}
      {route.view === 'export' && <Export />}
    </Layout>
  );
}

export function App({ api = httpApi, queryClient }: { api?: Api; queryClient?: QueryClient }) {
  const [client] = useState(() => queryClient ?? createQueryClient());
  return (
    <ApiProvider api={api}>
      <QueryClientProvider client={client}>
        <Screens />
      </QueryClientProvider>
    </ApiProvider>
  );
}
