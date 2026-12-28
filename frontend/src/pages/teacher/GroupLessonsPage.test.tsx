import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api, ApiRequestError } from '../../api/client';
import type { GroupLesson, StudentGroup, StudentListItem, SubstitutionPreparation, User } from '../../api/types';
import { I18nProvider } from '../../i18n/I18nContext';
import { GroupLessonsPage } from './GroupLessonsPage';
import { trialInvitationsApi } from '../../api/trialInvitations';
import { lessonPreparationApi } from '../../api/lessonPreparation';
import { aiPilotApi } from '../../api/aiPilot';
import { lessonDayInstant, schoolDateKey } from '../../lib/lessonSchedule';

vi.mock('../../api/client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../api/client')>();
  return { ...actual, api: { ...actual.api,
    auth: { ...actual.api.auth, me: vi.fn() },
    lessons: { ...actual.api.lessons, groupLessons: vi.fn(), savedGroupLessons: vi.fn(), googleCalendarConnection: vi.fn(), create: vi.fn(), createSeries: vi.fn(), deleteLesson: vi.fn() },
    students: { ...actual.api.students, list: vi.fn(), reviewHistory: vi.fn(), lessonHistory: vi.fn() },
    homeworks: { ...actual.api.homeworks, listForStudent: vi.fn() },
    cards: { ...actual.api.cards, summaryForStudent: vi.fn() },
    groups: { ...actual.api.groups, list: vi.fn(), get: vi.fn() },
  } };
});

vi.mock('../../api/lessonPreparation',()=>({lessonPreparationApi:{get:vi.fn().mockResolvedValue({hasWorkbook:false,hasAnswers:false}),personalWorkbooks:vi.fn().mockResolvedValue({enabled:true,students:[]})}}));
vi.mock('../../api/trialInvitations',()=>({trialInvitationsApi:{listMine:vi.fn(),issue:vi.fn()}}));
vi.mock('../../api/aiPilot', () => ({ aiPilotApi: { workbookStatus: vi.fn(), generateWorkbook: vi.fn() } }));

const lessonApi = vi.mocked(api.lessons);
const trialNameLabel = 'Имя ученика';
const durationLabel = 'Длительность урока, минут';
const timeLabel = 'Время начала (Берлин)';

function lesson(title = 'Математика без Google'): GroupLesson {
  const start = lessonDayInstant(schoolDateKey(new Date()), 12);
  return { eventId: 'local-lesson', bindingKey: 'local-lesson', title,
    groupId: null, groupName: null, studentId: null, studentName: null, participantStudentIds: [],
    startsAt: start.toISOString(), endsAt: new Date(start.getTime() + 3600_000).toISOString(),
    meetUrl: null, calendarUrl: null };
}

function renderPage() {
  return render(<I18nProvider><MemoryRouter><GroupLessonsPage /></MemoryRouter></I18nProvider>);
}

async function chooseTarget(value: string) {
  const kind = value === 'trial' ? 'Пробный' : value.startsWith('group:') ? 'Группа' : 'Ученик';
  await userEvent.click(screen.getByRole('tab', { name: kind }));
  if (value === 'trial') return;
  await userEvent.click(screen.getByRole('combobox', { name: kind === 'Группа' ? 'Найти группу' : 'Найти ученика' }));
  const option = screen.getAllByRole('option').find((item) => item.getAttribute('data-value') === value);
  if (!option) throw new Error('Missing participant option: ' + value);
  await userEvent.click(option);
}

// Lessons below are built from "today" in Berlin (e.g. at 12:00 or 23:00), and
// the page disables actions for lessons that are already over. Pin the clock
// to a weekday morning in Berlin so the suite does not depend on when it runs.
// Only Date is faked and it keeps ticking, so waitFor, userEvent and the page's
// own timers still run on real time.
const FIXED_NOW = new Date('2026-12-09T09:00:00.000Z'); // Wed 10:00 Europe/Berlin

