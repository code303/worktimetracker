import { useState, type FormEvent } from 'react';
import { useApi } from '../api/context';
import { useChange } from '../api/queries';
import { ErrorText } from '../components/ui';

export function Login() {
  const api = useApi();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const login = useChange(() => api.login(username, password));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    login.mutate(undefined);
  };

  return (
    <main className="login">
      <form onSubmit={submit} className="card">
        <h1>WorkTimeTracker</h1>
        <label>
          Benutzername
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoComplete="username"
            required
          />
        </label>
        <label>
          Passwort
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
          />
        </label>
        <ErrorText error={login.error} />
        <button type="submit" className="primary" disabled={login.isPending}>
          Anmelden
        </button>
      </form>
    </main>
  );
}
