import { useEffect, useState, type FormEvent } from 'react';
import { getAccessToken, hasSessionAccessToken, isSessionLost, SESSION_EXPIRED_EVENT, setSessionAccessToken, tokenTimes } from '../api/client';
import { useI18n } from '../i18n/I18nContext';
import { useAuth } from './AuthContext';
import './session-expired.css';

/**
 * Shown over any page once the server stops accepting the sign-in. Before,
 * a lesson went on looking alive while every request was refused. An account
 * signs in again right here, so the open lesson is kept.
 */
export function SessionExpiredOverlay() {
  const { user, login } = useAuth();
  const { language } = useI18n();
  const de = language === 'DE';
  const uk = language === 'UK';
  const [lost, setLost] = useState(isSessionLost);
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const show = () => setLost(true);
    window.addEventListener(SESSION_EXPIRED_EVENT, show);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, show);
  }, []);
  // Signed out by another path (the sign-in page takes over): nothing to cover.
  useEffect(() => { if (!user) setLost(false); }, [user]);
  useEffect(() => { if (lost) setIdentifier(user?.email ?? user?.username ?? ''); }, [lost, user]);

  if (!lost || !user) return null;

  const token = getAccessToken();
  const guest = Boolean(token && tokenTimes(token)?.trialGuest);
  const borrowed = hasSessionAccessToken() && !guest;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError('');
    try {
      const previous = user.id;
      const next = await login(identifier.trim(), password);
      setPassword('');
      // Someone else signed in on this device: their pages, not this one.
      if (next.id !== previous) { window.location.assign('/'); return; }
      setLost(false);
    } catch {
      setError(de ? 'Login oder Passwort ist falsch.' : uk ? 'Неправильний логін або пароль.' : 'Неверный логин или пароль.');
    } finally { setBusy(false); }
  };

  return (
    <div className="session-expired" role="alertdialog" aria-modal="true" aria-labelledby="session-expired-title">
      <div className="session-expired__card">
        <h2 id="session-expired-title">{de ? 'Die Anmeldung ist abgelaufen' : uk ? 'Сеанс входу завершився' : 'Вход истёк'}</h2>
        {guest ? <>
          <p>{de ? 'Öffne den Link zur Stunde noch einmal. Was geschrieben wurde, ist gespeichert.'
            : uk ? 'Відкрийте посилання на урок ще раз. Усе написане збережено.'
            : 'Откройте ссылку на урок ещё раз. Всё написанное сохранено.'}</p>
          <button type="button" onClick={() => window.location.assign(sessionStorage.getItem('mc.trial.joinPath') ?? '/')}>
            {de ? 'Zur Stunde zurück' : uk ? 'Повернутися на урок' : 'Вернуться на урок'}
          </button>
        </> : borrowed ? <>
          <p>{de ? 'Die Anmeldung als dieser Benutzer ist abgelaufen. Melden Sie sich in der Verwaltung erneut als dieser Benutzer an.'
            : uk ? 'Сеанс входу під цим користувачем завершився. Поверніться в адмінку й увійдіть під ним знову.'
            : 'Вход под этим пользователем истёк. Вернитесь в админку и войдите под ним заново.'}</p>
          <button type="button" onClick={() => { setSessionAccessToken(null); window.location.assign('/'); }}>
            {de ? 'Zur Verwaltung' : uk ? 'В адмінку' : 'В админку'}
          </button>
        </> : <form onSubmit={submit}>
          <p>{de ? 'Melden Sie sich erneut an. Die Seite bleibt geöffnet, was geschrieben wurde, ist gespeichert.'
            : uk ? 'Увійдіть знову. Сторінка залишиться відкритою, усе написане збережено.'
            : 'Войдите заново. Страница останется открытой, всё написанное сохранено.'}</p>
          <label>{de ? 'Login oder E-Mail' : uk ? 'Логін або пошта' : 'Логин или почта'}
            <input value={identifier} onChange={(event) => setIdentifier(event.target.value)} autoComplete="username" required />
          </label>
          <label>{de ? 'Passwort' : uk ? 'Пароль' : 'Пароль'}
            <input type="password" value={password} onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password" autoFocus required />
          </label>
          {error && <p className="session-expired__error" role="alert">{error}</p>}
          <button type="submit" disabled={busy}>{busy ? (de ? 'Anmeldung…' : uk ? 'Входимо…' : 'Входим…') : (de ? 'Anmelden' : uk ? 'Увійти' : 'Войти')}</button>
        </form>}
      </div>
    </div>
  );
}
