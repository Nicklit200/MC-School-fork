import { useEffect, useRef, useState } from 'react';
import { parentApi, type ParentSkillsDashboard } from '../../api/parent';
import { useI18n } from '../../i18n/I18nContext';
import { ParentSkillsTree } from './ParentSkillsTree';
import './parent-dashboard.css';

type Language = 'RU' | 'DE';
const say = (language: Language, ru: string, de: string) => language === 'DE' ? de : ru;
const percent = (n: number | null | undefined) => n == null ? '—' : `${n}%`;
const day = (v: string, language: Language) => new Intl.DateTimeFormat(language === 'DE' ? 'de-DE' : 'ru-RU', {
  day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/Berlin',
}).format(new Date(v));

/** One selectable point for each actual finished class. The backend owns all percentages. */
function ProgressGraph({ data, language, selectedId, onSelect }: {
  data: ParentSkillsDashboard; language: Language;
  selectedId: string | null; onSelect: (lessonId: string) => void;
}) {
  const lessons = data.lessonProgress ?? [];
  const latestLesson = lessons.reduce<(typeof lessons)[number] | null>(
    (last, lesson) => !last || Date.parse(lesson.endedAt) > Date.parse(last.endedAt)
      ? lesson : last, null);
  // A late workbook/homework review can update the canonical map AFTER the last
  // lesson. Show that snapshot separately instead of falsifying a lesson point.
  const currentScore = data.confirmedPercent;
  const latestLessonScore = latestLesson?.confirmedPercent ?? null;
  const hasCurrentSnapshot = currentScore != null && Number.isFinite(currentScore);
  const needsCurrentMarker = hasCurrentSnapshot &&
    (latestLessonScore == null || Math.abs(currentScore - latestLessonScore) >= 0.05);
  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // The newest lesson is automatically selected when the page opens.
    // Bring its point into view when the timeline is wider than the screen.
    const newest = lessons.reduce<(typeof lessons)[number] | null>(
      (latest, lesson) => !latest || Date.parse(lesson.endedAt) > Date.parse(latest.endedAt)
        ? lesson : latest, null);
    if (selectedId && newest?.lessonId === selectedId && scrollRef.current) {
      scrollRef.current.scrollLeft = scrollRef.current.scrollWidth - scrollRef.current.clientWidth;
    }
  }, [lessons, selectedId]);
  if (!lessons.length) return <div className="parent-progress__chart-empty">
    {hasCurrentSnapshot && <strong className="parent-progress__current-score">
      {say(language, 'Текущая карта:', 'Aktueller Kompetenzstand:')} {percent(currentScore)}
    </strong>}
    {say(language, 'Завершённые уроки появятся на графике после проведения занятий.',
      'Abgeschlossene Unterrichtsstunden erscheinen nach dem Unterricht.')}
  </div>;
  const width = Math.max(760, (lessons.length - 1 + (needsCurrentMarker ? 1 : 0)) * 100 + 112);
  const left = 54;
  const right = width - 43;
  // Focus the vertical axis around the actual score range so small, real changes
  // remain visible. The displayed axis bounds make the zoom explicit; the
  // underlying percentages and stored mastery values are never transformed.
  const assessedValues = [
    ...lessons.map(lesson => lesson.confirmedPercent),
    ...(hasCurrentSnapshot ? [currentScore] : []),
  ].filter((value): value is number => value != null && Number.isFinite(value))
    .map(value => Math.max(0, Math.min(100, value)));
  const minScore = assessedValues.length ? Math.min(...assessedValues) : 0;
  const maxScore = assessedValues.length ? Math.max(...assessedValues) : 100;
  const scoreSpread = maxScore - minScore;
  const useFullScale = scoreSpread >= 40;
  const scalePadding = Math.max(2, scoreSpread * 0.2);
  const scaleMin = useFullScale ? 0 : Math.max(0, Math.floor((minScore - scalePadding) / 5) * 5);
  const scaleMax = useFullScale ? 100 : Math.min(100, Math.ceil((maxScore + scalePadding) / 5) * 5);
  const plotTop = 48;
  const plotBottom = 250;
  const plotHeight = plotBottom - plotTop;
  const scaleRange = Math.max(5, scaleMax - scaleMin);
  const y = (value: number) => plotBottom -
    ((Math.max(scaleMin, Math.min(scaleMax, value)) - scaleMin) / scaleRange) * plotHeight;
  const axisTicks = Array.from({ length: 5 }, (_, index) =>
    scaleMin + (scaleRange * index / 4));
  const axisFormatter = new Intl.NumberFormat(language === 'DE' ? 'de-DE' : 'ru-RU', {
    maximumFractionDigits: 1,
  });
  const scaleLabel = useFullScale
    ? say(language, 'Полная шкала: 0–100%', 'Vollständige Skala: 0–100%')
    : `${say(language, 'Увеличенный масштаб', 'Vergrößerter Maßstab')}: ${axisFormatter.format(scaleMin)}–${axisFormatter.format(scaleMax)}%`;
  const chartStops = Math.max(1, lessons.length - 1 + (needsCurrentMarker ? 1 : 0));
  const items = lessons.map((lesson, i) => ({
    ...lesson, x: lessons.length === 1 && !needsCurrentMarker
      ? (left + right) / 2 : left + i * (right-left)/chartStops,
    y: lesson.confirmedPercent == null ? plotBottom : y(lesson.confirmedPercent),
  }));
  const latestItem = latestLesson && items.find(item => item.lessonId === latestLesson.lessonId);
  const currentX = right;
  const currentY = hasCurrentSnapshot ? y(currentScore) : plotBottom;
  // Do not draw an invented zero baseline for lessons with no assessed work.
  let path = '';
  let drawing = false;
  items.forEach(item => {
    if (item.confirmedPercent == null) { drawing = false; return; }
    path += `${drawing ? 'L' : 'M'}${item.x.toFixed(1)},${item.y.toFixed(1)} `;
    drawing = true;
  });
  const select = (id: string) => onSelect(id);
  return <div ref={scrollRef} className="parent-progress__graph" role="region"
    aria-label={say(language, 'Выберите точку урока на графике', 'Unterrichtspunkt im Diagramm wählen')}>
    <div className="parent-progress__graph-meta">
      <span className="parent-progress__scale-note" aria-live="polite">{scaleLabel}</span>
      {hasCurrentSnapshot && <strong className="parent-progress__current-score">
        {say(language, 'Текущая карта:', 'Aktueller Kompetenzstand:')} {percent(currentScore)}
      </strong>}
    </div>
    <svg viewBox={`0 0 ${width} 310`} style={{ width, minWidth: '100%', maxWidth: 'none' }}
      aria-label={say(language, 'История прогресса по урокам', 'Lernfortschritt nach Unterricht')}
      role="img">
      {axisTicks.map((tick, index) => <g key={index}>
        <line x1={left} x2={right} y1={y(tick)} y2={y(tick)} className="parent-progress__gridline"/>
        <text x="40" y={y(tick)+5} textAnchor="end" className="parent-progress__axis">
          {axisFormatter.format(Number(tick.toFixed(1)))}%
        </text>
      </g>)}
      {path && <path d={path} className="parent-progress__line"/>}
      {needsCurrentMarker && latestItem?.confirmedPercent != null && <line
        x1={latestItem.x} y1={latestItem.y} x2={currentX} y2={currentY}
        className="parent-progress__snapshot-connection"/>}
      {items.map((point) => {
        const chosen = selectedId === point.lessonId;
        const improvementCount = improvedSkills(point).length;
        const description = `${point.lessonTitle}, ${day(point.endedAt, language)}, ${point.confirmedPercent == null
          ? say(language, 'нет оценки', 'keine Bewertung') : percent(point.confirmedPercent)}`;
        return <g key={point.lessonId} role="button" tabIndex={0} aria-label={description}
          aria-pressed={chosen} className={`parent-progress__graph-point ${chosen ? 'parent-progress__graph-point--active' : ''}`}
          onClick={() => select(point.lessonId)}
          onKeyDown={event => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault(); select(point.lessonId);
            }
          }}>
          {chosen && <line x1={point.x} x2={point.x} y1={plotTop} y2={plotBottom}
            className="parent-progress__selected-guide"/>}
          <circle cx={point.x} cy={point.y} r="17" className="parent-progress__hit-target"/>
          {improvementCount > 0 && <circle cx={point.x} cy={point.y} r="11.5"
            className="parent-progress__improvement-halo"/>}
          <circle cx={point.x} cy={point.y} r={chosen ? 7 : 5.5}
            className={point.confirmedPercent == null
              ? 'parent-progress__dot parent-progress__dot--unassessed'
              : 'parent-progress__dot'}/>
          <text x={point.x} y={Math.max(20, point.y - 18)} textAnchor="middle"
            className={`parent-progress__point-value ${chosen ? 'parent-progress__point-value--active' : ''}`}
            aria-hidden="true">
            {point.confirmedPercent == null ? '—' : percent(point.confirmedPercent)}
          </text>
          <text className={`parent-progress__point-date ${chosen ? 'parent-progress__point-date--active' : ''}`}
            x={point.x} y="290" textAnchor="middle">
            {new Intl.DateTimeFormat(language === 'DE' ? 'de-DE' : 'ru-RU',
              {day:'2-digit',month:'2-digit',timeZone:'Europe/Berlin'}).format(new Date(point.endedAt))}
          </text>
          <title>{description}{improvementCount > 0
            ? `, ${say(language, 'есть прогресс по навыкам',
                  'Fortschritt bei den Kompetenzen')}` : ''}</title>
        </g>;
      })}
      {needsCurrentMarker && <g className="parent-progress__current-point"
        role="img" aria-label={`${say(language, 'Текущая карта', 'Aktueller Stand')}: ${percent(currentScore)}`}>
        <circle cx={currentX} cy={currentY} r="12" className="parent-progress__current-halo"/>
        <circle cx={currentX} cy={currentY} r="7" className="parent-progress__current-dot"/>
        <text x={currentX} y={Math.max(17, currentY - 21)} textAnchor="end"
          className="parent-progress__point-value parent-progress__point-value--active">
          {percent(currentScore)}
        </text>
        <text x={currentX} y="290" textAnchor="end" className="parent-progress__point-date parent-progress__point-date--active">
          {say(language, 'Сейчас', 'Aktuell')}
        </text>
      </g>}
    </svg>
  </div>;
}

