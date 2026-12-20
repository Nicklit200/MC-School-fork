import { useProductMode } from '../../product/productMode';
import { TeacherIcon } from '../../components/TeacherIcon';
import { EuropeanDateInput, Time24Input } from '../../components/EuropeanDateTime';
import { useEffect, useMemo, useRef, useState } from 'react';
import { CreateLessonPanel } from './CreateLessonPanel';
import { SchoolAssessmentAgenda } from './SchoolAssessmentAgenda';
import { schoolAssessmentsApi,type SchoolAssessment } from '../../api/schoolAssessments';
import { TrialAgendaCopyButton } from './TrialAgendaCopyButton';
import { trialInvitationsApi } from '../../api/trialInvitations';
import { Link } from 'react-router-dom';
import { api } from '../../api/client';
import { SkeletonText, rememberCount, rememberedCount } from '../../components/Skeleton';
import { ApiRequestError } from '../../api/client';
import { driveApi, type DriveItem } from '../../api/drive';
import { lessonPreparationApi } from '../../api/lessonPreparation';
import { aiPilotApi, type OwnerWorkbookStatus } from '../../api/aiPilot';
import type { DailyReviewHistoryItem, GoogleCalendarConnection, GroupLesson, Homework, StudentGroup, StudentListItem, SubstitutionPreparation, User } from '../../api/types';
import { toErrorMessage } from '../../lib/errors';
import { useI18n } from '../../i18n/I18nContext';
import { useOptionalUser } from '../../auth/AuthContext';
import { canPreviewBoard } from '../../features/online-classes/boardPreview';
import { SubstitutionLessonCard } from './SubstitutionPreparationsPanel';
import './lesson-agenda.css';

type StudentBrief = {
  studentId: string;
  name: string;
  homeworkText: string;
  errorText: string | null;
  recommendation: string;
};

type LessonBrief = {
  group: StudentGroup;
  students: StudentBrief[];
  recentWorksheet: Homework | null;
};

type BriefMap = Record<string, LessonBrief>;
type AgendaEntry = { kind: 'regular'; item: GroupLesson } | { kind: 'substitution'; item: SubstitutionPreparation };
type ScheduleDay = { key: string; date: Date; lessons: AgendaEntry[] };
const NO_SUBSTITUTIONS: SubstitutionPreparation[] = [];

const STARTED_LESSON_KEY = 'mindcrafti.startedGroupLesson';
const STARTED_LESSON_AT_KEY = 'mindcrafti.startedGroupLessonOpenedAt';
const SONIOX_NOTIFICATION_PREFIX = 'mindcrafti.sonioxStopNotification.';
const OWNER_WORKBOOK_TEACHER_ID = '14e3c7c1-1fc8-41bd-858a-6c20efdd957a';

