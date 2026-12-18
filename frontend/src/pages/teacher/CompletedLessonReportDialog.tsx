import { useEffect, useRef, useState } from 'react';
import { onlineClassesApi, type CompletedLessonReportJob } from '../../api/onlineClasses';
import '../../styles/post-lesson-homework.css';
import './completed-lesson-report.css';

function uiIsUkrainian() {
  try { return localStorage.getItem('language') === 'UK'; } catch { return false; }
}

type Props = { eventId: string; existingClassId?:string; title: string; de: boolean; onClose: () => void };
type Recipient = { id: string; name: string };
const isActive = (job?: CompletedLessonReportJob) => job?.state === 'QUEUED' || job?.state === 'RUNNING';

function statusLabel(state: CompletedLessonReportJob['state'], de: boolean) {
  const uk = !de && uiIsUkrainian();
  return ({ QUEUED: de ? 'In Warteschlange' : uk ? 'У черзі' : 'В очереди', RUNNING: de ? 'Auswertung läuft' : uk ? 'Аналізується урок' : 'Анализируется урок',
    DONE: de ? 'Fertig' : uk ? 'Готово' : 'Готово', FAILED: de ? 'Fehlgeschlagen' : uk ? 'Помилка генерації' : 'Ошибка генерации' })[state];
}
function detailLabel(code: string, de: boolean) {
  const uk = !de && uiIsUkrainian();
  const messages: Record<string, [string, string, string]> = {
    STUDENT_GRADE_UNSET: ['Не указан класс ученика.', 'Klassenstufe fehlt.', 'Не вказано клас учня.'],
    GRADE_BOARD_NOT_FOUND: ['Не найдена карта навыков для класса.', 'Kein passender Lehrplan gefunden.', 'Не знайдено карту навичок для класу.'],
    GRADE_BOARD_AMBIGUOUS: ['Найдено несколько карт навыков; выбор неоднозначен.', 'Mehrere Lehrpläne passen.', 'Знайдено кілька карт навичок; вибір неоднозначний.'],
    NO_MATCHING_SKILLS: ['Не найдены подходящие навыки.', 'Keine passenden Lernziele gefunden.', 'Не знайдено відповідних навичок.'],
    NO_PUPIL_WORK_OR_SPEECH: ['Нет записей или реплик с подтверждённым авторством ученика.', 'Keine eindeutig zugeordneten Schülerlösungen oder Äußerungen.', 'Немає записів або реплік з підтвердженим авторством учня.'],
    ANNOTATED_PDF_NOT_SAVED: ['Не найден архивный PDF личной доски.', 'Kein archiviertes persönliches Tafel-PDF.', 'Не знайдено архівний PDF особистої дошки.'],
    NO_CONFIRMED_SKILL_EVIDENCE: ['ИИ не смог подтвердить навыки по доступным материалам.', 'Keine ausreichend belegten Beobachtungen.', 'ШІ не зміг підтвердити навички за доступними матеріалами.'],
    AI_TIMEOUT: ['Сервер ИИ не ответил вовремя.', 'Die KI hat nicht rechtzeitig geantwortet.', 'Сервер ШІ не відповів вчасно.'],
    WORKER_INTERRUPTED: ['Работа сервера прервалась. Можно запустить новый тест.', 'Der Server wurde unterbrochen. Ein neuer Test ist möglich.', 'Робота сервера перервалася. Можна запустити новий тест.'],
    ANALYSIS_FAILED: ['Не удалось завершить анализ. Можно повторить генерацию.', 'Die Auswertung ist fehlgeschlagen.', 'Не вдалося завершити аналіз. Можна повторити генерацію.'],
  };
  return messages[code]?.[de ? 1 : uk ? 2 : 0] ?? (de ? 'Keine belastbare Auswertung verfügbar.' : uk ? 'Немає надійного результату аналізу.' : 'Нет надёжного результата анализа.');
}
function resultLabel(code: string, de: boolean) {
  const uk = !de && uiIsUkrainian();
  const labels: Record<string, [string, string, string]> = {
    CORRECT: ['Верно', 'Richtig', 'Правильно'], INCORRECT: ['Ошибка', 'Fehler', 'Помилка'], PARTIAL: ['Частично верно', 'Teilweise richtig', 'Частково правильно'],
    FIRST_TRY: ['С первой попытки', 'Beim ersten Versuch', 'З першої спроби'], INDEPENDENT: ['Самостоятельно', 'Selbstständig', 'Самостійно'],
    HINTED: ['С подсказкой', 'Mit Hinweis', 'З підказкою'], AFTER_EXPLANATION: ['После объяснения', 'Nach Erklärung', 'Після пояснення'],
    NOT_YET: ['Пока не самостоятельно', 'Noch nicht selbstständig', 'Поки не самостійно'], UNKNOWN: ['Неясно', 'Unklar', 'Неясно'],
  };
  return labels[code]?.[de ? 1 : uk ? 2 : 0] ?? (de ? 'Unklar' : uk ? 'Неясно' : 'Неясно');
}

