import { useI18n } from '../../../i18n/I18nContext';
import type { RecordingProblem } from './recorder';
import type { UploadResult } from './uploader';

export type Say = (ru: string, de: string, uk: string) => string;
export function useSay(): Say {
  const { language } = useI18n();
  return (ru, de, uk) => language === 'DE' ? de : language === 'UK' ? uk : ru;
}

export const clock = (seconds: number) => {
  const pad = (value: number) => String(value).padStart(2, '0');
  const hours = Math.floor(seconds / 3600), minutes = Math.floor(seconds / 60) % 60;
  return (hours ? `${hours}:${pad(minutes)}` : String(minutes)) + ':' + pad(Math.floor(seconds) % 60);
};

export function problemText(problem: RecordingProblem, t: Say): string {
  switch (problem) {
    case 'unsupported': return t('Этот браузер не умеет записывать видео. Откройте урок в новом Chrome, Edge, Firefox или Safari.', 'Dieser Browser kann kein Video aufnehmen. Öffnen Sie den Unterricht in einem aktuellen Chrome, Edge, Firefox oder Safari.', 'Цей браузер не вміє записувати відео. Відкрийте урок у новому Chrome, Edge, Firefox або Safari.');
    case 'driveFull': return t('В Google Drive закончилось место. Освободите его, чтобы записывать дальше.', 'Der Speicher in Google Drive ist voll. Schaffen Sie Platz, um weiter aufzunehmen.', 'У Google Drive закінчилося місце. Звільніть його, щоб записувати далі.');
    case 'driveMissing': return t('Google Drive для записей не подключён. Подключите его заново в настройках.', 'Google Drive für Aufnahmen ist nicht verbunden. Verbinden Sie es in den Einstellungen neu.', 'Google Drive для записів не підключено. Підключіть його знову в налаштуваннях.');
    case 'consent': return t('Запись не началась: в уроке есть ученик без согласия на запись.', 'Keine Aufnahme: Im Unterricht ist ein Schüler ohne Einwilligung.', 'Запис не почався: на уроці є учень без згоди на запис.');
    case 'storage': return t('Google Drive не отвечает. Урок продолжается, попробуйте начать запись ещё раз.', 'Google Drive antwortet nicht. Der Unterricht läuft weiter, starten Sie die Aufnahme noch einmal.', 'Google Drive не відповідає. Урок триває, спробуйте почати запис ще раз.');
    case 'browser': return t('Браузер остановил запись. Урок продолжается, запись можно начать снова.', 'Der Browser hat die Aufnahme beendet. Der Unterricht läuft weiter, Sie können neu starten.', 'Браузер зупинив запис. Урок триває, запис можна почати знову.');
  }
}

export function resultText(result: UploadResult, t: Say): string {
  return result === 'saved' ? t('Запись сохранена в Google Drive.', 'Aufnahme in Google Drive gespeichert.', 'Запис збережено в Google Drive.')
    : result === 'partial' ? t('В Google Drive сохранена только часть записи.', 'Nur ein Teil der Aufnahme ist in Google Drive gespeichert.', 'У Google Drive збережено лише частину запису.')
      : t('Запись не сохранилась.', 'Die Aufnahme wurde nicht gespeichert.', 'Запис не зберігся.');
}