export function GroupLessonsPage({substitutions=NO_SUBSTITUTIONS,incomingSubstitutions=NO_SUBSTITUTIONS}: {substitutions?: SubstitutionPreparation[];incomingSubstitutions?: SubstitutionPreparation[]} = {}) {
  const { language, t } = useI18n();
  // Owner's cabinet: one "Add" button for lessons and school assessments.
  const stundoLook = useProductMode() === 'STUNDO';
  const teacherIdForCounts = useOptionalUser()?.id;
  const ownerLook = canPreviewBoard(teacherIdForCounts) || stundoLook;
  const [assessmentRequest, setAssessmentRequest] = useState(0);
  const [calendarView, setCalendarView] = useState<'week' | 'month'>(() => localStorage.getItem('mindcrafti.calendarView') === 'month' ? 'month' : 'week');
  const [readiness, setReadiness] = useState<Record<string, boolean>>({});
  const [ownerWorkbookStatus, setOwnerWorkbookStatus] = useState<OwnerWorkbookStatus | null>(null);
  const [ownerWorkbookError, setOwnerWorkbookError] = useState<string | null>(null);
  const [ownerWorkbookBusyId, setOwnerWorkbookBusyId] = useState<string | null>(null);
  const [connection, setConnection] = useState<GoogleCalendarConnection | null>(null);
  const [teacher, setTeacher] = useState<User | null>(null);
  const [lessons, setLessons] = useState<GroupLesson[]>([]);
  const [schoolAssessments, setSchoolAssessments] = useState<SchoolAssessment[]>([]);
  const [invitedTrialIds, setInvitedTrialIds] = useState<string[]>([]);
  const [students, setStudents] = useState<StudentListItem[]>([]);
  const [groups, setGroups] = useState<StudentGroup[]>([]);
  const [briefs, setBriefs] = useState<BriefMap>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [optionsLoading, setOptionsLoading] = useState(true);
  const [optionsError, setOptionsError] = useState<string | null>(null);
  const [briefError, setBriefError] = useState<string | null>(null);
  const [briefRetry, setBriefRetry] = useState(0);
  const loadGeneration = useRef(0);
  const mounted = useRef(false);
  const scheduleLoaded = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [createdLesson, setCreatedLesson] = useState<GroupLesson | null>(null);
  const [editDate, setEditDate] = useState('');
  const [editTime, setEditTime] = useState('');
  const [editDuration, setEditDuration] = useState(60);
  const [editBusy, setEditBusy] = useState(false);
  const [deletingLessonId, setDeletingLessonId] = useState<string | null>(null);
  const [createdCount, setCreatedCount] = useState(1);
  const [expandedLessonId, setExpandedLessonId] = useState<string | null>(null);
  const [startReminderLessonId, setStartReminderLessonId] = useState<string | null>(null);
  const [finishReminderLessonId, setFinishReminderLessonId] = useState<string | null>(null);
  const [startedLessonId, setStartedLessonId] = useState<string | null>(() => localStorage.getItem(STARTED_LESSON_KEY));
  const [finishedLessonId, setFinishedLessonId] = useState<string | null>(null);
  const [returnedLessonId, setReturnedLessonId] = useState<string | null>(null);
  const [unsafeReturnContext, setUnsafeReturnContext] = useState(false);
  const [weekCursor, setWeekCursor] = useState(() => startOfWeekMonday(dateFromKey(berlinDateKey(new Date().toISOString()))));
  const [selectedDayKey, setSelectedDayKey] = useState(() => berlinDateKey(new Date().toISOString()));


  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('fromMeet') !== '1') return;

    const completedLesson = params.get('completedLesson');
    const returnedStartedAt = Number(params.get('lessonStartedAt') ?? 0);
    const locallyStartedLesson = localStorage.getItem(STARTED_LESSON_KEY);
    const locallyStartedAt = Number(localStorage.getItem(STARTED_LESSON_AT_KEY) ?? 0);
    const maxLessonContextAgeMs = 12 * 60 * 60 * 1000;
    const now = Date.now();

    const localContextIsFresh = Boolean(
      locallyStartedLesson
      && locallyStartedAt > 0
      && now >= locallyStartedAt
      && now - locallyStartedAt <= maxLessonContextAgeMs,
    );
    const returnedContextIsFresh = Boolean(
      completedLesson
      && returnedStartedAt > 0
      && now >= returnedStartedAt
      && now - returnedStartedAt <= maxLessonContextAgeMs,
    );

    // The lesson started in this browser is authoritative. Chrome extension
    // storage may contain an abandoned older lesson, so its eventId is only a
    // fallback when it carries a fresh startedAt timestamp.
    // Only the lesson that this Mindcrafti tab itself started may be selected
    // automatically. Extension storage is useful for returning to the site, but
    // it is not authoritative enough to choose where a transcript is stored.
    // This intentionally fails closed: without a fresh local lesson context the
    // teacher must open the correct lesson instead of risking a wrong attachment.
    const resolvedCompletedLesson = localContextIsFresh ? locallyStartedLesson : null;

    if (resolvedCompletedLesson) {
      setReturnedLessonId(resolvedCompletedLesson);
      setFinishedLessonId(resolvedCompletedLesson);
      setUnsafeReturnContext(false);
    } else if (completedLesson || returnedContextIsFresh) {
      setUnsafeReturnContext(true);
      console.warn('Ignored non-authoritative Mindcrafti lesson return context', completedLesson);
    }

    setStartedLessonId(null);
    setFinishReminderLessonId(null);
    localStorage.removeItem(STARTED_LESSON_KEY);
    localStorage.removeItem(STARTED_LESSON_AT_KEY);
    window.history.replaceState({}, '', window.location.pathname);
  }, []);

  async function loadAll() {
    if (!mounted.current) return;
    const epoch = ++loadGeneration.current;
    const live = () => mounted.current && epoch === loadGeneration.current;
    if (!scheduleLoaded.current) setLoading(true);
    setError(null);
    setOptionsError(null);
    setOptionsLoading(true);
    setRefreshing(true);
    setBriefs({});
    let freshApplied = false;
    const saved = api.lessons.savedGroupLessons().then(rows => {
      if (live() && !freshApplied && (rows.length || scheduleLoaded.current)) {
        scheduleLoaded.current = true; setLessons(rows); setLoading(false);
      }
    }).catch(() => { /* The normal refresh can still provide the timetable. */ });
    const refresh = api.lessons.groupLessons().then(rows => {
      freshApplied = true;
      if (live()) { scheduleLoaded.current = true; setLessons(rows); setLoading(false); }
    }).catch(async failure => {
      await saved;
      if (live()) { setError(toErrorMessage(failure, t)); setLoading(false); }
    }).finally(() => { if (live()) setRefreshing(false); });
    const options = Promise.all([
      // The base service has no Google Calendar: nothing to ask the server for.
      stundoLook ? Promise.resolve({ connected: false, authorizationUrl: null }) : api.lessons.googleCalendarConnection().catch(() => ({ connected: false, authorizationUrl: null })),
      api.auth.me(), api.students.list(), api.groups.list(),
    ]).then(([googleConnection, currentTeacher, studentList, groupList]) => {
      if (!live()) return;
      setConnection(googleConnection); setTeacher(currentTeacher); setStudents(studentList); setGroups(groupList);
    }).catch(failure => { if (live()) setOptionsError(toErrorMessage(failure, t)); })
      .finally(() => { if (live()) setOptionsLoading(false); });
    // Stundo has no school assessments: nothing to load and no error about them.
    const exams=stundoLook?Promise.resolve():schoolAssessmentsApi.list().then(items=>{if(live())setSchoolAssessments(items);})
      .catch(()=>{if(live())setError(previous=>previous||(language==='UK'?'Не вдалося завантажити контрольні. Перевірте з’єднання.':'Не удалось загрузить контрольные. Проверьте соединение.'));});
    const invitations = (stundoLook ? Promise.resolve<string[]>([]) : trialInvitationsApi.listMine()).then(ids => {
      if (live()) setInvitedTrialIds(ids);
    }).catch(() => { /* Native unassigned trials remain shareable even when history is unavailable. */ });
    await Promise.all([saved, refresh, options, invitations, exams]);
  }

  useEffect(() => {
    mounted.current = true;
    void loadAll();
    return () => { mounted.current = false; loadGeneration.current++; };
  }, [t]);

  const expandedGroupId = lessons.find(lesson => lesson.eventId === expandedLessonId)?.groupId ?? null;

  // Student homework/history are needed only inside the expanded lesson card.
  useEffect(() => {
    if (optionsLoading || !expandedLessonId) return;
    const groupId = expandedGroupId;
    if (!groupId || briefs[groupId]) return;
    let active = true;
    setBriefError(null);
    const load = async () => {
      const group = groups.find(item => item.id === groupId) ?? await api.groups.get(groupId);
      const members = [...new Map(group.students.map(student => [student.id, student])).values()];
      const entries = await Promise.all(members.map(async student => {
        const [homeworks, history, summary] = await Promise.all([
          api.homeworks.listForStudent(student.id),
          // The base service has no cards: no review history and no card counts to load.
          stundoLook ? Promise.resolve([] as DailyReviewHistoryItem[]) : api.students.reviewHistory(student.id),
          stundoLook ? Promise.resolve({ dueNow: 0, awaitingRepetition: 0 }) : api.cards.summaryForStudent(student.id),
        ]);
        return { homeworks, brief: buildStudentBrief(student.id, student.fullName, homeworks, history, summary.dueNow + summary.awaitingRepetition, language === 'UK') };
      }));
      const recentWorksheet = entries.flatMap(entry => entry.homeworks).filter(homework => homework.hasWorksheet)
        .sort((a, b) => b.startDate.localeCompare(a.startDate) || b.createdAt.localeCompare(a.createdAt))[0] ?? null;
      if (active) setBriefs(current => ({ ...current, [groupId]: { group, students: entries.map(entry => entry.brief), recentWorksheet } }));
    };
    void load().catch(failure => { if (active) setBriefError(toErrorMessage(failure, t)); });
    return () => { active = false; };
  }, [expandedGroupId, optionsLoading, groups, briefRetry, t, language]);

  useEffect(() => {
    if (!startedLessonId) return;
    const openedAt = Number(localStorage.getItem(STARTED_LESSON_AT_KEY) ?? 0);
    const startedLesson = lessons.find((lesson) => lesson.eventId === startedLessonId);
    const triggerStopReminder = () => {
      setFinishReminderLessonId(startedLessonId);
      void showSonioxBrowserNotification(startedLessonId, openedAt, startedLesson?.title ?? 'Google Meet', language);
    };
    const check = async () => {
      try {
        const status = await api.lessons.googleMeetEventStatus();
        const leftAt = status.lastLeftAt ? new Date(status.lastLeftAt).getTime() : 0;
        if (openedAt > 0 && leftAt >= openedAt) { triggerStopReminder(); return; }
      } catch {
        // The browser extension remains the primary Meet-leave detector.
      }
      if (startedLesson && Date.now() >= new Date(startedLesson.endsAt).getTime()) triggerStopReminder();
    };
    void check();
    const timer = window.setInterval(() => void check(), 1800);
    return () => window.clearInterval(timer);
  }, [startedLessonId, lessons, language]);

  const lessonsByDay = useMemo(() => {
    const map = new Map<string, AgendaEntry[]>();
    const incomingIds = new Set(incomingSubstitutions.map(item=>item.eventId));
    const entries: AgendaEntry[] = [
      ...lessons.filter(item=>!incomingIds.has(item.eventId)).map(item=>({kind:'regular' as const,item})),
      ...incomingSubstitutions.map(item=>({kind:'substitution' as const,item})),
    ];
    for (const lesson of entries) {
      const key = berlinDateKey(lesson.item.startsAt);
      const bucket = map.get(key) ?? [];
      bucket.push(lesson);
      map.set(key, bucket);
    }
    for (const bucket of map.values()) {
      bucket.sort((a, b) => new Date(a.item.startsAt).getTime() - new Date(b.item.startsAt).getTime());
    }
    return map;
  }, [lessons,incomingSubstitutions]);

  const scheduleDays = useMemo<ScheduleDay[]>(() => {
    const selected = dateFromKey(selectedDayKey);
    const first = new Date(Date.UTC(selected.getUTCFullYear(), selected.getUTCMonth(), 1));
    const start = calendarView === 'month' ? startOfWeekMonday(first) : weekCursor;
    const count = calendarView === 'month' ? Math.ceil((((first.getUTCDay()+6)%7)+new Date(Date.UTC(selected.getUTCFullYear(),selected.getUTCMonth()+1,0)).getUTCDate())/7)*7 : 7;
    return Array.from({length:count},(_,offset)=>{const date=addDays(start,offset);const key=localDateKey(date);return {key,date,lessons:lessonsByDay.get(key)??[]};});
  }, [weekCursor, lessonsByDay, calendarView, selectedDayKey]);
  const selectedLessons = lessonsByDay.get(selectedDayKey) ?? [];
  // Loading shows as many lesson cards as today had the last time the schedule was open.
  const expectedToday = rememberedCount('lessonsToday', teacherIdForCounts);
  const todayLessonCount = (lessonsByDay.get(berlinDateKey(new Date().toISOString())) ?? []).length;
  useEffect(() => { if (!loading) rememberCount('lessonsToday', teacherIdForCounts, todayLessonCount); }, [loading, todayLessonCount, teacherIdForCounts]);
  const selectedRegularLessons = selectedLessons.flatMap(entry=>entry.kind==='regular'?[entry.item]:[]);
  const visibleLessonsKey = selectedRegularLessons.map(item =>
    [item.eventId, item.studentId ?? '', item.groupId ?? ''].join(':')).join('|');
  useEffect(() => {
    let cancelled = false;
    // A shared workbook is optional for personal lessons: each pupil can have
    // their own worksheet and private teacher answers instead.
    void Promise.all(selectedRegularLessons.map(async (lesson) => {
      const id = lesson.eventId;
      try {
        const prep = await lessonPreparationApi.get(id);
        if (prep.hasWorkbook && prep.hasAnswers) return [id, true] as const;
        if (!lesson.studentId && !lesson.groupId) return [id, false] as const;
        const personal = await lessonPreparationApi.personalWorkbooks(id);
        if (!personal.enabled || personal.students.length === 0) return [id, false] as const;
        const ready = lesson.studentId
          ? personal.students.some(student =>
              student.studentId === lesson.studentId && student.hasWorkbook && student.hasAnswers)
          : personal.students.every(student => student.hasWorkbook && student.hasAnswers);
        return [id, ready] as const;
      } catch {
        // Keep unknown instead of falsely telling the teacher files are absent.
        return null;
      }
    })).then(rows => {
      if (!cancelled) setReadiness(Object.fromEntries(
        rows.filter((row): row is readonly [string, boolean] => row !== null)));
    });
    return () => { cancelled = true; };
  }, [visibleLessonsKey]);
  // Show the real server job state inside the expanded calendar lesson card.
  // Only the pilot owner may use this endpoint; other teachers never call it.
  useEffect(() => {
    setOwnerWorkbookStatus(null);
    setOwnerWorkbookError(null);
    if (teacher?.id !== OWNER_WORKBOOK_TEACHER_ID || !expandedLessonId || incomingSubstitutions.some(item=>item.eventId===expandedLessonId)) return;
    const eventId = expandedLessonId;
    let cancelled = false;
    const refresh = async () => {
      try {
        const status = await aiPilotApi.workbookStatus(eventId);
        if (cancelled) return;
        setOwnerWorkbookStatus(status);
        if (status.state === 'SUCCEEDED' || status.state === 'ALREADY_ATTACHED') {
          try {
            const prep = await lessonPreparationApi.get(eventId);
            if (!cancelled && prep.hasWorkbook && prep.hasAnswers) {
              setReadiness(current => ({ ...current, [eventId]: true }));
            }
          } catch { /* The server job state stays visible if document refresh fails. */ }
        }
      } catch (failure) {
        if (!cancelled) setOwnerWorkbookError(toErrorMessage(failure, t));
      }
    };
    void refresh();
    const timer = window.setInterval(() => { void refresh(); }, 8000);
    return () => { cancelled = true; window.clearInterval(timer); };
  }, [expandedLessonId, teacher?.id, t, incomingSubstitutions]);

  async function createOwnerWorkbook(lesson: GroupLesson) {
    if (teacher?.id !== OWNER_WORKBOOK_TEACHER_ID || ownerWorkbookBusyId) return;
    setOwnerWorkbookBusyId(lesson.eventId);
    setOwnerWorkbookError(null);
    try {
      const status = await aiPilotApi.generateWorkbook(lesson.eventId);
      setOwnerWorkbookStatus(status);
      if (status.state === 'NOT_ELIGIBLE') {
        setOwnerWorkbookError(language === 'DE'
          ? 'Bitte prüfen Sie die Zuordnung und den heutigen Stundenbeginn.'
          : language === 'UK' ? 'Перевірте прив’язку учня та час сьогоднішнього уроку.' : 'Проверьте привязку ученика и время сегодняшнего урока.');
      }
      if (status.state === 'ALREADY_ATTACHED' || status.state === 'SUCCEEDED') {
        try {
          const prep = await lessonPreparationApi.get(lesson.eventId);
          if (prep.hasWorkbook && prep.hasAnswers) {
            setReadiness(current => ({ ...current, [lesson.eventId]: true }));
          }
        } catch { /* The attached documents remain accessible from the lesson. */ }
      }
    } catch (failure) {
      setOwnerWorkbookError(toErrorMessage(failure, t));
    } finally {
      setOwnerWorkbookBusyId(null);
    }
  }

  const selectedDate = dateFromKey(selectedDayKey);
  const todayKey = berlinDateKey(new Date().toISOString());
  function selectDate(key: string) {
    setSelectedDayKey(key);
    setWeekCursor(startOfWeekMonday(dateFromKey(key)));
    setExpandedLessonId(null);
  }
  function moveWeek(offset: number) { if(calendarView === 'week') { selectDate(localDateKey(addDays(selectedDate, offset * 7))); return; } const first=new Date(Date.UTC(selectedDate.getUTCFullYear(),selectedDate.getUTCMonth()+offset,1)); const last=new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+1,0)).getUTCDate(); first.setUTCDate(Math.min(selectedDate.getUTCDate(),last)); selectDate(localDateKey(first)); }

  const returnedLesson = returnedLessonId ? lessons.find((lesson) => lesson.eventId === returnedLessonId) ?? null : null;
  const returnedGroup = returnedLesson?.groupId
    ? groups.find((group) => group.id === returnedLesson.groupId) ?? briefs[returnedLesson.groupId]?.group ?? null
    : null;
  const returnedStudent = returnedLesson?.studentId ? students.find((student) => student.id === returnedLesson.studentId) ?? null : null;

  async function bindTarget(lesson: GroupLesson, value: string) {
    if (!value) return;
    setError(null);
    try {
      if (value.startsWith('group:')) {
        await api.lessons.bindGroup(lesson.bindingKey, value.slice('group:'.length));
      } else if (value.startsWith('student:')) {
        await api.lessons.bindStudent(lesson.bindingKey, value.slice('student:'.length));
      }
      await loadAll();
    } catch (e) {
      setError(toErrorMessage(e, t));
    }
  }

  async function disconnectCalendar() {
    if (!window.confirm(language === 'DE' ? 'Google Calendar trennen?' : language === 'UK' ? 'Відключити Google Calendar?' : 'Отключить Google Calendar?')) return;
    try {
      await api.lessons.disconnectGoogleCalendar();
      await loadAll();
    } catch (e) { setError(toErrorMessage(e, t)); }
  }

  async function requestStartLesson(lesson: GroupLesson) {
    if (substitutions.some(item=>item.eventId===lesson.eventId)) return;
    if (!lesson.meetUrl) {
      window.alert(language === 'DE' ? 'Kein Google Meet für diesen Termin.' : language === 'UK' ? 'У цієї події немає посилання Google Meet.' : 'У этого события нет ссылки Google Meet.');
      return;
    }
    await prepareBrowserNotifications();
    setStartReminderLessonId(lesson.eventId);
  }

  async function openMeetAfterSoniox(lesson: GroupLesson) {
    if (!lesson.meetUrl) return;
    try { await api.lessons.ensureGoogleMeetEvents(); } catch { /* Meet still opens. */ }
    const openedAt = Date.now();
    localStorage.setItem(STARTED_LESSON_KEY, lesson.eventId);
    localStorage.setItem(STARTED_LESSON_AT_KEY, String(openedAt));
    localStorage.removeItem(`${SONIOX_NOTIFICATION_PREFIX}${lesson.eventId}`);
    setStartedLessonId(lesson.eventId);
    setFinishedLessonId(null);
    setReturnedLessonId(null);
    setFinishReminderLessonId(null);
    setStartReminderLessonId(null);
    const tab = window.open(lesson.meetUrl, '_blank');
    if (tab) tab.opener = null;
  }

  function confirmSonioxStopped(lesson: GroupLesson) {
    setFinishedLessonId(lesson.eventId);
    setReturnedLessonId(lesson.eventId);
    setStartedLessonId(null);
    setFinishReminderLessonId(null);
    localStorage.removeItem(STARTED_LESSON_KEY);
    localStorage.removeItem(STARTED_LESSON_AT_KEY);
    void closeSonioxBrowserNotification(lesson.eventId);
  }

  function toBerlinParts(iso: string) {
    const parts = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit',
      day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(iso));
    const value = (type: string) => parts.find(item => item.type === type)?.value ?? '';
    return { date: `${value('year')}-${value('month')}-${value('day')}`, time: `${value('hour')}:${value('minute')}` };
  }

  function openTimeEditor(lesson: GroupLesson) {
    const fields = toBerlinParts(lesson.startsAt);
    setEditDate(fields.date);
    setEditTime(fields.time);
    setEditDuration(Math.max(1, Math.round((Date.parse(lesson.endsAt) - Date.parse(lesson.startsAt)) / 60000)));
    setExpandedLessonId(lesson.eventId);
  }

  async function saveTime(lesson: GroupLesson) {
    const value = new Date(`${editDate}T${editTime}:00`);
    if (!editDate || !editTime || !Number.isFinite(value.getTime()) || editDuration < 1 || editDuration > 1440) {
      setError(language === 'UK' ? 'Вкажіть коректну дату, час і тривалість від 1 до 1440 хвилин.' : 'Укажите корректную дату, время и длительность от 1 до 1440 минут.');
      return;
    }
    // Interpret the calendar entry as a Berlin wall-clock time, including DST.
    const naive = Date.parse(`${editDate}T${editTime}:00Z`);
    let start = NaN;
    for (let offset = -120; offset <= 120; offset += 30) {
      const candidate = new Date(naive + offset * 60000);
      const berlin = toBerlinParts(candidate.toISOString());
      if (berlin.date === editDate && berlin.time === editTime) { start = candidate.getTime(); break; }
    }
    if (!Number.isFinite(start)) { setError(language === 'UK' ? 'Такого часу не існує під час переведення годинника в Німеччині.' : 'Такое время не существует при переводе часов в Германии.'); return; }
    setEditBusy(true); setError(null);
    try {
      await api.lessons.updateSchedule(lesson.eventId, new Date(start).toISOString(),
        new Date(start + editDuration * 60000).toISOString());
      selectDate(editDate);
      await loadAll();
      setExpandedLessonId(null);
    } catch (error) { setError(toErrorMessage(error, t)); }
    finally { setEditBusy(false); }
  }

  async function deleteLesson(lesson: GroupLesson) {
    if (deletingLessonId) return;
    const confirmed = window.confirm(language === 'DE'
      ? `Unterricht „${lesson.title}“ aus dem Stundenplan entfernen? Ein zugehöriger Online-Raum wird für alle geschlossen. Materialien bleiben gespeichert. Nicht rückgängig zu machen.`
      : language === 'UK' ? `Видалити урок «${lesson.title}» з розкладу? Його онлайн-кімната закриється для всіх учасників. Матеріали збережуться. Цю дію не можна скасувати.` : `Удалить урок «${lesson.title}» из расписания? Его онлайн-комната закроется для всех участников. Материалы сохранятся. Это действие нельзя отменить.`);
    if (!confirmed) return;
    setDeletingLessonId(lesson.eventId);
    setError(null);
    try {
      await api.lessons.deleteLesson(lesson.eventId);
      // An already-successful deletion must not reappear if the subsequent
      // Google/Drive refresh temporarily fails.
      setLessons(current => current.filter(item => item.eventId !== lesson.eventId));
      setExpandedLessonId(null);
      if (startedLessonId === lesson.eventId) setStartedLessonId(null);
      await loadAll();
    } catch (error) {
      setError(error instanceof ApiRequestError && error.errorCode === 'CONFLICT'
        ? (language === 'DE' ? 'Dieser Unterricht konnte nicht gelöscht werden. Laden Sie die Seite neu und versuchen Sie es erneut.'
          : language === 'UK' ? 'Не вдалося видалити урок через конфлікт стану. Оновіть сторінку та спробуйте ще раз.' : 'Не удалось удалить урок из-за конфликта состояния. Обновите страницу и повторите попытку.')
        : toErrorMessage(error, t));
    }
    finally { setDeletingLessonId(null); }
  }

  function renderAgendaEntry(entry: AgendaEntry) {
    if(entry.kind==='regular') return renderLessonCard(entry.item);
    const item=entry.item;
    const expanded=expandedLessonId===item.eventId;
    return <SubstitutionLessonCard key={item.eventId} item={item} de={language==='DE'} expanded={expanded}
      startTime={formatStartTime(item.startsAt,language)} endTime={formatStartTime(item.endsAt,language)}
      onToggle={()=>setExpandedLessonId(expanded?null:item.eventId)}/>;
  }

  function renderLessonCard(lesson: GroupLesson) {
    const outgoing = substitutions.find(item=>item.eventId===lesson.eventId);
    const brief = lesson.groupId ? briefs[lesson.groupId] : undefined;
    const linkedGroup = Boolean(lesson.groupId && lesson.groupName);
    const selectedTarget = lesson.groupId ? `group:${lesson.groupId}` : lesson.studentId ? `student:${lesson.studentId}` : '';
    const expanded = expandedLessonId === lesson.eventId;
    const workbookJob = ownerWorkbookStatus?.eventId === lesson.eventId ? ownerWorkbookStatus : null;
    const workbookInProgress = workbookJob?.state === 'QUEUED' || workbookJob?.state === 'RUNNING';
    const workbookReady = readiness[lesson.eventId] === true
      || workbookJob?.state === 'SUCCEEDED' || workbookJob?.state === 'ALREADY_ATTACHED';
    const workbookEligibleToday = berlinDateKey(lesson.startsAt) === todayKey
      && Date.parse(lesson.startsAt) > Date.now();
    const workbookCanStart = Boolean(workbookJob?.enabled && selectedTarget && workbookEligibleToday
      && !workbookInProgress && !workbookReady && ownerWorkbookBusyId === null);
    const finished = finishedLessonId === lesson.eventId;
    const isShareableTrial = !lesson.groupId
      && (!lesson.studentId || invitedTrialIds.includes(lesson.eventId))
      && Date.parse(lesson.endsAt) + 60 * 60 * 1000 > Date.now();

    const kind = lesson.groupId ? (language === 'DE' ? 'Gruppenunterricht' : language === 'UK' ? 'Групове заняття' : 'Групповое занятие')
      : lesson.studentId ? (language === 'DE' ? 'Einzelunterricht' : language === 'UK' ? 'Індивідуальне заняття' : 'Индивидуальное занятие')
        : (language === 'DE' ? 'Probeunterricht' : language === 'UK' ? 'Пробний урок' : 'Пробный урок');
    return (
      <article key={lesson.eventId} className={"lesson-agenda-card" + (isShareableTrial ? " lesson-agenda-card--trial-share" : "") + (outgoing ? " lesson-agenda-card--substitution" : "")}>
        <div className="lesson-agenda-card__row">
          <Link className="lesson-agenda-card__link" to={'/teacher/lessons/' + encodeURIComponent(lesson.eventId)} aria-label={(language==='DE'?'Unterricht öffnen: ':language === 'UK' ? 'Відкрити урок: ' : 'Открыть урок: ')+lesson.title}>
            <div className="lesson-agenda-card__when"><strong>{formatStartTime(lesson.startsAt,language)}</strong><span>{formatStartTime(lesson.endsAt,language)}</span></div>
            <div className="lesson-agenda-card__info"><h3>{lesson.title}</h3><p>{lesson.groupName || kind}{lesson.groupId && (lesson.participantStudentIds?.length || brief?.group.students.length) ? ' · '+(lesson.participantStudentIds?.length || brief?.group.students.length)+' '+(language==='DE'?'Schüler':language === 'UK' ? 'учні' : 'ученика') : ''}</p></div>
            <span className="lesson-row-readiness">{outgoing ? <span className="lesson-substitution-label">{language==='DE'?'Abgegeben: ':language === 'UK' ? 'Передано: ' : 'Передан: '}{outgoing.substituteName}</span> : readiness[lesson.eventId] !== undefined && <span className={readiness[lesson.eventId]?'material-ready':'material-reminder'}>{!readiness[lesson.eventId] && <TeacherIcon name="difficulties"/>}{readiness[lesson.eventId]?(language==='DE'?'Materialien bereit':language === 'UK' ? 'Матеріали готові' : 'Материалы готовы'):(language==='DE'?'Materialien fehlen':language === 'UK' ? 'Матеріали не готові' : 'Материалы не готовы')}</span>}</span>
            <TeacherIcon name="chevronRight" />
          </Link>
          {isShareableTrial && <TrialAgendaCopyButton eventId={lesson.eventId} de={language === 'DE'} uk={language === 'UK'} />}
          <button className="teacher-icon-button lesson-row-menu" type="button" aria-label={(language === 'DE' ? 'Unterrichtseinstellungen: ' : language === 'UK' ? 'Налаштування уроку: ' : 'Настройки урока: ') + lesson.title} aria-expanded={expanded} aria-controls={'lesson-options-' + lesson.eventId} onClick={() => expanded ? setExpandedLessonId(null) : openTimeEditor(lesson)}>⋯</button>
        </div>
        {expanded && <div className="lesson-agenda-card__options" id={'lesson-options-' + lesson.eventId}>
          <div className="stack" style={{ gap: 8, marginBottom: 14 }}>
            <strong>{language === 'DE' ? 'Datum und Dauer bearbeiten (auch vergangene Stunden)' : language === 'UK' ? 'Змінити дату й тривалість (зокрема минулих уроків)' : 'Изменить дату и длительность (включая прошедшие уроки)'}</strong>
            <label>Дата / Datum <EuropeanDateInput value={editDate} onChange={setEditDate} /></label>
            <label>{language === 'UK' ? 'Час / Uhrzeit (Berlin)' : 'Время / Uhrzeit (Berlin)'} <Time24Input value={editTime} onChange={setEditTime} /></label>
            <label>{language === 'UK' ? 'Хвилини / Minuten' : 'Минуты / Minuten'} <input type="number" min="1" max="1440" value={editDuration} onChange={event => setEditDuration(Number(event.target.value))} /></label>
            <button className="btn btn--secondary" type="button" disabled={editBusy} onClick={() => void saveTime(lesson)}>
              {editBusy ? (language === 'UK' ? 'Зберігаємо…' : 'Сохраняем…') : language === 'DE' ? 'Änderungen speichern' : language === 'UK' ? 'Зберегти зміни' : 'Сохранить изменения'}
            </button>
            <button className="btn btn--ghost" type="button" disabled={deletingLessonId !== null}
              onClick={() => void deleteLesson(lesson)}>
              {deletingLessonId === lesson.eventId ? 'Удаляем…' : language === 'DE' ? 'Unterricht löschen' : language === 'UK' ? 'Видалити урок' : 'Удалить урок'}
            </button>
          </div>
        <label className="field" style={{ marginTop: 8, marginBottom: 0 }}>
          <span className="field__label" style={{ fontSize: 12 }}>{language === 'DE' ? 'Gruppe oder Schüler für diesen Termin' : language === 'UK' ? 'Група або учень для цієї події' : 'Группа или ученик для этого события'}</span>
          <select className="select" value={selectedTarget} onChange={(e) => void bindTarget(lesson, e.target.value)}>
            <option value="">{language === 'DE' ? 'Probeunterricht / keine Zuordnung' : language === 'UK' ? 'Пробний урок / без прив’язки' : 'Пробный урок / без привязки'}</option>
            {groups.length > 0 && <optgroup label={language === 'DE' ? 'Gruppen' : language === 'UK' ? 'Групи' : 'Группы'}>{groups.map((group) => <option key={group.id} value={`group:${group.id}`}>{group.name}</option>)}</optgroup>}
            {students.length > 0 && <optgroup label={language === 'DE' ? 'Schüler' : language === 'UK' ? 'Учні' : 'Ученики'}>{students.map((student) => <option key={student.id} value={`student:${student.id}`}>{student.fullName}</option>)}</optgroup>}
          </select>
        </label>
          {teacher?.id === OWNER_WORKBOOK_TEACHER_ID && (
            <div style={{ marginTop: 14, marginBottom: 10, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 8 }}>
              <button className="btn" type="button"
                style={{ backgroundColor: '#ff6a00', borderColor: '#ff6a00', color: '#fff', fontWeight: 800, minHeight: 44, paddingInline: 22 }}
                disabled={!workbookCanStart}
                onClick={() => void createOwnerWorkbook(lesson)}>
                {ownerWorkbookBusyId === lesson.eventId
                  ? (language === 'DE' ? 'Wird gestartet…' : language === 'UK' ? 'Запускаємо…' : 'Запускаем…')
                  : workbookInProgress
                    ? (language === 'DE' ? 'Arbeitsheft wird erstellt…' : language === 'UK' ? 'Створюємо зошит…' : 'Создаём тетрадь…')
                    : workbookReady
                      ? (language === 'DE' ? 'Arbeitsheft fertig' : language === 'UK' ? 'Зошит готовий' : 'Тетрадь готова')
                      : workbookJob?.state === 'FAILED'
                        ? (language === 'DE' ? 'Erneut erstellen' : language === 'UK' ? 'Повторити створення' : 'Повторить создание')
                        : (language === 'DE' ? 'Arbeitsheft erstellen' : language === 'UK' ? 'Створити зошит' : 'Создать тетрадь')}
              </button>
              {workbookReady ? (
                <Link to={`/lesson-workbook-preview/${OWNER_WORKBOOK_TEACHER_ID}/${encodeURIComponent(lesson.eventId)}`}>
                  {language === 'DE' ? 'Arbeitsheft und Lösungen öffnen' : language === 'UK' ? 'Відкрити зошит і відповіді' : 'Открыть тетрадь и ответы'}
                </Link>
              ) : workbookInProgress ? (
                <span className="muted" role="status">
                  {language === 'DE' ? 'Der Server erstellt die PDFs. Die Anzeige aktualisiert sich automatisch.' : language === 'UK' ? 'Сервер готує PDF і відповіді. Статус оновлюється автоматично.' : 'Сервер готовит PDF и ответы. Статус обновляется автоматически.'}
                </span>
              ) : !selectedTarget ? (
                <span className="muted" role="status">
                  {language === 'DE' ? 'Bitte zuerst einen Schüler oder eine Gruppe zuordnen.' : language === 'UK' ? 'Спочатку прив’яжіть учня або групу вище.' : 'Сначала привяжите ученика или группу выше.'}
                </span>
              ) : !workbookEligibleToday ? (
                <span className="muted">
                  {language === 'DE' ? 'Manuelle Erstellung ist nur vor dem heutigen Unterricht verfügbar.' : language === 'UK' ? 'Створення доступне лише до початку сьогоднішнього уроку.' : 'Создание доступно только до начала сегодняшнего урока.'}
                </span>
              ) : workbookJob?.state === 'AUTO_DISABLED' ? (
                <span className="muted" role="status">
                  {language === 'DE'
                    ? 'Die Automatik ist in der Schülerübersicht gestoppt. Sie können das Arbeitsheft manuell erstellen.'
                    : language === 'UK' ? 'Автогенерацію зупинено в огляді учня. Зошит можна створити вручну.' : 'Автогенерация остановлена в обзоре ученика. Тетрадь можно создать вручную.'}
                </span>
              ) : workbookJob?.state === 'NO_CONTEXT' || workbookJob?.state === 'SKIPPED' || workbookJob?.state === 'PARTIAL_SKIPPED' ? (
                <span className="muted" role="status">
                  {language === 'DE'
                    ? 'Ohne Monatsplan, vorherige Stunde oder abgegebene Hausaufgabe oder bei gestoppter Automatik wird kein persönliches Arbeitsheft automatisch erstellt.'
                    : language === 'UK' ? 'Без плану на місяць, попереднього уроку та зданого домашнього завдання, а також коли автогенерацію зупинено, персональний зошит автоматично не створюється.' : 'Без плана на месяц, прошлого урока и сданной домашки, а также при остановленной автогенерации персональная тетрадь автоматически не создаётся.'}
                </span>
              ) : workbookJob?.state === 'FAILED' ? (
                <span className="muted" role="status">
                  {language === 'DE' ? 'Die Erstellung ist fehlgeschlagen. Sie können sie erneut starten.' : language === 'UK' ? 'Генерація завершилася помилкою. Натисніть «Повторити створення».' : 'Генерация завершилась ошибкой. Нажмите «Повторить создание».'}
                </span>
              ) : workbookJob && !workbookJob.enabled ? (
                <span className="muted" role="status">
                  {language === 'DE' ? 'Der Generator ist auf dem Server deaktiviert.' : language === 'UK' ? 'Серверний генератор вимкнено.' : 'Серверный генератор отключён.'}
                </span>
              ) : !workbookJob && !ownerWorkbookError ? (
                <span className="muted" role="status">
                  {language === 'DE' ? 'Generatorstatus wird geprüft…' : language === 'UK' ? 'Перевіряємо готовність генератора…' : 'Проверяем готовность генератора…'}
                </span>
              ) : null}
              {ownerWorkbookError && <div className="banner banner--error" role="alert" style={{ width: '100%' }}>{ownerWorkbookError}</div>}
            </div>
          )}
          <div className="lesson-agenda-card__links">
            {substitutions.some(item=>item.eventId===lesson.eventId) && <strong>{language === 'DE' ? 'Vertretung: ' : language === 'UK' ? 'Заміна: ' : 'Замена: '}{substitutions.find(item=>item.eventId===lesson.eventId)?.substituteName}</strong>}
            {lesson.meetUrl && !substitutions.some(item=>item.eventId===lesson.eventId) && <button className="btn" type="button" data-mindcrafti-lesson-id={lesson.eventId} data-mindcrafti-group-id={lesson.groupId ?? ''} data-mindcrafti-student-id={lesson.studentId ?? ''} onClick={() => void requestStartLesson(lesson)}>{language === 'DE' ? 'Unterricht starten' : language === 'UK' ? 'Почати урок' : 'Начать урок'}</button>}
            {lesson.calendarUrl && <a className="btn btn--ghost" href={lesson.calendarUrl} target="_blank" rel="noreferrer">Google Calendar</a>}
          </div>
        {expanded && linkedGroup && !brief && <p role={briefError ? 'alert' : 'status'}>{briefError || (language === 'DE' ? 'Schülerdaten werden geladen…' : language === 'UK' ? 'Завантажуємо відомості про учнів…' : 'Загружаем сведения об учениках…')}{briefError && <button type="button" onClick={() => setBriefRetry(value => value + 1)}>{language === 'DE' ? 'Erneut versuchen' : language === 'UK' ? 'Повторити' : 'Повторить'}</button>}</p>}
        {expanded && linkedGroup && brief && lesson.groupId && (
          <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid var(--border)' }}>
            <div style={{ fontWeight: 750, marginBottom: 8 }}>{language === 'DE' ? 'Kurz vor dem Unterricht' : language === 'UK' ? 'Коротко перед уроком' : 'Кратко перед уроком'}</div>
            <div className="stack" style={{ gap: 8 }}>
              {brief.students.map((student) => <div key={student.studentId} style={{ fontSize: 12 }}><strong>{student.name}</strong><div className="muted" style={{ marginTop: 2 }}>{student.homeworkText}</div>{student.errorText && <div style={{ marginTop: 2 }}>{student.errorText}</div>}<div style={{ marginTop: 2 }}><strong>{language === 'DE' ? 'Empfehlung:' : language === 'UK' ? 'Рекомендація:' : 'Рекомендация:'}</strong> {student.recommendation}</div></div>)}
            </div>
            {brief.recentWorksheet && <div className="muted" style={{ marginTop: 10, fontSize: 12 }}>{brief.recentWorksheet.worksheetFilename}</div>}
            <Link className="btn btn--secondary" to={`/groups/${lesson.groupId}`} style={{ width: '100%', textAlign: 'center', marginTop: 10 }}>{language === 'DE' ? 'Gruppe / Material öffnen' : language === 'UK' ? 'Відкрити групу / матеріал' : 'Открыть группу / материал'}</Link>
          </div>
        )}

        </div>}

        {!stundoLook && finished && !returnedLessonId && linkedGroup && lesson.groupId && <TranscriptUpload eventId={lesson.eventId} target={{ kind: 'group', id: lesson.groupId, initialFolderId: brief?.group.googleDriveTranscriptFolderId ?? groups.find((group) => group.id === lesson.groupId)?.googleDriveTranscriptFolderId ?? null }} language={language} />}
        {!stundoLook && finished && !returnedLessonId && !linkedGroup && lesson.studentId && <TranscriptUpload eventId={lesson.eventId} target={{ kind: 'student', id: lesson.studentId, initialFolderId: students.find((student) => student.id === lesson.studentId)?.googleDriveTranscriptFolderId ?? null }} language={language} />}
        {!stundoLook && finished && !returnedLessonId && !linkedGroup && !lesson.studentId && teacher && <TranscriptUpload eventId={lesson.eventId} target={{ kind: 'trial', id: teacher.id, initialFolderId: teacher.googleDriveTrialTranscriptFolderId ?? null }} language={language} />}
      </article>
    );
  }

  const startReminderLesson = startReminderLessonId ? lessons.find((lesson) => lesson.eventId === startReminderLessonId) ?? null : null;
  const finishReminderLesson = finishReminderLessonId ? lessons.find((lesson) => lesson.eventId === finishReminderLessonId) ?? null : null;

  return (
    <div className="teacher-lessons-page">
      <div className="teacher-page-heading lesson-agenda-heading">
        <div><h1>{language === 'DE' ? 'Online-Unterricht' : language === 'UK' ? 'Онлайн-уроки' : 'Онлайн-уроки'}</h1>
          <p>{language === 'DE' ? 'Stundenplan und Unterrichtsmaterialien' : language === 'UK' ? 'Розклад і перехід до матеріалів уроку' : 'Расписание и переход к материалам урока'}</p>
        </div>
        <CreateLessonPanel students={students} groups={groups} selectedDate={selectedDayKey} disabled={optionsLoading || Boolean(optionsError)} onAddAssessment={ownerLook && !stundoLook ? () => setAssessmentRequest(n => n + 1) : undefined} onCreated={async (created) => {
          const lesson = created[0];
          if (!lesson) return;
          selectDate(berlinDateKey(lesson.startsAt));
          await loadAll();
          setCreatedCount(created.length);
          setCreatedLesson(lesson);
        }} />
      </div>
      {createdLesson && <div className="banner banner--success" role="status" style={{ marginBottom: 18 }}>
        {createdCount > 1 ? (language === 'DE' ? 'Unterrichtstermine erstellt: ' : language === 'UK' ? 'Створено уроків: ' : 'Создано уроков: ') + createdCount + '. ' : (language === 'DE' ? 'Unterricht erstellt: ' : language === 'UK' ? 'Урок створено: ' : 'Урок создан: ')}{createdLesson.title}.{' '}
        <Link to={'/teacher/lessons/' + encodeURIComponent(createdLesson.eventId)}>{language === 'DE' ? 'Unterricht öffnen' : language === 'UK' ? 'Відкрити урок' : 'Открыть урок'}</Link>
      </div>}

      {error && <div className="banner banner--error">{error}</div>}
      {optionsError && <div className="banner banner--error" role="alert">{optionsError} <button type="button" onClick={() => void loadAll()}>{language === 'DE' ? 'Erneut versuchen' : language === 'UK' ? 'Повторити завантаження' : 'Повторить загрузку'}</button></div>}
      {unsafeReturnContext && (
        <div className="banner banner--error" style={{ marginBottom: 14 }}>
          {language === 'DE'
            ? 'Der zurückgegebene Unterricht konnte nicht sicher zugeordnet werden. Öffne den richtigen Termin in Mindcrafti und lade die Transkription dort hoch.'
            : language === 'UK' ? 'Не вдалося безпечно визначити завершений урок. Відкрий потрібний урок у Mindcrafti і завантаж транскрипцію саме в нього.' : 'Не удалось безопасно определить завершённый урок. Открой нужный урок в Mindcrafti и загрузи транскрипцию именно в него.'}
        </div>
      )}

      {returnedLessonId && (
        <div className="panel" style={{ marginBottom: 18, padding: 22, border: '2px solid var(--teacher-selected-border, #ff6a00)', boxShadow: '0 12px 32px rgba(255,106,0,.10)' }}>
          <div style={{ fontSize: 24, fontWeight: 900, marginBottom: 6 }}>{language === 'DE' ? 'Unterricht beendet' : language === 'UK' ? 'Урок завершено' : 'Урок завершён'}</div>
          <div style={{ fontSize: 16, marginBottom: 14 }}>
            {returnedLesson?.title
              ? (language === 'DE' ? `${returnedLesson.title}. Lade jetzt die Soniox-Transkription hoch.` : language === 'UK' ? `${returnedLesson.title}. Тепер завантаж транскрипцію Soniox.` : `${returnedLesson.title}. Теперь загрузи транскрипцию Soniox.`)
              : (language === 'DE' ? 'Lade jetzt die Soniox-Transkription hoch.' : language === 'UK' ? 'Тепер завантаж транскрипцію Soniox.' : 'Теперь загрузи транскрипцию Soniox.')}
          </div>
          {returnedGroup ? (
            <TranscriptUpload eventId={returnedLesson?.eventId ?? returnedLessonId ?? ''} target={{ kind: 'group', id: returnedGroup.id, initialFolderId: returnedGroup.googleDriveTranscriptFolderId ?? null }} language={language} prominent />
          ) : returnedStudent ? (
            <TranscriptUpload eventId={returnedLesson?.eventId ?? returnedLessonId ?? ''} target={{ kind: 'student', id: returnedStudent.id, initialFolderId: returnedStudent.googleDriveTranscriptFolderId ?? null }} language={language} prominent />
          ) : teacher ? (
            <TranscriptUpload eventId={returnedLesson?.eventId ?? returnedLessonId ?? ''} target={{ kind: 'trial', id: teacher.id, initialFolderId: teacher.googleDriveTrialTranscriptFolderId ?? null }} language={language} prominent />
          ) : null}
        </div>
      )}

      <div className="calendar-view-control"><span>{language === 'DE' ? 'Kalenderansicht' : language === 'UK' ? 'Вигляд календаря' : 'Вид календаря'}</span><div role="group" aria-label={language === 'DE' ? 'Kalenderansicht' : language === 'UK' ? 'Вигляд календаря' : 'Вид календаря'}>{(['week','month'] as const).map(view=><button className="btn btn--secondary" type="button" key={view} aria-pressed={calendarView===view} onClick={()=>{setCalendarView(view);localStorage.setItem('mindcrafti.calendarView',view);}}>{view==='week' ? (language==='DE'?'Woche':language === 'UK' ? 'Тиждень' : 'Неделя') : (language==='DE'?'Monat':language === 'UK' ? 'Місяць' : 'Месяц')}</button>)}</div></div>
      <section className="lesson-agenda" aria-label={language === 'DE' ? 'Unterrichtsplan' : language === 'UK' ? 'Розклад уроків' : 'Расписание уроков'} aria-busy={loading}>
        <div className="lesson-calendar-panel" data-view={calendarView}><div className="lesson-agenda-navigation">
          <button className="lesson-agenda-arrow" type="button" aria-label={calendarView==='month' ? (language==='DE'?'Vorheriger Monat':language === 'UK' ? 'Попередній місяць' : 'Предыдущий месяц') : (language==='DE'?'Vorherige Woche':language === 'UK' ? 'Попередній тиждень' : 'Предыдущая неделя')} onClick={() => moveWeek(-1)}><TeacherIcon name="chevronLeft" /></button>
          <strong className="lesson-agenda-month">{formatMonthTitle(selectedDate,language)}{language === 'RU' ? ' г.' : ''}</strong>
          <button className="lesson-agenda-arrow" type="button" aria-label={calendarView==='month' ? (language==='DE'?'Nächster Monat':language === 'UK' ? 'Наступний місяць' : 'Следующий месяц') : (language==='DE'?'Nächste Woche':language === 'UK' ? 'Наступний тиждень' : 'Следующая неделя')} onClick={() => moveWeek(1)}><TeacherIcon name="chevronRight" /></button>
        </div>
        {calendarView === 'month' && <div className="lesson-calendar-weekdays" aria-hidden="true">{weekdayLabels(language).map(label=><span key={label}>{label}</span>)}</div>}
        <div className={"lesson-agenda-days" + (calendarView === 'month' ? ' lesson-agenda-days--month' : '')} role="group" aria-label={language === 'DE' ? 'Unterrichtstag auswählen' : language === 'UK' ? 'Вибрати день уроків' : 'Выбрать день уроков'}>
          {scheduleDays.map((day, index) => <button type="button" key={day.key} className={'lesson-agenda-day' + (day.key === todayKey ? ' is-today' : '') + (calendarView === 'month' && day.date.getUTCMonth() !== selectedDate.getUTCMonth() ? ' is-outside-month' : '')}
            aria-pressed={selectedDayKey === day.key} aria-label={formatAgendaDate(day.key, language) + ', ' + lessonCountText(day.lessons.length, language) + (schoolAssessments.some(x=>x.examDate===day.key)?(language === 'UK' ? ', контрольна' : ', контрольная'):'')} onClick={() => selectDate(day.key)}>
            {calendarView === 'week' && <span>{weekdayLabels(language)[index % 7]}</span>}<strong>{day.date.getUTCDate()}</strong>
            <i className={day.lessons.length > 0 ? 'has-lessons' : ''} aria-hidden="true" />
             {schoolAssessments.some(x=>x.examDate===day.key)&&<span className="school-assessment-day-indicator" aria-hidden="true">📝</span>}
          </button>)}
        </div>
        </div><div className="lesson-agenda-day-heading"><h2>{formatAgendaDate(selectedDayKey, language)}</h2><span>{lessonCountText(selectedLessons.length, language)}</span></div>
        {!stundoLook && <SchoolAssessmentAgenda language={language} students={students} selectedDate={selectedDayKey} onDemand={ownerLook} openRequest={assessmentRequest}
          events={schoolAssessments} onChanged={async()=>{setSchoolAssessments(await schoolAssessmentsApi.list());}} />}
         {refreshing && !loading && <p className="muted" role="status">{language === 'DE' ? 'Stundenplan wird aktualisiert…' : language === 'UK' ? 'Оновлюємо розклад…' : 'Обновляем расписание…'}</p>}
        {loading ? (expectedToday === 0
            // No lessons on this day last time: the empty block's own shape.
            ? <div className="lesson-agenda-empty mc-skeleton-real" role="status" aria-label={t('common.loading')}><strong><SkeletonText width={210} /></strong><p><SkeletonText width={300} /></p></div>
            // The real lesson cards, only empty and shimmering.
            : <div className="lesson-agenda-list mc-skeleton-real" role="status" aria-label={t('common.loading')}>
                {Array.from({ length: expectedToday }, (_, index) => <article key={index} className="lesson-agenda-card" aria-hidden="true">
                  <div className="lesson-agenda-card__row"><div className="lesson-agenda-card__link">
                    <div className="lesson-agenda-card__when"><strong><SkeletonText width={46} /></strong><span><SkeletonText width={36} /></span></div>
                    <div className="lesson-agenda-card__info"><h3><SkeletonText width={`${150 + ((index * 37) % 90)}px`} /></h3><p><SkeletonText width={170} /></p></div>
                  </div></div>
                </article>)}
              </div>)
           : selectedLessons.length ? <div className="lesson-agenda-list">{selectedLessons.map(renderAgendaEntry)}</div>
          : error ? <div className="teacher-empty-state"><button className="btn btn--secondary" type="button" onClick={() => void loadAll()}>{language === 'DE' ? 'Erneut versuchen' : language === 'UK' ? 'Повторити завантаження' : 'Повторить загрузку'}</button></div>
           : <div className="lesson-agenda-empty"><strong>{language === 'DE' ? 'Kein Unterricht geplant' : language === 'UK' ? 'На цей день уроків немає' : 'На этот день уроков нет'}</strong><p>{language === 'DE' ? 'Wähle einen anderen Tag oder plane einen neuen Unterricht.' : language === 'UK' ? 'Виберіть інший день або заплануйте нове заняття.' : 'Выберите другой день или запланируйте новое занятие.'}</p></div>}
      </section>
      {!stundoLook && <div className="lesson-agenda-integration">
      {connection?.connected !== true ? (
        <details className="lesson-calendar-option">
          <summary>{language === 'DE' ? 'Google Calendar verbinden (optional)' : language === 'UK' ? 'Підключити Google Calendar (необов’язково)' : 'Подключить Google Calendar (необязательно)'}</summary>
          <p className="muted">{language === 'DE' ? 'Kalendertermine werden zusätzlich zu den hier erstellten Unterrichten angezeigt.' : language === 'UK' ? 'Заняття з календаря відображатимуться разом з уроками, створеними тут.' : 'Занятия из календаря будут отображаться вместе с уроками, созданными здесь.'}</p>
          {connection?.authorizationUrl ? <a className="btn btn--secondary" href={connection.authorizationUrl}>{language === 'DE' ? 'Mit Google verbinden' : language === 'UK' ? 'Підключити Google Calendar' : 'Подключить Google Calendar'}</a> : <p className="muted">{language === 'DE' ? 'Die Synchronisierung ist derzeit nicht verfügbar. Du kannst Unterricht direkt hier erstellen.' : language === 'UK' ? 'Синхронізація поки недоступна. Створюйте уроки просто тут.' : 'Синхронизация пока недоступна. Создавайте уроки прямо здесь.'}</p>}
        </details>
      ) : (
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
          <div className="banner banner--success" style={{ margin: 0 }}>{language === 'DE' ? 'Google Calendar ist verbunden.' : language === 'UK' ? 'Google Calendar підключено.' : 'Google Calendar подключён.'}</div>
          <button className="btn btn--ghost" type="button" onClick={() => void disconnectCalendar()}>{language === 'DE' ? 'Trennen' : language === 'UK' ? 'Відключити календар' : 'Отключить календарь'}</button>
        </div>
      )}
      </div>}

      {startReminderLesson && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 10000, background: 'rgba(15,23,42,.55)', display: 'grid', placeItems: 'center', padding: 20 }}>
          <div className="panel" style={{ width: 'min(560px, 100%)', padding: 28, textAlign: 'center', boxShadow: '0 24px 70px rgba(15,23,42,.28)' }}>
            <div style={{ fontSize: 28, fontWeight: 900, marginBottom: 10 }}>{language === 'DE' ? 'Soniox einschalten' : language === 'UK' ? 'Увімкни Soniox' : 'Включи Soniox'}</div>
            <div style={{ fontSize: 17, lineHeight: 1.5, marginBottom: 20 }}>{language === 'DE' ? 'Starte jetzt die Soniox-Aufnahme. Erst danach öffnen wir Google Meet.' : language === 'UK' ? 'Спочатку запусти запис Soniox. Лише після цього відкривай Google Meet.' : 'Сначала запусти запись Soniox. Только после этого открывай Google Meet.'}</div>
            <div style={{ fontWeight: 800, marginBottom: 18 }}>{startReminderLesson.title} · {formatLessonTime(startReminderLesson.startsAt, startReminderLesson.endsAt, language)}</div>
            <div className="stack" style={{ gap: 10 }}>
              <button className="btn" type="button" onClick={() => void openMeetAfterSoniox(startReminderLesson)} style={{ width: '100%', minHeight: 52, fontSize: 16 }}>{language === 'DE' ? 'Soniox läuft — Google Meet öffnen' : language === 'UK' ? 'Soniox увімкнено: відкрити Google Meet' : 'Soniox включён — открыть Google Meet'}</button>
              <button className="btn btn--ghost" type="button" onClick={() => setStartReminderLessonId(null)} style={{ width: '100%' }}>{language === 'DE' ? 'Abbrechen' : language === 'UK' ? 'Скасувати' : 'Отмена'}</button>
            </div>
          </div>
        </div>
      )}

      {finishReminderLesson && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 10001, background: 'rgba(15,23,42,.62)', display: 'grid', placeItems: 'center', padding: 20 }}>
          <div className="panel" style={{ width: 'min(580px, 100%)', padding: 30, textAlign: 'center', boxShadow: '0 24px 70px rgba(15,23,42,.32)', border: '2px solid var(--teacher-selected-border, #ff6a00)' }}>
            <div style={{ fontSize: 30, fontWeight: 900, marginBottom: 10, color: 'var(--teacher-selected-text, #d94f00)' }}>{language === 'DE' ? 'Soniox stoppen' : language === 'UK' ? 'Зупини Soniox' : 'Останови Soniox'}</div>
            <div style={{ fontSize: 18, lineHeight: 1.5, marginBottom: 18 }}>{language === 'DE' ? 'Google Meet meldet, dass du den Anruf verlassen hast. Stoppe jetzt Soniox.' : language === 'UK' ? 'Google Meet повідомив, що ти вийшов із дзвінка. Зараз зупини запис Soniox.' : 'Google Meet сообщил, что ты вышел из звонка. Сейчас останови запись Soniox.'}</div>
            <div style={{ fontWeight: 800, marginBottom: 20 }}>{finishReminderLesson.title}</div>
            <div className="stack" style={{ gap: 10 }}>
              <button className="btn" type="button" onClick={() => confirmSonioxStopped(finishReminderLesson)} style={{ width: '100%', minHeight: 52, fontSize: 16 }}>{language === 'DE' ? 'Soniox gestoppt — Unterricht abschließen' : language === 'UK' ? 'Soniox зупинено: завершити урок' : 'Soniox остановлен — завершить урок'}</button>
              <button className="btn btn--secondary" type="button" onClick={() => setFinishReminderLessonId(null)} style={{ width: '100%' }}>{language === 'DE' ? 'Unterricht läuft noch' : language === 'UK' ? 'Урок ще триває' : 'Урок ещё идёт'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

async function prepareBrowserNotifications() {
  if (!('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) return;
  try {
    const config = await api.push.config();
    if (!config.enabled || !config.publicKey) return;
    const permission = Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission;
    if (permission !== 'granted') return;
    const registration = await navigator.serviceWorker.register('/sw.js');
    await navigator.serviceWorker.ready;
    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToArrayBuffer(config.publicKey) });
    const json = subscription.toJSON();
    if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) return;
    await api.push.subscribe({ endpoint: json.endpoint, p256dh: json.keys.p256dh, auth: json.keys.auth });
  } catch { /* Lesson flow continues without web push. */ }
}

