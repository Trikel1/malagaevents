import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, CalendarPlus, MapPin, Navigation, CalendarDays } from 'lucide-react';
import type { SportEvent } from '@/types/sports';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { SportsHomeImage } from '@/components/sports/SportsHomeCard';
import { formatEventWhen, hasExplicitTime } from '@/lib/eventTime';
import { madridDayKey } from '@/lib/madridTime';
import { resolveSportDisplayTitle } from '@/lib/sportsDedupe';
import { parseSportTeams, sportsPlaceLabel } from '@/lib/sportsDisplay';
import { buildDirectionsUrl } from '@/lib/eventLinks';
import { resolvePoint } from '@/lib/venueCoords';
import { buildEventIcs, icsFileName } from '@/lib/calendarExport';

interface SportsFeaturedCardProps {
  event: SportEvent;
  isToday: boolean;
}

export function SportsFeaturedSkeleton() {
  const { t } = useTranslation();
  return (
    <section role="status" aria-label={t('common.loading')} className="home-featured sports-featured-card">
      <div className="sports-featured-layout">
        <Skeleton className="h-[140px] md:h-full md:min-h-[180px] w-full rounded-none bg-sportsx-elevated" />
        <div className="p-3.5 md:p-5 space-y-2.5">
          <div className="flex gap-2">
            <Skeleton className="h-4 w-24 rounded-full bg-sportsx-elevated" />
            <Skeleton className="h-4 w-20 rounded-full bg-sportsx-elevated" />
          </div>
          <Skeleton className="h-6 w-4/5 rounded-lg bg-sportsx-elevated" />
          <div className="flex flex-wrap gap-3">
            <Skeleton className="h-3.5 w-28 bg-sportsx-elevated" />
            <Skeleton className="h-3.5 w-36 bg-sportsx-elevated" />
          </div>
          <div className="flex flex-wrap gap-2 pt-1">
            <Skeleton className="h-11 w-28 rounded-xl bg-sportsx-elevated" />
            <Skeleton className="h-11 w-36 rounded-xl bg-sportsx-elevated" />
          </div>
        </div>
      </div>
    </section>
  );
}

export default function SportsFeaturedCard({ event, isToday }: SportsFeaturedCardProps) {
  const { t, i18n } = useTranslation();
  const { toast } = useToast();

  const title = resolveSportDisplayTitle(event.title, event.teams);
  const matchup = parseSportTeams(event.teams);
  const when = formatEventWhen(event.start_at, i18n.language, t('events.timeTBC'));
  const dateTime = hasExplicitTime(event.start_at)
    ? event.start_at
    : madridDayKey(new Date(event.start_at));
  const place = sportsPlaceLabel(event.venue, event.city);

  const point = resolvePoint({ venueName: event.venue });
  const directions = buildDirectionsUrl({
    point,
    address: event.address,
    venueName: event.venue,
  });

  const handleAddToCalendar = () => {
    const ics = buildEventIcs(
      {
        id: event.id,
        title,
        description: event.competition || undefined,
        start_at: event.start_at,
        venue_name: event.venue,
        address: event.address ?? event.city,
        url: `${window.location.origin}/sports/${event.id}`,
      },
      { url: `${window.location.origin}/sports/${event.id}` },
    );
    if (!ics) {
      toast({
        title: t('eventDetail.calendarError', 'No se pudo crear el archivo de calendario'),
        variant: 'destructive',
      });
      return;
    }
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = icsFileName(title);
    a.click();
    URL.revokeObjectURL(url);
    toast({ title: t('sportsHome.next.addedCalendar', 'Evento guardado para tu calendario') });
  };

  return (
    <section className="home-featured sports-featured-card" aria-labelledby="sports-featured-title">
      <div className="sports-featured-layout">
        <Link to={`/sports/${event.id}`} className="block group focus-visible:outline-none sports-featured-media">
          <SportsHomeImage event={event} priority />
        </Link>

        <div className="sports-featured-body flex flex-col justify-between gap-2.5">
          <div>
            <div className="flex flex-wrap items-center gap-1.5 mb-1">
              <span className="home-category text-xs">
                {isToday
                  ? t('home.featured.badgeToday', 'Hoy')
                  : t('sportsHome.next.badge', 'Próximo evento')}
              </span>
              {event.competition && (
                <span className="inline-flex items-center rounded-full border border-sportsx-line bg-sportsx-elevated px-2 py-0.5 text-[11px] font-medium text-foreground/90">
                  {event.competition}
                </span>
              )}
            </div>

            <Link to={`/sports/${event.id}`} className="group block focus-visible:outline-none">
              {matchup ? (
                <h2 id="sports-featured-title" className="group-hover:text-sportsx-accent transition-colors">
                  <span>{matchup.home}</span>
                  <span className="mx-1.5 text-xs font-sans font-semibold uppercase tracking-wider text-sportsx-accent">
                    {t('sportsHome.next.vs', 'vs')}
                  </span>
                  <span>{matchup.away}</span>
                </h2>
              ) : (
                <h2 id="sports-featured-title" className="group-hover:text-sportsx-accent transition-colors">
                  {title}
                </h2>
              )}
            </Link>

            <dl className="sports-featured-meta">
              <div className="flex items-center gap-1.5">
                <dt className="sr-only">{t('eventDetail.date')}</dt>
                <CalendarDays className="h-3.5 w-3.5 shrink-0 text-sportsx-accent" aria-hidden="true" />
                <dd><time dateTime={dateTime}>{when || t('events.timeTBC')}</time></dd>
              </div>
              {place && (
                <div className="flex items-center gap-1.5 min-w-0">
                  <dt className="sr-only">{t('eventDetail.place')}</dt>
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-sportsx-accent" aria-hidden="true" />
                  <dd className="truncate">{place}</dd>
                </div>
              )}
            </dl>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Link
              to={`/sports/${event.id}`}
              className="home-featured-action !mt-0 !px-3.5 !py-2 !gap-1.5 !text-xs sm:!text-sm liquid-press"
            >
              {t('sportsHome.next.cta', 'Ver evento')}
              <ArrowRight size={15} className="home-arrow" aria-hidden="true" />
            </Link>

            {directions && (
              <a
                href={directions.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 min-h-11 px-3 rounded-xl border border-sportsx-line bg-sportsx-elevated text-xs sm:text-sm font-semibold text-foreground hover:border-sportsx-accent/60 transition-colors liquid-press"
              >
                <Navigation className="h-3.5 w-3.5 text-sportsx-accent shrink-0" aria-hidden="true" />
                <span>{t('sports.cta.directions', 'Cómo llegar')}</span>
              </a>
            )}

            <Button
              type="button"
              variant="outline"
              onClick={handleAddToCalendar}
              className="min-h-11 px-3 rounded-xl border-sportsx-line bg-sportsx-elevated text-foreground hover:bg-sportsx-elevated/80 hover:border-sportsx-accent/60 gap-1.5 text-xs sm:text-sm font-semibold liquid-press"
            >
              <CalendarPlus className="h-3.5 w-3.5 text-sportsx-accent shrink-0" aria-hidden="true" />
              <span>{t('eventDetail.addToCalendar', 'Añadir al calendario')}</span>
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}