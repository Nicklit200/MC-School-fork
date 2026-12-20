import { LessonRecordingCard } from './LessonRecordingCard';
import { PupilBasePage } from './PupilBasePage';
import { PupilHomeworkDialog } from './PupilHomeworkDialog';
import { SkeletonText } from '../../components/Skeleton';
import { useProductMode } from '../../product/productMode';
import './lesson-agenda.css';
import { useLessonPdf } from './useLessonPdf';
import { onlineClassesApi } from '../../api/onlineClasses';
import { LessonCardsPanel } from './LessonCardsPanel';
import { TeacherIcon, type TeacherIconName } from '../../components/TeacherIcon';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useParams, useSearchParams, useNavigate } from 'react-router-dom';
import { api, ApiRequestError } from '../../api/client';
import { completedLessonApi, lessonPreparationApi, type CompletedLessonDocument } from '../../api/lessonPreparation';
import type { GroupLesson, LessonPreparation, StudentListItem, SubstitutionPreparation } from '../../api/types';
import { StartOnlineClassButton } from '../../features/online-classes/StartOnlineClassButton';
import { TrialInvitationPanel } from './TrialInvitationPanel';
import { trialInvitationsApi } from '../../api/trialInvitations';
import { LessonHomeworkSeriesPanel } from '../../components/LessonHomeworkSeriesPanel';
import { PostLessonHomeworkStatus } from '../../components/PostLessonHomeworkStatus';
import { MorningHomeworkSummary, MorningDifficulties } from './MorningLessonDigest';
import { useAuth } from '../../auth/AuthContext';
import { canPreviewBoard } from '../../features/online-classes/boardPreview';
import { LessonHomeworkStats } from './LessonHomeworkStats';
import { PersonalWorkbooksPanel } from './PersonalWorkbooksPanel';
import { CompletedLessonReportDialog } from './CompletedLessonReportDialog';
import { useI18n } from '../../i18n/I18nContext';
import { toErrorMessage } from '../../lib/errors';
import { WorkbookGeneratorButton } from './WorkbookGeneratorButton';
import { usePhoneLayout } from './usePhoneLayout';
import { SubstitutionPupilHistory } from './SubstitutionPreparationsPanel';
import './lesson-workspace-compact.css';

