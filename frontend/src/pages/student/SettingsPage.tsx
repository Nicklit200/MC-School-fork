import { canPreviewBoard } from '../../features/online-classes/boardPreview';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../../api/client';
import { aiPilotApi } from '../../api/aiPilot';
import type { Language } from '../../api/types';
import { useAuth } from '../../auth/AuthContext';
import { useI18n } from '../../i18n/I18nContext';
import { toErrorMessage } from '../../lib/errors';
import { ParentNotifications } from '../parent/ParentNotifications';

/** Shared account settings: language, password for students, push notifications and logout. */
const NICK_AI_PILOT_TEACHER_ID = '14e3c7c1-1fc8-41bd-858a-6c20efdd957a';

export function SettingsPage() {
  const { t, language, setLanguage } = useI18n();
  const { user, setUser, logout } = useAuth();
  const navigate = useNavigate();
  const [teacherTheme, setTeacherTheme] = useState(() => localStorage.getItem('mindcrafti.teacherTheme') || 'light');
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pushEnabled, setPushEnabled] = useState(false);
  const [pushConfigured, setPushConfigured] = useState<boolean | null>(null);
  const [pushBusy, setPushBusy] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [aiPilotEnabled, setAiPilotEnabled] = useState(false);
  const [aiPreparationTime, setAiPreparationTime] = useState('10:00');
  const [aiSettingsBusy, setAiSettingsBusy] = useState(false);
  const [aiSettingsLoaded, setAiSettingsLoaded] = useState(false);
  const [passwordSaved, setPasswordSaved] = useState(false);
  const languages: Language[] = ['RU', 'DE'];

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      if (user?.role === 'PARENT') return;
      if (!('serviceWorker' in navigator) || !('PushManager' in window)) return;
      try {
        const registration = await navigator.serviceWorker.getRegistration('/');
        const subscription = await registration?.pushManager.getSubscription();
        if (active) setPushEnabled(Boolean(subscription));
      } catch { /* Keep the current state if the browser is temporarily unavailable. */ }
    };
    // Quick setup and these controls share one subscription on this device.
    const onPushChanged = () => { void refresh(); };
    window.addEventListener('mindcrafti-push-changed', onPushChanged);
    return () => {
      active = false;
      window.removeEventListener('mindcrafti-push-changed', onPushChanged);
    };
  }, [user?.role]);

  useEffect(() => {
    if (user?.id !== NICK_AI_PILOT_TEACHER_ID) return;
    let cancelled = false;
    aiPilotApi.settings()
      .then((settings) => {
        if (cancelled) return;
        setAiPilotEnabled(settings.enabled);
        setAiPreparationTime(settings.preparationTime || '10:00');
        setAiSettingsLoaded(true);
      })
      .catch(() => {
        if (!cancelled) setAiSettingsLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  useEffect(() => {
    async function loadPushState() {
      if (user?.role === 'PARENT') return;
      if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
        setPushConfigured(false);
        return;
      }
      try {
        const config = await api.push.config();
        setPushConfigured(config.enabled);
        if (!config.enabled) return;

        const registration = await navigator.serviceWorker.register('/sw.js');
        await navigator.serviceWorker.ready;
        let subscription = await registration.pushManager.getSubscription();

        if (subscription && !subscriptionUsesKey(subscription, config.publicKey)) {
          await subscription.unsubscribe();
          subscription = null;
        }

        if (!subscription) {
          setPushEnabled(false);
          return;
        }

        const json = subscription.toJSON();
        if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
          setPushEnabled(false);
          return;
        }
        await api.push.subscribe({ endpoint: json.endpoint, p256dh: json.keys.p256dh, auth: json.keys.auth });
        window.dispatchEvent(new Event('mindcrafti-push-changed'));
        setPushEnabled(true);
      } catch {
        setPushConfigured(false);
        setPushEnabled(false);
      }
    }
    loadPushState();
  }, [user?.role]);

  async function saveAiPilotSettings() {
    if (aiSettingsBusy) return;
    setAiSettingsBusy(true);
    setError(null);
    try {
      const settings = await aiPilotApi.updateSettings(aiPilotEnabled, aiPreparationTime);
      setAiPilotEnabled(settings.enabled);
      setAiPreparationTime(settings.preparationTime);
      setSaved(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : toErrorMessage(e, t));
    } finally {
      setAiSettingsBusy(false);
    }
  }

  async function choose(next: Language) {
    setError(null);
    setSaved(false);
    setLanguage(next);
    try {
      const updated = await api.users.updateLanguage(next);
      if (user) setUser(updated);
      setSaved(true);
    } catch (e) {
      setError(toErrorMessage(e, t));
    }
  }

  async function changePassword() {
    if (newPassword.length < 6) {
      setError(language === 'DE' ? 'Das Passwort muss mindestens 6 Zeichen haben.' : 'Пароль должен содержать минимум 6 символов.');
      return;
    }
    setPasswordBusy(true);
    setPasswordSaved(false);
    setError(null);
    try {
      await api.users.changePassword(newPassword);
      setNewPassword('');
      setPasswordSaved(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : toErrorMessage(e, t));
    } finally {
      setPasswordBusy(false);
    }
  }

  async function enablePush() {
    setPushBusy(true);
    setError(null);
    try {
      if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
        throw new Error(language === 'DE' ? 'Push-Benachrichtigungen werden auf diesem Gerät nicht unterstützt.' : 'На этом устройстве push-уведомления не поддерживаются.');
      }
      const config = await api.push.config();
      if (!config.enabled || !config.publicKey) {
        throw new Error(language === 'DE' ? 'Push ist auf dem Server noch nicht konfiguriert.' : 'Push на сервере пока не настроен.');
      }
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        throw new Error(language === 'DE' ? 'Benachrichtigungen wurden nicht erlaubt.' : 'Разрешение на уведомления не выдано.');
      }
      const registration = await navigator.serviceWorker.register('/sw.js');
      await navigator.serviceWorker.ready;
      let subscription = await registration.pushManager.getSubscription();
      const iosDevice = /iphone|ipad|ipod/i.test(navigator.userAgent);
      if (subscription && (iosDevice || !subscriptionUsesKey(subscription, config.publicKey))) {
        try {
          const previous = subscription.toJSON();
          if (previous.endpoint && previous.keys?.p256dh && previous.keys?.auth) {
            await api.push.unsubscribe({ endpoint: previous.endpoint, p256dh: previous.keys.p256dh, auth: previous.keys.auth });
          }
        } catch {
          // Continue rebuilding locally even if server cleanup fails.
        }
        await subscription.unsubscribe();
        subscription = null;
      }
      await registration.update();
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToArrayBuffer(config.publicKey),
        });
      }
      const json = subscription.toJSON();
      if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
        throw new Error('Invalid push subscription');
      }
      await api.push.subscribe({ endpoint: json.endpoint, p256dh: json.keys.p256dh, auth: json.keys.auth });
      window.dispatchEvent(new Event('mindcrafti-push-changed'));
      setPushEnabled(true);
      await api.push.test();
    } catch (e) {
      setError(e instanceof Error ? e.message : toErrorMessage(e, t));
    } finally {
      setPushBusy(false);
    }
  }

  async function disablePush() {
    setPushBusy(true);
    setError(null);
    try {
      const registration = await navigator.serviceWorker.getRegistration('/');
      const subscription = await registration?.pushManager.getSubscription();
      if (subscription) {
        const json = subscription.toJSON();
        if (json.endpoint && json.keys?.p256dh && json.keys?.auth) {
          await api.push.unsubscribe({ endpoint: json.endpoint, p256dh: json.keys.p256dh, auth: json.keys.auth });
        }
        await subscription.unsubscribe();
      }
      setPushEnabled(false);
      window.dispatchEvent(new Event('mindcrafti-push-changed'));
    } catch (e) {
      setError(e instanceof Error ? e.message : toErrorMessage(e, t));
    } finally {
      setPushBusy(false);
    }
  }

  async function testPush() {
    setPushBusy(true);
    setError(null);
    try {
      await api.push.test();
    } catch (e) {
      setError(e instanceof Error ? e.message : toErrorMessage(e, t));
    } finally {
      setPushBusy(false);
    }
  }

  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  // v0.1.0 TestFlight adds this query parameter when its WebView opens.
  // Remember it for internal React Router navigation to the settings page.
  if (new URLSearchParams(window.location.search).has('mobileRefresh')) {
    sessionStorage.setItem('mindcrafti.nativeApp','yes');
  }
  const nativeApp = sessionStorage.getItem('mindcrafti.nativeApp') === 'yes';
  const standalone = window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

  return (
    <div className="stack">
      <h1>{t('settings.title')}</h1>
      {user?.role === 'TEACHER' && !canPreviewBoard(user.id) && <section className="panel teacher-theme-settings"><h2>{language === 'DE' ? 'Darstellung' : 'Оформление'}</h2><div className="row">{(['light','dark'] as const).map(value => <button type="button" className="btn btn--secondary" key={value} aria-pressed={teacherTheme === value} onClick={() => { localStorage.setItem('mindcrafti.teacherTheme', value); setTeacherTheme(value); window.dispatchEvent(new Event('teacher-theme-change')); }}>{value === 'light' ? (language === 'DE' ? 'Hell' : 'Светлая') : (language === 'DE' ? 'Dunkel' : 'Тёмная')}</button>)}</div></section>}
      {user?.role === 'TEACHER' && canPreviewBoard(user.id) && <section className="panel teacher-help-settings">
        <h2>{language === 'DE' ? 'Hilfe' : 'Справка'}</h2>
        <p className="muted">{language === 'DE' ? 'Anleitungen zu Unterricht, Tafel und Hausaufgaben.' : 'Инструкции по урокам, доске и домашним заданиям.'}</p>
        <Link className="btn btn--secondary" to="/teacher/help">{language === 'DE' ? 'Hilfe öffnen' : 'Открыть справку'}</Link>
      </section>}
      {user?.role === 'TEACHER' && canPreviewBoard(user.id) && <section className="panel teacher-parents-settings">
        <h2>{language === 'DE' ? 'Eltern' : 'Родители'}</h2>
        <p className="muted">{language === 'DE' ? 'Nachrichten und Zugänge der Eltern.' : 'Переписка с родителями и их доступы.'}</p>
        <Link className="btn btn--secondary" to="/parents">{language === 'DE' ? 'Eltern öffnen' : 'Открыть раздел «Родители»'}</Link>
      </section>}
      {error && <div className="banner banner--error">{error}</div>}
      {saved && <div className="banner banner--success">{t('settings.saved')}</div>}

      <div className="panel">
        <div className="field__label">{t('settings.language')}</div>
        <div className="stack">
          {languages.map((lang) => (
            <button
              key={lang}
              type="button"
              className={`btn btn--block ${language === lang ? '' : 'btn--secondary'}`}
              onClick={() => choose(lang)}
            >
              {t(`lang.${lang}`)}
            </button>
          ))}
        </div>
      </div>

      {user?.id === NICK_AI_PILOT_TEACHER_ID && (
        <div className="panel stack">
          <div>
            <h2 style={{ marginTop: 0 }}>AI подготовка уроков</h2>
            <p className="muted" style={{ marginBottom: 0 }}>
              По умолчанию система готовит все ваши уроки на сегодня в 10:00 по времени Германии. Время можно менять.
            </p>
          </div>

          {!aiSettingsLoaded ? (
            <div className="muted">Загружаем настройки...</div>
          ) : (
            <>
              <label className="row" style={{ justifyContent: 'space-between', gap: 16 }}>
                <span>
                  <strong>Автоподготовка включена</strong>
                  <span className="muted" style={{ display: 'block', fontSize: 12 }}>
                    AI не выдаёт материалы ученикам автоматически. Сначала вы их проверяете.
                  </span>
                </span>
                <input
                  type="checkbox"
                  checked={aiPilotEnabled}
                  onChange={(event) => setAiPilotEnabled(event.target.checked)}
                />
              </label>

              <label>
                <span className="field__label">Время подготовки</span>
                <input
                  className="input"
                  type="time"
                  value={aiPreparationTime}
                  onChange={(event) => setAiPreparationTime(event.target.value || '10:00')}
                />
                <span className="muted" style={{ display: 'block', marginTop: 6, fontSize: 12 }}>
                  Europe/Berlin. После этого времени система проверяет календарь и готовит ещё не подготовленные уроки этого дня.
                </span>
              </label>

              <button className="btn btn--block" type="button" disabled={aiSettingsBusy} onClick={() => void saveAiPilotSettings()}>
                {aiSettingsBusy ? 'Сохраняем...' : 'Сохранить время AI'}
              </button>
            </>
          )}
        </div>
      )}

      {user?.role === 'STUDENT' && (
        <div className="panel stack">
          <div>
            <h2 style={{ marginTop: 0 }}>{language === 'DE' ? 'Passwort ändern' : 'Сменить пароль'}</h2>
            <p className="muted" style={{ marginBottom: 0 }}>
              {language === 'DE'
                ? 'Gib einfach ein neues Passwort ein. Das alte Passwort ist nicht nötig.'
                : 'Просто введи новый пароль. Старый пароль подтверждать не нужно.'}
            </p>
          </div>
          {passwordSaved && (
            <div className="banner banner--success">
              {language === 'DE' ? 'Passwort wurde geändert.' : 'Пароль изменён.'}
            </div>
          )}
          <input
            className="input"
            type="password"
            value={newPassword}
            minLength={6}
            maxLength={72}
            autoComplete="new-password"
            placeholder={language === 'DE' ? 'Neues Passwort' : 'Новый пароль'}
            onChange={(event) => {
              setNewPassword(event.target.value);
              setPasswordSaved(false);
            }}
          />
          <button className="btn btn--block" type="button" disabled={passwordBusy || newPassword.length < 6} onClick={changePassword}>
            {passwordBusy
              ? (language === 'DE' ? 'Wird gespeichert…' : 'Сохраняем…')
              : (language === 'DE' ? 'Passwort speichern' : 'Сохранить пароль')}
          </button>
        </div>
      )}

      {!nativeApp && user?.role !== 'PARENT' && <div className="panel stack">
        <div>
          <h2 style={{ marginTop: 0 }}>{language === 'DE' ? 'Handy-Benachrichtigungen' : 'Уведомления на телефон'}</h2>
          <p className="muted" style={{ marginBottom: 0 }}>
            {user?.role === 'TEACHER' || user?.role === 'ADMIN'
              ? (language === 'DE'
                ? 'Push-Benachrichtigung, sobald automatisch erzeugte Hausaufgaben verteilt wurden oder ein Fehler aufgetreten ist. Funktioniert auch bei geschlossenem Browser.'
                : 'Уведомления о готовой автоматической домашке и ошибках назначения. Приходят на телефон, даже когда сайт закрыт.')
              : (language === 'DE'
                ? 'Kostenlose Erinnerung an Karten und offene Hausaufgaben.'
                : 'Бесплатное напоминание о карточках и невыполненной домашке.')}
          </p>
        </div>

        {ios && !standalone && (
          <div className="banner banner--info">
            {language === 'DE'
              ? 'Auf iPhone/iPad: zuerst Teilen → Zum Home-Bildschirm. Danach Mindcrafti vom Home-Bildschirm öffnen und Benachrichtigungen aktivieren.'
              : 'На iPhone/iPad сначала нажми «Поделиться» → «На экран Домой». Потом открой Mindcrafti с домашнего экрана и включи уведомления.'}
          </div>
        )}

        {pushConfigured === false && (
          <div className="banner banner--info">
            {language === 'DE' ? 'Server-Konfiguration wird noch vorbereitet.' : 'Серверная часть push пока не активирована.'}
          </div>
        )}

        {!pushEnabled ? (
          <button className="btn btn--block" type="button" disabled={pushBusy || pushConfigured === false || (ios && !standalone)} onClick={enablePush}>
            {pushBusy ? (language === 'DE' ? 'Wird aktiviert…' : 'Включаем…') : (language === 'DE' ? 'Benachrichtigungen aktivieren' : 'Включить уведомления')}
          </button>
        ) : (
          <>
            <div className="banner banner--success">
              {language === 'DE' ? 'Benachrichtigungen sind aktiviert.' : 'Уведомления включены.'}
            </div>
            <button className="btn btn--secondary btn--block" type="button" disabled={pushBusy} onClick={testPush}>
              {language === 'DE' ? 'Test senden' : 'Отправить тест'}
            </button>
            <button className="btn btn--ghost btn--block" type="button" disabled={pushBusy} onClick={disablePush}>
              {language === 'DE' ? 'Benachrichtigungen ausschalten' : 'Выключить уведомления'}
            </button>
          </>
        )}
      </div>}

      {user?.role === 'PARENT' && <ParentNotifications />}

      <div className="panel">
        <button
          className="btn btn--ghost btn--block"
          type="button"
          onClick={() => {
            logout();
            navigate('/login');
          }}
        >
          {language === 'DE' ? 'Abmelden' : 'Выйти из аккаунта'}
        </button>
      </div>
    </div>
  );
}

function urlBase64ToArrayBuffer(base64String: string): ArrayBuffer {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const bytes = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    bytes[i] = rawData.charCodeAt(i);
  }
  return bytes.buffer;
}


function subscriptionUsesKey(subscription: PushSubscription, publicKey: string): boolean {
  const expected = new Uint8Array(urlBase64ToArrayBuffer(publicKey));
  const current = subscription.options.applicationServerKey
    ? new Uint8Array(subscription.options.applicationServerKey)
    : null;
  if (!current || current.length !== expected.length) return false;
  for (let i = 0; i < current.length; i += 1) {
    if (current[i] !== expected[i]) return false;
  }
  return true;
}
