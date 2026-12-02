import { useState, useMemo, useRef, useCallback, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Building2, ChevronRight, MapPin, Megaphone, CalendarClock,
  Navigation, AlertTriangle, RotateCcw,
} from 'lucide-react';
import { addDays } from 'date-fns';
import { formatInTimeZone } from 'date-fns-tz';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import SportsHomeCard from '@/components/sports/SportsHomeCard';
import SportsFeaturedCard, { SportsFeaturedSkeleton } from '@/components/sports/SportsFeaturedCard';
import SportsExploreGrid from '@/components/sports/SportsExploreGrid';
import SportsStickyFilters, { type SportsTimeFilter } from '@/components/sports/SportsStickyFilters';
import SportsVenuesDropdown from '@/components/sports/SportsVenuesDropdown';
import { useSportsEvents, useSportsVenues } from '@/hooks/useSportsEvents';
import { useSportsFavoriteIds, useToggleSportsFavorite } from '@/hooks/useSportsFavorites';
import { useMunicipalities } from '@/hooks/useMunicipalities';
import { useAuthContext } from '@/contexts/AuthContext';
import {
  SPORT_CATEGORY_CARDS,
  sportImageKey,
  sportPriceState,
  type SportImageKey,
} from '@/lib/sportsDisplay';

const TIMEZONE = 'Europe/Madrid';
const MUNICIPALITY_PARAM = 'municipio';
/** Búsqueda de la cabecera (Index): vive en la URL para compartirla y para que «Volver» la conserve. */
export const SPORTS_SEARCH_PARAM = 'q';
const UPCOMING_WINDOW_DAYS = 60;

function todayMadrid(): string {
  return formatInTimeZone(new Date(), TIMEZONE, 'yyyy-MM-dd');
}

function getWeekendDates(): { from: string; to: string } {
  const today = new Date(todayMadrid() + 'T12:00:00');
  const dayOfWeek = today.getDay();
  let fri: Date;
  if (dayOfWeek === 5) fri = today;
  else if (dayOfWeek === 6) fri = addDays(today, -1);
  else if (dayOfWeek === 0) fri = addDays(today, -2);
  else fri = addDays(today, 5 - dayOfWeek);
  return {
    from: formatInTimeZone(fri, TIMEZONE, 'yyyy-MM-dd'),
    to: formatInTimeZone(addDays(fri, 2), TIMEZONE, 'yyyy-MM-dd'),
  };
}

function SportsCardSkeleton() {
  return (
    <div className="home-event-card home-event-card-compact p-4 flex items-start gap-4">
      <Skeleton className="h-24 w-24 shrink-0 rounded-[10px] bg-sportsx-elevated" />
      <div className="flex-1 min-w-0 space-y-2.5 pt-0.5">
        <Skeleton className="h-3.5 w-20 rounded bg-sportsx-elevated" />
        <Skeleton className="h-5 w-11/12 rounded bg-sportsx-elevated" />
        <Skeleton className="h-3.5 w-36 rounded bg-sportsx-elevated" />
        <Skeleton className="h-3.5 w-44 rounded bg-sportsx-elevated" />
      </div>
    </div>
  );
}

