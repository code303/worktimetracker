// Small shared UI pieces.

import type { ReactNode } from 'react';
import { ApiError } from '../api/client';
import { formatDiff } from '../format';
import { formatHm } from '@wtt/shared';

export function Tile({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: 'plus' | 'minus';
}) {
  return (
    <div className={`tile ${tone ?? ''}`}>
      <span className="tile-label">{label}</span>
      <span className="tile-value">{value}</span>
    </div>
  );
}

const tone = (minutes: number): 'plus' | 'minus' | undefined =>
  minutes > 0 ? 'plus' : minutes < 0 ? 'minus' : undefined;

/** Ist, Soll and Differenz as three tiles. */
export function Totals({ actual, target, diff }: { actual: number; target: number; diff: number }) {
  return (
    <div className="tiles">
      <Tile label="Ist" value={formatHm(actual)} />
      <Tile label="Soll" value={formatHm(target)} />
      <Tile label="Differenz" value={formatDiff(diff)} tone={tone(diff)} />
    </div>
  );
}

export function DiffTile({ label, minutes }: { label: string; minutes: number }) {
  return <Tile label={label} value={formatDiff(minutes)} tone={tone(minutes)} />;
}

export function ErrorText({ error }: { error: unknown }) {
  if (!error) return null;
  const message = error instanceof ApiError ? error.message : 'Unbekannter Fehler';
  return (
    <p className="error" role="alert">
      {message}
    </p>
  );
}

export function Dialog({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div className="backdrop" onClick={onClose}>
      <div
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.key === 'Escape' && onClose()}
      >
        <h2>{title}</h2>
        {children}
      </div>
    </div>
  );
}

/** A delete button that asks once more inline instead of a browser dialog. */
export function ConfirmButton({
  label,
  confirmLabel,
  onConfirm,
}: {
  label: string;
  confirmLabel: string;
  onConfirm: () => void;
}) {
  return (
    <details className="confirm">
      <summary>{label}</summary>
      <button type="button" className="danger" onClick={onConfirm}>
        {confirmLabel}
      </button>
    </details>
  );
}