function urlBase64ToArrayBuffer(base64String: string): ArrayBuffer {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const bytes = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) bytes[i] = rawData.charCodeAt(i);
  return bytes.buffer;
}

async function showSonioxBrowserNotification(lessonId: string, openedAt: number, title: string, language: 'DE' | 'RU' | 'UK') {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const storageKey = `${SONIOX_NOTIFICATION_PREFIX}${lessonId}`;
  const marker = String(openedAt);
  if (localStorage.getItem(storageKey) === marker) return;
  localStorage.setItem(storageKey, marker);
  const notificationTitle = language === 'DE' ? 'Soniox stoppen' : language === 'UK' ? 'Зупини Soniox' : 'Останови Soniox';
  const body = language === 'DE' ? `${title}: Du hast Google Meet verlassen. Stoppe jetzt die Soniox-Aufnahme.` : language === 'UK' ? `${title}: ти вийшов із Google Meet. Зупини запис Soniox.` : `${title}: ты вышел из Google Meet. Останови запись Soniox.`;
  try {
    if ('serviceWorker' in navigator) {
      const registration = await navigator.serviceWorker.ready;
      await registration.showNotification(notificationTitle, { body, icon: '/icon-192.png', badge: '/icon-192.png', tag: `soniox-stop-${lessonId}`, requireInteraction: true, data: { url: '/teacher/lessons' } });
      return;
    }
    new Notification(notificationTitle, { body, requireInteraction: true, tag: `soniox-stop-${lessonId}` });
  } catch { /* Mindcrafti modal remains fallback. */ }
}

