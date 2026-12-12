// Login (UC-17): server address, user name and password; the token stays on the device.

import { useState } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, Text } from 'react-native';
import type { Session } from '../auth/session';
import { ApiError, createApi, normalizeBaseUrl } from '../sync/api';
import { Button, Card, Field, textStyles } from '../ui/kit';

/** Debug builds may talk to a backend on the development machine without TLS. */
const ALLOW_HTTP = __DEV__;

export function LoginScreen({
  previous,
  onLogin,
}: {
  previous: Session | null;
  onLogin: (session: Session) => Promise<void>;
}) {
  const [baseUrl, setBaseUrl] = useState(previous?.baseUrl ?? '');
  const [username, setUsername] = useState(previous?.username ?? '');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(
    previous ? 'Die Anmeldung ist abgelaufen. Bitte neu anmelden.' : null,
  );
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const url = normalizeBaseUrl(baseUrl, ALLOW_HTTP);
    if (!url) {
      setError(
        ALLOW_HTTP
          ? 'Bitte eine Server-Adresse mit https:// oder http:// angeben'
          : 'Bitte eine Server-Adresse mit https:// angeben',
      );
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const api = createApi(() => ({ baseUrl: url, token: null }), fetch);
      const result = await api.login(username.trim(), password);
      await onLogin({ baseUrl: url, username: result.username, token: result.token });
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Anmeldung fehlgeschlagen');
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior="height" style={styles.root}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Card title="WorkTimeTracker">
          <Field
            label="Server-Adresse"
            value={baseUrl}
            onChangeText={setBaseUrl}
            placeholder="https://…"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
          />
          <Field
            label="Benutzername"
            value={username}
            onChangeText={setUsername}
            autoCapitalize="none"
            autoCorrect={false}
          />
          <Field
            label="Passwort"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            onSubmitEditing={() => void submit()}
          />
          {error && <Text style={textStyles.error}>{error}</Text>}
          <Button
            label={busy ? 'Anmelden …' : 'Anmelden'}
            variant="primary"
            large
            disabled={busy || !username || !password}
            onPress={() => void submit()}
          />
        </Card>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 16, flexGrow: 1, justifyContent: 'center' },
});
