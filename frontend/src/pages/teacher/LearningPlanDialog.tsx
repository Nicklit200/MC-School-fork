import { useEffect, useRef, useState } from 'react';
import { api } from '../../api/client';
import { useI18n } from '../../i18n/I18nContext';
import { blankLesson, normalizePlan, parsePlan, type PlanData, type PlanLesson } from './MonthlyPlanPage';

export interface PlanTopic { id: string; title: string; mastery: number | null }

const STATUS: Array<[PlanLesson['status'], string, string, string]> = [
  ['PLANNED', 'Запланирован', 'Geplant', 'Заплановано'], ['DONE', 'Проведён', 'Erledigt', 'Проведено'], ['MOVED', 'Перенесён', 'Verschoben', 'Перенесено'],
];

/**
 * The pupil's learning plan over the page: months as on the overview, the school
 * programme of the month and one card per lesson with its own plan. It edits the
 * same monthly plan the connector and the lesson AI read.
 */
export function LearningPlanDialog({ studentId, de, months, monthNames, initialMonth, topicsFor, lessonDays, onClose }: {
  studentId: string; de: boolean;
  /** Month keys YYYY-MM shown as pills, and their short names. */
  months: string[]; monthNames: (key: string) => string; initialMonth: string;
  /** Topics of the school programme for a month, with the pupil's percent. */
  topicsFor: (month: string) => PlanTopic[];
  /** Lesson start moments of the pupil: the n-th lesson of a month goes with plan card n. */
  lessonDays: readonly string[];
  onClose: () => void;
}) {
  const uk = useI18n().language === 'UK';
  const t = (ru: string, german: string, ukr: string) => de ? german : uk ? ukr : ru;
  const [month, setMonth] = useState(initialMonth);
  const [plan, setPlan] = useState<PlanData | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => { heading.current?.focus(); }, []);
  useEffect(() => {
    let alive = true;
    setPlan(null); setDirty(false); setError(''); setSaved(false);
    api.monthlyPlans.get('STUDENT', studentId, month)
      .then(response => { if (alive) setPlan(parsePlan(response.planJson)); })
      .catch(e => { if (alive) setError(e instanceof Error ? e.message : String(e)); });
    return () => { alive = false; };
  }, [studentId, month]);

  const save = async (): Promise<boolean> => {
    if (!plan || !dirty) return true;
    setSaving(true); setError('');
    try {
      const normalized = normalizePlan(plan);
      await api.monthlyPlans.save('STUDENT', studentId, month, JSON.stringify(normalized));
      setPlan(normalized); setDirty(false); setSaved(true);
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      return false;
    } finally { setSaving(false); }
  };
  // Changes are kept when the month is switched or the window is closed.
  const switchTo = async (key: string) => { if (key !== month && await save()) setMonth(key); };
  const close = async () => { if (await save()) onClose(); };

  const change = (next: (current: PlanData) => PlanData) => {
    setPlan(current => current && next(current)); setDirty(true); setSaved(false);
  };
  const updateLesson = (id: string, patch: Partial<PlanLesson>) =>
    change(current => ({ ...current, lessons: current.lessons.map(lesson => lesson.id === id ? { ...lesson, ...patch } : lesson) }));
  const toggleTopic = (lesson: PlanLesson, title: string) => {
    const list = splitTopics(lesson.topics);
    updateLesson(lesson.id, { topics: (list.includes(title) ? list.filter(item => item !== title) : [...list, title]).join(', ') });
  };

  const topics = topicsFor(month);
  const days = lessonDays.filter(at => berlinMonth(at) === month).sort();
  const dayLabel = (at: string) => new Date(at).toLocaleDateString(de ? 'de-DE' : uk ? 'uk-UA' : 'ru-RU',
    { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Europe/Berlin' });

  return <div className="learning-plan-backdrop" onClick={event => { if (event.target === event.currentTarget) void close(); }}
    onKeyDown={event => { if (event.key === 'Escape') void close(); }}>
    <section className="learning-plan" role="dialog" aria-modal="true" aria-labelledby="learning-plan-title">
      <header className="learning-plan__head">
        <h2 id="learning-plan-title" ref={heading} tabIndex={-1}>{t('План обучения', 'Lernplan', 'План навчання')}</h2>
        <div className="skills-ov__switch skills-ov__months" role="group" aria-label={t('Месяц', 'Monat', 'Місяць')}>
          {months.map(key => <button key={key} type="button" aria-pressed={key === month} disabled={saving}
            className={key === month ? 'is-active' : ''} onClick={() => void switchTo(key)}>{monthNames(key)}</button>)}
        </div>
        <button type="button" className="learning-plan__close" aria-label={t('Закрыть', 'Schließen', 'Закрити')} onClick={() => void close()}>×</button>
      </header>

      <div className="learning-plan__body">
        <section className="learning-plan__programme">
          <h3>{t('Программа школы на месяц', 'Schulstoff des Monats', 'Шкільна програма на місяць')}</h3>
          {topics.length === 0
            ? <p className="skills-ov__empty">{t('На этот месяц тем программы нет.', 'Für diesen Monat gibt es keine Themen.', 'На цей місяць тем програми немає.')}</p>
            : <ul className="skills-ov__rows skills-ov__topics">
              {topics.map(topic => <li key={topic.id}><span>{topic.title}</span><b>{topic.mastery ?? 0}%</b></li>)}
            </ul>}
        </section>

        {error && <p className="learning-plan__error" role="alert">{error}</p>}
        {!plan && !error && <p className="skills-ov__empty">{t('Загрузка…', 'Lädt…', 'Завантаження…')}</p>}
        {plan && <div className="learning-plan__lessons">
          {plan.lessons.map((lesson, index) => {
            const chosen = splitTopics(lesson.topics);
            return <article key={lesson.id} className="learning-plan__lesson">
              <div className="learning-plan__lesson-head">
                <strong>{t('Урок', 'Stunde', 'Урок')} {index + 1}</strong>
                <span>{days[index] ? dayLabel(days[index]) : t('дата не назначена', 'kein Termin', 'дату не призначено')}</span>
                <select value={lesson.status} aria-label={t('Статус', 'Status', 'Статус')}
                  onChange={event => updateLesson(lesson.id, { status: event.target.value as PlanLesson['status'] })}>
                  {STATUS.map(([value, ru, german, ukr]) => <option key={value} value={value}>{de ? german : uk ? ukr : ru}</option>)}
                </select>
                <button type="button" className="learning-plan__remove" aria-label={t(`Удалить урок ${index + 1}`, `Stunde ${index + 1} löschen`, `Видалити урок ${index + 1}`)}
                  onClick={() => change(current => ({ ...current, lessons: current.lessons.filter(item => item.id !== lesson.id) }))}>×</button>
              </div>
              <input className="learning-plan__input" value={lesson.title} placeholder={t('Тема урока', 'Thema der Stunde', 'Тема уроку')}
                onChange={event => updateLesson(lesson.id, { title: event.target.value })} />
              {topics.length > 0 && <div className="learning-plan__chips">
                {topics.map(topic => <button key={topic.id} type="button" aria-pressed={chosen.includes(topic.title)}
                  onClick={() => toggleTopic(lesson, topic.title)}>{topic.title}</button>)}
              </div>}
              <textarea className="learning-plan__input" rows={3} value={lesson.goal}
                placeholder={t('План урока: что разбираем, какие задания, что должен уметь в конце', 'Plan: was, welche Aufgaben, was am Ende klappen soll', 'План уроку: що розбираємо, які завдання, що учень має вміти наприкінці')}
                onChange={event => updateLesson(lesson.id, { goal: event.target.value })} />
            </article>;
          })}
          <button type="button" className="learning-plan__add"
            onClick={() => change(current => ({ ...current, lessons: [...current.lessons, blankLesson(current.lessons.length + 1)] }))}>
            + {t('урок', 'Stunde', 'урок')}
          </button>
        </div>}
      </div>

      <footer className="learning-plan__foot">
        <span>{saving ? t('Сохраняем…', 'Speichern…', 'Зберігаємо…') : dirty ? t('Есть несохранённые изменения', 'Ungespeicherte Änderungen', 'Є незбережені зміни')
          : saved ? t('Сохранено', 'Gespeichert', 'Збережено') : ''}</span>
        <button type="button" className="btn" disabled={!dirty || saving} onClick={() => void save()}>{t('Сохранить', 'Speichern', 'Зберегти')}</button>
      </footer>
    </section>
  </div>;
}

function splitTopics(value: string): string[] {
  return value.split(',').map(item => item.trim()).filter(Boolean);
}

function berlinMonth(at: string): string {
  return new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', timeZone: 'Europe/Berlin' }).format(new Date(at)).slice(0, 7);
}
