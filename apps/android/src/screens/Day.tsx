// Start screen (UC-11): live capture, totals, time account, entries and absence of a day.

import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  ABSENCE_LABELS,
  CATEGORIES,
  CATEGORY_LABELS,
  addDays,
  countedMinutes,
  daySummary,
  describeEntry,
  formatHm,
  holidayOn,
  recentTitles,
  titleWithJira,
  timeAccount,
  toBerlinDate,
  toBerlinTime,
  type AbsenceType,
  type Category,
  type Entry,
  type IsoDate,
} from '@wtt/shared';
import { useApp, useNow } from '../state/context';
import { formatDiff, formatElapsed, formatLongDate } from '../format';
import { Button, Card, Field, Row, Tile, colors, textStyles, toneOf } from '../ui/kit';
import { EntryForm } from './EntryForm';

type FormState = { entry?: Entry } | null;

export function DayScreen() {
  const { store, editRequest, clearEditRequest } = useApp();
  const now = useNow();
  const today = toBerlinDate(now);
  const [date, setDate] = useState<IsoDate>(today);
  const [form, setForm] = useState<FormState>(null);

  const input = { ...store.calcInput(), now: now.toISOString() };
  const summary = daySummary(date, input);
  const account = timeAccount(today, store.settings(), input);
  const entries = store.entriesBetween(date, date);
  const holiday = holidayOn(date);
  const requested = editRequest ? store.entry(editRequest.entryId) : undefined;

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={textStyles.h1}>{formatLongDate(date)}</Text>
      <Row>
        <Button label="‹" onPress={() => setDate(addDays(date, -1))} style={styles.nav} />
        <Button label="Heute" onPress={() => setDate(today)} disabled={date === today} />
        <Button label="›" onPress={() => setDate(addDays(date, 1))} style={styles.nav} />
      </Row>
      {holiday && (
        <Text style={styles.holiday}>
          Feiertag: {holiday.name}
          {holiday.kind === 'half' ? ' (halber Tag)' : ''}
        </Text>
      )}

      <LiveCapture now={now} />

      <View style={styles.tiles}>
        <Tile label="Ist" value={formatHm(summary.actual)} />
        <Tile label="Soll" value={formatHm(summary.target)} />
        <Tile label="Differenz" value={formatDiff(summary.diff)} tone={toneOf(summary.diff)} />
      </View>
      <View style={styles.tiles}>
        <Tile
          label="Zeitkonto bis gestern"
          value={formatDiff(account.balance)}
          tone={toneOf(account.balance)}
        />
        <Tile
          label="Heute"
          value={formatDiff(account.today.diff)}
          tone={toneOf(account.today.diff)}
        />
      </View>

      <Card
        title="Einträge"
        right={<Button label="Hinzufügen" onPress={() => setForm({})} style={styles.small} />}
      >
        {entries.length === 0 && <Text style={textStyles.muted}>Keine Einträge.</Text>}
        {entries.map((e) => (
          <Pressable
            key={e.id}
            accessibilityRole="button"
            accessibilityLabel={`Bearbeiten: ${describeEntry(e)}`}
            onPress={() => setForm({ entry: e })}
            style={({ pressed }) => [styles.entry, pressed && { opacity: 0.6 }]}
          >
            <Text style={styles.entryTime}>
              {toBerlinTime(e.start)}–{e.end ? toBerlinTime(e.end) : 'läuft'}
            </Text>
            <Text style={styles.entryDuration}>{formatHm(countedMinutes(e, input.now))}</Text>
            <View style={styles.entryText}>
              <Text style={textStyles.body}>{CATEGORY_LABELS[e.category]}</Text>
              {(e.title !== '' || e.jiraId) && (
                <Text style={textStyles.muted} numberOfLines={1}>
                  {titleWithJira(e)}
                </Text>
              )}
            </View>
          </Pressable>
        ))}
      </Card>

      <AbsenceCard date={date} />

      {form && <EntryForm date={date} entry={form.entry} onClose={() => setForm(null)} />}
      {editRequest && requested && (
        <EntryForm
          date={toBerlinDate(requested.start)}
          entry={requested}
          suggestedEnd={editRequest.end}
          onClose={clearEditRequest}
        />
      )}
    </ScrollView>
  );
}

