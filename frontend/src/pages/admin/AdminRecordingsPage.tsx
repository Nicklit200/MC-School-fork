import { useCallback, useEffect, useState } from 'react';
import { recordingAdminApi, type AdminRecordings } from '../../api/lessonRecording';
import { driveReturn, driveSpace } from '../../features/online-classes/recording/RecordingSettings';
import { clock, useSay } from '../../features/online-classes/recording/recordingText';
import { useI18n } from '../../i18n/I18nContext';
import '../../features/online-classes/recording/recording.css';

const megabytes = (bytes: number) => bytes >= 1024 ** 3 ? (bytes / 1024 ** 3).toLocaleString(undefined, { maximumFractionDigits: 1 }) + ' GB'
  : Math.max(1, Math.round(bytes / 1024 ** 2)) + ' MB';

/**
 * The administrator's page "lesson recordings": the general switch, the school's Google Drive,
 * which teachers may record, and the saved videos.
 */
export function AdminRecordingsPage() {
  const t = useSay();
  const { language } = useI18n();
  const [data, setData] = useState<AdminRecordings | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [returned] = useState(driveReturn);
  const load = useCallback(() => recordingAdminApi.overview().then(value => { setData(value); setLoadFailed(false); }), []);
  useEffect(() => { load().catch(() => setLoadFailed(true)); }, [load]);
  const act = async (work: () => Promise<unknown>) => {
    setBusy(true); setFailed(false);
    try { await work(); await load(); } catch { setFailed(true); } finally { setBusy(false); }
  };
  const title = <h1>{t('Запись уроков', 'Unterricht aufnehmen', 'Запис уроків')}</h1>;
  if (!data) return <div className="stack">{title}
    {loadFailed ? <div className="banner banner--error" role="alert">{t('Не удалось загрузить страницу.', 'Die Seite konnte nicht geladen werden.', 'Не вдалося завантажити сторінку.')}</div>
      : <p className="muted" role="status">{t('Загрузка…', 'Laden…', 'Завантаження…')}</p>}</div>;
  const { drive } = data;
  const locale = language === 'DE' ? 'de-DE' : language === 'UK' ? 'uk-UA' : 'ru-RU';
  const works = data.serverEnabled && data.enabled && drive.connected;
  return <div className="stack admin-recordings">
    {title}
    {!data.serverEnabled && <div className="banner banner--info" role="status">{t('Запись пока выключена на сервере. Здесь можно всё подготовить: уроки начнут записываться только после включения на сервере.', 'Die Aufnahme ist auf dem Server noch ausgeschaltet. Hier lässt sich alles vorbereiten: Aufgenommen wird erst nach dem Einschalten auf dem Server.', 'Запис поки вимкнено на сервері. Тут можна все підготувати: уроки почнуть записуватися лише після ввімкнення на сервері.')}</div>}
    {failed && <div className="banner banner--error" role="alert">{t('Не получилось. Попробуйте ещё раз.', 'Das hat nicht geklappt. Bitte erneut versuchen.', 'Не вийшло. Спробуйте ще раз.')}</div>}

    <section className="panel recording-settings">
      <h2>{t('Общий выключатель', 'Hauptschalter', 'Загальний вимикач')}</h2>
      <label><input type="checkbox" checked={data.enabled} disabled={busy} onChange={event => void act(() => recordingAdminApi.setEnabled(event.target.checked))} />
        <span>{t('Запись уроков включена', 'Unterrichtsaufnahme eingeschaltet', 'Запис уроків увімкнено')}</span></label>
      <p>{works ? t('Записываются уроки разрешённых преподавателей, если у всех учеников в уроке отмечено согласие.', 'Aufgenommen wird der Unterricht erlaubter Lehrkräfte, wenn für alle Schüler im Unterricht die Einwilligung vermerkt ist.', 'Записуються уроки дозволених викладачів, якщо в усіх учнів на уроці позначено згоду.')
        : t('Сейчас ничего не записывается.', 'Zurzeit wird nichts aufgenommen.', 'Зараз нічого не записується.')}</p>
    </section>

    <section className="panel recording-settings">
      <h2>Google Drive</h2>
      {returned === 'connected' && drive.connected && <p role="status">{t('Google Drive подключён.', 'Google Drive ist verbunden.', 'Google Drive підключено.')}</p>}
      {returned === 'error' && !drive.connected && <p role="alert">{t('Google Drive не подключился. Попробуйте ещё раз и разрешите доступ.', 'Google Drive wurde nicht verbunden. Bitte erneut versuchen und den Zugriff erlauben.', 'Google Drive не підключився. Спробуйте ще раз і дозвольте доступ.')}</p>}
      {drive.connected ? <>
        <p><strong>{drive.account ?? 'Google Drive'}</strong>. {driveSpace(drive, t)}</p>
        {drive.full && <p role="alert">{t('Места почти не осталось: новые записи не начнутся.', 'Kaum noch Platz: Neue Aufnahmen starten nicht.', 'Місця майже не залишилося: нові записи не почнуться.')}</p>}
        <p>{t('Видео лежат в папках Mindcrafti / Recordings / преподаватель / год / месяц и видны только этому аккаунту Google. Преподаватели доступа к диску не получают.', 'Die Videos liegen in Mindcrafti / Recordings / Lehrkraft / Jahr / Monat und sind nur für dieses Google-Konto sichtbar. Lehrkräfte erhalten keinen Zugriff auf das Drive.', 'Відео лежать у папках Mindcrafti / Recordings / викладач / рік / місяць і видимі лише цьому акаунту Google. Викладачі доступу до диска не отримують.')}</p>
        <div><button type="button" className="btn btn--secondary" disabled={busy} onClick={() => {
          if (window.confirm(t('Отключить Google Drive? Сохранённые видео останутся в нём, но новые уроки записываться не будут.', 'Google Drive trennen? Gespeicherte Videos bleiben dort, aber neuer Unterricht wird nicht aufgenommen.', 'Відключити Google Drive? Збережені відео залишаться в ньому, але нові уроки не записуватимуться.'))) void act(() => recordingAdminApi.disconnectDrive());
        }}>{t('Отключить Google Drive', 'Google Drive trennen', 'Відключити Google Drive')}</button></div>
      </> : drive.configured ? <>
        <p>{t('Подключите аккаунт Google школы: все записи уроков будут сохраняться в его Google Drive. Сайт увидит только свои файлы.', 'Verbinden Sie das Google-Konto der Schule: Alle Aufnahmen werden in dessen Google Drive gespeichert. Die Seite sieht nur ihre eigenen Dateien.', 'Підключіть акаунт Google школи: усі записи уроків зберігатимуться в його Google Drive. Сайт бачитиме лише свої файли.')}</p>
        <div><button type="button" className="btn" disabled={busy} onClick={() => {
          setBusy(true); setFailed(false);
          recordingAdminApi.connectDrive().then(link => window.location.assign(link.url)).catch(() => { setFailed(true); setBusy(false); });
        }}>{t('Подключить Google Drive', 'Google Drive verbinden', 'Підключити Google Drive')}</button></div>
      </> : <p>{t('Вход через Google на сервере не настроен.', 'Die Google-Anmeldung ist auf dem Server nicht eingerichtet.', 'Вхід через Google на сервері не налаштовано.')}</p>}
    </section>

    <section className="panel recording-settings">
      <h2>{t('Преподаватели', 'Lehrkräfte', 'Викладачі')}</h2>
      <p>{t('Записываются уроки только отмеченных преподавателей. Согласие учеников каждый преподаватель отмечает у себя в настройках.', 'Aufgenommen wird nur der Unterricht der angehakten Lehrkräfte. Die Einwilligung der Schüler vermerkt jede Lehrkraft in ihren Einstellungen.', 'Записуються уроки лише позначених викладачів. Згоду учнів кожен викладач позначає у своїх налаштуваннях.')}</p>
      <ul className="recording-settings__pupils">{data.teachers.map(teacher => <li key={teacher.teacherId}>
        <label><input type="checkbox" checked={teacher.allowed} disabled={busy} onChange={event => void act(() => recordingAdminApi.setTeacher(teacher.teacherId, event.target.checked))} />
          <span>{teacher.name}</span></label></li>)}</ul>
    </section>

    <section className="panel">
      <h2>{t('Записи', 'Aufnahmen', 'Записи')}</h2>
      {drive.connected && drive.account && data.recordings.length > 0 && <p className="muted">{t(`Видео открываются в Google Drive. Войдите в Google как ${drive.account}.`, `Die Videos öffnen sich in Google Drive. Melden Sie sich bei Google als ${drive.account} an.`, `Відео відкриваються в Google Drive. Увійдіть у Google як ${drive.account}.`)}</p>}
      {data.recordings.length === 0 ? <p className="muted">{t('Записей пока нет.', 'Noch keine Aufnahmen.', 'Записів поки немає.')}</p>
        : <div className="admin-recordings__list">{data.recordings.map(item => <article key={item.id} className="admin-recordings__item">
          <div>
            <strong>{item.lessonTitle}</strong>
            <div className="muted">{item.teacherName}{item.startedAt ? ' · ' + new Date(item.startedAt).toLocaleString(locale, { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Berlin' }) : ''}
              {item.durationSeconds ? ' · ' + clock(item.durationSeconds) : ''}{item.byteSize ? ' · ' + megabytes(item.byteSize) : ''}</div>
            {item.status !== 'READY' && <div className="muted">{item.status === 'FAILED' ? t('Не сохранилась', 'Nicht gespeichert', 'Не зберігся')
              : item.status === 'ACTIVE' ? t('Идёт запись', 'Aufnahme läuft', 'Триває запис') : t('Загружается', 'Wird hochgeladen', 'Завантажується')}</div>}
            {item.incomplete && <div className="muted">{t('Конец не сохранился', 'Das Ende fehlt', 'Кінець не зберігся')}</div>}
          </div>
          <div className="admin-recordings__actions">
            {item.links && <a className="btn" href={item.links.viewUrl} target="_blank" rel="noopener noreferrer">{t('Смотреть', 'Ansehen', 'Дивитися')}</a>}
            {item.links && <a className="btn btn--secondary" href={item.links.downloadUrl} target="_blank" rel="noopener noreferrer">{t('Скачать', 'Herunterladen', 'Завантажити')}</a>}
            <button type="button" className="btn btn--secondary" disabled={busy} onClick={() => {
              if (window.confirm(t('Удалить запись навсегда, вместе с файлом в Google Drive?', 'Aufnahme samt Datei in Google Drive endgültig löschen?', 'Видалити запис назавжди, разом із файлом у Google Drive?'))) void act(() => recordingAdminApi.remove(item.id));
            }}>{t('Удалить', 'Löschen', 'Видалити')}</button>
          </div>
        </article>)}</div>}
    </section>
  </div>;
}
