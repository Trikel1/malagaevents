import { useMemo, useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { addDays } from 'date-fns';
import { formatInTimeZone } from 'date-fns-tz';
import { AlertTriangle, RotateCcw, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import SportsAgenda from '@/components/sports/SportsAgenda';
import SportsHomeCard from '@/components/sports/SportsHomeCard';
import SportsStickyFilters, { type SportsTimeFilter } from '@/components/sports/SportsStickyFilters';
import { useSportsEvents } from '@/hooks/useSportsEvents';
import { useMunicipalities } from '@/hooks/useMunicipalities';
import { useSportsFavoriteIds, useToggleSportsFavorite } from '@/hooks/useSportsFavorites';
import { useAuthContext } from '@/contexts/AuthContext';
import { sportPriceState, type SportImageKey } from '@/lib/sportsDisplay';
import { filterSportsEventsList, sportsWeekendRange } from '@/lib/sportsEventsList';

const TIMEZONE = 'Europe/Madrid';
const WINDOW_DAYS = 90;

/**
 * Pestaña «Eventos» en modo Deportes. Lee los mismos partidos que Inicio de
 * Deportes (`sports_events`, ya deduplicados en el hook) — nunca la tabla
 * cultural `events`. Los bloques verificados/pendientes quedan al final.
 */
const SportsEventsPage = () => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const municipality = params.get('municipio')?.trim() || 'all';
  const q = params.get('q') ?? '';
  const [timeFilter, setTimeFilter] = useState<SportsTimeFilter>('upcoming');
  const [freeOnly, setFreeOnly] = useState(false);
  const [tile, setTile] = useState<SportImageKey | 'all'>('all');

  const setParam = useCallback((key: string, value: string) => {
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      if (!value || value === 'all') next.delete(key); else next.set(key, value);
      return next;
    }, { replace: true, preventScrollReset: true });
  }, [setParams]);

  const today = formatInTimeZone(new Date(), TIMEZONE, 'yyyy-MM-dd');
  const toDate = formatInTimeZone(addDays(new Date(), WINDOW_DAYS), TIMEZONE, 'yyyy-MM-dd');
  const { data: pool = [], isLoading, isError, refetch } = useSportsEvents({
    fromDate: today,
    toDate,
    cities: municipality !== 'all' ? [municipality] : undefined,
  });
  const { data: munis = [] } = useMunicipalities();
  const municipalityNames = useMemo(() => {
    const n = munis.map((m) => m.name).filter(Boolean);
    return n.length ? n : ['Málaga', 'Marbella', 'Fuengirola', 'Benalmádena', 'Torremolinos'];
  }, [munis]);

  const { isAuthenticated } = useAuthContext();
  const { data: favoriteIds = [] } = useSportsFavoriteIds();
  const toggleFavorite = useToggleSportsFavorite();
  const onFav = (id: string) => {
    if (!isAuthenticated) return navigate('/auth');
    toggleFavorite.mutate({ eventId: id, isFavorite: favoriteIds.includes(id) });
  };

  const events = useMemo(
    () => filterSportsEventsList(pool, { time: timeFilter, today, weekend: sportsWeekendRange(today), freeOnly, sport: tile, q }),
    [pool, timeFilter, today, freeOnly, tile, q],
  );
  const hasFree = useMemo(() => pool.some((e) => sportPriceState(e.price_info) === 'free'), [pool]);

  const groups = useMemo(() => {
    const map = new Map<string, typeof events>();
    for (const e of events) {
      const day = formatInTimeZone(new Date(e.start_at), TIMEZONE, 'yyyy-MM-dd');
      map.set(day, [...(map.get(day) ?? []), e]);
    }
    return [...map.entries()];
  }, [events]);

  const dayLabel = (day: string) =>
    new Intl.DateTimeFormat(i18n.language, { weekday: 'long', day: 'numeric', month: 'long', timeZone: TIMEZONE })
      .format(new Date(`${day}T12:00:00Z`));

  const clearAll = () => {
    setTimeFilter('upcoming'); setFreeOnly(false); setTile('all');
    setParams(new URLSearchParams(), { replace: true });
  };
  const hasFilters = timeFilter !== 'upcoming' || freeOnly || tile !== 'all' || municipality !== 'all' || Boolean(q);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sports-hero border-b border-sportsx-line">
        <div className="mx-auto w-full max-w-[1180px] p-4 sm:px-6 space-y-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-sportsx-accent">
              {t('sportsEvents.kicker', 'Agenda deportiva')}
            </p>
            <h1 className="mt-1 font-display text-2xl font-bold tracking-tight">
              {t('sportsEvents.title', 'Eventos deportivos')}
            </h1>
          </div>
          <label className="relative block">
            <span className="sr-only">{t('sportsEvents.search', 'Buscar partidos, equipos o recintos')}</span>
            <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              type="search"
              value={q}
              onChange={(e) => setParam('q', e.target.value)}
              placeholder={t('sportsEvents.search', 'Buscar partidos, equipos o recintos')}
              className="min-h-11 ps-9 bg-sportsx-surface border-sportsx-line"
            />
          </label>
        </div>
      </header>

      <div className="mx-auto w-full max-w-[1180px] px-4 sm:px-6">
        <SportsStickyFilters
          timeFilter={timeFilter}
          onTimeChange={setTimeFilter}
          freeOnly={freeOnly}
          hasFreeEvents={hasFree}
          onToggleFree={() => setFreeOnly((v) => !v)}
          selectedMunicipality={municipality}
          municipalities={municipalityNames}
          onMunicipalityChange={(v) => setParam('municipio', v)}
          selectedTile={tile}
          onTileChange={setTile}
        />
      </div>

      <main className="mx-auto w-full max-w-[1180px] p-4 sm:p-6 space-y-8">
        {!isLoading && !isError && (
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {t('sportsEvents.count', { count: events.length, defaultValue: '{{count}} eventos' })}
          </p>
        )}
        {isLoading ? (
          <div className="home-compact-grid">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="aspect-[4/5] rounded-2xl bg-sportsx-elevated" />
            ))}
          </div>
        ) : isError ? (
          <div className="rounded-2xl border border-destructive/40 bg-sportsx-surface p-8 text-center space-y-3">
            <AlertTriangle className="h-8 w-8 mx-auto text-destructive" aria-hidden="true" />
            <p className="text-sm">{t('errors.generic')}</p>
            <Button variant="outline" onClick={() => refetch()} className="min-h-11 gap-2 border-sportsx-line">
              <RotateCcw className="h-4 w-4" aria-hidden="true" />{t('common.retry', 'Reintentar')}
            </Button>
          </div>
        ) : groups.length === 0 ? (
          <div className="rounded-2xl border border-sportsx-line bg-sportsx-surface p-8 text-center space-y-4" data-testid="sports-events-empty">
            <p className="text-base font-semibold">{t('sportsEvents.emptyTitle', 'No hay eventos con estos filtros')}</p>
            <div className="flex flex-wrap justify-center gap-2">
              {timeFilter !== 'weekend' && (
                <Button variant="outline" className="min-h-11 border-sportsx-line" onClick={() => setTimeFilter('weekend')}>
                  {t('sportsHome.empty.seeWeekend', 'Ver este finde')}
                </Button>
              )}
              {timeFilter !== 'upcoming' && (
                <Button variant="outline" className="min-h-11 border-sportsx-line" onClick={() => setTimeFilter('upcoming')}>
                  {t('sportsHome.empty.seeUpcoming', 'Ver próximos')}
                </Button>
              )}
              {hasFilters && (
                <Button className="min-h-11" onClick={clearAll}>{t('sportsEvents.clear', 'Quitar filtros')}</Button>
              )}
            </div>
          </div>
        ) : (
          groups.map(([day, list]) => (
            <section key={day} aria-labelledby={`day-${day}`} className="space-y-3">
              <h2 id={`day-${day}`} className="text-sm font-semibold uppercase tracking-wide text-sportsx-accent first-letter:capitalize">
                {dayLabel(day)}
              </h2>
              <div className="home-compact-grid">
                {list.map((e) => (
                  <SportsHomeCard key={e.id} event={e} compact isFavorite={favoriteIds.includes(e.id)} onToggleFavorite={onFav} />
                ))}
              </div>
            </section>
          ))
        )}

        <div className="pt-8 border-t border-sportsx-line">
          <SportsAgenda />
        </div>
      </main>
    </div>
  );
};

export default SportsEventsPage;
