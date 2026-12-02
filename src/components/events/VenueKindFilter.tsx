import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Loader2, MapPin, Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';
import { useVenues } from '@/hooks/useVenues';
import { useUpcomingVenueAgenda } from '@/hooks/useUpcomingVenueAgenda';
import type { EventFilters } from '@/components/events/FilterDrawer';
import { useIsMobile } from '@/hooks/use-mobile';
import {
  filterMerged,
  groupCapital,
  mergeVenues,
  normalize,
  venueMatchesKinds,
  type MergedVenue,
} from '@/lib/venueFilters';
import type { VenueKind } from '@/lib/venuesCatalog';


/**
 * Premium venue navigation.
 *
 * Outside: three icon buttons — Todo · Salas · Teatros.
 * Inside : multi-select picker (sheet on mobile, popover on desktop),
 *          with sticky Limpiar / Mostrar footer.
 */

type Kind = 'all' | 'salas' | 'teatros' | 'recintos';

interface VenueKindFilterProps {
  selectedVenueIds: string[];
  onVenueIdsChange: (venueIds: string[]) => void;
  priorityCities?: string[];
  dateFilters?: Pick<EventFilters, 'datePreset' | 'dateFrom' | 'dateTo'>;
}

const KIND_TO_KINDS: Record<Kind, VenueKind[] | 'all'> = {
  all: 'all',
  salas: ['sala', 'live_music_bar', 'espacio'],
  teatros: ['teatro', 'auditorio'],
  recintos: ['exterior', 'ferial'],
};

// ────────────────────────────────────────────────────────────────────────────
// Custom SVG icons — composed, elegant, works at 20/24/32px, light+dark.
// ────────────────────────────────────────────────────────────────────────────

interface IconProps {
  className?: string;
  size?: number;
}

/** Four rounded tiles — "all / discovery", editorial grid. */
function IconTodo({ className, size = 22 }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.25}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.6" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1.6" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1.6" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="1.6" opacity="0.55" />
    </svg>
  );
}

/** Slim microphone with soft base — "salas / live". */
function IconSalas({ className, size = 22 }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.25}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      {/* mic capsule */}
      <rect x="9.75" y="3" width="4.5" height="10" rx="2.25" />
      {/* cradle */}
      <path d="M6.5 12 a5.5 5.5 0 0 0 11 0" />
      {/* stem + base */}
      <path d="M12 17.5 V21" />
      <path d="M9 21 h6" />
      {/* subtle waves */}
      <path d="M4.5 10.5 c0.6 -0.9 0.6 -2.1 0 -3" opacity="0.55" />
      <path d="M19.5 10.5 c-0.6 -0.9 -0.6 -2.1 0 -3" opacity="0.55" />
    </svg>
  );
}

/** Theater mask — classic comedy mask, unmistakable and elegant. */
function IconTeatros({ className, size = 22 }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.4}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      {/* Mask outline — soft rounded oval, wider at top, tapered chin */}
      <path d="M6 5.5 C 6 4.6, 7 4, 8 4 h8 c 1 0, 2 0.6, 2 1.5 V 12 c 0 4.4 -2.7 7.5 -6 7.5 s -6 -3.1 -6 -7.5 z" />
      {/* Ribbon ties at the top corners */}
      <path d="M6 5.5 c -1.2 -0.2 -2.2 0.2 -2.8 1.1" opacity="0.7" />
      <path d="M18 5.5 c 1.2 -0.2 2.2 0.2 2.8 1.1" opacity="0.7" />
      {/* Eyes */}
      <path d="M9 10 c 0.4 -0.6 1.4 -0.6 1.8 0" />
      <path d="M13.2 10 c 0.4 -0.6 1.4 -0.6 1.8 0" />
      {/* Smile — upward curve */}
      <path d="M9 14.5 c 1 1.5 4 1.5 6 0" />
    </svg>
  );
}


