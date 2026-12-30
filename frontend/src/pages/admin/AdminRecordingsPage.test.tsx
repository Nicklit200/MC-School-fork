import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { recordingAdminApi, recordingApi, type AdminRecordings, type RecordingSettings as Settings } from '../../api/lessonRecording';
import { RecordingSettings } from '../../features/online-classes/recording/RecordingSettings';
import { I18nProvider } from '../../i18n/I18nContext';
import { AdminRecordingsPage } from './AdminRecordingsPage';

vi.mock('../../api/lessonRecording', () => ({
  recordingAdminApi: { overview: vi.fn(), setEnabled: vi.fn(async () => undefined), setTeacher: vi.fn(async () => undefined), connectDrive: vi.fn(), disconnectDrive: vi.fn(async () => undefined), remove: vi.fn(async () => undefined) },
  recordingApi: { settings: vi.fn(), saveSettings: vi.fn(), setPupil: vi.fn(async () => undefined), connectDrive: vi.fn(), disconnectDrive: vi.fn(async () => undefined) },
}));
const GB = 1024 ** 3;
const overview = (change: Partial<AdminRecordings> = {}): AdminRecordings => ({ serverEnabled: false, enabled: false,
  drive: { configured: true, connected: false, account: null, usedBytes: null, limitBytes: null, full: false },
  teachers: [{ teacherId: 't1', name: 'Анна', allowed: false }, { teacherId: 't2', name: 'Борис', allowed: true }], recordings: [], ...change });
const settings = (change: Partial<Settings> = {}): Settings => ({ serverEnabled: true, ownDrive: false, switchedOn: true, allowed: true, available: true, autoRecord: true,
  drive: { configured: true, connected: true, account: null, usedBytes: null, limitBytes: null, full: false },
  pupils: [{ studentId: 's1', name: 'Вера', allowed: false }], ...change });

beforeEach(() => { vi.clearAllMocks(); vi.spyOn(window, 'confirm').mockReturnValue(true); });
afterEach(cleanup);

it('the administrator prepares everything while the server keeps recording off', async () => {
  vi.mocked(recordingAdminApi.overview).mockResolvedValue(overview());
  render(<I18nProvider><AdminRecordingsPage /></I18nProvider>);
  expect(await screen.findByText(/Запись пока выключена на сервере/)).toBeInTheDocument();
  expect(screen.getByText('Сейчас ничего не записывается.')).toBeInTheDocument();
  expect(screen.getByRole('checkbox', { name: 'Запись уроков включена' })).not.toBeChecked();
  expect(screen.getByRole('button', { name: 'Подключить Google Drive' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('checkbox', { name: 'Анна' }));
  await waitFor(() => expect(recordingAdminApi.setTeacher).toHaveBeenCalledWith('t1', true));
  fireEvent.click(screen.getByRole('checkbox', { name: 'Запись уроков включена' }));
  await waitFor(() => expect(recordingAdminApi.setEnabled).toHaveBeenCalledWith(true));
});

it('shows the space of the school Drive and lets the administrator watch, download and delete', async () => {
  vi.mocked(recordingAdminApi.overview).mockResolvedValue(overview({ serverEnabled: true, enabled: true,
    drive: { configured: true, connected: true, account: 'school@example.org', usedBytes: 5 * GB, limitBytes: 15 * GB, full: false },
    recordings: [{ id: 'r1', classId: 'c1', lessonTitle: 'Математика', teacherId: 't2', teacherName: 'Борис', status: 'READY', startedAt: '2026-12-30T15:00:00Z',
      durationSeconds: 3600, byteSize: 500 * 1024 ** 2, incomplete: false, links: { viewUrl: 'https://drive.google.com/file/d/f1/view', downloadUrl: 'https://drive.google.com/uc?export=download&id=f1' } },
    { id: 'r2', classId: 'c2', lessonTitle: 'Геометрия', teacherId: 't2', teacherName: 'Борис', status: 'PROCESSING', startedAt: null, durationSeconds: null, byteSize: null, incomplete: false, links: null }] }));
  render(<I18nProvider><AdminRecordingsPage /></I18nProvider>);
  expect(await screen.findByText(/Занято 5 из 15 ГБ, свободно 10 ГБ/)).toBeInTheDocument();
  expect(screen.getByText('school@example.org')).toBeInTheDocument();
  expect(screen.queryByText(/выключена на сервере/)).toBeNull();
  const row = screen.getByText('Математика').closest('article')!;
  expect(within(row).getByRole('link', { name: 'Смотреть' })).toHaveAttribute('href', 'https://drive.google.com/file/d/f1/view');
  expect(within(row).getByRole('link', { name: 'Скачать' })).toHaveAttribute('rel', 'noopener noreferrer');
  expect(row).toHaveTextContent('1:00:00');
  expect(row).toHaveTextContent('500 MB');
  expect(within(screen.getByText('Геометрия').closest('article')!).queryByRole('link')).toBeNull();
  fireEvent.click(within(row).getByRole('button', { name: 'Удалить' }));
  await waitFor(() => expect(recordingAdminApi.remove).toHaveBeenCalledWith('r1'));
});

it('a teacher of the school sees the decision, notes consent, and is offered no Drive of their own', async () => {
  vi.mocked(recordingApi.settings).mockResolvedValue(settings());
  render(<I18nProvider><RecordingSettings title="Запись уроков" /></I18nProvider>);
  expect(await screen.findByText(/Запись ваших уроков разрешена/)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Google Drive/ })).toBeNull();
  expect(screen.queryByRole('checkbox', { name: 'Записывать мои уроки' })).toBeNull();
  fireEvent.click(screen.getByRole('checkbox', { name: 'Вера' }));
  await waitFor(() => expect(recordingApi.setPupil).toHaveBeenCalledWith('s1', true));
});

it('nothing is shown to teachers while the server keeps recording off, or before an administrator allowed it', async () => {
  vi.mocked(recordingApi.settings).mockResolvedValue(settings({ serverEnabled: false }));
  const off = render(<I18nProvider><RecordingSettings title="Запись уроков" /></I18nProvider>);
  await waitFor(() => expect(recordingApi.settings).toHaveBeenCalled());
  expect(off.container).toBeEmptyDOMElement();
  cleanup();
  vi.mocked(recordingApi.settings).mockResolvedValue(settings({ allowed: false, available: false }));
  render(<I18nProvider><RecordingSettings title="Запись уроков" /></I18nProvider>);
  expect(await screen.findByText(/пока не разрешена администратором/)).toBeInTheDocument();
  expect(screen.queryByText('Согласие учеников')).toBeNull();
});

it('an independent teacher connects an own Drive before recording can be switched on', async () => {
  vi.mocked(recordingApi.settings).mockResolvedValue(settings({ ownDrive: true, allowed: false, available: false,
    drive: { configured: true, connected: false, account: null, usedBytes: null, limitBytes: null, full: false } }));
  render(<I18nProvider><RecordingSettings title="Запись уроков" /></I18nProvider>);
  expect(await screen.findByRole('button', { name: 'Подключить Google Drive' })).toBeInTheDocument();
  expect(screen.getByRole('checkbox', { name: 'Записывать мои уроки' })).toBeDisabled();
});
