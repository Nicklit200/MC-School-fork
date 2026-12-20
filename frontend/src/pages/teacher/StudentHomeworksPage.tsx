import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { api } from '../../api/client';
import type { GroupLesson, Homework, StudentLessonHistoryItem, StudentListItem } from '../../api/types';
import { useI18n } from '../../i18n/I18nContext';
import { toErrorMessage } from '../../lib/errors';
import { getSchoolDateString, homeworkHistoryText, resolveHomeworkHistoryStatus } from '../../lib/homeworkHistory';
import { buildStudentCalendarLessons } from '../../lib/studentCalendar';
import { HomeworkHistoryCalendar } from '../../components/HomeworkHistoryCalendar';
import { useProductMode } from '../../product/productMode';
import { GoogleDrivePdfPicker } from './GoogleDrivePdfPicker';
import { GoogleDriveMultiPdfPicker } from './GoogleDriveMultiPdfPicker';

export function StudentHomeworksPage() {
  const { studentId = '' } = useParams();
  // In the base service this page is gone: homework is created and seen on the pupil's own page.
  const service = useProductMode() === 'STUNDO';
  if (service) return <Navigate to={`/students/${studentId}`} replace />;
  return <StudentHomeworksContent key={studentId} studentId={studentId} />;
}

function StudentHomeworksContent({ studentId }: { studentId: string }) {
  const { language, t } = useI18n();
  const service = useProductMode() === 'STUNDO';
  // The pupil page's "create homework" button lands here with the form already open.
  const openCreate = new URLSearchParams(window.location.search).get('create') === '1';
  const [student, setStudent] = useState<StudentListItem | null>(null);
  const [homeworks, setHomeworks] = useState<Homework[]>([]);
  const [lessons, setLessons] = useState<GroupLesson[]>([]);
  const [lessonHistory, setLessonHistory] = useState<StudentLessonHistoryItem[]>([]);
  const [lessonsLoading, setLessonsLoading] = useState(true);
  const [lessonsError, setLessonsError] = useState<string | null>(null);
  const [startDate, setStartDate] = useState(() => getSchoolDateString());
  const [daysCount, setDaysCount] = useState(1);
  const [pdfFiles, setPdfFiles] = useState<Array<File | null>>([null]);
  const [creating, setCreating] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Homework | null>(null);
  const [deleting, setDeleting] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!openMenuId) return;
    const onOutsidePointer = (event: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) setOpenMenuId(null);
    };
    const onEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpenMenuId(null);
    };
    document.addEventListener('pointerdown', onOutsidePointer);
    document.addEventListener('keydown', onEscape);
    return () => {
      document.removeEventListener('pointerdown', onOutsidePointer);
      document.removeEventListener('keydown', onEscape);
    };
  }, [openMenuId]);

  useEffect(() => {
    if (!pendingDelete || deleting) return;
    const onEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPendingDelete(null);
    };
    document.addEventListener('keydown', onEscape);
    return () => document.removeEventListener('keydown', onEscape);
  }, [pendingDelete, deleting]);

  async function reload() {
    const [studentPayload, homeworkPayload] = await Promise.all([
      api.students.get(studentId),
      api.homeworks.listForStudent(studentId),
    ]);
    setStudent(studentPayload);
    setHomeworks(homeworkPayload);
    setLoading(false);
  }

  useEffect(() => {
    reload().catch((e) => {
      setError(toErrorMessage(e, t));
      setLoading(false);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studentId]);

  useEffect(() => {
    let cancelled = false;
    let inFlight = false;
    setLessons([]);
    setLessonHistory([]);
    setLessonsLoading(true);
    setLessonsError(null);
    async function loadLessons() {
      if (inFlight) return;
      inFlight = true;
      const [schedule, history] = await Promise.allSettled([
        api.lessons.savedGroupLessons(), api.students.lessonHistory(studentId),
      ]);
      inFlight = false;
      if (cancelled) return;
      if (schedule.status === 'fulfilled') setLessons(schedule.value);
      if (history.status === 'fulfilled') setLessonHistory(history.value);
      setLessonsError(schedule.status === 'rejected' || history.status === 'rejected'
        ? language === 'DE'
          ? 'Ein Teil der Unterrichtsdaten konnte nicht geladen werden. Bitte aktualisiere die Seite.'
          : language === 'UK' ? 'Не вдалося завантажити частину уроків. Оновіть сторінку, щоб повторити.' : 'Не удалось загрузить часть уроков. Обновите страницу, чтобы повторить.'
        : null);
      setLessonsLoading(false);
    }
    void loadLessons();
    const onFocus = () => { void loadLessons(); };
    window.addEventListener('focus', onFocus);
    return () => { cancelled = true; window.removeEventListener('focus', onFocus); };
  }, [studentId, language]);

  const calendarLessons = useMemo(
    () => buildStudentCalendarLessons(lessons, lessonHistory, studentId),
    [lessons, lessonHistory, studentId],
  );

  const worksheetHomeworks = useMemo(
    () => homeworks
      .filter((homework) => homework.hasWorksheet)
      .sort((a, b) => b.startDate.localeCompare(a.startDate) || (b.createdAt ?? '').localeCompare(a.createdAt ?? '')),
    [homeworks],
  );

  const plannedDates = useMemo(
    () => Array.from({ length: daysCount }, (_, index) => addDays(startDate, index)),
    [startDate, daysCount],
  );

  const allFilesSelected = pdfFiles.length === daysCount && pdfFiles.every((file) => file !== null);

  function changeDaysCount(value: number) {
    const next = Math.max(1, Math.min(31, value || 1));
    setDaysCount(next);
    setPdfFiles((current) => Array.from({ length: next }, (_, index) => current[index] ?? null));
  }

  function setPdfForDay(index: number, file: File | null) {
    setPdfFiles((current) => current.map((existing, currentIndex) => currentIndex === index ? file : existing));
  }

  function applyPdfBatch(files: File[]) {
    if (files.length === 0) return;
    const nextDays = Math.max(daysCount, Math.min(31, files.length));
    setDaysCount(nextDays);
    setPdfFiles((current) => Array.from(
      { length: nextDays },
      (_, index) => files[index] ?? current[index] ?? null,
    ));
  }

  function removePdf(index: number) {
    setPdfForDay(index, null);
    const input = document.getElementById(`homework-pdf-${index}`) as HTMLInputElement | null;
    if (input) input.value = '';
  }

  function movePdf(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= pdfFiles.length) return;
    setPdfFiles((current) => {
      const next = [...current];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  async function deleteHomework() {
    if (!pendingDelete || deleting) return;
    const homeworkId = pendingDelete.id;
    setDeleting(true);
    setError(null);
    setMessage(null);
    try {
      await api.homeworks.remove(homeworkId);
      await reload();
      setPendingDelete(null);
      setMessage(language === 'DE' ? 'Hausaufgabe wurde gelöscht.' : language === 'UK' ? 'Домашнє завдання видалено.' : 'Домашнее задание удалено.');
    } catch (e) {
      setError(toErrorMessage(e, t));
    } finally {
      setDeleting(false);
    }
  }

  async function createHomework(event: FormEvent) {
    event.preventDefault();
    if (!allFilesSelected || creating) return;
    setCreating(true);
    setError(null);
    setMessage(null);
    try {
      for (let index = 0; index < pdfFiles.length; index += 1) {
        const file = pdfFiles[index];
        if (!file) continue;
        await api.homeworks.createPdf(studentId, plannedDates[index], file);
      }
      setPdfFiles(Array.from({ length: daysCount }, () => null));
      await reload();
      setMessage(language === 'DE'
        ? `${daysCount} Hausaufgaben wurden erstellt.`
        : language === 'UK' ? `Створено домашніх завдань: ${daysCount}, по одному PDF на кожен день.` : `Создано ${daysCount} домашних работ: по одному PDF на каждый день.`);
    } catch (e) {
      setError(toErrorMessage(e, t));
    } finally {
      setCreating(false);
    }
  }

  return (
    <div>
      {/* In the base service this sits inside the pupil's page, which already has the name and the way back. */}
      {!service && <p><Link to="/students" className="muted">← {t('common.back')}</Link></p>}
      {!service && <h1>{language === 'DE' ? 'Unterricht und Hausaufgaben' : language === 'UK' ? 'Уроки й домашка' : 'Уроки и домашка'}{student ? ` · ${student.fullName}` : ''}</h1>}
      {error && <div className="banner banner--error">{error}</div>}
      {message && <div className="banner banner--success">{message}</div>}

      <details className="panel student-calendar-create" open={openCreate || undefined}>
        <summary>{language === 'DE' ? 'Hausaufgabe erstellen' : language === 'UK' ? 'Створити домашку' : 'Создать домашку'}</summary>
        <form className="stack" onSubmit={createHomework}>
          <div className="row" style={{ alignItems: 'end', gap: 12, flexWrap: 'wrap' }}>
            <label className="field" style={{ margin: 0, flex: '1 1 220px' }}>
              <span className="field__label">{language === 'DE' ? 'Erster Tag' : language === 'UK' ? 'Перший день' : 'Первый день'}</span>
              <input className="input" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} disabled={creating} required />
            </label>
            <label className="field" style={{ margin: 0, flex: '0 1 180px' }}>
              <span className="field__label">{language === 'DE' ? 'Anzahl Tage' : language === 'UK' ? 'На скільки днів' : 'На сколько дней'}</span>
              <input className="input" type="number" min={1} max={31} value={daysCount} onChange={(e) => changeDaysCount(Number(e.target.value))} disabled={creating} required />
            </label>
          </div>

          <div className="panel" style={{ padding: 12, margin: 0 }}>
            <strong>{language === 'DE' ? 'PDF für jeden Tag' : language === 'UK' ? 'PDF на кожен день' : 'PDF на каждый день'}</strong>
            <p className="muted" style={{ marginTop: 6, marginBottom: 12, fontSize: 13 }}>
              {language === 'DE'
                ? 'Jede Zeile gehört zu einem Datum. Dateien können ersetzt, gelöscht oder nach oben/unten verschoben werden.'
                : language === 'UK' ? 'Кожен рядок прив’язаний до своєї дати. Файл можна замінити, видалити або пересунути вище/нижче на іншу дату.' : 'Каждая строка привязана к своей дате. Файл можно заменить, удалить или передвинуть выше/ниже на другую дату.'}
            </p>
            {!service && <div className="panel" style={{ padding: 12, margin: '0 0 12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
              <div style={{ flex: '1 1 360px' }}>
                <strong>{language === 'DE' ? 'Mehrere Tage schnell ausfüllen' : language === 'UK' ? 'Швидко заповнити кілька днів' : 'Быстро заполнить несколько дней'}</strong>
                <p className="muted" style={{ margin: '5px 0 0', fontSize: 13 }}>
                  {language === 'DE'
                    ? 'Wähle mehrere PDFs in Google Drive in der gewünschten Reihenfolge. Die Reihenfolge wird Tag 1, Tag 2 usw. zugeordnet.'
                    : language === 'UK' ? 'Виберіть кілька PDF у Google Drive в потрібному порядку. Перший файл стане Днем 1, другий Днем 2 і так далі.' : 'Выберите несколько PDF в Google Drive в нужном порядке. Первый файл станет Днём 1, второй — Днём 2 и так далее.'}
                </p>
              </div>
              <GoogleDriveMultiPdfPicker disabled={creating} maxFiles={31} buttonLabel={language === 'DE' ? 'Mehrere PDFs aus Google Drive' : language === 'UK' ? 'Вибрати кілька PDF з Google Drive' : 'Выбрать несколько PDF из Google Drive'} onSelect={applyPdfBatch} />
            </div>}

            <div style={{ display: 'grid', gap: 12 }}>
              {plannedDates.map((date, index) => {
                const file = pdfFiles[index];
                return (
                  <div key={`${date}-${index}`} className="panel" style={{ padding: 12, margin: 0, border: '1px solid var(--border-color, var(--teacher-border, #ddd))' }}>
                    <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                      <div><strong>{language === 'DE' ? `Tag ${index + 1}` : language === 'UK' ? `День ${index + 1}` : `День ${index + 1}`}</strong><div className="muted">{formatDate(date, language)}</div></div>
                      {file && (
                        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                          <button type="button" className="btn btn--secondary" disabled={creating || index === 0} onClick={() => movePdf(index, -1)} title={language === 'DE' ? 'Eine Position nach oben' : language === 'UK' ? 'Перенести на попередню дату' : 'Перенести на предыдущую дату'}>↑</button>
                          <button type="button" className="btn btn--secondary" disabled={creating || index === daysCount - 1} onClick={() => movePdf(index, 1)} title={language === 'DE' ? 'Eine Position nach unten' : language === 'UK' ? 'Перенести на наступну дату' : 'Перенести на следующую дату'}>↓</button>
                          <button type="button" className="btn btn--danger" disabled={creating} onClick={() => removePdf(index)}>{language === 'DE' ? 'Löschen' : language === 'UK' ? 'Видалити' : 'Удалить'}</button>
                        </div>
                      )}
                    </div>
                    <div className="row" style={{ alignItems: 'end', gap: 10, flexWrap: 'wrap', marginTop: 10 }}>
                      <label className="field" style={{ margin: 0, flex: '1 1 360px' }}>
                        <span className="field__label">{file ? (language === 'DE' ? 'PDF vom Computer ersetzen' : language === 'UK' ? 'Замінити PDF з комп’ютера' : 'Заменить PDF с компьютера') : (language === 'DE' ? 'PDF vom Computer auswählen' : language === 'UK' ? 'Вибрати PDF з комп’ютера' : 'Выбрать PDF с компьютера')}</span>
                        <input id={`homework-pdf-${index}`} className="input" type="file" accept="application/pdf,.pdf" disabled={creating} onChange={(event) => setPdfForDay(index, event.target.files?.[0] ?? null)} />
                      </label>
                      <div style={{ paddingBottom: 1 }}><GoogleDrivePdfPicker disabled={creating} onSelect={(driveFile) => setPdfForDay(index, driveFile)} /></div>
                    </div>
                    <div style={{ marginTop: 8, overflowWrap: 'anywhere' }}>
                      {file ? <span><strong>{file.name}</strong> <span className="pill pill--learned">PDF ✓</span></span> : <span className="muted">{language === 'DE' ? 'Noch keine Datei' : language === 'UK' ? 'Файл ще не вибрано' : 'Файл пока не выбран'}</span>}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {!allFilesSelected && <div className="banner banner--info">{service ? (language === 'DE' ? `Bitte für alle ${daysCount} Tage eine PDF auswählen.` : language === 'UK' ? `Потрібно вибрати PDF для кожного з днів (${daysCount}).` : `Нужно выбрать PDF для каждого из ${daysCount} дней.`) : language === 'DE' ? `Bitte für alle ${daysCount} Tage eine PDF vom Computer oder aus Google Drive auswählen.` : language === 'UK' ? `Потрібно вибрати PDF для кожного з днів (${daysCount}): з комп'ютера або з Google Drive.` : `Нужно выбрать PDF для каждого из ${daysCount} дней — с компьютера или из Google Drive.`}</div>}
          <button className="btn" type="submit" disabled={!allFilesSelected || creating} style={{ minWidth: 220, alignSelf: 'flex-start' }}>
            {creating ? (language === 'DE' ? 'Wird erstellt…' : language === 'UK' ? 'Створюємо домашки…' : 'Создаём домашки…') : (language === 'DE' ? `${daysCount} Hausaufgaben erstellen` : language === 'UK' ? `Створити на ${daysCount} дн.` : `Создать на ${daysCount} дн.`)}
          </button>
        </form>
      </details>

      <h2>{language === 'DE' ? 'Kalender' : language === 'UK' ? 'Календар занять і домашок' : 'Календарь занятий и домашки'}</h2>
      {/* One calendar from the first moment: while the data loads it is empty and pulses, and a day picked meanwhile stays picked. */}
      <div className={loading ? 'mc-skeleton-busy mc-skeleton-busy--live' : undefined} aria-busy={loading || undefined}>{(
        <HomeworkHistoryCalendar key={studentId} homeworks={worksheetHomeworks} language={language}
          lessons={calendarLessons} lessonsLoading={lessonsLoading} lessonsError={lessonsError}
          onSelectionChange={() => setOpenMenuId(null)} renderHomework={(homework) => {
            const status = resolveHomeworkHistoryStatus(homework);
            const detailUrl = `/teacher/students/${studentId}/homeworks/${homework.id}`;
            const menuOpen = openMenuId === homework.id;
            return (
              <div key={homework.id} className="history-row homework-history-row">
                <span className="homework-history-date">{formatDate(homework.startDate, language)}</span>
                <Link className="homework-history-file" to={`${detailUrl}?section=preview`}>
                  <strong className="homework-history-name">
                    {homework.worksheetFilename ?? (language === 'DE' ? 'PDF-Hausaufgabe' : language === 'UK' ? 'Домашка в PDF' : 'Домашка в PDF')}
                  </strong>
                  {homework.worksheetPageCount && (
                    <span className="muted homework-history-pages"> · {homework.worksheetPageCount} {language === 'DE' ? 'Seiten' : language === 'UK' ? 'стор.' : 'стр.'}</span>
                  )}
                </Link>
                <span className={`pill homework-history-status homework-history-status--${status.toLowerCase()}`}>
                  {homeworkHistoryText(status, language)}
                </span>
                <div className="homework-history-actions" ref={menuOpen ? menuRef : undefined}>
                  <button type="button" className="homework-history-menu-button"
                    aria-label={language === 'DE' ? `Aktionen für Hausaufgabe vom ${formatDate(homework.startDate, language)}` : language === 'UK' ? `Дії з домашкою за ${formatDate(homework.startDate, language)}` : `Действия с домашкой за ${formatDate(homework.startDate, language)}`}
                    title={language === 'DE' ? 'Hausaufgaben-Aktionen' : language === 'UK' ? 'Дії з домашкою' : 'Действия с домашкой'}
                    aria-haspopup="menu" aria-expanded={menuOpen} aria-controls={menuOpen ? `homework-actions-${homework.id}` : undefined}
                    onClick={() => setOpenMenuId(current => current === homework.id ? null : homework.id)}>
                    <span aria-hidden="true">•••</span>
                  </button>
                  {menuOpen && (
                    <div className="homework-history-menu" id={`homework-actions-${homework.id}`} role="menu">
                      <Link role="menuitem" to={`${detailUrl}?section=preview`} onClick={() => setOpenMenuId(null)}>
                        {language === 'DE' ? 'Ansehen' : language === 'UK' ? 'Переглянути' : 'Посмотреть'}
                      </Link>
                      <Link role="menuitem" to={`${detailUrl}?section=edit`} onClick={() => setOpenMenuId(null)}>
                        {language === 'DE' ? 'Bearbeiten' : language === 'UK' ? 'Редагувати' : 'Редактировать'}
                      </Link>
                      <button role="menuitem" type="button" className="homework-history-delete-action"
                        onClick={() => { setOpenMenuId(null); setPendingDelete(homework); }}>
                        {language === 'DE' ? 'Löschen' : language === 'UK' ? 'Видалити' : 'Удалить'}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          }} />
      )}</div>

      {pendingDelete && (
        <div className="homework-history-dialog-backdrop"
          onMouseDown={event => {
            if (!deleting && event.target === event.currentTarget) setPendingDelete(null);
          }}>
          <section className="panel homework-history-dialog" role="alertdialog" aria-modal="true"
            aria-labelledby="homework-delete-title" aria-describedby="homework-delete-description">
            <h2 id="homework-delete-title">{language === 'DE' ? 'Hausaufgabe löschen?' : language === 'UK' ? 'Видалити домашнє завдання?' : 'Удалить домашнее задание?'}</h2>
            <p id="homework-delete-description">
              {language === 'DE'
                ? `Die Hausaufgabe vom ${formatDate(pendingDelete.startDate, language)} wird dauerhaft gelöscht. Auch eine bereits abgegebene Lösung kann verloren gehen.`
                : language === 'UK' ? `Домашку за ${formatDate(pendingDelete.startDate, language)} буде видалено без можливості відновлення. Якщо учень уже здав роботу, його відповідь теж буде видалено.` : `Домашка за ${formatDate(pendingDelete.startDate, language)} будет удалена без возможности восстановления. Если ученик уже сдал работу, его ответ тоже будет удалён.`}
            </p>
            <p className="muted homework-history-delete-name">{pendingDelete.worksheetFilename}</p>
            <div className="homework-history-dialog-actions">
              <button type="button" className="btn btn--secondary" autoFocus disabled={deleting}
                onClick={() => setPendingDelete(null)}>
                {language === 'DE' ? 'Abbrechen' : language === 'UK' ? 'Скасувати' : 'Отмена'}
              </button>
              <button type="button" className="btn homework-history-delete-confirm" disabled={deleting}
                onClick={() => { void deleteHomework(); }}>
                {deleting ? (language === 'DE' ? 'Wird gelöscht…' : language === 'UK' ? 'Видаляємо…' : 'Удаляем…') : (language === 'DE' ? 'Endgültig löschen' : language === 'UK' ? 'Видалити' : 'Удалить')}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

function addDays(dateString: string, days: number) {
  const [year, month, day] = dateString.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  date.setDate(date.getDate() + days);
  return localDateString(date);
}

function localDateString(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatDate(date: string, language: 'DE' | 'RU' | 'UK') {
  return new Intl.DateTimeFormat(language === 'DE' ? 'de-DE' : language === 'UK' ? 'uk-UA' : 'ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(`${date}T00:00:00`));
}
