import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { NotebookCameraPanel } from './NotebookCameraPanel';
import { useI18n } from '../../i18n/I18nContext';

function useIsUkrainian() { try { return useI18n().language === 'UK'; } catch { return false; } }

export function NotebookCameraPage() {
  const { eventId = '' } = useParams();
  const { user } = useAuth();
  const uk = useIsUkrainian();
  if (!user) return null;
  return <div style={{ maxWidth: 1500, margin: '0 auto', padding: 16 }}>
    <Link to={user.role === 'TEACHER' ? `/teacher/lessons/${encodeURIComponent(eventId)}` : '/student/lessons'}>{uk ? '← Назад до уроку' : '← Назад к уроку'}</Link>
    <NotebookCameraPanel eventId={eventId} currentUserId={user.id} isTeacher={user.role === 'TEACHER'} />
  </div>;
}
