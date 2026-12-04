import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiRequestError, request } from './client';
import { onlineClassesApi, type OnlineClass } from './onlineClasses';

vi.mock('./client', async () => {
  const actual = await vi.importActual<typeof import('./client')>('./client');
  return { ...actual, request: vi.fn(), getAccessToken: vi.fn(() => 'test-token') };
});

const ended = { status: 'ENDED' } as OnlineClass;
describe('reliable classroom end', () => {
  beforeEach(() => vi.mocked(request).mockReset());
  afterEach(() => vi.useRealTimers());

  it('accepts a confirmed end without additional requests', async () => {
    vi.mocked(request).mockResolvedValueOnce(ended);
    await expect(onlineClassesApi.end('c1')).resolves.toBe(ended);
    expect(request).toHaveBeenCalledExactlyOnceWith('POST', '/online-classes/c1/end', undefined, 8000);
  });

  it('reconciles an acknowledgement lost after the server committed End', async () => {
    vi.mocked(request).mockRejectedValueOnce(new Error('connection lost')).mockResolvedValueOnce(ended);
    await expect(onlineClassesApi.end('c1')).resolves.toBe(ended);
    expect(request).toHaveBeenCalledTimes(2);
    expect(request).toHaveBeenLastCalledWith('GET', '/online-classes/c1', undefined, 4000);
  });

  it('retries the same End if the room is still live', async () => {
    vi.useFakeTimers();
    vi.mocked(request).mockRejectedValueOnce(new Error('connection lost'))
      .mockResolvedValueOnce({ status: 'LIVE' } as OnlineClass).mockResolvedValueOnce(ended);
    const result = onlineClassesApi.end('c1');
    await vi.advanceTimersByTimeAsync(300);
    await expect(result).resolves.toBe(ended);
    expect(request).toHaveBeenCalledTimes(3);
    expect(request).toHaveBeenLastCalledWith('POST', '/online-classes/c1/end', undefined, 8000);
  });

  it('never retries a forbidden request', async () => {
    vi.mocked(request).mockRejectedValueOnce(new ApiRequestError(403, 'FORBIDDEN', 'Forbidden'));
    await expect(onlineClassesApi.end('c1')).rejects.toMatchObject({ status: 403 });
    expect(request).toHaveBeenCalledTimes(1);
  });
});
