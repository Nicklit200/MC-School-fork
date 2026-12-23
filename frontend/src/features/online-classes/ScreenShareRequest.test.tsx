import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '../../i18n/I18nContext';
import { CONTROL_TOPIC } from './events';
import { ScreenShareRequest } from './ScreenShareRequest';

const fixture = vi.hoisted(() => ({
  listeners: new Set<(...args: unknown[]) => void>(),
  localParticipant: { isScreenShareEnabled: false, setScreenShareEnabled: vi.fn() },
  publish: vi.fn(),
}));
vi.mock('@livekit/components-react', () => {
  const room = {
    localParticipant: fixture.localParticipant,
    on: (_: string, listener: (...args: unknown[]) => void) => fixture.listeners.add(listener),
    off: (_: string, listener: (...args: unknown[]) => void) => fixture.listeners.delete(listener),
  };
  return { useRoomContext: () => room, useTracks: () => [] };
});
const photos = vi.hoisted(() => ({ supported: false, start: vi.fn(), stop: vi.fn() }));
vi.mock('./pagePhotos', () => ({ PHOTO_IGNORE_ATTRIBUTE: 'data-no-page-photo',
  supportsPagePhotos: () => photos.supported, startPagePhotos: photos.start }));
vi.mock('./useClassEvents', () => ({ useClassEvents: () => ({ publish: fixture.publish }) }));

const request = (userId = 'pupil', sender?: unknown) => act(() => {
  const payload = new TextEncoder().encode(JSON.stringify({ v: 1, type: 'screen-share-request', classId: 'c1', userId }));
  fixture.listeners.forEach(listener => listener(payload, sender, undefined, CONTROL_TOPIC));
});
const capture = (available: boolean) => Object.defineProperty(navigator, 'mediaDevices',
  { configurable: true, value: available ? { getDisplayMedia: vi.fn() } : {} });
const lastReply = () => [fixture.publish.mock.lastCall?.[0].status, fixture.publish.mock.lastCall?.[2]];

describe('ScreenShareRequest', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fixture.localParticipant.setScreenShareEnabled.mockResolvedValue(undefined);
    capture(true);
    photos.supported = false;
    render(<I18nProvider><div className="online-class-room"><ScreenShareRequest classId="c1" currentUserId="pupil" hostUserId="teacher" /></div></I18nProvider>);
  });

  it('shares only after the pupil agrees and tells the teacher', async () => {
    request();
    expect(fixture.localParticipant.setScreenShareEnabled).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Показать экран' }));
    expect(fixture.localParticipant.setScreenShareEnabled).toHaveBeenCalledWith(true, expect.anything(), { name: 'mc-help-screen' });
    await waitFor(() => expect(lastReply()).toEqual(['accepted', ['teacher']]));
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('reports a refusal here and in the browser picker', async () => {
    request();
    await userEvent.click(screen.getByRole('button', { name: 'Не сейчас' }));
    expect(lastReply()[0]).toBe('declined');
    expect(fixture.localParticipant.setScreenShareEnabled).not.toHaveBeenCalled();
    fixture.publish.mockClear();
    fixture.localParticipant.setScreenShareEnabled.mockRejectedValue(Object.assign(new Error(), { name: 'NotAllowedError' }));
    request();
    await userEvent.click(screen.getByRole('button', { name: 'Показать экран' }));
    await waitFor(() => expect(lastReply()[0]).toBe('declined'));
  });

  it('sends photos of the lesson page from a tablet until the pupil stops', async () => {
    capture(false);
    photos.supported = true;
    photos.start.mockImplementation(async (_room, _element, ended: () => void) => ended);
    request();
    expect(screen.getByRole('alertdialog')).toHaveTextContent('Другие приложения');
    expect(photos.start).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Показать экран' }));
    await waitFor(() => expect(lastReply()).toEqual(['photos', ['teacher']]));
    expect(photos.start.mock.lastCall?.[1]).toHaveClass('online-class-room');
    expect(fixture.localParticipant.setScreenShareEnabled).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Остановить' }));
    expect(lastReply()[0]).toBe('stopped');
    expect(screen.queryByText('Учитель видит эту страницу')).toBeNull();
  });

  it('explains a device that cannot share at all', () => {
    capture(false);
    request();
    expect(lastReply()[0]).toBe('unsupported');
    expect(screen.getByRole('alertdialog')).toHaveTextContent('на компьютере');
    expect(screen.queryByRole('button', { name: 'Показать экран' })).toBeNull();
  });

  it('ignores requests for someone else or sent by another participant', () => {
    request('other');
    request('pupil', { identity: 'classmate|tab' });
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(fixture.publish).not.toHaveBeenCalled();
  });
});
