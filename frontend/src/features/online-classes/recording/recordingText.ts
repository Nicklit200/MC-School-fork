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
    case 'consent': return t('Запись не началась: не все ученики согласились.', 'Die Aufnahme hat nicht begonnen: Es haben noch nicht alle zugestimmt.', 'Запис не почався: не всі учні погодилися.');
    case 'guardian': return t('Сначала подтвердите согласие родителей в настройках записи.', 'Bestätigen Sie zuerst die Zustimmung der Eltern in den Aufnahme-Einstellungen.', 'Спершу підтвердьте згоду батьків у налаштуваннях запису.');
    case 'teacherLimit': return t('Место для записей закончилось. Удалите старые записи, чтобы записывать дальше.', 'Der Speicher für Aufnahmen ist voll. Löschen Sie alte Aufnahmen, um weiter aufzunehmen.', 'Місце для записів закінчилося. Видаліть старі записи, щоб записувати далі.');
    case 'platformLimit': return t('Хранилище записей сейчас заполнено. Попробуйте позже.', 'Der Aufnahme-Speicher ist gerade voll. Versuchen Sie es später.', 'Сховище записів зараз заповнене. Спробуйте пізніше.');
    case 'storage': return t('Хранилище записей не отвечает. Урок продолжается, попробуйте начать запись ещё раз.', 'Der Aufnahme-Speicher antwortet nicht. Der Unterricht läuft weiter, starten Sie die Aufnahme noch einmal.', 'Сховище записів не відповідає. Урок триває, спробуйте почати запис ще раз.');
    case 'browser': return t('Браузер остановил запись. Урок продолжается, запись можно начать снова.', 'Der Browser hat die Aufnahme beendet. Der Unterricht läuft weiter, Sie können neu starten.', 'Браузер зупинив запис. Урок триває, запис можна почати знову.');
  }
}

export function resultText(result: UploadResult, t: Say): string {
  return result === 'saved' ? t('Запись сохранена. Она на странице урока.', 'Aufnahme gespeichert. Sie liegt auf der Seite der Stunde.', 'Запис збережено. Він на сторінці уроку.')
    : result === 'partial' ? t('Сохранена только часть записи. Она появится на странице урока.', 'Nur ein Teil der Aufnahme ist gespeichert. Er erscheint auf der Seite der Stunde.', 'Збережено лише частину запису. Вона з\'явиться на сторінці уроку.')
      : t('Запись не сохранилась.', 'Die Aufnahme wurde nicht gespeichert.', 'Запис не зберігся.');
}
