import { useEffect, useState } from 'react';
import { recordingApi, type RecordingDrive, type RecordingSettings as Settings } from '../../../api/lessonRecording';
import { useSay, type Say } from './recordingText';
import './recording.css';

const gigabytes = (bytes: number) => (bytes / 1024 ** 3).toLocaleString(undefined, { maximumFractionDigits: 1 });

/** Used and free room of a Drive, as its owner sees it. */
export function driveSpace(drive: RecordingDrive, t: Say): string {
  if (drive.usedBytes == null) return t('Не удалось узнать, сколько места занято.', 'Der belegte Speicher ließ sich nicht abfragen.', 'Не вдалося дізнатися, скільки місця зайнято.');
  if (drive.limitBytes == null) return t(`Занято ${gigabytes(drive.usedBytes)} ГБ, места без ограничения.`, `${gigabytes(drive.usedBytes)} GB belegt, ohne Begrenzung.`, `Зайнято ${gigabytes(drive.usedBytes)} ГБ, місця без обмеження.`);
  const free = gigabytes(Math.max(0, drive.limitBytes - drive.usedBytes));
  return t(`Занято ${gigabytes(drive.usedBytes)} из ${gigabytes(drive.limitBytes)} ГБ, свободно ${free} ГБ.`, `${gigabytes(drive.usedBytes)} von ${gigabytes(drive.limitBytes)} GB belegt, ${free} GB frei.`, `Зайнято ${gigabytes(drive.usedBytes)} з ${gigabytes(drive.limitBytes)} ГБ, вільно ${free} ГБ.`);
}

/** Google sent the person back to this page after they connected, or did not connect, a Drive. */
export function driveReturn(): 'connected' | 'error' | null {
  const answer = new URLSearchParams(window.location.search).get('recordingDrive');
  return answer === 'connected' || answer === 'error' ? answer : null;
}

/**
 * A teacher's part of lesson recording: the Drive (where it is the teacher's own), whether lessons
 * are recorded by themselves, and which pupils have agreed. Shows nothing while the server keeps
 * recording switched off.
 */