const SportsContent = () => {
  const [selectedTile, setSelectedTile] = useState<SportImageKey | 'all'>('all');
  const [timeFilter, setTimeFilter] = useState<SportsTimeFilter>('upcoming');
  const [freeOnly, setFreeOnly] = useState(false);
  const [selectedVenueNames, setSelectedVenueNames] = useState<string[]>([]);
  // El municipio vive en la URL (?municipio=) para que «Volver» desde un partido lo conserve.
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedMunicipality = searchParams.get(MUNICIPALITY_PARAM)?.trim() || 'all';
  const setSelectedMunicipality = useCallback((value: string) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (value === 'all') next.delete(MUNICIPALITY_PARAM);
      else next.set(MUNICIPALITY_PARAM, value);
      return next;
    }, { replace: true, preventScrollReset: true });
  }, [setSearchParams]);
  const searchQ = searchParams.get(SPORTS_SEARCH_PARAM)?.trim() ?? '';
  const resultsRef = useRef<HTMLDivElement>(null);
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuthContext();
  const { data: favoriteIds = [] } = useSportsFavoriteIds();
  const toggleFavorite = useToggleSportsFavorite();
  const handleToggleFavorite = (eventId: string) => {
    if (!isAuthenticated) {
      navigate('/auth');
      return;
    }
    toggleFavorite.mutate({ eventId, isFavorite: favoriteIds.includes(eventId) });
  };

  // Una búsqueda nueva desde la cabecera lleva a los resultados.
  useEffect(() => {
    if (searchQ) resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [searchQ]);

  const { data: allVenues = [] } = useSportsVenues();
  const { data: municipalities = [] } = useMunicipalities();
  const municipalityNames = useMemo(() => {
    const names = municipalities.map((m) => m.name).filter(Boolean);
    return names.length ? names : ['Málaga', 'Marbella', 'Fuengirola', 'Benalmádena', 'Torremolinos'];
  }, [municipalities]);

  const todayDate = todayMadrid();
  const weekend = useMemo(getWeekendDates, []);

  // Una sola petición para la ventana de próximos eventos; los chips de fecha,
  // deporte y gratis filtran al instante y los contadores por deporte son exactos.
  const filters = useMemo(() => {
    const fromDate = todayDate;
    const toDate = formatInTimeZone(addDays(new Date(), UPCOMING_WINDOW_DAYS), TIMEZONE, 'yyyy-MM-dd');
    const f: {
      fromDate?: string;
      toDate?: string;
      venueNames?: string[];
      cities?: string[];
      q?: string;
    } = { fromDate, toDate };
    if (selectedVenueNames.length > 0) f.venueNames = selectedVenueNames;
    if (selectedMunicipality !== 'all') f.cities = [selectedMunicipality];
    if (searchQ.trim()) f.q = searchQ.trim();
    return f;
  }, [todayDate, selectedVenueNames, selectedMunicipality, searchQ]);

  const { data: upcomingPool = [], isLoading, isError, refetch } = useSportsEvents(filters);

  const timeFilteredEvents = useMemo(() => {
    if (timeFilter === 'today') {
      return upcomingPool.filter((e) => e.start_at.slice(0, 10) === todayDate);
    }
    if (timeFilter === 'weekend') {
      return upcomingPool.filter((e) => {
        const day = e.start_at.slice(0, 10);
        return day >= weekend.from && day <= weekend.to;
      });
    }
    return upcomingPool;
  }, [upcomingPool, timeFilter, todayDate, weekend]);

  const hasFreeEvents = useMemo(
    () => upcomingPool.some((e) => sportPriceState(e.price_info) === 'free'),
    [upcomingPool],
  );

  // Si el cambio de municipio/búsqueda deja sin eventos gratuitos, desactiva el filtro.
  useEffect(() => {
    if (!hasFreeEvents && freeOnly) setFreeOnly(false);
  }, [hasFreeEvents, freeOnly]);

  const countsBySport = useMemo(() => {
    const counts = Object.fromEntries(
      SPORT_CATEGORY_CARDS.map((card) => [card.id, 0]),
    ) as Record<SportImageKey, number>;
    const base = freeOnly
      ? timeFilteredEvents.filter((e) => sportPriceState(e.price_info) === 'free')
      : timeFilteredEvents;
    for (const event of base) {
      const key = sportImageKey(event.sport);
      counts[key] = (counts[key] ?? 0) + 1;
    }
    return counts;
  }, [timeFilteredEvents, freeOnly]);

  const events = useMemo(() => {
    let list = timeFilteredEvents;
    if (freeOnly) {
      list = list.filter((e) => sportPriceState(e.price_info) === 'free');
    }
    if (selectedTile !== 'all') {
      list = list.filter((e) => sportImageKey(e.sport) === selectedTile);
    }
    return list;
  }, [timeFilteredEvents, freeOnly, selectedTile]);

  const weekendCount = useMemo(
    () => upcomingPool.filter((e) => {
      const day = e.start_at.slice(0, 10);
      return day >= weekend.from && day <= weekend.to;
    }).length,
    [upcomingPool, weekend],
  );

  /**
   * "Próximo evento": derived from the events already fetched by the hook
   * above — no extra request. Placeholders without a real date are excluded so
   * the hero card never shows unverified content.
   */
  const nextEvent = useMemo(() => {
    const source = events.length > 0 ? events : upcomingPool;
    const upcoming = source
      .filter((e) => Boolean(e.start_at) && e.start_at.slice(0, 10) >= todayDate)
      .sort((a, b) => a.start_at.localeCompare(b.start_at));
    return upcoming[0] ?? null;
  }, [events, upcomingPool, todayDate]);

  const featuredVenues = useMemo(() => allVenues.slice(0, 6), [allVenues]);
  const municipalitiesWithEvents = useMemo(() => {
    const set = new Set(upcomingPool.map((e) => e.city).filter(Boolean));
    return set.size;
  }, [upcomingPool]);

  const scrollToResults = () => {
    resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const clearAllFilters = () => {
    setTimeFilter('upcoming');
    setSelectedTile('all');
    setFreeOnly(false);
    setSelectedVenueNames([]);
    setSelectedMunicipality('all');
    if (searchQ) {
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.delete(SPORTS_SEARCH_PARAM);
        return next;
      }, { replace: true, preventScrollReset: true });
    }
  };

  const handleSportSelect = (id: SportImageKey | 'all') => {
    setSelectedTile(id);
    setTimeout(scrollToResults, 60);
  };

  const hasActiveFilters =
    timeFilter !== 'upcoming' ||
    selectedTile !== 'all' ||
    freeOnly ||
    selectedMunicipality !== 'all' ||
    selectedVenueNames.length > 0 ||
    Boolean(searchQ);

  const filterTransitionKey = `${timeFilter}-${selectedTile}-${freeOnly}-${selectedMunicipality}-${selectedVenueNames.join(',')}-${searchQ}`;

  const surfaceBtn =
    'bg-sportsx-surface border border-sportsx-line hover:bg-sportsx-elevated ' +
    'transition-[transform,opacity,background-color] duration-200 ease-out ' +
    'motion-reduce:transition-none active:scale-[0.99] ' +
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ' +
    'focus-visible:ring-offset-background';

  const summaryStats = [
    {
      icon: CalendarClock,
      value: upcomingPool.length,
      label: t('sportsHome.stats.events', 'Eventos próximos'),
    },
    {
      icon: Building2,
      value: allVenues.length,
      label: t('sportsHome.stats.venues', 'Instalaciones'),
    },
    {
      icon: MapPin,
      value: municipalitiesWithEvents || municipalityNames.length,
      label: t('sportsHome.stats.municipalities', 'Municipios'),
    },
  ];

  const renderEmptyState = () => {
    if (timeFilter === 'today') {
      return (
        <div className="home-notice text-center space-y-3">
          <CalendarClock className="h-9 w-9 mx-auto text-sportsx-accent" aria-hidden="true" />
          <p className="text-base font-semibold text-foreground">
            {t('sportsHome.empty.todayTitle', 'No hay partidos ni actividades hoy')}
          </p>
          <p className="text-sm text-muted-foreground">
            {t('sportsHome.empty.todayHint', 'Consulta la agenda del fin de semana o los próximos días.')}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            {weekendCount > 0 && (
              <Button
                type="button"
                onClick={() => setTimeFilter('weekend')}
                className="min-h-11 rounded-xl bg-sportsx-accent text-background hover:bg-sportsx-accent/90 font-semibold"
              >
                {t('sportsHome.empty.seeWeekend', 'Ver este finde')}
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              onClick={() => setTimeFilter('upcoming')}
              className="min-h-11 rounded-xl border-sportsx-line"
            >
              {t('sportsHome.empty.seeUpcoming', 'Ver próximos')}
            </Button>
          </div>
        </div>
      );
    }

    if (timeFilter === 'weekend') {
      return (
        <div className="home-notice text-center space-y-3">
          <CalendarClock className="h-9 w-9 mx-auto text-sportsx-accent" aria-hidden="true" />
          <p className="text-base font-semibold text-foreground">
            {t('sportsHome.empty.weekendTitle', 'No hay actividades este fin de semana')}
          </p>
          <p className="text-sm text-muted-foreground">
            {t('sportsHome.empty.weekendHint', 'Amplía el rango para ver los próximos encuentros confirmados.')}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <Button
              type="button"
              onClick={() => setTimeFilter('upcoming')}
              className="min-h-11 rounded-xl bg-sportsx-accent text-background hover:bg-sportsx-accent/90 font-semibold"
            >
              {t('sportsHome.empty.seeUpcoming', 'Ver próximos')}
            </Button>
          </div>
        </div>
      );
    }

    return (
      <div className="home-notice text-center space-y-3">
        <CalendarClock className="h-9 w-9 mx-auto text-sportsx-accent" aria-hidden="true" />
        <p className="text-sm text-muted-foreground">
          {t('sports.empty.results', 'No encontramos actividades con estos filtros.')}
        </p>
        {hasActiveFilters && (
          <Button
            type="button"
            variant="outline"
            onClick={clearAllFilters}
            className="min-h-11 rounded-xl border-sportsx-line"
          >
            {t('sportsHome.empty.clearFilters', 'Quitar filtros')}
          </Button>
        )}
      </div>
    );
  };

  return (
    <>
      {/* 1. Evento destacado arriba */}
      {isLoading ? (
        <SportsFeaturedSkeleton />
      ) : isError ? null : nextEvent ? (
        <SportsFeaturedCard
          event={nextEvent}
          isToday={nextEvent.start_at.slice(0, 10) === todayDate}
        />
      ) : (
        <section className="home-notice" aria-labelledby="sports-featured-empty">
          <h2 id="sports-featured-empty" className="home-section-title">
            {t('sportsHome.next.emptyTitle', 'Todavía no hay un próximo evento confirmado')}
          </h2>
          <p className="home-note">
            {t('sportsHome.next.emptyBodyClean', 'Actualizamos la agenda deportiva cada día con encuentros y pruebas confirmadas.')}
          </p>
        </section>
      )}

      {/* 2. Chips de filtro sticky al hacer scroll */}
      <SportsStickyFilters
        timeFilter={timeFilter}
        onTimeChange={(v) => {
          setTimeFilter(v);
          setTimeout(scrollToResults, 60);
        }}
        freeOnly={freeOnly}
        hasFreeEvents={hasFreeEvents}
        onToggleFree={() => setFreeOnly((prev) => !prev)}
        selectedMunicipality={selectedMunicipality}
        municipalities={municipalityNames}
        onMunicipalityChange={(v) => {
          setSelectedMunicipality(v);
          setTimeout(scrollToResults, 60);
        }}
        selectedTile={selectedTile}
        onTileChange={handleSportSelect}
      />

      {/* 3. Explora por deporte: 8 tarjetas fotográficas */}
      <SportsExploreGrid
        selectedTile={selectedTile}
        counts={countsBySport}
        isLoading={isLoading}
        onSelect={handleSportSelect}
      />

      {/* Desktop: dos columnas a partir de 1024px */}
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-8 lg:items-start space-y-8 lg:space-y-0">
        <div className="space-y-8">
          {/* Próximos eventos */}
          <section ref={resultsRef} className="scroll-mt-20">
            <div className="home-section-header">
              <div className="min-w-0">
                <h2 className="home-section-title">
                  {t('sports.upcomingEvents', 'Próximos eventos deportivos')}
                </h2>
                <p className="text-xs text-muted-foreground mt-1" aria-live="polite">
                  {isLoading
                    ? t('common.loading', 'Cargando…')
                    : t('sportsHome.resultsSummary', '{{count}} resultados', { count: events.length })}
                </p>
              </div>
              <SportsVenuesDropdown
                selectedVenueNames={selectedVenueNames}
                onSelectionChange={setSelectedVenueNames}
              />
            </div>
            {searchQ && (
              <p className="home-note flex flex-wrap items-center gap-2" aria-live="polite">
                <span>{t('sportsHome.searchingFor', 'Resultados para «{{q}}»', { q: searchQ })}</span>
                <Button
                  variant="ghost"
                  className="home-section-action"
                  onClick={() => setSearchParams((prev) => {
                    const next = new URLSearchParams(prev);
                    next.delete(SPORTS_SEARCH_PARAM);
                    return next;
                  }, { replace: true, preventScrollReset: true })}
                >
                  {t('common.clear', 'Limpiar')}
                </Button>
              </p>
            )}

            {isLoading ? (
              <div role="status" aria-label={t('common.loading')} className="home-compact-grid">
                {Array.from({ length: 4 }).map((_, i) => (
                  <SportsCardSkeleton key={i} />
                ))}
              </div>
            ) : isError ? (
              <Card className="bg-sportsx-surface border-destructive/40">
                <CardContent className="py-8 text-center space-y-3">
                  <AlertTriangle className="h-8 w-8 mx-auto text-destructive" aria-hidden="true" />
                  <p className="text-sm text-foreground">{t('errors.generic')}</p>
                  <Button
                    variant="outline"
                    onClick={() => refetch()}
                    className="min-h-11 gap-2 border-sportsx-line"
                  >
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    {t('common.retry', 'Reintentar')}
                  </Button>
                </CardContent>
              </Card>
            ) : events.length > 0 ? (
              <div
                key={filterTransitionKey}
                className="home-compact-grid sports-results-fade"
              >
                {events.map((event) => (
                  <SportsHomeCard key={event.id} event={event} compact
                    isFavorite={favoriteIds.includes(event.id)} onToggleFavorite={handleToggleFavorite} />
                ))}
              </div>
            ) : (
              renderEmptyState()
            )}
          </section>
        </div>

        {/* Columna lateral en escritorio */}
        <aside className="space-y-8">
          {/* Resumen de actividad */}
          <section aria-label={t('sportsHome.summaryAria', 'Resumen de actividad')}>
            <div className="grid grid-cols-3 gap-2 rounded-2xl border border-sportsx-line bg-sportsx-surface p-3">
              {summaryStats.map((s, i) => (
                <div key={i} className="flex flex-col items-center text-center gap-1 rounded-xl py-2 px-1">
                  <div className="h-9 w-9 rounded-full bg-sportsx-elevated text-sportsx-accent flex items-center justify-center">
                    <s.icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <span className="text-xl font-bold leading-none tabular-nums">
                    {isLoading ? '—' : s.value}
                  </span>
                  <span className="text-[11px] text-muted-foreground leading-tight">{s.label}</span>
                </div>
              ))}
            </div>
          </section>

          {/* CTA */}
          <section>
            <div className="rounded-2xl border border-sportsx-line bg-sportsx-elevated p-4">
              <h3 className="text-base font-semibold mb-1">
                {t('sportsHome.cta.title', '¿Qué te apetece hacer hoy?')}
              </h3>
              <p className="text-xs text-muted-foreground mb-3">
                {t('sportsHome.cta.subtitle', 'Descubre lo que se mueve en tu entorno.')}
              </p>
              <div className="grid grid-cols-1 gap-2">
                <Button
                  onClick={() => navigate('/map')}
                  className="min-h-11 bg-primary text-primary-foreground hover:bg-primary/90 gap-2"
                >
                  <Navigation className="h-4 w-4" aria-hidden="true" />
                  {t('sportsHome.cta.near', 'Ver actividades cerca de mí')}
                </Button>
                <Button
                  onClick={() => navigate('/venues')}
                  variant="outline"
                  className="min-h-11 border-sportsx-line gap-2"
                >
                  <Building2 className="h-4 w-4" aria-hidden="true" />
                  {t('sportsHome.cta.venues', 'Explorar instalaciones')}
                </Button>
              </div>
            </div>
          </section>

          {/* Recintos destacados */}
          <section>
            <div className="home-section-header">
              <h2 className="home-section-title">{t('sports.venuesTitle', 'Recintos deportivos')}</h2>
              <Button
                variant="ghost"
                className="home-section-action gap-1"
                onClick={() => navigate('/venues')}
              >
                {t('common.seeAll')}
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
            {featuredVenues.length > 0 ? (
              <div className="grid grid-cols-1 gap-2">
                {featuredVenues.map((v) => (
                  <button
                    key={v.id}
                    onClick={() => navigate('/venues')}
                    className={cn('flex items-start gap-3 p-3 rounded-xl text-left min-h-[64px]', surfaceBtn)}
                  >
                    <div className="h-9 w-9 rounded-full bg-sportsx-elevated text-sportsx-accent flex items-center justify-center shrink-0">
                      <Building2 className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold truncate">{v.name}</p>
                      <p className="text-xs text-muted-foreground truncate">{v.city}</p>
                      {v.sports?.length > 0 && (
                        <div className="flex gap-1 mt-1.5 flex-wrap">
                          {v.sports.slice(0, 3).map((s) => (
                            <Badge key={s} variant="outline" className="text-[10px] px-1.5 py-0 border-sportsx-line">
                              {t(`sports.${s}`, s)}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <div className="home-notice text-center">
                <CalendarClock className="h-8 w-8 mx-auto mb-2 text-sportsx-accent" aria-hidden="true" />
                <p className="text-sm text-muted-foreground">
                  {t('sports.empty.venuesSoon', 'Estamos incorporando recintos deportivos.')}
                </p>
              </div>
            )}
          </section>
        </aside>
      </div>

      {/* Organizadores */}
      <section className="pb-2">
        <Card className="border-dashed border-sportsx-line bg-sportsx-surface">
          <CardContent className="p-4 flex items-center gap-4">
            <div className="p-3 rounded-full bg-sportsx-elevated text-sportsx-accent">
              <Megaphone className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="font-medium">
                {t('sports.organizers.title', '¿Organizas actividades deportivas?')}
              </h3>
              <p className="text-sm text-muted-foreground">
                {t('sports.organizers.subtitle', 'Da visibilidad a tu club, recinto o competición.')}
              </p>
            </div>
            <Button
              size="sm"
              onClick={() => navigate('/submit-event')}
              className="bg-primary text-primary-foreground hover:bg-primary/90 min-h-11"
            >
              {t('sports.organizers.cta', 'Publicar')}
            </Button>
          </CardContent>
        </Card>
      </section>
    </>
  );
};

export default SportsContent;
