import { describe, expect, it } from 'vitest';
import { durationMinutes, formatDecimalHours, formatHm, parseHm } from './duration';

describe('durations', () => {
  it('computes minutes between instants', () => {
    expect(durationMinutes('2026-12-09T07:00:00.000Z', '2026-12-09T14:30:00.000Z')).toBe(450);
  });

  it('formats h:mm', () => {
    expect(formatHm(450)).toBe('7:30');
    expect(formatHm(5)).toBe('0:05');
    expect(formatHm(0)).toBe('0:00');
    expect(formatHm(-45)).toBe('-0:45');
    expect(formatHm(6000)).toBe('100:00');
  });

  it('formats decimal hours with a comma and two places', () => {
    expect(formatDecimalHours(450)).toBe('7,50');
    expect(formatDecimalHours(480)).toBe('8,00');
    expect(formatDecimalHours(240)).toBe('4,00');
    expect(formatDecimalHours(1)).toBe('0,02');
    expect(formatDecimalHours(20)).toBe('0,33');
    expect(formatDecimalHours(40)).toBe('0,67');
    expect(formatDecimalHours(-90)).toBe('-1,50');
  });

  it('parses h:mm input', () => {
    expect(parseHm('7:30')).toBe(450);
    expect(parseHm(' 8 ')).toBe(480);
    expect(parseHm('-0:45')).toBe(-45);
    expect(parseHm('\u22121:30')).toBe(-90);
    expect(parseHm('+38:30')).toBe(2310);
    expect(parseHm('0:00')).toBe(0);
    expect(parseHm('7:60')).toBeNull();
    expect(parseHm('7,5')).toBeNull();
    expect(parseHm('')).toBeNull();
    expect(parseHm(formatHm(-125))).toBe(-125);
  });
});