type LessonPoint = ParentSkillsDashboard['lessonProgress'][number];
type SkillChange = LessonPoint['changes'][number];

/** Skills whose percentage the skill map raised (or rated for the first time) at this lesson. */
function improvedSkills(point: LessonPoint | undefined): SkillChange[] {
  return (point?.changes ?? []).filter(change =>
    change.previous == null || change.current > change.previous);
}

const autonomyTags: Record<string, { ru: string; de: string; tone: string }> = {
  FIRST_TRY: { ru: 'с первой попытки', de: 'auf Anhieb', tone: 'independent' },
  INDEPENDENT: { ru: 'сам', de: 'selbstständig', tone: 'independent' },
  HINTED: { ru: 'с подсказкой', de: 'mit Hinweis', tone: 'with_help' },
  AFTER_EXPLANATION: { ru: 'после объяснения', de: 'nach Erklärung', tone: 'with_help' },
  NOT_YET: { ru: 'ещё закрепляем', de: 'wird noch gefestigt', tone: 'difficulty' },
};

/** Improved skills grouped under the skill-map topics, in the map's topic order. */
function groupByTopic(data: ParentSkillsDashboard, changes: SkillChange[]) {
  const topicOf = (skillId: string) => data.skills.find(skill => skill.id === skillId)?.topicId ?? null;
  const groups = data.topics.map(topic => ({
    id: topic.id, title: topic.title as string | null,
    changes: changes.filter(change => topicOf(change.skillId) === topic.id),
  }));
  const known = new Set(data.topics.map(topic => topic.id));
  groups.push({ id: 'other', title: null,
    changes: changes.filter(change => !known.has(topicOf(change.skillId) ?? '')) });
  return groups.filter(group => group.changes.length);
}

