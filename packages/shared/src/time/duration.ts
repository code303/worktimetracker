// Durations are whole minutes; display as h:mm, CSV as decimal hours with a comma.

import type { Instant } from './berlin';

const MINUTE_MS = 60_000;

/** Minutes from start to end (both minute-precise instants). */
export function durationMinutes(start: Instant, end: Instant): number {
  return Math.round((Date.parse(end) - Date.parse(start)) / MINUTE_MS);
}

/** Formats minutes as h:mm, e.g. 450 → "7:30", -45 → "-0:45". */
export function formatHm(minutes: number): string {
  const sign = minutes < 0 ? '-' : '';
  const abs = Math.abs(Math.round(minutes));
  return `${sign}${Math.floor(abs / 60)}:${String(abs % 60).padStart(2, '0')}`;
}

/** Formats minutes as decimal hours with two places and a comma, e.g. 450 → "7,50". */
export function formatDecimalHours(minutes: number): string {
  const hundredths = Math.round((minutes * 100) / 60);
  const sign = hundredths < 0 ? '-' : '';
  const abs = Math.abs(hundredths);
  return `${sign}${Math.floor(abs / 100)},${String(abs % 100).padStart(2, '0')}`;
}

const HM = /^([+-]?)(\d{1,4})(?::([0-5]\d))?$/;

/**
 * Parses an h:mm input into minutes: "7:30" → 450, "-0:45" → -45, "8" → 480.
 * Accepts the typographic minus sign; returns null for anything else.
 */
export function parseHm(input: string): number | null {
  const match = HM.exec(input.trim().replace('\u2212', '-'));
  if (!match) return null;
  const minutes = Number(match[2]) * 60 + Number(match[3] ?? 0);
  return match[1] === '-' ? -minutes : minutes;
}
