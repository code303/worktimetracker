// Add or edit an entry (UC-04, UC-05) with the overlap proposal (ADR-0015, ADR-0021).

import { useState } from 'react';
import { Alert, Modal, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import {
  CATEGORIES,
  CATEGORY_LABELS,
  addDays,
  berlinLocalToUtc,
  describeAdjustments,
  formatDate,
  toBerlinDate,
  toBerlinTime,
  type Category,
  type Entry,
  type IsoDate,
} from '@wtt/shared';
import { useApp } from '../state/context';
import { normalizeTime, parseGermanDate } from '../format';
import type { EntryInput } from '../store/store';
import { Banner, Button, Field, Row, colors, textStyles, topInset } from '../ui/kit';

interface Props {
  date: IsoDate;
  entry?: Entry;
  /** Proposed end, e.g. the reminder time from "Endzeit wählen" (UC-19). */
  suggestedEnd?: string;
  onClose: () => void;
}

export function EntryForm({ date, entry, suggestedEnd, onClose }: Props) {
  const { store, changed } = useApp();
  const end = suggestedEnd ?? entry?.end ?? null;
  const [day, setDay] = useState(formatDate(entry ? toBerlinDate(entry.start) : date));
  const [start, setStart] = useState(entry ? toBerlinTime(entry.start) : '');
  const [endText, setEndText] = useState(end ? toBerlinTime(end) : '');
  const [nextDay, setNextDay] = useState(
    entry && end ? toBerlinDate(end) !== toBerlinDate(entry.start) : false,
  );
  const [category, setCategory] = useState<Category>(entry?.category ?? 'arbeit');
  const [title, setTitle] = useState(entry?.title ?? '');
  const [jiraId, setJiraId] = useState(entry?.jiraId ?? '');
  const [error, setError] = useState<string | null>(null);
  const [proposal, setProposal] = useState<string[] | null>(null);

  const buildInput = (): EntryInput | null => {
    const isoDay = parseGermanDate(day);
    if (!isoDay) return fail('Bitte ein Datum im Format TT.MM.JJJJ angeben');
    const startTime = normalizeTime(start);
    if (!startTime) return fail('Bitte einen Beginn im Format HH:MM angeben');
    const endTime = endText.trim() === '' ? null : normalizeTime(endText);
    if (endText.trim() !== '' && !endTime) return fail('Bitte ein Ende im Format HH:MM angeben');
    const startAt = berlinLocalToUtc(isoDay, startTime);
    const endAt = endTime ? berlinLocalToUtc(nextDay ? addDays(isoDay, 1) : isoDay, endTime) : null;
    if (endAt !== null && Date.parse(endAt) <= Date.parse(startAt)) {
      return fail('Das Ende muss nach dem Beginn liegen');
    }
    return { start: startAt, end: endAt, category, title, jiraId: jiraId.trim() || null };
  };

  const fail = (message: string): null => {
    setError(message);
    return null;
  };

  const save = (resolve: boolean) => {
    setError(null);
    const input = buildInput();
    if (!input) return;
    const outcome = store.save(input, { id: entry?.id, resolve });
    if (!outcome.ok) {
      setProposal(describeAdjustments(outcome.adjustments, outcome.conflicts));
      return;
    }
    changed();
    onClose();
  };

  const remove = () => {
    if (!entry) return;
    Alert.alert('Eintrag löschen?', 'Der Eintrag wird gelöscht.', [
      { text: 'Abbrechen', style: 'cancel' },
      {
        text: 'Löschen',
        style: 'destructive',
        onPress: () => {
          store.remove(entry.id);
          changed();
          onClose();
        },
      },
    ]);
  };

  // Any edit invalidates a shown proposal.
  const edit =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      setProposal(null);
      set(value);
    };

  return (
    <Modal animationType="slide" onRequestClose={onClose}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={textStyles.h1}>{entry ? 'Eintrag bearbeiten' : 'Eintrag hinzufügen'}</Text>
        <Field label="Datum" value={day} onChangeText={edit(setDay)} placeholder="TT.MM.JJJJ" />
        <Row>
          <Field
            label="Beginn"
            grow
            value={start}
            onChangeText={edit(setStart)}
            placeholder="08:00"
            keyboardType="numbers-and-punctuation"
          />
          <Field
            label="Ende (leer = läuft)"
            grow
            value={endText}
            onChangeText={edit(setEndText)}
            placeholder="16:30"
            keyboardType="numbers-and-punctuation"
          />
        </Row>
        <Row>
          <Switch
            value={nextDay}
            onValueChange={edit(setNextDay)}
            accessibilityLabel="Endet am Folgetag"
          />
          <Text style={textStyles.body}>Endet am Folgetag</Text>
        </Row>
        <Text style={textStyles.muted}>Kategorie</Text>
        <View style={styles.categories}>
          {CATEGORIES.map((c) => (
            <Button
              key={c}
              label={CATEGORY_LABELS[c]}
              selected={category === c}
              onPress={() => edit(setCategory)(c)}
              style={styles.category}
            />
          ))}
        </View>
        <Field label="Titel" value={title} onChangeText={edit(setTitle)} />
        <Field
          label="Jira-ID"
          value={jiraId}
          onChangeText={edit(setJiraId)}
          placeholder="PROJ-123"
          autoCapitalize="characters"
          autoCorrect={false}
        />
        {error && <Text style={textStyles.error}>{error}</Text>}
        {proposal && (
          <Banner
            text={`Der Eintrag überschneidet sich mit anderen Einträgen. Vorschlag:\n${proposal.map((t) => `• ${t}`).join('\n')}`}
          >
            <Button label="Übernehmen" variant="primary" onPress={() => save(true)} />
          </Banner>
        )}
        <Row style={styles.actions}>
          {entry && <Button label="Löschen" onPress={remove} style={styles.delete} />}
          <View style={styles.spacer} />
          <Button label="Abbrechen" onPress={onClose} />
          <Button label="Speichern" variant="primary" onPress={() => save(false)} />
        </Row>
      </ScrollView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: 16,
    paddingTop: topInset + 16,
    gap: 12,
    backgroundColor: colors.bg,
    flexGrow: 1,
  },
  categories: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  category: { flexBasis: '47%', flexGrow: 1 },
  actions: { marginTop: 8 },
  delete: { borderColor: colors.danger },
  spacer: { flex: 1 },
});
