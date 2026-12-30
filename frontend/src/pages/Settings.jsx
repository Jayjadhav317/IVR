import { useState } from 'react';
import { API_URL, fetchSettings, saveDeviceKey } from '../services/api.js';
import '../styles/settings.css';
import { formatDate, formatTime } from '../utils/format.js';

function generateKey() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

const formatMoment = (iso) => (iso ? `${formatDate(iso)}, ${formatTime(iso)}` : 'Never');

function describeKey({ source, hint }) {
  if (!source) return 'Not set';
  return `Ends in ${hint}${source === 'server' ? ' (from the server environment)' : ''}`;
}

function UnlockForm({ onUnlock }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      onUnlock(password, await fetchSettings(password));
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <form className="panel settings-panel" onSubmit={handleSubmit}>
      <h2>Unlock settings</h2>
      <label className="field">
        Admin password
        <input
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <button type="submit" className="button button--primary" disabled={busy}>
        {busy ? 'Checking…' : 'Unlock'}
      </button>
    </form>
  );
}

function DeviceKeyForm({ password, onSaved }) {
  const [key, setKey] = useState('');
  const [savedKey, setSavedKey] = useState(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const bridgeConfig = `API_URL=${API_URL}\nDEVICE_API_KEY=${savedKey}`;

  async function handleSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      onSaved(await saveDeviceKey(password, key));
      setSavedKey(key);
      setKey('');
      setCopied(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(bridgeConfig);
      setCopied(true);
    } catch {
      setError('Could not copy. Select the text and copy it yourself.');
    }
  }

  return (
    <form className="panel settings-panel" onSubmit={handleSubmit}>
      <h2>Change device API key</h2>
      <p className="muted">
        Paste the key your device already uses, or generate a new one. The old key stops working as soon as you save.
      </p>
      <label className="field">
        New key
        <input
          type="text"
          autoComplete="off"
          spellCheck="false"
          required
          minLength={32}
          maxLength={128}
          pattern="[A-Za-z0-9_\-]+"
          title="Letters, digits, - and _ only"
          value={key}
          onChange={(e) => setKey(e.target.value.trim())}
        />
      </label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="settings-actions">
        <button type="button" className="button" onClick={() => setKey(generateKey())}>Generate</button>
        <button type="submit" className="button button--primary" disabled={busy}>
          {busy ? 'Saving…' : 'Save key'}
        </button>
      </div>
      {savedKey && (
        <div className="settings-saved" role="status">
          <p>
            <strong>Key saved.</strong> Put these lines in <code>device-bridge/.env</code> and restart the
            program. The key cannot be shown again after you leave this page.
          </p>
          <pre>{bridgeConfig}</pre>
          <button type="button" className="button" onClick={copy}>{copied ? 'Copied' : 'Copy'}</button>
        </div>
      )}
    </form>
  );
}

export default function Settings() {
  // Kept in memory only, so leaving or reloading the page locks it again.
  const [password, setPassword] = useState(null);
  const [settings, setSettings] = useState(null);

  if (!settings) {
    return (
      <UnlockForm
        onUnlock={(value, loaded) => {
          setPassword(value);
          setSettings(loaded);
        }}
      />
    );
  }

  return (
    <>
      <section className="panel settings-panel">
        <h2>IVR device</h2>
        <dl className="settings-list">
          <dt>API address</dt>
          <dd>{API_URL}</dd>
          <dt>Device API key</dt>
          <dd>{describeKey(settings.deviceKey)}</dd>
          <dt>Key last changed</dt>
          <dd>{settings.deviceKey.source === 'server' ? 'Unknown' : formatMoment(settings.deviceKey.updatedAt)}</dd>
          <dt>Last call saved</dt>
          <dd>{formatMoment(settings.lastCallSavedAt)}</dd>
        </dl>
      </section>
      <DeviceKeyForm password={password} onSaved={setSettings} />
    </>
  );
}
