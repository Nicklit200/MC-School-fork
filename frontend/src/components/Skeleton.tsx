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
