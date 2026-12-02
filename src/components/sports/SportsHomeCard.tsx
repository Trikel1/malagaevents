import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Heart } from 'lucide-react';
import type { SportEvent } from '@/types/sports';
import { formatEventWhen, hasExplicitTime } from '@/lib/eventTime';
import { madridDayKey } from '@/lib/madridTime';
import { resolveSportDisplayTitle } from '@/lib/sportsDedupe';
import { isHighQualitySportImage, resolveSportImage, sportPriceState, sportsPlaceLabel } from '@/lib/sportsDisplay';
import SportIcon from '@/components/sports/SportIcon';
import { IMAGE_LOAD_TIMEOUT_MS } from '@/components/events/EventImage';

type SportsHomeEvent = SportEvent & { price_info?: string | null };

/**
 * Real photo only: a discipline illustration is never shown as if it were the
 * event. Low-resolution or broken images fall back to the sport icon (compact)
 * or to no image at all (featured), same as the cultural Home.
 */
export function SportsHomeImage({ event, compact = false, onUnavailable }: {
  event: SportsHomeEvent;
  compact?: boolean;
  /** Avisa al contenedor cuando la foto se descarta (rota o de baja resolución). */
  onUnavailable?: () => void;
}) {
  const image = resolveSportImage(event.imageUrl, event.sport);
  const [failed, setFailedState] = useState(false);
  const onUnavailableRef = useRef(onUnavailable);
  onUnavailableRef.current = onUnavailable;
  const setFailed = useCallback((value: boolean) => {
    setFailedState(value);
    if (value) onUnavailableRef.current?.();
  }, []);
  const usable = !image.illustrative && !failed;

  // A request that never settles must not leave an empty frame: give up after
  // the same budget as EventImage. Once failed, the <img> unmounts, so a late
  // response cannot bring it back.
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (!usable) return;
    timeoutRef.current = setTimeout(() => setFailed(true), IMAGE_LOAD_TIMEOUT_MS);
    return () => {
      if (timeoutRef.current !== null) clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    };
  }, [usable, image.src, setFailed]);
  const settle = () => {
    if (timeoutRef.current !== null) clearTimeout(timeoutRef.current);
    timeoutRef.current = null;
  };

  if (!usable) {
    if (!compact) return null;
    return (
      <figure className="home-event-image home-sport-icon" aria-hidden="true">
        <SportIcon sport={event.sport} className="h-8 w-8" />
      </figure>
    );
  }
  return (
    <figure className="home-event-image">
      <img
        src={image.src}
        alt=""
        loading="lazy"
        decoding="async"
        className="h-full w-full object-cover"
        onLoad={(e) => {
          settle();
          const { naturalWidth, naturalHeight } = e.currentTarget;
          if (!isHighQualitySportImage(naturalWidth, naturalHeight)) setFailed(true);
        }}
        onError={() => {
          settle();
          setFailed(true);
        }}
      />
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
        <SportsHomeImage event={event} compact />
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
