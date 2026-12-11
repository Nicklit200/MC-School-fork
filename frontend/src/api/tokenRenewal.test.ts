import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getAccessToken, renewAccessTokens, setAccessToken, setSessionAccessToken, tokenNeedsRenewal } from './client';

const HOUR = 60 * 60 * 1000;
const NOW = Date.UTC(2026, 11, 11, 15, 0, 0);

function token(issuedAt: number, expiresAt: number, extra: Record<string, unknown> = {}): string {
  const body = btoa(JSON.stringify({ sub: 'u', iat: issuedAt / 1000, exp: expiresAt / 1000, ...extra }))
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `h.${body}.s`;
}

describe('session renewal', () => {
  beforeEach(() => { localStorage.clear(); sessionStorage.clear(); setAccessToken(null); });
  afterEach(() => { vi.unstubAllGlobals(); });

  it('asks for a new token only in the second half of its life', () => {
    expect(tokenNeedsRenewal(token(NOW - 2 * HOUR, NOW + 22 * HOUR), NOW)).toBe(false);
    expect(tokenNeedsRenewal(token(NOW - 23 * HOUR, NOW + HOUR), NOW)).toBe(true);
    expect(tokenNeedsRenewal(token(NOW - 25 * HOUR, NOW - HOUR), NOW)).toBe(false);
    expect(tokenNeedsRenewal('not-a-token', NOW)).toBe(false);
  });

  it('leaves a trial guest token alone', () => {
    expect(tokenNeedsRenewal(token(NOW - 3.5 * HOUR, NOW + 0.5 * HOUR, { trialClassId: 'c' }), NOW)).toBe(false);
  });

  it('replaces an account token that is about to run out', async () => {
    const old = token(NOW - 23 * HOUR, NOW + HOUR);
    const fresh = token(NOW, NOW + 24 * HOUR);
    setAccessToken(old);
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ accessToken: fresh }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    await renewAccessTokens(NOW);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toMatch(/\/auth\/renew$/);
    expect((init.headers as Record<string, string>).Authorization).toBe(`Bearer ${old}`);
    expect(getAccessToken()).toBe(fresh);
    expect(localStorage.getItem('accessToken')).toBe(fresh);
  });

  it('does not call the server for a fresh token', async () => {
    setAccessToken(token(NOW - HOUR, NOW + 23 * HOUR));
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    await renewAccessTokens(NOW);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('keeps the old token when the server refuses', async () => {
    const old = token(NOW - 23 * HOUR, NOW + HOUR);
    setAccessToken(old);
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 401 })));
    await renewAccessTokens(NOW);
    expect(getAccessToken()).toBe(old);
  });

  it('renews both the account token and the tab token of an administrator working as a teacher', async () => {
    const admin = token(NOW - 23 * HOUR, NOW + HOUR, { role: 'ADMIN' });
    const teacher = token(NOW - 20 * HOUR, NOW + 4 * HOUR, { role: 'TEACHER' });
    const freshAdmin = token(NOW, NOW + 24 * HOUR, { role: 'ADMIN' });
    const freshTeacher = token(NOW, NOW + 24 * HOUR, { role: 'TEACHER' });
    setAccessToken(admin);
    setSessionAccessToken(teacher);
    vi.stubGlobal('fetch', vi.fn(async (_url: string, init: RequestInit) => {
      const sent = (init.headers as Record<string, string>).Authorization;
      return new Response(JSON.stringify({ accessToken: sent === `Bearer ${admin}` ? freshAdmin : freshTeacher }), { status: 200 });
    }));

    await renewAccessTokens(NOW);

    expect(localStorage.getItem('accessToken')).toBe(freshAdmin);
    expect(getAccessToken()).toBe(freshTeacher);
  });

  it('picks up a newer account token saved by another tab', async () => {
    setAccessToken(token(NOW - 23 * HOUR, NOW + HOUR));
    const newer = token(NOW - HOUR, NOW + 23 * HOUR);
    localStorage.setItem('accessToken', newer);
    vi.stubGlobal('fetch', vi.fn());
    await renewAccessTokens(NOW);
    expect(getAccessToken()).toBe(newer);
  });
});