/** Live start/stop (UC-01–03, UC-06): category, then a recent title — two taps. */
function LiveCapture({ now }: { now: Date }) {
  const { store, changed } = useApp();
  const running = store.running();
  const [category, setCategory] = useState<Category | null>(null);
  const [title, setTitle] = useState('');
  const [jiraId, setJiraId] = useState('');

  const start = (fields: { title: string; jiraId: string | null }) => {
    if (!category) return;
    store.start({ category, title: fields.title.trim(), jiraId: fields.jiraId?.trim() || null });
    setCategory(null);
    setTitle('');
    setJiraId('');
    changed();
  };

  const suggestions = category ? recentTitles(store.entries(), category) : [];

  return (
    <>
      {running && (
        <Card>
          <Text style={textStyles.muted} accessibilityLabel="Laufender Eintrag">
            Läuft: {describeEntry(running)}
          </Text>
          <Row>
            <Text style={styles.elapsed}>
              {formatElapsed(now.getTime() - Date.parse(running.start))}
            </Text>
            <View style={styles.spacer} />
            <Button
              label="Stopp"
              variant="danger"
              large
              style={styles.stop}
              onPress={() => {
                store.stop();
                changed();
              }}
            />
          </Row>
        </Card>
      )}
      <Card>
        <View style={styles.categories}>
          {CATEGORIES.map((c) => (
            <Button
              key={c}
              label={CATEGORY_LABELS[c]}
              large
              selected={category === c}
              onPress={() => setCategory(category === c ? null : c)}
              style={styles.category}
            />
          ))}
        </View>
        {category && (
          <>
            {suggestions.length > 0 && <Text style={textStyles.muted}>Zuletzt benutzt</Text>}
            {suggestions.map((s) => (
              <Button
                key={`${s.title}|${s.jiraId ?? ''}`}
                label={titleWithJira(s) || '(ohne Titel)'}
                onPress={() => start(s)}
              />
            ))}
            <Row>
              <Field label="Titel" grow value={title} onChangeText={setTitle} />
              <Field
                label="Jira-ID"
                grow
                value={jiraId}
                onChangeText={(value) => {
                  // UC-06: for work, the Jira ID pre-fills the title.
                  if (category === 'arbeit' && (title === '' || title === jiraId)) setTitle(value);
                  setJiraId(value);
                }}
                autoCapitalize="characters"
                autoCorrect={false}
              />
            </Row>
            <Button
              label={`${CATEGORY_LABELS[category]} starten`}
              variant="primary"
              large
              onPress={() => start({ title, jiraId })}
            />
          </>
        )}
      </Card>
    </>
  );
}

const ABSENCE_BUTTONS: { type: AbsenceType; halfDay: boolean; label: string }[] = [
  { type: 'urlaub', halfDay: false, label: 'Urlaub' },
  { type: 'urlaub', halfDay: true, label: 'Urlaub ½' },
  { type: 'krank', halfDay: false, label: 'Krank' },
  { type: 'krank', halfDay: true, label: 'Krank ½' },
];

/** Vacation or sick leave for the day, whole or half (UC-07). */
function AbsenceCard({ date }: { date: IsoDate }) {
  const { store, changed } = useApp();
  const absence = store.absenceOn(date);
  return (
    <Card title="Abwesenheit">
      {absence ? (
        <Row>
          <Text style={[textStyles.body, styles.spacer]}>
            {ABSENCE_LABELS[absence.type]} ({absence.halfDay ? 'halber Tag' : 'ganzer Tag'})
          </Text>
          <Button
            label="Entfernen"
            onPress={() => {
              store.removeAbsence(absence.id);
              changed();
            }}
          />
        </Row>
      ) : (
        <View style={styles.categories}>
          {ABSENCE_BUTTONS.map((b) => (
            <Button
              key={b.label}
              label={b.label}
              style={styles.category}
              onPress={() => {
                store.setAbsence(date, b.type, b.halfDay);
                changed();
              }}
            />
          ))}
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  content: { padding: 14, gap: 12 },
  nav: { minWidth: 56 },
  holiday: { color: colors.positive, fontWeight: '600' },
  tiles: { flexDirection: 'row', gap: 8 },
  small: { minHeight: 36, paddingVertical: 6 },
  categories: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  category: { flexBasis: '47%', flexGrow: 1 },
  elapsed: { fontSize: 32, fontWeight: '700', color: colors.text, fontVariant: ['tabular-nums'] },
  stop: { minWidth: 120 },
  spacer: { flex: 1 },
  entry: {
    flexDirection: 'row',
    gap: 10,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    alignItems: 'center',
  },
  entryTime: { width: 96, color: colors.text, fontVariant: ['tabular-nums'] },
  entryDuration: { width: 44, color: colors.muted, fontVariant: ['tabular-nums'] },
  entryText: { flex: 1 },
});
