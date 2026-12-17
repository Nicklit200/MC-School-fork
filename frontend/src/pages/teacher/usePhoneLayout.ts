import { useEffect, useState } from 'react';

/** Keep in step with the 700px phone media queries of the lesson page styles. */
export const PHONE_LAYOUT_QUERY = '(max-width: 700px)';

/** True when the teacher pages are shown in their short phone layout. */
export function usePhoneLayout(): boolean {
  const [phone, setPhone] = useState(() => typeof window !== 'undefined' && Boolean(window.matchMedia?.(PHONE_LAYOUT_QUERY).matches));
  useEffect(() => {
    const media = window.matchMedia?.(PHONE_LAYOUT_QUERY);
    if (!media) return;
    const update = () => setPhone(media.matches);
    update();
    media.addEventListener?.('change', update);
    return () => media.removeEventListener?.('change', update);
  }, []);
  return phone;
}
