import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Heart } from 'lucide-react';
import type { SportEvent } from '@/types/sports';
import { formatEventWhen, hasExplicitTime } from '@/lib/eventTime';
import { madridDayKey } from '@/lib/madridTime';
import { resolveSportDisplayTitle } from '@/lib/sportsDedupe';
import { isHighQualitySportImage, resolveSportImage, sportPriceState, sportsPlaceLabel } from '@/lib/sportsDisplay';
import { resolveSportsMatchupCrests } from '@/lib/sportsClubCrests';
import SportsMatchupVisual from '@/components/sports/SportsMatchupVisual';
import { IMAGE_LOAD_TIMEOUT_MS } from '@/components/events/EventImage';

type SportsHomeEvent = SportEvent & { price_info?: string | null };

/**
 * Sports photo with honest fallback: uses the official high-res poster when
 * available, otherwise renders the discipline photograph clearly labelled
 * "Imagen ilustrativa" (never a generic icon as main illustration).
 */
export function SportsHomeImage({ event, compact = false, priority = false, onUnavailable }: {
  event: SportsHomeEvent;
  compact?: boolean;
  priority?: boolean;
  /** Avisa al contenedor cuando la foto se descarta (rota o de baja resolución). */
  onUnavailable?: () => void;
}) {
  const { t } = useTranslation();
  const image = resolveSportImage(event.imageUrl, event.sport);
  const fallbackImage = resolveSportImage(null, event.sport);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const onUnavailableRef = useRef(onUnavailable);
  onUnavailableRef.current = onUnavailable;
  const markFailed = useCallback((src: string) => {
    setFailedSrc(src);
    onUnavailableRef.current?.();
  }, []);
  const isFailed = !image.illustrative && failedSrc === image.src;
  const displayed = isFailed ? fallbackImage : image;
  const cleanTitle = resolveSportDisplayTitle(event.title, event.teams);
  const [crestBroken, setCrestBroken] = useState(false);
  const matchupCrests = displayed.illustrative && !crestBroken
    ? resolveSportsMatchupCrests(cleanTitle, event.teams, event.sport)
    : null;

  // A request that never settles must not leave an empty frame: give up after
  // the same budget as EventImage. Once failed, the <img> unmounts, so a late
  // response cannot bring it back.
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (displayed.illustrative) return;
    const activeSrc = displayed.src;
    timeoutRef.current = setTimeout(() => markFailed(activeSrc), IMAGE_LOAD_TIMEOUT_MS);
    return () => {
      if (timeoutRef.current !== null) clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    };
  }, [displayed.illustrative, displayed.src, markFailed]);
  const settle = () => {
    if (timeoutRef.current !== null) clearTimeout(timeoutRef.current);
    timeoutRef.current = null;
  };

  return (
    <figure
      className="home-event-image"
      data-illustrative={matchupCrests ? false : displayed.illustrative}
      data-matchup={Boolean(matchupCrests)}
      data-failed={isFailed}
    >
      {matchupCrests ? (
        <SportsMatchupVisual
          matchup={matchupCrests}
          sport={event.sport}
          variant={compact ? 'compact' : 'featured'}
          priority={priority}
          onCrestError={() => setCrestBroken(true)}
        />
      ) : (
        <>
          <img
            key={displayed.src}
            src={displayed.src}
            alt={displayed.illustrative
              ? t('sportsDetail.illustrativeAlt', 'Imagen ilustrativa de la disciplina')
              : cleanTitle}
            width={1088}
            height={608}
            loading={priority ? 'eager' : 'lazy'}
            fetchPriority={priority ? 'high' : undefined}
            decoding="async"
            className="h-full w-full object-cover"
            onLoad={(e) => {
              settle();
              if (displayed.illustrative) return;
              const { naturalWidth, naturalHeight } = e.currentTarget;
              if (!isHighQualitySportImage(naturalWidth, naturalHeight)) markFailed(displayed.src);
            }}
            onError={() => {
              settle();
              if (!displayed.illustrative) markFailed(displayed.src);
            }}
          />
          {displayed.illustrative && (
            <span
              className={compact ? 'home-illustration-label' : 'sports-illustrative-pill'}
              aria-hidden="true"
            >
              {t('sportsHome.illustrativeBadge', 'Imagen ilustrativa')}
            </span>
          )}
        </>
      )}
    </figure>
  );
}

/** Same anatomy as HomeEventCard, fed by sports data and sports wording. */
export default function SportsHomeCard({ event, compact = false, isFavorite, onToggleFavorite }: {
  event: SportsHomeEvent;
  compact?: boolean;
  isFavorite?: boolean;
  onToggleFavorite?: (id: string) => void;
}) {
  const { t, i18n } = useTranslation();
  const titleId = useId();
  const title = resolveSportDisplayTitle(event.title, event.teams);
  const when = formatEventWhen(event.start_at, i18n.language, t('events.timeTBC'));
  const dateTime = when
    ? hasExplicitTime(event.start_at) ? event.start_at : madridDayKey(new Date(event.start_at))
    : undefined;
  const place = sportsPlaceLabel(event.venue, event.city);
  const price = sportPriceState(event.price_info);

  return (
    <article className={`home-event-card ${compact ? 'home-event-card-compact' : ''}`} data-image="true">
      <Link to={`/sports/${event.id}`} aria-labelledby={titleId} className="home-event-link">
        <SportsHomeImage event={event} compact={compact} />
        <div className="home-event-content">
          <p className="home-category">{t(`sports.${event.sport}`, event.sport)}</p>
          <h3 id={titleId}>{title}</h3>
          <dl className="home-event-meta">
            <div>
              <dt className="sr-only">{t('eventDetail.date')}</dt>
              <dd><time dateTime={dateTime}>{when || t('events.timeTBC')}</time></dd>
            </div>
            {place && (
              <div><dt className="sr-only">{t('eventDetail.place')}</dt><dd>{place}</dd></div>
            )}
            <div>
              <dt className="sr-only">{t('eventDetail.price')}</dt>
              <dd className="home-price" data-free={price === 'free'}>
                {price === 'free'
                  ? t('common.free')
                  : price === 'known'
                  ? event.price_info
                  : t('home.featured.priceUnknown')}
              </dd>
            </div>
          </dl>
          {!compact && (
            <span className="home-card-action">
              {t('home.featured.cta')} <ArrowRight className="home-arrow" size={16} aria-hidden />
            </span>
          )}
        </div>
      </Link>
      {onToggleFavorite && (
        <button
          type="button"
          className="home-favorite"
          aria-pressed={!!isFavorite}
          aria-label={`${t(isFavorite ? 'eventDetail.removeFavorite' : 'eventDetail.addFavorite')}: ${title}`}
          onClick={() => onToggleFavorite(event.id)}
        >
          <Heart size={20} fill={isFavorite ? 'currentColor' : 'none'} aria-hidden />
        </button>
      )}
    </article>
  );
}
