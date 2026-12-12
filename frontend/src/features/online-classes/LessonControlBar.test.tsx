import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { LESSON_CONTROL_LABELS, LessonControlBar } from './LessonControlBar';

vi.mock('@livekit/components-react', () => ({
  TrackToggle: ({ children, source }: { children?: ReactNode; source: string }) => <button data-lk-source={source}>{children}</button>,
  MediaDeviceMenu: ({ kind }: { kind: string }) => <button data-menu={kind} />,
  useLocalParticipantPermissions: () => ({ canPublish: true, canPublishSources: [] }),
  usePersistentUserChoices: () => ({
    saveAudioInputEnabled: vi.fn(), saveVideoInputEnabled: vi.fn(),
    saveAudioInputDeviceId: vi.fn(), saveVideoInputDeviceId: vi.fn(),
  }),
}));

describe('LessonControlBar', () => {
  it('names the microphone, camera and screen buttons in Russian', () => {
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getDisplayMedia: vi.fn() } });
    render(<LessonControlBar labels={LESSON_CONTROL_LABELS.RU} />);
    expect(screen.getByRole('button', { name: 'Микрофон' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Камера' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Показать экран' })).toBeInTheDocument();
    expect(screen.queryByText(/Microphone|Camera|Share screen/)).toBeNull();
  });

  it('uses German in a German lesson', () => {
    render(<LessonControlBar labels={LESSON_CONTROL_LABELS.DE} />);
    expect(screen.getByRole('button', { name: 'Mikrofon' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Kamera' })).toBeInTheDocument();
  });
});
