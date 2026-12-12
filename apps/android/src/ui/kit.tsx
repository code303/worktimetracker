// Small UI building blocks with large touch targets (N-01).

import type { ReactNode } from 'react';
import {
  Platform,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';

/** Space for the status bar: the app draws edge to edge, also inside modals. */
export const topInset = Platform.OS === 'android' ? (StatusBar.currentHeight ?? 24) : 44;

export const colors = {
  bg: '#f3f4f6',
  card: '#ffffff',
  text: '#111827',
  muted: '#6b7280',
  border: '#d1d5db',
  primary: '#1d4ed8',
  primarySoft: '#dbeafe',
  danger: '#b91c1c',
  positive: '#047857',
  warning: '#92400e',
  warningSoft: '#fef3c7',
};

type Variant = 'primary' | 'danger' | 'plain';

export function Button({
  label,
  onPress,
  variant = 'plain',
  large = false,
  selected = false,
  disabled = false,
  style,
}: {
  label: string;
  onPress: () => void;
  variant?: Variant;
  large?: boolean;
  selected?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        large && styles.large,
        variant === 'primary' && styles.primary,
        variant === 'danger' && styles.danger,
        selected && styles.selected,
        (pressed || disabled) && styles.pressed,
        style,
      ]}
    >
      <Text
        style={[
          styles.buttonText,
          large && styles.largeText,
          variant !== 'plain' && styles.inverseText,
          selected && styles.selectedText,
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function Card({
  title,
  children,
  right,
}: {
  title?: string;
  children: ReactNode;
  right?: ReactNode;
}) {
  return (
    <View style={styles.card}>
      {(title !== undefined || right !== undefined) && (
        <View style={styles.cardHeader}>
          {title !== undefined && <Text style={styles.cardTitle}>{title}</Text>}
          {right}
        </View>
      )}
      {children}
    </View>
  );
}

export function Tile({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: 'positive' | 'negative';
}) {
  return (
    <View style={styles.tile}>
      <Text style={styles.tileLabel}>{label}</Text>
      <Text
        style={[
          styles.tileValue,
          tone === 'positive' && { color: colors.positive },
          tone === 'negative' && { color: colors.danger },
        ]}
      >
        {value}
      </Text>
    </View>
  );
}

export const toneOf = (minutes: number) =>
  minutes > 0 ? 'positive' : minutes < 0 ? 'negative' : undefined;

export function Row({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.row, style]}>{children}</View>;
}

/** A labelled text input; `grow` shares the width with its neighbours in a Row. */
export function Field({
  label,
  grow = false,
  ...props
}: TextInputProps & { label: string; grow?: boolean }) {
  return (
    <View style={[styles.field, grow && styles.grow]}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.muted}
        style={styles.input}
        {...props}
      />
    </View>
  );
}

export function Banner({
  text,
  tone = 'warning',
  onClose,
  children,
}: {
  text: string;
  tone?: 'warning' | 'error';
  onClose?: () => void;
  children?: ReactNode;
}) {
  return (
    <View style={[styles.banner, tone === 'error' && styles.bannerError]}>
      <Text style={styles.bannerText}>{text}</Text>
      {children}
      {onClose && <Button label="Schließen" onPress={onClose} style={styles.bannerButton} />}
    </View>
  );
}

export const textStyles = StyleSheet.create({
  muted: { color: colors.muted },
  error: { color: colors.danger, marginVertical: 4 },
  h1: { fontSize: 20, fontWeight: '700', color: colors.text },
  body: { fontSize: 15, color: colors.text },
});

const styles = StyleSheet.create({
  button: {
    minHeight: 44,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  large: { minHeight: 64, paddingVertical: 16 },
  primary: { backgroundColor: colors.primary, borderColor: colors.primary },
  danger: { backgroundColor: colors.danger, borderColor: colors.danger },
  selected: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  pressed: { opacity: 0.6 },
  buttonText: { fontSize: 15, color: colors.text, fontWeight: '500' },
  largeText: { fontSize: 18, fontWeight: '700' },
  inverseText: { color: '#ffffff' },
  selectedText: { color: colors.primary },
  card: {
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    gap: 8,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  tile: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: 12,
  },
  tileLabel: { fontSize: 12, color: colors.muted },
  tileValue: { fontSize: 20, fontWeight: '700', color: colors.text, marginTop: 2 },
  row: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  field: { gap: 4 },
  grow: { flex: 1 },
  label: { fontSize: 13, color: colors.muted },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 16,
    color: colors.text,
    backgroundColor: '#ffffff',
  },
  banner: {
    backgroundColor: colors.warningSoft,
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
    gap: 8,
  },
  bannerError: { backgroundColor: '#fee2e2' },
  bannerText: { color: colors.warning, fontSize: 14 },
  bannerButton: { alignSelf: 'flex-start', minHeight: 36, paddingVertical: 6 },
});