async function closeSonioxBrowserNotification(lessonId: string) {
  try {
    if (!('serviceWorker' in navigator)) return;
    const registration = await navigator.serviceWorker.ready;
    const notifications = await registration.getNotifications({ tag: `soniox-stop-${lessonId}` });
    notifications.forEach((notification) => notification.close());
  } catch { /* no-op */ }
}

type TranscriptTarget = { kind: 'group' | 'student' | 'trial'; id: string; initialFolderId: string | null };

function TranscriptUpload({ eventId, target, language, prominent = false }: { eventId: string; target: TranscriptTarget; language: 'DE' | 'RU' | 'UK'; prominent?: boolean }) {
  const storageKey = target.kind === 'group'
    ? `mindcrafti.groupTranscriptFolder.${target.id}`
    : target.kind === 'student'
      ? `mindcrafti.studentTranscriptFolder.${target.id}`
      : `mindcrafti.trialTranscriptFolder.${target.id}`;
  const configuredFolderId = target.initialFolderId ?? localStorage.getItem(storageKey) ?? '';
  const [folderId, setFolderId] = useState(configuredFolderId);
  const [folderPickerOpen, setFolderPickerOpen] = useState(target.kind !== 'trial' && !configuredFolderId);
  const [drives, setDrives] = useState<DriveItem[]>([]);
  const [driveId, setDriveId] = useState('');
  const [folders, setFolders] = useState<DriveItem[]>([]);
  const [path, setPath] = useState<DriveItem[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (target.initialFolderId) {
      setFolderId(target.initialFolderId);
      localStorage.setItem(storageKey, target.initialFolderId);
    }
  }, [target.initialFolderId, storageKey]);

  useEffect(() => {
    if (!folderPickerOpen || drives.length > 0) return;
    driveApi.listSharedDrives().then(setDrives).catch((e) => setError(e instanceof Error ? e.message : String(e)));
  }, [folderPickerOpen, drives.length]);

  async function selectDrive(value: string) { setDriveId(value); setPath([]); setFolders(value ? await driveApi.listFolders(value) : []); }
  async function enter(folder: DriveItem) { setPath((current) => [...current, folder]); setFolders(await driveApi.listFolders(driveId, folder.id)); }

  async function saveCurrentFolder() {
    if (target.kind === 'trial') return;
    const current = path.length > 0 ? path[path.length - 1].id : driveId;
    if (!current) return;
    setError(null);
    try {
      if (target.kind === 'group') await api.groups.updateTranscriptFolder(target.id, current);
      else await api.students.updateTranscriptDriveFolder(target.id, current);
      localStorage.setItem(storageKey, current);
      setFolderId(current);
      setFolderPickerOpen(false);
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
  }

  async function upload() {
    if (!file || uploading) return;
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setError(language === 'DE' ? 'Bitte eine PDF-Transkription auswählen.' : language === 'UK' ? 'Вибери PDF-транскрипцію Soniox.' : 'Выбери PDF-транскрипцию Soniox.');
      return;
    }
    setUploading(true); setError(null); setMessage(null);
    try {
      // Mindcrafti is the primary source for the lesson transcript.
      // Google Drive remains a convenient archive copy.
      await lessonPreparationApi.uploadTranscript(eventId, file);
      if (folderId) {
        try {
          const result = await driveApi.upload(folderId, file);
          setMessage(language === 'DE'
            ? `Transkription im Unterricht gespeichert und in Google Drive archiviert: ${result.name}`
            : language === 'UK' ? `Транскрипцію збережено в уроці Mindcrafti та скопійовано в Google Drive: ${result.name}` : `Транскрипция сохранена в уроке Mindcrafti и скопирована в Google Drive: ${result.name}`);
        } catch (driveError) {
          setMessage(language === 'DE'
            ? 'Transkription ist im Unterricht gespeichert. Die Google-Drive-Kopie ist fehlgeschlagen.'
            : language === 'UK' ? 'Транскрипцію збережено в уроці Mindcrafti. Копію в Google Drive зберегти не вдалося.' : 'Транскрипция сохранена в уроке Mindcrafti. Копию в Google Drive сохранить не удалось.');
          setError(driveError instanceof Error ? driveError.message : String(driveError));
        }
      } else {
        setMessage(language === 'DE'
          ? 'Transkription ist im Unterricht gespeichert. Kein Google-Drive-Ordner ist eingerichtet.'
          : language === 'UK' ? 'Транскрипцію збережено в уроці Mindcrafti. Папку Google Drive не налаштовано, тому копію туди не створено.' : 'Транскрипция сохранена в уроке Mindcrafti. Папка Google Drive не настроена, поэтому копия туда не создавалась.');
      }
      setFile(null);
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setUploading(false); }
  }

  return (
    <div style={prominent ? { marginTop: 8 } : { marginTop: 10, paddingTop: 10, borderTop: '1px solid var(--border)' }}>
      <strong style={{ fontSize: prominent ? 16 : 12 }}>{target.kind === 'trial' ? (language === 'DE' ? 'Probeunterricht · Soniox-Transkription' : language === 'UK' ? 'Пробний урок · транскрипція Soniox' : 'Пробный урок · транскрипция Soniox') : (language === 'DE' ? 'Soniox-Transkription' : language === 'UK' ? 'Транскрипція Soniox' : 'Транскрипция Soniox')}</strong>
      {folderId && <div className="muted" style={{ marginTop: 4, fontSize: 12 }}>{target.kind === 'trial' ? (language === 'DE' ? 'Der Ordner für Probeunterricht ist eingerichtet.' : language === 'UK' ? 'Папку пробних уроків уже налаштував адміністратор.' : 'Папка пробных уроков уже настроена администратором.') : (language === 'DE' ? 'Zielordner ist gespeichert.' : language === 'UK' ? 'Папку для транскрипцій уже налаштовано.' : 'Папка для транскрипций уже настроена.')}</div>}
      {!folderId && <div className="banner banner--info" style={{ marginTop: 8, fontSize: 12 }}>
        {language === 'DE'
          ? 'Die Transkription wird trotzdem im Unterricht gespeichert. Ohne Drive-Ordner wird nur keine Archivkopie erstellt.'
          : language === 'UK' ? 'Транскрипція все одно збережеться в самому уроці. Без папки Drive просто не буде додаткової копії.' : 'Транскрипция всё равно сохранится в самом уроке. Без папки Drive просто не будет дополнительной копии.'}
      </div>}
      {error && <div className="banner banner--error" style={{ marginTop: 8 }}>{error}</div>}
      {message && <div className="banner banner--success" style={{ marginTop: 8 }}>{message}</div>}
      {target.kind !== 'trial' && (!folderId || folderPickerOpen) ? (
        <div className="stack" style={{ gap: 7, marginTop: 10 }}>
          <div style={{ fontSize: 13, fontWeight: 700 }}>{language === 'DE' ? 'Zielordner auswählen:' : language === 'UK' ? 'Вибери папку для транскрипцій:' : 'Выбери папку для транскрипций:'}</div>
          <select className="select" value={driveId} onChange={(e) => void selectDrive(e.target.value)}>
            <option value="">{language === 'DE' ? 'Drive auswählen' : language === 'UK' ? 'Виберіть спільний диск' : 'Выберите общий диск'}</option>
            {drives.map((drive) => <option key={drive.id} value={drive.id}>{drive.name}</option>)}
          </select>
          {driveId && <>{path.length > 0 && <div className="muted" style={{ fontSize: 12 }}>{path.map((item) => item.name).join(' / ')}</div>}{folders.map((folder) => <button key={folder.id} className="btn btn--ghost" type="button" onClick={() => void enter(folder)}>{folder.name}</button>)}<button className="btn btn--secondary" type="button" onClick={() => void saveCurrentFolder()}>{language === 'DE' ? 'Ordner speichern' : language === 'UK' ? 'Зберегти цю папку' : 'Сохранить эту папку'}</button></>}
        </div>
      ) : target.kind !== 'trial' ? <button className="btn btn--ghost" type="button" onClick={() => setFolderPickerOpen(true)} style={{ marginTop: 8 }}>{language === 'DE' ? 'Ordner ändern' : language === 'UK' ? 'Змінити папку' : 'Изменить папку'}</button> : null}
      <input className="input" type="file" accept=".pdf,application/pdf" style={{ marginTop: 10 }} onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
      <button className="btn" type="button" disabled={!file || uploading} onClick={() => void upload()} style={{ width: '100%', marginTop: 8, minHeight: prominent ? 50 : undefined }}>{uploading ? (language === 'DE' ? 'Speichern…' : language === 'UK' ? 'Завантажуємо…' : 'Загружаем…') : (language === 'DE' ? 'Transkription speichern' : language === 'UK' ? 'Завантажити транскрипцію' : 'Загрузить транскрипцию')}</button>
    </div>
  );
}