/** Two slender palms + sun on horizon — "recintos y exteriores". */
function IconRecintos({ className, size = 22 }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.25}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      {/* sun */}
      <circle cx="17.5" cy="7" r="2" />
      {/* horizon */}
      <path d="M3 20 h18" />
      {/* left palm — trunk */}
      <path d="M8 20 Q 7.5 15, 8.5 10.5" />
      {/* left palm — fronds */}
      <path d="M8.5 10.5 c -1.8 -0.4 -3.2 0.2 -4.2 1.4" opacity="0.8" />
      <path d="M8.5 10.5 c -1 -1.6 -1.2 -3.2 -0.4 -4.8" opacity="0.8" />
      <path d="M8.5 10.5 c 1.6 -0.8 3 -0.6 4.4 0.4" opacity="0.8" />
      <path d="M8.5 10.5 c 0.6 -1.8 1.8 -2.8 3.6 -3.2" opacity="0.8" />
      {/* right palm — shorter */}
      <path d="M14.5 20 Q 14.2 16.5, 15 13.5" />
      <path d="M15 13.5 c -1.3 -0.4 -2.3 0 -3.2 0.8" opacity="0.7" />
      <path d="M15 13.5 c 1.3 -0.4 2.4 -0.1 3.4 0.7" opacity="0.7" />
      <path d="M15 13.5 c -0.5 -1.2 -0.3 -2.2 0.6 -3.1" opacity="0.7" />
    </svg>
  );
}


const KIND_META: Record<Kind, { Icon: (p: IconProps) => JSX.Element; labelKey: string; labelFallback: string }> = {
  all: { Icon: IconTodo, labelKey: 'events.venueKind.all', labelFallback: 'Todo' },
  salas: { Icon: IconSalas, labelKey: 'events.venueKind.halls', labelFallback: 'Salas' },
  teatros: { Icon: IconTeatros, labelKey: 'events.venueKind.theaters', labelFallback: 'Teatros' },
  recintos: { Icon: IconRecintos, labelKey: 'events.venueKind.outdoors', labelFallback: 'Recintos' },
};

// ────────────────────────────────────────────────────────────────────────────

/** Shorten a long venue name for compact pills, keeping full name in aria-label. */
function shortenVenueName(name: string): string {
  const patterns: Array<[RegExp, string]> = [
    [/^Teatro del Soho.*$/i, 'Soho'],
    [/^Teatro Cervantes.*$/i, 'Cervantes'],
    [/^Teatro Echegaray.*$/i, 'Echegaray'],
    [/^Teatro Cánovas.*$/i, 'Cánovas'],
    [/^Auditorio Edgar Neville.*$/i, 'Edgar Neville'],
    [/^Auditorio Eduardo Ocón.*$/i, 'Eduardo Ocón'],
    [/^Auditorio Municipal .*Torres.*$/i, 'Cortijo de Torres'],
    [/^Sala Trinchera.*$/i, 'Trinchera'],
    [/^Sala París 15.*$/i, 'París 15'],
    [/^La Cochera Cabaret.*$/i, 'La Cochera'],
    [/^La Térmica.*$/i, 'La Térmica'],
    [/^Museo Picasso.*$/i, 'M. Picasso'],
    [/^Museo Thyssen.*$/i, 'M. Thyssen'],
    [/^Contenedor Cultural.*$/i, 'Contenedor UMA'],
  ];
  for (const [re, short] of patterns) if (re.test(name)) return short;
  if (name.length <= 22) return name;
  return name.replace(/^(Teatro|Sala|Auditorio|Museo|Centro)\s+/i, '').slice(0, 22);
}

// ────────────────────────────────────────────────────────────────────────────

