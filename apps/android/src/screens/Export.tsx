// CSV export (UC-14): the backend builds the file, the app shares it. Needs a connection.

import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { addDays, formatDate, monthRange, previousMonth, toBerlinDate } from '@wtt/shared';
import { useApp } from '../state/context';
import { formatMonth, parseGermanDate } from '../format';
import { ApiError } from '../sync/api';
import { Button, Card, Field, Row, textStyles } from '../ui/kit';

const BOM = String.fromCharCode(0xfeff);

export function ExportScreen() {
  const { api } = useApp();
  const today = toBerlinDate(new Date());
  const [mode, setMode] = useState<'month' | 'range'>('month');
  const [month, setMonth] = useState(() => `${previousMonth(today)}-01`);
  const [from, setFrom] = useState(() => formatDate(`${previousMonth(today)}-01`));
  const [to, setTo] = useState(() => formatDate(today));
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const range =
    mode === 'month'
      ? monthRange(month)
      : (() => {
          const f = parseGermanDate(from);
          const t = parseGermanDate(to);
          return f && t && f <= t ? { from: f, to: t } : null;
        })();

  const share = async () => {
    if (!range) return;
    setBusy(true);
    setMessage(null);
    try {
      const csv = await api.exportCsv(range.from, range.to);
      const file = new File(Paths.cache, `arbeitszeit_${range.from}_${range.to}.csv`);
      if (file.exists) file.delete();
      // fetch drops the byte order mark; Excel needs it to read UTF-8 (ADR-0013).
      await file.write(csv.startsWith(BOM) ? csv : `${BOM}${csv}`);
      await Sharing.shareAsync(file.uri, { mimeType: 'text/csv', dialogTitle: 'CSV teilen' });
    } catch (e) {
      setMessage(
        e instanceof ApiError
          ? e.kind === 'offline'
            ? 'Der Export braucht eine Verbindung zum Server.'
            : e.message
          : 'Export fehlgeschlagen',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Card title="Export">
        <Row>
          <Button label="Monat" selected={mode === 'month'} onPress={() => setMode('month')} />
          <Button label="Zeitraum" selected={mode === 'range'} onPress={() => setMode('range')} />
        </Row>
        {mode === 'month' ? (
          <Row>
            <Button
              label="‹"
              onPress={() => setMonth(monthRange(addDays(month, -1)).from)}
              style={styles.nav}
            />
            <Text style={[textStyles.h1, styles.month]}>{formatMonth(month)}</Text>
            <Button
              label="›"
              onPress={() => setMonth(addDays(monthRange(month).to, 1))}
              style={styles.nav}
            />
          </Row>
        ) : (
          <Row>
            <Field label="Von" grow value={from} onChangeText={setFrom} placeholder="TT.MM.JJJJ" />
            <Field label="Bis" grow value={to} onChangeText={setTo} placeholder="TT.MM.JJJJ" />
          </Row>
        )}
        {!range && <Text style={textStyles.error}>Bitte einen gültigen Zeitraum angeben</Text>}
        <Button
          label={busy ? 'Wird geladen …' : 'CSV laden und teilen'}
          variant="primary"
          large
          disabled={!range || busy}
          onPress={() => void share()}
        />
        {message && <Text style={textStyles.error}>{message}</Text>}
        <Text style={textStyles.muted}>
          Semikolon-getrennt, UTF-8 mit BOM – öffnet direkt in Excel.
        </Text>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 14 },
  nav: { minWidth: 56 },
  month: { flex: 1, textAlign: 'center', fontSize: 17 },
});
