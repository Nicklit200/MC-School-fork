import type { CSSProperties } from 'react';
import './skeleton.css';
import '../pages/teacher/student-tiles.css';
import { useI18n } from '../i18n/I18nContext';

function useIsUkrainian() { try { return useI18n().language === 'UK'; } catch { return false; } }

/** One shimmering placeholder block. */
export function Skeleton({ width = '100%', height = 14, radius, style }: { width?: number | string; height?: number | string; radius?: number; style?: CSSProperties }) {
  return <span className="mc-skeleton" aria-hidden="true" style={{ width, height, borderRadius: radius, ...style }} />;
}

/** Placeholder tiles in the same grid and size as the pupil, group and parent tiles. */
export function SkeletonTiles({ count = 8, label }: { count?: number; label?: string }) {
  const uk = useIsUkrainian();
  return (
    <div className="mc-skeleton-tiles" role="status" aria-live="polite">
      <span className="mc-visually-hidden">{label ?? (uk ? 'Завантаження…' : 'Загрузка…')}</span>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="mc-skeleton-tile">
          <Skeleton width={46} height={46} radius={15} />
          <Skeleton width={`${62 + ((i * 13) % 30)}%`} height={16} />
          <Skeleton width="45%" height={12} />
        </div>
      ))}
    </div>
  );
}

/**
 * Whole-page placeholder for the moment before a page's code or the sign-in state is known.
 * At that moment nothing about the page is known yet (not even the menu around it), so it draws
 * nothing of its own: any toolbar or panel here would be a guess that then jumps. The page shows
 * its own placeholders, on its own places, as soon as it is there.
 */
export function PageSkeleton({ label }: { label?: string }) {
  const uk = useIsUkrainian();
  return <div className="mc-skeleton-page" data-mindcrafti-state="loading" role="status"><span className="mc-visually-hidden">{label ?? (uk ? 'Завантаження…' : 'Загрузка…')}</span></div>;
}

/** The pupil tiles themselves, only empty and shimmering: the real grid and the real card. */
export function SkeletonPupilTiles({ count, label, className = 'teacher-student-list teacher-student-tiles' }: { count: number; label?: string; className?: string }) {
  return <div className={`${className} mc-skeleton-real`} role="status" aria-label={label}>
    {Array.from({ length: count }, (_, index) => <article key={index} className="teacher-student-card" aria-hidden="true">
      <div className="teacher-student-avatar mc-skeleton">&nbsp;</div>
      <div className="teacher-student-main">
        <div className="teacher-student-name"><SkeletonText width={`${55 + ((index * 13) % 35)}%`} /></div>
        <div className="teacher-student-meta"><SkeletonText width="45%" /></div>
      </div>
    </article>)}
  </div>;
}

/** A shimmering line that takes exactly the height of the text line it stands in for. */
export function SkeletonText({ width = '60%' }: { width?: number | string }) {
  return <span className="mc-skeleton mc-skeleton--text" aria-hidden="true" style={{ width }}>&nbsp;</span>;
}

const COUNT_PREFIX = 'mindcrafti.listCount.';
/**
 * How many entries a list had the last time this person opened it. Loading then shows exactly
 * that many placeholders, so a teacher without pupils never sees tiles for pupils that do not exist.
 * Unknown counts as none.
 */
export function rememberedCount(list: string, userId: string | null | undefined): number {
  try { const value = Number(localStorage.getItem(`${COUNT_PREFIX}${list}.${userId ?? ''}`)); return Number.isFinite(value) && value > 0 ? Math.min(Math.floor(value), 60) : 0; }
  catch { return 0; }
}
export function rememberCount(list: string, userId: string | null | undefined, count: number): void {
  try { localStorage.setItem(`${COUNT_PREFIX}${list}.${userId ?? ''}`, String(count)); } catch { /* Private mode: the next load simply shows the empty panel. */ }
}
