import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, request } from '../../api/client';
import { calculateMonthReadiness, type CurriculumMonth } from './monthReadiness';
import { useI18n } from '../../i18n/I18nContext';
import { toErrorMessage } from '../../lib/errors';
import { useOptionalUser } from '../../auth/AuthContext';
import { canPreviewBoard } from '../../features/online-classes/boardPreview';
import { loadSchoolCalendarMonths } from './schoolCalendarPlan';

type TargetType = 'STUDENT' | 'GROUP';
type LessonStatus = 'PLANNED' | 'DONE' | 'MOVED';

export type PlanLesson = {
  id: string;
  number: number;
  title: string;
  goal: string;
  topics: string;
  homeworkFocus: string;
  notes: string;
  status: LessonStatus;
};

export type PlanData = {
  mainGoal: string;
  monthNotes: string;
  lessons: PlanLesson[];
  curriculum?: CurriculumMonth;
  [key: string]: unknown;
};

export function MonthlyPlanPage({ targetType }: { targetType: TargetType }) {
  const { studentId, groupId } = useParams<{ studentId: string; groupId: string }>();
  const targetId = targetType === 'STUDENT' ? studentId ?? '' : groupId ?? '';
  const { language, t } = useI18n();
  const [targetName, setTargetName] = useState(targetType === 'STUDENT'
    ? (language === 'UK' ? 'Учень' : 'Ученик')
    : (language === 'UK' ? 'Група' : 'Группа'));
  const [month, setMonth] = useState(currentMonth());
  const [plan, setPlan] = useState<PlanData>(() => defaultPlan());
  const [version, setVersion] = useState(0);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [hasDocument, setHasDocument] = useState(false);
  const [documentFilename, setDocumentFilename] = useState<string | null>(null);
  const [uploadingDocument, setUploadingDocument] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [yearReadiness, setYearReadiness] = useState<Array<{
    month: string;
    curriculum: CurriculumMonth;
  }>>([]);
  const [mastery, setMastery] = useState<Record<string, number> | null>(null);
  const [masteryError, setMasteryError] = useState(false);
  const [progressRevision, setProgressRevision] = useState(0);

  const fromCalendar = canPreviewBoard(useOptionalUser()?.id);
  const backPath = targetType === 'STUDENT' ? '/students' : '/groups';
  const monthLabel = useMemo(() => formatMonth(month, language), [month, language]);

  useEffect(() => {
    if (!targetId) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    setMessage(null);

    const targetRequest = targetType === 'STUDENT'
      ? api.students.get(targetId).then((item) => item.fullName)
      : api.groups.get(targetId).then((item) => item.name);

    Promise.all([
      targetRequest,
      api.monthlyPlans.get(targetType, targetId, month),
    ])
      .then(([name, response]) => {
        if (cancelled) return;
        setTargetName(name);
        setPlan(parsePlan(response.planJson));
        setVersion(response.version);
        setUpdatedAt(response.updatedAt);
        setHasDocument(response.hasDocument);
        setDocumentFilename(response.documentFilename);
      })
      .catch((e) => {
        if (!cancelled) setError(toErrorMessage(e, t));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => { cancelled = true; };
  }, [targetId, targetType, month, t]);

  // Skill mastery is the single source of truth. Any transcript-driven skill update
  // changes these percentages automatically; no duplicate mutable monthly score exists.
  useEffect(() => {
    if (targetType !== 'STUDENT' || !targetId) return;
    let live = true;
    const months = Array.from({ length: 11 }, (_, index) => {
      const date = new Date(2026, index + 8, 1);
      return date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0');
    });
    Promise.all(months.map(async (monthValue) => {
      const response = await api.monthlyPlans.get('STUDENT', targetId, monthValue);
      const curriculum = parsePlan(response.planJson).curriculum;
      return curriculum?.boardId && Array.isArray(curriculum.skillIds)
        ? { month: monthValue, curriculum } : null;
    })).then(async (items) => {
      // A month the teacher has not planned yet shows the school programme of
      // the pupil's class and school type from the skills board.
      const reference: Record<string, CurriculumMonth> = fromCalendar && items.some((item) => item === null)
        ? await loadSchoolCalendarMonths(targetId, months).catch(() => ({}))
        : {};
      const filled = items.map((item, index) => item ?? (reference[months[index]]
        ? { month: months[index], curriculum: reference[months[index]] } : null));
      if (live) setYearReadiness(filled.filter((item): item is {
        month: string; curriculum: CurriculumMonth;
      } => item !== null));
    }).catch(() => { if (live) setYearReadiness([]); });
    return () => { live = false; };
  }, [targetId, targetType, fromCalendar]);

  const selectedBoard = yearReadiness.find((item) => item.month === month)?.curriculum.boardId
    ?? yearReadiness[0]?.curriculum.boardId;

  useEffect(() => {
    if (targetType !== 'STUDENT' || !targetId || !selectedBoard) return;
    let live = true;
    const load = () => {
      void request<{ mastery: Record<string, number> }>('GET',
        `/skill-boards/${encodeURIComponent(selectedBoard)}/students/${encodeURIComponent(targetId)}/mastery`)
        .then((snapshot) => { if (live) { setMastery(snapshot.mastery); setMasteryError(false); } })
        .catch(() => { if (live) { setMastery(null); setMasteryError(true); } });
    };
    load();
    const interval = window.setInterval(load, 30000);
    return () => { live = false; window.clearInterval(interval); };
  }, [targetId, targetType, selectedBoard, progressRevision]);

  function updateLesson(id: string, patch: Partial<PlanLesson>) {
    setPlan((current) => ({
      ...current,
      lessons: current.lessons.map((lesson) => lesson.id === id ? { ...lesson, ...patch } : lesson),
    }));
  }

  function addLesson() {
    setPlan((current) => ({
      ...current,
      lessons: [...current.lessons, blankLesson(current.lessons.length + 1)],
    }));
  }

  function removeLesson(id: string) {
    setPlan((current) => ({
      ...current,
      lessons: current.lessons
        .filter((lesson) => lesson.id !== id)
        .map((lesson, index) => ({ ...lesson, number: index + 1 })),
    }));
  }

  async function savePlan() {
    if (!targetId || saving) return;
    setSaving(true);
    setMessage(null);
    setError(null);
    try {
      const normalized = normalizePlan(plan);
      const response = await api.monthlyPlans.save(targetType, targetId, month, JSON.stringify(normalized));
      setPlan(normalized);
      setVersion(response.version);
      setUpdatedAt(response.updatedAt);
      setMessage(language === 'DE' ? 'Monatsplan gespeichert.' : language === 'UK' ? 'План на місяць збережено.' : 'План на месяц сохранён.');
    } catch (e) {
      setError(toErrorMessage(e, t));
    } finally {
      setSaving(false);
    }
  }

  async function uploadPlanDocument(file: File | null) {
    if (!file || !targetId || uploadingDocument) return;
    setUploadingDocument(true);
    setError(null);
    setMessage(null);
    try {
      await api.monthlyPlans.uploadDocument(targetType, targetId, month, file);
      const refreshed = await api.monthlyPlans.get(targetType, targetId, month);
      setHasDocument(refreshed.hasDocument);
      setDocumentFilename(refreshed.documentFilename);
      setVersion(refreshed.version);
      setUpdatedAt(refreshed.updatedAt);
      setMessage(language === 'DE' ? 'Dokument hochgeladen.' : language === 'UK' ? 'Документ плану завантажено.' : 'Документ плана загружен.');
    } catch (e) {
      setError(toErrorMessage(e, t));
    } finally {
      setUploadingDocument(false);
      const input = document.getElementById('monthly-plan-document') as HTMLInputElement | null;
      if (input) input.value = '';
    }
  }

  async function downloadUploadedDocument() {
    if (!targetId || !hasDocument) return;
    try {
      const blob = await api.monthlyPlans.document(targetType, targetId, month);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = documentFilename || `monthly-plan-${month}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(toErrorMessage(e, t));
    }
  }

  function downloadPlan() {
    const lines = [
      targetName + ' — ' + monthLabel,
      '',
      (language === 'DE' ? 'Monatsziel: ' : language === 'UK' ? 'Мета місяця: ' : 'Цель месяца: ') + (plan.mainGoal || '—'),
      (language === 'DE' ? 'Notizen: ' : language === 'UK' ? 'Нотатки місяця: ' : 'Заметки месяца: ') + (plan.monthNotes || '—'),
      '',
      ...plan.lessons.flatMap((lesson) => [
        (language === 'DE' ? 'Unterricht ' : language === 'UK' ? 'Урок ' : 'Урок ') + lesson.number + ': ' + (lesson.title || '—'),
        (language === 'DE' ? 'Ziel: ' : language === 'UK' ? 'Мета: ' : 'Цель: ') + (lesson.goal || '—'),
        (language === 'DE' ? 'Inhalte: ' : language === 'UK' ? 'Теми: ' : 'Темы: ') + (lesson.topics || '—'),
        (language === 'DE' ? 'Hausaufgaben-Fokus: ' : language === 'UK' ? 'Фокус домашки: ' : 'Фокус домашки: ') + (lesson.homeworkFocus || '—'),
        (language === 'DE' ? 'Status: ' : language === 'UK' ? 'Статус: ' : 'Статус: ') + statusLabel(lesson.status, language),
        (language === 'DE' ? 'Notizen: ' : language === 'UK' ? 'Нотатки: ' : 'Заметки: ') + (lesson.notes || '—'),
        '',
      ]),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `plan-${month}-${safeFilename(targetName)}.txt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="teacher-students-page">
      <p><Link to={backPath} className="muted">← {language === 'DE' ? 'Zurück' : language === 'UK' ? 'Назад' : 'Назад'}</Link></p>
      <div className="teacher-page-heading">
        <h1>{language === 'DE' ? 'Monatsplan' : language === 'UK' ? 'План на місяць' : 'План на месяц'}</h1>
        <p>{targetName} · {monthLabel}</p>
      </div>

      {error && <div className="banner banner--error">{error}</div>}
      {message && <div className="banner banner--success">{message}</div>}

      {loading ? <p className="muted">{t('common.loading')}</p> : (
        <div className="stack" style={{ gap: 18 }}>
          {targetType === 'STUDENT' && yearReadiness.length > 0 && (
            <section className="panel stack" style={{ gap: 12 }} aria-label={language === 'DE' ? 'Monatskompetenzen' : language === 'UK' ? 'Засвоєння за місяцями' : 'Освоение по месяцам'}>
              <div className="row" style={{ alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <h2 style={{ margin: 0 }}>{language === 'DE' ? 'Lernstand im Schuljahr' : language === 'UK' ? 'Засвоєння за місяцями' : 'Освоение по месяцам'}</h2>
                <button type="button" className="btn btn--secondary" onClick={() => setProgressRevision(v => v + 1)}>
                  {language === 'DE' ? 'Aktualisieren' : language === 'UK' ? 'Оновити' : 'Обновить'}
                </button>
              </div>
              <p className="muted" style={{ margin: 0 }}>
                {language === 'DE' ? 'Aus bestätigten Kompetenzen berechnet. Nicht geprüfte Kompetenzen werden separat angezeigt. Aktualisierung alle 30 Sekunden.' :
                  language === 'UK' ? 'За підтвердженими навичками. Неоцінені навички враховуються окремо. Оновлюється кожні 30 секунд.' : 'По подтверждённым навыкам. Неоценённые навыки учитываются отдельно. Обновляется каждые 30 секунд.'}
              </p>
              {masteryError && <p role="alert">{language === 'DE' ? 'Kompetenzdaten konnten nicht geladen werden.' : language === 'UK' ? 'Не вдалося завантажити прогрес навичок.' : 'Не удалось загрузить прогресс навыков.'}</p>}
              <div className="stack" style={{ gap: 8 }}>
                {yearReadiness.map(({ month: itemMonth, curriculum }) => {
                  const stats = calculateMonthReadiness(curriculum, mastery);
                  const active = itemMonth === month;
                  return <button key={itemMonth} type="button"
                    aria-current={active ? 'date' : undefined}
                    onClick={() => setMonth(itemMonth)}
                    className="btn btn--secondary"
                    style={{ display: 'grid', textAlign: 'left', gap: 5, width: '100%',
                      borderColor: active ? 'var(--color-primary, #b67830)' : undefined }}>
                    <span style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                      <strong>{formatMonth(itemMonth, language)}</strong>
                      <strong>{stats.assessed === 0 ? '—' : `${stats.percent}%`}</strong>
                    </span>
                    <span className="muted" style={{ fontSize: 12 }}>{curriculum.topics.join(' · ')}</span>
                    {curriculum.fromSchoolCalendar && <span className="muted" style={{ fontSize: 11 }}>
                      {language === 'DE' ? 'Aus dem Schulplan der Klasse, nicht von der Schule bestätigt' : language === 'UK' ? 'З програми класу, школою не підтверджено' : 'Из программы класса, школой не подтверждено'}
                    </span>}
                    <span style={{ height: 7, background: 'var(--border-color, #ddd)', borderRadius: 5, overflow: 'hidden' }}>
                      <span style={{ display: 'block', width: `${stats.percent ?? 0}%`, height: '100%', background: 'var(--color-primary, #b67830)' }} />
                    </span>
                    <span className="muted" style={{ fontSize: 12 }}>
                      {language === 'DE' ? 'Bewertet' : language === 'UK' ? 'Оцінено' : 'Оценено'}: {stats.assessed}/{stats.total}
                      {stats.unmappedCount ? ` · ${language === 'DE' ? 'Ohne Kompetenzkarte' : language === 'UK' ? 'Без навички в карті' : 'Без навыка в карте'}: ${stats.unmappedCount}` : ''}
                    </span>
                  </button>;
                })}
              </div>
            </section>
          )}
          <section className="panel stack" style={{ gap: 14 }}>
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'end', gap: 14, flexWrap: 'wrap' }}>
              <div>
                <h2 style={{ margin: 0 }}>{targetName}</h2>
                <p className="muted" style={{ margin: '5px 0 0' }}>{monthLabel}</p>
              </div>
              <label className="field" style={{ margin: 0, minWidth: 190 }}>
                <span className="field__label">{language === 'DE' ? 'Monat' : language === 'UK' ? 'Місяць' : 'Месяц'}</span>
                <input className="input" type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
              </label>
            </div>

            <div className="row" style={{ gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              <input
                id="monthly-plan-document"
                type="file"
                accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                style={{ display: 'none' }}
                onChange={(e) => void uploadPlanDocument(e.target.files?.[0] ?? null)}
                disabled={uploadingDocument}
              />
              <label htmlFor="monthly-plan-document" className="btn btn--secondary" style={{ cursor: uploadingDocument ? 'default' : 'pointer' }}>
                {uploadingDocument
                  ? (language === 'DE' ? 'Wird hochgeladen…' : language === 'UK' ? 'Завантажуємо…' : 'Загружаем…')
                  : (language === 'DE' ? 'Dokument hochladen' : language === 'UK' ? 'Завантажити документ' : 'Загрузить документ')}
              </label>
              {hasDocument && (
                <button className="btn btn--ghost" type="button" onClick={() => void downloadUploadedDocument()}>
                  {language === 'DE' ? 'Dokument öffnen' : language === 'UK' ? 'Відкрити документ' : 'Открыть документ'}{documentFilename ? ` · ${documentFilename}` : ''}
                </button>
              )}
              <span className="muted" style={{ fontSize: 12 }}>
                {language === 'UK' ? 'PDF, DOC або DOCX · до 15 МБ' : 'PDF, DOC или DOCX · до 15 МБ'}
              </span>
            </div>

            <label className="field">
              <span className="field__label">{language === 'DE' ? 'Hauptziel des Monats' : language === 'UK' ? 'Головна мета місяця' : 'Главная цель месяца'}</span>
              <textarea
                className="input"
                style={{ minHeight: 84, resize: 'vertical' }}
                value={plan.mainGoal}
                onChange={(e) => setPlan((current) => ({ ...current, mainGoal: e.target.value }))}
                placeholder={language === 'DE' ? 'Was soll bis Monatsende sicher sitzen?' : language === 'UK' ? 'Що має впевнено виходити до кінця місяця?' : 'Что должно уверенно получаться к концу месяца?'}
              />
            </label>

            <label className="field">
              <span className="field__label">{language === 'DE' ? 'Monatsnotizen' : language === 'UK' ? 'Нотатки на місяць' : 'Заметки на месяц'}</span>
              <textarea
                className="input"
                style={{ minHeight: 70, resize: 'vertical' }}
                value={plan.monthNotes}
                onChange={(e) => setPlan((current) => ({ ...current, monthNotes: e.target.value }))}
                placeholder={language === 'DE' ? 'Schule, Klassenarbeit, Besonderheiten…' : language === 'UK' ? 'Що відбувається в школі, контрольні, важливі зауваження…' : 'Что идёт в школе, контрольные, важные замечания…'}
              />
            </label>
          </section>

          {plan.lessons.map((lesson) => (
            <section className="panel stack" style={{ gap: 12 }} key={lesson.id}>
              <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                <h2 style={{ margin: 0 }}>{language === 'DE' ? 'Unterricht' : language === 'UK' ? 'Урок' : 'Урок'} {lesson.number}</h2>
                <div className="row" style={{ gap: 8 }}>
                  <select
                    className="select"
                    value={lesson.status}
                    onChange={(e) => updateLesson(lesson.id, { status: e.target.value as LessonStatus })}
                  >
                    <option value="PLANNED">{language === 'DE' ? 'Geplant' : language === 'UK' ? 'Запланований' : 'Запланирован'}</option>
                    <option value="DONE">{language === 'DE' ? 'Erledigt' : language === 'UK' ? 'Проведений' : 'Проведён'}</option>
                    <option value="MOVED">{language === 'DE' ? 'Verschoben' : language === 'UK' ? 'Перенесений' : 'Перенесён'}</option>
                  </select>
                  {plan.lessons.length > 1 && (
                    <button type="button" className="btn btn--ghost" onClick={() => removeLesson(lesson.id)}>
                      {language === 'DE' ? 'Entfernen' : language === 'UK' ? 'Видалити' : 'Удалить'}
                    </button>
                  )}
                </div>
              </div>

              <label className="field">
                <span className="field__label">{language === 'DE' ? 'Thema' : language === 'UK' ? 'Тема' : 'Тема'}</span>
                <input className="input" value={lesson.title} onChange={(e) => updateLesson(lesson.id, { title: e.target.value })} />
              </label>
              <label className="field">
                <span className="field__label">{language === 'DE' ? 'Ziel' : language === 'UK' ? 'Мета уроку' : 'Цель урока'}</span>
                <textarea className="input" style={{ minHeight: 66, resize: 'vertical' }} value={lesson.goal} onChange={(e) => updateLesson(lesson.id, { goal: e.target.value })} />
              </label>
              <label className="field">
                <span className="field__label">{language === 'DE' ? 'Inhalte / Aufgaben' : language === 'UK' ? 'Теми / що відпрацювати' : 'Темы / что отработать'}</span>
                <textarea className="input" style={{ minHeight: 92, resize: 'vertical' }} value={lesson.topics} onChange={(e) => updateLesson(lesson.id, { topics: e.target.value })} />
              </label>
              <label className="field">
                <span className="field__label">{language === 'DE' ? 'Hausaufgaben-Fokus' : language === 'UK' ? 'Фокус домашньої роботи' : 'Фокус домашней работы'}</span>
                <input className="input" value={lesson.homeworkFocus} onChange={(e) => updateLesson(lesson.id, { homeworkFocus: e.target.value })} />
              </label>
              <label className="field">
                <span className="field__label">{language === 'DE' ? 'Notizen / Änderungen' : language === 'UK' ? 'Нотатки / зміни' : 'Заметки / изменения'}</span>
                <textarea className="input" style={{ minHeight: 66, resize: 'vertical' }} value={lesson.notes} onChange={(e) => updateLesson(lesson.id, { notes: e.target.value })} />
              </label>
            </section>
          ))}

          <div className="row" style={{ justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
            <button className="btn btn--secondary" type="button" onClick={addLesson}>+ {language === 'DE' ? 'Unterricht hinzufügen' : language === 'UK' ? 'Додати урок' : 'Добавить урок'}</button>
            <div className="row" style={{ gap: 8 }}>
              <button className="btn btn--ghost" type="button" onClick={downloadPlan}>↓ {language === 'DE' ? 'Herunterladen' : language === 'UK' ? 'Завантажити план' : 'Скачать план'}</button>
              <button className="btn" type="button" onClick={() => void savePlan()} disabled={saving}>
                {saving ? (language === 'DE' ? 'Speichern…' : language === 'UK' ? 'Зберігаємо…' : 'Сохраняем…') : (language === 'DE' ? 'Speichern' : language === 'UK' ? 'Зберегти план' : 'Сохранить план')}
              </button>
            </div>
          </div>

          {(version > 0 || updatedAt) && (
            <p className="muted" style={{ fontSize: 12 }}>
              v{version}{updatedAt ? ' · ' + new Date(updatedAt).toLocaleString(language === 'DE' ? 'de-DE' : language === 'UK' ? 'uk-UA' : 'ru-RU') : ''}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function currentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function defaultPlan(): PlanData {
  return {
    mainGoal: '',
    monthNotes: '',
    lessons: [1, 2, 3, 4].map((number) => blankLesson(number, false)),
  };
}

export function blankLesson(number: number, unique = true): PlanLesson {
  return {
    id: unique ? `lesson-${number}-${Date.now()}` : `lesson-${number}`,
    number,
    title: '',
    goal: '',
    topics: '',
    homeworkFocus: '',
    notes: '',
    status: 'PLANNED',
  };
}

export function parsePlan(planJson: string): PlanData {
  if (!planJson || !planJson.trim()) return defaultPlan();
  try {
    const raw = JSON.parse(planJson) as Partial<PlanData>;
    const lessons = Array.isArray(raw.lessons) && raw.lessons.length > 0
      ? raw.lessons.map((item, index) => {
          const lesson = item as Partial<PlanLesson>;
          return {
            id: lesson.id || `lesson-${index + 1}`,
            number: index + 1,
            title: lesson.title || '',
            goal: lesson.goal || '',
            topics: lesson.topics || '',
            homeworkFocus: lesson.homeworkFocus || '',
            notes: lesson.notes || '',
            status: lesson.status === 'DONE' || lesson.status === 'MOVED' ? lesson.status : 'PLANNED',
          } satisfies PlanLesson;
        })
      : defaultPlan().lessons;
    return {
      ...raw,
      mainGoal: typeof raw.mainGoal === 'string' ? raw.mainGoal : '',
      monthNotes: typeof raw.monthNotes === 'string' ? raw.monthNotes : '',
      lessons,
      curriculum: raw.curriculum && typeof raw.curriculum === 'object'
        ? raw.curriculum as CurriculumMonth : undefined,
    };
  } catch {
    return defaultPlan();
  }
}

export function normalizePlan(plan: PlanData): PlanData {
  return {
    ...plan,
    lessons: plan.lessons.map((lesson, index) => ({ ...lesson, number: index + 1 })),
  };
}

function formatMonth(month: string, language: 'DE' | 'RU' | 'UK') {
  const [year, monthNumber] = month.split('-').map(Number);
  if (!year || !monthNumber) return month;
  return new Intl.DateTimeFormat(language === 'DE' ? 'de-DE' : language === 'UK' ? 'uk-UA' : 'ru-RU', { month: 'long', year: 'numeric' })
    .format(new Date(year, monthNumber - 1, 1));
}

function statusLabel(status: LessonStatus, language: 'DE' | 'RU' | 'UK') {
  if (status === 'DONE') return language === 'DE' ? 'Erledigt' : language === 'UK' ? 'Проведений' : 'Проведён';
  if (status === 'MOVED') return language === 'DE' ? 'Verschoben' : language === 'UK' ? 'Перенесений' : 'Перенесён';
  return language === 'DE' ? 'Geplant' : language === 'UK' ? 'Запланований' : 'Запланирован';
}

function safeFilename(value: string) {
  return value.trim().replace(/[^\p{L}\p{N}_-]+/gu, '_') || 'plan';
}
