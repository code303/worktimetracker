// App shell: local database, login, sync triggers (ADR-0018), reminders (UC-19) and screens.

import * as Notifications from 'expo-notifications';
import { randomUUID } from 'expo-crypto';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, AppState, StyleSheet, Text, View } from 'react-native';
import { describeEntry, toBerlinTime } from '@wtt/shared';
import {
  AppContext,
  type AppContextValue,
  type EditRequest,
  type SyncStatus,
} from './state/context';
import { clearSession, loadSession, saveSession, type Session } from './auth/session';
import { openExpoDb } from './db/expoDb';
import { migrate } from './db/migrations';
import {
  ACTION_CHOOSE_END,
  ACTION_STOP,
  expoNotifier,
  setupNotifications,
  type ReminderData,
} from './reminders/expoNotifier';
import { rescheduleReminders } from './reminders/schedule';
import { DayScreen } from './screens/Day';
import { ExportScreen } from './screens/Export';
import { LoginScreen } from './screens/Login';
import { MoreScreen } from './screens/More';
import { ReportScreen } from './screens/Report';
import { LocalStore } from './store/store';
import { createApi } from './sync/api';
import { syncOnce } from './sync/sync';
import { Banner, Button, colors, topInset } from './ui/kit';

type Tab = 'day' | 'report' | 'export' | 'more';

const TABS: { tab: Tab; label: string }[] = [
  { tab: 'day', label: 'Tag' },
  { tab: 'report', label: 'Report' },
  { tab: 'export', label: 'Export' },
  { tab: 'more', label: 'Mehr' },
];

export function App() {
  const store = useMemo(() => {
    const db = openExpoDb();
    migrate(db);
    return new LocalStore(db, { now: () => new Date(), newId: randomUUID });
  }, []);
  const [session, setSession] = useState<Session | null | undefined>(undefined);

  useEffect(() => {
    void loadSession().then(setSession);
    void setupNotifications();
  }, []);

  const login = useCallback(async (next: Session) => {
    await saveSession(next);
    setSession(next);
  }, []);

  const logout = useCallback(async () => {
    store.clear();
    await expoNotifier.cancelAll();
    await clearSession();
    setSession(null);
  }, [store]);

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      {session === undefined ? null : session?.token ? (
        <Main
          store={store}
          session={session}
          onLogout={logout}
          onUnauthorized={() => setSession({ ...session, token: null })}
        />
      ) : (
        <LoginScreen previous={session ?? null} onLogin={login} />
      )}
    </View>
  );
}

