import { describe, expect, it } from 'vitest';
import { absence, entry } from '../test-utils';
import { rangeSummary } from '../calc/report';
import { buildCsv, escapeCsvField, type CsvInput } from './export';

const NOW = '2027-01-01T00:00:00.000Z';

function lines(csv: string): string[] {
  return csv.slice(1).split('\r\n').slice(0, -1);
}

describe('buildCsv', () => {
  const input: CsvInput = {
    from: '2026-12-23',
    to: '2026-12-27',
    entries: [
      entry('2026-12-23', '13:00', '13:30', { category: 'pause', title: 'Mittag' }),
      entry('2026-12-23', '08:00', '13:00', { title: 'PROJ-123 Login', jiraId: 'PROJ-123' }),
      entry('2026-12-23', '13:30', '16:00', { category: 'meeting', title: 'Review; "final"' }),
      entry('2026-12-24', '08:00', '12:00', { category: 'organisation', title: 'Mails' }),
      entry('2026-12-23', '16:00', '17:00', { deletedAt: NOW }),
      entry('2026-12-23', '17:00', null),
      entry('2026-12-22', '08:00', '16:00'),
      entry('2026-12-27', '23:00', '+1 01:00', { title: 'Nachts' }),
    ],
    absences: [absence('2026-12-24', { halfDay: true, type: 'krank' }), absence('2026-12-25')],
    targetHistory: [],
  };

  it('starts with a BOM, uses CRLF and the agreed header', () => {
    const csv = buildCsv(input);
    expect(csv.startsWith('﻿Startzeit;Endzeit;Dauer;Kategorie;Titel;Jira-ID\r\n')).toBe(true);
    expect(csv.endsWith('\r\n')).toBe(true);
  });

  it('writes credits and finished entries per day in order', () => {
    expect(lines(buildCsv(input))).toEqual([
      'Startzeit;Endzeit;Dauer;Kategorie;Titel;Jira-ID',
      '23.12.2026 08:00;23.12.2026 13:00;5,00;Arbeit;PROJ-123 Login;PROJ-123',
      '23.12.2026 13:00;23.12.2026 13:30;0,50;Pause;Mittag;',
      '23.12.2026 13:30;23.12.2026 16:00;2,50;Meeting;"Review; ""final""";',
      '24.12.2026;;4,00;Feiertag;Heiligabend;',
      '24.12.2026;;4,00;Krank;;',
      '24.12.2026 08:00;24.12.2026 12:00;4,00;Organisation;Mails;',
      '25.12.2026;;8,00;Feiertag;1. Weihnachtsfeiertag;',
      // vacation on 25.12. has no effect and gets no row; 26.12. is a Saturday
      '27.12.2026 23:00;28.12.2026 01:00;2,00;Arbeit;Nachts;',
    ]);
  });

  it('matches the report total without breaks', () => {
    const input2: CsvInput = {
      from: '2026-12-01',
      to: '2026-12-31',
      entries: [
        entry('2026-12-01', '08:00', '16:20'),
        entry('2026-12-02', '08:07', '15:52'),
        entry('2026-12-02', '15:52', '16:13', { category: 'pause' }),
        entry('2026-12-24', '09:00', '11:00'),
      ],
      absences: [absence('2026-12-28'), absence('2026-12-29', { halfDay: true })],
      targetHistory: [],
    };
    const total = lines(buildCsv(input2))
      .slice(1)
      .filter((l) => !l.includes(';Pause;'))
      .reduce((sum, l) => sum + Number(l.split(';')[2]?.replace(',', '.')), 0);
    const report = rangeSummary(input2.from, input2.to, { ...input2, now: NOW });
    expect(Math.abs(total * 60 - report.actual)).toBeLessThanOrEqual(1);
  });
});

describe('escapeCsvField', () => {
  it('quotes only when needed', () => {
    expect(escapeCsvField('PROJ-1 Login')).toBe('PROJ-1 Login');
    expect(escapeCsvField('a;b')).toBe('"a;b"');
    expect(escapeCsvField('Zeile\nzwei')).toBe('"Zeile\nzwei"');
    expect(escapeCsvField('"x"')).toBe('"""x"""');
  });
});
