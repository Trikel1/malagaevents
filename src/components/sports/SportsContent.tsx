import { useState, useMemo, useRef, useCallback, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Building2, ChevronRight, CalendarDays, Calendar, Sparkles,
  MapPin, Megaphone, CalendarClock, Trophy, Waves, Trees, Dumbbell,
  Footprints, Zap, Navigation, AlertTriangle, RotateCcw, ArrowRight,
  Map as MapIcon,
} from 'lucide-react';
import { addDays } from 'date-fns';
import { formatInTimeZone } from 'date-fns-tz';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';
import SportsHomeCard, { SportsHomeImage } from '@/components/sports/SportsHomeCard';
import SportsVenuesDropdown from '@/components/sports/SportsVenuesDropdown';
import { useSportsEvents, useSportsVenues } from '@/hooks/useSportsEvents';
import { useSportsFavoriteIds, useToggleSportsFavorite } from '@/hooks/useSportsFavorites';
import { useMunicipalities } from '@/hooks/useMunicipalities';
import { useAuthContext } from '@/contexts/AuthContext';
import { formatEventWhen, hasExplicitTime } from '@/lib/eventTime';
import { madridDayKey } from '@/lib/madridTime';
import { resolveSportDisplayTitle } from '@/lib/sportsDedupe';
import { resolveSportImage, sportsPlaceLabel } from '@/lib/sportsDisplay';
import SportIcon from '@/components/sports/SportIcon';
import OfficialSourcesPanel from '@/components/sports/OfficialSourcesPanel';
import SportsAgenda from '@/components/sports/SportsAgenda';

const TIMEZONE = 'Europe/Madrid';
const MUNICIPALITY_PARAM = 'municipio';
/** Búsqueda de la cabecera (Index): vive en la URL para compartirla y para que «Volver» la conserve. */
export const SPORTS_SEARCH_PARAM = 'q';

type TimeFilter = 'today' | 'weekend' | 'upcoming';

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

/**
 * Category tiles: 8 visual buckets requested for the redesign.
 * Each tile maps to one or more `sport_category` values already used by the
 * data pipeline so filtering works without any backend change.
 */
interface CategoryTile {
  id: string;
  labelKey: string;
  fallback: string;
  icon: (props: { className?: string }) => JSX.Element;
  categories: string[];
}

const CATEGORY_TILES: CategoryTile[] = [
  {
    id: 'futbol',
    labelKey: 'sportsHome.cat.futbol',
    fallback: 'Fútbol',
    icon: (p) => <SportIcon sport="futbol" className={p.className} />,
    categories: ['futbol', 'futsal'],
  },
  {
    id: 'baloncesto',
    labelKey: 'sportsHome.cat.baloncesto',
    fallback: 'Baloncesto',
    icon: (p) => <SportIcon sport="baloncesto" className={p.className} />,
    categories: ['baloncesto'],
  },
  {
    id: 'atletismo',
    labelKey: 'sportsHome.cat.atletismo',
    fallback: 'Atletismo',
    icon: (p) => <Footprints className={p.className} aria-hidden="true" />,
    categories: ['atletismo', 'running'],
  },
  {
    id: 'natacion',
    labelKey: 'sportsHome.cat.natacion',
    fallback: 'Natación',
    icon: (p) => <Waves className={p.className} aria-hidden="true" />,
    categories: ['natacion', 'acuaticos'],
  },
  {
    id: 'padel_tenis',
    labelKey: 'sportsHome.cat.padelTenis',
    fallback: 'Pádel y tenis',
    icon: (p) => <Trophy className={p.className} aria-hidden="true" />,
    categories: ['padel', 'tenis'],
  },
  {
    id: 'raqueta',
    labelKey: 'sportsHome.cat.raqueta',
    fallback: 'Deportes de raqueta',
    icon: (p) => <Zap className={p.className} aria-hidden="true" />,
    categories: ['padel', 'tenis', 'badminton', 'squash', 'tenis_mesa'],
  },
  {
    id: 'aire_libre',
    labelKey: 'sportsHome.cat.aireLibre',
    fallback: 'Actividades al aire libre',
    icon: (p) => <Trees className={p.className} aria-hidden="true" />,
    categories: ['senderismo', 'ciclismo', 'triatlon'],
  },
  {
    id: 'otros',
    labelKey: 'sportsHome.cat.otros',
    fallback: 'Otros deportes',
    icon: (p) => <Dumbbell className={p.className} aria-hidden="true" />,
    categories: ['otros', 'balonmano', 'voleibol', 'rugby', 'motor', 'fitness', 'artes_marciales'],
  },
];

