import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../../api/client';
import { adminLessonsApi } from '../../api/adminLessons';
import type { GroupLesson, LessonPreparation, User } from '../../api/types';
import { useI18n } from '../../i18n/I18nContext';
import { toErrorMessage } from '../../lib/errors';
import { GoogleDrivePdfPicker } from '../teacher/GoogleDrivePdfPicker';

type MaterialKind = 'workbook' | 'answers';

export function AdminLessonDetailPage() {
  const { teacherId = '', eventId = '' } = useParams();
  const decodedEventId = useMemo(() => decodeURIComponent(eventId), [eventId]);
  const { t, language } = useI18n();
  const uk = language === 'UK';
  const [teacher, setTeacher] = useState<User | null>(null);
  const [lesson, setLesson] = useState<GroupLesson | null>(null);
  const [preparation, setPreparation] = useState<LessonPreparation | null>(null);
  const [homeworkNotes, setHomeworkNotes] = useState('');
  const [difficulties, setDifficulties] = useState('');
  const [lessonPlan, setLessonPlan] = useState('');
  const [workbookUrl, setWorkbookUrl] = useState<string | null>(null);
  const [answersUrl, setAnswersUrl] = useState<string | null>(null);
  const [transcriptUrl, setTranscriptUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<MaterialKind | null>(null);
  const [archivingDrive, setArchivingDrive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const [teachers, lessons, prep] = await Promise.all([
          api.teachers.list(),
          adminLessonsApi.list(teacherId),
          adminLessonsApi.getPreparation(teacherId, decodedEventId),
        ]);
        if (cancelled) return;
        setTeacher(teachers.find((item) => item.id === teacherId) ?? null);
        setLesson(lessons.find((item) => item.eventId === decodedEventId) ?? null);
        setPreparation(prep);
        setHomeworkNotes(prep.homeworkNotes ?? '');
        setDifficulties(prep.difficulties ?? '');
        setLessonPlan(prep.lessonPlan ?? '');

        if (prep.hasWorkbook) {
          try {
            const blob = await adminLessonsApi.workbook(teacherId, decodedEventId);
            if (!cancelled) setWorkbookUrl(URL.createObjectURL(blob));
          } catch { /* page remains usable */ }
        }
        if (prep.hasAnswers) {
          try {
            const blob = await adminLessonsApi.answers(teacherId, decodedEventId);
            if (!cancelled) setAnswersUrl(URL.createObjectURL(blob));
          } catch { /* page remains usable */ }
        }
        if (prep.hasTranscript) {
          try {
            const blob = await adminLessonsApi.transcript(teacherId, decodedEventId);
            if (!cancelled) setTranscriptUrl(URL.createObjectURL(blob));
          } catch { /* page remains usable */ }
        }
      } catch (e) {
        if (!cancelled) setError(toErrorMessage(e, t));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => { cancelled = true; };
  }, [teacherId, decodedEventId, t]);

  useEffect(() => () => { if (workbookUrl) URL.revokeObjectURL(workbookUrl); }, [workbookUrl]);
  useEffect(() => () => { if (answersUrl) URL.revokeObjectURL(answersUrl); }, [answersUrl]);
  useEffect(() => () => { if (transcriptUrl) URL.revokeObjectURL(transcriptUrl); }, [transcriptUrl]);

  async function save() {
    if (saving) return;
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const updated = await adminLessonsApi.updatePreparation(teacherId, decodedEventId, {
        homeworkNotes,
        difficulties,
        lessonPlan,
      });
      setPreparation(updated);
      setMessage(uk ? `Інформацію збережено прямо в урок викладача ${teacher?.fullName ?? ''}.` : `Информация сохранена прямо в урок преподавателя ${teacher?.fullName ?? ''}.`);
    } catch (e) {
      setError(toErrorMessage(e, t));
    } finally {
      setSaving(false);
    }
  }

  async function archiveToDrive() {
    if (archivingDrive || (!preparation?.hasWorkbook && !preparation?.hasAnswers)) return;
    setArchivingDrive(true);
    setError(null);
    setMessage(null);
    try {
      await adminLessonsApi.archiveToDrive(teacherId, decodedEventId);
      setMessage((uk ? 'PDF збережено в Google Drive. Копії в Mindcrafti залишаються основними.' : 'PDF сохранены в Google Drive. Копии в Mindcrafti остаются основными.'));
    } catch (e) {
      setError(toErrorMessage(e, t));
    } finally {
      setArchivingDrive(false);
    }
  }

  async function upload(kind: MaterialKind, file: File) {
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setError((uk ? 'Потрібен PDF-файл.' : 'Нужен PDF-файл.'));
      return;
    }
    if (uploading) return;
    setUploading(kind);
    setError(null);
    setMessage(null);
    try {
      const updated = kind === 'workbook'
        ? await adminLessonsApi.uploadWorkbook(teacherId, decodedEventId, file)
        : await adminLessonsApi.uploadAnswers(teacherId, decodedEventId, file);
      setPreparation(updated);

      const blob = kind === 'workbook'
        ? await adminLessonsApi.workbook(teacherId, decodedEventId)
        : await adminLessonsApi.answers(teacherId, decodedEventId);
      const url = URL.createObjectURL(blob);
      if (kind === 'workbook') setWorkbookUrl(url);
      else setAnswersUrl(url);

      setMessage(
        kind === 'workbook'
          ? (uk ? `Робочий зошит завантажено в урок ${teacher?.fullName ?? 'викладача'}.` : `Рабочая тетрадь загружена в урок ${teacher?.fullName ?? 'преподавателя'}.`)
          : (uk ? `Відповіді для вчителя завантажено в урок ${teacher?.fullName ?? 'викладача'}.` : `Ответы для учителя загружены в урок ${teacher?.fullName ?? 'преподавателя'}.`),
      );
    } catch (e) {
      setError(toErrorMessage(e, t));
    } finally {
      setUploading(null);
    }
  }

  if (loading) return <p className="muted">{uk ? 'Завантаження…' : 'Загрузка…'}</p>;

  return (
    <div style={{ maxWidth: 1200, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 14, alignItems: 'flex-start', flexWrap: 'wrap', marginBottom: 18 }}>
        <div>
          <Link className="muted" to={`/admin/lessons?teacherId=${teacherId}`}>{uk ? '← Усі уроки викладача' : '← Все уроки преподавателя'}</Link>
          <h1 style={{ margin: '10px 0 4px' }}>{lesson?.title ?? 'Урок'}</h1>
          <div className="muted">{uk ? 'Викладач: ' : 'Преподаватель: '}<strong>{teacher?.fullName ?? '—'}</strong></div>
          {lesson && <div className="muted" style={{ marginTop: 3 }}>{formatDateTime(lesson.startsAt, uk)} · {formatTime(lesson.startsAt, uk)}–{formatTime(lesson.endsAt, uk)}</div>}
          {(lesson?.groupName || lesson?.studentName) && (
            <div style={{ marginTop: 7, fontWeight: 800, color: '#d94f00' }}>
              {lesson?.groupName ? (uk ? `Група: ${lesson.groupName}` : `Группа: ${lesson.groupName}`) : (uk ? `Учень: ${lesson?.studentName}` : `Ученик: ${lesson?.studentName}`)}
            </div>
          )}
        </div>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <button className="btn" type="button" onClick={() => void save()} disabled={saving}>
            {saving ? (uk ? 'Зберігаємо…' : 'Сохраняем…') : (uk ? 'Зберегти інформацію' : 'Сохранить информацию')}
          </button>
          {(preparation?.hasWorkbook || preparation?.hasAnswers) && (
            <button className="btn btn--ghost" type="button" onClick={() => void archiveToDrive()} disabled={archivingDrive}>
              {archivingDrive ? (uk ? 'Зберігаємо в Drive…' : 'Сохраняем в Drive…') : (uk ? 'Зберегти в Google Drive' : (uk ? 'Зберегти в Google Drive' : 'Сохранить в Google Drive'))}
            </button>
          )}
          {lesson?.calendarUrl && <a className="btn btn--ghost" href={lesson.calendarUrl} target="_blank" rel="noreferrer">Google Calendar</a>}
        </div>
      </div>

      <div className="banner banner--info" style={{ marginBottom: 14 }}>
        {uk ? 'Ви редагуєте справжній урок викладача ' : 'Вы редактируете настоящий урок преподавателя '}<strong>{teacher?.fullName ?? '—'}</strong>{uk ? '. Завантажені PDF і збережена інформація одразу будуть видні в його акаунті.' : '. Загруженные PDF и сохранённая информация сразу будут видны в его аккаунте.'}
      </div>

      {error && <div className="banner banner--error" style={{ marginBottom: 14 }}>{error}</div>}
      {message && <div className="banner banner--success" style={{ marginBottom: 14 }}>{message}</div>}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 14, marginBottom: 16 }}>
        <AdminMaterialCard
          title={uk ? 'Робочий зошит' : 'Рабочая тетрадь'}
          description={uk ? 'PDF, за яким викладач веде урок' : 'PDF, по которому преподаватель ведёт урок'}
          filename={preparation?.workbookFilename}
          url={workbookUrl}
          uploading={uploading === 'workbook'}
          onUpload={(file) => void upload('workbook', file)}
        />
        <AdminMaterialCard
          title={uk ? 'Відповіді для вчителя' : 'Ответы для учителя'}
          description={uk ? 'Докладні розв’язки та підказки для викладача' : 'Подробные решения и подсказки для преподавателя'}
          filename={preparation?.answersFilename}
          url={answersUrl}
          uploading={uploading === 'answers'}
          onUpload={(file) => void upload('answers', file)}
        />
        <AdminMaterialCard
          title={uk ? 'Транскрипція уроку' : 'Транскрипция урока'}
          description={uk ? 'Оригінальний PDF Soniox, прив’язаний саме до цього уроку' : 'Оригинальный PDF Soniox, привязанный именно к этому уроку'}
          filename={preparation?.transcriptFilename}
          url={transcriptUrl}
          uploading={false}
        />
      </div>

      <div className="stack" style={{ gap: 14 }}>
        <EditorCard
          title={uk ? 'Що було з домашкою' : 'Что было с домашкой'}
          hint={uk ? 'Що здано, що не здано, результати карток і важливі спостереження перед уроком.' : 'Что сдано, что не сдано, результаты карточек и важные наблюдения перед уроком.'}
          value={homeworkNotes}
          onChange={setHomeworkNotes}
          rows={7}
        />
        <EditorCard
          title={uk ? 'Проблеми та труднощі' : 'Проблемы и сложности'}
          hint={uk ? 'Окремо вкажіть, чого не зрозумів кожен учень і які помилки повторюються.' : 'Отдельно укажите, что не понял каждый ученик и какие ошибки повторяются.'}
          value={difficulties}
          onChange={setDifficulties}
          rows={10}
        />
        <EditorCard
          title={uk ? 'Рекомендований план уроку' : 'Рекомендованный план урока'}
          hint={uk ? 'Що робити на уроці, у якому порядку і на що звернути увагу викладачеві.' : 'Что делать на уроке, в каком порядке и на что обратить внимание преподавателю.'}
          value={lessonPlan}
          onChange={setLessonPlan}
          rows={12}
        />

        <section className="panel" style={{ padding: 16, margin: 0, display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          <div className="muted" style={{ fontSize: 13 }}>{uk ? 'Окремої адмінської копії немає: ви змінюєте саме підготовку викладача.' : 'Отдельной админской копии нет — вы меняете именно подготовку преподавателя.'}</div>
          <button className="btn" type="button" onClick={() => void save()} disabled={saving} style={{ minWidth: 230 }}>
            {saving ? (uk ? 'Зберігаємо…' : 'Сохраняем…') : (uk ? 'Зберегти інформацію' : 'Сохранить информацию')}
          </button>
        </section>
      </div>
    </div>
  );
}

