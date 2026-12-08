import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ParentSkillsEntryPage, ParentSkillsPage } from './ParentSkillsPage';
import { parentApi, type ParentSkillsDashboard } from '../../api/parent';

vi.mock('../../api/parent', () => ({
  parentApi: { children: vi.fn(), skills: vi.fn(), skillsTree: vi.fn() },
}));
const { languageState } = vi.hoisted(() => ({ languageState: { language: 'RU' as 'RU' | 'DE' } }));
vi.mock('../../i18n/I18nContext', () => ({
  useI18n: () => languageState,
}));

const classroom = '11111111-1111-4111-8111-111111111111';
function dashboard(changes: ParentSkillsDashboard['lessonProgress'][number]['changes']):
  ParentSkillsDashboard {
  return {
    studentId: '22222222-2222-4222-8222-222222222222',
    studentName: 'Тестовый ученик', grade: 5, schoolType: 'GYMNASIUM',
    boardId: 'grade-5', boardTitle: 'Математика — навыки к концу 5 класса',
    curriculumSource: null, confirmedPercent: 15.1,
    assessedAveragePercent: 45, assessedSkills: 6, totalSkills: 39,
    updatedAt: null,
    topics: [{
      id: 'topic-1', title: 'Числа и вычисления', totalSkills: 9,
      assessedSkills: 6, averagePercent: 45, confirmedPercent: 30,
    }],
    skills: [
      { id: 'g5-1-7', title: 'Степени и степени десяти', germanTitle: null,
        topicId: 'topic-1', mastery: 45, updatedAt: null },
      { id: 'g5-1-1', title: 'Разряды и большие числа', germanTitle: null,
        topicId: 'topic-1', mastery: 60, updatedAt: null },
    ],
    trend: [],
    lessonProgress: [{
      lessonId: classroom, lessonTitle: 'Индивидуальный урок',
      endedAt: '2026-11-20T18:00:00Z', confirmedPercent: 15.1,
      assessedSkills: 6, changes,
    }],
    lessons: [{
      id: classroom, title: 'Индивидуальный урок', endedAt: '2026-11-20T18:00:00Z',
      reviewState: 'DONE', summary: 'Разобрали степени и возведение в степень.',
      summarySource: 'SKILL_MAP_REVIEW',
      evidence: [],
    }],
    practice: [],
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  languageState.language = 'RU';
  vi.mocked(parentApi.children).mockResolvedValue([{
    studentId: '22222222-2222-4222-8222-222222222222',
    studentName: 'Тестовый ученик', homeworkAssignedToday: 0,
    homeworkCompletedToday: 0, homeworkOpenToday: 0, cardsDueToday: 0,
    homeworks: [],
  }]);
});
afterEach(() => cleanup());

/** The improved-skills section is collapsed until the parent opens it. */
async function openImprovedSkills() {
  fireEvent.click(await screen.findByRole('button', { name: /Какие навыки улучшились/ }));
}

