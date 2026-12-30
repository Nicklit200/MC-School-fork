import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ParentPage } from './ParentPage';
import { ParentNotifications } from './ParentNotifications';
import { parentApi } from '../../api/parent';
import { api, request } from '../../api/client';
import type { ParentChildStatus, ParentHomeworkStatus } from '../../api/types';

const i18n = vi.hoisted(() => ({ language: 'RU' as 'RU' | 'DE' | 'UK' }));
vi.mock('../../api/parent', () => ({ parentApi: { children: vi.fn() } }));
vi.mock('../../api/client', () => ({
  request: vi.fn(async () => undefined),
  api: {
    push: { status: vi.fn(), test: vi.fn() },
    mobilePush: { status: vi.fn(), test: vi.fn() },
  },
}));
vi.mock('../../i18n/I18nContext', () => ({ useI18n: () => i18n }));
vi.mock('../../components/ParentTeacherChat', async () => {
  const { useState } = await import('react');
  return {
    ParentTeacherChat: function MockParentTeacherChat({ studentId, studentName }: { studentId: string; studentName: string }) {
      const [draft, setDraft] = useState('');
      return <section aria-label={`Чат: ${studentName}`} data-student-id={studentId}>
        <textarea aria-label="Черновик сообщения" value={draft} onChange={(event) => setDraft(event.target.value)} />
      </section>;
    },
  };
});

function homework(overrides: Partial<ParentHomeworkStatus> = {}): ParentHomeworkStatus {
  return {
    homeworkId: 'homework-1', startDate: '2026-11-26', hasWorksheet: true,
    filename: 'Дроби.pdf', submitted: false, submittedAt: null,
    deadlineAt: '2026-11-26T19:00:00Z', overdue: false, submittedLate: false,
    totalCards: 0, learnedCards: 0, ...overrides,
  };
}

function child(overrides: Partial<ParentChildStatus> = {}): ParentChildStatus {
  return {
    studentId: 'child-1', studentName: 'Семён', homeworkAssignedToday: 1,
    homeworkCompletedToday: 0, homeworkOpenToday: 1, cardsDueToday: 2,
    homeworks: [homework()], ...overrides,
  };
}

function mountPage() {
  return render(<MemoryRouter initialEntries={['/parent']}><ParentPage /></MemoryRouter>);
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-26T12:00:00Z'));
  i18n.language = 'RU';
  vi.mocked(parentApi.children).mockResolvedValue([]);
  vi.mocked(api.push.status).mockResolvedValue({
    enabled: true, registeredDevices: 0, ready: false, emailAvailable: false,
  });
  vi.mocked(api.push.test).mockResolvedValue(undefined);
  vi.mocked(api.mobilePush.status).mockResolvedValue({
    registeredDevices:0,ready:false,
  });
  vi.mocked(api.mobilePush.test).mockResolvedValue({accepted:1});
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('parent evening reminder setup', () => {
  it('keeps the homework notice compact and links to notification settings', async () => {
    render(<MemoryRouter><ParentNotifications compact /></MemoryRouter>);
    expect(await screen.findByText('Уведомления о домашнем задании пока не подключены.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Настроить' })).toHaveAttribute('href', '/parent/settings');
    expect(screen.queryByText('Для этого аккаунта не указан email для резервного сообщения.')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Отправить тест на телефон' })).not.toBeInTheDocument();
  });

  it('asks parents to install the app when no native device is registered', async () => {
    render(<ParentNotifications />);
    expect(await screen.findByText('На этом аккаунте пока нет подключённого телефона для уведомлений.')).toBeInTheDocument();
    expect(screen.getByText(/Для родителей браузерные уведомления отключены/)).toBeInTheDocument();
    expect(screen.queryByText('Для этого аккаунта не указан email для резервного сообщения.')).not.toBeInTheDocument();
    expect(api.push.status).not.toHaveBeenCalled();
  });

  it('routes an iPhone test to native push when the TestFlight device is connected', async () => {
    vi.mocked(api.mobilePush.status).mockResolvedValue({registeredDevices:1,ready:true});
    render(<ParentNotifications />);
    fireEvent.click(await screen.findByRole('button',{name:'Отправить тест на телефон'}));
    await waitFor(() => expect(api.mobilePush.test).toHaveBeenCalledOnce());
    expect(api.push.test).not.toHaveBeenCalled();
  });

  it('does not use a registered browser subscription as a fallback', async () => {
    vi.mocked(api.push.status).mockResolvedValue({
      enabled: true, registeredDevices: 1, ready: true, emailAvailable: false,
    });
    render(<ParentNotifications />);
    expect(await screen.findByText('На этом аккаунте пока нет подключённого телефона для уведомлений.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Отправить тест на телефон' })).not.toBeInTheDocument();
    expect(api.push.status).not.toHaveBeenCalled();
    expect(api.push.test).not.toHaveBeenCalled();
    expect(api.mobilePush.test).not.toHaveBeenCalled();
  });
});

