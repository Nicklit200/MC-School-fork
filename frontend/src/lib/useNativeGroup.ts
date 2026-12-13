import { useLayoutEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { inSchoolApp, recentGroup, rememberGroup } from './nativeSchool';

export function useNativeGroup(initializing: boolean, teacher: string | null) {
  const { pathname, search } = useLocation();
  const first = useRef(true);
  const native = inSchoolApp();
  const destination = native && !initializing && teacher && first.current &&
    pathname === '/students' && new URLSearchParams(search).has('mobileRefresh')
    ? recentGroup(teacher) : null;

  useLayoutEffect(() => {
    if (initializing || !native || destination) return;
    first.current = false;
    const save = () => rememberGroup(teacher, pathname);
    save();
    if (!teacher || !pathname.startsWith('/groups/')) return;
    const timer = window.setInterval(save, 5 * 60_000);
    document.addEventListener('visibilitychange', save);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', save);
    };
  }, [initializing, native, teacher, pathname, destination]);
  return destination;
}