describe('parent curriculum changes per lesson', () => {
  it('hides all grade-wide assessed counters and lists only changed skills', async () => {
    vi.mocked(parentApi.skills).mockResolvedValue(dashboard([{
      skillId: 'g5-1-7', skillTitle: 'Степени и степени десяти',
      previous: 40, current: 45, changedAt: '2026-11-20T19:01:00Z',
      sourceType: 'LESSON', explanation: 'Самостоятельно вычислены степени.',
      excerpt: 'Авторство этих ответов подтверждено транскрипцией с userId Семёна',
    }]));
    render(<ParentSkillsPage />);
    const point = await screen.findByRole('button', { name: /Индивидуальный урок/ });
    expect(screen.queryByText(/проверено/)).not.toBeInTheDocument();
    expect(screen.queryByText('Разряды и большие числа')).not.toBeInTheDocument();
    // The newest lesson is selected automatically on opening the skills tab.
    expect(point).toHaveAttribute('aria-pressed', 'true');
    await openImprovedSkills();
    expect(screen.getAllByText('Степени и степени десяти').length).toBeGreaterThan(0);
    expect(screen.getByText('40% → 45%')).toBeInTheDocument();
    expect(screen.queryByText(/userId|транскрипц|Авторство|Основание:/i)).not.toBeInTheDocument();
    expect(screen.queryByText('Разряды и большие числа')).not.toBeInTheDocument();
    expect(screen.queryByText(/6\s*\/\s*9/)).not.toBeInTheDocument();
  });

  it('does not invent a changed skill when no mastery history exists', async () => {
    vi.mocked(parentApi.skills).mockResolvedValue(dashboard([]));
    render(<ParentSkillsPage />);
    expect((await screen.findByRole('button', { name: /Индивидуальный урок/ })))
      .toHaveAttribute('aria-pressed','true');
    await openImprovedSkills();
    expect(screen.queryByText('Степени и степени десяти')).not.toBeInTheDocument();
    expect(screen.getByText(/проценты в карте навыков не выросли/)).toBeInTheDocument();
  });

  it('switches from graph to the original tree for the same student', async () => {
    vi.mocked(parentApi.skills).mockResolvedValue(dashboard([{
      skillId:'g5-1-7', skillTitle:'Степени и степени десяти',
      previous:40, current:45, changedAt:'2026-11-20T19:01:00Z',
      sourceType:'LESSON', explanation:'Самостоятельные решения.',
      excerpt:null,
    }]));
    vi.mocked(parentApi.skillsTree).mockResolvedValue({
      boardId:'grade-5', boardRevision:3, boardUpdatedAt:'2026-11-20T20:00:00Z',
      board: {
        schemaVersion:1, title:'Математика 5 класс',grade:5,source:'Lehrplan',
        nodes:[
          {id:'g5-1-7',kind:'skill',title:'Степени и степени десяти',
            de:'Potenzen',description:'',example:'',source:'',color:'orange',
            x:0,y:0,archived:false,core:true,schoolTypes:[]},
        ],
        edges:[],
      },
    });
    render(<ParentSkillsPage />);
    await openImprovedSkills();
    fireEvent.click(screen.getByRole('button',{name:/Степени и степени десяти/}));
    fireEvent.click(screen.getByRole('button',{name:/Найти навык в дереве/}));
    expect(screen.getByRole('tab',{name:'Дерево навыков'})).toHaveAttribute('aria-selected','true');
    const iframe = await screen.findByTitle('Дерево навыков ребёнка') as HTMLIFrameElement;
    expect(iframe).toBeInTheDocument();
    expect(parentApi.skillsTree).toHaveBeenCalledWith('22222222-2222-4222-8222-222222222222');
    const post = vi.spyOn(iframe.contentWindow!, 'postMessage');
    fireEvent.load(iframe);
    await waitFor(() => expect(post).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'mindcrafti-skills-parent-config',
        progress: expect.objectContaining({
          boardId: 'grade-5',
          mastery: { 'g5-1-7': 45, 'g5-1-1': 60 },
        }),
      }),
      window.location.origin,
    ));
    fireEvent.click(screen.getByRole('tab',{name:'График роста'}));
    expect(screen.getByRole('button',{name:/Какие навыки улучшились/})).toBeInTheDocument();
  });

  it('refreshes one current snapshot for the open tree and the graph', async () => {
    const original = dashboard([]);
    original.lessonProgress[0].confirmedPercent = 14.9;
    const updated: ParentSkillsDashboard = {
      ...original,
      confirmedPercent: 16.5,
      skills: original.skills.map(skill =>
        skill.id === 'g5-1-7' ? { ...skill, mastery: 55 } : skill),
    };
    vi.mocked(parentApi.skills)
      .mockResolvedValueOnce(original)
      .mockResolvedValueOnce(original)
      .mockResolvedValue(updated);
    vi.mocked(parentApi.skillsTree).mockResolvedValue({
      boardId:'grade-5',boardRevision:3,boardUpdatedAt:'2026-11-20T20:00:00Z',
      board:{schemaVersion:1,title:'Математика 5 класс',grade:5,source:'Lehrplan',
        nodes:[{id:'g5-1-7',kind:'skill',title:'Степени и степени десяти',
          de:'Potenzen',description:'',example:'',source:'',color:'orange',
          x:0,y:0,archived:false,core:true,schoolTypes:[]}],edges:[]},
    });
    render(<ParentSkillsPage />);
    expect(await screen.findByText(/Текущая карта: 15.1%/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab',{name:'Дерево навыков'}));
    const iframe = await screen.findByTitle('Дерево навыков ребёнка') as HTMLIFrameElement;
    const post = vi.spyOn(iframe.contentWindow!, 'postMessage');
    fireEvent.load(iframe);
    await waitFor(() => expect(post).toHaveBeenCalledWith(
      expect.objectContaining({type:'mindcrafti-skills-parent-config',
        progress:expect.objectContaining({mastery:{'g5-1-7':45,'g5-1-1':60}})}),
      window.location.origin));
    fireEvent.focus(window);
    await waitFor(() => expect(post).toHaveBeenCalledWith(
      expect.objectContaining({type:'mindcrafti-skills-parent-config',
        progress:expect.objectContaining({
          overallPercent:16.5,
          mastery:{'g5-1-7':55,'g5-1-1':60},
        })}),
      window.location.origin));
    fireEvent.click(screen.getByRole('tab',{name:'График роста'}));
    expect(await screen.findByText(/Текущая карта: 16.5%/)).toBeInTheDocument();
    // A later review is a distinct current snapshot, never a fabricated lesson point.
    expect(screen.getByRole('img',{name:/Текущая карта: 16.5%/})).toBeInTheDocument();
    expect(screen.getByRole('button',{name:/Индивидуальный урок/})).toHaveAttribute('aria-pressed','true');
  });

  it('opens the chronologically newest lesson even if the API list is unordered', async () => {
    const data=dashboard([]);
    const older='33333333-3333-4333-8333-333333333333';
    data.lessonProgress=[
      {lessonId:classroom,lessonTitle:'Новый урок',endedAt:'2026-11-20T18:00:00Z',
        confirmedPercent:15.1,assessedSkills:6,changes:[]},
      {lessonId:older,lessonTitle:'Старый урок',endedAt:'2026-11-13T18:00:00Z',
        confirmedPercent:13.2,assessedSkills:6,changes:[]},
    ];
    data.lessons=[...data.lessons,{...data.lessons[0],id:older,title:'Старый урок',
      endedAt:'2026-11-13T18:00:00Z'}];
    vi.mocked(parentApi.skills).mockResolvedValue(data);
    render(<ParentSkillsPage />);
    expect((await screen.findByRole('button',{name:/Новый урок/})))
      .toHaveAttribute('aria-pressed','true');
    expect(screen.getByRole('button',{name:/Старый урок/}))
      .toHaveAttribute('aria-pressed','false');
  });
});