function Main({
  store,
  session,
  onLogout,
  onUnauthorized,
}: {
  store: LocalStore;
  session: Session;
  onLogout: () => Promise<void>;
  onUnauthorized: () => void;
}) {
  const api = useMemo(
    () => createApi(() => ({ baseUrl: session.baseUrl, token: session.token }), fetch),
    [session],
  );
  const [tab, setTab] = useState<Tab>('day');
  const [version, setVersion] = useState(0);
  const [status, setStatus] = useState<SyncStatus>(() => ({
    running: false,
    error: null,
    lastSync: store.meta('lastSync') ?? null,
  }));
  const [adjusted, setAdjusted] = useState<string[] | null>(null);
  const [clockSkew, setClockSkew] = useState(0);
  const [editRequest, setEditRequest] = useState<EditRequest | null>(null);
  const syncing = useRef(false);

  const changed = useCallback(() => {
    setVersion((v) => v + 1);
    void rescheduleReminders(store, expoNotifier, new Date());
  }, [store]);

  const sync = useCallback(async () => {
    if (syncing.current) return;
    syncing.current = true;
    setStatus((s) => ({ ...s, running: true }));
    try {
      const result = await syncOnce(store, api, () => new Date());
      if (result.ok) {
        setStatus({ running: false, error: null, lastSync: store.meta('lastSync') ?? null });
        if (result.adjusted.length > 0) setAdjusted(result.adjusted.map(describeEntry));
        setClockSkew(result.clockSkewMinutes);
      } else {
        setStatus((s) => ({ ...s, running: false, error: result.error.message }));
        if (result.error.kind === 'unauthorized') onUnauthorized();
      }
    } catch {
      setStatus((s) => ({ ...s, running: false, error: 'Synchronisieren fehlgeschlagen' }));
    } finally {
      syncing.current = false;
      changed();
    }
  }, [store, api, changed, onUnauthorized]);

  // Sync on start, after the login and whenever the app returns to the foreground.
  useEffect(() => {
    // Syncing with the server is the external system this effect exists for (ADR-0018).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void sync();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void sync();
    });
    return () => subscription.remove();
  }, [sync]);

  // Actions of the reminder notification (UC-19.4).
  useEffect(() => {
    const handle = (response: Notifications.NotificationResponse | null) => {
      if (!response) return;
      const data = response.notification.request.content.data as Partial<ReminderData>;
      Notifications.clearLastNotificationResponse();
      if (!data.entryId || !data.remindAt) return;
      if (response.actionIdentifier === ACTION_STOP) {
        if (store.running()?.id === data.entryId) store.stop();
        changed();
      } else if (
        response.actionIdentifier === ACTION_CHOOSE_END ||
        response.actionIdentifier === Notifications.DEFAULT_ACTION_IDENTIFIER
      ) {
        setTab('day');
        setEditRequest({ entryId: data.entryId, end: data.remindAt });
      }
    };
    handle(Notifications.getLastNotificationResponse());
    const subscription = Notifications.addNotificationResponseReceivedListener(handle);
    return () => subscription.remove();
  }, [store, changed]);

  const logout = useCallback(() => {
    void (async () => {
      await sync();
      const pending = store.pendingCount();
      if (pending === 0) {
        await api.logout().catch(() => undefined);
        await onLogout();
        return;
      }
      Alert.alert(
        'Abmelden?',
        `${pending} Änderung${pending === 1 ? '' : 'en'} konnte${pending === 1 ? '' : 'n'} nicht synchronisiert werden und ${pending === 1 ? 'geht' : 'gehen'} beim Abmelden verloren.`,
        [
          { text: 'Abbrechen', style: 'cancel' },
          {
            text: 'Trotzdem abmelden',
            style: 'destructive',
            onPress: () => {
              void api
                .logout()
                .catch(() => undefined)
                .then(onLogout);
            },
          },
        ],
      );
    })();
  }, [sync, store, api, onLogout]);

  // Re-read on every render; `version` changes after every local change and sync.
  const pending = store.pendingCount();

  const value: AppContextValue = {
    store,
    api,
    session,
    version,
    changed,
    sync,
    status,
    pending,
    logout,
    editRequest,
    clearEditRequest: () => setEditRequest(null),
  };

  return (
    <AppContext.Provider value={value}>
      <View style={styles.header}>
        <Text style={styles.appName}>WorkTimeTracker</Text>
        <View style={styles.syncBox}>
          <Text style={styles.syncText} accessibilityLabel="Sync-Status">
            {syncLabel(status, pending)}
          </Text>
          <Button
            label={status.running ? 'Sync …' : 'Sync'}
            onPress={() => void sync()}
            disabled={status.running}
            style={styles.syncButton}
          />
        </View>
      </View>
      <View style={styles.body}>
        {adjusted && (
          <Banner
            text={`Beim Abgleich wurden Einträge angepasst:\n${adjusted.map((t) => `• ${t}`).join('\n')}`}
            onClose={() => setAdjusted(null)}
          />
        )}
        {Math.abs(clockSkew) >= 2 && (
          <Banner
            text={`Die Uhr des Handys weicht ${Math.abs(clockSkew)} Minuten von der Serverzeit ab. Bitte die Uhrzeit prüfen.`}
            onClose={() => setClockSkew(0)}
          />
        )}
        {tab === 'day' && <DayScreen />}
        {tab === 'report' && <ReportScreen />}
        {tab === 'export' && <ExportScreen />}
        {tab === 'more' && <MoreScreen />}
      </View>
      <View style={styles.tabs}>
        {TABS.map((t) => (
          <Button
            key={t.tab}
            label={t.label}
            selected={tab === t.tab}
            onPress={() => setTab(t.tab)}
            style={styles.tab}
          />
        ))}
      </View>
    </AppContext.Provider>
  );
}

function syncLabel(status: SyncStatus, pending: number): string {
  const open = pending > 0 ? `${pending} Änderung${pending === 1 ? '' : 'en'} offen` : null;
  if (status.error) return `${status.error}${open ? ` · ${open}` : ''}`;
  if (open) return open;
  return status.lastSync
    ? `Synchronisiert ${toBerlinTime(status.lastSync)}`
    : 'Noch nicht synchronisiert';
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
    paddingTop: topInset,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: colors.card,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: 8,
  },
  appName: { fontSize: 16, fontWeight: '700', color: colors.text },
  syncBox: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  syncText: { fontSize: 12, color: colors.muted, flexShrink: 1, textAlign: 'right' },
  syncButton: { minHeight: 36, paddingVertical: 6 },
  body: { flex: 1 },
  tabs: {
    flexDirection: 'row',
    gap: 6,
    padding: 8,
    paddingBottom: 16,
    backgroundColor: colors.card,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  tab: { flex: 1 },
});
