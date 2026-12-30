import { Suspense } from 'react';
import { PageLoading } from './RouteRecovery';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useState, type ReactNode } from 'react';
import { TeacherShell } from './TeacherShell';
import { StudentShell } from './StudentShell';
import { PushQuickStart } from './PushQuickStart';
import { useAuth } from '../auth/AuthContext';
import { useI18n } from '../i18n/I18nContext';
import { api, setAccessToken, setSessionAccessToken } from '../api/client';
import { useOnlineClassesAvailable } from '../features/online-classes/useOnlineClassesAvailable';
import type { TranslationKey } from '../i18n/translations';
import { clearAdminImpersonation, readAdminImpersonation } from '../auth/adminImpersonation';
import { workbookStudioApi } from '../api/workbookStudio';
import { useEffect } from 'react';

export function Layout({ children }: { children: ReactNode }) {
  const { user, logout, setUser } = useAuth();
  const { language, t } = useI18n();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const isStoriesWorkspace = user?.role === 'ADMIN' && (pathname === '/admin/stories' || pathname === '/admin/workbook-studio');
  const [ownerWorkbookAccess, setOwnerWorkbookAccess] = useState(false);
  useEffect(() => {
    let active = true;
    setOwnerWorkbookAccess(false);
    if (user?.role === 'ADMIN') {
      void workbookStudioApi.get().then(() => { if (active) setOwnerWorkbookAccess(true); }).catch(() => { if (active) setOwnerWorkbookAccess(false); });
    }
    return () => { active = false; };
  }, [user?.id, user?.role]);
  const [returningToAdmin, setReturningToAdmin] = useState(false);

  const isStudent = user?.role === 'STUDENT';
  const isTeacher = user?.role === 'TEACHER';
  const isParent = user?.role === 'PARENT';
  const isAdmin = user?.role === 'ADMIN';
  const impersonation = !isAdmin ? readAdminImpersonation() : null;
  const isImpersonating = Boolean(user && impersonation?.adminToken);
  // Only offered where the feature is switched on for this server and user.
  const onlineClassesAvailable = useOnlineClassesAvailable(user?.id, Boolean(isTeacher || isStudent));

  async function returnToAdmin() {
    if (!impersonation || returningToAdmin) return;
    const returnTo = impersonation.returnTo || '/teachers';
    setReturningToAdmin(true);
    try {
      // Normal path: drop the tab-local impersonation token and reveal the
      // persistent admin token that never left localStorage.
      setSessionAccessToken(null);
      let admin = await api.auth.me();

      // Backward-compatible recovery for tabs that were opened before this fix.
      if (admin.role !== 'ADMIN' && impersonation.adminToken) {
        setAccessToken(impersonation.adminToken);
        admin = await api.auth.me();
      }
      if (admin.role !== 'ADMIN') throw new Error('Admin session is unavailable');

      setUser(admin);
      clearAdminImpersonation();
      navigate(returnTo);
    } catch {
      clearAdminImpersonation();
      logout();
      navigate('/login');
    } finally {
      setReturningToAdmin(false);
    }
  }

  function fullLogout() {
    clearAdminImpersonation();
    logout();
    navigate('/login');
  }

  if (isTeacher) {
    return <TeacherShell user={user} isImpersonating={isImpersonating} returningToAdmin={returningToAdmin}
      onlineClassesAvailable={onlineClassesAvailable}
      onReturnToAdmin={() => void returnToAdmin()} onLogout={fullLogout}>
        {!isImpersonating && <PushQuickStart userId={user.id} role="TEACHER" />}
        <Suspense fallback={<PageLoading />}>{children}</Suspense>
      </TeacherShell>;
  }

  if (isStudent) {
    return <StudentShell name={user.fullName} isImpersonating={isImpersonating} returningToAdmin={returningToAdmin}
      onlineClassesAvailable={onlineClassesAvailable}
      onReturnToAdmin={() => void returnToAdmin()} onLogout={fullLogout}>
      {!isImpersonating && <PushQuickStart userId={user.id} role="STUDENT" />}
      <Suspense fallback={<PageLoading />}>{children}</Suspense>
    </StudentShell>;
  }

  if (isParent) {
    return <StudentShell variant="parent" name={user.fullName} isImpersonating={isImpersonating} returningToAdmin={returningToAdmin}
      onReturnToAdmin={() => void returnToAdmin()} onLogout={fullLogout}>
      {!isImpersonating && <PushQuickStart userId={user.id} role="PARENT" quiet={pathname !== '/parent/settings'} />}
      <Suspense fallback={<PageLoading />}>{children}</Suspense>
    </StudentShell>;
  }

  const links: { to: string; label: TranslationKey | string }[] = isStudent
    ? [
        { to: '/today', label: 'nav.today' },
        { to: '/my-cards', label: 'nav.myCards' },
        ...(onlineClassesAvailable ? [{ to: '/online-classes', label: 'nav.onlineClasses' }] : []),
        { to: '/student/lessons', label: language === 'DE' ? 'Mein Unterricht' : language === 'UK' ? 'Мої уроки' : 'Мои уроки' },
        { to: '/settings', label: 'nav.settings' },
      ]
    : isParent
      ? [
          { to: '/parent', label: language === 'DE' ? 'Mein Kind' : language === 'UK' ? 'Моя дитина' : 'Мой ребёнок' },
          { to: '/parent/settings', label: language === 'DE' ? 'Einstellungen' : language === 'UK' ? 'Налаштування' : 'Настройки' },
        ]
      : isAdmin
        ? [
            { to: '/teachers', label: language === 'DE' ? 'Lehrer' : language === 'UK' ? 'Вчителі' : 'Учителя' },
            { to: '/admin/accounts', label: language === 'DE' ? 'Konten' : language === 'UK' ? 'Учні та батьки' : 'Ученики и родители' },
            { to: '/admin/learning-time', label: language === 'DE' ? 'Lernzeit' : language === 'UK' ? 'Час навчання' : 'Время обучения' },
            { to: '/admin/kolyn-usage', label: language === 'DE' ? 'Kolyn-Statistik' : language === 'UK' ? 'Статистика Kolyn' : 'Статистика Kolyn' },
            { to: '/admin/lessons', label: language === 'DE' ? 'Unterricht' : language === 'UK' ? 'Уроки школи' : 'Уроки школы' },
            { to: '/admin/recordings', label: language === 'DE' ? 'Aufnahmen' : language === 'UK' ? 'Запис уроків' : 'Запись уроков' },
            { to: '/admin/trial-lessons', label: language === 'DE' ? 'Probestunden' : language === 'UK' ? 'Пробні уроки' : 'Пробные уроки' },
            { to: '/admin/leads', label: language === 'DE' ? 'Anfragen' : language === 'UK' ? 'Заявки' : 'Заявки' },
            { to: '/admin/site-visits', label: language === 'DE' ? 'Besuche' : language === 'UK' ? 'Спроби відвідувачів' : 'Попытки посетителей' },
            { to: '/admin/stories', label: language === 'UK' ? 'Шаблони Stories' : 'Шаблоны Stories' },
            { to: '/admin/prompts', label: language === 'DE' ? 'Prompts' : language === 'UK' ? 'Промпти школи' : 'Промты школы' },
            { to: '/admin/help', label: language === 'DE' ? 'Hilfe verwalten' : language === 'UK' ? 'База знань' : 'База знаний' },
            { to: '/skills', label: language === 'DE' ? 'Kompetenzen' : language === 'UK' ? 'Навички' : 'Навыки' },
            ...(ownerWorkbookAccess ? [{ to: '/admin/workbook-studio', label: language === 'DE' ? 'Arbeitsheft-Editor' : language === 'UK' ? 'Редактор зошитів' : 'Редактор тетрадей' }] : []),
            { to: '/admin/settings', label: 'nav.settings' },
          ]
        : [{ to: '/teachers', label: 'nav.teachers' }];

  return (
    <div className="app" data-variant={isStudent ? 'student' : 'staff'}>
      {isImpersonating && (
        <div style={{ background: '#fff3ec', borderBottom: '1px solid #ffd5bd', padding: '10px 18px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          <div style={{ fontWeight: 750, color: '#9a3e00' }}>
            {language === 'UK' ? 'Режим адміністратора: ви увійшли як ' : 'Режим администратора: вы вошли как '}{impersonation?.userName || user?.fullName}.
          </div>
          <button className="btn" type="button" disabled={returningToAdmin} onClick={() => void returnToAdmin()}>
            {returningToAdmin ? (language === 'UK' ? 'Повертаємося…' : 'Возвращаемся…') : (language === 'UK' ? 'Повернутися в адмінку' : 'Вернуться в админку')}
          </button>
        </div>
      )}
      <header className="topbar">
        <div className="topbar__brand">{t('app.name')}</div>
        <nav className="topbar__nav">
          {links.map((link) => (
            <NavLink key={link.to} to={link.to} className="topbar__link">
              {typeof link.label === 'string' && link.label.startsWith('nav.')
                ? t(link.label as TranslationKey)
                : link.label}
            </NavLink>
          ))}
          {isStudent && (
            <NavLink to="/student/homeworks" end className="topbar__link">
              {language === 'DE' ? 'Hausaufgaben' : language === 'UK' ? 'Домашнє завдання' : 'Домашка'}
            </NavLink>
          )}
        </nav>
        <div className="topbar__spacer" />
        {user && (
          <button type="button" className="btn btn--ghost" onClick={fullLogout}>
            {t('common.logout')}
          </button>
        )}
      </header>
      <main className={`content${isStoriesWorkspace ? ' content--stories-workspace' : ''}`}>
        {isParent && !isImpersonating && <PushQuickStart userId={user!.id} role="PARENT" />}
        {isAdmin && !isImpersonating && <PushQuickStart userId={user!.id} role="ADMIN" />}
        <Suspense fallback={<PageLoading />}>{children}</Suspense>
      </main>
    </div>
  );
}
