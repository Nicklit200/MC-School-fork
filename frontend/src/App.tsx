import { RecordingUploads } from './features/online-classes/recording/RecordingUploads';
import { useNativeGroup } from './lib/useNativeGroup';
import { AdminClassroomResume, useNativeClassroomResume } from './lib/nativeClassroomResume';
import { Suspense, lazy, useEffect, useState } from 'react';
import { loadRouteModule } from './lib/routeModuleRecovery';
import { PageLoading, RouteErrorBoundary } from './components/RouteRecovery';
import { useI18n } from './i18n/I18nContext';

function useIsUkrainian() { try { return useI18n().language === 'UK'; } catch { return false; } }
const AdminStoryTemplatesPage = lazy(() => loadRouteModule(() => import('./pages/admin/AdminStoryTemplatesPage')).then((m) => ({ default: m.AdminStoryTemplatesPage })));
const LearningTimeAdminPage = lazy(() => loadRouteModule(() => import('./pages/admin/LearningTimeAdminPage')).then((m) => ({ default: m.LearningTimeAdminPage })));
const AdminRecordingsPage = lazy(() => loadRouteModule(() => import('./pages/admin/AdminRecordingsPage')).then((m) => ({ default: m.AdminRecordingsPage })));
const AdminKolinUsagePage = lazy(() => loadRouteModule(() => import('./pages/admin/AdminKolinUsagePage')).then((m) => ({ default: m.AdminKolinUsagePage })));
const LearningTimeStudentPage = lazy(() => loadRouteModule(() => import('./pages/admin/LearningTimeStudentPage')).then((m) => ({ default: m.LearningTimeStudentPage })));
const SkillsPage = lazy(() => loadRouteModule(() => import('./pages/SkillsPage')).then((m) => ({ default: m.SkillsPage })));
const TeacherHelpCenterPage = lazy(() => loadRouteModule(() => import('./pages/TeacherHelpCenterPage')).then((m) => ({ default: m.TeacherHelpCenterPage })));
const PublicSkillProgressPage = lazy(() => loadRouteModule(() => import('./pages/PublicSkillProgressPage')).then((m) => ({ default: m.PublicSkillProgressPage })));
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './auth/AuthContext';
import { loadProductMode, stundoHome, stundoRouteAllowed, useProductMode, type ProductMode } from './product/productMode';
import { ProtectedRoute } from './auth/ProtectedRoute';
import { homePathForRole } from './auth/roleRoutes';
import { Layout } from './components/Layout';
import { LoginPage } from './pages/LoginPage';
import { ActivatePage } from './pages/ActivatePage';
const TrialGuestJoinPage = lazy(() => loadRouteModule(() => import('./pages/TrialGuestJoinPage')).then((m) => ({ default: m.TrialGuestJoinPage })));
const TeachersPage = lazy(() => loadRouteModule(() => import('./pages/admin/TeachersPage')).then((m) => ({ default: m.TeachersPage })));
const AdminTeacherLessonsPage = lazy(() => loadRouteModule(() => import('./pages/admin/AdminTeacherLessonsPage')).then((m) => ({ default: m.AdminTeacherLessonsPage })));
const AdminLessonDetailWithHomeworkSeries = lazy(() => loadRouteModule(() => import('./pages/admin/AdminLessonDetailWithHomeworkSeries')).then((m) => ({ default: m.AdminLessonDetailWithHomeworkSeries })));
const TrialLeadsPage = lazy(() => loadRouteModule(() => import('./pages/admin/TrialLeadsPage')).then((m) => ({ default: m.TrialLeadsPage })));
const AdminTrialLessonsPage = lazy(() => loadRouteModule(() => import('./pages/admin/AdminTrialLessonsPage')).then((m) => ({ default: m.AdminTrialLessonsPage })));
const SiteVisitsPage = lazy(() => loadRouteModule(() => import('./pages/admin/SiteVisitsPage')).then((m) => ({ default: m.SiteVisitsPage })));
const AdminPromptSettingsPage = lazy(() => loadRouteModule(() => import('./pages/admin/AdminPromptSettingsPage')).then((m) => ({ default: m.AdminPromptSettingsPage })));
const AdminWorkbookStudioPage = lazy(() => loadRouteModule(() => import('./pages/admin/AdminWorkbookStudioPage')).then((m) => ({ default: m.AdminWorkbookStudioPage })));
const AdminAccountsPage = lazy(() => loadRouteModule(() => import('./pages/admin/AdminAccountsPage')).then((m) => ({ default: m.AdminAccountsPage })));
const StudentsPage = lazy(() => loadRouteModule(() => import('./pages/teacher/StudentsPage')).then((m) => ({ default: m.StudentsPage })));
const TeacherParentsPage = lazy(() => loadRouteModule(() => import('./pages/teacher/TeacherParentsPage')).then((m) => ({ default: m.TeacherParentsPage })));
const StudentProfilePage = lazy(() => loadRouteModule(() => import('./pages/teacher/StudentProfilePage')).then((m) => ({ default: m.StudentProfilePage })));
const StudentDetailPage = lazy(() => loadRouteModule(() => import('./pages/teacher/StudentDetailPage')).then((m) => ({ default: m.StudentDetailPage })));
const StudentHomeworksPage = lazy(() => loadRouteModule(() => import('./pages/teacher/StudentHomeworksPage')).then((m) => ({ default: m.StudentHomeworksPage })));
const StudentLessonsPage = lazy(() => loadRouteModule(() => import('./pages/teacher/StudentLessonsPage')).then((m) => ({ default: m.StudentLessonsPage })));
const StudentLessonHistoryDetailPage = lazy(() => loadRouteModule(() => import('./pages/teacher/StudentLessonHistoryDetailPage')).then((m) => ({ default: m.StudentLessonHistoryDetailPage })));
const StudentDrivePage = lazy(() => loadRouteModule(() => import('./pages/teacher/StudentDrivePage')).then((m) => ({ default: m.StudentDrivePage })));
const HomeworkDetailPage = lazy(() => loadRouteModule(() => import('./pages/teacher/HomeworkDetailPage')).then((m) => ({ default: m.HomeworkDetailPage })));
const TeacherCardsDetailPage = lazy(() => loadRouteModule(() => import('./pages/teacher/TeacherCardsDetailPage')).then((m) => ({ default: m.TeacherCardsDetailPage })));
const GroupsPage = lazy(() => loadRouteModule(() => import('./pages/teacher/GroupsPage')).then((m) => ({ default: m.GroupsPage })));
const GroupDetailWithHomeworkLinks = lazy(() => loadRouteModule(() => import('./pages/teacher/GroupDetailWithHomeworkLinks')).then((m) => ({ default: m.GroupDetailWithHomeworkLinks })));
const GroupHomeworkDetailPage = lazy(() => loadRouteModule(() => import('./pages/teacher/GroupHomeworkDetailPage')).then((m) => ({ default: m.GroupHomeworkDetailPage })));
const GroupCardsDetailPage = lazy(() => loadRouteModule(() => import('./pages/teacher/GroupCardsDetailPage')).then((m) => ({ default: m.GroupCardsDetailPage })));
const GroupLessonsWithDetailLinks = lazy(() => loadRouteModule(() => import('./pages/teacher/GroupLessonsWithDetailLinks')).then((m) => ({ default: m.GroupLessonsWithDetailLinks })));
const GroupLessonHistoryPage = lazy(() => loadRouteModule(() => import('./pages/teacher/GroupLessonHistoryPage')).then((m) => ({ default: m.GroupLessonHistoryPage })));
const LessonDetailWithHomeworkSeries = lazy(() => loadRouteModule(() => import('./pages/teacher/LessonDetailWithHomeworkSeries')).then((m) => ({ default: m.LessonDetailWithHomeworkSeries })));
const OwnerWorkbookNotificationPreviewPage = lazy(() => loadRouteModule(() => import('./pages/teacher/OwnerWorkbookNotificationPreviewPage')).then((m) => ({ default: m.OwnerWorkbookNotificationPreviewPage })));
const WorkbookDraftPreviewPage = lazy(() => loadRouteModule(() => import('./pages/teacher/WorkbookDraftPreviewPage')).then((m) => ({ default: m.WorkbookDraftPreviewPage })));
const PostLessonHomeworkReviewPage = lazy(() => loadRouteModule(() => import('./pages/teacher/PostLessonHomeworkReviewPage')).then((m) => ({ default: m.PostLessonHomeworkReviewPage })));
const MonthlyPlanPage = lazy(() => loadRouteModule(() => import('./pages/teacher/MonthlyPlanPage')).then((m) => ({ default: m.MonthlyPlanPage })));
const TodayPage = lazy(() => loadRouteModule(() => import('./pages/student/TodayPage')).then((m) => ({ default: m.TodayPage })));
const SessionPage = lazy(() => loadRouteModule(() => import('./pages/student/SessionPage')).then((m) => ({ default: m.SessionPage })));
const ResultPage = lazy(() => loadRouteModule(() => import('./pages/student/ResultPage')).then((m) => ({ default: m.ResultPage })));
const MyCardsPage = lazy(() => loadRouteModule(() => import('./pages/student/MyCardsPage')).then((m) => ({ default: m.MyCardsPage })));
const StudentCardsDetailPage = lazy(() => loadRouteModule(() => import('./pages/student/StudentCardsDetailPage')).then((m) => ({ default: m.StudentCardsDetailPage })));
const StudentHomeworksListPage = lazy(() => loadRouteModule(() => import('./pages/student/StudentHomeworksListPage')).then((m) => ({ default: m.StudentHomeworksListPage })));
const StudentLessonsCalendarPage = lazy(() => loadRouteModule(() => import('./pages/student/StudentLessonsCalendarPage')).then((m) => ({ default: m.StudentLessonsCalendarPage })));
const StudentHomeworkDetailPage = lazy(() => loadRouteModule(() => import('./pages/student/StudentHomeworkDetailPage')).then((m) => ({ default: m.StudentHomeworkDetailPage })));
const PdfHomeworkWithSubmissionPage = lazy(() => loadRouteModule(() => import('./pages/student/PdfHomeworkWithSubmissionPage')).then((m) => ({ default: m.PdfHomeworkWithSubmissionPage })));
const SettingsPage = lazy(() => loadRouteModule(() => import('./pages/student/SettingsPage')).then((m) => ({ default: m.SettingsPage })));
const ParentPage = lazy(() => loadRouteModule(() => import('./pages/parent/ParentPage')).then((m) => ({ default: m.ParentPage })));
const ParentSkillsPage = lazy(() => loadRouteModule(() => import('./pages/parent/ParentSkillsPage')).then((m) => ({ default: m.ParentSkillsPage })));

