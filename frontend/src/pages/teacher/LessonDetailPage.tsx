import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../../api/client';
import { isNativeLesson, lessonDurationLabel, schoolDateKey } from '../../lib/lessonSchedule';
import { lessonPreparationApi, completedLessonApi, type CompletedLessonDocument } from '../../api/lessonPreparation';
import { aiPilotApi, type OwnerWorkbookStatus } from '../../api/aiPilot';
import { useAuth } from '../../auth/AuthContext';
import type { GroupLesson, Homework, LessonPreparation, StudentListItem } from '../../api/types';
import { toErrorMessage } from '../../lib/errors';
import { useI18n } from '../../i18n/I18nContext';
import { StartOnlineClassButton } from '../../features/online-classes/StartOnlineClassButton';
import { LessonClassArtifacts } from '../../features/online-classes/LessonClassArtifacts';
import { useProductMode } from '../../product/productMode';
import { GoogleDrivePdfPicker } from './GoogleDrivePdfPicker';
import { PersonalWorkbooksPanel } from './PersonalWorkbooksPanel';

type HomeworkSummary = {
  assigned: number;
  submitted: number;
  open: number;
  students: Array<{ id: string; name: string; assigned: number; submitted: number }>;
};

type LessonStudent = Pick<StudentListItem, 'id' | 'fullName' | 'chatGptProjectUrl'>;
type TextSectionKind = 'homework' | 'difficulties' | 'plan';
type MaterialKind = 'workbook' | 'answers' | 'transcript';
type TranscriptFile = { url: string; filename: string };

type LessonHomeworkItem = {
  studentId: string;
  studentName: string;
  homework: Homework;
};

type NoteGroup = {
  key: string;
  title: string;
  items: string[];
  student: boolean;
};

const NICK_AI_PILOT_TEACHER_ID = '14e3c7c1-1fc8-41bd-858a-6c20efdd957a';
const NO_CONTEXT_HINT = 'У ученика пока нет плана на месяц, прошлого урока и сданной домашки, поэтому тетрадь не создавалась автоматически и токены не тратились. Загрузите тетрадь вручную или добавьте план на месяц.';
const SKIPPED_HINT = 'Тетрадь не создавалась для учеников без плана и прошлых уроков, а также для учеников, у которых автогенерация остановлена в обзоре ученика. «Создать сейчас» запускает генерацию вручную.';
const AUTO_DISABLED_HINT = 'Автогенерация остановлена в обзоре ученика. Включите её там или нажмите «Создать сейчас».';
const NO_CONTEXT_HINT_UK = 'В учня поки немає плану на місяць, попереднього уроку і зданого домашнього завдання, тому зошит не створювався автоматично і токени не витрачалися. Завантажте зошит вручну або додайте план на місяць.';
const SKIPPED_HINT_UK = 'Зошит не створювався для учнів без плану і попередніх уроків, а також для учнів, у яких автогенерацію зупинено в огляді учня. «Створити зараз» запускає генерацію вручну.';
const AUTO_DISABLED_HINT_UK = 'Автогенерацію зупинено в огляді учня. Увімкніть її там або натисніть «Створити зараз».';

function manualTranscript(preparation: LessonPreparation): string {
  // An explicit null means there is no manual transcript. Only older API
  // responses without this field use the legacy combined display value.
  return preparation.manualTranscriptText === undefined
    ? preparation.transcriptText ?? ''
    : preparation.manualTranscriptText ?? '';
}

/** Create plain UTF-8 text, never HTML, and keep each URL bound to its lesson. */
function useAutomaticTranscriptFile(eventId: string, text: string | null | undefined, filename: string): TranscriptFile | null {
  const [loaded, setLoaded] = useState<{ eventId: string; text: string; url: string } | null>(null);
  useEffect(() => {
    if (!text?.trim()) { setLoaded(null); return; }
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
    setLoaded({ eventId, text, url });
    return () => URL.revokeObjectURL(url);
  }, [eventId, text]);
  return loaded?.eventId === eventId && loaded.text === text ? { url: loaded.url, filename } : null;
}

function transcriptDownloadFilename(eventId: string, lesson: GroupLesson | null): string {
  const ownedLesson = lesson?.eventId === eventId ? lesson : null;
  const title = ownedLesson?.title.trim().replace(/[^\p{L}\p{N} _.-]/gu, '_').replace(/[ .]+$/g, '').slice(0, 80);
  const date = ownedLesson?.startsAt && Number.isFinite(Date.parse(ownedLesson.startsAt))
    ? schoolDateKey(new Date(ownedLesson.startsAt)) : '';
  const fallback = eventId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120) || 'lesson';
  return `transcript-${date ? `${date}-` : ''}${title || fallback}.txt`;
}

