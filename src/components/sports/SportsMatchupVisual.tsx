import { useState, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import type { SportsMatchupCrests } from '@/lib/sportsClubCrests';
import { resolveSportImage } from '@/lib/sportsDisplay';

interface SportsMatchupVisualProps {
  matchup: SportsMatchupCrests;
  sport?: string | null;
  variant: 'compact' | 'featured' | 'hero';
  priority?: boolean;
  onCrestError?: () => void;
}

/**
 * Broadcast-style matchday graphic displaying both verified club crests ("Home VS Away")
 * over an atmospheric darkened discipline backdrop with subtle split team-color glow.
 * Falls back via `onCrestError` if either crest fails to load.
 */
export default function SportsMatchupVisual({
  matchup,
  sport,
  variant,
  priority = false,
  onCrestError,
}: SportsMatchupVisualProps) {
  const { t } = useTranslation();
  const [broken, setBroken] = useState(false);
  const backdrop = resolveSportImage(null, sport).src;

  const handleError = () => {
    setBroken(true);
    onCrestError?.();
  };

  if (broken) {
    return (
      <img
        src={backdrop}
        alt={t('sportsDetail.illustrativeAlt', 'Imagen ilustrativa de la disciplina')}
        width={1088}
        height={608}
        className="h-full w-full object-cover"
      />
    );
  }

  const style = {
    '--matchup-home': matchup.home.accentHsl,
    '--matchup-away': matchup.away.accentHsl,
  } as CSSProperties;

  const label = `${matchup.home.name} ${t('sportsHome.next.vs', 'vs')} ${matchup.away.name}`;

  return (
    <div
      className={`sports-matchup sports-matchup-${variant}`}
      style={style}
      role="img"
      aria-label={label}
    >
      <img
        src={backdrop}
        alt=""
        aria-hidden="true"
        width={1088}
        height={608}
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        className="sports-matchup-bg"
      />
      <div className="sports-matchup-scrim" aria-hidden="true" />
      <div className="sports-matchup-stage" aria-hidden="true">
        <div className="sports-matchup-side">
          <span className="sports-matchup-medallion">
            <img
              src={matchup.home.logoUrl}
              alt=""
              width={192}
              height={192}
              loading={priority ? 'eager' : 'lazy'}
              decoding="async"
              onError={handleError}
            />
          </span>
          {variant === 'hero' && (
            <span className="sports-matchup-name">{matchup.home.name}</span>
          )}
        </div>

        <span className="sports-matchup-vs">{t('sportsHome.next.vs', 'VS')}</span>

        <div className="sports-matchup-side">
          <span className="sports-matchup-medallion">
            <img
              src={matchup.away.logoUrl}
              alt=""
              width={192}
              height={192}
              loading={priority ? 'eager' : 'lazy'}
              decoding="async"
              onError={handleError}
            />
          </span>
          {variant === 'hero' && (
            <span className="sports-matchup-name">{matchup.away.name}</span>
          )}
        </div>
      </div>
    </div>
  );
}