// Online-class pages pull in the LiveKit SDK (~700 kB). They are lazy-loaded so
// the flashcard flows — especially on student mobile — do not pay for it.
const UpcomingOnlineClassesPage = lazy(() =>
  loadRouteModule(() => import('./pages/online-classes/UpcomingOnlineClassesPage')).then((m) => ({
    default: m.UpcomingOnlineClassesPage,
  })),
);
const OnlineClassPage = lazy(() =>
  loadRouteModule(() => import('./pages/online-classes/OnlineClassPage')).then((m) => ({ default: m.OnlineClassPage })),
);
const LessonBoardPage = lazy(() => loadRouteModule(() => import('./pages/lesson-board/LessonBoardPage')).then((m) => ({ default: m.LessonBoardPage })));
const BoardLabPage = lazy(() => loadRouteModule(() => import('./pages/board-lab/BoardLabPage')).then((m) => ({ default: m.BoardLabPage })));
const PhoneCameraPage = lazy(() => loadRouteModule(() => import('./features/notebook-camera/PhoneCameraPage')).then(m => ({ default: m.PhoneCameraPage })));
const NotebookCameraPage = lazy(() => loadRouteModule(() => import('./features/notebook-camera/NotebookCameraPage')).then(m => ({ default: m.NotebookCameraPage })));

