import { useEffect, useState } from 'react';

/** Keep in step with the media queries of styles/board-phone.css. */
export const PHONE_SCREEN_QUERY = '(max-width: 600px), (pointer: coarse) and (max-height: 500px)';

/** True on a phone-sized screen in either orientation. Lessons are taught on
 * iPad and desktop; the phone layout exists so a lesson can be checked or
 * joined from a phone without the islands covering each other. */
export function usePhoneScreen(): boolean {
  const [phone, setPhone] = useState(() => typeof window !== 'undefined' && Boolean(window.matchMedia?.(PHONE_SCREEN_QUERY).matches));
  useEffect(() => {
    const media = window.matchMedia?.(PHONE_SCREEN_QUERY);
    if (!media) return;
    const update = () => setPhone(media.matches);
    update();
    media.addEventListener?.('change', update);
    return () => media.removeEventListener?.('change', update);
  }, []);
  return phone;
}
