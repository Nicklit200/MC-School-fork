import type { CSSProperties } from 'react';
import './skeleton.css';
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

/** Whole-page placeholder while a page's code or data arrives. */
export function PageSkeleton({ label }: { label?: string }) {
  const uk = useIsUkrainian();
  return (
    <div className="mc-skeleton-page" data-mindcrafti-state="loading">
      <div className="mc-skeleton-bar">
        <Skeleton width={280} height={38} radius={14} />
        <Skeleton width={200} height={38} radius={14} />
        <Skeleton width="100%" height={38} radius={14} style={{ flex: 1 }} />
      </div>
      <SkeletonTiles count={8} label={label ?? (uk ? 'Завантаження…' : 'Загрузка…')} />
    </div>
  );
}

/** Pupil overview: a row of key figures and the two large panels below. */
export function OverviewSkeleton({ label }: { label?: string }) {
  const uk = useIsUkrainian();
  return (
    <div className="mc-skeleton-overview" role="status" aria-live="polite">
      <span className="mc-visually-hidden">{label ?? (uk ? 'Завантаження…' : 'Загрузка…')}</span>
      <div className="mc-skeleton-kpis">
        {[0, 1, 2, 3].map(i => (
          <div key={i} className="mc-skeleton-tile">
            <Skeleton width="55%" height={12} />
            <Skeleton width="35%" height={28} />
            <Skeleton width="70%" height={10} />
          </div>
        ))}
      </div>
      <div className="mc-skeleton-panels">
        <div className="mc-skeleton-tile">
          <Skeleton width="30%" height={16} />
          {[0, 1, 2, 3, 4].map(i => <Skeleton key={i} width={`${90 - i * 9}%`} height={12} />)}
        </div>
        <div className="mc-skeleton-tile"><Skeleton width="40%" height={16} /><Skeleton height={150} /></div>
      </div>
    </div>
  );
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
