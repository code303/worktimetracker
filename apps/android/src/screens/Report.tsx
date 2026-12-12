// Week and month report from the local data (UC-09, UC-12, UC-13).

import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  CATEGORIES,
  CATEGORY_LABELS,
  addDays,
  categoryTotals,
  formatDate,
  formatHm,
  monthRange,
  rangeSummary,
  timeAccount,
  toBerlinDate,
  weekRange,
  weekday,
} from '@wtt/shared';
import { useApp, useNow } from '../state/context';
import { formatDiff, formatMonth } from '../format';
import { Button, Card, Row, Tile, colors, textStyles, toneOf } from '../ui/kit';

type Period = 'woche' | 'monat';
const WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

export function ReportScreen() {
  const { store } = useApp();
  const now = useNow(30_000);
  const today = toBerlinDate(now);
  const [period, setPeriod] = useState<Period>('woche');
  const [anchor, setAnchor] = useState(today);

  const range = period === 'woche' ? weekRange(anchor) : monthRange(anchor);
  const shift = (direction: 1 | -1) =>
    setAnchor(
      period === 'woche'
        ? addDays(anchor, 7 * direction)
        : direction === 1
          ? addDays(range.to, 1)
          : monthRange(addDays(range.from, -1)).from,
    );
  const input = { ...store.calcInput(), now: now.toISOString() };
  const summary = rangeSummary(range.from, range.to, input);
  const categories = categoryTotals(range.from, range.to, input.entries, input.now);
  const account = timeAccount(today, store.settings(), input);

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Row>
        <Button label="Woche" selected={period === 'woche'} onPress={() => setPeriod('woche')} />
        <Button label="Monat" selected={period === 'monat'} onPress={() => setPeriod('monat')} />
      </Row>
      <Row>
        <Button label="‹" onPress={() => shift(-1)} style={styles.nav} />
        <Text style={[textStyles.h1, styles.title]}>
          {period === 'woche'
            ? `${formatDate(range.from)} – ${formatDate(range.to)}`
            : formatMonth(range.from)}
        </Text>
        <Button label="›" onPress={() => shift(1)} style={styles.nav} />
      </Row>
      <Button label="Aktuell" onPress={() => setAnchor(today)} />
      <View style={styles.tiles}>
        <Tile label="Ist" value={formatHm(summary.actual)} />
        <Tile label="Soll" value={formatHm(summary.target)} />
        <Tile label="Differenz" value={formatDiff(summary.diff)} tone={toneOf(summary.diff)} />
      </View>
      <View style={styles.tiles}>
        <Tile label="Arbeitszeit" value={formatHm(summary.worked)} />
        <Tile
          label="Gutschriften"
          value={formatHm(summary.holidayCredit + summary.absenceCredit)}
        />
        <Tile
          label="Zeitkonto"
          value={formatDiff(account.balance)}
          tone={toneOf(account.balance)}
        />
      </View>
      <Card title="Tage">
        {summary.days.map((d) => (
          <View key={d.date} style={styles.line}>
            <Text style={styles.day}>
              {WEEKDAYS[weekday(d.date) - 1]} {formatDate(d.date).slice(0, 6)}
            </Text>
            <Text style={styles.num}>{formatHm(d.actual)}</Text>
            <Text style={[styles.num, d.diff < 0 && { color: colors.danger }]}>
              {formatDiff(d.diff)}
            </Text>
            <Text style={[textStyles.muted, styles.note]} numberOfLines={1}>
              {[
                d.holiday?.name,
                ...d.absences.map((a) => (a.type === 'urlaub' ? 'Urlaub' : 'Krank')),
              ]
                .filter(Boolean)
                .join(', ')}
            </Text>
          </View>
        ))}
      </Card>
      <Card title="Nach Kategorie">
        {CATEGORIES.map((c) => (
          <View key={c} style={styles.line}>
            <Text style={[textStyles.body, styles.note]}>{CATEGORY_LABELS[c]}</Text>
            <Text style={styles.num}>{formatHm(categories[c])}</Text>
          </View>
        ))}
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 14, gap: 12 },
  nav: { minWidth: 56 },
  title: { flex: 1, textAlign: 'center', fontSize: 17 },
  tiles: { flexDirection: 'row', gap: 8 },
  line: { flexDirection: 'row', gap: 10, paddingVertical: 4, alignItems: 'center' },
  day: { width: 76, color: colors.text },
  num: { width: 56, textAlign: 'right', color: colors.text, fontVariant: ['tabular-nums'] },
  note: { flex: 1 },
});