function buildStudentBrief(studentId: string, name: string, homeworks: Homework[], history: DailyReviewHistoryItem[], dueCards: number, uk = false): StudentBrief {
  const recentHomework = [...homeworks].filter((item) => item.hasWorksheet).sort((a, b) => b.startDate.localeCompare(a.startDate))[0];
  const recentHistory = [...history].sort((a, b) => b.date.localeCompare(a.date))[0];
  const wrongAnswers = recentHistory?.answers?.filter((answer) => !answer.correct) ?? [];
  const homeworkText = uk
    ? (!recentHomework ? 'Домашка: даних поки немає.' : recentHomework.submitted ? `Домашка: здана (${recentHomework.startDate}).` : `Домашка: не здана (${recentHomework.startDate}).`)
    : (!recentHomework ? 'Домашка: данных пока нет.' : recentHomework.submitted ? `Домашка: сдана (${recentHomework.startDate}).` : `Домашка: не сдана (${recentHomework.startDate}).`);
  const errorText = wrongAnswers.length > 0 ? `${uk ? 'Помилки' : 'Ошибки'}: ${wrongAnswers.slice(0, 2).map((answer) => answer.question).join('; ')}${wrongAnswers.length > 2 ? '…' : ''}` : null;
  const recommendation = uk
    ? (!recentHomework?.submitted ? 'На початку перевірити домашку.' : wrongAnswers.length > 0 ? 'Коротко розібрати повторювані помилки.' : dueCards > 0 ? 'Почати з короткого повторення.' : 'Швидко перевірити минулу тему й рухатися далі.')
    : (!recentHomework?.submitted ? 'В начале проверить домашку.' : wrongAnswers.length > 0 ? 'Коротко разобрать повторяющиеся ошибки.' : dueCards > 0 ? 'Начать с короткого повторения.' : 'Быстро проверить прошлую тему и идти дальше.');
  return { studentId, name, homeworkText, errorText, recommendation };
}

