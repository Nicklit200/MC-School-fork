import { useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api, getPersistentAccessToken, hasSessionAccessToken, setSessionAccessToken } from '../api/client';
import type { User } from '../api/types';
import { saveAdminImpersonation } from '../auth/adminImpersonation';
import { useAuth } from '../auth/AuthContext';
import { useI18n } from '../i18n/I18nContext';
import { clearRecentClassroom, inSchoolApp, isClassroomPath, recentClassroom, type ClassroomResume } from './nativeSchool';

export function useNativeClassroomResume(initializing: boolean, user: User | null) {
  const { pathname, search } = useLocation();
  const first = useRef(true);
  const native = inSchoolApp();
  const isRecoveryHome = (user?.role === 'TEACHER' && pathname === '/students')
    || (user?.role === 'ADMIN' && pathname === '/teachers');
  const saved = native && !initializing && user && first.current && isRecoveryHome
    && new URLSearchParams(search).has('mobileRefresh') ? recentClassroom(user.id) : null;
  const direct = saved && user?.role === 'TEACHER' && saved.teacher === user.id ? saved.path : null;
  const admin = saved && user?.role === 'ADMIN' && !hasSessionAccessToken() ? saved : null;

  useLayoutEffect(() => {
    if (!native || initializing || direct || admin) return;
    first.current = false;
    // Do not clear the hint during a document reload: only intentional
    // navigation away, logout, or a terminal classroom state clears it.
    if (!isClassroomPath(pathname) || user?.role !== 'TEACHER') clearRecentClassroom();
  }, [native, initializing, direct, admin, pathname, user?.role]);

  return { direct, admin };
}

// Restoring a real teacher's own route does not change their credentials.
// An administrator must explicitly request a new, server-authorized session.
export function AdminClassroomResume({ resume }: { resume: ClassroomResume }) {
  const { user, setUser } = useAuth();
  const { language } = useI18n();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const running = useRef(false);
  const active = useRef(true);
  useLayoutEffect(() => { active.current = true; return () => { active.current = false; }; }, []);
  const de = language === 'DE';
  const uk = language === 'UK';

  async function restore() {
    if (running.current || user?.role !== 'ADMIN' || user.id !== resume.account || hasSessionAccessToken()) return;
    const token = getPersistentAccessToken();
    if (!token) { setFailed(true); return; }
    running.current = true;
    setBusy(true);
    setFailed(false);
    try {
      const current = await api.auth.me();
      if (!active.current || current.role !== 'ADMIN' || current.id !== resume.account
          || getPersistentAccessToken() !== token || hasSessionAccessToken()) throw new Error('Session changed');
      const auth = await api.auth.impersonateTeacher(resume.teacher);
      if (!active.current || getPersistentAccessToken() !== token || hasSessionAccessToken()
          || auth.user.role !== 'TEACHER' || auth.user.id !== resume.teacher) throw new Error('Session changed');
      saveAdminImpersonation(token, auth.user, '/teachers');
      setSessionAccessToken(auth.accessToken);
      setUser(auth.user);
      navigate(resume.path, { replace: true });
    } catch {
      if (active.current) setFailed(true);
    } finally {
      running.current = false;
      if (active.current) setBusy(false);
    }
  }

  return <main className="panel" style={{ maxWidth: 520, margin: '32px auto', padding: 24 }}>
    <h1>{de ? 'Unterricht fortsetzen?' : uk ? 'Повернутися до уроку?' : 'Вернуться к уроку?'}</h1>
    <p>{de ? 'Die App wurde neu geladen. Du kannst zur vorherigen Unterrichtsseite zurückkehren.'
      : uk ? 'Застосунок було перезапущено. Можна повернутися до попереднього уроку.' : 'Приложение было перезапущено. Можно вернуться к предыдущему уроку.'}</p>
    {failed && <p role="alert">{de ? 'Die Sitzung konnte nicht wiederhergestellt werden.' : uk ? 'Не вдалося відновити сесію. Спробуйте ще раз.' : 'Не удалось восстановить сессию. Попробуйте ещё раз.'}</p>}
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
      <button className="btn" type="button" disabled={busy} onClick={() => void restore()}>
        {de ? 'Zum Unterricht' : uk ? 'Повернутися до уроку' : 'Вернуться к уроку'}
      </button>
      <button className="btn btn--ghost" type="button" disabled={busy} onClick={() => {
        clearRecentClassroom();
        navigate('/teachers', { replace: true });
      }}>{de ? 'Verwaltung öffnen' : uk ? 'Відкрити адмінку' : 'Открыть админку'}</button>
    </div>
  </main>;
}