export function VenueKindFilter({
  selectedVenueIds,
  onVenueIdsChange,
  priorityCities,
  dateFilters,
}: VenueKindFilterProps) {
  const { t } = useTranslation();
  const { data: venues = [], isLoading: venuesLoading, isError: venuesError } = useVenues();
  const { data: upcomingAgenda, isLoading: agendaLoading } = useUpcomingVenueAgenda(dateFilters);
  const isLoading = venuesLoading || agendaLoading;
  const isError = venuesError;
  const isMobile = useIsMobile();

  const [openKind, setOpenKind] = useState<Kind | null>(null);
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState<string[]>([]);

  const merged = useMemo(() => mergeVenues(venues), [venues]);

  const eligibleKindVenueIds = useMemo(() => {
    if (!openKind || openKind === 'all' || !upcomingAgenda) return [];
    const kinds = KIND_TO_KINDS[openKind];
    if (kinds === 'all') return [];
    return merged
      .filter((v) => v.id && upcomingAgenda.get(v.id)?.count && venueMatchesKinds(v, kinds))
      .map((v) => v.id!);
  }, [merged, openKind, upcomingAgenda]);

  // Look up selected venue objects for the pill row.
  const selectedVenues = useMemo(() => {
    if (selectedVenueIds.length === 0) return [];
    return selectedVenueIds
      .map((id) => merged.find((m) => m.id === id))
      .filter((v): v is MergedVenue => !!v);
  }, [merged, selectedVenueIds]);

  // Open picker: reset local state, prime draft with current selection.
  useEffect(() => {
    if (openKind) {
      setSearch('');
      setDraft(selectedVenueIds);
    }
  }, [openKind]); // eslint-disable-line react-hooks/exhaustive-deps

  // Filter by kind button — considers extraKinds so Teatro Romano appears in Teatros.
  const kindPreFiltered = useMemo(() => {
    if (!openKind) return [];
    const kinds = KIND_TO_KINDS[openKind];
    return kinds === 'all' ? merged : merged.filter((v) => venueMatchesKinds(v, kinds));
  }, [merged, openKind]);

  // Search filter (accent-insensitive) — applied on top of kind pre-filter.
  const filtered = useMemo(
    () => filterMerged(kindPreFiltered, { category: 'all', search, priorityCities }),
    [kindPreFiltered, search, priorityCities],
  );

  // Split capital / provincia. Both include catalog-only rows.
  const capitalItems = useMemo(
    () => filtered.filter((v) => v.zone === 'malaga-ciudad'),
    [filtered],
  );
  const provinciaItems = useMemo(
    () => filtered.filter((v) => v.zone !== 'malaga-ciudad'),
    [filtered],
  );

  // Group capital by category (Teatros y auditorios, Salas, etc.)
  const capitalGroups = useMemo(() => groupCapital(capitalItems), [capitalItems]);

  // Group provincia by city (Málaga capital always first is a no-op here).
  const provinciaByCity = useMemo(() => {
    const priority = (priorityCities ?? []).map(normalize).filter(Boolean);
    const buckets = new Map<string, MergedVenue[]>();
    for (const v of provinciaItems) {
      const arr = buckets.get(v.city) ?? [];
      arr.push(v);
      buckets.set(v.city, arr);
    }
    const cities = Array.from(buckets.keys()).sort((a, b) => {
      const ap = priority.some((p) => normalize(a).includes(p)) ? 0 : 1;
      const bp = priority.some((p) => normalize(b).includes(p)) ? 0 : 1;
      if (ap !== bp) return ap - bp;
      return a.localeCompare(b, 'es');
    });
    return cities.map((c) => ({
      key: c,
      label: c,
      items: (buckets.get(c) ?? []).sort((a, b) => {
        const aCount = upcomingAgenda?.get(a.id ?? '')?.count ?? 0;
        const bCount = upcomingAgenda?.get(b.id ?? '')?.count ?? 0;
        if (aCount !== bCount) return bCount - aCount;
        return a.name.localeCompare(b.name, 'es');
      }),

    }));
  }, [provinciaItems, priorityCities, upcomingAgenda]);

  const totalCount = filtered.length;
  const capitalCount = capitalItems.length;

  const toggleDraft = useCallback((id: string | null) => {
    if (!id) return;
    setDraft((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }, []);

  const handleApply = useCallback(() => {
    if (draft.length === 0 && openKind && openKind !== 'all') {
      // An empty category must not become an empty venue filter (= all events).
      if (eligibleKindVenueIds.length === 0) return;
      onVenueIdsChange(eligibleKindVenueIds);
    } else {
      onVenueIdsChange(draft);
    }
    setOpenKind(null);
  }, [draft, openKind, eligibleKindVenueIds, onVenueIdsChange]);

  const handleClearDraft = useCallback(() => setDraft([]), []);

  const handleRemoveOne = useCallback(
    (id: string) => onVenueIdsChange(selectedVenueIds.filter((x) => x !== id)),
    [selectedVenueIds, onVenueIdsChange],
  );

  const handleClearAll = useCallback(() => onVenueIdsChange([]), [onVenueIdsChange]);

  const currentKind = openKind;
  const highlight = search ? normalize(search) : '';

  const pickerTitle = openKind
    ? openKind === 'all'
      ? t('events.venuesTitle2', 'Recintos')
      : openKind === 'salas'
        ? t('events.venueKind.hallsTitle', 'Salas')
        : openKind === 'teatros'
          ? t('events.venueKind.theatersTitle', 'Teatros y auditorios')
          : t('events.venueKind.outdoorsTitle', 'Recintos y exteriores')
    : '';

  const applyLabel = (() => {
    if (draft.length === 1) return t('events.showOneVenue', 'Mostrar 1 recinto');
    if (draft.length > 1)
      return t('events.showNVenues', {
        count: draft.length,
        defaultValue: `Mostrar ${draft.length} recintos`,
      });
    // Empty draft → contextual "Mostrar all X"
    if (openKind === 'salas') return t('events.showAllHalls', 'Mostrar todas las salas');
    if (openKind === 'teatros') return t('events.showAllTheaters', 'Mostrar todos los teatros');
    if (openKind === 'recintos')
      return t('events.showAllOutdoors', 'Mostrar recintos y exteriores');
    return t('events.showAll', 'Mostrar todo');
  })();


  const body = (
    <div className="flex flex-col flex-1 min-h-0">
      {/* Search */}
      <div className="p-3 border-b shrink-0">
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder={t('events.venuesSearchPlaceholder2', 'Buscar recinto o ciudad')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8 pr-8 h-9 text-sm"
            autoFocus={!isMobile}
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 h-6 w-6 inline-flex items-center justify-center rounded hover:bg-accent"
              aria-label={t('common.clear', 'Limpiar')}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* List */}
      <ScrollArea className="flex-1 min-h-0 overscroll-contain [-webkit-overflow-scrolling:touch]">
        <div className="p-2 pb-4">
          {isLoading ? (
            <div className="flex items-center justify-center py-10">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : isError ? (
            <div className="py-8 text-center text-sm text-destructive">
              {t('errors.generic', 'Error al cargar')}
            </div>
          ) : totalCount === 0 ? (
            <div className="py-10 px-4 text-center">
              <p className="text-sm font-medium text-foreground">
                {t('events.venuesEmptyTitle', 'Sin recintos que coincidan')}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                {t('events.venuesEmptyHint2', 'Prueba otra búsqueda o cambia de categoría.')}
              </p>
            </div>
          ) : (
            <>
              {/* Málaga capital — full catalog visible, grouped by category */}
              {capitalCount > 0 && (
                <div>
                  <div className="sticky top-0 z-20 bg-popover/95 backdrop-blur-sm px-2 pt-1 pb-2 border-b mb-1.5">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-foreground">
                      <MapPin className="h-3 w-3 text-primary" />
                      {t('events.sectionCapital', 'Málaga capital')}
                      <span className="text-muted-foreground/70 font-normal normal-case">
                        · {capitalCount}
                      </span>
                    </div>
                  </div>
                  {capitalGroups.map((group, idx) => (
                    <SectionBlock
                      key={'cap-' + group.key}
                      label={group.label}
                      items={group.items}
                      selectedIds={draft}
                      agenda={upcomingAgenda}
                      onToggle={toggleDraft}
                      highlight={highlight}
                      className={idx > 0 ? 'mt-2.5' : ''}
                    />
                  ))}
                </div>
              )}

              {/* Provincia — secondary section, cities alphabetical */}
              {provinciaByCity.length > 0 && (
                <div className="mt-4 border-t pt-2.5">
                  <div className="px-2 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    {t('events.sectionProvincia', 'Provincia de Málaga')}
                    <span className="ml-1.5 text-muted-foreground/60 font-normal normal-case">
                      · {provinciaItems.length}
                    </span>
                  </div>
                  {provinciaByCity.map((section, idx) => (
                    <SectionBlock
                      key={'prov-' + section.key}
                      label={section.label}
                      items={section.items}
                      selectedIds={draft}
                      agenda={upcomingAgenda}
                      onToggle={toggleDraft}
                      highlight={highlight}
                      className={idx > 0 ? 'mt-2' : ''}
                    />
                  ))}
                </div>
              )}
            </>
          )}

        </div>
      </ScrollArea>

      {/* Sticky footer */}
      <div className="shrink-0 border-t p-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] flex items-center gap-2 bg-background/95 backdrop-blur-sm">
        <Button
          variant="ghost"
          size="sm"
          onClick={handleClearDraft}
          disabled={draft.length === 0}
          className="h-10 px-3 text-sm"
        >
          {t('common.clear', 'Limpiar')}
        </Button>
        <Button
          size="sm"
          onClick={handleApply}
          disabled={draft.length === 0 && openKind !== 'all' && eligibleKindVenueIds.length === 0}
          className="h-10 flex-1 text-sm font-semibold"
        >
          {applyLabel}
        </Button>
      </div>
    </div>
  );

  return (
    <div className="space-y-2">
      {/* Keep the venue categories readable without relying on icon recognition. */}
      <div
        className="grid grid-cols-4 gap-2"
        role="toolbar"
        aria-label={t('events.venuesTitle2', 'Recintos')}
      >
        {(['all', 'salas', 'teatros', 'recintos'] as Kind[]).map((k) => {
          const { Icon, labelKey, labelFallback } = KIND_META[k];
          const isActive = openKind === k;
          return (
            <KindButton
              key={k}
              label={t(labelKey, labelFallback)}
              Icon={Icon}
              active={isActive}
              onClick={() => setOpenKind(k)}
            />
          );
        })}
      </div>

      {/* Selected venues summary */}
      {selectedVenues.length > 0 && (
        <div className="flex items-center flex-wrap gap-1.5">
          {selectedVenues.length <= 3 ? (
            selectedVenues.map((v) => (
              <span
                key={v.id!}
                className="inline-flex items-center gap-1 pl-2.5 pr-1 py-1 rounded-full bg-primary/10 text-primary text-xs font-medium border border-primary/20 max-w-full"
                title={v.name}
              >
                <span className="truncate max-w-[180px]">{shortenVenueName(v.name)}</span>
                <button
                  type="button"
                  onClick={() => handleRemoveOne(v.id!)}
                  aria-label={t('common.clearOne', 'Quitar') + ' ' + v.name}
                  className="h-5 w-5 inline-flex items-center justify-center rounded-full hover:bg-primary/20 transition-colors"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))
          ) : (
            <>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-primary/10 text-primary text-xs font-medium border border-primary/20">
                {t('events.nVenuesSelected', {
                  count: selectedVenues.length,
                  defaultValue: `${selectedVenues.length} recintos seleccionados`,
                })}
              </span>
              <button
                type="button"
                onClick={() => setOpenKind('all')}
                className="text-xs text-primary underline-offset-2 hover:underline px-1.5 h-6"
              >
                {t('common.edit', 'Editar')}
              </button>
            </>
          )}
          {selectedVenues.length > 1 && (
            <button
              type="button"
              onClick={handleClearAll}
              className="text-xs text-muted-foreground hover:text-foreground underline-offset-2 hover:underline px-1.5 h-6"
            >
              {t('events.clearVenues', 'Limpiar recintos')}
            </button>
          )}
        </div>
      )}

      {isMobile ? (
        <Sheet open={openKind !== null} onOpenChange={(o) => !o && setOpenKind(null)}>
          <SheetContent
            side="bottom"
            className="h-[88vh] p-0 flex flex-col"
            onOpenAutoFocus={(e) => e.preventDefault()}
          >
            <SheetHeader className="p-4 pb-3 text-left border-b">
              <SheetTitle className="flex items-center gap-2 text-base">
                {currentKind && <PickerHeaderIcon kind={currentKind} />}
                {pickerTitle}
              </SheetTitle>
            </SheetHeader>
            {body}
          </SheetContent>
        </Sheet>
      ) : (
        <Popover open={openKind !== null} onOpenChange={(o) => !o && setOpenKind(null)}>
          <PopoverTrigger asChild>
            <span className="sr-only" aria-hidden />
          </PopoverTrigger>
          <PopoverContent
            className="w-[min(460px,calc(100vw-24px))] p-0 flex flex-col h-[560px] max-h-[var(--radix-popover-content-available-height)]"
            align="center"
            side="bottom"
            sideOffset={8}
            collisionPadding={16}
            onOpenAutoFocus={(e) => e.preventDefault()}
          >
            <div className="shrink-0 px-4 pt-3 pb-2 border-b flex items-center gap-2 text-sm font-semibold">
              {currentKind && <PickerHeaderIcon kind={currentKind} />}
              {pickerTitle}
            </div>
            {body}
          </PopoverContent>
        </Popover>
      )}
    </div>
  );
}

// ────────────────────────────────────────────────────────────────────────────

function PickerHeaderIcon({ kind }: { kind: Kind }) {
  const { Icon } = KIND_META[kind];
  return (
    <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-primary/10 text-primary">
      <Icon size={16} />
    </span>
  );
}

interface KindButtonProps {
  label: string;
  Icon: (p: IconProps) => JSX.Element;
  active: boolean;
  onClick: () => void;
}

function KindButton({ label, Icon, active, onClick }: KindButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={active}
      className={cn(
        'flex min-h-[72px] w-full flex-col items-center justify-center gap-1 rounded-2xl border px-1 py-2 transition-colors duration-150',
        'bg-primary/10 text-primary',
        'border-primary/25 hover:bg-primary/15 hover:border-primary/45',
        'active:scale-[0.98] motion-reduce:active:scale-100',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50',
        active && 'border-primary bg-primary/20 text-primary shadow-sm',
      )}


    >
      <Icon size={32} />
      <span className="max-w-full break-words text-center text-xs font-medium leading-tight">{label}</span>
    </button>
  );
}

interface SectionBlockProps {
  label: string;
  items: MergedVenue[];
  selectedIds: string[];
  agenda?: Map<string, { count: number; nextEventAt: string }>;
  onToggle: (id: string | null) => void;
  highlight: string;
  className?: string;
  subdued?: boolean;
}

function SectionBlock({
  label,
  items,
  selectedIds,
  agenda,
  onToggle,
  className,
  subdued,
}: SectionBlockProps) {
  return (
    <div className={className}>
      <div className="sticky top-0 z-10 bg-popover/95 backdrop-blur-sm px-2 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
        <MapPin className="h-3 w-3 opacity-60" />
        {label}
        <span className="text-muted-foreground/60 font-normal normal-case">
          · {items.length}
        </span>
      </div>
      <div className="space-y-0.5">
        {items.map((v) => (
          <VenueRow
            key={v.slug + (v.id ?? '')}
            venue={v}
            upcomingCount={agenda?.get(v.id ?? '')?.count ?? 0}
            agendaKnown={agenda !== undefined}
            selected={!!v.id && selectedIds.includes(v.id)}
            onToggle={() => onToggle(v.id)}
            subdued={subdued}
          />
        ))}
      </div>
    </div>
  );
}

interface VenueRowProps {
  venue: MergedVenue;
  upcomingCount: number;
  agendaKnown: boolean;
  selected: boolean;
  onToggle: () => void;
  subdued?: boolean;
}

function VenueRow({ venue, upcomingCount, agendaKnown, selected, onToggle, subdued }: VenueRowProps) {
  const { t } = useTranslation();
  const disabled = !venue.id || (agendaKnown && upcomingCount === 0);
  const statusLabel = !venue.id
    ? t('events.venueNoAgendaLong', 'Sin agenda disponible')
    : !agendaKnown
      ? t('events.venueAgendaUnavailable', 'No se pudo verificar la agenda')
      : upcomingCount > 0
        ? t('events.venueUpcomingCount', { count: upcomingCount, defaultValue: `${upcomingCount} próximos` })
        : t('events.venueNoUpcoming', 'Sin próximos eventos');
  return (
    <button
      type="button"
      onClick={disabled ? undefined : onToggle}
      disabled={disabled}
      aria-pressed={selected}
      aria-disabled={disabled}
      title={
        disabled
          ? `${venue.name} — ${statusLabel}`
          : venue.name
      }
      className={cn(
        'w-full flex items-center gap-2.5 px-2 py-2 rounded-md text-left transition-colors min-h-[42px]',
        !disabled && 'hover:bg-accent cursor-pointer',
        disabled && 'cursor-default',
        selected && 'bg-primary/10',
        subdued && 'opacity-70',
      )}
    >
      <span
        className={cn(
          'inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-all',
          selected
            ? 'bg-primary border-primary text-primary-foreground'
            : disabled
              ? 'border-dashed border-border/50 bg-transparent'
              : 'border-border/70 bg-background',
        )}
        aria-hidden
      >
        {selected && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
      </span>
      <div className="flex-1 min-w-0">
        <div
          className={cn(
            'text-sm truncate',
            selected && 'font-medium',
            disabled && 'text-muted-foreground',
          )}
        >
          {venue.name}
        </div>
        <div className="text-[11px] text-muted-foreground/80 truncate flex items-center gap-1.5">
          <span className="truncate">{venue.city}</span>
          {disabled ? (
            <span className="shrink-0 inline-flex items-center rounded-full border border-border/50 px-1.5 py-px text-[10px] text-muted-foreground/70">
              {statusLabel}
            </span>
          ) : (
            <span className="shrink-0 inline-flex items-center rounded-full bg-primary/10 text-primary px-1.5 py-px text-[10px] font-medium">
              {statusLabel}
            </span>
          )}
        </div>
      </div>
    </button>
  );
}


export default VenueKindFilter;