export function RecordingSettings({ title }: { title: string }) {
  const t = useSay();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [returned] = useState(driveReturn);
  useEffect(() => {
    let alive = true;
    recordingApi.settings().then(value => { if (alive) setSettings(value); }).catch(() => undefined);
    return () => { alive = false; };
  }, []);
  if (!settings?.serverEnabled) return null;
  const act = async (work: () => Promise<Settings | void>) => {
    setBusy(true); setFailed(false);
    try { setSettings(await work() ?? await recordingApi.settings()); } catch { setFailed(true); } finally { setBusy(false); }
  };
  const { drive } = settings;
  return <div className="recording-settings">
    <h2>{title}</h2>
    {settings.ownDrive ? <>
      {returned === 'connected' && drive.connected && <p role="status">{t('Google Drive подключён.', 'Google Drive ist verbunden.', 'Google Drive підключено.')}</p>}
      {returned === 'error' && !drive.connected && <p role="alert">{t('Google Drive не подключился. Попробуйте ещё раз и разрешите доступ.', 'Google Drive wurde nicht verbunden. Bitte erneut versuchen und den Zugriff erlauben.', 'Google Drive не підключився. Спробуйте ще раз і дозвольте доступ.')}</p>}
      {drive.connected ? <>
        <p><strong>Google Drive{drive.account ? ': ' + drive.account : ''}</strong>. {driveSpace(drive, t)}</p>
        <p>{t('Видео сохраняются в вашем Google Drive, в папке «Lesson recordings», и занимают ваше место. Сайт видит только свои файлы.', 'Videos liegen in Ihrem Google Drive im Ordner „Lesson recordings“ und belegen Ihren Speicher. Die Seite sieht nur ihre eigenen Dateien.', 'Відео зберігаються у вашому Google Drive, у папці «Lesson recordings», і займають ваше місце. Сайт бачить лише свої файли.')}</p>
        <div><button type="button" className="btn btn--secondary" disabled={busy} onClick={() => {
          if (window.confirm(t('Отключить Google Drive? Уже сохранённые видео останутся в нём.', 'Google Drive trennen? Gespeicherte Videos bleiben dort.', 'Відключити Google Drive? Уже збережені відео залишаться в ньому.'))) void act(() => recordingApi.disconnectDrive());
        }}>{t('Отключить Google Drive', 'Google Drive trennen', 'Відключити Google Drive')}</button></div>
      </> : drive.configured ? <>
        <p>{t('Чтобы записывать уроки, подключите свой Google Drive: видео будут сохраняться в нём.', 'Verbinden Sie Ihr Google Drive, um Unterricht aufzunehmen: Die Videos werden dort gespeichert.', 'Щоб записувати уроки, підключіть свій Google Drive: відео зберігатимуться в ньому.')}</p>
        <div><button type="button" className="btn" disabled={busy} onClick={() => {
          setBusy(true); setFailed(false);
          recordingApi.connectDrive().then(link => window.location.assign(link.url)).catch(() => { setFailed(true); setBusy(false); });
        }}>{t('Подключить Google Drive', 'Google Drive verbinden', 'Підключити Google Drive')}</button></div>
      </> : <p>{t('Подключение Google Drive пока не настроено.', 'Die Verbindung zu Google Drive ist noch nicht eingerichtet.', 'Підключення Google Drive ще не налаштовано.')}</p>}
      <label><input type="checkbox" checked={settings.allowed} disabled={busy || !drive.connected}
        onChange={event => void act(() => recordingApi.saveSettings({ allowed: event.target.checked }))} />
      <span>{t('Записывать мои уроки', 'Meinen Unterricht aufnehmen', 'Записувати мої уроки')}</span></label>
    </> : <p role="status">{!settings.switchedOn || !settings.allowed
      ? t('Запись ваших уроков пока не разрешена администратором.', 'Die Aufnahme Ihres Unterrichts ist von der Verwaltung noch nicht erlaubt.', 'Запис ваших уроків поки не дозволено адміністратором.')
      : !drive.connected ? t('Запись разрешена, но Google Drive школы ещё не подключён.', 'Die Aufnahme ist erlaubt, aber das Google Drive der Schule ist noch nicht verbunden.', 'Запис дозволено, але Google Drive школи ще не підключено.')
        : t('Запись ваших уроков разрешена. Видео сохраняются в Google Drive школы.', 'Die Aufnahme Ihres Unterrichts ist erlaubt. Die Videos liegen im Google Drive der Schule.', 'Запис ваших уроків дозволено. Відео зберігаються в Google Drive школи.')}</p>}
    {drive.connected && drive.full && <p role="alert">{t('В Google Drive почти не осталось места: новые записи не начнутся.', 'In Google Drive ist kaum noch Platz: Neue Aufnahmen starten nicht.', 'У Google Drive майже не залишилося місця: нові записи не почнуться.')}</p>}
    {settings.allowed && <>
      <label><input type="checkbox" checked={settings.autoRecord} disabled={busy}
        onChange={event => void act(() => recordingApi.saveSettings({ autoRecord: event.target.checked }))} />
      <span>{t('Начинать запись автоматически', 'Aufnahme automatisch starten', 'Починати запис автоматично')}</span></label>
      <p>{settings.autoRecord ? t('Запись начинается сама, когда в урок входит ученик и у всех в уроке есть согласие.', 'Die Aufnahme startet von selbst, sobald ein Schüler da ist und alle im Unterricht eingewilligt haben.', 'Запис починається сам, коли на урок заходить учень і всі на уроці дали згоду.')
        : t('Запись начинается только по кнопке «Начать запись».', 'Die Aufnahme startet nur mit „Aufnahme starten“.', 'Запис починається лише кнопкою «Почати запис».')}</p>
      <h3>{t('Согласие учеников', 'Einwilligung der Schüler', 'Згода учнів')}</h3>
      <p>{t('Отметьте ученика, когда он и его родители согласились на запись. Урок записывается, только если согласие есть у всех, кто в уроке.', 'Haken Sie einen Schüler an, wenn er und seine Eltern der Aufnahme zugestimmt haben. Aufgenommen wird nur, wenn alle im Unterricht eingewilligt haben.', 'Позначте учня, коли він і його батьки погодилися на запис. Урок записується, лише якщо згода є в усіх, хто на уроці.')}</p>
      {settings.pupils.length === 0 ? <p>{t('Учеников пока нет.', 'Noch keine Schüler.', 'Учнів поки немає.')}</p>
        : <ul className="recording-settings__pupils">{settings.pupils.map(pupil => <li key={pupil.studentId}>
          <label><input type="checkbox" checked={pupil.allowed} disabled={busy}
            onChange={event => void act(() => recordingApi.setPupil(pupil.studentId, event.target.checked))} />
          <span>{pupil.name}</span></label></li>)}</ul>}
    </>}
    {failed && <p role="alert">{t('Не получилось. Попробуйте ещё раз.', 'Das hat nicht geklappt. Bitte erneut versuchen.', 'Не вийшло. Спробуйте ще раз.')}</p>}
  </div>;
}

/** The same as a block of the settings page, which stays away while recording is switched off on the server. */
export function RecordingSettingsPanel() {
  const t = useSay();
  return <section className="panel recording-settings-panel"><RecordingSettings title={t('Запись уроков', 'Unterricht aufnehmen', 'Запис уроків')} /></section>;
}