import { canPlayGames } from './features/online-classes/boardPreview';
const RegisterPage = lazy(() => loadRouteModule(() => import('./pages/RegisterPage')));
const BasePlatformPage = lazy(() => loadRouteModule(() => import('./pages/BasePlatformPage')));
const ForTeachersPage = lazy(() => loadRouteModule(() => import('./pages/ForTeachersPage')));
const GamesPage = lazy(() => loadRouteModule(() => import('./racer/GamesPage')));

/**
 * Pages only the service for independent teachers has: its sales page at the start address
 * and sign-up. They wait for the product mode, so a direct link works; the school site sends
 * both to sign-in.
 */
function VisitorStart({ signup = false }: { signup?: boolean }) {
  const [mode, setMode] = useState<ProductMode | null>(null);
  useEffect(() => { let live = true; void loadProductMode().then(m => { if (live) setMode(m); }); return () => { live = false; }; }, []);
  if (!mode) return <PageLoading />;
  if (mode !== 'STUNDO') return <Navigate to="/login" replace />;
  return signup ? <RegisterPage /> : <BasePlatformPage />;
}

export function App() {
  const { user, initializing } = useAuth();
  const location = useLocation();
  const uk = useIsUkrainian();
  const product = useProductMode();
  // The service for independent teachers has no name yet: its browser tab carries no school name.
  useEffect(() => { if (product === 'STUNDO' && /mindcrafti/i.test(document.title)) document.title = uk ? 'Платформа для вчителів' : 'Платформа для преподавателей'; }, [product, uk, location.pathname]);
  const classroom = useNativeClassroomResume(initializing, user);
  const group = useNativeGroup(initializing, user?.role === 'TEACHER' ? user.id : null);
  if (classroom.direct) return <Navigate to={classroom.direct} replace />;
  if (classroom.admin) return <AdminClassroomResume resume={classroom.admin} />;
  if (group) return <Navigate to={group} replace />;
  if (initializing && !location.pathname.startsWith('/phone-camera') && !location.pathname.startsWith('/skill-progress') && !location.pathname.startsWith('/for-teachers')) return <PageLoading />;

  // Stundo shows only its core screens; a school-only address goes to the user's start page.
  if (product === 'STUNDO' && !initializing && !stundoRouteAllowed(location.pathname)) {
    return <Navigate to={stundoHome(user?.role)} replace />;
  }

  return (
    <>{user?.role === 'TEACHER' && <RecordingUploads ownerId={user.id} />}
    <RouteErrorBoundary routeKey={location.key}><Suspense fallback={<PageLoading />}><Routes>
      <Route path="/skills" element={<ProtectedRoute><Layout><SkillsPage /></Layout></ProtectedRoute>} />
      <Route path="/skill-progress" element={<PublicSkillProgressPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/for-teachers" element={product === 'STUNDO' ? <BasePlatformPage /> : <ForTeachersPage />} />
      <Route path="/activate" element={<ActivatePage />} />
      <Route path="/trial/join/:token" element={<TrialGuestJoinPage />} />
      <Route path="/phone-camera/:cameraId?" element={<Suspense fallback={<p>{uk ? 'Відкриваємо камеру…' : 'Открываем камеру…'}</p>}><PhoneCameraPage /></Suspense>} />
      <Route path="/lesson-notebook/:eventId" element={<ProtectedRoute role={['TEACHER', 'STUDENT']}><Layout><Suspense fallback={<p>{uk ? 'Відкриваємо зошит…' : 'Открываем тетрадь…'}</p>}><NotebookCameraPage /></Suspense></Layout></ProtectedRoute>} />

      <Route path="/teacher/help" element={<ProtectedRoute role={['ADMIN', 'TEACHER']}><Layout><TeacherHelpCenterPage /></Layout></ProtectedRoute>} />
      <Route path="/admin/help" element={<ProtectedRoute role="ADMIN"><Layout><TeacherHelpCenterPage admin /></Layout></ProtectedRoute>} />
      <Route path="/teachers" element={<ProtectedRoute role="ADMIN"><Layout><TeachersPage /></Layout></ProtectedRoute>} />
      <Route path="/admin/learning-time" element={<ProtectedRoute role="ADMIN"><Layout><LearningTimeAdminPage /></Layout></ProtectedRoute>} />
      <Route path="/admin/recordings" element={<ProtectedRoute role="ADMIN"><Layout><AdminRecordingsPage /></Layout></ProtectedRoute>} />
      <Route path="/admin/kolyn-usage" element={<ProtectedRoute role="ADMIN"><Layout><AdminKolinUsagePage /></Layout></ProtectedRoute>} />
      <Route path="/admin/learning-time/:studentId" element={<ProtectedRoute role="ADMIN"><Layout><LearningTimeStudentPage /></Layout></ProtectedRoute>} />
      <Route path="/admin/accounts" element={<ProtectedRoute role="ADMIN"><Layout><AdminAccountsPage /></Layout></ProtectedRoute>} />
      <Route path="/admin/lessons" element={<ProtectedRoute role="ADMIN"><Layout><AdminTeacherLessonsPage /></Layout></ProtectedRoute>} />
      <Route path="/admin/trial-lessons" element={<ProtectedRoute role="ADMIN"><Layout><AdminTrialLessonsPage /></Layout></ProtectedRoute>} />
      <Route path="/admin/leads" element={<ProtectedRoute role="ADMIN"><Layout><TrialLeadsPage /></Layout></ProtectedRoute>} />
      <Route path="/admin/site-visits" element={<ProtectedRoute role="ADMIN"><Layout><SiteVisitsPage /></Layout></ProtectedRoute>} />
      <Route path="/admin/settings" element={<ProtectedRoute role="ADMIN"><Layout><SettingsPage /></Layout></ProtectedRoute>} />
      <Route path="/admin/workbook-studio" element={<ProtectedRoute role="ADMIN"><Layout><AdminWorkbookStudioPage /></Layout></ProtectedRoute>} />
      <Route path="/admin/stories" element={<ProtectedRoute role="ADMIN"><Layout><AdminStoryTemplatesPage /></Layout></ProtectedRoute>} />
      <Route path="/admin/prompts" element={<ProtectedRoute role="ADMIN"><Layout><AdminPromptSettingsPage /></Layout></ProtectedRoute>} />
      <Route path="/admin/teachers/:teacherId/lessons/:eventId" element={<ProtectedRoute role="ADMIN"><Layout><AdminLessonDetailWithHomeworkSeries /></Layout></ProtectedRoute>} />

      <Route path="/students" element={<ProtectedRoute role="TEACHER"><Layout><StudentsPage /></Layout></ProtectedRoute>} />
      <Route path="/parents" element={<ProtectedRoute role="TEACHER"><Layout><TeacherParentsPage /></Layout></ProtectedRoute>} />
      <Route path="/students/:studentId" element={<ProtectedRoute role="TEACHER"><Layout><StudentProfilePage /></Layout></ProtectedRoute>}>
        <Route path="cards" element={<StudentDetailPage />} />
        <Route path="homeworks" element={<StudentHomeworksPage />} />
        <Route path="lessons" element={<StudentLessonsPage />} />
        <Route path="drive" element={<StudentDrivePage />} />
        <Route path="month-plan" element={<MonthlyPlanPage targetType="STUDENT" />} />
      </Route>
      <Route path="/teacher/students/:studentId/cards/:homeworkId" element={<ProtectedRoute role="TEACHER"><Layout><TeacherCardsDetailPage /></Layout></ProtectedRoute>} />
      <Route path="/teacher/students/:studentId/homeworks/:homeworkId" element={<ProtectedRoute role="TEACHER"><Layout><HomeworkDetailPage /></Layout></ProtectedRoute>} />
      <Route path="/teacher/students/:studentId/lesson-history/:sourceTeacherId/:eventId" element={<ProtectedRoute role="TEACHER"><Layout><StudentLessonHistoryDetailPage /></Layout></ProtectedRoute>} />
      <Route path="/groups" element={<ProtectedRoute role="TEACHER"><Layout><GroupsPage /></Layout></ProtectedRoute>} />
      <Route path="/groups/:groupId" element={<ProtectedRoute role="TEACHER"><Layout><GroupDetailWithHomeworkLinks /></Layout></ProtectedRoute>} />
      <Route path="/groups/:groupId/month-plan" element={<ProtectedRoute role="TEACHER"><Layout><MonthlyPlanPage targetType="GROUP" /></Layout></ProtectedRoute>} />
      <Route path="/groups/:groupId/lessons" element={<ProtectedRoute role="TEACHER"><Layout><GroupLessonHistoryPage /></Layout></ProtectedRoute>} />
      <Route path="/groups/:groupId/homeworks/:homeworkId" element={<ProtectedRoute role="TEACHER"><Layout><GroupHomeworkDetailPage /></Layout></ProtectedRoute>} />
      <Route path="/groups/:groupId/cards/:startDate" element={<ProtectedRoute role="TEACHER"><Layout><GroupCardsDetailPage /></Layout></ProtectedRoute>} />
      <Route path="/teacher/games" element={<ProtectedRoute role="TEACHER">{canPlayGames(user?.id) ? <Layout><Suspense fallback={<PageLoading />}><GamesPage /></Suspense></Layout> : <Navigate to="/students" replace />}</ProtectedRoute>} />
      <Route path="/teacher/lessons" element={<ProtectedRoute role="TEACHER"><Layout><GroupLessonsWithDetailLinks /></Layout></ProtectedRoute>} />
      <Route path="/teacher/lessons/:eventId" element={<ProtectedRoute role="TEACHER"><Layout><LessonDetailWithHomeworkSeries /></Layout></ProtectedRoute>} />
      <Route path="/teacher/post-homework-review/:classId" element={<ProtectedRoute role="TEACHER"><PostLessonHomeworkReviewPage /></ProtectedRoute>} />
      <Route path="/workbook-drafts/:teacherId/:draftId"
        element={<ProtectedRoute role={['ADMIN', 'TEACHER']}><WorkbookDraftPreviewPage /></ProtectedRoute>} />
      <Route path="/lesson-workbook-preview/:teacherId/:eventId"
        element={<ProtectedRoute role={['ADMIN', 'TEACHER']}><OwnerWorkbookNotificationPreviewPage /></ProtectedRoute>} />
      <Route path="/teacher/online-classes" element={<ProtectedRoute role="TEACHER"><Layout><Suspense fallback={<PageLoading />}><UpcomingOnlineClassesPage /></Suspense></Layout></ProtectedRoute>} />
      <Route path="/lesson-board/:eventId" element={<ProtectedRoute><Layout><Suspense fallback={<p>{uk ? 'Відкриваємо дошку…' : 'Открываем доску…'}</p>}><LessonBoardPage /></Suspense></Layout></ProtectedRoute>} />
      <Route path="/teacher/settings" element={<ProtectedRoute role="TEACHER"><Layout><SettingsPage /></Layout></ProtectedRoute>} />

      <Route path="/today" element={<ProtectedRoute role="STUDENT"><Layout><TodayPage /></Layout></ProtectedRoute>} />
      <Route path="/session/:sessionId" element={<ProtectedRoute role="STUDENT"><Layout><SessionPage /></Layout></ProtectedRoute>} />
      <Route path="/session/:sessionId/result" element={<ProtectedRoute role="STUDENT"><Layout><ResultPage /></Layout></ProtectedRoute>} />
      <Route path="/my-cards" element={<ProtectedRoute role="STUDENT"><Layout><MyCardsPage /></Layout></ProtectedRoute>} />
      <Route path="/my-cards/:homeworkId" element={<ProtectedRoute role="STUDENT"><Layout><StudentCardsDetailPage /></Layout></ProtectedRoute>} />
      <Route path="/homeworks" element={<Navigate to="/student/homeworks" replace />} />
      <Route path="/student/lessons" element={<ProtectedRoute role="STUDENT"><Layout><StudentLessonsCalendarPage /></Layout></ProtectedRoute>} />
      <Route path="/student/homeworks" element={<ProtectedRoute role="STUDENT"><Layout><StudentHomeworksListPage /></Layout></ProtectedRoute>} />
      <Route path="/student/homeworks/:homeworkId" element={<ProtectedRoute role="STUDENT"><Layout><StudentHomeworkDetailPage /></Layout></ProtectedRoute>} />
      <Route path="/student/homeworks/:homeworkId/worksheet" element={<ProtectedRoute role="STUDENT"><Layout><PdfHomeworkWithSubmissionPage /></Layout></ProtectedRoute>} />
      <Route path="/settings" element={<ProtectedRoute role="STUDENT"><Layout><SettingsPage /></Layout></ProtectedRoute>} />

      {/* Online classes: teachers and students share these routes; the
          backend decides who may see or join each class. */}
      <Route path="/online-classes" element={<ProtectedRoute role={['TEACHER', 'STUDENT']}><Layout><Suspense fallback={<PageLoading />}><UpcomingOnlineClassesPage /></Suspense></Layout></ProtectedRoute>} />
      <Route path="/board-lab" element={<ProtectedRoute role={['ADMIN', 'TEACHER']}><Suspense fallback={<p>{uk ? 'Завантажуємо дошку…' : 'Загружаем доску…'}</p>}><BoardLabPage /></Suspense></ProtectedRoute>} />
      <Route path="/online-classes/:classId" element={<ProtectedRoute role={['TEACHER', 'STUDENT']}><Suspense fallback={<p>{uk ? 'Підключаємо онлайн-урок…' : 'Подключаем онлайн-урок…'}</p>}><OnlineClassPage /></Suspense></ProtectedRoute>} />

      <Route path="/parent" element={<ProtectedRoute role="PARENT"><Layout><ParentPage /></Layout></ProtectedRoute>} />
      <Route path="/parent/settings" element={<ProtectedRoute role="PARENT"><Layout><SettingsPage /></Layout></ProtectedRoute>} />
      <Route path="/parent/skills" element={<ProtectedRoute role="PARENT"><Layout><ParentSkillsPage /></Layout></ProtectedRoute>} />

      {/* Stundo: a visitor who is not signed in lands on the sales page; a signed-in one goes to the cabinet. */}
      {!user && <Route path="/" element={<VisitorStart />} />}
      <Route path="/register" element={<VisitorStart signup />} />
      <Route path="*" element={<Navigate to={user ? homePathForRole(user.role) : '/login'} replace />} />
    </Routes></Suspense></RouteErrorBoundary></>
  );
}
