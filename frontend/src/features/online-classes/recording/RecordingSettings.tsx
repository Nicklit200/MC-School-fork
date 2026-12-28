import { useEffect, useState } from 'react';
import { recordingApi, type RecordingSettings as Settings } from '../../../api/lessonRecording';
import { useSay } from './recordingText';
import './recording.css';

const gigabytes = (bytes: number) => (bytes / 1024 ** 3).toLocaleString(undefined, { maximumFractionDigits: 1 });

/** Automatic recording on or off, in the settings and in the lesson room. Shows nothing while recording is not available. */
export function RecordingSettings({ onChange, title }: { onChange?: () => void; title?: string }) {
  const t = useSay();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    recordingApi.settings().then(value => { if (alive) setSettings(value); }).catch(() => undefined);
    return () => { alive = false; };
  }, []);
  if (!settings?.available) return null;
  const save = async (autoRecord: boolean, guardians: boolean) => {
    setBusy(true); setFailed(false);
    try { setSettings(await recordingApi.saveSettings(autoRecord, guardians)); onChange?.(); } catch { setFailed(true); } finally { setBusy(false); }
  };
  return <div className="recording-settings">
    {title && <h2>{title}</h2>}
    <label><input type="checkbox" checked={settings.guardianConsentConfirmed} disabled={busy}
      onChange={event => void save(settings.autoRecord, event.target.checked)} />
    <span>{t('Родители учеников младше 18 лет согласны на запись', 'Die Eltern minderjähriger Schüler sind mit der Aufnahme einverstanden', 'Батьки учнів молодших 18 років згодні на запис')}</span></label>
    <label><input type="checkbox" checked={settings.autoRecord} disabled={busy}
      onChange={event => void save(event.target.checked, settings.guardianConsentConfirmed)} />
    <span>{t('Записывать уроки автоматически', 'Unterricht automatisch aufnehmen', 'Записувати уроки автоматично')}</span></label>
    <p>{settings.autoRecord ? t('Запись начинается сама, когда все в уроке согласны.', 'Die Aufnahme startet von selbst, sobald alle zugestimmt haben.', 'Запис починається сам, коли всі на уроці згодні.')
      : t('Запись начинается только по кнопке «Начать запись».', 'Die Aufnahme startet nur mit „Aufnahme starten“.', 'Запис починається лише кнопкою «Почати запис».')}</p>
    {!settings.guardianConsentConfirmed && <p role="status">{t('Подтвердите согласие родителей один раз, без него запись не начнётся.', 'Bestätigen Sie einmal die Zustimmung der Eltern, sonst startet keine Aufnahme.', 'Підтвердьте згоду батьків один раз, без неї запис не почнеться.')}</p>}
    <p>{t(`Каждый ученик один раз соглашается сам. Записи хранятся ${settings.retentionDays} дн., потом удаляются.`, `Jeder Schüler stimmt einmal selbst zu. Aufnahmen werden nach ${settings.retentionDays} Tagen gelöscht.`, `Кожен учень один раз погоджується сам. Записи зберігаються ${settings.retentionDays} дн., потім видаляються.`)}
      {' '}{t('Занято', 'Belegt', 'Зайнято')}: {gigabytes(settings.usedBytes)} / {gigabytes(settings.limitBytes)} GB.</p>
    {failed && <p role="alert">{t('Не удалось сохранить. Попробуйте ещё раз.', 'Speichern fehlgeschlagen. Bitte erneut versuchen.', 'Не вдалося зберегти. Спробуйте ще раз.')}</p>}
  </div>;
}

/** The same switches as a block of the settings page, which stays away while recording is not available. */
export function RecordingSettingsPanel() {
  const t = useSay();
  return <section className="panel recording-settings-panel"><RecordingSettings title={t('Запись уроков', 'Unterricht aufnehmen', 'Запис уроків')} /></section>;
}