describe('parent lesson details from the skill map', () => {
  it('lists only improved skills and the child\'s own short lesson record', async () => {
    vi.mocked(parentApi.skills).mockResolvedValue(dashboard([
      { skillId: 'g5-1-7', skillTitle: 'Степени и степени десяти', previous: 40, current: 45,
        changedAt: '2026-11-20T19:01:00Z', sourceType: 'LESSON', explanation: '', excerpt: null },
      { skillId: 'g5-1-1', skillTitle: 'Разряды и большие числа', previous: 70, current: 60,
        changedAt: '2026-11-20T19:02:00Z', sourceType: 'LESSON', explanation: '', excerpt: null },
      { skillId: 'g5-1-2', skillTitle: 'Округление', previous: null, current: 50,
        changedAt: '2026-11-20T19:03:00Z', sourceType: 'LESSON', explanation: '', excerpt: null },
    ]));
    render(<ParentSkillsPage />);
    const improved = await screen.findByRole('region', { name: 'Какие навыки улучшились' });
    expect(improved).not.toHaveTextContent('Степени и степени десяти');
    await openImprovedSkills();
    expect(improved).toHaveTextContent('Степени и степени десяти');
    expect(improved).toHaveTextContent('40% → 45%');
    expect(improved).toHaveTextContent('Округление');
    expect(improved).toHaveTextContent('Первая оценка');
    expect(improved).not.toHaveTextContent('Разряды и большие числа');
    const recap = screen.getByRole('heading', { name: 'Коротко об уроке' });
    expect(screen.getByText('Разобрали степени и возведение в степень.')).toBeInTheDocument();
    // The short lesson record comes first, the improved skills below it.
    expect(recap.compareDocumentPosition(improved) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('groups improved skills by map topic and explains a skill only when it is opened', async () => {
    const data = dashboard([
      { skillId: 'g5-1-7', skillTitle: 'Степени и степени десяти', previous: 40, current: 45,
        changedAt: '2026-11-20T19:01:00Z', sourceType: 'LESSON', explanation: 'Запасное объяснение.', excerpt: null },
    ]);
    data.lessons[0].evidence = [
      { skillId: 'g5-1-7', skillTitle: 'Степени и степени десяти', previous: 40, current: 45,
        autonomy: 'HINTED', explanation: 'Верно вычислила степени после подсказки учителя.',
        excerpt: null, origin: 'STUDENT_SPEECH', changed: true },
    ];
    vi.mocked(parentApi.skills).mockResolvedValue(data);
    render(<ParentSkillsPage />);
    const improved = await screen.findByRole('region', { name: 'Какие навыки улучшились' });
    await openImprovedSkills();
    expect(improved).toHaveTextContent('Числа и вычисления');
    const toggle = screen.getByRole('button', { name: /Степени и степени десяти/ });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('Верно вычислила степени после подсказки учителя.')).not.toBeInTheDocument();
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Почему изменили процент')).toBeInTheDocument();
    expect(screen.getByText('Верно вычислила степени после подсказки учителя.')).toBeInTheDocument();
    expect(screen.getByText('с подсказкой')).toBeInTheDocument();
    expect(screen.queryByText('Запасное объяснение.')).not.toBeInTheDocument();
  });

  it('says the review is not ready instead of inventing a summary', async () => {
    const data = dashboard([]);
    data.lessons[0].summary = null;
    vi.mocked(parentApi.skills).mockResolvedValue(data);
    render(<ParentSkillsPage />);
    expect(await screen.findByText(/Разбор этого урока ещё не готов/)).toBeInTheDocument();
  });
});

describe('parent skills release gate', () => {
  const anna = 'bd63718f-82a9-414d-b395-c4feb655cbca';
  const child = (studentId: string, studentName: string) =>
    ({ studentId, studentName }) as Awaited<ReturnType<typeof parentApi.children>>[number];

  it.each([
    ['RU', 'Карта навыков скоро будет доступна', 'Мы работаем над этим разделом'],
    ['DE', 'Die Kompetenzkarte ist bald verfügbar', 'Wir arbeiten an diesem Bereich'],
  ] as const)('shows a localized coming-soon page for %s to parents outside the preview', async (language, heading, description) => {
    languageState.language = language;
    vi.mocked(parentApi.children).mockResolvedValue([child('33333333-3333-4333-8333-333333333333', 'Другой')]);
    const { container } = render(<ParentSkillsEntryPage />);
    expect(await screen.findByRole('heading', { name: heading })).toBeInTheDocument();
    expect(screen.getByText(new RegExp(description))).toBeInTheDocument();
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
    expect(container.querySelector('iframe')).toBeNull();
    expect(parentApi.skills).not.toHaveBeenCalled();
    expect(parentApi.skillsTree).not.toHaveBeenCalled();
  });

  it('shows the per-lesson progress curve only for the preview pupil', async () => {
    languageState.language = 'RU';
    vi.mocked(parentApi.children).mockResolvedValue([
      child('33333333-3333-4333-8333-333333333333', 'Другой'), child(anna, 'Anna')]);
    vi.mocked(parentApi.skills).mockResolvedValue(dashboard([]));
    render(<ParentSkillsEntryPage />);
    expect(await screen.findByRole('img', { name: 'История прогресса по урокам' })).toBeInTheDocument();
    expect(parentApi.skills).toHaveBeenCalledTimes(1);
    expect(parentApi.skills).toHaveBeenCalledWith(anna);
    expect(screen.queryByText('Выберите ребёнка')).not.toBeInTheDocument();
  });
});
