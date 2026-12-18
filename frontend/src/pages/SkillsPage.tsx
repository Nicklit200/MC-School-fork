import { Navigate, useNavigate } from 'react-router-dom';
import { useRef, useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { useI18n } from '../i18n/I18nContext';
import { getAccessToken } from '../api/client';
import { homePathForRole } from '../auth/roleRoutes';
import { canPreviewBoard } from '../features/online-classes/boardPreview';
import { SkillsOverviewPage } from './teacher/SkillsOverviewPage';

function useIsUkrainian() { try { return useI18n().language === 'UK'; } catch { return false; } }

export function SkillsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const frame = useRef<HTMLIFrameElement>(null);
  // A new iframe URL on every route mount prevents a stale, cached skills shell.
  const [frameNonce] = useState(() => Date.now().toString(36));
  const [tree, setTree] = useState(false);
  const uk = useIsUkrainian();

  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'ADMIN' && user.role !== 'TEACHER') {
    return <Navigate to={homePathForRole(user.role)} replace />;
  }
  // The owner previews the one-screen overview; the tree stays one tap away.
  const overview = canPreviewBoard(user.id) && user.role === 'TEACHER';
  if (overview && !tree) return <SkillsOverviewPage onOpenTree={() => setTree(true)} />;

  return (
    <>
      <iframe
        ref={frame}
        title={uk ? 'Карта навичок' : 'Карта навыков'}
        src={`/skills-board/index.html?v=${frameNonce}${user.role === 'TEACHER' ? '&theme=teacher' : ''}`}
        allow="fullscreen; clipboard-write"
        allowFullScreen
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 1000,
          width: '100vw',
          height: '100dvh',
          minHeight: 0,
          border: 0,
          borderRadius: 0,
          display: 'block',
          background: 'var(--teacher-bg, #f8fafc)',
        }}
        onLoad={() => frame.current?.contentWindow?.postMessage({
          type: 'mindcrafti-skills-config',
          apiBase: import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080/api/v1',
          token: getAccessToken(),
          canEdit: user.role === 'ADMIN',
          userId: user.id,
        }, window.location.origin)}
      />
      <button
        type="button"
        onClick={() => overview ? setTree(false) : navigate(homePathForRole(user.role))}
        title={overview ? (uk ? 'Повернутися до огляду' : 'Вернуться к обзору') : (uk ? 'Повернутися до школи' : 'Вернуться в школу')}
        style={{
          position: 'fixed',
          zIndex: 1001,
          top: 18,
          right: 18,
          height: 36,
          padding: '0 12px',
          border: '1px solid var(--teacher-border, #e2e8f0)',
          borderRadius: 11,
          background: 'var(--teacher-surface, rgba(255,255,255,.94))',
          color: 'var(--teacher-muted, #607089)',
          fontWeight: 800,
          fontSize: 12,
          boxShadow: '0 8px 24px rgba(39,54,84,.10)',
          backdropFilter: 'blur(16px)',
          cursor: 'pointer',
        }}
      >
        {overview ? (uk ? '← Огляд' : '← Обзор') : (uk ? '← До школи' : '← В школу')}
      </button>
    </>
  );
}