export function CompletedLessonReportDialog({ eventId, existingClassId, title, de, onClose }: Props) {
  const uk = !de && uiIsUkrainian();
  const dialog = useRef<HTMLDialogElement>(null);
  const mounted = useRef(true);
  const statusVersion = useRef(0);
  const submittingRef = useRef(false);
  const retryRequest = useRef<{ studentId: string; prompt: string; id: string } | null>(null);
  const [classId, setClassId] = useState('');
  const [recipients, setRecipients] = useState<Recipient[]>([]);
  const [studentId, setStudentId] = useState('');
  const [prompt, setPrompt] = useState('');
  const [jobs, setJobs] = useState<CompletedLessonReportJob[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [historyError, setHistoryError] = useState('');
  const [actionError, setActionError] = useState('');
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    mounted.current = true;
    const node = dialog.current;
    if (node && !node.open) node.showModal();
    return () => { mounted.current = false; statusVersion.current += 1; };
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true); setLoadError(''); setClassId(''); setRecipients([]); setStudentId('');
    void (async () => {
      try {
        const rooms = existingClassId ? [await onlineClassesApi.get(existingClassId)] : await onlineClassesApi.findByEvent(eventId);
        const ended = rooms.filter(room => room.status === 'ENDED').sort((a, b) =>
          Date.parse(b.actualEndAt || b.scheduledEndAt) - Date.parse(a.actualEndAt || a.scheduledEndAt))[0];
        if (!active) return;
        if (!ended) {
          setLoadError(de ? 'Beenden Sie zuerst die Online-Stunde.' : uk ? 'Спочатку завершіть онлайн-урок.' : 'Сначала завершите онлайн-урок.');
          return;
        }
        const pupils = await onlineClassesApi.completedLessonReportRecipients(ended.id);
        if (!active) return;
        setClassId(ended.id); setRecipients(pupils); setStudentId(pupils[0]?.id ?? '');
        if (!pupils.length) setLoadError(de ? 'Keine verfügbaren Schüler dieser Stunde.' : uk ? 'Немає доступних учнів цього уроку.' : 'Нет доступных учеников этого урока.');
      } catch {
        if (active) setLoadError(de ? 'Die Stundendaten konnten nicht geladen werden.' : uk ? 'Не вдалося завантажити дані уроку.' : 'Не удалось загрузить данные урока.');
      } finally { if (active) setLoading(false); }
    })();
    return () => { active = false; };
  }, [eventId, existingClassId, de, refresh]);

  useEffect(() => {
    let active = true;
    statusVersion.current += 1;
    setJobs([]); setSelectedId(''); setHistoryError(''); setActionError(''); setLoadingHistory(true);
    if (!classId || !studentId) { setLoadingHistory(false); return; }
    const load = () => {
      if (submittingRef.current) return;
      const version = ++statusVersion.current;
      void onlineClassesApi.completedLessonReports(classId, studentId).then(result => {
        if (!active || version !== statusVersion.current) return;
        setJobs(result); setHistoryError(''); setLoadingHistory(false);
      }).catch(() => {
        if (active && version === statusVersion.current) {
          setHistoryError(de ? 'Der Berichtsstatus konnte nicht geladen werden.' : uk ? 'Не вдалося завантажити статус звіту.' : 'Не удалось загрузить статус отчёта.');
          setLoadingHistory(false);
        }
      });
    };
    load();
    const timer = window.setInterval(load, 4000);
    return () => { active = false; statusVersion.current += 1; window.clearInterval(timer); };
  }, [classId, studentId, de]);

  const latest = jobs[0];
  const selected = jobs.find(job => job.id === selectedId) ?? latest;
  const report = selected?.report;

  const generate = async () => {
    if (!classId || !studentId || submittingRef.current || loadingHistory || isActive(latest)) return;
    submittingRef.current = true; statusVersion.current += 1;
    setSubmitting(true); setActionError('');
    try {
      const focus = prompt.trim();
      if (!retryRequest.current || retryRequest.current.studentId !== studentId || retryRequest.current.prompt !== focus)
        retryRequest.current = { studentId, prompt: focus, id: crypto.randomUUID() };
      const job = await onlineClassesApi.createCompletedLessonReport(classId, studentId, retryRequest.current.id, focus);
      retryRequest.current = null;
      if (!mounted.current) return;
      setJobs(current => [job, ...current.filter(item => item.id !== job.id)]);
      setSelectedId(job.id);
    } catch {
      if (mounted.current) setActionError(de
        ? 'Start nicht bestätigt. Prüfen Sie den Status; möglicherweise läuft bereits ein Bericht.'
        : uk
        ? 'Запуск не підтверджено. Перевірте статус: можливо, звіт уже створюється.'
        : 'Запуск не подтверждён. Проверьте статус: возможно, отчёт уже создаётся.');
    } finally {
      submittingRef.current = false;
      if (mounted.current) setSubmitting(false);
    }
  };

  const download = async () => {
    if (!selected || !report || downloading) return;
    setDownloading(true); setActionError('');
    try {
      const blob = await onlineClassesApi.completedLessonReportPdf(classId, studentId, selected.id, de, uk);
      if (!mounted.current) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = 'Mindcrafti-lesson-report.pdf';
      document.body.appendChild(a); a.click(); a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch {
      if (mounted.current) setActionError(de ? 'PDF konnte nicht heruntergeladen werden.' : uk ? 'Не вдалося завантажити PDF.' : 'Не удалось скачать PDF.');
    } finally { if (mounted.current) setDownloading(false); }
  };

  return <dialog ref={dialog} className="post-homework-island completed-lesson-report-dialog"
    aria-labelledby="completed-report-title" onCancel={event => { event.preventDefault(); onClose(); }}>
    <header className="post-homework-header">
      <span className="post-homework-book" aria-hidden="true">M</span>
      <div><h2 id="completed-report-title">{de ? 'Dokument der vergangenen Stunde' : uk ? 'Документ проведеного уроку' : 'Документ пройденного урока'}</h2>
        <p>{title}</p></div>
      <button className="teacher-icon-button completed-report-close" aria-label={de ? 'Schließen' : uk ? 'Закрити' : 'Закрыть'}
        type="button" onClick={onClose}>×</button>
    </header>
    <div className="post-homework-main">
      <h3>{de ? 'Schüler auswählen' : uk ? 'Оберіть учня' : 'Выберите ученика'}</h3>
      {loading && <p role="status" className="post-homework-hint">{de ? 'Wird geladen…' : uk ? 'Завантажуємо учасників…' : 'Загружаем участников…'}</p>}
      {loadError && <><p role="alert" className="post-homework-error">{loadError}</p>
        <button type="button" className="btn btn--secondary" onClick={() => setRefresh(x => x + 1)}>{de ? 'Aktualisieren' : uk ? 'Оновити' : 'Обновить'}</button></>}
      {recipients.length > 0 && <select className="completed-report-select" aria-label={de ? 'Schüler' : uk ? 'Учень' : 'Ученик'}
        value={studentId} disabled={submitting || downloading} onChange={event => { retryRequest.current = null; setStudentId(event.target.value); }}>
        {recipients.map(pupil => <option key={pupil.id} value={pupil.id}>{pupil.name}</option>)}
      </select>}
      <p className="post-homework-hint">{de ? 'Nur die eigene archivierte Tafel, zugeordnete Schreibspuren und Schüleräußerungen werden geprüft.' :
        uk ? 'Аналізується особистий зошит учня з його записами та транскрипція з підтвердженим авторством.' :
        'Анализируется личная тетрадь ученика с его записями и транскрипция с подтверждённым авторством.'}</p>
    </div>
    <div className="post-homework-main">
      <label htmlFor="completed-report-prompt"><h3>{de ? 'Zusätzliche Anweisungen' : uk ? 'Промпт генератора' : 'Промпт генератора'}</h3></label>
      <textarea id="completed-report-prompt" className="post-homework-textarea" value={prompt}
        maxLength={3000} disabled={submitting} onChange={event => { retryRequest.current = null; setPrompt(event.target.value); }}
        placeholder={de ? 'Prüfe, welche Aufgaben selbstständig gelöst wurden und wo Hilfe nötig war. Antworte auf Deutsch.' :
          uk ? 'Наприклад: покажи, які завдання учень розв\'язав сам, де помилився, які підказки давав учитель. Відповідай українською.' :
          'Например: покажи, какие задания ученик решил сам, где ошибся, какие подсказки давал учитель. Ответь на русском.'}/>
      <p className="post-homework-hint">{de ? 'Optional. Die Auswertung bleibt privat und ändert weder Hausaufgaben noch Lernstand.' :
        uk ? 'Можна залишити порожнім. Це тест аналізу: домашнє завдання, карта навичок і документи дошки не змінюються.' :
        'Можно оставить пустым. Это тест анализа: домашка, карта навыков и документы доски не изменяются.'}</p>
    </div>
    {historyError && <p role="alert" className="post-homework-error">{historyError}</p>}
    {loadingHistory && classId && studentId && <p role="status" className="post-homework-hint">{de ? 'Berichte werden geladen…' : uk ? 'Завантажуємо звіти…' : 'Загружаем отчёты…'}</p>}
    {latest && <div className="post-homework-main">
      <h3>{de ? 'Status und Berichte' : uk ? 'Статус і звіти' : 'Статус и отчёты'}</h3>
      <p role="status" className="completed-report-status"><strong>{statusLabel(latest.state, de)}</strong>
        {isActive(latest) && <span>{de ? 'Sie können das Fenster schließen und später zurückkehren.' : uk ? 'Вікно можна закрити й відкрити знову.' : 'Окно можно закрыть и открыть снова.'}</span>}</p>
      {jobs.length > 1 && <select className="completed-report-select" aria-label={de ? 'Berichtsversion' : uk ? 'Версія звіту' : 'Версия отчёта'}
        value={selected?.id ?? ''} onChange={event => setSelectedId(event.target.value)}>
        {jobs.map(job => <option key={job.id} value={job.id}>{new Date(job.createdAt).toLocaleString(de ? 'de-DE' : uk ? 'uk-UA' : 'ru-RU')} · {statusLabel(job.state, de)}</option>)}
      </select>}
      {selected?.state === 'FAILED' && <p role="alert" className="post-homework-error">{detailLabel(selected.failureCode ?? '', de)}</p>}
      {report && <div className="completed-report-results">
        <div className="completed-report-sources">
          <span>{de ? 'Persönliche PDFs' : uk ? 'Особисті PDF' : 'Личные PDF'}<strong>{report.archivedPdfs}</strong></span>
          <span>{de ? 'Seiten mit Schülerstift' : uk ? 'Сторінки із записами' : 'Страницы с записями'}<strong>{report.verifiedInkPages}</strong></span>
          <span>{de ? 'Schülerstimme' : uk ? 'Мовлення учня' : 'Речь ученика'}<strong>{report.verifiedSpeech ? (de ? 'Ja' : uk ? 'Є' : 'Есть') : (de ? 'Nein' : uk ? 'Немає' : 'Нет')}</strong></span>
        </div>
        {report.state !== 'READY' && <p className="post-homework-hint">{detailLabel(report.detail, de)}</p>}
        {report.observations.map(row => <article key={row.skillId} className="completed-report-observation">
          <strong>{row.skillTitle}</strong>
          <div className="completed-report-tags">
            <span>{resultLabel(row.correctness, de)}</span><span>{resultLabel(row.autonomy, de)}</span>
          </div>
          <p>{row.explanation}</p>
          <blockquote>{row.excerpt}</blockquote>
          <small>{row.origin === 'WRITING' ? (de ? 'Persönliche Tafel, Seite ' : uk ? 'Особиста дошка, сторінка ' : 'Личная доска, страница ') + row.pageNumber :
            (de ? 'Zugeordnete Schüleräußerung' : uk ? 'Репліка учня' : 'Реплика ученика')} · {de ? 'KI-Sicherheit' : uk ? 'Впевненість ШІ' : 'Уверенность ИИ'}: {row.confidence}%</small>
        </article>)}
        <button type="button" className="btn btn--secondary" disabled={downloading} onClick={() => void download()}>
          {downloading ? (de ? 'Wird geladen…' : uk ? 'Завантажуємо…' : 'Загружаем…') : (de ? 'PDF herunterladen' : uk ? 'Завантажити PDF' : 'Скачать PDF')}
        </button>
      </div>}
    </div>}
    {actionError && <p role="alert" className="post-homework-error">{actionError}</p>}
    <footer className="post-homework-footer">
      <button type="button" className="post-homework-skip" onClick={onClose}>{de ? 'Schließen' : uk ? 'Закрити' : 'Закрыть'}</button>
      <button type="button" className="post-homework-submit"
        disabled={!classId || !studentId || loading || loadingHistory || !!historyError || submitting || isActive(latest)}
        onClick={() => void generate()}>{submitting ? (de ? 'Wird gestartet…' : uk ? 'Запускаємо…' : 'Запускаем…') :
          latest ? (de ? 'Neuen Bericht erstellen' : uk ? 'Створити новий звіт' : 'Создать новый отчёт') : (de ? 'Bericht erstellen' : uk ? 'Створити документ' : 'Создать документ')}</button>
    </footer>
    <p className="post-homework-fineprint">{de ? 'Nur für Lehrkräfte. Keine Benachrichtigung an Schüler oder Eltern.' : uk ? 'Лише для вчителя. Без сповіщень учню та батькам.' : 'Только для преподавателя. Без уведомлений ученику и родителям.'}</p>
  </dialog>;
}
