import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { request, setAccessToken, setSessionAccessToken, SESSION_EXPIRED_EVENT } from '../api/client';
import { SessionExpiredOverlay } from './SessionExpiredOverlay';

const login = vi.fn();
const teacher = { id: 't1', email: 'teacher@test.local', username: null, role: 'TEACHER' };
vi.mock('./AuthContext', () => ({ useAuth: () => ({ user: teacher, login }) }));
vi.mock('../i18n/I18nContext', () => ({ useI18n: () => ({ language: 'RU' }) }));

function token(extra: Record<string, unknown> = {}): string {
  const body = btoa(JSON.stringify({ sub: 'u', iat: 1, exp: 2, ...extra })).replace(/=+$/, '');
  return `h.${body}.s`;
}
const refused = () => new Response(JSON.stringify({ message: 'Authentication required' }), { status: 401 });

describe('expired sign-in', () => {
  beforeEach(() => { localStorage.clear(); sessionStorage.clear(); setAccessToken(null); login.mockReset(); });
  afterEach(() => { vi.unstubAllGlobals(); });

  it('is reported once the server refuses the token for the account itself', async () => {
    setAccessToken(token());
    const fetchMock = vi.fn(async () => refused());
    vi.stubGlobal('fetch', fetchMock);
    const seen = vi.fn();
    window.addEventListener(SESSION_EXPIRED_EVENT, seen);
    await expect(request('GET', '/online-classes/c/document/version')).rejects.toThrow();
    await expect(request('GET', '/online-classes/c/annotations')).rejects.toThrow();
    await waitFor(() => expect(seen).toHaveBeenCalledTimes(1));
    window.removeEventListener(SESSION_EXPIRED_EVENT, seen);
  });

  it('is not reported when only that one request is refused', async () => {
    setAccessToken(token());
    vi.stubGlobal('fetch', vi.fn(async (url: string) => url.endsWith('/auth/me') ? new Response('{}', { status: 200 }) : refused()));
    const seen = vi.fn();
    window.addEventListener(SESSION_EXPIRED_EVENT, seen);
    await expect(request('GET', '/groups')).rejects.toThrow();
    await new Promise(resolve => setTimeout(resolve, 20));
    expect(seen).not.toHaveBeenCalled();
    window.removeEventListener(SESSION_EXPIRED_EVENT, seen);
  });

  it('lets an account sign in again without leaving the page', async () => {
    setAccessToken(token());
    render(<SessionExpiredOverlay />);
    expect(screen.queryByRole('alertdialog')).toBeNull();
    act(() => { window.dispatchEvent(new CustomEvent(SESSION_EXPIRED_EVENT)); });
    expect(screen.getByRole('alertdialog')).toBeTruthy();
    expect((screen.getByLabelText('Логин или почта') as HTMLInputElement).value).toBe('teacher@test.local');
    login.mockResolvedValue(teacher);
    fireEvent.change(screen.getByLabelText('Пароль'), { target: { value: 'Secret123!' } });
    fireEvent.click(screen.getByRole('button', { name: 'Войти' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(login).toHaveBeenCalledWith('teacher@test.local', 'Secret123!');
  });

  it('keeps the card and says so when the password is wrong', async () => {
    setAccessToken(token());
    render(<SessionExpiredOverlay />);
    act(() => { window.dispatchEvent(new CustomEvent(SESSION_EXPIRED_EVENT)); });
    login.mockRejectedValue(new Error('bad'));
    fireEvent.change(screen.getByLabelText('Пароль'), { target: { value: 'x' } });
    fireEvent.click(screen.getByRole('button', { name: 'Войти' }));
    expect(await screen.findByText('Неверный логин или пароль.')).toBeTruthy();
    expect(screen.getByRole('alertdialog')).toBeTruthy();
  });

  it('sends a trial guest back to the lesson link instead of asking for a password', () => {
    setSessionAccessToken(token({ trialClassId: 'c1' }));
    render(<SessionExpiredOverlay />);
    act(() => { window.dispatchEvent(new CustomEvent(SESSION_EXPIRED_EVENT)); });
    expect(screen.getByRole('button', { name: 'Вернуться на урок' })).toBeTruthy();
    expect(screen.queryByLabelText('Пароль')).toBeNull();
  });
});