export function LessonDetailPage() {
  const { eventId = '' } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const previewKind = searchParams.get('preview') === 'workbook' || searchParams.get('preview') === 'answers'
    ? searchParams.get('preview') as 'workbook' | 'answers' : null;
  const closePreview = () => {
    const next = new URLSearchParams(searchParams);
    next.delete('preview');
    setSearchParams(next, { replace: true });
  };
  const selectPreview = (kind: 'workbook' | 'answers') => {
    const next = new URLSearchParams(searchParams);
    next.set('preview', kind);
    setSearchParams(next, { replace: true });
  };
  const { language, t } = useI18n();
  const service = useProductMode() === 'STUNDO';
  const uk = language === 'UK';
  const { user } = useAuth();
  const isNickAiPilot = user?.id === NICK_AI_PILOT_TEACHER_ID;
  const [lesson, setLesson] = useState<GroupLesson | null>(null);
  const [allLessons, setAllLessons] = useState<GroupLesson[]>([]);
  const [allStudents, setAllStudents] = useState<StudentListItem[]>([]);
  const hasLessonAudience = Boolean(lesson?.studentId || lesson?.groupId);
  const modernClassroomEnabled = import.meta.env.VITE_MINDCRAFTI_LIVEKIT_ENABLED === 'true';
  const [lessonStudents, setLessonStudents] = useState<LessonStudent[]>([]);
  const [preparation, setPreparation] = useState<LessonPreparation | null>(null);
  const automaticTranscriptFile = useAutomaticTranscriptFile(eventId,
    preparation?.eventId === eventId ? preparation.sonioxTranscriptText : null, transcriptDownloadFilename(eventId, lesson));
  const [coveredMaterial, setCoveredMaterial] = useState('');
  const [homeworkNotes, setHomeworkNotes] = useState('');
  const [difficulties, setDifficulties] = useState('');
  const [lessonPlan, setLessonPlan] = useState('');
  const [transcriptText, setTranscriptText] = useState('');
  const [homeworkSummary, setHomeworkSummary] = useState<HomeworkSummary | null>(null);
  const [lessonHomeworks, setLessonHomeworks] = useState<LessonHomeworkItem[]>([]);
  const [workbookUrl, setWorkbookUrl] = useState<string | null>(null);
  const [answersUrl, setAnswersUrl] = useState<string | null>(null);
  const [transcriptUrl, setTranscriptUrl] = useState<string | null>(null);
  const [completedDocuments, setCompletedDocuments] = useState<CompletedLessonDocument[]>([]);
  const [uploadingCompleted, setUploadingCompleted] = useState(false);
  const [completedUploadError, setCompletedUploadError] = useState<string | null>(null);
  const [completedUploadSuccess, setCompletedUploadSuccess] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingWorkbook, setUploadingWorkbook] = useState(false);
  const [uploadingAnswers, setUploadingAnswers] = useState(false);
  const [uploadingTranscript, setUploadingTranscript] = useState(false);
  const [openingChatGpt, setOpeningChatGpt] = useState<MaterialKind | null>(null);
  const [archivingDrive, setArchivingDrive] = useState(false);
  const [aiConfigured, setAiConfigured] = useState<boolean | null>(null);
  const [aiModel, setAiModel] = useState('');
  const [aiRunning, setAiRunning] = useState<'prepare' | 'analyze' | null>(null);
  const [ownerWorkbook, setOwnerWorkbook] = useState<OwnerWorkbookStatus | null>(null);
  const [ownerWorkbookStarting, setOwnerWorkbookStarting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!eventId) return;
    let cancelled = false;
    void completedLessonApi.list(eventId)
      .then(items => { if (!cancelled) setCompletedDocuments(items); })
      .catch(() => { if (!cancelled) setCompletedUploadError(uk ? 'Не вдалося отримати список збережених документів. Оновіть сторінку.' : 'Не удалось получить список сохранённых документов. Обновите страницу.'); });
    return () => { cancelled = true; };
  }, [eventId]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(null);
      setTranscriptUrl(null);
      try {
        const [lessons, prep, allStudents] = await Promise.all([
          api.lessons.groupLessons(),
          lessonPreparationApi.get(eventId),
          api.students.list(),
        ]);
        if (cancelled) return;
        const currentLesson = lessons.find((item) => item.eventId === eventId) ?? null;
        setLesson(currentLesson);
        setAllLessons(lessons);
        setAllStudents(allStudents);
        setPreparation(prep);
        setCoveredMaterial(prep.coveredMaterial ?? '');
        setHomeworkNotes(prep.homeworkNotes ?? '');
        setDifficulties(prep.difficulties ?? '');
        setLessonPlan(prep.lessonPlan ?? '');
        setTranscriptText(manualTranscript(prep));

        if (prep.hasWorkbook) {
          try { if (!cancelled) setWorkbookUrl(await lessonPreparationApi.workbookUrl(eventId)); } catch { /* page still works */ }
        }
        if (prep.hasAnswers) {
          try { if (!cancelled) setAnswersUrl(await lessonPreparationApi.answersUrl(eventId)); } catch { /* page still works */ }
        }
        if (prep.transcriptFilename) {
          try {
            const url = await lessonPreparationApi.transcriptUrl(eventId);
            if (cancelled) URL.revokeObjectURL(url);
            else setTranscriptUrl(url);
          } catch { /* Automatic text remains available if the PDF cannot load. */ }
        }
        if (currentLesson) {
          const [summary, students, homeworkItems] = await Promise.all([
            buildHomeworkSummary(currentLesson),
            resolveLessonStudents(currentLesson, allStudents),
            buildLessonHomeworkDetails(currentLesson),
          ]);
          if (!cancelled) {
            setHomeworkSummary(summary);
            setLessonStudents(students);
            setLessonHomeworks(homeworkItems);
          }
        }
      } catch (e) {
        if (!cancelled) setError(toErrorMessage(e, t));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [eventId, t]);

  useEffect(() => {
    if (!isNickAiPilot) return;
    let cancelled = false;
    aiPilotApi.status()
      .then((status) => {
        if (cancelled) return;
        setAiConfigured(status.configured);
        setAiModel(status.model);
      })
      .catch(() => {
        if (!cancelled) setAiConfigured(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isNickAiPilot]);

  // The PDF pair is rendered entirely by Mindcrafti's server. Poll only
  // the current lesson; a successful job reloads the real attached files.
  useEffect(() => {
    if (!isNickAiPilot || !eventId) return;
    let cancelled = false;
    let previous = '';
    async function refresh() {
      try {
        const state = await aiPilotApi.workbookStatus(eventId);
        if (cancelled) return;
        setOwnerWorkbook(state);
        if (state.state === 'SUCCEEDED' && previous !== 'SUCCEEDED') {
          const updated = await lessonPreparationApi.get(eventId);
          if (cancelled) return;
          setPreparation(updated);
          if (updated.hasWorkbook) {
            try {
              const url = await lessonPreparationApi.workbookUrl(eventId);
              if (cancelled) URL.revokeObjectURL(url);
              else setWorkbookUrl(url);
            } catch { /* Material still saved; viewing may be retried. */ }
          }
          if (updated.hasAnswers) {
            try {
              const url = await lessonPreparationApi.answersUrl(eventId);
              if (cancelled) URL.revokeObjectURL(url);
              else setAnswersUrl(url);
            } catch { /* Material still saved; viewing may be retried. */ }
          }
        }
        previous = state.state;
      } catch { /* Other lesson features should work even without pilot. */ }
    }
    void refresh();
    const interval = window.setInterval(() => { void refresh(); }, 8000);
    return () => { cancelled = true; window.clearInterval(interval); };
  }, [eventId, isNickAiPilot]);

  async function generateOwnerWorkbook() {
    if (!isNickAiPilot || ownerWorkbookStarting) return;
    setOwnerWorkbookStarting(true);
    setError(null);
    try {
      const result = await aiPilotApi.generateWorkbook(eventId);
      setOwnerWorkbook(result);
      setMessage(result.state === 'QUEUED' || result.state === 'RUNNING'
        ? (uk ? 'Сервер Mindcrafti готує зошит і відповіді для цього уроку. Файли з’являться тут автоматично.' : 'Сервер Mindcrafti готовит тетрадь и ответы для этого урока. Файлы появятся здесь автоматически.')
        : result.state === 'ALREADY_ATTACHED'
          ? (uk ? 'Матеріали вже прикріплено, повторна генерація не потрібна.' : 'Материалы уже прикреплены, повторная генерация не нужна.')
          : result.state === 'NO_CONTEXT' ? (uk ? NO_CONTEXT_HINT_UK : NO_CONTEXT_HINT)
          : result.state === 'SKIPPED' || result.state === 'PARTIAL_SKIPPED' ? (uk ? SKIPPED_HINT_UK : SKIPPED_HINT)
          : (uk ? 'Генерація доступна лише для майбутніх уроків на сьогодні після 09:00.' : 'Генерация доступна только для предстоящих уроков на сегодня после 09:00.'));
    } catch (e) {
      setError(toErrorMessage(e, t));
    } finally {
      setOwnerWorkbookStarting(false);
    }
  }

  useEffect(() => () => {
    if (workbookUrl) URL.revokeObjectURL(workbookUrl);
  }, [workbookUrl]);

  useEffect(() => () => {
    if (answersUrl) URL.revokeObjectURL(answersUrl);
  }, [answersUrl]);

  useEffect(() => () => {
    if (transcriptUrl) URL.revokeObjectURL(transcriptUrl);
  }, [transcriptUrl]);

  const dateText = useMemo(() => {
    if (!lesson) return '';
    if (isNativeLesson(lesson)) {
      return new Intl.DateTimeFormat(uk ? 'uk-UA' : 'ru-RU', {
        weekday: 'long', day: '2-digit', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Berlin',
      }).format(new Date(lesson.startsAt)) + ' · ' + lessonDurationLabel(lesson, uk ? 'UK' : 'RU');
    }
    return new Intl.DateTimeFormat(uk ? 'uk-UA' : 'ru-RU', {
      weekday: 'long', day: '2-digit', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Berlin',
    }).format(new Date(lesson.startsAt));
  }, [lesson, uk]);

  function applyPreparation(updated: LessonPreparation) {
    setPreparation(updated);
    setCoveredMaterial(updated.coveredMaterial ?? '');
    setHomeworkNotes(updated.homeworkNotes ?? '');
    setDifficulties(updated.difficulties ?? '');
    setLessonPlan(updated.lessonPlan ?? '');
    setTranscriptText(manualTranscript(updated));
  }

  async function runAiPilot(action: 'prepare' | 'analyze') {
    if (!isNickAiPilot || aiRunning) return;
    setAiRunning(action);
    setError(null);
    setMessage(null);
    try {
      const saved = await lessonPreparationApi.update(eventId, { coveredMaterial, homeworkNotes, difficulties, lessonPlan, transcriptText });
      applyPreparation(saved);
      const updated = action === 'prepare'
        ? await aiPilotApi.prepareLesson(eventId)
        : await aiPilotApi.analyzeTranscript(eventId);
      applyPreparation(updated);
      setMessage(action === 'prepare'
        ? (uk ? 'AI підготував чернетку уроку за планом на місяць. Перевірте й відредагуйте її перед заняттям.' : 'AI подготовил черновик урока по плану месяца. Проверьте и отредактируйте его перед занятием.')
        : (uk ? 'AI розібрав транскрипцію і підготував чернетку домашнього завдання та напрям наступного уроку.' : 'AI разобрал транскрипцию и подготовил черновик домашки и направление следующего урока.'));
    } catch (e) {
      setError(toErrorMessage(e, t));
    } finally {
      setAiRunning(null);
    }
  }

  async function savePreparation() {
    if (saving) return;
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const updated = await lessonPreparationApi.update(eventId, { coveredMaterial, homeworkNotes, difficulties, lessonPlan, transcriptText });
      setPreparation(updated);
      setMessage(uk ? 'Інформацію для уроку збережено.' : 'Информация для урока сохранена.');
    } catch (e) {
      setError(toErrorMessage(e, t));
    } finally {
      setSaving(false);
    }
  }

  async function uploadCompletedPdf(file: File) {
    if (!eventId || uploadingCompleted) return;
    setCompletedUploadError(null);
    setCompletedUploadSuccess(null);
    setError(null);
    setMessage(null);
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setCompletedUploadError(uk ? 'Виберіть файл PDF.' : 'Выберите файл PDF.');
      return;
    }
    if (!file.size || file.size > 25 * 1024 * 1024) {
      setCompletedUploadError(uk ? 'PDF порожній або більший за 25 МБ. Виберіть файл розміром до 25 МБ.' : 'PDF пустой или больше 25 МБ. Выберите файл размером до 25 МБ.');
      return;
    }
    setUploadingCompleted(true);
    try {
      const uploaded = await completedLessonApi.uploadManual(eventId, file);
      const verified = await completedLessonApi.list(eventId);
      const present = verified.some(item => item.id === uploaded.id && item.boardId === 'manual-shared');
      if (!present) throw new Error(uk ? 'Сервер не підтвердив збереження PDF. Будь ласка, спробуйте ще раз.' : 'Сервер не подтвердил сохранение PDF. Пожалуйста, повторите попытку.');
      setCompletedDocuments(verified);
      setCompletedUploadSuccess(uk ? `Файл «${uploaded.filename}» збережено в пройденому уроці.` : `Файл «${uploaded.filename}» сохранён в пройденном уроке.`);
    } catch (e) {
      const detail = toErrorMessage(e, t);
      setCompletedUploadError(uk ? `Не вдалося завантажити PDF: ${detail}` : `Не удалось загрузить PDF: ${detail}`);
    } finally {
      setUploadingCompleted(false);
    }
  }

  async function uploadPdf(kind: MaterialKind, file: File) {
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setError(uk ? 'Потрібен PDF-файл.' : 'Нужен PDF-файл.');
      return;
    }
    if (kind === 'workbook' && uploadingWorkbook) return;
    if (kind === 'answers' && uploadingAnswers) return;
    if (kind === 'transcript' && uploadingTranscript) return;
    if (kind === 'workbook') setUploadingWorkbook(true);
    if (kind === 'answers') setUploadingAnswers(true);
    if (kind === 'transcript') setUploadingTranscript(true);
    setError(null);
    setMessage(null);
    try {
      const updated = kind === 'workbook'
        ? await lessonPreparationApi.uploadWorkbook(eventId, file)
        : kind === 'answers'
          ? await lessonPreparationApi.uploadAnswers(eventId, file)
          : await lessonPreparationApi.uploadTranscript(eventId, file);
      applyPreparation(updated);
      if (kind === 'workbook') setWorkbookUrl(await lessonPreparationApi.workbookUrl(eventId));
      if (kind === 'answers') setAnswersUrl(await lessonPreparationApi.answersUrl(eventId));
      if (kind === 'transcript') setTranscriptUrl(await lessonPreparationApi.transcriptUrl(eventId));
      setMessage(kind === 'workbook'
        ? (uk ? 'Робочий зошит оновлено.' : 'Рабочая тетрадь обновлена.')
        : kind === 'answers'
          ? (uk ? 'Відповіді для вчителя оновлено.' : 'Ответы для учителя обновлены.')
          : (uk ? 'PDF транскрипції збережено в уроці.' : 'PDF транскрипции сохранён в уроке.'));
    } catch (e) {
      setError(toErrorMessage(e, t));
    } finally {
      if (kind === 'workbook') setUploadingWorkbook(false);
      if (kind === 'answers') setUploadingAnswers(false);
      if (kind === 'transcript') setUploadingTranscript(false);
    }
  }

  async function archiveToDrive() {
    if (archivingDrive || (!preparation?.hasWorkbook && !preparation?.hasAnswers)) return;
    setArchivingDrive(true);
    setError(null);
    setMessage(null);
    try {
      await lessonPreparationApi.archiveToDrive(eventId);
      setMessage(uk ? 'PDF збережено в Google Drive. Копії в Mindcrafti залишаються основними.' : 'PDF сохранены в Google Drive. Копии в Mindcrafti остаются основными.');
    } catch (e) {
      setError(toErrorMessage(e, t));
    } finally {
      setArchivingDrive(false);
    }
  }

  async function editPdfInChatGpt(kind: MaterialKind, url: string | null, filename?: string | null) {
    if (!url || openingChatGpt) return;
    setOpeningChatGpt(kind);
    setError(null);
    setMessage(null);

    const singleStudentProject = lessonStudents.length === 1 ? lessonStudents[0].chatGptProjectUrl?.trim() : null;
    const chatUrl = singleStudentProject || 'https://chatgpt.com/';
    const chatTab = window.open(chatUrl, '_blank');
    if (chatTab) chatTab.opener = null;

    try {
      downloadObjectUrl(url, filename || (kind === 'workbook' ? 'lesson-workbook.pdf' : kind === 'answers' ? 'lesson-answers.pdf' : 'lesson-transcript.pdf'));
      const lessonLabel = lesson?.groupName
        ? `группы «${lesson.groupName}»`
        : lesson?.studentName
          ? `ученика ${lesson.studentName}`
          : 'этого урока';
      const instruction = kind === 'workbook'
        ? `Отредактируй прикреплённую рабочую тетрадь для ${lessonLabel}. Меняй только то, что я попрошу в чате. Сохрани формат страниц, структуру заданий и удобство для ученика. Верни результат снова PDF-файлом.`
        : kind === 'answers'
          ? `Отредактируй прикреплённый PDF с ответами для учителя к уроку ${lessonLabel}. Меняй только то, что я попрошу в чате. Сохрани соответствие рабочей тетради и верни результат снова PDF-файлом.`
          : `Проанализируй прикреплённую PDF-транскрипцию урока ${lessonLabel}. Используй именно этот документ как первичный источник фактов о проведённом уроке.`;
      try {
        await navigator.clipboard.writeText(instruction);
      } catch {
        // Clipboard can be unavailable; opening ChatGPT and downloading the file still works.
      }
      setMessage(uk ? 'PDF завантажено, ChatGPT відкрито, інструкцію для редагування скопійовано.' : 'PDF скачан, ChatGPT открыт, инструкция для редактирования скопирована.');
    } catch (e) {
      if (chatTab) chatTab.close();
      setError(toErrorMessage(e, t));
    } finally {
      setOpeningChatGpt(null);
    }
  }

  if (loading) return <p className="muted">{t('common.loading')}</p>;

  const previewUrl = previewKind === 'workbook' ? workbookUrl : previewKind === 'answers' ? answersUrl : null;
  const previewAttached = previewKind === 'workbook' ? preparation?.hasWorkbook : preparation?.hasAnswers;
  const previewFilename = previewKind === 'workbook' ? preparation?.workbookFilename : preparation?.answersFilename;

  return (
    <div style={{ maxWidth: 1320, margin: '0 auto' }}>
      {previewKind && (
        <section role="dialog" aria-modal="true" aria-label={uk ? 'Перегляд робочого зошита' : 'Просмотр рабочей тетради'}
          style={{ position: 'fixed', inset: 0, zIndex: 2000, background: 'var(--teacher-surface, #fff)', display: 'flex', flexDirection: 'column', padding: 'max(12px, env(safe-area-inset-top)) 12px max(12px, env(safe-area-inset-bottom))', gap: 12 }}>
          <header style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, justifyContent: 'space-between' }}>
            <div>
              <div style={{ fontSize: 12, color: 'var(--muted-text, #65758b)' }}>{lesson?.studentName ?? lesson?.groupName ?? 'Урок'}</div>
              <strong>{previewKind === 'workbook' ? (uk ? 'Робочий зошит' : 'Рабочая тетрадь') : (uk ? 'Відповіді для вчителя' : 'Ответы для учителя')}</strong>
            </div>
            <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
              {previewKind === 'workbook' && preparation?.hasAnswers &&
                <button type="button" className="btn btn--secondary" onClick={() => selectPreview('answers')}>{uk ? 'Відповіді для вчителя' : 'Ответы для учителя'}</button>}
              {previewKind === 'answers' && preparation?.hasWorkbook &&
                <button type="button" className="btn btn--secondary" onClick={() => selectPreview('workbook')}>{uk ? 'Робочий зошит' : 'Рабочая тетрадь'}</button>}
              {previewUrl &&
                <a className="btn btn--secondary" href={previewUrl} download={previewFilename || (previewKind === 'workbook' ? 'Arbeitsblatt.pdf' : 'Lehrerloesungen.pdf')}>{uk ? 'Завантажити PDF' : 'Скачать PDF'}</a>}
              <button type="button" className="btn" onClick={closePreview}>{uk ? 'Повернутися до уроку' : 'Вернуться к уроку'}</button>
            </div>
          </header>
          {previewUrl ? (
            <iframe title={previewKind === 'workbook' ? (uk ? 'PDF робочого зошита' : 'PDF рабочей тетради') : (uk ? 'PDF відповідей учителя' : 'PDF ответов учителя')}
              src={previewUrl} style={{ flex: 1, width: '100%', minHeight: 0, border: '1px solid var(--border, #ddd)', borderRadius: 10 }} />
          ) : (
            <div role="status" style={{ display: 'grid', placeItems: 'center', flex: 1, textAlign: 'center', padding: 24 }}>
              {previewAttached
                ? (uk ? 'Не вдалося автоматично відкрити PDF. Поверніться до уроку і спробуйте відкрити документ ще раз.' : 'Не удалось автоматически открыть PDF. Вернитесь к уроку и попробуйте открыть документ ещё раз.')
                : (uk ? 'Зошит ще не прикріплено до цього уроку. Коли генерація завершиться, документ з’явиться тут.' : 'Тетрадь ещё не прикреплена к этому уроку. Когда генерация завершится, документ появится здесь.')}
            </div>
          )}
        </section>
      )}
      <div className="lesson-detail-header">
        <div>
          <Link to="/teacher/lessons" className="muted">{uk ? '← Назад до розкладу' : '← Назад к расписанию'}</Link>
          <h1 style={{ margin: '10px 0 4px' }}>{lesson?.title ?? 'Урок'}</h1>
          <div className="muted">{dateText || (uk ? 'Подія Google Calendar' : 'Событие Google Calendar')}</div>
          {(lesson?.groupName || lesson?.studentName) && (
            <div style={{ marginTop: 8, fontWeight: 800, color: 'var(--teacher-selected-text, #d94f00)' }}>
              {lesson?.groupName ? `${uk ? 'Група' : 'Группа'}: ${lesson.groupName}` : `${uk ? 'Учень' : 'Ученик'}: ${lesson?.studentName}`}
            </div>
          )}
        </div>
        <div className="lesson-detail-actions">
          {!service && (preparation?.hasWorkbook || preparation?.hasAnswers) && (
            <button className="btn btn--ghost" type="button" onClick={() => void archiveToDrive()} disabled={archivingDrive}>
              {archivingDrive ? (uk ? 'Зберігаємо в Drive…' : 'Сохраняем в Drive…') : (uk ? 'Зберегти в Google Drive' : 'Сохранить в Google Drive')}
            </button>
          )}
          {lesson?.calendarUrl && <a className="btn btn--ghost" href={lesson.calendarUrl} target="_blank" rel="noreferrer">Google Calendar</a>}
          {lesson && modernClassroomEnabled && (
            <StartOnlineClassButton eventId={lesson.eventId} />
          )}
          {lesson?.meetUrl && <a className="btn btn--ghost" href={lesson.meetUrl} target="_blank" rel="noreferrer">{t('onlineClass.meetFallback')}</a>}
          {lesson && !hasLessonAudience && (
            <p className="muted" style={{ maxWidth: 340, fontSize: 13 }}>{language === 'DE'
              ? (modernClassroomEnabled
                ? 'Sie können die Tafel öffnen und den Unterricht ohne Schüler vorbereiten. Ordnen Sie einen Schüler zu und öffnen Sie den Unterricht danach erneut über «Online-Unterricht starten».'
                : 'Ordnen Sie diesem Unterricht einen Schüler zu, damit er teilnehmen kann.')
              : language === 'UK' ? (modernClassroomEnabled
                ? 'Можна відкрити дошку й підготувати урок без учня. Щоб підключити учня, призначте його цьому уроку і знову натисніть «Почати онлайн-урок».'
                : 'Щоб підключити учня, призначте його цьому уроку')
              : (modernClassroomEnabled
                ? 'Можно открыть доску и подготовить урок без ученика. Для подключения ученика назначьте его этому уроку и снова нажмите «Начать онлайн-урок».'
                : 'Для подключения ученика назначьте его этому уроку')}</p>
          )}
          {/* Retain the configured standalone board for lessons that do not use the video classroom. */}
          {user?.role === 'TEACHER' && lesson && import.meta.env.VITE_MINDCRAFTI_ONLINE_ENABLED === 'true' && !modernClassroomEnabled && (
            <Link className="btn btn--secondary" to={`/lesson-board/${encodeURIComponent(eventId)}`}>
              {uk ? 'Mindcrafti дошка (тест)' : 'Mindcrafti доска (тест)'}
            </Link>
          )}
        </div>
        {/* Renders nothing unless an online class was actually held. */}
        {eventId && <LessonClassArtifacts eventId={eventId} />}
      </div>

      {error && <div className="banner banner--error" style={{ marginBottom: 14 }}>{error}</div>}
      {message && <div className="banner banner--success" style={{ marginBottom: 14 }}>{message}</div>}


      {isNickAiPilot && (
        <section className="panel" style={{ padding: 18, margin: '0 0 18px', border: '1px solid var(--teacher-selected-border, #f0c7ad)', background: 'var(--teacher-selected, #fffaf7)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 14, alignItems: 'flex-start', flexWrap: 'wrap' }}>
            <div>
              <p style={{ margin: 0, fontSize: 12, fontWeight: 900, textTransform: 'uppercase', letterSpacing: '.06em', color: 'var(--teacher-selected-text, #d94f00)' }}>{uk ? 'AI-пілот Миколи' : 'AI пилот Николая'}</p>
              <h2 style={{ margin: '5px 0 4px' }}>{uk ? 'Автопідготовка уроку' : 'Автоподготовка урока'}</h2>
              <div className="muted" style={{ fontSize: 13, maxWidth: 760 }}>
                {uk ? 'Доступно лише вашому акаунту. AI використовує план на місяць, шкільний промт, попередній урок і збережену транскрипцію. Учням нічого автоматично не надсилається.' : 'Доступно только вашему аккаунту. AI использует план на месяц, школьный промт, прошлый урок и сохранённую транскрипцию. Ничего ученикам автоматически не отправляется.'}
              </div>
            </div>
            <span className={aiConfigured ? 'pill pill--learned' : 'pill'}>
              {aiConfigured === null ? (uk ? 'перевіряємо API' : 'проверяем API') : aiConfigured ? (uk ? `API готовий · ${aiModel}` : `API готов · ${aiModel}`) : (uk ? 'API ще не підключено' : 'API ещё не подключён')}
            </span>
          </div>
          <div className="row" style={{ gap: 10, flexWrap: 'wrap', marginTop: 14 }}>
            <button
              className="btn"
              type="button"
              disabled={!aiConfigured || aiRunning !== null}
              onClick={() => void runAiPilot('prepare')}
            >
              {aiRunning === 'prepare' ? (uk ? 'AI готує урок…' : 'AI готовит урок…') : (uk ? 'AI: підготувати урок' : 'AI подготовить урок')}
            </button>
            <button
              className="btn btn--secondary"
              type="button"
              disabled={!aiConfigured || aiRunning !== null || (!preparation?.hasTranscript && !transcriptText.trim())}
              onClick={() => void runAiPilot('analyze')}
            >
              {aiRunning === 'analyze' ? (uk ? 'AI розбирає урок…' : 'AI разбирает урок…') : (uk ? 'AI: розібрати транскрипцію і зробити домашнє завдання' : 'AI разобрать транскрипцию и сделать домашку')}
            </button>
          </div>
          {aiConfigured === false && (
            <div className="muted" style={{ marginTop: 10, fontSize: 12 }}>
              {uk ? 'Код пілота вже підключено. Для запуску залишилося додати OPENAI_API_KEY у backend Railway.' : 'Код пилота уже подключён. Для запуска осталось добавить OPENAI_API_KEY в backend Railway.'}
            </div>
          )}
        </section>
      )}

      {isNickAiPilot && (
        <section className="panel" style={{ marginBottom: 16, padding: 18 }}>
          <h2 style={{ margin: '0 0 8px' }}>{uk ? 'Робочий зошит на сьогодні' : 'Рабочая тетрадь на сегодня'}</h2>
          <p className="muted" style={{ fontSize: 13 }}>
            {uk
              ? 'Після 09:00 за Берліном сервер готує PDF і відповіді автоматично, якщо цей урок призначено на сьогодні. Пізній запис на сьогодні запускається одразу після створення. Інші дати не зачіпаються.'
              : 'После 09:00 по Берлину сервер готовит PDF и ответы автоматически, если этот урок назначен на сегодня. Поздняя запись на сегодня запускается сразу после создания. Другие даты не затрагиваются.'}
          </p>
          <div className="row" style={{ gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
            <button type="button" className="btn" onClick={() => void generateOwnerWorkbook()}
              disabled={ownerWorkbookStarting || !ownerWorkbook?.enabled
                || Boolean(preparation?.hasWorkbook || preparation?.hasAnswers)
                || ownerWorkbook?.state === 'QUEUED' || ownerWorkbook?.state === 'RUNNING'
                || ownerWorkbook?.state === 'SUCCEEDED'
                || !lesson || schoolDateKey(new Date(lesson.startsAt)) !== schoolDateKey(new Date())
                || new Date(lesson.startsAt).getTime() <= Date.now()}>
              {ownerWorkbookStarting ? (uk ? 'Запускаємо…' : 'Запускаем…')
                : ownerWorkbook?.state === 'QUEUED' || ownerWorkbook?.state === 'RUNNING'
                  ? (uk ? 'Створюється на сервері…' : 'Создаётся на сервере…') : (uk ? 'Створити зараз' : 'Создать сейчас')}
            </button>
            <span role="status" className="muted" style={{ fontSize: 13 }}>
              {ownerWorkbook?.state === 'SUCCEEDED' ? (uk ? 'Зошит і відповіді прикріплено' : 'Тетрадь и ответы прикреплены')
                : ownerWorkbook?.state === 'FAILED' ? (uk ? 'Помилка генерації. Можна повторити.' : 'Ошибка генерации. Можно повторить.')
                : ownerWorkbook?.state === 'QUEUED' ? (uk ? 'У черзі' : 'В очереди')
                : ownerWorkbook?.state === 'RUNNING' ? (uk ? 'Генерується PDF' : 'Генерируется PDF')
                : ownerWorkbook?.state === 'NO_CONTEXT' ? (uk ? 'Не створювався: немає контексту' : 'Не создавалась: нет контекста')
                : ownerWorkbook?.state === 'AUTO_DISABLED' ? (uk ? 'Автогенерацію зупинено' : 'Автогенерация остановлена')
                : ownerWorkbook?.state === 'SKIPPED' ? (uk ? 'Не створювався' : 'Не создавалась')
                : ownerWorkbook?.state === 'PARTIAL_SKIPPED' ? (uk ? 'Готово, крім пропущених учнів' : 'Готово, кроме пропущенных учеников')
                : preparation?.hasWorkbook || preparation?.hasAnswers ? (uk ? 'Матеріали вже прикріплено' : 'Материалы уже прикреплены')
                : ownerWorkbook?.enabled ? (uk ? 'Очікує генерації' : 'Ожидает генерации')
                : (uk ? 'Пілот поки вимкнено' : 'Пилот пока выключен')}
            </span>
          </div>
          {(ownerWorkbook?.state === 'NO_CONTEXT' || ownerWorkbook?.state === 'AUTO_DISABLED'
            || ownerWorkbook?.state === 'SKIPPED' || ownerWorkbook?.state === 'PARTIAL_SKIPPED') && (
            <p className="muted" style={{ fontSize: 12, marginTop: 8 }}>
              {ownerWorkbook.state === 'NO_CONTEXT' ? (uk ? NO_CONTEXT_HINT_UK : NO_CONTEXT_HINT)
                : ownerWorkbook.state === 'AUTO_DISABLED' ? (uk ? AUTO_DISABLED_HINT_UK : AUTO_DISABLED_HINT) : (uk ? SKIPPED_HINT_UK : SKIPPED_HINT)}
            </p>
          )}
          {ownerWorkbook?.state === 'FAILED' && (
            <p className="muted" style={{ fontSize: 12, marginTop: 8 }}>
              {uk ? 'Натисніть «Створити зараз», щоб повторити спробу без дублікатів.' : 'Нажмите «Создать сейчас», чтобы повторить попытку без дубликатов.'}
            </p>
          )}
        </section>
      )}

      <PersonalWorkbooksPanel eventId={eventId} lesson={lesson} lessons={allLessons} students={allStudents}
        onChanged={async () => {
          const latest = await api.lessons.savedGroupLessons();
          setAllLessons(latest);
          const updated = latest.find(item => item.eventId === eventId);
          if (updated) {
            setLesson(updated);
            setLessonStudents(allStudents.filter(student => updated.participantStudentIds.includes(student.id))
              .map(student => ({ id: student.id, fullName: student.fullName,
                chatGptProjectUrl: student.chatGptProjectUrl })));
          }
        }} />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 14, marginBottom: 18 }}>
        <MaterialPanel
          title={uk ? 'Робочий зошит' : 'Рабочая тетрадь'}
          subtitle={uk ? 'Матеріал, який використовується на уроці' : 'Материал, который используется на уроке'}
          filename={preparation?.workbookFilename}
          url={workbookUrl}
          emptyText={uk ? 'Робочий зошит ще не додано' : 'Рабочая тетрадь ещё не добавлена'}
          uploading={uploadingWorkbook}
          editingInChatGpt={openingChatGpt === 'workbook'}
          onUpload={(file) => void uploadPdf('workbook', file)}
          onEditInChatGpt={() => void editPdfInChatGpt('workbook', workbookUrl, preparation?.workbookFilename)}
        />
        <MaterialPanel
          title={uk ? 'Відповіді для вчителя' : 'Ответы для учителя'}
          subtitle={uk ? 'Розв’язки та підказки, які бачить лише вчитель' : 'Решения и подсказки, которые видит только учитель'}
          filename={preparation?.answersFilename}
          url={answersUrl}
          emptyText={uk ? 'Відповіді ще не додано' : 'Ответы ещё не добавлены'}
          uploading={uploadingAnswers}
          editingInChatGpt={openingChatGpt === 'answers'}
          onUpload={(file) => void uploadPdf('answers', file)}
          onEditInChatGpt={() => void editPdfInChatGpt('answers', answersUrl, preparation?.answersFilename)}
        />
        {!service && <MaterialPanel
          title={uk ? 'Транскрипція уроку' : 'Транскрипция урока'}
          subtitle={uk ? 'Текст і PDF транскрипції цього уроку' : 'Текст и PDF транскрипции этого урока'}
          filename={preparation?.transcriptFilename}
          url={transcriptUrl}
          automaticTranscriptFile={automaticTranscriptFile}
          emptyText={uk ? 'PDF транскрипції ще не додано' : 'PDF транскрипции ещё не добавлен'}
          uploading={uploadingTranscript}
          editingInChatGpt={openingChatGpt === 'transcript'}
          onUpload={(file) => void uploadPdf('transcript', file)}
          onEditInChatGpt={() => void editPdfInChatGpt('transcript', transcriptUrl, preparation?.transcriptFilename)}
        />}
        <section className="panel" style={{padding:20,margin:0,border:'1px solid #ffdfca'}}>
          <div style={{display:'flex',gap:12,alignItems:'flex-start',justifyContent:'space-between'}}>
            <div style={{display:'flex',gap:12,alignItems:'center'}}>
              <span style={{background:'#fff7ed',borderRadius:12,padding:'14px 9px',fontSize:22}}>PDF</span>
              <div><h2 style={{margin:0}}>{uk ? 'Пройдений урок' : 'Пройденный урок'}</h2><div className="muted" style={{fontSize:13,marginTop:4}}>{uk ? 'Документи із записами спільної дошки та кожного учня' : 'Документы с записями общей доски и каждого ученика'}</div></div>
            </div>
            <span style={{color:completedDocuments.length?'#138a48':'#778399',fontWeight:700,fontSize:12}}>{completedDocuments.length?'ГОТОВО':(uk ? 'НЕМАЄ ФАЙЛІВ' : 'НЕТ ФАЙЛОВ')}</span>
          </div>
          {(() => {
            const boardId = 'manual-shared';
            const item = completedDocuments.find(doc=>doc.boardId===boardId)
              ?? completedDocuments.find(doc=>doc.boardId==='board-1')
              ?? completedDocuments.find(doc=>doc.boardId==='imported-workbook')
              ?? completedDocuments[0];
            return <div style={{border:'1px solid #e5e7eb',borderRadius:16,padding:16,marginBottom:12}}>
              <strong style={{overflowWrap:'anywhere'}}>{item?.filename ?? (uk ? 'PDF ще не завантажено' : 'PDF ещё не загружен')}</strong>
              <div className="muted" style={{fontSize:13,marginTop:6}}>{item ? (item.boardId === 'board-1' ? (uk ? 'Автоматично збережена спільна дошка. Відкривається окремо.' : 'Автоматически сохранённая общая доска. Открывается отдельно.') : (uk ? 'Відкривається окремо, сторінка уроку залишається на місці.' : 'Открывается отдельно — страница урока остаётся на месте.')) : (uk ? 'Завантаж PDF із результатами уроку.' : 'Загрузи PDF с результатами урока.')}</div>
              {item && <button type="button" className="btn" style={{width:'100%',marginTop:12}} onClick={()=>void completedLessonApi.open(eventId,item.id)}>{uk ? 'Відкрити PDF ↗' : 'Открыть PDF ↗'}</button>}
            </div>;
          })()}
          <label className="btn btn--secondary" style={{display:'inline-flex',cursor:uploadingCompleted?'wait':'pointer'}}>
            {uploadingCompleted?(uk ? 'Завантажуємо…' : 'Загружаем…'):completedDocuments.some(doc=>doc.boardId==='manual-shared')?(uk ? 'Замінити PDF' : 'Заменить PDF'):(uk ? 'Завантажити PDF' : 'Загрузить PDF')}
            <input type="file" accept=".pdf,application/pdf" disabled={uploadingCompleted} style={{display:'none'}} onChange={e=>{const file=e.target.files?.[0];if(file)void uploadCompletedPdf(file);e.currentTarget.value='';}}/>
          </label>
          {completedUploadError && <p role="alert" style={{color:'#b91c1c',marginTop:10,fontSize:13}}>{completedUploadError}</p>}
          {completedUploadSuccess && <p role="status" style={{color:'#138a48',marginTop:10,fontSize:13}}>{completedUploadSuccess}</p>}
        </section>
      </div>

      <section className="panel" style={{padding:20,marginBottom:18}}>
        <h2 style={{marginTop:0}}>{uk ? 'Пройдений урок' : 'Пройденный урок'}</h2>
        <p className="muted">{uk ? 'Архів спільних і особистих дошок з усіма сторінками та записами. Оригінальний робочий зошит не змінюється.' : 'Архив общих и личных досок со всеми страницами и записями. Оригинальная рабочая тетрадь не меняется.'}</p>
        {completedDocuments.length === 0 ? <p className="muted">{uk ? 'PDF дошок з’являться тут після виходу вчителя або завершення уроку. Під час заняття можна натиснути «Зберегти документи уроку».' : 'PDF досок появятся здесь после выхода учителя или завершения урока. Во время занятия можно нажать «Сохранить документы урока».'}</p> :
          <div className="stack" style={{gap:8}}>{completedDocuments.map(item => (
            <div key={item.id} style={{display:'flex',gap:12,alignItems:'center',justifyContent:'space-between',flexWrap:'wrap'}}>
              <strong>{item.boardId === 'board-1' || item.boardId === 'manual-shared' ? (uk ? 'Спільна дошка' : 'Общая доска') : item.boardId === 'imported-workbook' ? (uk ? 'Матеріал уроку' : 'Материал урока') : item.boardId.startsWith('personal-workbook-') ? (uk ? 'Персональний аркуш' : 'Персональный лист') : (uk ? 'Особиста дошка учня' : 'Личная доска ученика')} · {item.filename}</strong>
              <button type="button" className="btn btn--secondary" onClick={() => void completedLessonApi.open(eventId!, item.id)}>{uk ? 'Відкрити PDF' : 'Открыть PDF'}</button>
            </div>
          ))}</div>}
        <button type="button" className="btn btn--secondary" style={{marginTop:12}} onClick={() => { if(eventId) void completedLessonApi.list(eventId).then(setCompletedDocuments).catch(e => setCompletedUploadError(toErrorMessage(e, t))); }}>{uk ? 'Оновити список документів' : 'Обновить список документов'}</button>
      </section>

      <div className="stack" style={{ gap: 14 }}>
        <section className="panel" style={{ padding: 20, margin: 0 }}>
          <h2 style={{ margin: '0 0 8px' }}><label htmlFor="lesson-covered-material">{uk ? 'Пройдений матеріал' : 'Пройденный материал'}</label></h2>
          <p className="muted" style={{ margin: '0 0 12px', fontSize: 13 }}>{uk ? 'Що розібрали на занятті і до чого повернутися наступного разу' : 'Что разобрали на занятии и к чему вернуться в следующий раз'}</p>
          <textarea id="lesson-covered-material" className="input" rows={5} maxLength={100000}
            value={coveredMaterial} onChange={event => setCoveredMaterial(event.target.value)}
            placeholder={uk ? 'Теми, завдання та результати уроку' : 'Темы, задания и результаты урока'} style={{ width: '100%', resize: 'vertical' }} />
        </section>
        <section className="panel" style={{ padding: 20, margin: 0 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'flex-start', flexWrap: 'wrap' }}>
            <div>
              <h2 style={{ margin: 0 }}>{uk ? 'Домашня робота' : 'Домашняя работа'}</h2>
              <div className="muted" style={{ marginTop: 4, fontSize: 13 }}>{uk ? 'Що було зроблено перед уроком і що потребує уваги' : 'Что было сделано перед уроком и что требует внимания'}</div>
            </div>
          </div>

          {homeworkSummary ? (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(90px, 1fr))', gap: 10, marginTop: 16 }}>
                <Stat value={homeworkSummary.assigned} label={uk ? 'видано' : 'выдано'} />
                <Stat value={homeworkSummary.submitted} label={uk ? 'здано' : 'сдано'} />
                <Stat value={homeworkSummary.open} label={uk ? 'не здано' : 'не сдано'} />
              </div>
              {homeworkSummary.students.length > 1 && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 8, marginTop: 12 }}>
                  {homeworkSummary.students.map((student) => (
                    <div key={student.id} style={{ border: '1px solid var(--border)', borderRadius: 12, padding: '10px 12px', background: 'var(--teacher-surface, #fff)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center' }}>
                        <strong>{student.name}</strong>
                        <span style={{ fontWeight: 800 }}>{student.submitted} / {student.assigned}</span>
                      </div>
                      <div className="muted" style={{ fontSize: 12, marginTop: 3 }}>{uk ? 'здано за останні завдання' : 'сдано за последние задания'}</div>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : <div className="muted" style={{ marginTop: 14 }}>{uk ? 'Немає прив’язаного учня або групи.' : 'Нет привязанного ученика или группы.'}</div>}

          {lessonHomeworks.length > 0 && (
            <div style={{ marginTop: 16, display: 'grid', gap: 8 }}>
              {lessonHomeworks.map(({ studentId, studentName, homework }) => (
                <Link
                  key={`${studentId}-${homework.id}`}
                  to={`/teacher/students/${studentId}/homeworks/${homework.id}`}
                  style={{ textDecoration: 'none', color: 'inherit', border: '1px solid var(--border)', borderRadius: 12, padding: '11px 12px', background: 'var(--teacher-surface, #fff)', display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}
                >
                  <div>
                    <strong>{studentName}</strong>
                    <div className="muted" style={{ fontSize: 12, marginTop: 3 }}>
                      {homework.worksheetFilename ?? (uk ? 'PDF-домашнє завдання' : 'PDF-домашка')} · {formatHomeworkDate(homework.startDate, uk)}
                    </div>
                  </div>
                  <span className={`pill ${homework.submitted ? 'pill--learned' : 'pill--pending'}`}>
                    {homework.submitted ? (uk ? 'здано' : 'сдано') : (uk ? 'не здано' : 'не сдано')}
                  </span>
                </Link>
              ))}
            </div>
          )}

          <div style={{ marginTop: 16 }}>
            <StructuredTextSection
              kind="homework"
              value={homeworkNotes}
              students={lessonStudents}
              onChange={setHomeworkNotes}
              placeholder={uk ? 'Наприклад: ## Мелісса: що здала, де помилилася; ## Софія: що здала; ## Загальне: що перевірити.' : 'Например: ## Мелисса — что сдала, где ошиблась; ## София — что сдала; ## Общее — что проверить.'}
              rows={6}
            />
          </div>
        </section>

        <section className="panel" style={{ padding: 20, margin: 0 }}>
          <div>
            <h2 style={{ margin: 0 }}>{uk ? 'Проблеми та труднощі' : 'Проблемы и сложности'}</h2>
            <div className="muted" style={{ marginTop: 4, fontSize: 13 }}>{uk ? 'Окремо по кожному учню: що не зрозумів, де помиляється і що перевірити' : 'Отдельно по каждому ученику — что не понял, где ошибается и что проверить'}</div>
          </div>
          <div style={{ marginTop: 16 }}>
            <StructuredTextSection
              kind="difficulties"
              value={difficulties}
              students={lessonStudents}
              onChange={setDifficulties}
              placeholder={uk ? 'Наприклад: ## Мелісса\\n- Від’ємні числа: плутає знаки...\\n## Софія\\n- Probe не автоматизована...\\n## Общее\\n- Дати 60 секунд самостійної роботи.' : "Например: ## Мелисса\\n- Отрицательные числа: путает знаки...\\n## София\\n- Probe не автоматизирована...\\n## Общее\\n- Дать 60 секунд самостоятельной работы."}
              rows={10}
            />
          </div>
        </section>

        {transcriptText && (
          <section className="panel" style={{ padding: 20, margin: 0 }}>
            <h2 style={{ margin: 0 }}>{uk ? 'Текст транскрипції вчителя' : 'Текст транскрипции преподавателя'}</h2>
            <textarea aria-label={uk ? 'Текст транскрипції вчителя' : 'Текст транскрипции преподавателя'} className="input" rows={8} value={transcriptText} onChange={(e) => setTranscriptText(e.target.value)} style={{ marginTop: 12, width: '100%', resize: 'vertical' }} />
          </section>
        )}

        <section className="panel" style={{ padding: 20, margin: 0 }}>
          <div>
            <h2 style={{ margin: 0 }}>{uk ? 'Рекомендований план уроку' : 'Рекомендованный план урока'}</h2>
            <div className="muted" style={{ marginTop: 4, fontSize: 13 }}>{uk ? 'План автоматично розкладається за часом, щоб його можна було швидко читати під час заняття' : 'План автоматически раскладывается по времени, чтобы его можно было быстро читать во время занятия'}</div>
          </div>
          <div style={{ marginTop: 16 }}>
            <StructuredTextSection
              kind="plan"
              value={lessonPlan}
              students={lessonStudents}
              onChange={setLessonPlan}
              placeholder={uk ? '0-15 хв: розминка... 15-25 хв: спільна числова пряма...' : '0–15 мин: разминка... 15–25 мин: общая числовая прямая...'}
              rows={11}
            />
          </div>
        </section>

        <div className="panel" style={{ padding: 14, margin: 0, display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          <div className="muted" style={{ fontSize: 13 }}>{uk ? 'Текст можна змінювати вручну. Після змін натисніть «Зберегти інформацію».' : 'Текст можно менять вручную. После изменения нажмите «Сохранить информацию».'}</div>
          <button className="btn" type="button" onClick={() => void savePreparation()} disabled={saving} style={{ minWidth: 220 }}>
            {saving ? (uk ? 'Зберігаємо…' : 'Сохраняем…') : (uk ? 'Зберегти інформацію' : 'Сохранить информацию')}
          </button>
        </div>
      </div>
    </div>
  );
}

function MaterialPanel({ title, subtitle, filename, url, automaticTranscriptFile, emptyText, uploading, editingInChatGpt, onUpload, onEditInChatGpt }: {
  title: string;
  subtitle: string;
  filename?: string | null;
  url: string | null;
  automaticTranscriptFile?: TranscriptFile | null;
  emptyText: string;
  uploading: boolean;
  editingInChatGpt: boolean;
  onUpload: (file: File) => void;
  onEditInChatGpt: () => void;
}) {
  const uk = useI18n().language === 'UK';
  const service = useProductMode() === 'STUNDO';
  const hasPdf = Boolean(url);
  const hasText = Boolean(automaticTranscriptFile);
  const uploadLabel = hasPdf ? (uk ? 'Замінити PDF' : 'Заменить PDF') : (uk ? 'Завантажити PDF' : 'Загрузить PDF');

  return (
    <section className="panel" style={{ padding: 20, margin: 0, minHeight: 210 }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
        <div aria-hidden="true" style={{ width: 44, height: 44, borderRadius: 12, display: 'grid', placeItems: 'center', background: 'var(--teacher-selected, #fff7ed)', fontSize: 22, flex: '0 0 auto' }}>{hasText && !hasPdf ? 'TXT' : 'PDF'}</div>
        <div style={{ minWidth: 0, flex: 1 }}>
          <h2 style={{ margin: 0, fontSize: 20 }}>{title}</h2>
          <div className="muted" style={{ marginTop: 3, fontSize: 12 }}>{subtitle}</div>
        </div>
        {(hasPdf || hasText) && <span className="pill pill--learned">готово</span>}
      </div>

      {hasPdf || hasText ? (
        <div style={{ marginTop: 16, border: '1px solid var(--border)', borderRadius: 14, padding: 14, background: 'var(--teacher-surface, #fff)' }}>
          <div style={{ fontWeight: 750, overflowWrap: 'anywhere' }}>{hasPdf ? filename || 'PDF-файл' : (uk ? 'Автоматична транскрипція.txt' : 'Автоматическая транскрипция.txt')}</div>
          <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>{hasPdf
            ? (uk ? 'PDF відкривається окремо, сторінка уроку залишається на місці.' : 'PDF открывается отдельно — страница урока остаётся на месте.')
            : (uk ? 'Файл відкривається в новій вкладці або завантажується як TXT.' : 'Файл открывается в новой вкладке или скачивается как TXT.')}</div>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
            {automaticTranscriptFile && <>
              <a className="btn" href={automaticTranscriptFile.url} target="_blank" rel="noopener noreferrer">{uk ? 'Відкрити файл ↗' : 'Открыть файл ↗'}</a>
              <a className="btn btn--secondary" href={automaticTranscriptFile.url} download={automaticTranscriptFile.filename}>{uk ? 'Завантажити TXT' : 'Скачать TXT'}</a>
            </>}
            {hasPdf && <a className="btn" href={url ?? undefined} target="_blank" rel="noopener noreferrer">{uk ? 'Відкрити PDF ↗' : 'Открыть PDF ↗'}</a>}
            {hasPdf && !service && <button className="btn btn--secondary" type="button" onClick={onEditInChatGpt} disabled={editingInChatGpt}>
              {editingInChatGpt ? (uk ? 'Відкриваємо…' : 'Открываем…') : (uk ? 'Редагувати в ChatGPT' : 'Редактировать в ChatGPT')}
            </button>}
          </div>
        </div>
      ) : (
        <div style={{ marginTop: 16, border: '2px dashed var(--teacher-selected-border, #f0c7ad)', borderRadius: 14, padding: 20, background: 'var(--teacher-selected, #fffaf7)' }}>
          <strong>{emptyText}</strong>
          <div className="muted" style={{ marginTop: 5, fontSize: 12 }}>{service ? (uk ? 'Виберіть PDF з комп’ютера.' : 'Выберите PDF с компьютера.') : uk ? 'Виберіть PDF з комп’ютера або з Google Drive.' : 'Выберите PDF с компьютера или из Google Drive.'}</div>
        </div>
      )}

      <div className="row" style={{ gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
        <GoogleDrivePdfPicker disabled={uploading} onSelect={onUpload} />
        <label className="btn btn--ghost" style={{ cursor: uploading ? 'default' : 'pointer' }}>
          {uploading ? (uk ? 'Завантажуємо…' : 'Загружаем…') : uploadLabel}
          <input type="file" accept="application/pdf,.pdf" hidden disabled={uploading} onChange={(e) => { const file = e.target.files?.[0]; if (file) onUpload(file); e.currentTarget.value = ''; }} />
        </label>
      </div>
    </section>
  );
}

function StructuredTextSection({ kind, value, students, onChange, placeholder, rows }: {
  kind: TextSectionKind;
  value: string;
  students: LessonStudent[];
  onChange: (value: string) => void;
  placeholder: string;
  rows: number;
}) {
  const uk = useI18n().language === 'UK';
  const [editing, setEditing] = useState(false);

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: editing ? 8 : 10 }}>
        <button className="btn btn--ghost" type="button" onClick={() => setEditing((current) => !current)}>
          {editing ? (uk ? 'Показати гарно' : 'Показать красиво') : (uk ? 'Редагувати текст' : 'Редактировать текст')}
        </button>
      </div>
      {editing ? (
        <div>
          <textarea className="input" rows={rows} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
          {kind !== 'plan' && (
            <div className="muted" style={{ marginTop: 7, fontSize: 12 }}>
              {uk ? <>Для ідеального розподілу можна писати заголовки <strong>## Ім’я учня</strong> і <strong>## Загальне</strong>. Старий звичайний текст теж розпізнається автоматично.</>
                : <>Для идеального разделения можно писать заголовки <strong>## Имя ученика</strong> и <strong>## Общее</strong>. Старый обычный текст тоже распознаётся автоматически.</>}
            </div>
          )}
        </div>
      ) : kind === 'plan' ? (
        <PlanPreview value={value} />
      ) : (
        <StudentNotesPreview value={value} students={students} />
      )}
    </div>
  );
}

function StudentNotesPreview({ value, students }: { value: string; students: LessonStudent[] }) {
  const uk = useI18n().language === 'UK';
  const groups = useMemo(() => buildNoteGroups(value, students), [value, students]);
  if (!value.trim()) return <div className="muted">{uk ? 'Поки немає нотаток.' : 'Пока нет заметок.'}</div>;

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 10 }}>
      {groups.map((group) => (
        <article key={group.key} style={{ border: '1px solid var(--border)', borderRadius: 14, padding: 14, background: group.student ? 'var(--teacher-surface, #fff)' : 'var(--teacher-selected, #fffaf7)' }}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 9 }}>
            <div aria-hidden="true" style={{ width: 30, height: 30, borderRadius: 999, display: 'grid', placeItems: 'center', background: group.student ? 'var(--teacher-selected, #fff7ed)' : 'var(--teacher-surface, #f8fafc)', fontWeight: 900 }}>
              {group.student ? studentInitial(group.title) : '•'}
            </div>
            <strong style={{ fontSize: 16 }}>{uk && !group.student ? COMMON_TITLE_UK[group.title] ?? group.title : group.title}</strong>
          </div>
          <ul style={{ margin: 0, paddingLeft: 20, display: 'grid', gap: 7, lineHeight: 1.45 }}>
            {group.items.map((item, index) => <li key={`${group.key}-${index}`}>{item}</li>)}
          </ul>
        </article>
      ))}
    </div>
  );
}

function PlanPreview({ value }: { value: string }) {
  const uk = useI18n().language === 'UK';
  if (!value.trim()) return <div className="muted">{uk ? 'План поки не заповнено.' : 'План пока не заполнен.'}</div>;
  const parsed = parsePlan(value);

  return (
    <div>
      {parsed.intro && (
        <div style={{ borderRadius: 14, padding: 14, background: 'var(--teacher-selected, #fffaf7)', border: '1px solid var(--teacher-selected-border, #f0c7ad)', lineHeight: 1.5, marginBottom: 12 }}>
          <strong>{uk ? 'Мета й основа уроку' : 'Цель и основа урока'}</strong>
          <div style={{ marginTop: 5 }}>{parsed.intro}</div>
        </div>
      )}
      {parsed.steps.length > 0 ? (
        <div style={{ display: 'grid', gap: 9 }}>
          {parsed.steps.map((step, index) => (
            <div key={`${step.time}-${index}`} style={{ display: 'grid', gridTemplateColumns: '95px minmax(0, 1fr)', gap: 12, alignItems: 'start', border: '1px solid var(--border)', borderRadius: 13, padding: 12, background: 'var(--teacher-surface, #fff)' }}>
              <div style={{ fontWeight: 900, color: 'var(--teacher-selected-text, #d94f00)' }}>{step.time}</div>
              <div style={{ lineHeight: 1.48 }}>{step.text}</div>
            </div>
          ))}
        </div>
      ) : (
        <ul style={{ margin: 0, paddingLeft: 20, display: 'grid', gap: 8, lineHeight: 1.5 }}>
          {splitStatements(value).map((item, index) => <li key={index}>{item}</li>)}
        </ul>
      )}
    </div>
  );
}

/** Titles of non-pupil note groups, shown in Ukrainian on screen when needed. */
const COMMON_TITLE_UK: Record<string, string> = { 'Общее для урока': 'Загальне для уроку', 'Сводка': 'Зведення' };

function buildNoteGroups(value: string, students: LessonStudent[]): NoteGroup[] {
  const explicit = parseExplicitNoteGroups(value, students);
  if (explicit.length > 0) return explicit;

  const buckets = new Map<string, string[]>();
  students.forEach((student) => buckets.set(student.id, []));
  const common: string[] = [];
  let lastOwner: string | null = null;

  for (const statement of splitStatements(value)) {
    const normalized = normalizeText(statement);
    if (isCommonStatement(normalized)) {
      common.push(statement);
      lastOwner = null;
      continue;
    }
    const matched = students.filter((student) => normalized.includes(studentStem(student.fullName)));
    if (matched.length > 1) {
      common.push(statement);
      lastOwner = null;
      continue;
    }
    if (matched.length === 1) {
      buckets.get(matched[0].id)?.push(statement);
      lastOwner = matched[0].id;
      continue;
    }
    if (lastOwner && buckets.has(lastOwner)) buckets.get(lastOwner)?.push(statement);
    else common.push(statement);
  }

  const groups: NoteGroup[] = students
    .map((student) => ({ key: student.id, title: student.fullName, items: buckets.get(student.id) ?? [], student: true }))
    .filter((group) => group.items.length > 0);
  if (common.length > 0) groups.push({ key: 'common', title: 'Общее для урока', items: common, student: false });
  if (groups.length === 0 && value.trim()) return [{ key: 'common', title: 'Сводка', items: splitStatements(value), student: false }];
  return groups;
}

function parseExplicitNoteGroups(value: string, students: LessonStudent[]): NoteGroup[] {
  const lines = value.replace(/\r/g, '').split('\n');
  const sections: Array<{ key: string; title: string; student: boolean; items: string[] }> = [];
  let current: { key: string; title: string; student: boolean; items: string[] } | null = null;
  let recognizedHeading = false;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    const headingMatch = line.match(/^#{1,3}\s+(.+?)\s*$/);
    if (headingMatch) {
      const heading = headingMatch[1].replace(/:$/, '').trim();
      const normalizedHeading = normalizeText(heading);
      const student = students.find((item) => normalizedHeading.includes(studentStem(item.fullName)) || studentStem(item.fullName).includes(normalizedHeading));
      const commonHeading = /^(общее|общая|для всех|группа|всем|загальне|загальна|для всіх|група|усім|всім)/u.test(normalizedHeading);
      if (student || commonHeading) {
        current = {
          key: student?.id ?? `common-${sections.length}`,
          title: student?.fullName ?? 'Общее для урока',
          student: Boolean(student),
          items: [],
        };
        sections.push(current);
        recognizedHeading = true;
        continue;
      }
    }
    const item = line.replace(/^[-–—•*]\s*/, '').trim();
    if (!item) continue;
    if (!current) {
      current = { key: 'common-before', title: 'Общее для урока', student: false, items: [] };
      sections.push(current);
    }
    current.items.push(item);
  }

  if (!recognizedHeading) return [];
  return sections.filter((section) => section.items.length > 0);
}

function parsePlan(value: string): { intro: string; steps: Array<{ time: string; text: string }> } {
  const normalized = value.replace(/\s+/g, ' ').trim();
  const timePattern = /(\d{1,3}\s*[–—-]\s*\d{1,3}\s*(?:мин(?:ут(?:ы)?)?|хв(?:илин(?:и)?)?))\s*:/giu;
  const matches = Array.from(normalized.matchAll(timePattern));
  if (matches.length === 0) return { intro: '', steps: [] };

  const firstIndex = matches[0].index ?? 0;
  const intro = normalized.slice(0, firstIndex).trim().replace(/[.;]\s*$/, '');
  const steps = matches.map((match, index) => {
    const start = (match.index ?? 0) + match[0].length;
    const end = index + 1 < matches.length ? (matches[index + 1].index ?? normalized.length) : normalized.length;
    return {
      time: match[1].replace(/\s+/g, ' '),
      text: normalized.slice(start, end).trim().replace(/^[-–—]\s*/, '').replace(/\s+$/, ''),
    };
  }).filter((step) => step.text.length > 0);
  return { intro, steps };
}

function splitStatements(value: string): string[] {
  return value
    .replace(/\r/g, '')
    .split(/\n+|(?<=[.!?])\s+(?=[А-ЯA-ZЁ0-9«(])/u)
    .map((item) => item.replace(/^[-–—•*]\s*/, '').trim())
    .filter(Boolean);
}

function studentStem(fullName: string): string {
  const firstName = normalizeText(fullName).split(' ')[0] ?? '';
  if (firstName.length <= 4) return firstName;
  if (/[ая]$/u.test(firstName)) return firstName.slice(0, -1);
  return firstName;
}

function normalizeText(value: string): string {
  return value.toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim();
}

function isCommonStatement(normalized: string): boolean {
  return /^(обеим|обоим|обеих|обоих|обе |оба |для обеих|для обоих|для группы|общее|всем |в группе|обом|обидвом|для обох|для групи|загальне|усім |всім |у групі|в групі)/u.test(normalized);
}

function studentInitial(name: string): string {
  return name.trim().charAt(0).toUpperCase() || '?';
}

function downloadObjectUrl(url: string, filename: string) {
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

function Stat({ value, label }: { value: number; label: string }) {
  return <div style={{ background: 'var(--teacher-selected, #fff7ed)', borderRadius: 12, padding: '11px 8px', textAlign: 'center' }}><div style={{ fontSize: 23, fontWeight: 900 }}>{value}</div><div className="muted" style={{ fontSize: 11 }}>{label}</div></div>;
}

async function resolveLessonStudents(lesson: GroupLesson, allStudents: StudentListItem[]): Promise<LessonStudent[]> {
  if (lesson.groupId) {
    const group = await api.groups.get(lesson.groupId);
    const memberIds = new Set(group.students.map((student) => student.id));
    return allStudents
      .filter((student) => memberIds.has(student.id))
      .map((student) => ({ id: student.id, fullName: student.fullName, chatGptProjectUrl: student.chatGptProjectUrl }));
  }
  if (lesson.studentId) {
    const student = allStudents.find((item) => item.id === lesson.studentId) ?? await api.students.get(lesson.studentId);
    return [{ id: student.id, fullName: student.fullName, chatGptProjectUrl: student.chatGptProjectUrl }];
  }
  return [];
}

async function buildLessonHomeworkDetails(lesson: GroupLesson): Promise<LessonHomeworkItem[]> {
  const targets: Array<{ id: string; fullName: string }> = [];
  if (lesson.groupId) {
    const group = await api.groups.get(lesson.groupId);
    targets.push(...group.students.map((student) => ({ id: student.id, fullName: student.fullName })));
  } else if (lesson.studentId) {
    const student = await api.students.get(lesson.studentId);
    targets.push({ id: student.id, fullName: student.fullName });
  } else {
    return [];
  }

  const lessonDate = localLessonDate(lesson.startsAt);
  const untilDate = plusDays(lessonDate, 7);
  const rows = await Promise.all(targets.map(async (student) => {
    const homeworks = await api.homeworks.listForStudent(student.id);
    return homeworks
      .filter((homework) => homework.hasWorksheet && homework.startDate >= lessonDate && homework.startDate <= untilDate)
      .map((homework) => ({ studentId: student.id, studentName: student.fullName, homework }));
  }));
  return rows.flat().sort((a, b) => a.homework.startDate.localeCompare(b.homework.startDate) || a.studentName.localeCompare(b.studentName));
}

function localLessonDate(value: string) {
  const date = new Date(value);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Berlin',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const read = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? '';
  return `${read('year')}-${read('month')}-${read('day')}`;
}

function plusDays(value: string, days: number) {
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`;
}

function formatHomeworkDate(value: string, uk = false) {
  const [year, month, day] = value.split('-').map(Number);
  return new Intl.DateTimeFormat(uk ? 'uk-UA' : 'ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' })
    .format(new Date(year, month - 1, day));
}

async function buildHomeworkSummary(lesson: GroupLesson): Promise<HomeworkSummary | null> {
  if (lesson.groupId) {
    const group = await api.groups.get(lesson.groupId);
    const rows = await Promise.all(group.students.map(async (student) => {
      const homeworks = await api.homeworks.listForStudent(student.id);
      return studentHomeworkRow(student.id, student.fullName, homeworks);
    }));
    return combine(rows);
  }
  if (lesson.studentId) {
    const student = await api.students.get(lesson.studentId);
    const homeworks = await api.homeworks.listForStudent(lesson.studentId);
    return combine([studentHomeworkRow(student.id, student.fullName, homeworks)]);
  }
  return null;
}

function studentHomeworkRow(id: string, name: string, homeworks: Homework[]) {
  const recent = homeworks.filter((item) => item.hasWorksheet).sort((a, b) => b.startDate.localeCompare(a.startDate)).slice(0, 5);
  return { id, name, assigned: recent.length, submitted: recent.filter((item) => item.submitted).length };
}

function combine(students: Array<{ id: string; name: string; assigned: number; submitted: number }>): HomeworkSummary {
  const assigned = students.reduce((sum, item) => sum + item.assigned, 0);
  const submitted = students.reduce((sum, item) => sum + item.submitted, 0);
  return { assigned, submitted, open: Math.max(0, assigned - submitted), students };
}
