import { useTranslation } from 'react-i18next';
import { Calendar, CalendarDays, MapPin, Sparkles, Tag, Trophy } from 'lucide-react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { SPORT_CATEGORY_CARDS, type SportImageKey } from '@/lib/sportsDisplay';

export type SportsTimeFilter = 'today' | 'weekend' | 'upcoming';

interface SportsStickyFiltersProps {
  timeFilter: SportsTimeFilter;
  onTimeChange: (value: SportsTimeFilter) => void;
  freeOnly: boolean;
  hasFreeEvents: boolean;
  onToggleFree: () => void;
  selectedMunicipality: string;
  municipalities: string[];
  onMunicipalityChange: (value: string) => void;
  selectedTile: SportImageKey | 'all';
  onTileChange: (value: SportImageKey | 'all') => void;
}

export default function SportsStickyFilters({
  timeFilter,
  onTimeChange,
  freeOnly,
  hasFreeEvents,
  onToggleFree,
  selectedMunicipality,
  municipalities,
  onMunicipalityChange,
  selectedTile,
  onTileChange,
}: SportsStickyFiltersProps) {
  const { t } = useTranslation();

  const timeChips: { key: SportsTimeFilter; label: string; icon: typeof Sparkles }[] = [
    { key: 'today', label: t('sportsHome.quick.today', 'Hoy'), icon: Sparkles },
    { key: 'weekend', label: t('home.quickActions.weekend', 'Este finde'), icon: Calendar },
    { key: 'upcoming', label: t('sportsHome.filters.upcoming', 'Próximos'), icon: CalendarDays },
  ];

  const chipBase =
    'inline-flex items-center justify-center gap-1 rounded-full min-h-11 px-2.5 sm:px-3 text-xs sm:text-sm font-semibold border transition-colors liquid-press whitespace-nowrap';
  const chipInactive = 'bg-sportsx-surface border-sportsx-line text-foreground hover:bg-sportsx-elevated';
  const chipActive = 'bg-sportsx-accent/15 border-sportsx-accent text-sportsx-accent';

  return (
    <nav
      aria-label={t('sportsHome.filters.aria', 'Filtros de deportes')}
      className="sports-sticky-bar"
    >
      <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
        {/* Piso 1: cuándo + gratis (en 1 fila en móvil estándar; envuelve en idiomas largos sin deslizar) */}
        <div className="flex flex-wrap items-center gap-1.5">
          {timeChips.map((chip) => {
            const active = timeFilter === chip.key;
            return (
              <button
                key={chip.key}
                type="button"
                aria-pressed={active}
                onClick={() => onTimeChange(chip.key)}
                className={cn(chipBase, active ? chipActive : chipInactive)}
              >
                <chip.icon className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" aria-hidden="true" />
                <span>{chip.label}</span>
              </button>
            );
          })}

          {hasFreeEvents && (
            <button
              type="button"
              aria-pressed={freeOnly}
              onClick={onToggleFree}
              className={cn(chipBase, freeOnly ? chipActive : chipInactive)}
            >
              <Tag className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" aria-hidden="true" />
              <span>{t('sports.filter.free', 'Gratis')}</span>
            </button>
          )}
        </div>

        {/* Piso 2: dónde + qué (dos columnas simétricas en móvil, en línea en escritorio) */}
        <div className="grid grid-cols-2 gap-2 lg:flex lg:items-center">
          <Select value={selectedMunicipality} onValueChange={onMunicipalityChange}>
            <SelectTrigger
              aria-label={t('sports.municipalitySelectAria', 'Seleccionar municipio')}
              className={cn(
                'w-full lg:w-auto lg:min-w-[164px] rounded-full min-h-11 h-11 px-3 text-xs sm:text-sm font-semibold gap-1.5',
                selectedMunicipality !== 'all' ? chipActive : chipInactive,
              )}
            >
              <MapPin className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 text-sportsx-accent" aria-hidden="true" />
              <span className="truncate">
                <SelectValue placeholder={t('sportsHome.filters.municipality', 'Municipio')} />
              </span>
            </SelectTrigger>
            <SelectContent className="bg-popover border-sportsx-line">
              <SelectItem value="all">{t('sportsHome.filters.allMunicipalities', 'Municipio: Todos')}</SelectItem>
              {municipalities.map((m) => (
                <SelectItem key={m} value={m}>{m}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={selectedTile} onValueChange={(v) => onTileChange(v as SportImageKey | 'all')}>
            <SelectTrigger
              aria-label={t('sportsHome.filters.sportAria', 'Seleccionar deporte')}
              className={cn(
                'w-full lg:w-auto lg:min-w-[156px] rounded-full min-h-11 h-11 px-3 text-xs sm:text-sm font-semibold gap-1.5',
                selectedTile !== 'all' ? chipActive : chipInactive,
              )}
            >
              <Trophy className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 text-sportsx-accent" aria-hidden="true" />
              <span className="truncate">
                <SelectValue placeholder={t('sportsHome.filters.sport', 'Deporte')} />
              </span>
            </SelectTrigger>
            <SelectContent className="bg-popover border-sportsx-line">
              <SelectItem value="all">{t('sportsHome.filters.allSports', 'Deporte: Todos')}</SelectItem>
              {SPORT_CATEGORY_CARDS.map((tile) => (
                <SelectItem key={tile.id} value={tile.id}>
                  {t(tile.labelKey, tile.fallback)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
    </nav>
  );
}