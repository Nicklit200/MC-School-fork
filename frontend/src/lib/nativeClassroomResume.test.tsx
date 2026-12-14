import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Link, Navigate, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { User } from '../api/types';
import { AdminClassroomResume, useNativeClassroomResume } from './nativeClassroomResume';
import { classroomAccount, clearRecentClassroom, recentClassroom, rememberClassroom } from './nativeSchool';

const teacherId = '11111111-1111-4111-8111-111111111111';
const adminId = '22222222-2222-4222-8222-222222222222';
const otherId = '33333333-3333-4333-8333-333333333333';
const room = '/online-classes/44444444-4444-4444-8444-444444444444';
const makeUser = (id: string, role: User['role']): User => ({
  id, role, fullName: role, email: null, username: null, status: 'ACTIVE',
  preferredLanguage: 'RU', googleDriveTrialTranscriptFolderId: null,
});
const teacher = makeUser(teacherId, 'TEACHER');
const admin = makeUser(adminId, 'ADMIN');
const mocks = vi.hoisted(() => ({
  me: vi.fn(), impersonate: vi.fn(), setSession: vi.fn(), setUser: vi.fn(),
  getToken: vi.fn(() => 'admin-token'), hasSession: vi.fn(() => false),
}));
vi.mock('../api/client', () => ({
  api: { auth: { me: mocks.me, impersonateTeacher: mocks.impersonate } },
  getPersistentAccessToken: mocks.getToken, hasSessionAccessToken: mocks.hasSession,
  setSessionAccessToken: mocks.setSession,
}));
vi.mock('../auth/AuthContext', () => ({
  useAuth: () => ({ user: admin, setUser: mocks.setUser }),
}));
vi.mock('../i18n/I18nContext', () => ({ useI18n: () => ({ language: 'RU' }) }));

function Page({ user }: { user: User }) {
  const { direct, admin: resume } = useNativeClassroomResume(false, user);
  const { pathname } = useLocation();
  return direct ? <Navigate to={direct} replace />
    : resume ? <AdminClassroomResume resume={resume} />
    : <Link to="/teachers">{pathname}</Link>;
}
function visit(path: string, user: User) {
  render(<MemoryRouter initialEntries={[path]}><Page user={user} /></MemoryRouter>);
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('ReactNativeWebView', { postMessage: vi.fn() });
  mocks.me.mockResolvedValue(admin);
  mocks.impersonate.mockResolvedValue({ accessToken: 'teacher-session-token', user: teacher });
});
afterEach(() => { cleanup(); localStorage.clear(); sessionStorage.clear(); vi.unstubAllGlobals(); vi.useRealTimers(); });

it('restores a native teacher to the same room and forgets it on intentional departure', async () => {
  rememberClassroom(teacherId, teacherId, room);
  visit('/students?mobileRefresh=test', teacher);
  const link = await screen.findByText(room);
  fireEvent.click(link);
  expect(await screen.findByText('/teachers')).toBeInTheDocument();
  expect(recentClassroom(teacherId)).toBeNull();
  expect(mocks.impersonate).not.toHaveBeenCalled();
});

it('offers the administrator a recovery choice; never impersonates before consent', async () => {
  rememberClassroom(adminId, teacherId, room);
  visit('/teachers?mobileRefresh=test', admin);
  expect(screen.getByRole('button', { name: 'Вернуться к уроку' })).toBeInTheDocument();
  expect(mocks.impersonate).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Вернуться к уроку' }));
  await waitFor(() => expect(mocks.setSession).toHaveBeenCalledWith('teacher-session-token'));
  expect(mocks.me).toHaveBeenCalledTimes(1);
  expect(mocks.impersonate).toHaveBeenCalledWith(teacherId);
  expect(mocks.setUser).toHaveBeenCalledWith(teacher);
});

it('honors administrator dismissal and does not change the account', async () => {
  rememberClassroom(adminId, teacherId, room);
  visit('/teachers?mobileRefresh=test', admin);
  fireEvent.click(screen.getByRole('button', { name: 'Открыть админку' }));
  expect(await screen.findByText('/teachers')).toBeInTheDocument();
  expect(recentClassroom(adminId)).toBeNull();
  expect(mocks.impersonate).not.toHaveBeenCalled();
});

it('rejects a recovery if the server says the account changed', async () => {
  mocks.me.mockResolvedValueOnce(makeUser(otherId, 'ADMIN'));
  rememberClassroom(adminId, teacherId, room);
  visit('/teachers?mobileRefresh=test', admin);
  fireEvent.click(screen.getByRole('button', { name: 'Вернуться к уроку' }));
  expect(await screen.findByRole('alert')).toBeInTheDocument();
  expect(mocks.impersonate).not.toHaveBeenCalled();
  expect(mocks.setSession).not.toHaveBeenCalled();
});

it('never restores in an ordinary browser or for a different account', () => {
  rememberClassroom(adminId, teacherId, room);
  visit('/teachers?mobileRefresh=test', makeUser(otherId, 'ADMIN'));
  expect(screen.queryByRole('button', { name: 'Вернуться к уроку' })).toBeNull();
  cleanup();
  rememberClassroom(adminId, teacherId, room);
  vi.unstubAllGlobals();
  visit('/teachers?mobileRefresh=test', admin);
  expect(screen.queryByRole('button', { name: 'Вернуться к уроку' })).toBeNull();
});

it('stores a bounded account-specific hint, not credentials', () => {
  vi.useFakeTimers();
  localStorage.setItem('authUser', JSON.stringify(admin));
  expect(classroomAccount(teacherId, true)).toBe(adminId);
  expect(classroomAccount(teacherId, false)).toBe(teacherId);
  rememberClassroom(adminId, teacherId, room);
  expect(recentClassroom(otherId)).toBeNull();
  expect(recentClassroom(adminId)).toEqual({ account: adminId, teacher: teacherId, path: room });
  clearRecentClassroom();
  for (const bad of ['//example.org', room + '?token=bad', '/online-classes/..', '/teachers']) {
    rememberClassroom(adminId, teacherId, bad);
    expect(recentClassroom(adminId)).toBeNull();
  }
  rememberClassroom(adminId, teacherId, room);
  vi.advanceTimersByTime(1800001);
  expect(recentClassroom(adminId)).toBeNull();
});