function formatMonthTitle(date: Date, language: 'DE' | 'RU' | 'UK') {
  const value = new Intl.DateTimeFormat(language === 'DE' ? 'de-DE' : language === 'UK' ? 'uk-UA' : 'ru-RU', { month: 'long', year: 'numeric', timeZone: 'Europe/Berlin' }).format(date).replace(/\sг\.$/, '');
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function dateFromKey(key: string) { return new Date(key + 'T12:00:00Z'); }
function formatAgendaDate(key: string, language: 'DE' | 'RU' | 'UK') {
  const date = dateFromKey(key);
  return new Intl.DateTimeFormat(language === 'DE' ? 'de-DE' : language === 'UK' ? 'uk-UA' : 'ru-RU', {
    day: 'numeric', month: 'long', timeZone: 'Europe/Berlin', ...(date.getUTCFullYear() !== Number(berlinDateKey(new Date().toISOString()).slice(0, 4)) ? { year: 'numeric' } as const : {}),
  }).format(date);
}
function lessonCountText(count: number, language: 'DE' | 'RU' | 'UK') {
  if (language === 'DE') return count + (count === 1 ? ' Termin' : ' Termine');
  const mod10 = count % 10, mod100 = count % 100;
  if (language === 'UK') return count + ' ' + (mod10 === 1 && mod100 !== 11 ? 'заняття' : mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14) ? 'заняття' : 'занять');
  return count + ' ' + (mod10 === 1 && mod100 !== 11 ? 'занятие' : mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14) ? 'занятия' : 'занятий');
}