describe('parent homework dashboard', () => {
  it('switches children and resets calendar selection without leaking other child assignments', async () => {
    vi.mocked(parentApi.children).mockResolvedValue([
      child({ homeworks: [homework(), homework({ homeworkId: 'october-homework', startDate: '2026-10-01', filename: 'Проценты.pdf', deadlineAt: '2026-10-01T22:00:00Z' })] }),
      child({ studentId: 'child-2', studentName: 'Мелисса', homeworks: [homework({ homeworkId: 'homework-2', filename: 'Уравнения.pdf' })] }),
    ]);
    mountPage();
    expect(await screen.findByText('Дроби')).toBeInTheDocument();
    expect(screen.queryByText('Уравнения')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Предыдущий месяц' }));
    expect(screen.getByText('Проценты')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^01\.10\.2026/ })).toHaveAttribute('aria-pressed', 'true');

    fireEvent.change(screen.getByRole('combobox', { name: 'Выберите ребёнка' }), { target: { value: 'child-2' } });
    expect(screen.getByText('Уравнения')).toBeInTheDocument();
    expect(screen.queryByText('Дроби')).not.toBeInTheDocument();
    expect(screen.queryByText('Проценты')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^26\.11\.2026/ })).toHaveAttribute('aria-pressed', 'true');
  });

  it('replaces generated PDF names with a readable label and retains descriptive filenames', async () => {
    const generated = 'Mindcrafti_Hausaufgabe_2026-11-27_Tag_7_26fc34ca-3f3e-4772-956e-7319a4d31ab2.pdf';
    vi.mocked(parentApi.children).mockResolvedValue([child({ homeworks: [
      homework({ filename: generated }),
      homework({ homeworkId: 'homework-2', filename: 'Дроби_и_знаки.pdf' }),
    ] })]);
    mountPage();
    expect(await screen.findByText('Рабочий лист')).toBeInTheDocument();
    expect(screen.getByText('Дроби и знаки')).toBeInTheDocument();
    expect(screen.queryByText(generated, { exact: false })).not.toBeInTheDocument();
    expect(screen.queryByText(/26fc34ca-3f3e-4772-956e-7319a4d31ab2/)).not.toBeInTheDocument();
  });

  it('uses the Berlin calendar day to distinguish today’s assignment from scheduled work', async () => {
    vi.setSystemTime(new Date('2026-11-26T23:30:00Z'));
    vi.mocked(parentApi.children).mockResolvedValue([child({ homeworks: [
      homework({ startDate: '2026-11-27', filename: 'Задание на сегодня.pdf', deadlineAt: '2026-11-27T23:00:00Z' }),
      homework({ homeworkId: 'homework-2', startDate: '2026-11-28', filename: 'Задание на завтра.pdf', deadlineAt: '2026-11-28T23:00:00Z' }),
    ] })]);
    mountPage();
    const todayRow = (await screen.findByText('Задание на сегодня')).closest('.parent-dashboard__homework');
    expect(todayRow).not.toBeNull();
    expect(screen.getByRole('button', { name: /^27\.11\.2026/ })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: /^27\.11\.2026/ })).toHaveAttribute('aria-current', 'date');
    expect(within(todayRow! as HTMLElement).getByText('Нужно сделать сегодня')).toHaveAttribute('data-status', 'TODAY');
    expect(screen.queryByText('Задание на завтра')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^28\.11\.2026/ }));
    const futureRow = screen.getByText('Задание на завтра').closest('.parent-dashboard__homework');
    expect(futureRow).not.toBeNull();
    expect(within(futureRow! as HTMLElement).getByText('Запланировано')).toHaveAttribute('data-status', 'UPCOMING');
    expect(within(futureRow! as HTMLElement).queryByText('Не сдано')).not.toBeInTheDocument();
    expect(screen.queryByText('Задание на сегодня')).not.toBeInTheDocument();
  });

  it('shows how well a checked homework was solved, with the mistakes on request', async () => {
    const mistake = { index: 2, disputed: false, noteDe: 'Der zweite Bruch wurde nicht umgedreht.', number: '3a', topic: 'Деление дробей', task: '3/4 : 9/8', missing: false, studentAnswer: '1/2', correctAnswer: '2/3', note: 'Не перевёрнута вторая дробь.' };
    vi.mocked(parentApi.children).mockResolvedValue([child({ homeworks: [
      homework({ submitted: true, submittedAt: '2026-11-26T10:00:00Z', check: { running: false, correct: 7, total: 10,
        mistakes: [mistake, { ...mistake, index: 4, disputed: true, number: '4', missing: true, studentAnswer: '' }] } }),
      homework({ homeworkId: 'homework-2', filename: 'Проценты.pdf', submitted: true, submittedAt: '2026-11-26T10:00:00Z', check: { running: true, correct: null, total: null, mistakes: [] } }),
      homework({ homeworkId: 'homework-3', filename: 'Степени.pdf', check: null }),
    ] })]);
    mountPage();
    const row = (await screen.findByText('Дроби')).closest('.parent-dashboard__homework')! as HTMLElement;
    expect(within(row).getByText('70%')).toBeInTheDocument();
    expect(within(row).getByText('Правильно 7 из 10')).toBeInTheDocument();
    // Only "checked": never who or what checked it.
    expect(row.textContent).not.toMatch(/ИИ|автоматич|нейросет/i);
    expect(row).toHaveTextContent('Не перевёрнута вторая дробь.');
    expect(within(row).getByText('Показать ошибки (2)').closest('details')).not.toHaveAttribute('open');
    // Exercises and answers are typeset: real fractions, not "3/4".
    expect(row.querySelectorAll('.homework-result__task .mfrac').length).toBeGreaterThanOrEqual(2);
    expect(row.querySelector('[data-kind="given"] .mfrac')).not.toBeNull();
    expect(row.querySelector('[data-kind="right"] .mfrac')).not.toBeNull();
    expect(row).toHaveTextContent('нет ответа');
    // One mistake is disputed already, the other one can be.
    expect(within(row).getAllByText(/Оспорено/)).toHaveLength(1);
    fireEvent.click(within(row).getByRole('button', { name: 'Оспорить', hidden: true }));
    fireEvent.change(within(row).getByRole('textbox', { hidden: true }), { target: { value: 'Ответ верный' } });
    fireEvent.click(within(row).getByRole('button', { name: 'Отправить', hidden: true }));
    await waitFor(() => expect(within(row).getAllByText(/Оспорено/)).toHaveLength(2));
    expect(request).toHaveBeenCalledWith('POST', '/homeworks/homework-1/disputes', { task: 2, comment: 'Ответ верный' });
    expect(screen.getByText('Проценты').closest('.parent-dashboard__homework')).toHaveTextContent('Проверяем решение…');
    expect(screen.getByText('Степени').closest('.parent-dashboard__homework')!.querySelector('.homework-result')).toBeNull();
  });

  it('counts only the displayed month and opens every assignment on a selected day', async () => {
    vi.mocked(parentApi.children).mockResolvedValue([child({ homeworks: [
      homework(),
      homework({ homeworkId: 'on-time', startDate: '2026-11-25', filename: 'Сложение дробей.pdf', submitted: true, submittedAt: '2026-11-25T17:00:00Z', deadlineAt: '2026-11-25T23:00:00Z', totalCards: 6, learnedCards: 4 }),
      homework({ homeworkId: 'late', startDate: '2026-11-25', filename: 'Вычитание дробей.pdf', submitted: true, submittedAt: '2026-11-26T00:00:00Z', deadlineAt: '2026-11-25T23:00:00Z', submittedLate: true }),
      homework({ homeworkId: 'missed', startDate: '2026-11-24', filename: 'Умножение дробей.pdf', deadlineAt: '2026-11-24T23:00:00Z', overdue: true }),
      homework({ homeworkId: 'previous-month', startDate: '2026-10-25', filename: 'Проценты.pdf', submitted: true, submittedAt: '2026-10-25T17:00:00Z', deadlineAt: '2026-10-25T23:00:00Z' }),
    ] })]);
    mountPage();
    const calendar = await screen.findByRole('region', { name: 'Календарь домашки' });
    expect(screen.queryByRole('heading', { name: 'История домашки' })).not.toBeInTheDocument();
    expect(screen.queryByText('Задания ребёнка и результаты выполнения.')).not.toBeInTheDocument();
    const dashboard = calendar.closest('.parent-dashboard')!;
    expect(dashboard.querySelector('.parent-dashboard__heading, .parent-dashboard__date, .parent-dashboard__section-heading')).toBeNull();
    expect(dashboard.firstElementChild).toHaveClass('parent-dashboard__page-title');
    expect(dashboard.children[1]).toHaveClass('parent-dashboard__history');
    expect(dashboard.children[1].firstElementChild).toBe(calendar);
    expect(within(calendar).getByRole('button', { name: /^26\.11\.2026/ })).toHaveAttribute('aria-pressed', 'true');
    const summary = calendar.querySelector('.homework-calendar__summary')!;
    expect(summary.querySelector('[data-status="DONE"] strong')).toHaveTextContent(/^1$/);
    expect(summary.querySelector('[data-status="MISSED"] strong')).toHaveTextContent(/^1$/);
    expect(summary.querySelector('[data-status="LATE"] strong')).toHaveTextContent(/^1$/);
    expect(summary.querySelectorAll('.homework-calendar__summary-item')).toHaveLength(3);
    expect(summary.querySelector('.homework-calendar__symbol')).toBeNull();
    expect([...summary.querySelectorAll('.homework-calendar__summary-label')].map(label => label.textContent))
      .toEqual(['Вовремя', 'Не сдано', 'Поздно']);
    expect(summary.querySelector('[data-status="LATE"] .homework-calendar__summary-label'))
      .toHaveAttribute('title', 'Сдано с опозданием');
    expect(screen.getByText('Дроби')).toBeInTheDocument();
    expect(screen.queryByText('Сложение дробей')).not.toBeInTheDocument();

    const selectedDay = within(calendar).getByRole('button', { name: /^25\.11\.2026/ });
    expect(selectedDay).toHaveAccessibleName(/Сдано вовремя: 1/);
    expect(selectedDay).toHaveAccessibleName(/Сдано с опозданием: 1/);
    fireEvent.click(selectedDay);
    const details = within(calendar).getByRole('region', { name: /^Задания на 25 ноября 2026/ });
    expect(details.querySelectorAll('.parent-dashboard__homework')).toHaveLength(2);
    const onTimeRow = within(details).getByText('Сложение дробей').closest<HTMLElement>('.parent-dashboard__homework')!;
    expect(within(onTimeRow).getByText('Сдано вовремя')).toHaveAttribute('data-status', 'DONE');
    expect(within(onTimeRow).getByText(/Сдано: 25\.11, 18:00/)).toHaveTextContent('Карточек изучено: 4/6');
    const lateRow = within(details).getByText('Вычитание дробей').closest<HTMLElement>('.parent-dashboard__homework')!;
    expect(within(lateRow).getByText('Сдано с опозданием')).toHaveAttribute('data-status', 'LATE');
    expect(screen.queryByText('Дроби')).not.toBeInTheDocument();
    expect(screen.queryByText('Проценты')).not.toBeInTheDocument();
    expect(parentApi.children).toHaveBeenCalledOnce();
  });

  it('navigates months, returns to today, and shows the selected day’s deadline or empty state', async () => {
    vi.mocked(parentApi.children).mockResolvedValue([child({ homeworks: [
      homework(),
      homework({ homeworkId: 'october', startDate: '2026-10-01', filename: 'Проценты.pdf', deadlineAt: '2026-10-01T22:00:00Z' }),
      homework({ homeworkId: 'december', startDate: '2026-12-01', filename: 'Десятичные дроби.pdf', deadlineAt: '2026-12-01T23:00:00Z' }),
    ] })]);
    mountPage();
    const calendar = await screen.findByRole('region', { name: 'Календарь домашки' });
    fireEvent.click(within(calendar).getByRole('button', { name: 'Следующий месяц' }));
    expect(within(calendar).getByRole('button', { name: /^01\.12\.2026/ })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('Десятичные дроби')).toBeInTheDocument();
    expect(screen.queryByText('Дроби')).not.toBeInTheDocument();

    fireEvent.click(within(calendar).getByRole('button', { name: 'Предыдущий месяц' }));
    expect(within(calendar).getByRole('button', { name: /^26\.11\.2026/ })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(within(calendar).getByRole('button', { name: 'Предыдущий месяц' }));
    expect(within(calendar).getByRole('button', { name: /^01\.10\.2026/ })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('Проценты')).toBeInTheDocument();

    fireEvent.click(within(calendar).getByRole('button', { name: 'Сегодня' }));
    expect(within(calendar).getByRole('button', { name: /^26\.11\.2026/ })).toHaveAttribute('aria-pressed', 'true');
    const todayRow = screen.getByText('Дроби').closest<HTMLElement>('.parent-dashboard__homework')!;
    expect(within(todayRow).getByText(/Срок сдачи: 26\.11, 20:00/)).toBeInTheDocument();
    fireEvent.click(within(calendar).getByRole('button', { name: /^25\.11\.2026/ }));
    expect(within(calendar).getByText('На этот день домашнего задания нет.')).toBeInTheDocument();
    expect(calendar.querySelectorAll('.parent-dashboard__homework')).toHaveLength(0);
    expect(parentApi.children).toHaveBeenCalledOnce();
  });

  it('keeps card progress out of worksheet submission counts and preserves worksheet status with incomplete cards', async () => {
    vi.mocked(parentApi.children).mockResolvedValue([child({ homeworks: [
      homework({ submitted: true, submittedAt: '2026-11-26T10:00:00Z', totalCards: 4, learnedCards: 1 }),
      homework({ homeworkId: 'cards-done', startDate: '2026-11-25', hasWorksheet: false, filename: null, deadlineAt: '2026-11-25T23:00:00Z', totalCards: 10, learnedCards: 10, overdue: true }),
      homework({ homeworkId: 'cards-open', startDate: '2026-11-24', hasWorksheet: false, filename: null, deadlineAt: '2026-11-24T23:00:00Z', totalCards: 10, learnedCards: 2, overdue: true }),
      homework({ homeworkId: 'cards-future', startDate: '2026-11-28', hasWorksheet: false, filename: null, deadlineAt: '2026-11-28T23:00:00Z', totalCards: 10, learnedCards: 0 }),
    ] })]);
    mountPage();
    const calendar = await screen.findByRole('region', { name: 'Календарь домашки' });
    const summary = calendar.querySelector('.homework-calendar__summary')!;
    expect(summary.querySelector('[data-status="DONE"] strong')).toHaveTextContent(/^1$/);
    expect(summary.querySelector('[data-status="MISSED"] strong')).toHaveTextContent(/^0$/);
    expect(summary.querySelector('[data-status="LATE"] strong')).toHaveTextContent(/^0$/);
    const worksheet = screen.getByText('Дроби').closest<HTMLElement>('.parent-dashboard__homework')!;
    expect(within(worksheet).getByText('Сдано вовремя')).toHaveAttribute('data-status', 'DONE');
    expect(within(worksheet).getByText(/Карточек изучено: 1\/4/)).toBeInTheDocument();
    expect(within(calendar).getByRole('button', { name: /^25\.11\.2026/ })).toHaveAttribute('data-status', 'CARDS_DONE');
    expect(within(calendar).getByRole('button', { name: /^24\.11\.2026/ })).toHaveAttribute('data-status', 'CARDS_OPEN');
    expect(within(calendar).getByRole('button', { name: /^28\.11\.2026/ })).toHaveAttribute('data-status', 'UPCOMING');

    fireEvent.click(within(calendar).getByRole('button', { name: /^25\.11\.2026/ }));
    let details = within(calendar).getByRole('region', { name: /^Задания на 25 ноября 2026/ });
    expect(within(details).getByText('Карточки изучены')).toHaveAttribute('data-status', 'CARDS_DONE');
    expect(within(details).getByText('Карточек изучено: 10/10')).toBeInTheDocument();
    expect(within(details).queryByText(/Срок сдачи:/)).not.toBeInTheDocument();
    fireEvent.click(within(calendar).getByRole('button', { name: /^24\.11\.2026/ }));
    details = within(calendar).getByRole('region', { name: /^Задания на 24 ноября 2026/ });
    expect(within(details).getByText('Нужно повторить карточки')).toHaveAttribute('data-status', 'CARDS_OPEN');
    expect(within(details).getByText('Карточек изучено: 2/10')).toBeInTheDocument();
    expect(within(details).queryByText('Не сдано')).not.toBeInTheDocument();
  });

  it('shows a localized German calendar and day-empty state for a child with no homework', async () => {
    i18n.language = 'DE';
    vi.mocked(parentApi.children).mockResolvedValue([child({ homeworks: [], homeworkAssignedToday: 0, homeworkOpenToday: 0 })]);
    mountPage();
    const calendar = await screen.findByRole('region', { name: 'Hausaufgaben-Kalender' });
    expect(screen.queryByRole('heading', { name: 'Hausaufgaben-Verlauf' })).not.toBeInTheDocument();
    expect([...calendar.querySelectorAll('.homework-calendar__summary-label')].map(label => label.textContent))
      .toEqual(['Pünktlich', 'Fehlt', 'Zu spät']);
    expect(screen.queryByText('Noch keine Hausaufgaben.')).not.toBeInTheDocument();
    expect(calendar.parentElement?.firstElementChild).toBe(calendar);
    expect(within(calendar).getByRole('button', { name: /^26\.11\.2026/ })).toHaveAttribute('aria-pressed', 'true');
    expect(within(calendar).getByRole('button', { name: 'Heute' })).toBeInTheDocument();
    expect(within(calendar).getByRole('button', { name: 'Vorheriger Monat' })).toBeInTheDocument();
    expect(within(calendar).getByRole('button', { name: 'Nächster Monat' })).toBeInTheDocument();
    expect(within(calendar).getByText('Keine Hausaufgaben an diesem Tag.')).toBeInTheDocument();
    expect(calendar.querySelectorAll('.parent-dashboard__homework')).toHaveLength(0);
  });

  it('localizes loading and the no-linked-child state in German', async () => {
    i18n.language = 'DE';
    mountPage();
    expect(screen.getByRole('heading', { name: 'Hausaufgaben', level: 1 })).toBeInTheDocument();
    expect(screen.getByText('Laden…')).toBeInTheDocument();
    expect(await screen.findByText('Diesem Konto ist noch kein Kind zugeordnet.')).toBeInTheDocument();
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    expect(screen.queryByText('Hausaufgaben-Verlauf')).not.toBeInTheDocument();
  });

  it('shows a load error in the German view without misreporting an unlinked child', async () => {
    i18n.language = 'DE';
    vi.mocked(parentApi.children).mockRejectedValue(new Error('Die Aufgaben konnten nicht geladen werden.'));
    mountPage();
    expect(await screen.findByRole('alert')).toHaveTextContent('Die Aufgaben konnten nicht geladen werden.');
    expect(screen.getByRole('heading', { name: 'Hausaufgaben', level: 1 })).toBeInTheDocument();
    expect(screen.queryByText('Laden…')).not.toBeInTheDocument();
    expect(screen.queryByText('Diesem Konto ist noch kein Kind zugeordnet.')).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  });
});
