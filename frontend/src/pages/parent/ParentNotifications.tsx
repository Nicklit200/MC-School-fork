import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client';
import { useI18n } from '../../i18n/I18nContext';
import './parent-dashboard.css';

type DeliveryStatus = {
  native: {registeredDevices:number;ready:boolean}|null;
};

/** True for the existing approved TestFlight shell: it launches /parent?mobileRefresh=... */
function inNativeSchoolApp() {
  try {
    if (new URLSearchParams(location.search).has('mobileRefresh'))
      sessionStorage.setItem('mindcrafti.nativeApp','yes');
    return sessionStorage.getItem('mindcrafti.nativeApp') === 'yes';
  } catch { return false; }
}

/** Parents receive notifications exclusively in the installed native app. */
export function ParentNotifications({ compact = false }: { compact?: boolean }) {
  const {language} = useI18n();
  const de = language === 'DE';
  const uk = language === 'UK';
  const [status,setStatus] = useState<DeliveryStatus|null>(null);
  const [testing,setTesting] = useState(false);
  const [result,setResult] = useState<string|null>(null);
  const nativeShell = inNativeSchoolApp();

  useEffect(() => {
    let active=true;
    const refresh=async () => {
      try {
        const native=await api.mobilePush.status();
        if(active) setStatus({native});
      } catch {
        if(active) setStatus({native:null});
      }
    };
    void refresh();
    const timer=window.setInterval(() => { void refresh(); },25000);
    window.addEventListener('focus',refresh);
    window.addEventListener('mindcrafti-push-changed',refresh);
    return () => {
      active=false;
      clearInterval(timer);
      window.removeEventListener('focus',refresh);
      window.removeEventListener('mindcrafti-push-changed',refresh);
    };
  },[]);

  const ready=Boolean(status?.native?.ready);

  async function test() {
    if(testing || !ready)return;
    setTesting(true);setResult(null);
    try {
      await api.mobilePush.test();
      setResult(de ? 'Test wurde an den Benachrichtigungsdienst gesendet. Bitte am Telefon prüfen.'
        : uk ? 'Тест прийнято службою сповіщень. Перевірте телефон.'
        : 'Тест принят службой уведомлений. Проверьте телефон.');
    } catch {
      setResult(de ? 'Test fehlgeschlagen. Prüfe die Benachrichtigungserlaubnis und starte die App erneut.'
        : uk ? 'Тест не пройшов. Перевірте дозвіл на сповіщення та знову відкрийте застосунок.'
        : 'Тест не прошёл. Проверьте разрешение уведомлений и снова откройте приложение.');
    } finally {setTesting(false);}
  }

  if(!status || (compact&&ready))return null;
  if(compact) return <div className="parent-dashboard__notice" role="status">
    <span>{de ? 'Hausaufgabenbenachrichtigungen sind noch nicht verbunden.'
      : uk ? 'Сповіщення про домашнє завдання ще не підключено.'
      : 'Уведомления о домашнем задании пока не подключены.'}</span>
    <Link to="/parent/settings">{de ? 'Einrichten':uk ? 'Налаштувати':'Настроить'}</Link>
  </div>;

  return <section className="panel stack" aria-labelledby="parent-notification-status">
    <h2 id="parent-notification-status">{de ? 'Hausaufgaben-Erinnerungen':uk ? 'Нагадування про домашнє завдання':'Напоминания о домашней работе'}</h2>
    <p className="muted">{de
      ? '19:00 - heutige Hausaufgabe noch offen. 09:00 am Folgetag - gestrige Hausaufgabe fehlt und gilt als versäumt.'
      : uk
      ? 'О 19:00 - якщо сьогоднішнє домашнє завдання ще не здано. О 09:00 наступного дня - якщо вчорашню роботу так і не здано і вона вважається пропущеною.'
      : 'В 19:00 - если сегодняшняя домашка ещё не сдана. В 09:00 следующего дня - если вчерашняя работа так и не сдана и считается пропущенной.'}
    </p>
    {ready ? <>
      <p><strong>{de ? 'Verbunden':uk ? 'Підключено':'Подключено'}</strong></p>
      <p className="muted">
        {de ? 'Mindcrafti App (iPhone/Android): ' : uk ? 'Застосунок Mindcrafti (iPhone/Android): ' : 'Приложение Mindcrafti (iPhone/Android): '}
        {status.native!.registeredDevices} {de?'Geräte':uk?'пристроїв':'устройств'}
      </p>
      <button className="btn btn--secondary" type="button" disabled={testing} onClick={() => void test()}>
        {testing ? (de?'Test wird gesendet…':uk?'Надсилаємо…':'Отправляем…')
          : (de?'Test-Push an mein Gerät':uk?'Надіслати тест на телефон':'Отправить тест на телефон')}
      </button>
      {result && <p role="status">{result}</p>}
    </> : <div className="muted" role="status">
      <p>{de?'Benachrichtigungen sind für dieses Konto noch nicht verbunden.'
        :uk?'На цьому акаунті ще немає підключеного телефона для сповіщень.'
        :'На этом аккаунте пока нет подключённого телефона для уведомлений.'}</p>
      <p>{nativeShell
        ? (de
          ? 'Öffne iOS Einstellungen > Mitteilungen > Mindcrafti und erlaube Mitteilungen. Danach die Mindcrafti App vollständig neu starten.'
          : uk
          ? 'Відкрийте «Параметри iPhone → Сповіщення → Mindcrafti» і дозвольте сповіщення. Потім повністю закрийте й знову відкрийте Mindcrafti з TestFlight.'
          : 'Откройте «Настройки iPhone → Уведомления → Mindcrafti» и разрешите уведомления. Затем полностью закройте и снова откройте Mindcrafti из TestFlight.')
        : (de
          ? 'Installieren Sie die Mindcrafti App (iPhone: TestFlight), melden Sie sich an und erlauben Sie Mitteilungen. Browser-Benachrichtigungen sind für Eltern deaktiviert.'
          : uk
          ? 'Установіть застосунок Mindcrafti (на iPhone через TestFlight), увійдіть і дозвольте сповіщення. Для батьків сповіщення в браузері вимкнено.'
          : 'Установите приложение Mindcrafti (на iPhone через TestFlight), войдите и разрешите уведомления. Для родителей браузерные уведомления отключены.')}</p>
    </div>}
  </section>;
}