function weekdayLabels(language: 'DE' | 'RU' | 'UK') {
  return language === 'DE'
    ? ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']
    : language === 'UK'
    ? ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд']
    : ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
}

function startOfWeekMonday(date: Date) { const day = date.getUTCDay(); const offset = day === 0 ? -6 : 1 - day; return addDays(startOfLocalDay(date), offset); }
function berlinDateKey(value: string) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Berlin',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(value));
  const year = parts.find((part) => part.type === 'year')?.value ?? '';
  const month = parts.find((part) => part.type === 'month')?.value ?? '';
  const day = parts.find((part) => part.type === 'day')?.value ?? '';
  return `${year}-${month}-${day}`;
}

function formatStartTime(value: string, language: 'DE' | 'RU' | 'UK') { return new Intl.DateTimeFormat(language === 'DE' ? 'de-DE' : language === 'UK' ? 'uk-UA' : 'ru-RU', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Berlin' }).format(new Date(value)); }
function formatLessonTime(start: string, end: string, language: 'DE' | 'RU' | 'UK') { const formatter = new Intl.DateTimeFormat(language === 'DE' ? 'de-DE' : language === 'UK' ? 'uk-UA' : 'ru-RU', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Berlin' }); return `${formatter.format(new Date(start))}–${formatter.format(new Date(end))}`; }
function startOfLocalDay(date: Date) { return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 12)); }
function addDays(date: Date, days: number) { return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + days, 12)); }
function localDateKey(date: Date) { return date.toISOString().slice(0, 10); }