type Kind = 'workbook' | 'answers' | 'transcript';
export function LessonWorkspacePage() {
  const { eventId = '' } = useParams();
  const [searchParams] = useSearchParams();
  const substitutionRoute = searchParams.get('substitution') === '1';
  const navigate = useNavigate();
  const { language, t } = useI18n();
  const de = language === 'DE';
  const uk = language === 'UK';
  const pdf = useLessonPdf(eventId, de);
  // The new page (live homework counts, more menu, pupil calendars) is tried out
  // on the owner's account; every other teacher keeps the released page.
  const { user } = useAuth();
  const [substitution, setSubstitution] = useState<SubstitutionPreparation | null>(null);
  const fixedRoster = useMemo(() => substitution?.pupils.map(p => ({studentId:p.studentId,studentName:p.name})), [substitution]);
  const stundo = useProductMode() === 'STUNDO';
  // The owner's lesson page; in the base service every teacher has it, without the generated parts.
  const newPage = (canPreviewBoard(user?.id) || stundo) && !substitution;
  // Stundo is the base mode: the board, the workbook and homework. No cards, transcripts or AI summaries.
  const [lesson, setLesson] = useState<GroupLesson | null>(null);
  const [lessons, setLessons] = useState<GroupLesson[]>([]);
  const [students, setStudents] = useState<StudentListItem[]>([]);
  const [previousTrialInvite, setPreviousTrialInvite] = useState(false);
  const [prep, setPrep] = useState<LessonPreparation | null>(null);
  const [documents, setDocuments] = useState<CompletedLessonDocument[]>([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [reportEventId, setReportEventId] = useState<string | null>(null);
  const documentsDialog = useRef<HTMLDialogElement>(null);
  const homeworkDialog = useRef<HTMLDialogElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [pupilSlot, setPupilSlot] = useState<HTMLDivElement | null>(null);
  const [serviceHomework, setServiceHomework] = useState(false);
  const [homeworkRevision, setHomeworkRevision] = useState(0);
  const [addPupilRequest, setAddPupilRequest] = useState(0);
  const [cardsRequest, setCardsRequest] = useState(0);
  const [workbooksKey, setWorkbooksKey] = useState(0);
  const menuRef = useRef<HTMLDivElement>(null);
  const phone = usePhoneLayout();
  // On a phone the top line keeps only back, pupils and ⋯: these hidden buttons are pressed from the menu.
  const generatorRef = useRef<HTMLDivElement>(null);
  const startRef = useRef<HTMLDivElement>(null);
  const generation = useRef(0);
  useEffect(() => {
    if (searchParams.get('reviewHomework') !== '1') return;
    let active = true;
    void onlineClassesApi.findByEvent(eventId).then(rooms => {
      if (!active) return;
      const ended = rooms.filter(room => room.status === 'ENDED')
        .sort((a,b) => Date.parse(b.actualEndAt || b.scheduledEndAt) - Date.parse(a.actualEndAt || a.scheduledEndAt))[0];
      if (ended) navigate('/teacher/post-homework-review/' + encodeURIComponent(ended.id), { replace: true });
    }).catch(() => { /* lesson stays visible if lookup fails */ });
    return () => { active = false; };
  }, [eventId, navigate, searchParams]);

  useEffect(() => {
    let active = true;
    setPreviousTrialInvite(false);
    // The base service has no trial lessons with guest links.
    if (stundo) return;
    void trialInvitationsApi.listMine().then(ids => {
      if (active) setPreviousTrialInvite(ids.includes(eventId));
    }).catch(() => {});
    return () => { active = false; };
  }, [eventId, stundo]);

  useEffect(() => {
    const epoch = ++generation.current;
    setLoading(true); setError(''); setNotice(''); setPrep(null); setLesson(null); setLessons([]); setStudents([]); setDocuments([]); setSubstitution(null);
    async function load() {
      // The saved schedule is enough to open a lesson; the live calendar refresh
      // (Google sync) is only a fallback and must never break the page on its own.
      let lessonList: GroupLesson[] = [];
      if (!substitutionRoute) {
        lessonList = await api.lessons.savedGroupLessons().catch(() => [] as GroupLesson[]);
        if (!lessonList.some(item => item.eventId === eventId))
          lessonList = await api.lessons.groupLessons().catch(() => lessonList);
      }
      let current = lessonList.find(item => item.eventId === eventId) ?? null;
      let assignment: SubstitutionPreparation | null = null;
      if (!current) {
        // Only teachers have substitutions; for anyone else (e.g. an admin) the lookup
        // must not break the page, which then opens as it always did.
        assignment = (await api.substitutionPreparation.list().catch(() => [] as SubstitutionPreparation[]))
          .find(item=>item.eventId===eventId && item.pupils.length > 0) ?? null;
        if (!assignment && substitutionRoute) throw new Error(de?'Unterricht nicht verfügbar.':uk?'Урок недоступний. Можливо, термін заміни минув.':'Урок недоступен. Возможно, срок замены истёк.');
      }
      if (!current && assignment) {
        const item=assignment;
        current = {
          eventId:item.eventId,bindingKey:item.eventId,title:item.title,groupId:null,
          groupName:item.pupils.length>1 ? item.title : null, studentId:null,
          studentName:item.pupils.length===1 ? item.pupils[0].name : null,
          participantStudentIds:item.pupils.map(p=>p.studentId),startsAt:item.startsAt,endsAt:item.endsAt,
          meetUrl:null,calendarUrl:null,
        };
      }
      const [preparation, docs, studentList] = await Promise.all([
        lessonPreparationApi.get(eventId),
        stundo ? Promise.resolve([] as CompletedLessonDocument[]) : completedLessonApi.list(eventId).catch(() => [] as CompletedLessonDocument[]),
        assignment ? Promise.resolve([] as StudentListItem[]) : api.students.list().catch(() => [] as StudentListItem[]),
      ]);
      if (epoch === generation.current) {
        setLessons(lessonList);
        setStudents(studentList.filter(student => student.status === 'ACTIVE'));
        setLesson(current); setSubstitution(assignment);
        setPrep(preparation); setDocuments(docs);
      }
    }
    void load().catch(e => {
      if (epoch !== generation.current) return;
      // Keep the friendly text, but add the server status so a screenshot tells what failed.
      const status = e instanceof ApiRequestError ? ` (${e.status})` : '';
      setError(toErrorMessage(e, t) + status);
    })
      .finally(() => { if (epoch === generation.current) setLoading(false); });
    return () => { generation.current++; };
  }, [eventId, t, de, substitutionRoute]);
  useEffect(() => {
    if (!menuOpen) return undefined;
    const outside = (event: PointerEvent) => { if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false); };
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') setMenuOpen(false); };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape); };
  }, [menuOpen]);
  async function perform(action: () => Promise<unknown>, success = '') {
    const epoch = generation.current;
    setBusy(true); setError('');
    try { await action(); if (epoch === generation.current && success) setNotice(success); }
    catch (e) { if (epoch === generation.current) setError(toErrorMessage(e, t)); }
    finally { if (epoch === generation.current) setBusy(false); }
  }
  async function refreshLessonParticipants() {
    const participants = await api.lessons.participants(eventId);
    setLesson(current => current?.eventId === eventId
      ? { ...current, participantStudentIds: participants.map(item => item.studentId) }
      : current);
  }

  async function upload(kind: Kind, file: File) {
    const epoch = generation.current;
    await perform(async () => {
      const updated = await (kind === 'workbook' ? lessonPreparationApi.uploadWorkbook(eventId, file) : kind === 'answers' ? lessonPreparationApi.uploadAnswers(eventId, file) : lessonPreparationApi.uploadTranscript(eventId, file));
      if (epoch === generation.current) setPrep(current => current ? { ...updated, homeworkNotes: current.homeworkNotes, difficulties: current.difficulties } : updated);
    }, de ? 'Datei gespeichert.' : uk ? 'Файл збережено.' : 'Файл сохранён.');
  }
  function open(kind: Kind) {
    if (pdf.open(signal => lessonPreparationApi.preview(eventId, kind, signal))) return;
    const tab = window.open('about:blank', '_blank');
    if (tab) tab.opener = null;
    const epoch = generation.current;
    void perform(async () => {
      try {
        const url = await (kind === 'workbook' ? lessonPreparationApi.workbookUrl(eventId) : kind === 'answers' ? lessonPreparationApi.answersUrl(eventId) : lessonPreparationApi.transcriptUrl(eventId));
        if (!tab || epoch !== generation.current) { URL.revokeObjectURL(url); tab?.close(); if (!tab) throw new Error(de ? 'Bitte Pop-ups erlauben.' : uk ? 'Дозвольте відкриття PDF у новій вкладці.' : 'Разрешите открытие PDF в новой вкладке.'); return; }
        tab.location.href = url; window.setTimeout(() => URL.revokeObjectURL(url), 60000);
      } catch(e) { tab?.close(); throw e; }
    });
  }
  function fileControls(kind: Kind) {
    const filename = kind === 'workbook' ? prep?.workbookFilename : kind === 'answers' ? prep?.answersFilename : prep?.transcriptFilename;
    const isAnswers = kind === 'answers';
    const openLabel = isAnswers ? (de ? 'Lösungen öffnen' : uk ? 'Відкрити розв\'язки' : 'Открыть решения')
      : kind === 'workbook' ? (de ? 'Arbeitsheft öffnen' : uk ? 'Відкрити зошит' : 'Открыть тетрадь')
      : (de ? 'Transkription öffnen' : uk ? 'Відкрити транскрипцію' : 'Открыть транскрипцию');
    const uploadLabel = isAnswers
      ? filename ? (de ? 'Lösungen ersetzen' : uk ? 'Замінити розв\'язки' : 'Заменить решения') : (de ? 'Lösungen hinzufügen' : uk ? 'Додати розв\'язки' : 'Добавить решения')
      : filename ? (de ? 'Arbeitsheft ersetzen' : uk ? 'Замінити зошит' : 'Заменить тетрадь') : (de ? 'Arbeitsheft hinzufügen' : uk ? 'Додати зошит' : 'Добавить тетрадь');
    const uploadAria = isAnswers ? (de ? 'PDF-Lösungen hochladen' : uk ? 'Завантажити PDF розв\'язків' : 'Загрузить PDF решений')
      : (de ? 'Arbeitsheft hochladen' : uk ? 'Завантажити зошит' : 'Загрузить тетрадь');
    return <><p className="muted workspace-filename">{filename || (de ? 'Noch keine Datei' : uk ? 'Файл ще не додано' : 'Файл пока не добавлен')}</p>
      <div className="workspace-actions">
        {filename && <button type="button" className="btn btn--secondary" disabled={busy} onClick={() => open(kind)}><TeacherIcon name="openFile"/>{openLabel}</button>}
        <label className="btn btn--secondary"><TeacherIcon name="upload"/>{uploadLabel}
          <input type="file" accept="application/pdf,.pdf" disabled={busy} hidden aria-label={uploadAria}
            onChange={e => { const file = e.target.files?.[0]; e.target.value = ''; if (file) void upload(kind, file); }}/>
        </label>
      </div></>;
  }

  /** One cell of the workbooks table: open when there is a file, then add or replace. */
  /** The shared workbook row: open it, or add or replace the PDF. Its answers are generated, not uploaded here. */
  function sharedWorkbook() {
    const filename = prep?.workbookFilename;
    return <div className="workbooks-file">
      {filename ? <button type="button" className="btn btn--secondary" title={filename} disabled={busy} onClick={() => open('workbook')}>{de ? 'Öffnen' : uk ? 'Відкрити' : 'Открыть'}</button>
        : <span className="workbooks-none">{de ? 'keine Datei' : uk ? 'немає файлу' : 'нет файла'}</span>}
      <label className="btn btn--secondary">{filename ? (de ? 'Ersetzen' : uk ? 'Замінити' : 'Заменить') : (de ? 'Hinzufügen' : uk ? 'Додати' : 'Добавить')}
        <input type="file" accept="application/pdf,.pdf" disabled={busy} hidden aria-label={de ? 'Arbeitsheft hochladen' : uk ? 'Завантажити зошит' : 'Загрузить тетрадь'}
          onChange={e => { const file = e.target.files?.[0]; e.target.value = ''; if (file) void upload('workbook', file); }} />
      </label>
    </div>;
  }

  function openTranscript() {
    if (!prep) return;
    if(prep.transcriptFilename){open('transcript');return;}const url=URL.createObjectURL(new Blob([prep.sonioxTranscriptText || prep.transcriptText || ''],{type:'text/plain;charset=utf-8'}));window.open(url,'_blank','noopener,noreferrer');window.setTimeout(()=>URL.revokeObjectURL(url),60000);
  }

  // While loading: the page's own heading and cards on their places, only empty and shimmering.
  if (loading) return <div className={(newPage ? 'lesson-workspace lesson-workspace--v2' : 'lesson-workspace') + ' mc-skeleton-real'} role="status" aria-label={t('common.loading')}>
    {!newPage && <span className="workspace-back"><SkeletonText width={150} /></span>}
    <div className={newPage ? 'workspace-heading-row lesson-topbar' : 'workspace-heading-row'}>
      <div className="teacher-page-heading"><h1><SkeletonText width={240} /></h1><p><SkeletonText width={170} /></p></div>
    </div>
    {!newPage && <section className="workspace-summary panel"><div><span><SkeletonText width={80} /></span><strong><SkeletonText width={140} /></strong></div><div><span><SkeletonText width={60} /></span><strong><SkeletonText width={120} /></strong></div></section>}
    <div className="workspace-columns">
      {!newPage && <div className="workspace-info-grid"><section className="panel workspace-card workspace-homework-card">
        <div className="workspace-card-heading"><span className="mc-skeleton" aria-hidden="true">&nbsp;</span><h2><SkeletonText width={170} /></h2></div>
        <span className="btn btn--secondary mc-skeleton" aria-hidden="true" style={{ color: 'transparent' }}>{de ? 'Hausaufgaben vergeben' : uk ? 'Задати домашнє завдання' : 'Выдать домашку'}</span>
      </section></div>}
      <div className="workspace-materials"><section className="panel workspace-card">
        <div className="workspace-card-heading"><span className="mc-skeleton" aria-hidden="true">&nbsp;</span><h2><SkeletonText width={210} /></h2></div>
        <div className="workspace-pupil-halves"><div><strong><SkeletonText width={130} /></strong><p className="muted workspace-filename"><SkeletonText width={150} /></p><div className="workspace-actions"><span className="btn btn--secondary mc-skeleton" aria-hidden="true" style={{ color: 'transparent' }}><TeacherIcon name="upload"/>{de ? 'Arbeitsheft hinzufügen' : uk ? 'Додати зошит' : 'Добавить тетрадь'}</span></div></div><div><strong><SkeletonText width={90} /></strong><p className="muted workspace-filename"><SkeletonText width={150} /></p><div className="workspace-actions"><span className="btn btn--secondary mc-skeleton" aria-hidden="true" style={{ color: 'transparent' }}><TeacherIcon name="upload"/>{de ? 'Arbeitsheft hinzufügen' : uk ? 'Додати зошит' : 'Добавить тетрадь'}</span></div></div></div>
      </section></div>
    </div>
  </div>;
  function openCompleted(id: string) {
    if (pdf.open(signal => lessonPreparationApi.preview(eventId, 'completed-documents', signal, id))) return;
    void perform(() => completedLessonApi.open(eventId, id));
  }
  const minutes = lesson ? Math.round((Date.parse(lesson.endsAt) - Date.parse(lesson.startsAt)) / 60000) : 60;
  const lessonPupilIds = lesson ? [...new Set([lesson.studentId, ...(lesson.participantStudentIds ?? [])].filter((id): id is string => Boolean(id)))] : [];
  const lessonPupils = lessonPupilIds.map(id => ({ id, name: students.find(student => student.id === id)?.fullName ?? (id === lesson?.studentId ? lesson?.studentName ?? '' : '') })).filter(pupil => pupil.name);
  const startButton = lesson && (substitution ? <StartOnlineClassButton eventId={eventId} existingClassId={substitution.classId} /> : import.meta.env.VITE_MINDCRAFTI_LIVEKIT_ENABLED === 'true' ? <StartOnlineClassButton eventId={lesson.eventId} /> : lesson.meetUrl ? <a className="btn" href={lesson.meetUrl} target="_blank" rel="noreferrer">{de ? 'Online-Unterricht starten' : uk ? 'Почати онлайн-урок' : 'Начать онлайн-урок'}</a> : <Link className="btn" to={`/lesson-board/${encodeURIComponent(eventId)}`}>{de ? 'Tafel öffnen' : uk ? 'Відкрити дошку уроку' : 'Открыть доску урока'}</Link>);
  const when = lesson && new Intl.DateTimeFormat(de ? 'de-DE' : uk ? 'uk-UA' : 'ru-RU', newPage
    ? { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Berlin' }
    : { dateStyle: 'long', timeStyle: 'short', timeZone: 'Europe/Berlin' }).format(new Date(lesson.startsAt));
  const columnsFor = (pupil: string | null) => prep && <div className="workspace-columns">
      <div className="workspace-info-grid">
        {!newPage && <WorkspaceCard title={de ? 'Hausaufgaben' : uk ? 'Домашня робота' : 'Домашняя работа'} symbol="homework" className="workspace-homework-card">
          {!stundo && <MorningHomeworkSummary raw={prep.homeworkNotes} de={de} />}
          {!stundo && <PostLessonHomeworkStatus eventId={eventId} de={de} room={substitution?.classStatus==='ENDED'?{id:substitution.classId,title:substitution.title}:undefined} />}
          <button type="button" className="btn btn--secondary" onClick={() => homeworkDialog.current?.showModal()}>{de ? 'Hausaufgaben vergeben' : uk ? 'Задати домашнє завдання' : 'Выдать домашку'}</button>
        </WorkspaceCard>}
        {stundo ? null : newPage ? <LessonCardsPanel lesson={lesson} hideWhenEmpty openRequest={cardsRequest} /> : <LessonCardsPanel lesson={lesson} substitution={Boolean(substitution)} />}
        {!stundo && <WorkspaceCard title={newPage ? (de ? 'Fehler aus den Hausaufgaben' : uk ? 'Помилки з домашнього завдання' : 'Ошибки из домашки') : (de ? 'Schwierigkeiten' : uk ? 'Проблеми та труднощі' : 'Проблемы и сложности')} symbol="difficulties" className="workspace-difficulties-card">
          <MorningDifficulties raw={prep.difficulties} de={de} compact={newPage} pupil={pupil ?? undefined} beforeLessonDay={Boolean(lesson && berlinDay(lesson.startsAt) > berlinDay(new Date().toISOString()))} />
        </WorkspaceCard>}
        {!newPage && !stundo && <><WorkspaceCard title={de ? 'Transkription' : uk ? 'Транскрипція' : 'Транскрипция'} symbol="transcript" className="workspace-quick-card">
          <button type="button" className="btn btn--secondary" disabled={busy || !(prep.transcriptFilename || (prep.sonioxTranscriptText || prep.transcriptText || '').trim())} onClick={openTranscript}>{de?'Transkription öffnen':uk?'Відкрити транскрипцію':'Открыть транскрипцию'}</button>
        </WorkspaceCard>
        <WorkspaceCard title={de ? 'Dokument der vergangenen Stunde' : uk ? 'Документ проведеного уроку' : 'Документ пройденного урока'} symbol="completed" className="workspace-quick-card">
          <div className="completed-report-actions">
            <button type="button" className="btn btn--secondary" onClick={()=>setReportEventId(eventId)}>{de?'Dokument erstellen':uk?'Створити документ':'Создать документ'}</button>
            <button type="button" className="btn btn--secondary" onClick={()=>documentsDialog.current?.showModal()}>{de?'Alle Dokumente':uk?'Усі документи':'Все документы'}</button>
          </div>
          {!documents.length && <span className="workspace-resource-hint">{de?'Noch kein Dokument':uk?'Документа ще немає':'Пока нет документа'}</span>}
        </WorkspaceCard></>}
      </div>
      {newPage ? <div className="workspace-materials"><section className="panel workspace-card workbooks-card">
        <div className="workspace-card-heading"><span aria-hidden="true"><TeacherIcon name="workbook" /></span>
          <h2>{de ? 'Arbeitshefte' : uk ? 'Робочі зошити' : 'Рабочие тетради'}</h2>
        </div>
        <div className="workbooks-table" role="table" aria-label={de ? 'Arbeitshefte der Schüler' : uk ? 'Зошити учнів' : 'Тетради учеников'}>
          <div className="workbooks-row" role="row">
            <div className="workbooks-who" role="rowheader"><strong>{de ? 'Gemeinsam' : uk ? 'Спільний' : 'Общая'}</strong><small>{de ? 'für alle' : uk ? 'для всіх' : 'для всех'}</small></div>
            <div role="cell">{sharedWorkbook()}</div>
          </div>
          <PersonalWorkbooksPanel key={workbooksKey} eventId={eventId} lesson={lesson} students={students} compact
            onChanged={refreshLessonParticipants} addRequest={addPupilRequest} />
        </div>
      </section></div> : <div className="workspace-materials"><WorkspaceCard title={de ? 'Gemeinsames Arbeitsheft' : uk ? 'Спільний робочий зошит' : 'Общая рабочая тетрадь'} symbol="workbook">
        <div className="workspace-pupil-halves">
          <div><strong>{de ? 'Arbeitsheft' : uk ? 'Робочий зошит' : 'Рабочая тетрадь'}</strong>{fileControls('workbook')}</div>
          <div><strong title={de ? 'Nur für Lehrkräfte sichtbar' : uk ? 'Бачить лише вчитель' : 'Видно только преподавателю'}>{de ? 'Lösungen' : uk ? 'Розв\'язки' : 'Решения'}</strong>{fileControls('answers')}</div>
        </div>
      </WorkspaceCard><PersonalWorkbooksPanel eventId={eventId} lesson={lesson} lessons={substitution?[]:lessons} students={students} fixedRoster={fixedRoster}
        onChanged={refreshLessonParticipants} /></div>}
    </div>;
  return <div className={newPage ? 'lesson-workspace lesson-workspace--v2' : 'lesson-workspace'}>
    {pdf.viewer}
    {!newPage && <Link className="workspace-back" to="/teacher/lessons">← {de ? 'Zum Stundenplan' : uk ? 'Назад до розкладу' : 'Назад к расписанию'}</Link>}
    <div className={newPage ? 'workspace-heading-row lesson-topbar' : 'workspace-heading-row'}>
      {newPage && <Link className="lesson-topbar__back" to="/teacher/lessons" aria-label={de ? 'Zum Stundenplan' : uk ? 'Назад до розкладу' : 'Назад к расписанию'} title={de ? 'Zum Stundenplan' : uk ? 'Назад до розкладу' : 'Назад к расписанию'}>←</Link>}
      <div className="teacher-page-heading"><h1>{lesson?.title || (de ? 'Unterricht' : uk ? 'Урок' : 'Урок')} {substitution && <span className="lesson-substitution-label">{de?'Vertretung':uk?'Заміна':'Замена'}</span>}</h1><p>{newPage && lesson ? `${when} · ${de ? 'Online' : uk ? 'Онлайн' : 'Онлайн'} · ${minutes} ${de ? 'Minuten' : uk ? 'хвилин' : 'минут'}` : when}</p></div>
      {newPage && <div className="lesson-topbar__pupils" ref={setPupilSlot} />}
      {prep && newPage && <button type="button" className="btn btn--secondary lesson-topbar__homework" onClick={() => stundo ? setServiceHomework(true) : homeworkDialog.current?.showModal()}>{de ? 'Hausaufgaben vergeben' : uk ? 'Задати домашнє завдання' : 'Выдать домашку'}</button>}
      {newPage && !stundo && <div className="lesson-topbar__generator" ref={generatorRef}><WorkbookGeneratorButton eventId={eventId} de={de} onReady={() => setWorkbooksKey(k => k + 1)}
        onStarted={() => setWorkbooksKey(k => k + 1)} /></div>}
      {newPage && <div className="workspace-heading-start" ref={startRef}>{startButton}</div>}
      {prep && newPage && <div className="workspace-more" ref={menuRef}>
        <button type="button" className="teacher-more-btn" aria-label={de ? 'Weitere Aktionen' : uk ? 'Більше дій' : 'Ещё действия'} title={de ? 'Mehr' : uk ? 'Більше' : 'Ещё'}
          aria-haspopup="menu" aria-expanded={menuOpen} onClick={() => setMenuOpen(open => !open)}>⋯</button>
        {menuOpen && <div className="workspace-more__menu" role="menu">
          {phone && startButton && <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); startRef.current?.querySelector<HTMLElement>('a, button')?.click(); }}>{de ? 'Unterricht starten' : uk ? 'Почати урок' : 'Начать урок'}</button>}
          {phone && !stundo && <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); generatorRef.current?.querySelector<HTMLButtonElement>('.workbook-generator > button')?.click(); }}>{de ? 'Arbeitshefte erstellen' : uk ? 'Згенерувати зошити' : 'Сгенерировать тетради'}</button>}
          {phone && <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); if (stundo) setServiceHomework(true); else homeworkDialog.current?.showModal(); }}>{de ? 'Hausaufgaben vergeben' : uk ? 'Задати домашнє завдання' : 'Выдать домашку'}</button>}
          <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); setAddPupilRequest(value => value + 1); }}>{de ? 'Schüler hinzufügen' : uk ? 'Додати учня' : 'Добавить ученика'}</button>
          {!stundo && <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); setCardsRequest(value => value + 1); }}>{de ? 'Karten aufgeben' : uk ? 'Задати картки' : 'Задать карточки'}</button>}
          {!stundo && <button type="button" role="menuitem" disabled={busy || !(prep.transcriptFilename || (prep.sonioxTranscriptText || prep.transcriptText || '').trim())} onClick={() => { setMenuOpen(false); openTranscript(); }}>{de ? 'Transkription der Stunde' : uk ? 'Транскрипція уроку' : 'Транскрипция урока'}</button>}
          {!stundo && <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); setReportEventId(eventId); }}>{de ? 'Dokument der vergangenen Stunde erstellen' : uk ? 'Створити документ проведеного уроку' : 'Создать документ пройденного урока'}</button>}
          {!stundo && <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); documentsDialog.current?.showModal(); }}>{de ? 'Alle Dokumente' : uk ? 'Усі документи' : 'Все документы'}</button>}
        </div>}
      </div>}
    </div>
    {error && <div role="alert" className="banner banner--error">{error}</div>}
    {notice && <div role="status" className="banner banner--success">{notice}</div>}
    {!newPage && <section className="workspace-summary panel"><div><span>{de ? 'Teilnehmer' : uk ? 'Учасники' : 'Участники'}</span><strong>{lesson?.groupName || lesson?.studentName || (de ? 'Probestunde' : uk ? 'Пробний урок' : 'Пробный урок')}</strong></div><div><span>{de ? 'Format' : uk ? 'Формат' : 'Формат'}</span><strong>{de ? 'Online' : uk ? 'Онлайн' : 'Онлайн'} · {minutes} {de ? 'Minuten' : uk ? 'хвилин' : 'минут'}</strong></div>
      {startButton}
    </section>}
    {lesson && !substitution && !lesson.groupId && (!lesson.studentId || previousTrialInvite) && <TrialInvitationPanel eventId={eventId} de={de} />}
    {prep && newPage && stundo && <section className="workspace-stats">
      <PupilBasePage lesson={{ pupils: lessonPupils, month: lesson ? berlinDay(lesson.startsAt).slice(0, 7) : new Date().toISOString().slice(0, 7), slot: pupilSlot, below: columnsFor(null), refreshKey: homeworkRevision, media: <LessonRecordingCard eventId={eventId} /> }} />
      <PupilHomeworkDialog open={serviceHomework} studentId={lesson?.groupId ? null : lessonPupils[0]?.id} groupId={lesson?.groupId}
        onClose={() => setServiceHomework(false)} onCreated={() => setHomeworkRevision(value => value + 1)} />
    </section>}
    {prep && newPage && !stundo && <section className="workspace-stats" aria-label={de ? 'Statistik der Schüler' : uk ? 'Статистика учнів' : 'Статистика учеников'}>
      <LessonHomeworkStats eventId={eventId} de={de} month={lesson ? berlinDay(lesson.startsAt).slice(0, 7) : undefined} below={columnsFor}
        pupilSlot={pupilSlot}>
        <PostLessonHomeworkStatus eventId={eventId} de={de} />
      </LessonHomeworkStats>
    </section>}
    {prep && !newPage && columnsFor(null)}
    {substitution && prep && <WorkspaceCard title={de?'Unterrichtshistorie':uk?'Історія уроків учнів':'История уроков учеников'} symbol="transcript">
      {substitution.pupils.map(pupil=><SubstitutionPupilHistory key={pupil.studentId} pupil={pupil} de={de}/>)}
    </WorkspaceCard>}
    {reportEventId === eventId && <CompletedLessonReportDialog key={eventId} eventId={eventId} existingClassId={substitution?.classId} title={lesson?.title || ''} de={de} onClose={()=>setReportEventId(null)} />}
    <dialog className="workspace-homework-dialog" ref={documentsDialog}><div className="workspace-dialog-heading"><h2>{de?'Alle Dokumente':uk?'Усі документи':'Все документы'}</h2><button type="button" className="teacher-icon-button" aria-label={de?'Schließen':uk?'Закрити':'Закрыть'} onClick={()=>documentsDialog.current?.close()}>×</button></div><div className="workspace-document-list">{documents.length ? documents.map(doc=><button type="button" className="workspace-document" key={doc.id} onClick={()=>openCompleted(doc.id)}>{doc.filename} ↗</button>) : <p className="muted">{de?'Das Dokument wird nach dem Unterricht hinzugefügt.':uk?'Документ з\'явиться після уроку.':'Документ добавится после урока.'}</p>}</div></dialog>
    <dialog className="workspace-homework-dialog" ref={homeworkDialog}><div className="workspace-dialog-heading"><h2>{de ? 'Hausaufgaben vergeben' : uk ? 'Задати домашнє завдання' : 'Выдать домашку'}</h2><button type="button" className="teacher-icon-button" aria-label={de ? 'Schließen' : uk ? 'Закрити' : 'Закрыть'} onClick={() => homeworkDialog.current?.close()}>×</button></div><LessonHomeworkSeriesPanel lesson={lesson} substitution={Boolean(substitution)} onAssign={(startDate, days, files) => lessonPreparationApi.assignHomeworkSeries(eventId, startDate, days, files)} /></dialog>
  </div>;
}
/** Calendar day in Berlin as YYYY-MM-DD, comparable as text. */
function berlinDay(iso: string) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin' }).format(new Date(iso));
}
function WorkspaceCard({ title, symbol, className = '', children }: { title: string; symbol: TeacherIconName; className?: string; children: ReactNode }) {
  return <section className={`panel workspace-card ${className}`}><div className="workspace-card-heading"><span aria-hidden="true"><TeacherIcon name={symbol} /></span><h2>{title}</h2></div>{children}</section>;
}
