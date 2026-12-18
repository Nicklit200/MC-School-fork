import { useLessonPdf } from './useLessonPdf';
import { TeacherIcon } from '../../components/TeacherIcon';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { lessonPreparationApi, type PersonalWorkbooks } from '../../api/lessonPreparation';
import { useI18n } from '../../i18n/I18nContext';
import { api } from '../../api/client';
import type { GroupLesson, StudentListItem } from '../../api/types';
import { RemoveLessonParticipantButton } from './RemoveLessonParticipantButton';
import { useWorkbookProgress, WorkbookProgressLine } from './WorkbookProgress';

/** The server decides which teacher has access to the personal worksheet pilot. */
export function PersonalWorkbooksPanel({ eventId, lesson, lessons = [], students = [], onChanged, addRequest, compact = false, fixedRoster }: {
  eventId: string;
  /** Rows of the lesson page's workbooks table instead of one card per pupil. */
  compact?: boolean;
  fixedRoster?: Array<{ studentId: string; studentName: string }>;
  lesson?: GroupLesson | null;
  lessons?: GroupLesson[];
  students?: StudentListItem[];
  onChanged?: () => Promise<void>;
  /**
   * When given, adding a pupil lives in a dialog that the page opens by raising
   * this number (its "more" menu), instead of the inline controls.
   */
  addRequest?: number;
}) {
  const { language } = useI18n();
  const de = language === 'DE';
  const uk = language === 'UK';
  const pdf = useLessonPdf(eventId, de);
  const [data, setData] = useState<{ eventId: string; value: PersonalWorkbooks } | null>(null);
  const [roster, setRoster] = useState<Array<{ studentId: string; studentName: string }>>([]);
  const [rosterLoaded, setRosterLoaded] = useState(false);
  const [newStudentId, setNewStudentId] = useState('');
  const [moveStudentId, setMoveStudentId] = useState('');
  const [targetEventId, setTargetEventId] = useState('');
  const addDialog = useRef<HTMLDialogElement>(null);
  const lastAddRequest = useRef(addRequest);
  const addInDialog = addRequest !== undefined;
  const [editingRoster, setEditingRoster] = useState(false);
  const [rosterError, setRosterError] = useState<string | null>(null);
  const editable = !fixedRoster && Boolean(lesson?.startsAt && Date.parse(lesson.startsAt) > Date.now());
  const roomOpen = !fixedRoster && (lesson?.onlineClassStatus === 'LOBBY_OPEN' || lesson?.onlineClassStatus === 'LIVE');
  const canAddParticipant = editable || roomOpen;
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const currentEvent = useRef(eventId);
  currentEvent.current = eventId;
  const generation = useRef(0);
  const busyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!lesson) return;
    if (fixedRoster) { setRoster(fixedRoster); setRosterLoaded(true); setRosterError(null); return; }
    let cancelled = false;
    setRosterLoaded(false);
    setRosterError(null);
    void api.lessons.participants(eventId).then(items => {
      if (!cancelled) { setRoster(items); setRosterLoaded(true); }
    }).catch(() => {
      if (!cancelled) setRosterError(de ? 'Teilnehmer konnten nicht geladen werden.' : uk ? 'Не вдалося завантажити учасників уроку.' : 'Не удалось загрузить участников урока.');
    });
    return () => { cancelled = true; };
  }, [eventId, lesson?.eventId, de, fixedRoster]);

  // Live generator progress in each pupil's row (lesson page only).
  const progress = useWorkbookProgress(eventId, compact, () => {
    void lessonPreparationApi.personalWorkbooks(eventId).then(value => setData({ eventId, value })).catch(() => undefined);
  });

  async function refreshParticipants() {
    const [updatedRoster, workbooks] = await Promise.all([
      api.lessons.participants(eventId),
      lessonPreparationApi.personalWorkbooks(eventId),
    ]);
    setRoster(updatedRoster);
    setData({ eventId, value: workbooks });
    await onChanged?.();
  }

  async function editParticipants(operation: () => Promise<unknown>, allowOpenRoom = false): Promise<boolean> {
    if (editingRoster || (!editable && !(allowOpenRoom && roomOpen))) return false;
    setEditingRoster(true);
    setRosterError(null);
    try {
      await operation();
      await refreshParticipants();
      setNewStudentId('');
      setMoveStudentId('');
      setTargetEventId('');
      return true;
    } catch {
      setRosterError(de
        ? 'Änderung nicht gespeichert. Prüfen Sie, ob die Stunde bereits begonnen hat.'
        : uk ? 'Не вдалося змінити склад уроку. Можливо, заняття вже почалося.' : 'Не удалось изменить состав урока. Возможно, занятие уже началось.');
      return false;
    } finally {
      setEditingRoster(false);
    }
  }

  useEffect(() => {
    generation.current++;
    let cancelled = false;
    setError(null);
    setNotice(null);
    setBusy(null);
    busyRef.current = null;
    void lessonPreparationApi.personalWorkbooks(eventId).then(value => {
      if (!cancelled) setData({ eventId, value });
    }).catch(() => { if (!cancelled && fixedRoster) setError(de ? 'Arbeitshefte konnten nicht geladen werden.' : uk ? 'Не вдалося завантажити особисті зошити. Оновіть сторінку.' : 'Не удалось загрузить личные тетради. Обновите страницу.'); });
    return () => { cancelled = true; generation.current++; };
  }, [eventId, fixedRoster, de]);

  useEffect(() => {
    if (addRequest === lastAddRequest.current) return;
    lastAddRequest.current = addRequest;
    addDialog.current?.showModal();
  }, [addRequest]);

  const value = data?.eventId === eventId ? data.value : null;
  if (!value?.enabled && !lesson) return null;
  const chosen = new Set(roster.map(item => item.studentId));
  const available = students.filter(item => item.status === 'ACTIVE' && !chosen.has(item.id));
  const transferTargets = lessons.filter(item => item.eventId !== eventId
    && item.startsAt && Date.parse(item.startsAt) > Date.now());

  async function upload(studentId: string, file: File, kind: 'workbook' | 'answers' = 'workbook') {
    if (busyRef.current) return;
    const epoch = generation.current;
    const current = () => currentEvent.current === eventId && generation.current === epoch;
    setError(null);
    setNotice(null);
    if (!file.name.toLowerCase().endsWith('.pdf') || !file.size || file.size > 25 * 1024 * 1024) {
      setError(de ? 'Bitte eine PDF-Datei zwischen 1 Byte und 25 MB auswählen.' : uk ? 'Виберіть непорожній PDF розміром до 25 МБ.' : 'Выберите непустой PDF размером до 25 МБ.');
      return;
    }
    busyRef.current = `${studentId}:${kind}`;
    setBusy(busyRef.current);
    try {
      if (kind === 'answers') {
        const saved = await lessonPreparationApi.uploadPersonalAnswers(eventId, studentId, file);
        if (!current()) return;
        if (!saved.hasAnswers || saved.studentId !== studentId) throw new Error(de ? 'Die Speicherung wurde nicht bestätigt.' : uk ? 'Сервер не підтвердив збереження розв\'язків.' : 'Сервер не подтвердил сохранение решений.');
        setData(previous => previous?.eventId === eventId ? {
          eventId, value: { ...previous.value, students: previous.value.students.map(row => row.studentId === studentId
            ? { ...row, hasAnswers: saved.hasAnswers, answersFilename: saved.answersFilename, answersVersion: saved.version } : row) },
        } : previous);
        setNotice(de ? 'Persönliche Lösungen gespeichert. Nur für die Lehrkraft sichtbar.' : uk ? 'Персональні розв\'язки збережено. Їх бачить лише вчитель.' : 'Персональные решения сохранены. Они видны только преподавателю.');
        return;
      }
      const saved = await lessonPreparationApi.uploadPersonalWorkbook(eventId, studentId, file);
      if (!current()) return;
      if (!saved.hasWorkbook || saved.studentId !== studentId) throw new Error(de ? 'Die Speicherung wurde nicht bestätigt.' : uk ? 'Сервер не підтвердив збереження аркуша.' : 'Сервер не подтвердил сохранение листа.');
      setData(current => current?.eventId === eventId ? {
        eventId, value: { ...current.value, students: current.value.students.map(row => row.studentId === studentId ? {
          ...row, ...saved, hasAnswers: saved.hasAnswers ?? row.hasAnswers,
          answersFilename: saved.answersFilename === undefined ? row.answersFilename : saved.answersFilename,
          answersVersion: saved.answersVersion ?? row.answersVersion,
        } : row) },
      } : current);
      setNotice(de ? `Arbeitsblatt für ${saved.studentName} gespeichert.` : uk ? `Аркуш для ${saved.studentName} збережено.` : `Лист для ${saved.studentName} сохранён.`);
      window.dispatchEvent(new Event('mc-workbook-updated'));
    } catch (failure) {
      if (current()) setError(failure instanceof Error ? failure.message : (de ? 'Upload fehlgeschlagen.' : uk ? 'Не вдалося завантажити PDF.' : 'Не удалось загрузить PDF.'));
    } finally {
      if (current()) { busyRef.current = null; setBusy(null); }
    }
  }

  async function open(studentId: string, kind: 'workbook' | 'answers' = 'workbook') {
    const epoch = generation.current;
    setError(null);
    if (pdf.open(signal => lessonPreparationApi.preview(eventId,
      kind === 'answers' ? 'personal-answers' : 'personal-workbooks', signal, studentId))) return;
    // Open the tab during the click so that browsers do not block the PDF after fetching.
    const tab = window.open('about:blank', '_blank');
    if (tab) tab.opener = null;
    try {
      const url = kind === 'answers' ? await lessonPreparationApi.personalAnswersUrl(eventId, studentId)
        : await lessonPreparationApi.personalWorkbookUrl(eventId, studentId);
      if (currentEvent.current !== eventId || generation.current !== epoch || !tab) {
        URL.revokeObjectURL(url);
        tab?.close();
        if (!tab) throw new Error(de ? 'Bitte Pop-ups für die PDF-Vorschau erlauben.' : uk ? 'Дозвольте відкриття нової вкладки для перегляду PDF.' : 'Разрешите открытие новой вкладки для просмотра PDF.');
        return;
      }
      tab.location.href = url;
      window.setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (failure) {
      tab?.close();
      if (currentEvent.current === eventId && generation.current === epoch) setError(failure instanceof Error ? failure.message : (de ? 'PDF konnte nicht geöffnet werden.' : uk ? 'Не вдалося відкрити PDF.' : 'Не удалось открыть PDF.'));
    }
  }


  // One cell per pupil: open the workbook or put another PDF in its place. Answers are generated, not shown here.
  const cell = (student: { studentId: string; studentName: string; hasWorkbook?: boolean; hasAnswers?: boolean; filename?: string | null; answersFilename?: string | null }) =>
    <div role="cell"><div className="workbooks-file">
      {student.hasWorkbook ? <button type="button" className="btn btn--secondary" title={student.filename || undefined} disabled={busy !== null}
        onClick={() => void open(student.studentId, 'workbook')}>{de ? 'Öffnen' : uk ? 'Відкрити' : 'Открыть'}</button>
        : progress.rows[student.studentId] && ['QUEUED', 'RUNNING', 'FAILED', 'SKIPPED'].includes(progress.rows[student.studentId].state)
          ? <WorkbookProgressLine row={progress.rows[student.studentId]} de={de} />
          : <span className="workbooks-none">{de ? 'keine Datei' : uk ? 'немає файлу' : 'нет файла'}</span>}
    </div></div>;

  // ⋯ at the end of a pupil's row: replace the PDF, or take the pupil out of this lesson only.
  const rowMenu = (student: { studentId: string; studentName: string; hasWorkbook?: boolean }, canRemove: boolean, withFile: boolean) =>
    <RowMenu de={de} uk={uk} label={student.studentName}>
      {close => <>
        {withFile && <label role="menuitem" className={busy !== null ? 'is-disabled' : undefined}>
          {student.hasWorkbook ? (de ? 'Dokument ersetzen' : uk ? 'Замінити документ' : 'Заменить документ') : (de ? 'Dokument hinzufügen' : uk ? 'Додати документ' : 'Добавить документ')}
          <input type="file" accept="application/pdf,.pdf" hidden disabled={busy !== null}
            aria-label={`${de ? 'Arbeitsblatt für' : uk ? 'Аркуш для' : 'Лист для'} ${student.studentName}`}
            onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; close(); if (file) void upload(student.studentId, file, 'workbook'); }} />
        </label>}
        {canRemove && <RemoveLessonParticipantButton asMenuItem studentName={student.studentName} de={de} disabled={editingRoster || busy !== null}
          onRemove={() => editParticipants(() => api.lessons.removeParticipant(eventId, student.studentId))}/>}
      </>}
    </RowMenu>;


  return <section className={compact ? 'workspace-personal workspace-personal--rows' : 'workspace-personal'} aria-label={de ? 'Persönliche Arbeitshefte' : uk ? 'Особисті робочі зошити' : 'Личные рабочие тетради'}>
    {pdf.viewer}
    {lesson && !compact && <div style={{ display: 'grid', gap: 10, padding: '12px 0 18px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, justifyContent: 'space-between', flexWrap: 'wrap' }}>
        <div>
          <h2 style={{ margin: '0 0 4px', fontSize: 18 }}>
            {de ? 'Schüler in dieser Stunde' : uk ? 'Учні цього уроку' : 'Ученики этого урока'}
          </h2>
          <p className="muted" style={{ margin: 0, fontSize: 13 }}>
            {fixedRoster ? (de ? 'Die Teilnehmer dieser Vertretung werden von der Verwaltung festgelegt.' : uk ? 'Склад заміни визначає адміністратор.' : 'Состав замены определяет администратор.') : de ? 'Änderungen betreffen nur diese Stunde, nicht die feste Gruppe oder andere Termine.'
              : uk ? 'Зміни стосуються лише цього уроку, а не постійної групи та інших занять.' : 'Изменения касаются только этого урока, не постоянной группы и других занятий.'}
          </p>
        </div>
        {!addInDialog && canAddParticipant && rosterLoaded && <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <select className="input" value={newStudentId} aria-label={de ? 'Schüler auswählen' : uk ? 'Вибрати учня для додавання' : 'Выбрать ученика для добавления'}
            disabled={editingRoster} onChange={event => setNewStudentId(event.target.value)}>
            <option value="">{de ? 'Schüler auswählen…' : uk ? 'Вибрати учня…' : 'Выбрать ученика…'}</option>
            {available.map(student => <option key={student.id} value={student.id}>{student.fullName}</option>)}
          </select>
          <button type="button" className="btn" disabled={editingRoster || !newStudentId}
            onClick={() => void editParticipants(() => api.lessons.addParticipant(eventId, newStudentId), true)}>
            + {de ? 'Einmalig hinzufügen' : uk ? 'Додати на один урок' : 'Добавить на один урок'}
          </button>
        </div>}
      </div>
      {!rosterLoaded && !rosterError && <p role="status" className="muted">
        {de ? 'Teilnehmer werden geladen…' : uk ? 'Завантажуємо учасників…' : 'Загружаем участников…'}
      </p>}
      {rosterError && <p role="alert" style={{ margin: 0, color: '#b91c1c' }}>{rosterError}</p>}
    </div>}
    {lesson && compact && !rosterLoaded && !rosterError && <p role="status" className="muted workbooks-note">
      {de ? 'Teilnehmer werden geladen…' : uk ? 'Завантажуємо учасників…' : 'Загружаем участников…'}</p>}
    {compact && rosterError && <p role="alert" className="workbooks-note" style={{ color: '#b91c1c' }}>{rosterError}</p>}
    {compact && value?.enabled && value.students.map(student => <div className="workbooks-row" role="row" key={student.studentId}>
      <div className="workbooks-who" role="rowheader"><strong>{student.studentName}</strong></div>
      {cell(student)}
      <div className="workbooks-remove">{rowMenu(student, Boolean(lesson && editable && rosterLoaded && chosen.has(student.studentId)), true)}</div>
    </div>)}
    {!compact && value?.enabled && <>
      {!value.students.length && <p className="muted">{de ? 'Diesem Unterricht sind noch keine Schüler zugeordnet.' : uk ? 'До цього уроку ще не прив\'язано учнів.' : 'К этому уроку ещё не привязаны ученики.'}</p>}
      <div className="workspace-pupils">
        {value.students.map(student => <section key={student.studentId} className="workspace-pupil-card" aria-label={student.studentName}>
          <div className="workspace-pupil-heading" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span><TeacherIcon name="person"/></span>
            <h3 style={{ flex: 1 }}>{student.studentName}</h3>
            {lesson && editable && rosterLoaded && chosen.has(student.studentId) && <RemoveLessonParticipantButton
              studentName={student.studentName} de={de} disabled={editingRoster || busy !== null}
              onRemove={() => editParticipants(() => api.lessons.removeParticipant(eventId, student.studentId))}/>}
          </div>
          <div className="workspace-pupil-halves">{(['workbook','answers'] as const).map(kind=><div key={kind}>
            <strong>{kind==='workbook' ? (de?'Arbeitsheft':uk ? 'Робочий зошит' : 'Рабочая тетрадь') : (de?'Lösungen':uk ? 'Розв\'язки' : 'Решения')}</strong>
            <p className="muted">{(kind==='workbook'?student.filename:student.answersFilename) || (de?'Noch keine Datei':uk ? 'Файл ще не додано' : 'Файл пока не добавлен')}</p>
            <div className="workspace-actions">
              {(kind==='workbook'?student.hasWorkbook:student.hasAnswers) && <button type="button" className="btn btn--secondary" disabled={busy!==null} onClick={()=>void open(student.studentId,kind)}>{de?'Öffnen':uk ? 'Відкрити' : 'Открыть'}</button>}
              <label className="btn btn--secondary">{(kind==='workbook'?student.hasWorkbook:student.hasAnswers)?(de?'Ersetzen':uk ? 'Замінити' : 'Заменить'):(de?'Hinzufügen':uk ? 'Додати' : 'Добавить')}
                <input type="file" accept="application/pdf,.pdf" hidden disabled={busy!==null} aria-label={`${kind==='workbook'?(de?'Arbeitsblatt für':uk ? 'Аркуш для' : 'Лист для'):(de?'Lösungen für':uk ? 'Розв\'язки для' : 'Решения для')} ${student.studentName}`} onChange={event=>{const file=event.target.files?.[0];event.target.value='';if(file)void upload(student.studentId,file,kind);}} />
              </label>
            </div>
          </div>)}</div>
        </section>)}
      </div>
    </>}
    {compact && lesson && !value?.enabled && rosterLoaded && roster.map(student => <div className="workbooks-row" role="row" key={student.studentId}>
      <div className="workbooks-who" role="rowheader"><strong>{student.studentName}</strong></div>
      <div role="cell" />
      <div className="workbooks-remove">{editable && rowMenu(student, true, false)}</div>
    </div>)}
    {!compact && lesson && !value?.enabled && rosterLoaded && <div className="workspace-pupils">
      {roster.map(student => <section key={student.studentId} className="workspace-pupil-card"
        aria-label={student.studentName}>
        <div className="workspace-pupil-heading" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span><TeacherIcon name="person"/></span><h3 style={{ flex: 1 }}>{student.studentName}</h3>
          {editable && <RemoveLessonParticipantButton studentName={student.studentName} de={de}
            disabled={editingRoster}
            onRemove={() => editParticipants(() => api.lessons.removeParticipant(eventId, student.studentId))}/>}
        </div>
      </section>)}
    </div>}
    {lesson && editable && rosterLoaded && roster.length > 0 && transferTargets.length > 0 && <div
      style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', paddingTop: 16 }}>
      <strong style={{ marginRight: 6 }}>{de ? 'Einmalig verschieben:' : uk ? 'Разове перенесення:' : 'Разовый перенос:'}</strong>
      <select className="input" aria-label={de ? 'Schüler verschieben' : uk ? 'Кого перенести' : 'Кого перенести'}
        disabled={editingRoster} value={moveStudentId} onChange={event => setMoveStudentId(event.target.value)}>
        <option value="">{de ? 'Schüler auswählen…' : uk ? 'Кого перенести…' : 'Кого перенести…'}</option>
        {roster.map(student => <option key={student.studentId} value={student.studentId}>{student.studentName}</option>)}
      </select>
      <select className="input" aria-label={de ? 'Zielstunde' : uk ? 'На який урок перенести' : 'В какой урок перенести'}
        disabled={editingRoster} value={targetEventId} onChange={event => setTargetEventId(event.target.value)}>
        <option value="">{de ? 'Stunde auswählen…' : uk ? 'Вибрати урок…' : 'Выбрать урок…'}</option>
        {transferTargets.map(item => <option key={item.eventId} value={item.eventId}>
          {new Date(item.startsAt).toLocaleString(de ? 'de-DE' : uk ? 'uk-UA' : 'ru-RU', { dateStyle: 'short',
            timeStyle: 'short', timeZone: 'Europe/Berlin' })} · {item.title}
        </option>)}
      </select>
      <button type="button" className="btn btn--secondary"
        disabled={editingRoster || !moveStudentId || !targetEventId}
        onClick={() => void editParticipants(() => api.lessons.transferParticipant(eventId, targetEventId, moveStudentId))}>
        {de ? 'Einmalig verschieben' : uk ? 'Перенести на один урок' : 'Перенести на один урок'}
      </button>
    </div>}
    {lesson && addInDialog && <dialog ref={addDialog} className="workspace-homework-dialog" aria-labelledby="workspace-add-pupil-title">
      <div className="workspace-dialog-heading"><h2 id="workspace-add-pupil-title">{de ? 'Schüler hinzufügen' : uk ? 'Додати учня' : 'Добавить ученика'}</h2>
        <button type="button" className="teacher-icon-button" aria-label={de ? 'Schließen' : uk ? 'Закрити' : 'Закрыть'} onClick={() => addDialog.current?.close()}>×</button></div>
      <p className="muted" style={{ marginTop: 0 }}>{de ? 'Gilt nur für diese Stunde, nicht für die feste Gruppe.' : uk ? 'Лише на цей урок: постійна група та інші заняття не змінюються.' : 'Только на этот урок: постоянная группа и другие занятия не меняются.'}</p>
      {canAddParticipant && rosterLoaded ? <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <select className="input" value={newStudentId} aria-label={de ? 'Schüler auswählen' : uk ? 'Вибрати учня для додавання' : 'Выбрать ученика для добавления'}
            disabled={editingRoster} onChange={event => setNewStudentId(event.target.value)}>
            <option value="">{de ? 'Schüler auswählen…' : uk ? 'Вибрати учня…' : 'Выбрать ученика…'}</option>
            {available.map(student => <option key={student.id} value={student.id}>{student.fullName}</option>)}
          </select>
          <button type="button" className="btn" disabled={editingRoster || !newStudentId}
            onClick={() => void editParticipants(() => api.lessons.addParticipant(eventId, newStudentId), true).then(done => { if (done) addDialog.current?.close(); })}>
            + {de ? 'Einmalig hinzufügen' : uk ? 'Додати на один урок' : 'Добавить на один урок'}
          </button>
        </div> : <p className="muted">{!rosterLoaded
        ? (de ? 'Teilnehmer werden geladen…' : uk ? 'Завантажуємо учасників…' : 'Загружаем участников…')
        : (de ? 'Nach Beginn der Stunde können keine Schüler mehr hinzugefügt werden.' : uk ? 'Урок уже минув: додати учня можна до початку або поки відкрита кімната.' : 'Урок уже прошёл: добавить ученика можно до начала или пока открыта комната.')}</p>}
      {rosterError && <p role="alert" style={{ margin: '10px 0 0', color: '#b91c1c' }}>{rosterError}</p>}
    </dialog>}
    {notice && <p role="status">{notice}</p>}
    {error && <p role="alert" style={{ color: '#b91c1c' }}>{error}</p>}
  </section>;
}

/** A small ⋯ menu that closes on an outside click or Escape. Clicks inside (and in its confirm dialog) keep it open. */
function RowMenu({ de, uk, label, children }: { de: boolean; uk: boolean; label: string; children: (close: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (event: MouseEvent) => { if (box.current && !box.current.contains(event.target as Node)) setOpen(false); };
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape' && !document.querySelector('[role=alertdialog]')) setOpen(false); };
    document.addEventListener('mousedown', outside);
    window.addEventListener('keydown', escape);
    return () => { document.removeEventListener('mousedown', outside); window.removeEventListener('keydown', escape); };
  }, [open]);
  return <div className="workbooks-menu" ref={box}>
    <button type="button" className="workbooks-menu__btn" aria-haspopup="menu" aria-expanded={open}
      aria-label={de ? `Aktionen für ${label}` : uk ? `Дії для ${label}` : `Действия для ${label}`} onClick={() => setOpen(value => !value)}>⋯</button>
    {open && <div className="workbooks-menu__list" role="menu">{children(() => setOpen(false))}</div>}
  </div>;
}
