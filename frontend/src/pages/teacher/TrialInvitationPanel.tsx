import { useState } from 'react';
import { trialInvitationsApi } from '../../api/trialInvitations';
import { TrialParentReport } from './TrialParentReport';
import { useI18n } from '../../i18n/I18nContext';

export function TrialInvitationPanel({ eventId, de }: { eventId: string; de: boolean }) {
  const { language } = useI18n();
  const uk = !de && language === 'UK';
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  async function issue() {
    if (busy) return;
    setBusy(true); setError(''); setMessage('');
    try {
      const invited = await trialInvitationsApi.issue(eventId);
      const link = window.location.origin + '/trial/join/' + encodeURIComponent(invited.token);
      setUrl(link);
      try {
        await navigator.clipboard.writeText(link);
        setMessage(de ? 'Einladungslink kopiert.' : uk ? 'Посилання створено й скопійовано.' : 'Ссылка создана и скопирована.');
      } catch {
        setMessage(de ? 'Link erstellt. Bitte unten manuell kopieren.' : uk ? 'Посилання створено. Скопіюйте його з поля нижче.' : 'Ссылка создана. Скопируйте её из поля ниже.');
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : (de ? 'Link konnte nicht erstellt werden.' : uk ? 'Не вдалося створити посилання.' : 'Не удалось создать ссылку.'));
    } finally { setBusy(false); }
  }

  async function revoke() {
    if (busy || !window.confirm(de ? 'Einladung widerrufen?' : uk ? 'Відкликати запрошення?' : 'Отозвать приглашение?')) return;
    setBusy(true); setError('');
    try {
      await trialInvitationsApi.revoke(eventId);
      setUrl('');
      setMessage(de ? 'Einladung widerrufen.' : uk ? 'Посилання відкликано.' : 'Ссылка отозвана.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : (uk ? 'Не вдалося відкликати посилання.' : 'Не удалось отозвать ссылку.'));
    } finally { setBusy(false); }
  }

  return <section className="panel stack" aria-label={de ? 'Einladung zum Probeunterricht' : uk ? 'Запрошення на пробний урок' : 'Приглашение на пробный урок'} style={{ marginTop: 16 }}>
    <h2 style={{ margin: 0 }}>{de ? 'Link zum Probeunterricht' : uk ? 'Посилання на пробний урок' : 'Ссылка на пробный урок'}</h2>
    <p className="muted">
      {de ? 'Bereite zuerst das Arbeitsheft vor. Der Schüler öffnet den Link, gibt seinen Namen ein und gelangt direkt zum normalen Unterrichtsraum. Kein Passwort notwendig.'
        : uk ? 'Підготуйте зошит як зазвичай. Учень відкриє посилання, введе ім’я і потрапить на нашу звичайну онлайн-дошку без реєстрації.' : 'Подготовьте тетрадь как обычно. Ученик откроет ссылку, введёт имя и попадёт на нашу обычную онлайн-доску без регистрации.'}
    </p>
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
      <button className="btn" type="button" disabled={busy} onClick={() => void issue()}>
        {busy ? '...' : (de ? 'Link kopieren' : uk ? 'Скопіювати посилання' : 'Скопировать ссылку')}
      </button>
      {url && <button className="btn btn--secondary" type="button" disabled={busy}
        onClick={() => void navigator.clipboard.writeText(url).then(() => setMessage(uk ? 'Посилання скопійовано' : 'Ссылка скопирована')).catch(() => setMessage(uk ? 'Скопіюйте посилання з поля нижче' : 'Скопируйте ссылку из поля ниже'))}>
        {de ? 'Link kopieren' : uk ? 'Копіювати' : 'Копировать'}
      </button>}
      <button className="btn btn--ghost" type="button" disabled={busy} onClick={() => void revoke()}>
        {de ? 'Link widerrufen' : uk ? 'Відкликати посилання' : 'Отозвать ссылку'}
      </button>
    </div>
    {url && <input className="input" aria-label={de ? 'Teilnahmelink' : uk ? 'Посилання для учня' : 'Ссылка для ученика'} readOnly value={url}
      onFocus={event => event.currentTarget.select()} />}
    {message && <p role="status" className="muted">{message}</p>}
    {error && <p role="alert" className="banner banner--error">{error}</p>}
    <p className="muted" style={{ fontSize: 12 }}>
      {de ? 'Der Einladungslink bleibt fuer diesen Unterricht gleich. Bei Verbindungsproblemen kann der Schueler ihn erneut benutzen.'
        : uk ? 'Посилання для цього уроку постійне. Учень може відкрити його повторно після обриву з’єднання. Доступ можна відкликати.' : 'Ссылка для этого урока постоянная. Ученик может открыть её повторно после обрыва соединения. Доступ можно отозвать.'}
    </p>
    <TrialParentReport eventId={eventId} de={de} />
  </section>;
}
