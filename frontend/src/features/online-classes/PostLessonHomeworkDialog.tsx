import { useEffect, useRef, useState } from 'react';
import { onlineClassesApi, type PostLessonHomeworkJob, type PostLessonSkillReviewJob } from '../../api/onlineClasses';
import { ApiRequestError } from '../../api/client';
import { postLessonHomeworkFailureMessage, postLessonHomeworkStageMessage } from './postLessonHomeworkMessages';
import '../../styles/post-lesson-homework.css';

type Props = { classId: string; title: string; language: string; onDone: () => void };

/** Shown only after successful classroom end and board save. */
export function PostLessonHomeworkDialog({ classId, title, language, onDone }: Props) {
  const de = language === 'DE';
  const uk = language === 'UK';
  const [days, setDays] = useState(7);
  const today = berlinDay(0);
  const [startDate, setStartDate] = useState(() => berlinDay(1));
  const [schedule, setSchedule] = useState<Schedule>('daily');
  const [scheduleChosen, setScheduleChosen] = useState(false);
  const dates = scheduleDates(startDate, days, schedule);
  const [recipients, setRecipients] = useState<Array<{id: string; name: string}>>([]);
  const [selectedRecipients, setSelectedRecipients] = useState<string[]>([]);
  const [recipientsLoading, setRecipientsLoading] = useState(true);
  const [recipientsError, setRecipientsError] = useState(false);
  const [instructions, setInstructions] = useState('');
  const [skillReview, setSkillReview] = useState<PostLessonSkillReviewJob | null>(null);
  const [pending, setPending] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [failedJob, setFailedJob] = useState<PostLessonHomeworkJob | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const stream = useRef<MediaStream | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    heading.current?.focus();
    return () => {
      if (recorder.current?.state === 'recording') recorder.current.stop();
      stream.current?.getTracks().forEach(track => track.stop());
    };
  }, []);

  useEffect(() => {
    let active = true;
    setRecipientsLoading(true);
    setRecipientsError(false);
    void onlineClassesApi.postLessonHomeworkRecipients(classId).then(rows => {
      if (!active) return;
      setRecipients(rows);
      setSelectedRecipients(rows.map(row => row.id));
      setRecipientsLoading(false);
    }).catch(() => {
      if (!active) return;
      setRecipientsError(true);
      setRecipientsLoading(false);
    });
    return () => { active = false; };
  }, [classId]);

  // The server reviews each pupil's skills independently after End for all.
  // Polling is informational; it never re-triggers the analysis.
  useEffect(() => {
    let live = true;
    const refresh = () => {
      void onlineClassesApi.postLessonSkillReviewStatus(classId)
        .then(result => { if (live) setSkillReview(result); })
        .catch(() => { /* Finishing the lesson does not depend on diagnostics. */ });
    };
    refresh();
    const timer = window.setInterval(refresh, 8000);
    return () => { live = false; window.clearInterval(timer); };
  }, [classId]);

  const toggleVoice = async () => {
    setError(null);
    if (recorder.current?.state === 'recording') {
      recorder.current.stop(); setRecording(false); return;
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError(de ? 'Sprachaufnahme wird nicht unterstützt.' : uk ? 'Запис голосу не підтримується цим браузером.' : 'Запись голоса не поддерживается этим браузером.');
      return;
    }
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg'].find(t => MediaRecorder.isTypeSupported(t));
      const current = new MediaRecorder(stream.current, mimeType ? { mimeType } : undefined);
      recorder.current = current; chunks.current = [];
      current.ondataavailable = event => { if (event.data.size) chunks.current.push(event.data); };
      current.onstop = async () => {
        setRecording(false);
        stream.current?.getTracks().forEach(track => track.stop()); stream.current = null;
        const recorded = new Blob(chunks.current, { type: current.mimeType });
        if (!recorded.size) {
          setError(de ? 'Die Aufnahme ist leer. Bitte erneut versuchen.' : uk ? 'Запис порожній. Спробуйте ще раз.' : 'Запись пустая. Попробуйте ещё раз.');
          return;
        }
        if (recorded.size > 5_000_000) {
          setError(de ? 'Die Aufnahme ist zu lang. Bitte kürzer sprechen.' : uk ? 'Запис занадто довгий. Скажіть коротше.' : 'Запись слишком длинная. Скажите короче.');
          return;
        }
        const extension = current.mimeType.includes('mp4') ? 'mp4' : current.mimeType.includes('ogg') ? 'ogg' : 'webm';
        setTranscribing(true);
        try {
          const text = await onlineClassesApi.transcribePostLessonHomework(
            classId, new File([recorded], 'instruction.' + extension, { type: current.mimeType }));
          setInstructions(previous => [previous.trim(), text.trim()].filter(Boolean).join('\n'));
        } catch (err) {
          if (err instanceof ApiRequestError && err.status === 413) {
            setError(de ? 'Die Aufnahme ist zu groß.' : uk ? 'Запис занадто великий. Спробуйте коротше.' : 'Запись слишком большая. Попробуйте короче.');
          } else if (err instanceof ApiRequestError && err.status === 503) {
            setError(de ? 'Die Spracherkennung ist gerade nicht konfiguriert.' : uk ? 'Сервіс розпізнавання голосу ще не налаштовано.' : 'Сервис распознавания голоса пока не настроен.');
          } else if (err instanceof ApiRequestError && err.status === 422) {
            setError(de ? 'Keine Sprache erkannt. Bitte deutlicher sprechen.' : uk ? 'Не вдалося почути мовлення. Спробуйте ще раз.' : 'Не удалось услышать речь. Попробуйте ещё раз.');
          } else {
            setError(de ? 'Spracherkennung fehlgeschlagen. Bitte erneut versuchen oder schreiben.' :
              uk ? 'Не вдалося розпізнати голос. Спробуйте ще раз або напишіть вказівку.' : 'Не удалось распознать голос. Попробуйте ещё раз или напишите указание.');
          }
        } finally { setTranscribing(false); }
      };
      current.start(); setRecording(true);
    } catch {
      stream.current?.getTracks().forEach(track => track.stop());
      setError(de ? 'Mikrofonzugriff nicht möglich.' : uk ? 'Не вдалося отримати доступ до мікрофона.' : 'Не удалось получить доступ к микрофону.');
    }
  };

  // "через день" or "две в день" in the instructions set the schedule, until it is picked by hand.
  useEffect(() => {
    if (scheduleChosen) return;
    const found = scheduleFromText(instructions);
    if (found) setSchedule(found);
  }, [instructions, scheduleChosen]);

  const submit = async () => {
    if (pending || recording || transcribing || recipientsLoading || recipientsError || selectedRecipients.length === 0) return;
    setPending(true); setError(null);
    try {
      const result = failedJob
        ? await onlineClassesApi.retryPostLessonHomework(classId)
        : await onlineClassesApi.postLessonHomework(classId, days, instructions, selectedRecipients, startDate,
          schedule === 'daily' ? undefined : dates);
      if (result.state === 'FAILED') {
        setFailedJob(result);
        setError(postLessonHomeworkFailureMessage(result.failureCode, de, uk));
      } else if (result.state === 'QUEUED' || result.state === 'RUNNING' || result.state === 'PUBLISHED') {
        onDone();
      } else {
        setError(de ? 'Der Server hat keinen Erstellungsauftrag bestätigt. Bitte erneut versuchen.' :
          uk ? 'Сервер не підтвердив запуск створення домашнього завдання. Повторіть спробу.' : 'Сервер не подтвердил запуск создания домашки. Повторите попытку.');
      }
    } catch (err) {
      if (err instanceof ApiRequestError && err.status === 503) {
        setError(de ? 'Die automatische Erstellung ist derzeit nicht konfiguriert. Bitte die Schulverwaltung informieren.' :
          uk ? 'Автоматичну генерацію ще не налаштовано на сервері. Зверніться до адміністратора школи.' : 'Автоматическая генерация пока не настроена на сервере. Обратитесь к администратору школы.');
      } else if (err instanceof ApiRequestError && err.status === 409) {
        setError(de ? 'Für diesen Unterricht gibt es bereits einen Auftrag oder noch keine gespeicherten Unterrichtsdaten.' :
          uk ? 'Для цього уроку вже є завдання або ще немає збережених даних уроку.' : 'Для этого урока уже есть задание или пока нет сохранённых данных урока.');
      } else {
        setError(de ? 'Hausaufgabe konnte nicht gestartet werden. Bitte erneut versuchen.' :
          uk ? 'Не вдалося запустити домашнє завдання. Перевірте підключення та повторіть.' : 'Не удалось запустить домашку. Проверьте подключение и повторите.');
      }
    } finally { setPending(false); }
  };

  return (
    <div className="post-homework-backdrop">
      <section role="dialog" aria-modal="true" aria-labelledby="post-homework-title" className="post-homework-island">
        <header className="post-homework-header">
          <span className="post-homework-book" aria-hidden="true">M</span>
          <div>
            <h2 ref={heading} tabIndex={-1} id="post-homework-title">
              {de ? 'Hausaufgaben' : uk ? 'Домашнє завдання' : 'Домашнее задание'}
            </h2>
            <p>{title} · {de ? 'Nach Unterrichtsende' : uk ? 'Після завершення уроку' : 'После завершения урока'}</p>
          </div>
        </header>
        <div className="post-homework-main" role="status" aria-live="polite">
          <h3>{de ? 'Lernfortschritt' : uk ? 'Карта навичок' : 'Карта навыков'}</h3>
          <p className="post-homework-hint">{!skillReview || skillReview.state === 'NONE'
            ? (de ? 'Die Analyse wird nach Unterrichtsende automatisch gestartet.'
              : uk ? 'Після уроку сервер автоматично аналізує навички кожного учня.' : 'После урока сервер автоматически анализирует навыки каждого ученика.')
            : skillReview.state === 'QUEUED' || skillReview.state === 'RUNNING'
              ? (de ? `Analyse läuft: ${skillReview.processedStudents ?? 0} von ${skillReview.totalStudents ?? 0} Schülern.`
                : uk ? `Аналізуємо записи й транскрипцію: ${skillReview.processedStudents ?? 0} з ${skillReview.totalStudents ?? 0} учнів.` : `Анализируем записи и транскрипцию: ${skillReview.processedStudents ?? 0} из ${skillReview.totalStudents ?? 0} учеников.`)
              : skillReview.state === 'DONE' || skillReview.state === 'PARTIAL'
                ? (de
                  ? `Fertig: ${skillReview.processedStudents ?? 0} Schüler. Evidenzen: ${skillReview.students?.reduce((sum, pupil) => sum + pupil.observations, 0) ?? 0}.`
                  : uk ? `Оброблено: ${skillReview.processedStudents ?? 0} учнів. Підтверджених спостережень: ${skillReview.students?.reduce((sum, pupil) => sum + pupil.observations, 0) ?? 0}, змін відсотків: ${skillReview.students?.reduce((sum, pupil) => sum + pupil.masteryUpdates, 0) ?? 0}.` : `Обработано: ${skillReview.processedStudents ?? 0} учеников. Подтверждённых наблюдений: ${skillReview.students?.reduce((sum, pupil) => sum + pupil.observations, 0) ?? 0}, изменений процентов: ${skillReview.students?.reduce((sum, pupil) => sum + pupil.masteryUpdates, 0) ?? 0}.`)
                : (de ? 'Die automatische Überprüfung ist fehlgeschlagen. Bereits gespeicherte Daten bleiben erhalten.'
                    : uk ? 'Автоматична перевірка не завершилася. Збережені результати не втрачено.' : 'Автоматическая проверка не завершилась. Сохранённые результаты не потеряны.')}
          </p>
          <p className="post-homework-hint">{de
            ? 'Nur nachweisbare Leistungen ändern die Fähigkeitskarte. Unklare Aufgaben werden nicht bewertet.'
            : uk ? 'Лише підтверджені розв’язки змінюють навички. Незрозумілі або непройдені завдання не зараховуються.' : 'Только подтверждённые решения изменяют навыки. Неясные или непройденные задания не засчитываются.'}</p>
        </div>
        <div className="post-homework-main">
          <h3>{de ? 'Wie viele Hausaufgaben?' : uk ? 'Скільки домашніх завдань задати?' : 'Сколько домашек задать?'}</h3>
          <div className="post-homework-days" role="group" aria-label={de ? 'Anzahl der Tage' : uk ? 'Кількість днів' : 'Количество дней'}>
            {Array.from({ length: MAX_PIECES }, (_, index) => index + 1).map(number => (
              <button key={number} type="button"
                className={'post-homework-day' + (number <= days ? ' is-selected' : '')}
                aria-pressed={number === days} disabled={pending || Boolean(failedJob)} onClick={() => setDays(number)}>
                {number}
              </button>
            ))}
          </div>
          <label className="post-homework-hint post-homework-start">
            <span>{de ? 'Erster Tag' : uk ? 'З якого дня' : 'С какого дня'}</span>
            <input type="date" value={startDate} min={today} disabled={pending || Boolean(failedJob)}
              onChange={event => { if (event.target.value) setStartDate(event.target.value); }} />
          </label>
          <div className="post-homework-days post-homework-schedule" role="group" aria-label={de ? 'Rhythmus' : uk ? 'Розклад' : 'Расписание'}>
            {SCHEDULES.map(([value, ru, german, ukr]) => <button key={value} type="button"
              className={'post-homework-day' + (schedule === value ? ' is-selected' : '')} aria-pressed={schedule === value}
              disabled={pending || Boolean(failedJob)} onClick={() => { setSchedule(value); setScheduleChosen(true); }}>
              {de ? german : uk ? ukr : ru}
            </button>)}
          </div>
          <p className="post-homework-hint">{(de ? 'Termine: ' : uk ? 'Дати: ' : 'Даты: ') + datesLabel(dates, de, uk)}</p>
          <p className="post-homework-hint">
            {de ? days + ' Hausaufgaben. Alle Schülerinnen und Schüler erhalten eigene Aufgaben.' :
              uk ? 'Вибрано ' + days + ' ' + (days % 10 === 1 && days % 100 !== 11 ? 'домашнє завдання' : [2, 3, 4].includes(days % 10) && ![12, 13, 14].includes(days % 100) ? 'домашні завдання' : 'домашніх завдань') + '. Для кожного учня створюється персональне домашнє завдання.' :
              'Выбрано ' + days + ' ' + (days % 10 === 1 && days !== 11 ? 'домашка' : [2, 3, 4].includes(days % 10) && ![12, 13, 14].includes(days) ? 'домашки' : 'домашек') + '. Для каждого ученика создаётся персональная домашка.'}
          </p>
        </div>
        <div className="post-homework-main">
          <h3>{de ? 'Wer bekommt Hausaufgaben?' : uk ? 'Кому задати домашнє завдання?' : 'Кому задать домашку?'}</h3>
          <p className="post-homework-hint">{de ? 'Alle sind vorausgewählt. Entfernen Sie den Haken, um jemanden auszunehmen.' :
            uk ? 'За замовчуванням вибрано всіх учасників. Зніміть позначку з тих, кому не потрібно задавати.' : 'По умолчанию выбраны все участники. Снимите галочку с тех, кому не нужно задавать.'}</p>
          {recipientsLoading && <p role="status">{uk ? 'Завантажуємо учасників…' : 'Загружаем участников…'}</p>}
          {recipientsError && <p role="alert" className="post-homework-error">
            {de ? 'Teilnehmer konnten nicht geladen werden. Bitte das Fenster erneut öffnen.' :
              uk ? 'Не вдалося перевірити учасників. Закрийте й відкрийте вікно знову.' : 'Не удалось проверить участников. Закройте и откройте окно заново.'}
          </p>}
          {!recipientsLoading && !recipientsError && recipients.length === 0 && <p role="alert">
            {de ? 'Keine Teilnehmer in dieser Stunde.' : uk ? 'У цьому уроці немає учасників.' : 'В этом уроке нет участников.'}
          </p>}
          {!recipientsLoading && !recipientsError && recipients.map(student => (
            <label key={student.id} className="post-homework-hint"
              style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '5px 0' }}>
              <input type="checkbox" checked={selectedRecipients.includes(student.id)}
                disabled={pending || Boolean(failedJob)} onChange={event => {
                  setSelectedRecipients(previous => event.target.checked
                    ? [...previous, student.id] : previous.filter(id => id !== student.id));
                }} />
              {student.name}
            </label>
          ))}
          {!recipientsLoading && !recipientsError && recipients.length > 0 && selectedRecipients.length === 0 &&
            <p role="alert" className="post-homework-error">
              {de ? 'Bitte mindestens einen Schüler auswählen.' : uk ? 'Виберіть хоча б одного учня.' : 'Выберите хотя бы одного ученика.'}
            </p>}
        </div>
        <div className="post-homework-main">
          <h3>{de ? 'Zusätzliche Anweisungen' : uk ? 'Додаткові вказівки вчителя' : 'Дополнительные указания преподавателя'}</h3>
          <textarea className="post-homework-textarea" value={instructions}
            maxLength={3000} onChange={event => setInstructions(event.target.value)}
            placeholder={de ? 'Zum Beispiel: Melissa war heute nicht dabei, ihr nichts aufgeben. Vitalina soll Brüche und Terme üben.' :
              uk ? 'Наприклад: Мелісси сьогодні не було, їй не задавай. Віталіні повторити Brüche і Terme перед контрольною.' : 'Например: Мелиссы сегодня не было, ей не задавай. Виталине повторить Brüche и Terme перед контрольной.'}
            disabled={pending || recording || transcribing || Boolean(failedJob)} />
          <button type="button" className={'post-homework-voice' + (recording ? ' is-recording' : '')}
            onClick={() => void toggleVoice()} disabled={pending || transcribing || Boolean(failedJob)}>
            <span aria-hidden="true">{recording ? '■' : '●'}</span>
            {recording ? (de ? 'Aufnahme stoppen' : uk ? 'Зупинити запис' : 'Остановить запись') :
              transcribing ? (de ? 'Wird erkannt...' : uk ? 'Розпізнаємо голос...' : 'Распознаём голос...') :
              (de ? 'Sprachanweisung aufnehmen' : uk ? 'Записати голосову вказівку' : 'Записать голосовое указание')}
          </button>
          {recording && <p className="post-homework-voice-note" role="status">
            {de ? 'Aufnahme läuft. Erneut drücken, um zu beenden.' : uk ? 'Іде запис. Натисніть ще раз, щоб завершити.' : 'Идёт запись. Нажмите ещё раз, чтобы закончить.'}
          </p>}
        </div>
        {error && <p className="post-homework-error" role="alert">{error}</p>}
        {failedJob && postLessonHomeworkStageMessage(failedJob, de, uk) && <p className="post-homework-hint">
          {postLessonHomeworkStageMessage(failedJob, de, uk)}
        </p>}
        {failedJob && <p className="post-homework-hint">
          {de ? 'Der erneute Versuch verwendet die gespeicherten Tage und Anweisungen.' :
            uk ? 'Повторний запуск використовує збережені дні та вказівки.' : 'Повторный запуск использует сохранённые дни и указания.'}
        </p>}
        <footer className="post-homework-footer">
          <button type="button" className="post-homework-skip" onClick={onDone} disabled={pending || transcribing}>
            {failedJob ? (de ? 'Schließen' : uk ? 'Закрити' : 'Закрыть') : (de ? 'Überspringen' : uk ? 'Пропустити' : 'Пропустить')}
          </button>
          <button type="button" className="post-homework-submit" disabled={pending || transcribing || recording || recipientsLoading || recipientsError || selectedRecipients.length === 0}
            onClick={() => void submit()}>
            {pending ? (de ? 'Wird gestartet…' : uk ? 'Запускаємо…' : 'Запускаем…') :
              failedJob ? (de ? 'Erstellung erneut versuchen' : uk ? 'Повторити створення' : 'Повторить создание') :
                (de ? 'Hausaufgaben im Hintergrund zuweisen' : uk ? 'Задати домашнє завдання' : 'Задать домашнее задание')}
          </button>
        </footer>
        <p className="post-homework-fineprint">{de ?
          'Nach dem Start können Sie die Seite schließen. Die Schule erstellt und verteilt geprüfte PDFs automatisch.' :
          uk ? 'Після запуску можна закрити сайт. Школа створить, перевірить і призначить PDF автоматично на сервері.' : 'После запуска можно закрыть сайт. Школа создаст, проверит и назначит PDF автоматически на сервере.'}</p>
      </section>
    </div>
  );
}

