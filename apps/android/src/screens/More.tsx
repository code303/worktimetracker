// Account, sync details and hints (UC-15, UC-17, ADR-0010).

import { ScrollView, StyleSheet, Text } from 'react-native';
import { formatBerlinDateTime } from '@wtt/shared';
import { useApp } from '../state/context';
import { Button, Card, textStyles } from '../ui/kit';

export function MoreScreen() {
  const { session, status, pending, logout } = useApp();
  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Card title="Konto">
        <Text style={textStyles.body}>Angemeldet als {session.username}</Text>
        <Text style={textStyles.muted}>{session.baseUrl}</Text>
        <Button label="Abmelden" onPress={logout} />
      </Card>
      <Card title="Synchronisation">
        <Text style={textStyles.body}>
          {pending === 0
            ? 'Alle Änderungen sind synchronisiert.'
            : `${pending} Änderungen sind noch nicht synchronisiert.`}
        </Text>
        <Text style={textStyles.muted}>
          Letzter Abgleich:{' '}
          {status.lastSync ? formatBerlinDateTime(status.lastSync) : 'noch keiner'}
        </Text>
        <Text style={textStyles.muted}>
          Die App gleicht beim Öffnen und über den Sync-Knopf ab. Soll-Stunden, Zeitkonto-Start und
          Erinnerungszeiten werden im Web eingestellt.
        </Text>
      </Card>
      <Card title="Erinnerungen">
        <Text style={textStyles.muted}>
          Läuft ein Eintrag zu lange, erinnert die App auch ohne Verbindung. Falls Erinnerungen
          verspätet kommen: in den Android-Einstellungen die Akkuoptimierung für WorkTimeTracker
          ausschalten.
        </Text>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 14 },
});