const SportsContent = () => {
  const [selectedTile, setSelectedTile] = useState<string | 'all'>('all');
  const [timeFilter, setTimeFilter] = useState<TimeFilter>('upcoming');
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
  const municipalityRef = useRef<HTMLDivElement>(null);
  const { t, i18n } = useTranslation();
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

  const activeTile = CATEGORY_TILES.find((c) => c.id === selectedTile);

  const filters = useMemo(() => {
    const today = todayMadrid();
    const f: {
      fromDate?: string;
      toDate?: string;
      categories?: string[];
      venueNames?: string[];
      cities?: string[];
      q?: string;
    } = {};

    if (timeFilter === 'today') {
      f.fromDate = today;
      f.toDate = today;
    } else if (timeFilter === 'weekend') {
      const wd = getWeekendDates();
      f.fromDate = wd.from;
      f.toDate = wd.to;
    } else {
      f.fromDate = today;
      f.toDate = formatInTimeZone(addDays(new Date(), 14), TIMEZONE, 'yyyy-MM-dd');
    }

    if (activeTile) f.categories = activeTile.categories;
    if (selectedVenueNames.length > 0) f.venueNames = selectedVenueNames;
    if (selectedMunicipality !== 'all') f.cities = [selectedMunicipality];
    if (searchQ.trim()) f.q = searchQ.trim();

    return f;
  }, [activeTile, timeFilter, selectedVenueNames, selectedMunicipality, searchQ]);

  const { data: events = [], isLoading, isError, refetch } = useSportsEvents(filters);

  const todayDate = todayMadrid();
  const weekend = useMemo(getWeekendDates, []);
  const visibleIds = useMemo(() => new Set(events.map((e) => e.id)), [events]);
  const todayEvents = useMemo(
    () => events.filter((e) => e.start_at.slice(0, 10) === todayDate && !visibleIds.has(e.id)),
    [events, todayDate, visibleIds],
  );
  const weekendEvents = useMemo(
    () => events.filter((e) => {
      const day = e.start_at.slice(0, 10);
      return day >= weekend.from && day <= weekend.to && !visibleIds.has(e.id);
    }),
    [events, weekend, visibleIds],
  );

  /**
   * "Próximo evento": derived from the events already fetched by the hook
   * above — no extra request. Placeholders without a real date are excluded so
   * the hero card never shows unverified content.
   */
  const nextEvent = useMemo(() => {
    const upcoming = events
      .filter((e) => Boolean(e.start_at) && e.start_at.slice(0, 10) >= todayDate)
      .sort((a, b) => a.start_at.localeCompare(b.start_at));
    return upcoming[0] ?? null;
  }, [events, todayDate]);



  const featuredVenues = useMemo(() => allVenues.slice(0, 6), [allVenues]);
  const municipalitiesWithEvents = useMemo(() => {
    const set = new Set(events.map((e) => e.city).filter(Boolean));
    return set.size;
  }, [events]);

  const scrollTo = (ref: React.RefObject<HTMLElement>) => {
    ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const scrollToResults = () => scrollTo(resultsRef);

  const handleQuickAction = (key: TimeFilter) => {
    setTimeFilter(key);
    // Defer scroll to next tick so the results block reflects the new filter.
    setTimeout(scrollToResults, 60);
  };

  // -------------------------------------------------------------------------
  // Reusable UI
  // -------------------------------------------------------------------------
  const renderEmpty = (msg: string) => (
    <div className="home-notice text-center">
      <CalendarClock className="h-10 w-10 mx-auto mb-2 text-sportsx-accent" aria-hidden="true" />
      <p className="text-sm text-muted-foreground">{msg}</p>
    </div>
  );

  const surfaceBtn =
    'bg-sportsx-surface border border-sportsx-line hover:bg-sportsx-elevated ' +
    'transition-[transform,opacity,background-color] duration-200 ease-out ' +
    'motion-reduce:transition-none active:scale-[0.99] ' +
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ' +
    'focus-visible:ring-offset-background';

  // Mismos accesos en píldora que la portada de Eventos.
  const quickAccess: {
    key: string;
    icon: typeof Sparkles;
    label: string;
    onClick: () => void;
    active?: boolean;
  }[] = [
    { key: 'today', icon: Sparkles, label: t('sportsHome.quick.today', 'Hoy'), onClick: () => handleQuickAction('today'), active: timeFilter === 'today' },
    { key: 'weekend', icon: Calendar, label: t('home.quickActions.weekend', 'Este finde'), onClick: () => handleQuickAction('weekend'), active: timeFilter === 'weekend' },
    { key: 'upcoming', icon: CalendarDays, label: t('sportsHome.quick.upcoming', 'Próximos 14 días'), onClick: () => handleQuickAction('upcoming'), active: timeFilter === 'upcoming' },
    { key: 'venues', icon: Building2, label: t('sportsHome.quick.venues', 'Instalaciones'), onClick: () => navigate('/venues') },
    { key: 'municipalities', icon: MapPin, label: t('sportsHome.quick.municipalities', 'Municipios'), onClick: () => scrollTo(municipalityRef) },
    { key: 'map', icon: MapIcon, label: t('home.quickActions.map', 'Mapa'), onClick: () => navigate('/map') },
  ];

  const summaryStats = [
    {
      icon: CalendarClock,
      value: events.length,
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

  // Id del destacado cuya foto se descartó: la tarjeta pasa a una sola columna.
  const [featuredImageFailedId, setFeaturedImageFailedId] = useState<string | null>(null);
  const nextWhen = nextEvent ? formatEventWhen(nextEvent.start_at, i18n.language, t('events.timeTBC')) : '';
  const nextDateTime = nextEvent
    ? hasExplicitTime(nextEvent.start_at) ? nextEvent.start_at : madridDayKey(new Date(nextEvent.start_at))
    : undefined;
  const nextPlace = nextEvent ? sportsPlaceLabel(nextEvent.venue, nextEvent.city) : '';

  return (
    <>
      <section aria-label={t('sportsHome.quickAria', 'Accesos rápidos')} className="home-intents">
        {quickAccess.map((q) => (
          <button key={q.key} type="button" onClick={q.onClick} aria-pressed={q.active} className="home-intent liquid-press">
            <q.icon size={18} aria-hidden="true" />
            <span>{q.label}</span>
          </button>
        ))}
      </section>

      {/* Próximo evento destacado: misma tarjeta editorial que Eventos */}
      {isLoading ? (
        <div role="status" aria-label={t('common.loading')} className="home-notice">
          <div aria-hidden className="h-40 rounded-xl bg-muted animate-pulse motion-reduce:animate-none" />
        </div>
      ) : nextEvent ? (
        <section className="home-featured" aria-labelledby="sports-featured-title">
          <Link
            to={`/sports/${nextEvent.id}`}
            className="home-featured-link"
            data-image={!resolveSportImage(nextEvent.imageUrl, nextEvent.sport).illustrative && featuredImageFailedId !== nextEvent.id}
          >
            <SportsHomeImage event={nextEvent} onUnavailable={() => setFeaturedImageFailedId(nextEvent.id)} />
            <div className="home-featured-content">
              <p className="home-category">
                {nextEvent.start_at.slice(0, 10) === todayDate
                  ? t('home.featured.badgeToday', 'Hoy')
                  : t('sportsHome.next.badge', 'Próximo evento')}
              </p>
              <h2 id="sports-featured-title">{resolveSportDisplayTitle(nextEvent.title, nextEvent.teams)}</h2>
              <dl className="home-event-meta">
                <div>
                  <dt className="sr-only">{t('eventDetail.date')}</dt>
                  <dd><time dateTime={nextDateTime}>{nextWhen || t('events.timeTBC')}</time></dd>
                </div>
                {nextPlace && (
                  <div><dt className="sr-only">{t('eventDetail.place')}</dt><dd>{nextPlace}</dd></div>
                )}
                <div>
                  <dt className="sr-only">{t('sports.title', 'Deportes')}</dt>
                  <dd className="inline-flex items-center gap-1.5">
                    <SportIcon sport={nextEvent.sport} className="h-4 w-4" />
                    {t(`sports.${nextEvent.sport}`, nextEvent.sport)}
                  </dd>
                </div>
              </dl>
              <span className="home-featured-action">
                {t('sportsHome.next.cta', 'Ver evento')}
                <ArrowRight size={18} className="home-arrow" aria-hidden="true" />
              </span>
            </div>
          </Link>
        </section>
      ) : (
        <section className="home-notice" aria-labelledby="sports-featured-empty">
          <h2 id="sports-featured-empty" className="home-section-title">
            {t('sportsHome.next.emptyTitle', 'Todavía no hay un próximo evento confirmado')}
          </h2>
          <p className="home-note">
            {t('sportsHome.next.emptyBody', 'Solo publicamos actividades verificadas. Consulta las fuentes oficiales mientras sincronizamos.')}
          </p>
        </section>
      )}

      {/* Explora por deporte: píldoras con icono, sin fotos genéricas */}
      <section aria-labelledby="sports-categories-title">
        <div className="home-section-header">
          <h2 id="sports-categories-title" className="home-section-title">
            {t('sportsHome.categoriesTitle', 'Explora por deporte')}
          </h2>
          {selectedTile !== 'all' && (
            <Button variant="ghost" className="home-section-action" onClick={() => setSelectedTile('all')}>
              {t('sportsHome.clearCategory', 'Ver todos')}
            </Button>
          )}
        </div>
        <div className="home-intents">
          {CATEGORY_TILES.map((tile) => {
            const active = selectedTile === tile.id;
            return (
              <button
                key={tile.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setSelectedTile(active ? 'all' : tile.id);
                  setTimeout(scrollToResults, 60);
                }}
                className="home-intent liquid-press"
              >
                <tile.icon className="h-[18px] w-[18px]" />
                <span>{t(tile.labelKey, tile.fallback)}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Desktop: dos columnas a partir de 1024px */}
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-8 lg:items-start space-y-8 lg:space-y-0">
        <div className="space-y-8">
          {/* Por municipio */}
          <section ref={municipalityRef} aria-label={t('sports.exploreByMunicipality', 'Explorar por municipio')}>
            <div className="home-section-header">
              <h2 className="home-section-title">
                {t('sports.exploreByMunicipality', 'Explorar por municipio')}
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Select
                value={selectedMunicipality}
                onValueChange={(v) => { setSelectedMunicipality(v); setTimeout(scrollToResults, 60); }}
              >
                <SelectTrigger
                  aria-label={t('sports.municipalitySelectAria', 'Seleccionar municipio')}
                  className="h-12 w-full sm:w-[300px] rounded-full px-4 bg-sportsx-surface border-sportsx-line"
                >
                  <SelectValue placeholder={t('sports.all', 'Todos')} />
                </SelectTrigger>
                <SelectContent className="bg-popover border-sportsx-line">
                  <SelectItem value="all">{t('sports.all', 'Todos')}</SelectItem>
                  {municipalityNames.map((m) => (
                    <SelectItem key={m} value={m}>{m}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground" aria-live="polite">
                {isLoading
                  ? t('common.loading', 'Cargando…')
                  : t('sportsHome.resultsSummary', '{{count}} resultados', { count: events.length })}
              </p>
            </div>
          </section>

          {/* Próximos eventos */}
          <section ref={resultsRef}>
            <div className="home-section-header">
              <h2 className="home-section-title">
                {t('sports.upcomingEvents', 'Próximos eventos deportivos')}
              </h2>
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
                  <Skeleton key={i} className="h-32 w-full rounded-2xl bg-sportsx-surface" />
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
              <div className="home-compact-grid">
                {events.map((event) => (
                  <SportsHomeCard key={event.id} event={event} compact
                    isFavorite={favoriteIds.includes(event.id)} onToggleFavorite={handleToggleFavorite} />
                ))}
              </div>
            ) : (
              renderEmpty(t('sports.empty.results', 'No encontramos actividades con estos filtros.'))
            )}
          </section>

          {/* Hoy / fin de semana destacados */}
          {timeFilter !== 'today' && todayEvents.length > 0 && (
            <section>
              <div className="home-section-header">
                <h2 className="home-section-title">{t('sports.todayInSport', 'Hoy en deporte')}</h2>
                <Button
                  variant="ghost"
                  className="home-section-action gap-1"
                  onClick={() => handleQuickAction('today')}
                >
                  {t('common.seeAll')}
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
              <div className="home-compact-grid">
                {todayEvents.slice(0, 4).map((event) => (
                  <SportsHomeCard key={event.id} event={event} compact
                    isFavorite={favoriteIds.includes(event.id)} onToggleFavorite={handleToggleFavorite} />
                ))}
              </div>
            </section>
          )}

          {timeFilter !== 'weekend' && weekendEvents.length > 0 && (
            <section>
              <div className="home-section-header">
                <h2 className="home-section-title">{t('sports.weekendSport', 'Deporte este finde')}</h2>
                <Button
                  variant="ghost"
                  className="home-section-action gap-1"
                  onClick={() => handleQuickAction('weekend')}
                >
                  {t('common.seeAll')}
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
              <div className="home-compact-grid">
                {weekendEvents.slice(0, 4).map((event) => (
                  <SportsHomeCard key={event.id} event={event} compact
                    isFavorite={favoriteIds.includes(event.id)} onToggleFavorite={handleToggleFavorite} />
                ))}
              </div>
            </section>
          )}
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
                            <Badge key={s} variant="outline" className="text-[10px] px-1.5 py-0 gap-1 border-sportsx-line">
                              <SportIcon sport={s} className="h-3 w-3" />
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
              renderEmpty(t('sports.empty.venuesSoon', 'Estamos incorporando recintos deportivos.'))
            )}
          </section>

          {/* Fuentes oficiales */}
          <OfficialSourcesPanel />
        </aside>
      </div>

      {/* Agenda deportiva verificada */}
      <SportsAgenda />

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