/** YYYY-MM-DD in school time, offset by whole days from today. */
function berlinDay(offset: number): string {
  const day = new Date(Date.now() + offset * 86_400_000);
  return new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'Europe/Berlin' }).format(day);
}

const MAX_PIECES = 14;
type Schedule = 'daily' | 'alternate' | 'twice';
const SCHEDULES: Array<[Schedule, string, string, string]> = [
  ['daily', 'каждый день', 'jeden Tag', 'щодня'], ['alternate', 'через день', 'jeden 2. Tag', 'через день'], ['twice', '2 в день', '2 pro Tag', '2 рази на день'],
];

/** The date of every homework piece, in order. */
export function scheduleDates(start: string, count: number, schedule: Schedule): string[] {
  const base = new Date(`${start}T12:00:00Z`);
  return Array.from({ length: count }, (_, index) => {
    const offset = schedule === 'alternate' ? index * 2 : schedule === 'twice' ? Math.floor(index / 2) : index;
    return new Date(base.getTime() + offset * 86_400_000).toISOString().slice(0, 10);
  });
}

/** A rhythm named in the teacher's words, if any. */
export function scheduleFromText(text: string): Schedule | null {
  const value = text.toLowerCase();
  if (/(дв[ае]|2|два)\s*(раза|домашк[а-яё]*|задани[а-яё]*)?\s*в\s*день|двічі\s+на\s+день|(два|2)\s*рази\s+на\s+день|zweimal\s+(am|pro|täglich)|2\s*(mal\s*)?pro\s*tag/.test(value)) return 'twice';
  if (/через\s+день|каждый\s+второй\s+день|кожного\s+другого\s+дня|jeden\s+(zweiten|2\.)\s+tag/.test(value)) return 'alternate';
  if (/каждый\s+день|ежедневно|щодня|кожного\s+дня|кожен\s+день|jeden\s+tag|täglich/.test(value)) return 'daily';
  return null;
}

function datesLabel(dates: readonly string[], de: boolean, uk = false): string {
  const counts = new Map<string, number>();
  dates.forEach(date => counts.set(date, (counts.get(date) ?? 0) + 1));
  return [...counts].map(([date, count]) => new Date(`${date}T12:00:00Z`)
    .toLocaleDateString(de ? 'de-DE' : uk ? 'uk-UA' : 'ru-RU', { day: 'numeric', month: 'short', timeZone: 'UTC' }) + (count > 1 ? ` ×${count}` : '')).join(', ');
}
