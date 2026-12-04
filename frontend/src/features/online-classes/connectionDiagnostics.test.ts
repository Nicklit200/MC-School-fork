import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { disconnectCategory, recordConnectionDiagnostic, flushConnectionDiagnostics } from './connectionDiagnostics';
import { getAccessToken } from '../../api/client';
vi.mock('../../api/client', () => ({ getAccessToken: vi.fn(() => 'token') }));

describe('connection diagnostics', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.mocked(getAccessToken).mockReturnValue('token');
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
  });
  afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });
  it('distinguishes known protocol reasons from unknown', () => {
    expect(disconnectCategory(0)).toBe('DISCONNECT_UNKNOWN');
    expect(disconnectCategory(2)).toBe('DISCONNECT_DUPLICATE');
    expect(disconnectCategory(9)).toBe('DISCONNECT_SIGNAL');
    expect(disconnectCategory(14)).toBe('DISCONNECT_TIMEOUT');
    expect(disconnectCategory(15)).toBe('DISCONNECT_MEDIA');
    expect(disconnectCategory(undefined)).toBe('DISCONNECT_UNKNOWN');
  });
  it('queues offline events and replays original time and identity after recovery', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 204 });
    vi.stubGlobal('fetch', fetchMock);
    recordConnectionDiagnostic('class-a', 'user-a', 'token', 'BROWSER_OFFLINE');
    expect(fetchMock).not.toHaveBeenCalled();
    const queued = JSON.parse(sessionStorage.getItem('mindcrafti.connection-diagnostics.class-a.user-a')!)[0];
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
    await flushConnectionDiagnostics('class-a', 'user-a', 'token');
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual(queued);
    expect(sessionStorage.getItem('mindcrafti.connection-diagnostics.class-a.user-a')).toBeNull();
  });
  it('does not send a stale queue under a different signed-in account', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    vi.mocked(getAccessToken).mockReturnValue('different');
    recordConnectionDiagnostic('class-b', 'user-b', 'token', 'QUALITY_LOST');
    await flushConnectionDiagnostics('class-b', 'user-b', 'token');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