describe('native lesson schedule', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], shouldAdvanceTime: true });
    vi.setSystemTime(FIXED_NOW);
    vi.clearAllMocks();
    localStorage.clear();
    localStorage.setItem('language', 'RU');
    vi.mocked(trialInvitationsApi.listMine).mockResolvedValue([]);
    vi.mocked(aiPilotApi.workbookStatus).mockResolvedValue({enabled:true,eventId:'local-lesson',state:'NOT_STARTED'});
    vi.mocked(aiPilotApi.generateWorkbook).mockResolvedValue({enabled:true,eventId:'local-lesson',state:'QUEUED'});
    vi.mocked(lessonPreparationApi.get).mockResolvedValue({hasWorkbook:false,hasAnswers:false} as never);
    vi.mocked(lessonPreparationApi.personalWorkbooks).mockResolvedValue({enabled:true,students:[]});
    vi.mocked(api.auth.me).mockResolvedValue({ id: 'teacher', fullName: 'Teacher' } as User);
    vi.mocked(api.students.list).mockResolvedValue([]);
    vi.mocked(api.groups.list).mockResolvedValue([]);
    vi.mocked(api.students.reviewHistory).mockResolvedValue([]);
    vi.mocked(api.homeworks.listForStudent).mockResolvedValue([]);
    vi.mocked(api.cards.summaryForStudent).mockResolvedValue({ dueNow: 0, awaitingRepetition: 0 } as never);
    lessonApi.googleCalendarConnection.mockResolvedValue({ connected: false, authorizationUrl: null });
    lessonApi.groupLessons.mockResolvedValue([]);
    lessonApi.savedGroupLessons.mockResolvedValue([]);
    lessonApi.create.mockResolvedValue(lesson());
    lessonApi.createSeries.mockResolvedValue([lesson()]);
    lessonApi.deleteLesson.mockResolvedValue(undefined);
  });

  it('shows a substitute lesson in date order in the normal schedule and opens pupil history only on request', async () => {
    const regular = lesson('Обычный урок');
    const start = lessonDayInstant(schoolDateKey(new Date()), 18);
    const incoming: SubstitutionPreparation = {
      id:'assignment',sourceTeacherId:'source',eventId:'replacement-event',classId:'room',classStatus:'SCHEDULED',
      substituteTeacherId:'teacher',substituteName:'Матвей',title:'Группа 5',startsAt:start.toISOString(),
      endsAt:new Date(start.getTime()+3600_000).toISOString(),expiresAt:new Date(start.getTime()+7200_000).toISOString(),
      pupils:[{studentId:'max',name:'Максим'},{studentId:'seb',name:'Себастьян'}],
    };
    // If the normal schedule already includes the event, never duplicate it.
    lessonApi.groupLessons.mockResolvedValue([regular,{...regular,eventId:incoming.eventId,title:incoming.title,startsAt:incoming.startsAt,endsAt:incoming.endsAt}]);
    vi.mocked(api.students.lessonHistory).mockResolvedValue([]);
    const {container}=render(<I18nProvider><MemoryRouter><GroupLessonsPage incomingSubstitutions={[incoming]}/></MemoryRouter></I18nProvider>);
    const card=(await screen.findByText('Группа 5')).closest('article')!;
    const cards=container.querySelectorAll('.lesson-agenda-card');
    expect(cards).toHaveLength(2);
    expect(cards[0]).toHaveTextContent('Обычный урок');
    expect(cards[1]).toBe(card);
    expect(card).toHaveClass('lesson-agenda-card--substitution');
    expect(within(card).getByText('18:00')).toBeInTheDocument();
    expect(within(card).getByText('Замена')).toBeInTheDocument();
    expect(screen.queryByText('Замены уроков')).not.toBeInTheDocument();
    expect(within(card).queryByText('Показать историю уроков')).not.toBeInTheDocument();
    expect(within(card).getByRole('link',{name:'Открыть урок: Группа 5'})).toHaveAttribute('href','/teacher/lessons/replacement-event?substitution=1');
    await userEvent.click(within(card).getByRole('button',{name:'Настройки урока: Группа 5'}));
    expect(within(card).getByText('Максим',{exact:true})).toBeInTheDocument();
    expect(within(card).getByLabelText('Добавить PDF к уроку')).toBeInTheDocument();
    expect(within(card).queryByText('Удалить урок')).not.toBeInTheDocument();
    await userEvent.click(within(card).getAllByRole('button',{name:'Показать историю уроков'})[0]);
    expect(await within(card).findByText('Нет сохранённых уроков.')).toBeInTheDocument();
    expect(api.students.lessonHistory).toHaveBeenCalledWith('max');
    expect(lessonPreparationApi.get).not.toHaveBeenCalledWith(incoming.eventId);
  });

  it('starts the real owner workbook job from the orange button on a linked Sonja lesson', async ({ onTestFinished }) => {
    // The eligibility check requires a future lesson on the same Berlin day.
    vi.setSystemTime(new Date('2026-12-11T12:00:00+01:00'));
    onTestFinished(() => { vi.useRealTimers(); });
    const start = lessonDayInstant(schoolDateKey(new Date()), 23);
    lessonApi.groupLessons.mockResolvedValue([{
      ...lesson('Stunden (Sonja Chukhman)'), studentId: 'sonja-id', studentName: 'Соня',
      startsAt: start.toISOString(), endsAt: new Date(start.getTime() + 3600_000).toISOString(),
    }]);
    vi.mocked(api.auth.me).mockResolvedValue({
      id: '14e3c7c1-1fc8-41bd-858a-6c20efdd957a', fullName: 'Nick', role: 'TEACHER',
    } as User);
    vi.mocked(api.students.list).mockResolvedValue([{ id: 'sonja-id', fullName: 'Соня' } as StudentListItem]);
    renderPage();
    await screen.findByText('Stunden (Sonja Chukhman)');
    await userEvent.click(screen.getByRole('button', { name: /Настройки урока/ }));
    const create = await screen.findByRole('button', { name: 'Создать тетрадь' });
    await waitFor(() => expect(create).toBeEnabled());
    expect(create).toHaveStyle({ backgroundColor: '#ff6a00' });
    await userEvent.click(create);
    await waitFor(() => expect(aiPilotApi.generateWorkbook).toHaveBeenCalledOnce());
    expect(aiPilotApi.generateWorkbook).toHaveBeenCalledWith('local-lesson');
    expect(await screen.findByText('Сервер готовит PDF и ответы. Статус обновляется автоматически.')).toBeInTheDocument();
  });

  it('does not start owner workbook generation without a bound student or group', async ({ onTestFinished }) => {
    // The eligibility check requires a future lesson on the same Berlin day.
    vi.setSystemTime(new Date('2026-12-11T12:00:00+01:00'));
    onTestFinished(() => { vi.useRealTimers(); });
    const start = lessonDayInstant(schoolDateKey(new Date()), 23);
    lessonApi.groupLessons.mockResolvedValue([{
      ...lesson('Stunden (Sonja Chukhman)'),
      startsAt: start.toISOString(), endsAt: new Date(start.getTime() + 3600_000).toISOString(),
    }]);
    vi.mocked(api.auth.me).mockResolvedValue({
      id: '14e3c7c1-1fc8-41bd-858a-6c20efdd957a', fullName: 'Nick', role: 'TEACHER',
    } as User);
    renderPage();
    await screen.findByText('Stunden (Sonja Chukhman)');
    await userEvent.click(screen.getByRole('button', { name: /Настройки урока/ }));
    const create = await screen.findByRole('button', { name: 'Создать тетрадь' });
    expect(create).toBeDisabled();
    expect(screen.getByText('Сначала привяжите ученика или группу выше.')).toBeInTheDocument();
    expect(aiPilotApi.generateWorkbook).not.toHaveBeenCalled();
  });

  it('marks a personal-only individual lesson ready when both PDFs belong to that student', async () => {
    const mark = { ...lesson('Марк — математика'), studentId: 'mark-student', studentName: 'Марк' };
    lessonApi.groupLessons.mockResolvedValue([mark]);
    vi.mocked(lessonPreparationApi.personalWorkbooks).mockResolvedValue({
      enabled: true,
      students: [{ studentId: 'mark-student', studentName: 'Марк', hasWorkbook: true,
        filename: 'mark.pdf', version: 1, hasAnswers: true, answersFilename: 'answers.pdf', answersVersion: 1 }],
    });
    renderPage();
    expect(await screen.findByText('Материалы готовы')).toBeInTheDocument();
    expect(lessonPreparationApi.personalWorkbooks).toHaveBeenCalledWith(mark.eventId);
  });

  it('does not accept another pupil personal PDFs for an individual lesson', async () => {
    lessonApi.groupLessons.mockResolvedValue([{
      ...lesson('Марк — математика'), studentId: 'mark-student', studentName: 'Марк',
    }]);
    vi.mocked(lessonPreparationApi.personalWorkbooks).mockResolvedValue({
      enabled: true,
      students: [{ studentId: 'another', studentName: 'Другой', hasWorkbook: true,
        filename: 'other.pdf', version: 1, hasAnswers: true, answersFilename: 'other-answers.pdf', answersVersion: 1 }],
    });
    renderPage();
    expect(await screen.findByText('Материалы не готовы')).toBeInTheDocument();
  });

  it('requires a personal worksheet and answers for every group pupil without shared PDFs', async () => {
    lessonApi.groupLessons.mockResolvedValue([{
      ...lesson('Группа'), groupId: 'group-1', groupName: 'Группа',
    }]);
    vi.mocked(lessonPreparationApi.personalWorkbooks).mockResolvedValue({
      enabled: true,
      students: [
        { studentId: 'one', studentName: 'Первый', hasWorkbook: true, filename: 'one.pdf',
          version: 1, hasAnswers: true, answersFilename: 'one-answers.pdf', answersVersion: 1 },
        { studentId: 'two', studentName: 'Второй', hasWorkbook: true, filename: 'two.pdf',
          version: 1, hasAnswers: false, answersFilename: null, answersVersion: 0 },
      ],
    });
    renderPage();
    expect(await screen.findByText('Материалы не готовы')).toBeInTheDocument();
  });

  it('shows the copy link control for an unassigned trial with an arbitrary calendar title', async () => {
    const start = lessonDayInstant(schoolDateKey(new Date()), 23);
    lessonApi.groupLessons.mockResolvedValue([{
      ...lesson('Werte, die bleiben — VON POLL IMMOBILIEN'),
      eventId: 'calendar-foreign-title',
      bindingKey: 'calendar-foreign-title',
      startsAt: start.toISOString(),
      endsAt: new Date(start.getTime() + 3600_000).toISOString(),
    }]);
    renderPage();
    await screen.findByText('Werte, die bleiben — VON POLL IMMOBILIEN');
    expect(screen.getByRole('button', { name: 'Скопировать ссылку на пробный урок' })).toBeInTheDocument();
  });

  it('shows the saved schedule before Google refresh and optional page data finish', async () => {
    let finishRefresh!: (rows: GroupLesson[]) => void;
    lessonApi.savedGroupLessons.mockResolvedValue([lesson('Saved lesson')]);
    lessonApi.groupLessons.mockReturnValue(new Promise(resolve => { finishRefresh = resolve; }));
    vi.mocked(api.students.list).mockReturnValue(new Promise(() => {}));
    renderPage();
    expect(await screen.findByText('Saved lesson')).toBeInTheDocument();
    expect(screen.queryByText('Загрузка…')).not.toBeInTheDocument();
    expect(screen.getByText('Обновляем расписание…')).toBeInTheDocument();
    expect(api.homeworks.listForStudent).not.toHaveBeenCalled();
    await act(async () => { finishRefresh([lesson('Updated lesson')]); });
    expect(await screen.findByText('Updated lesson')).toBeInTheDocument();
    expect(screen.queryByText('Saved lesson')).not.toBeInTheDocument();
  });

  it('keeps saved lessons usable if the background calendar refresh fails', async () => {
    lessonApi.savedGroupLessons.mockResolvedValue([lesson('Saved lesson')]);
    lessonApi.groupLessons.mockRejectedValue(new Error('Google offline'));
    renderPage();
    expect(await screen.findByText('Saved lesson')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Открыть урок: Saved lesson' })).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText('Обновляем расписание…')).not.toBeInTheDocument());
  });

  it('does not replace a fresh schedule with a late older saved snapshot', async () => {
    let finishSaved!: (rows: GroupLesson[]) => void;
    lessonApi.savedGroupLessons.mockReturnValue(new Promise(resolve => { finishSaved = resolve; }));
    lessonApi.groupLessons.mockResolvedValue([lesson('Fresh lesson')]);
    renderPage();
    await screen.findByText('Fresh lesson');
    await act(async () => { finishSaved([lesson('Older lesson')]); });
    expect(screen.getByText('Fresh lesson')).toBeInTheDocument();
    expect(screen.queryByText('Older lesson')).not.toBeInTheDocument();
  });

  it('loads student details only when the group card opens and fetches homework once', async () => {
    const group = { id: 'g1', name: 'Group', students: [{ id: 's1', fullName: 'Student' }] } as StudentGroup;
    vi.mocked(api.groups.list).mockResolvedValue([group]);
    lessonApi.groupLessons.mockResolvedValue([{ ...lesson(), groupId: group.id, groupName: group.name }]);
    renderPage();
    await screen.findByText('Математика без Google');
    expect(api.homeworks.listForStudent).not.toHaveBeenCalled();
    expect(api.students.reviewHistory).not.toHaveBeenCalled();
    expect(api.cards.summaryForStudent).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: /Настройки урока/ }));
    await screen.findByText('Кратко перед уроком');
    expect(api.homeworks.listForStudent).toHaveBeenCalledExactlyOnceWith('s1');
    expect(api.students.reviewHistory).toHaveBeenCalledExactlyOnceWith('s1');
    await userEvent.click(screen.getByRole('button', { name: /Настройки урока/ }));
    await userEvent.click(screen.getByRole('button', { name: /Настройки урока/ }));
    expect(api.homeworks.listForStudent).toHaveBeenCalledTimes(1);
  });

  it('does not restore a deleted lesson when an older background refresh finishes later', async () => {
    let finishOldRefresh!: (rows: GroupLesson[]) => void;
    lessonApi.savedGroupLessons.mockResolvedValueOnce([lesson()]).mockResolvedValue([]);
    lessonApi.groupLessons.mockReturnValueOnce(new Promise(resolve => { finishOldRefresh = resolve; })).mockResolvedValue([]);
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    try {
      renderPage();
      await screen.findByText('Математика без Google');
      await userEvent.click(screen.getByRole('button', { name: /Настройки урока/ }));
      await userEvent.click(screen.getByRole('button', { name: 'Удалить урок' }));
      await waitFor(() => expect(screen.queryByText('Математика без Google')).not.toBeInTheDocument());
      await act(async () => { finishOldRefresh([lesson()]); });
      expect(screen.queryByText('Математика без Google')).not.toBeInTheDocument();
    } finally { confirm.mockRestore(); }
  });

  it('waits for the first refresh before declaring an empty saved schedule empty', async () => {
    let finishRefresh!: (rows: GroupLesson[]) => void;
    lessonApi.groupLessons.mockReturnValue(new Promise(resolve => { finishRefresh = resolve; }));
    renderPage();
    await waitFor(() => expect(lessonApi.savedGroupLessons).toHaveBeenCalled());
    expect(screen.queryByText('На этот день уроков нет')).not.toBeInTheDocument();
    await act(async () => { finishRefresh([lesson()]); });
    expect(await screen.findByText('Математика без Google')).toBeInTheDocument();
  });

  it('deletes a test lesson only after confirmation and refreshes the timetable', async () => {
    lessonApi.groupLessons.mockResolvedValueOnce([lesson()]).mockResolvedValue([]);
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    try {
      renderPage();
      await screen.findByText('Математика без Google');
      await userEvent.click(screen.getByRole('button', { name: /Настройки урока/ }));
      await userEvent.click(screen.getByRole('button', { name: 'Удалить урок' }));
      await waitFor(() => expect(lessonApi.deleteLesson).toHaveBeenCalledWith('local-lesson'));
      await waitFor(() => expect(screen.queryByText('Математика без Google')).not.toBeInTheDocument());
      expect(confirm).toHaveBeenCalledOnce();
    } finally { confirm.mockRestore(); }
  });

  it('keeps lessons visible when deletion is rejected as a conflict', async () => {
    lessonApi.groupLessons.mockResolvedValue([lesson()]);
    lessonApi.deleteLesson.mockRejectedValue(new ApiRequestError(409, 'CONFLICT', 'Online class open'));
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    try {
      renderPage();
      await screen.findByText('Математика без Google');
      await userEvent.click(screen.getByRole('button', { name: /Настройки урока/ }));
      await userEvent.click(screen.getByRole('button', { name: 'Удалить урок' }));
      await waitFor(() => expect(screen.getByText(/Не удалось удалить урок из-за конфликта/)).toBeInTheDocument());
      expect(screen.getByText('Математика без Google')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Повторить загрузку' })).not.toBeInTheDocument();
    } finally { confirm.mockRestore(); }
  });

  it('does not remove an unconfirmed lesson', async () => {
    lessonApi.groupLessons.mockResolvedValue([lesson()]);
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    try {
      renderPage();
      await screen.findByText('Математика без Google');
      await userEvent.click(screen.getByRole('button', { name: /Настройки урока/ }));
      await userEvent.click(screen.getByRole('button', { name: 'Удалить урок' }));
      expect(lessonApi.deleteLesson).not.toHaveBeenCalled();
      expect(screen.getByText('Математика без Google')).toBeInTheDocument();
    } finally { confirm.mockRestore(); }
  });

  it('shows the selected-day agenda and week controls without Google', async () => {
    lessonApi.groupLessons.mockResolvedValue([lesson()]);
    renderPage();
    expect(await screen.findByText('Математика без Google')).toBeInTheDocument();
    expect(lessonApi.groupLessons).toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Запланировать урок' })).toBeInTheDocument();
    expect(within(screen.getByRole('group', { name: 'Выбрать день уроков' })).getAllByRole('button')).toHaveLength(7);
    expect(screen.getByRole('button', { name: 'Следующая неделя' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^Открыть урок/ })).toHaveAttribute('href', '/teacher/lessons/local-lesson');
    expect(screen.queryByRole('button', { name: 'Начать урок' })).not.toBeInTheDocument();
    expect(screen.getByText('12:00')).toBeInTheDocument();
  });

  it('keeps the scheduled time visible for imported Google lessons', async () => {
    const imported = { ...lesson('Google lesson'), eventId: 'google-event', bindingKey: 'google-event' };
    lessonApi.groupLessons.mockResolvedValue([imported]);
    renderPage();
    await screen.findByText('Google lesson');
    expect(screen.getByText('12:00')).toBeInTheDocument();
    expect(screen.queryByText('60 мин')).not.toBeInTheDocument();
  });

  it('does not hide the schedule when optional Google connection lookup fails', async () => {
    lessonApi.googleCalendarConnection.mockRejectedValue(new Error('Google unavailable'));
    lessonApi.groupLessons.mockResolvedValue([lesson()]);
    renderPage();
    expect(await screen.findByText('Математика без Google')).toBeInTheDocument();
  });

  it('creates a trial with a date, name-based title and 45-minute duration', async () => {
    const trialTitle = 'Пробный урок · Анна Петрова';
    lessonApi.create.mockResolvedValue(lesson(trialTitle));
    lessonApi.groupLessons.mockResolvedValueOnce([]).mockResolvedValue([lesson(trialTitle)]);
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: 'Запланировать урок' }));
    fireEvent.change(screen.getByLabelText(timeLabel), { target: { value: '15:00' } });
    expect(screen.queryByLabelText('Название урока')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Окончание урока')).not.toBeInTheDocument();
    expect(screen.getByLabelText(timeLabel)).toHaveAttribute('placeholder', 'ЧЧ:ММ');
    expect(screen.getByLabelText('Дата урока')).toHaveAttribute('placeholder', 'ДД.ММ.ГГГГ');
    await chooseTarget('trial');
    fireEvent.change(screen.getByLabelText(timeLabel), { target: { value: '13:00' } });
    await userEvent.type(screen.getByLabelText(trialNameLabel), 'Анна Петрова');
    fireEvent.change(screen.getByLabelText('Дата урока'), { target: { value: '2026-11-10' } });
    fireEvent.change(screen.getByLabelText(timeLabel), { target: { value: '16:30' } });
    fireEvent.change(screen.getByLabelText(durationLabel), { target: { value: '45' } });
    await userEvent.click(screen.getByRole('button', { name: 'Сохранить урок' }));
    await waitFor(() => expect(lessonApi.create).toHaveBeenCalledOnce());
    const payload = lessonApi.create.mock.calls[0][0];
    expect(payload).toMatchObject({ title: trialTitle, groupId: null, studentId: null });
    expect(payload.startsAt).toBe('2026-11-10T15:30:00.000Z');
    expect(payload.endsAt).toBe('2026-11-10T16:15:00.000Z');
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Урок создан: ' + trialTitle));
    expect(lessonApi.groupLessons).toHaveBeenCalledTimes(2);
    expect(screen.getAllByRole('link', { name: /^Открыть урок/ })).toHaveLength(2);
  });

  it('uses the selected student name and keeps selection and duration when saving fails', async () => {
    vi.mocked(api.students.list).mockResolvedValue([{ id: 'student-1', fullName: 'Локальный ученик' } as StudentListItem]);
    lessonApi.create.mockRejectedValue(new Error('Network unavailable'));
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: 'Запланировать урок' }));
    fireEvent.change(screen.getByLabelText(timeLabel), { target: { value: '15:00' } });
    await chooseTarget('student:student-1');
    fireEvent.change(screen.getByLabelText(timeLabel), { target: { value: '14:00' } });
    fireEvent.change(screen.getByLabelText(durationLabel), { target: { value: '90' } });
    await userEvent.click(screen.getByRole('button', { name: 'Сохранить урок' }));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(lessonApi.create).toHaveBeenCalledWith(expect.objectContaining({ title: 'Локальный ученик', groupId: null, studentId: 'student-1' }));
    expect(screen.getByRole('combobox', { name: 'Найти ученика' })).toHaveValue('Локальный ученик');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(screen.getByLabelText(durationLabel)).toHaveValue(90);
    expect(screen.getByLabelText(timeLabel)).toHaveValue('14:00');
    expect(screen.getByRole('button', { name: 'Сохранить урок' })).toBeEnabled();
    expect(screen.queryByLabelText(trialNameLabel)).not.toBeInTheDocument();
  });

  it('uses the group name and selects a created lesson outside this week', async () => {
    const future = lesson('Тестовая группа');
    const date = new Date();
    date.setDate(date.getDate() + 20);
    future.startsAt = date.toISOString();
    future.endsAt = new Date(date.getTime() + 3600_000).toISOString();
    lessonApi.create.mockResolvedValue(future);
    lessonApi.groupLessons.mockResolvedValueOnce([]).mockResolvedValue([future]);
    vi.mocked(api.groups.list).mockResolvedValue([{ id: 'group-1', name: 'Тестовая группа', students: [] } as unknown as StudentGroup]);
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: 'Запланировать урок' }));
    fireEvent.change(screen.getByLabelText(timeLabel), { target: { value: '15:00' } });
    await chooseTarget('group:group-1');
    fireEvent.change(screen.getByLabelText(timeLabel), { target: { value: '15:00' } });
    await userEvent.click(screen.getByRole('button', { name: 'Сохранить урок' }));
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Урок создан: Тестовая группа'));
    expect(lessonApi.create).toHaveBeenCalledWith(expect.objectContaining({ title: 'Тестовая группа', groupId: 'group-1', studentId: null }));
    expect(within(screen.getByRole('group', { name: 'Выбрать день уроков' })).getByRole('button', { pressed: true })).toHaveTextContent(new Intl.DateTimeFormat('ru-RU', { timeZone: 'Europe/Berlin', day: 'numeric' }).format(date));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('requires a target and a positive whole-minute duration before posting', async () => {
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: 'Запланировать урок' }));
    fireEvent.change(screen.getByLabelText(timeLabel), { target: { value: '15:00' } });
    await userEvent.click(screen.getByRole('button', { name: 'Сохранить урок' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Выберите');
    expect(lessonApi.create).not.toHaveBeenCalled();
    await chooseTarget('trial');
    await userEvent.type(screen.getByLabelText(trialNameLabel), 'Анна Петрова');
    for (const value of ['0', '-5', '1.5', '1441']) {
      fireEvent.change(screen.getByLabelText(durationLabel), { target: { value } });
      await userEvent.click(screen.getByRole('button', { name: 'Сохранить урок' }));
      expect(screen.getByLabelText(durationLabel)).toBeInvalid();
    }
    expect(lessonApi.create).not.toHaveBeenCalled();
  });

  it('requires a nonblank trial name without creating a lesson', async () => {
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: 'Запланировать урок' }));
    fireEvent.change(screen.getByLabelText(timeLabel), { target: { value: '15:00' } });
    await chooseTarget('trial');
    await userEvent.type(screen.getByLabelText(trialNameLabel), '   ');
    await userEvent.click(screen.getByRole('button', { name: 'Сохранить урок' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Укажите имя ученика');
    expect(lessonApi.create).not.toHaveBeenCalled();
  });

  it('previews a month of Thursdays and saves it with one series request', async () => {
    vi.mocked(api.groups.list).mockResolvedValue([{ id: 'group-1', name: 'Группа 1', students: [] } as unknown as StudentGroup]);
    const created = ['2026-10-22', '2026-10-29', '2026-11-05', '2026-11-12', '2026-11-19'].map((date, index) => ({
      ...lesson('Группа 1'), eventId: 'local-series-' + index,
      startsAt: new Date(date + 'T00:00:00').toISOString(), endsAt: new Date(new Date(date + 'T00:00:00').getTime() + 3600_000).toISOString(),
    }));
    lessonApi.createSeries.mockResolvedValue(created);
    lessonApi.groupLessons.mockResolvedValueOnce([]).mockResolvedValue(created);
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: 'Запланировать урок' }));
    fireEvent.change(screen.getByLabelText(timeLabel), { target: { value: '15:00' } });
    await chooseTarget('group:group-1');
    fireEvent.change(screen.getByLabelText('Дата урока'), { target: { value: '2026-10-22' } });
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Месяц', pressed: false }));
    expect(screen.getByRole('checkbox', { name: 'Четверг' })).toBeChecked();
    expect(screen.getByRole('list', { name: 'Даты уроков' }).children).toHaveLength(5);
    expect(screen.getByRole('status')).toHaveTextContent('Период: 22.10.2026 — 21.11.2026');
    await userEvent.click(screen.getByRole('button', { name: 'Создать серию (5)' }));
    await waitFor(() => expect(lessonApi.createSeries).toHaveBeenCalledOnce());
    expect(lessonApi.createSeries).toHaveBeenCalledWith({ title: 'Группа 1', startDate: '2026-10-22', startTime: '15:00', durationMinutes: 60, period: 'MONTH', weekdays: [4], groupId: 'group-1', studentId: null });
    expect(lessonApi.create).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Создано уроков: 5'));
  });

  it('requires a weekday for a series and can return to a single lesson', async () => {
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: 'Запланировать урок' }));
    fireEvent.change(screen.getByLabelText(timeLabel), { target: { value: '15:00' } });
    await chooseTarget('trial');
    await userEvent.type(screen.getByLabelText(trialNameLabel), 'Анна Петрова');
    fireEvent.change(screen.getByLabelText('Дата урока'), { target: { value: '2026-10-22' } });
    await userEvent.click(screen.getByRole('button', { name: '2 недели' }));
    await userEvent.click(screen.getByRole('checkbox', { name: 'Четверг' }));
    await userEvent.click(screen.getByRole('button', { name: 'Создать серию (0)' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Выберите хотя бы один день недели');
    expect(lessonApi.createSeries).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Один урок' }));
    expect(screen.queryByRole('checkbox', { name: 'Четверг' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Сохранить урок' }));
    await waitFor(() => expect(lessonApi.create).toHaveBeenCalledOnce());
    expect(lessonApi.createSeries).not.toHaveBeenCalled();
  });

  it('keeps repeat options and selected dates after a failed series request', async () => {
    lessonApi.createSeries.mockRejectedValue(new Error('Network failure'));
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: 'Запланировать урок' }));
    fireEvent.change(screen.getByLabelText(timeLabel), { target: { value: '15:00' } });
    await chooseTarget('trial');
    await userEvent.type(screen.getByLabelText(trialNameLabel), 'Анна Петрова');
    fireEvent.change(screen.getByLabelText('Дата урока'), { target: { value: '2026-10-22' } });
    await userEvent.click(screen.getByRole('button', { name: '3 недели' }));
    await userEvent.click(screen.getByRole('checkbox', { name: 'Понедельник' }));
    await userEvent.click(screen.getByRole('button', { name: 'Создать серию (6)' }));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '3 недели' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('checkbox', { name: 'Четверг' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Понедельник' })).toBeChecked();
    expect(screen.getByRole('button', { name: 'Создать серию (6)' })).toBeEnabled();
  });

  it('does not carry a trial name into a regular group lesson', async () => {
    vi.mocked(api.groups.list).mockResolvedValue([{ id: 'group-1', name: 'Группа 1', students: [] } as unknown as StudentGroup]);
    lessonApi.create.mockRejectedValue(new Error('Keep the form open'));
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: 'Запланировать урок' }));
    fireEvent.change(screen.getByLabelText(timeLabel), { target: { value: '15:00' } });
    await chooseTarget('trial');
    await userEvent.type(screen.getByLabelText(trialNameLabel), 'Анна Петрова');
    await chooseTarget('group:group-1');
    await userEvent.click(screen.getByRole('button', { name: 'Сохранить урок' }));
    await screen.findByRole('alert');
    expect(lessonApi.create).toHaveBeenCalledWith(expect.objectContaining({ title: 'Группа 1', groupId: 'group-1', studentId: null }));
    await chooseTarget('trial');
    expect(screen.getByLabelText(trialNameLabel)).toHaveValue('');
  });
  it('opens planning above the page, traps focus and restores the trigger on Escape while preserving a draft', async () => {
    const view = renderPage();
    const trigger = await screen.findByRole('button', { name: 'Запланировать урок' });
    await waitFor(() => expect(trigger).toBeEnabled());
    await userEvent.click(trigger);
    const dialog = screen.getByRole('dialog', { name: 'Запланировать урок' });
    const close = within(dialog).getByRole('button', { name: 'Закрыть планирование' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(document.body.style.overflow).toBe('hidden');
    expect(view.container).toHaveAttribute('inert');
    expect(close).toHaveFocus();
    await chooseTarget('trial');
    await userEvent.type(screen.getByLabelText(trialNameLabel), 'Анна Петрова');
    fireEvent.change(screen.getByLabelText(durationLabel), { target: { value: '90' } });
    close.focus();
    fireEvent.keyDown(close, { key: 'Tab', shiftKey: true });
    expect(screen.getByRole('button', { name: 'Сохранить урок' })).toHaveFocus();
    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
    expect(document.body.style.overflow).toBe('');
    expect(view.container).not.toHaveAttribute('inert');
    await userEvent.click(trigger);
    expect(screen.getByLabelText(trialNameLabel)).toHaveValue('Анна Петрова');
    expect(screen.getByLabelText(durationLabel)).toHaveValue(90);
    expect(lessonApi.create).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('dialog').parentElement!);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('navigates across weeks and shows only lessons on the selected date', async () => {
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    const shifted = (days: number, title: string): GroupLesson => {
      const start = new Date(today + 'T12:00:00'); start.setDate(start.getDate() + days);
      return { ...lesson(title), eventId: 'local-' + days, startsAt: start.toISOString(), endsAt: new Date(start.getTime() + 3600_000).toISOString() };
    };
    lessonApi.groupLessons.mockResolvedValue([shifted(-7, 'Прошлая неделя'), shifted(7, 'Следующая неделя')]);
    renderPage();
    await screen.findByText('На этот день уроков нет');
    expect(screen.queryByRole('heading', { name: 'Следующая неделя' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Следующая неделя' }));
    expect(screen.getByRole('heading', { name: 'Следующая неделя' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Прошлая неделя' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Предыдущая неделя' }));
    await userEvent.click(screen.getByRole('button', { name: 'Предыдущая неделя' }));
    expect(screen.getByRole('heading', { name: 'Прошлая неделя' })).toBeInTheDocument();
    expect(within(screen.getByRole('group', { name: 'Выбрать день уроков' })).getByRole('button', { pressed: true })).toBeInTheDocument();
  });

  it('starts planning on the selected day and restores body scrolling when unmounted', async () => {
    const view = renderPage();
    const trigger = await screen.findByRole('button', { name: 'Запланировать урок' });
    await waitFor(() => expect(trigger).toBeEnabled());
    const today = new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Berlin',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
    const nextWeek = new Date(today+'T12:00:00Z'); nextWeek.setUTCDate(nextWeek.getUTCDate()+7);
    await userEvent.click(screen.getByRole('button',{name:'Следующая неделя'}));
    await userEvent.click(trigger);
    expect(screen.getByLabelText('Дата урока')).toHaveValue(nextWeek.toISOString().slice(0,10).split('-').reverse().join('.'));
    view.unmount();
    expect(document.body.style.overflow).toBe('');
  });

  it('keeps the imported Meet launch and binding controls available in lesson settings', async () => {
    lessonApi.groupLessons.mockResolvedValue([{ ...lesson('Google lesson'), eventId: 'google-event', meetUrl: 'https://meet.google.com/test', calendarUrl: 'https://calendar.google.com/' }]);
    renderPage();
    await screen.findByText('Google lesson');
    expect(screen.getByRole('link', { name: /^Открыть урок/ })).toHaveAttribute('href', '/teacher/lessons/google-event');
    await userEvent.click(screen.getByRole('button', { name: 'Настройки урока: Google lesson' }));
    expect(screen.getByRole('button', { name: 'Начать урок' })).toBeInTheDocument();
    expect(screen.getByLabelText('Группа или ученик для этого события')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Google Calendar' })).toHaveAttribute('href', 'https://calendar.google.com/');
  });

  it('keeps the drawer open and prevents duplicate submission while the save is pending', async () => {
    let finishSave!: (value: GroupLesson) => void;
    lessonApi.create.mockImplementation(() => new Promise((resolve) => { finishSave = resolve; }));
    renderPage();
    const trigger = await screen.findByRole('button', { name: 'Запланировать урок' });
    await waitFor(() => expect(trigger).toBeEnabled());
    await userEvent.click(trigger);
    fireEvent.change(screen.getByLabelText(timeLabel), { target: { value: '15:00' } });
    await chooseTarget('trial');
    await userEvent.type(screen.getByLabelText(trialNameLabel), 'Анна Петрова');
    await userEvent.click(screen.getByRole('button', { name: 'Сохранить урок' }));
    const dialog = screen.getByRole('dialog');
    expect(screen.getByRole('button', { name: 'Закрыть планирование' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Сохраняем…' })).toBeDisabled();
    fireEvent.keyDown(dialog, { key: 'Escape' });
    fireEvent.click(dialog.parentElement!);
    expect(dialog).toBeInTheDocument();
    expect(lessonApi.create).toHaveBeenCalledOnce();
    finishSave(lesson('Сохранённый пробный урок'));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(document.body.style.overflow).toBe('');
    expect(trigger).toHaveFocus();
  });

  it('opens student and group lists only on request, searches and closes after choosing', async () => {
    vi.mocked(api.students.list).mockResolvedValue([
      { id: 'anna', fullName: 'Анна Иванова', username: 'anna8', grade: 8, status: 'ACTIVE' },
      { id: 'mark', fullName: 'Марк', username: 'mark6', grade: 6, status: 'ACTIVE' },
      { id: 'inactive', fullName: 'Бывший ученик', status: 'INACTIVE' },
    ] as StudentListItem[]);
    vi.mocked(api.groups.list).mockResolvedValue([{ id: 'group-1', name: 'Математика 8', students: [{ id: 'anna', fullName: 'Анна Иванова' }] }] as StudentGroup[]);
    renderPage();
    const trigger = await screen.findByRole('button', { name: 'Запланировать урок' });
    await waitFor(() => expect(trigger).toBeEnabled());
    await userEvent.click(trigger);
    const search = screen.getByRole('combobox', { name: 'Найти ученика' });
    expect(search).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    await userEvent.click(search);
    expect(screen.getAllByRole('option')).toHaveLength(2);
    expect(screen.queryByRole('option', { name: 'Бывший ученик' })).not.toBeInTheDocument();
    fireEvent.change(search, { target: { value: '8' } });
    expect(screen.getByRole('option', { name: 'Анна Иванова' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Марк' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('option', { name: 'Анна Иванова' }));
    expect(search).toHaveValue('Анна Иванова');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    await userEvent.click(search);
    expect(screen.getAllByRole('option')).toHaveLength(2);
    expect(screen.getByRole('option', { name: 'Анна Иванова' })).toHaveAttribute('aria-selected', 'true');
    fireEvent.change(search, { target: { value: 'не существует' } });
    expect(screen.getByText(/Ничего не найдено/)).toBeInTheDocument();
    await userEvent.click(screen.getByLabelText('Дата урока'));
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(search).toHaveValue('Анна Иванова');
    await userEvent.click(screen.getByRole('tab', { name: 'Группа' }));
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    const groupSearch = screen.getByRole('combobox', { name: 'Найти группу' });
    await userEvent.click(groupSearch);
    fireEvent.change(groupSearch, { target: { value: 'Анна' } });
    await userEvent.click(screen.getByRole('option', { name: 'Математика 8' }));
    expect(groupSearch).toHaveValue('Математика 8');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    lessonApi.create.mockRejectedValue(new Error('Keep form open'));
    fireEvent.change(screen.getByLabelText(timeLabel), { target: { value: '15:00' } });
    await userEvent.click(screen.getByRole('button', { name: 'Сохранить урок' }));
    await screen.findByRole('alert');
    expect(lessonApi.create).toHaveBeenCalledWith(expect.objectContaining({ title: 'Математика 8', groupId: 'group-1', studentId: null }));
  });

  it('selects with the keyboard and dismisses the list with Escape without closing planning', async () => {
    vi.mocked(api.students.list).mockResolvedValue([
      { id: 'anna', fullName: 'Анна', status: 'ACTIVE' },
      { id: 'mark', fullName: 'Марк', status: 'ACTIVE' },
    ] as StudentListItem[]);
    renderPage();
    const trigger = await screen.findByRole('button', { name: 'Запланировать урок' });
    await waitFor(() => expect(trigger).toBeEnabled());
    await userEvent.click(trigger);
    const search = screen.getByRole('combobox', { name: 'Найти ученика' });
    await userEvent.click(search);
    await userEvent.keyboard('{ArrowDown}{Enter}');
    expect(search).toHaveValue('Марк');
    expect(search).toHaveFocus();
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(lessonApi.create).not.toHaveBeenCalled();
    await userEvent.keyboard('{ArrowDown}{Escape}');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(search).toHaveValue('Марк');
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('supports category keyboard navigation, empty lists and trial entry without any students', async () => {
    renderPage();
    const trigger = await screen.findByRole('button', { name: 'Запланировать урок' });
    await waitFor(() => expect(trigger).toBeEnabled());
    await userEvent.click(trigger);
    const studentTab = screen.getByRole('tab', { name: 'Ученик' });
    studentTab.focus();
    fireEvent.keyDown(studentTab, { key: 'ArrowRight' });
    const groupTab = screen.getByRole('tab', { name: 'Группа' });
    expect(groupTab).toHaveFocus();
    expect(groupTab).toHaveAttribute('aria-selected', 'true');
    expect(screen.queryByText(/Групп пока нет/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('combobox', { name: 'Найти группу' }));
    expect(screen.getByText(/Групп пока нет/)).toBeInTheDocument();
    fireEvent.keyDown(groupTab, { key: 'End' });
    expect(screen.getByRole('tab', { name: 'Пробный' })).toHaveFocus();
    expect(screen.getByLabelText(trialNameLabel)).toBeInTheDocument();
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Телефон ученика или родителя')).not.toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Пробный' }), { key: 'Home' });
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('combobox', { name: 'Найти ученика' }));
    expect(screen.getByText(/Учеников пока нет/)).toBeInTheDocument();
  });

  it('switches to a real month and keeps navigation and lesson selection working', async()=>{
    lessonApi.groupLessons.mockResolvedValue([lesson()]);
    renderPage();await screen.findByText('Математика без Google');
    await userEvent.click(screen.getByRole('button',{name:'Месяц'}));
    expect(screen.queryByLabelText('Перейти к дате')).not.toBeInTheDocument();
    expect(within(screen.getByRole('group',{name:'Выбрать день уроков'})).getAllByRole('button').length).toBeGreaterThanOrEqual(28);
    await userEvent.click(screen.getByRole('button',{name:'Следующий месяц'}));
    expect(screen.queryByText('Математика без Google')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button',{name:'Предыдущий месяц'}));
    expect(screen.getByText('Математика без Google')).toBeInTheDocument();
    expect(localStorage.getItem('mindcrafti.calendarView')).toBe('month');
  });

});