function AdminMaterialCard({ title, description, filename, url, uploading, onUpload }: {
  title: string;
  description: string;
  filename?: string | null;
  url: string | null;
  uploading: boolean;
  onUpload?: (file: File) => void;
}) {
  const uk = useI18n().language === 'UK';
  return (
    <section className="panel" style={{ padding: 18, margin: 0 }}>
      <h2 style={{ margin: 0, fontSize: 20 }}>{title}</h2>
      <div className="muted" style={{ marginTop: 4, fontSize: 13 }}>{description}</div>

      {url ? (
        <div style={{ marginTop: 14, border: '1px solid var(--border)', borderRadius: 12, padding: 13, background: '#fff' }}>
          <div style={{ fontWeight: 800, overflowWrap: 'anywhere' }}>{filename || 'PDF-файл'}</div>
          <a className="btn" href={url} target="_blank" rel="noopener noreferrer" style={{ marginTop: 10 }}>{uk ? 'Відкрити PDF ↗' : 'Открыть PDF ↗'}</a>
        </div>
      ) : (
        <div style={{ marginTop: 14, border: '2px dashed #f0c7ad', borderRadius: 12, padding: 16, background: '#fffaf7' }}>
          <strong>{uk ? 'PDF ще не додано' : 'PDF ещё не добавлен'}</strong>
          <div className="muted" style={{ marginTop: 4, fontSize: 12 }}>{uk ? 'Можна завантажити з комп’ютера або вибрати з Google Drive.' : 'Можно загрузить с компьютера или выбрать из Google Drive.'}</div>
        </div>
      )}

      {onUpload && (
        <div className="row" style={{ gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
          <GoogleDrivePdfPicker disabled={uploading} onSelect={onUpload} />
          <label className="btn btn--ghost" style={{ cursor: uploading ? 'default' : 'pointer' }}>
            {uploading ? (uk ? 'Завантажуємо…' : 'Загружаем…') : url ? (uk ? 'Замінити PDF' : 'Заменить PDF') : (uk ? 'Завантажити PDF' : 'Загрузить PDF')}
            <input
              type="file"
              accept="application/pdf,.pdf"
              hidden
              disabled={uploading}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onUpload(file);
                e.currentTarget.value = '';
              }}
            />
          </label>
        </div>
      )}
    </section>
  );
}

function EditorCard({ title, hint, value, onChange, rows }: {
  title: string;
  hint: string;
  value: string;
  onChange: (value: string) => void;
  rows: number;
}) {
  return (
    <section className="panel" style={{ padding: 18, margin: 0 }}>
      <h2 style={{ margin: 0 }}>{title}</h2>
      <div className="muted" style={{ margin: '4px 0 12px', fontSize: 13 }}>{hint}</div>
      <textarea className="input" rows={rows} value={value} onChange={(e) => onChange(e.target.value)} />
    </section>
  );
}

function formatDateTime(value: string, uk = false) {
  return new Intl.DateTimeFormat(uk ? 'uk-UA' : 'ru-RU', { weekday: 'long', day: '2-digit', month: 'long' }).format(new Date(value));
}

function formatTime(value: string, uk = false) {
  return new Intl.DateTimeFormat(uk ? 'uk-UA' : 'ru-RU', { hour: '2-digit', minute: '2-digit' }).format(new Date(value));
}