/** One collapsed skill row; opening it shows why the skill map changed the percentage. */
function ImprovedSkill({ change, evidence, language, onOpenSkill }: {
  change: SkillChange; evidence: ParentSkillsDashboard['lessons'][number]['evidence'];
  language: Language; onOpenSkill: (skillId: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const first = change.previous == null;
  const reasons = evidence.length ? evidence : change.explanation?.trim()
    ? [{ autonomy: '', explanation: change.explanation }] : [];
  return <div className={`parent-progress__dated-change parent-progress__skill-row${open ? ' is-open' : ''}`}>
    <button type="button" className="parent-progress__skill-toggle" aria-expanded={open}
      onClick={() => setOpen(value => !value)}>
      <svg className="parent-progress__skill-chevron" viewBox="0 0 16 16" aria-hidden="true">
        <path d="M6 3.5L10.5 8 6 12.5" fill="none" stroke="currentColor" strokeWidth="1.8"
          strokeLinecap="round" strokeLinejoin="round" /></svg>
      <strong>{change.skillTitle}</strong>
      <span className={`parent-progress__dated-change-value parent-progress__dated-change-value--${first ? 'initial' : 'up'}`}>
        {first ? '—' : percent(change.previous)} → {percent(change.current)}
        <small>{first ? say(language, 'Первая оценка', 'Erste Bewertung') : say(language, 'Рост', 'Anstieg')}</small>
      </span>
    </button>
    {open && <div className="parent-progress__skill-reasons">
      <h4>{say(language, 'Почему изменили процент', 'Warum der Wert geändert wurde')}</h4>
      {reasons.length ? reasons.map((reason, index) => {
        const tag = autonomyTags[reason.autonomy];
        return <article className="parent-progress__observation" key={index}>
          {tag && <span className={`parent-progress__observation-tag parent-progress__observation-tag--${tag.tone}`}>
            {say(language, tag.ru, tag.de)}</span>}
          <p>{reason.explanation}</p>
        </article>;
      }) : <p className="parent-progress__muted">
        {say(language, 'Подробное объяснение для этого изменения не сохранено.',
          'Für diese Änderung ist keine ausführliche Begründung gespeichert.')}</p>}
      <button type="button" className="parent-progress__open-in-tree"
        onClick={() => onOpenSkill(change.skillId)}>
        {say(language, 'Найти навык в дереве', 'Kompetenz im Baum ansehen')} ↗
      </button>
    </div>}
  </div>;
}

/**
 * Details for the chosen lesson, taken only from the skill map: the skills that
 * improved and the child's own short lesson record from the post-lesson review.
 */
function SelectedLessonDetails({ data, language, lessonId, onOpenSkill }: {
  data: ParentSkillsDashboard; language: Language; lessonId: string | null;
  onOpenSkill: (skillId: string) => void;
}) {
  const points = data.lessonProgress ?? [];
  const index = points.findIndex(x => x.lessonId === lessonId);
  const point = index >= 0 ? points[index] : undefined;
  const lesson = data.lessons.find(x => x.id === lessonId);
  if (!point) return <p className="parent-progress__muted">
    {say(language, 'Выберите точку на графике, чтобы посмотреть, что изменилось на уроке.',
      'Wählen Sie einen Punkt aus, um zu sehen, was sich in dieser Stunde verändert hat.')}
  </p>;
  const previous = index > 0 ? points[index - 1] : null;
  const improved = improvedSkills(point);
  return <>
    <section className="panel parent-progress__covered">
      <div className="parent-progress__selected-heading">
        <div><small className="parent-progress__muted">{day(point.endedAt, language)}</small>
          <h2>{say(language, 'Коротко об уроке', 'Kurz zur Stunde')}</h2></div>
        {point.confirmedPercent != null && <span className="parent-progress__total-score">
          {say(language, 'Освоение класса:', 'Lernplan:')} {previous?.confirmedPercent == null
            ? percent(point.confirmedPercent)
            : `${percent(previous.confirmedPercent)} → ${percent(point.confirmedPercent)}`}
        </span>}
      </div>
      <p>{lesson?.summary || say(language,
        'Разбор этого урока ещё не готов. Он появится после проверки урока.',
        'Die Auswertung dieser Stunde ist noch nicht fertig.')}</p>
    </section>
    <ImprovedSkillsPanel key={point.lessonId} data={data} language={language}
      improved={improved} evidence={lesson?.evidence ?? []} onOpenSkill={onOpenSkill} />
  </>;
}

/** Collapsed by default; opening it lists the improved skills grouped by map topic. */
function ImprovedSkillsPanel({ data, language, improved, evidence, onOpenSkill }: {
  data: ParentSkillsDashboard; language: Language; improved: SkillChange[];
  evidence: ParentSkillsDashboard['lessons'][number]['evidence'];
  onOpenSkill: (skillId: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const title = say(language, 'Какие навыки улучшились', 'Welche Kompetenzen sich verbessert haben');
  return <section className={`panel parent-progress__dated-skills${open ? ' is-open' : ''}`} aria-label={title}>
    <button type="button" className="parent-progress__section-toggle" aria-expanded={open}
      onClick={() => setOpen(value => !value)}>
      <svg className="parent-progress__skill-chevron" viewBox="0 0 16 16" aria-hidden="true">
        <path d="M6 3.5L10.5 8 6 12.5" fill="none" stroke="currentColor" strokeWidth="1.8"
          strokeLinecap="round" strokeLinejoin="round" /></svg>
      <h2>{title}</h2>
      <span className="parent-progress__section-count">{improved.length}</span>
    </button>
    {open && (improved.length ? <div className="parent-progress__dated-topic-list">
      {groupByTopic(data, improved).map(group => <section className="parent-progress__dated-topic"
        key={group.id}>
        {group.title && <h3>{group.title}</h3>}
        {group.changes.map(change => <ImprovedSkill key={change.skillId} change={change}
          evidence={evidence.filter(item => item.skillId === change.skillId && item.explanation?.trim())}
          language={language} onOpenSkill={onOpenSkill} />)}
      </section>)}
    </div> : <p className="parent-progress__muted">
      {say(language, 'На этом уроке проценты в карте навыков не выросли.',
        'In dieser Stunde sind keine Prozentwerte in der Kompetenzkarte gestiegen.')}
    </p>)}
  </section>;
}

export function ParentSkillsPage({ onlyStudentIds }: {
  /** When given, only these children are shown (staged release). */
  onlyStudentIds?: readonly string[];
} = {}) {
  const { language } = useI18n();
  const [children, setChildren] = useState<{ studentId:string; studentName:string }[]>([]);
  const [selected, setSelected] = useState('');
  const [data, setData] = useState<ParentSkillsDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'graph' | 'tree'>('graph');
  const [focusedSkillId, setFocusedSkillId] = useState<string | null>(null);
  // The chart and the tree are refreshed from one authenticated dashboard response.
  const refreshCurrent = useRef<() => void>(() => {});

  const openSkillInTree = (skillId: string) => {
    setFocusedSkillId(skillId);
    setViewMode('tree');
    refreshCurrent.current();
  };
  const selectTreeSkill = (skillId: string) => {
    setFocusedSkillId(skillId);
    const latestMatchingLesson = [...(data?.lessonProgress ?? [])].reverse()
      .find(lesson => lesson.changes.some(change => change.skillId === skillId));
    if (latestMatchingLesson) setSelectedLessonId(latestMatchingLesson.lessonId);
  };

  useEffect(() => {
    let live = true;
    parentApi.children().then(all => {
      if (!live) return;
      const items = onlyStudentIds ? all.filter(item => onlyStudentIds.includes(item.studentId)) : all;
      setChildren(items.map(item => ({ studentId: item.studentId, studentName: item.studentName })));
      if (items.length) setSelected(items[0].studentId);
      else setLoading(false);
    }).catch(e => { if (live) { setError(String(e?.message ?? e)); setLoading(false); } });
    return () => { live = false; };
  }, []);
  useEffect(() => {
    if (!selected) return;
    let live = true;
    let inFlight = false;
    let initial = true;
    setLoading(true);setError('');setData(null);setSelectedLessonId(null);setFocusedSkillId(null);
    const refresh = () => {
      if (!live || inFlight) return;
      inFlight = true;
      parentApi.skills(selected).then(result => {
        if (!live) return;
        // A single new snapshot updates the graph totals AND tree mastery values.
        setData(result);
        setError('');
        const latest = [...(result.lessonProgress ?? [])]
          .sort((a,b) => Date.parse(b.endedAt) - Date.parse(a.endedAt))[0];
        setSelectedLessonId(previous => previous &&
          result.lessonProgress.some(lesson => lesson.lessonId === previous)
          ? previous : latest?.lessonId ?? null);
      }).catch(e => {
        // Do not discard earlier displayed skill values on a transient network error.
        if (live && initial) setError(String(e?.message ?? e));
      }).finally(() => {
        inFlight = false;
        if (live && initial) { initial = false; setLoading(false); }
      });
    };
    refresh();
    refreshCurrent.current = refresh;
    const onReturn = () => {
      if (document.visibilityState !== 'hidden') refresh();
    };
    const interval = window.setInterval(onReturn, 30_000);
    window.addEventListener('focus', onReturn);
    document.addEventListener('visibilitychange', onReturn);
    return () => {
      live = false;
      refreshCurrent.current = () => {};
      window.clearInterval(interval);
      window.removeEventListener('focus', onReturn);
      document.removeEventListener('visibilitychange', onReturn);
    };
  }, [selected]);

  return <div className="stack parent-dashboard parent-progress">
    <header className="parent-dashboard__heading">
      <div><h1>{say(language,'Карта навыков','Kompetenzkarte')}</h1>
        <p className="muted">{say(language,'Прогресс ребёнка по школьной программе с подтверждениями из уроков и домашних заданий.','Lernfortschritt aus Unterricht und Hausaufgaben mit nachvollziehbaren Belegen.')}</p>
      </div>
    </header>
    {children.length > 1 && <label className="parent-dashboard__child-picker">
      <span className="muted">{say(language,'Выберите ребёнка','Kind auswählen')}</span>
      <select className="input" value={selected} onChange={e=>setSelected(e.target.value)}>
        {children.map(x=><option key={x.studentId} value={x.studentId}>{x.studentName}</option>)}
      </select>
    </label>}
    {error && <div className="banner banner--error" role="alert">{error}</div>}
    {loading ? <p className="muted" role="status">{say(language,'Загружаем карту навыков…','Kompetenzkarte wird geladen…')}</p> :
      !selected ? <section className="panel parent-progress__empty">{say(language,'К этому аккаунту пока не привязан ученик.','Diesem Konto ist noch kein Kind zugeordnet.')}</section> :
      data && !data.boardId ? <section className="panel parent-progress__empty">
        {say(language,'Для выбранного класса пока нет однозначно определённой карты. Проверьте учебный профиль ребёнка.','Für diese Klasse ist noch kein eindeutiger Lernplan hinterlegt.')}
      </section> : data && <>
        <div className="parent-progress__view-switch" role="tablist"
          aria-label={say(language, 'Вид карты навыков', 'Kompetenzansicht')}>
          <button type="button" role="tab" aria-selected={viewMode === 'graph'}
            className={viewMode === 'graph' ? 'is-active' : ''}
            onClick={() => { setViewMode('graph'); refreshCurrent.current(); }}>
            {say(language, 'График роста', 'Lernkurve')}
          </button>
          <button type="button" role="tab" aria-selected={viewMode === 'tree'}
            className={viewMode === 'tree' ? 'is-active' : ''}
            onClick={() => { setViewMode('tree'); refreshCurrent.current(); }}>
            {say(language, 'Дерево навыков', 'Kompetenzbaum')}
          </button>
        </div>
        {viewMode === 'graph' ? <div role="tabpanel">
        <section className="panel parent-progress__chart-panel">
          <div className="parent-progress__section-title"><h2>{say(language,'Как растут знания','Lernfortschritt im Zeitverlauf')}</h2>
            <span className="parent-progress__muted">{say(language,'Точки уроков + актуальная карта отдельно','Unterrichtspunkte + aktueller Stand separat')}</span></div>
          <ProgressGraph data={data} language={language} selectedId={selectedLessonId}
            onSelect={id => setSelectedLessonId(current => current === id ? null : id)} />

        </section>
        <SelectedLessonDetails data={data} language={language} lessonId={selectedLessonId}
          onOpenSkill={openSkillInTree} />
        </div> : <div role="tabpanel">
          <ParentSkillsTree key={data.studentId} data={data} language={language}
            focusedSkillId={focusedSkillId} onSelectSkill={selectTreeSkill} />
        </div>}
        <p className="parent-progress__footnote">{say(language,
          'Проценты основаны на сохранённых проверках Mindcrafti. История изменений и доказательства показываются отдельно. Отсутствие оценки не означает отсутствие знаний.',
          'Werte stammen aus gespeicherten Prüfungen von Mindcrafti. Ohne Bewertung bedeutet nicht ohne Kenntnisse.')}</p>
      </>}
  </div>;
}


// Staged release: the skills dashboard with the per-lesson progress curve is
// shown only for these pupils. Every other parent keeps the coming-soon page.
export const PARENT_SKILLS_PREVIEW_STUDENT_IDS: readonly string[] = [
  'bd63718f-82a9-414d-b395-c4feb655cbca', // Anna
];

export function ParentSkillsEntryPage() {
  const { language } = useI18n();
  const [preview, setPreview] = useState<boolean | null>(null);
  useEffect(() => {
    let live = true;
    parentApi.children()
      .then(items => { if (live) setPreview(items.some(item =>
        PARENT_SKILLS_PREVIEW_STUDENT_IDS.includes(item.studentId))); })
      .catch(() => { if (live) setPreview(false); });
    return () => { live = false; };
  }, []);
  if (preview === null) return <p className="muted" role="status">
    {say(language, 'Загружаем карту навыков…', 'Kompetenzkarte wird geladen…')}</p>;
  if (preview) return <ParentSkillsPage onlyStudentIds={PARENT_SKILLS_PREVIEW_STUDENT_IDS} />;

  return <section className="panel parent-skills-coming-soon">
    <div className="parent-skills-coming-soon__icon" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <path d="M6 7l6 11 6-11M8 5h8" />
        <circle cx="6" cy="5" r="2.5" /><circle cx="18" cy="5" r="2.5" /><circle cx="12" cy="19" r="2.5" />
      </svg>
    </div>
    <h1>{say(language, 'Карта навыков скоро будет доступна', 'Die Kompetenzkarte ist bald verfügbar')}</h1>
    <p>{say(language,
      'Мы работаем над этим разделом, чтобы вы могли удобно отслеживать прогресс ребёнка.',
      'Wir arbeiten an diesem Bereich, damit Sie den Lernfortschritt Ihres Kindes übersichtlich verfolgen können.')}</p>
  </section>;
}
