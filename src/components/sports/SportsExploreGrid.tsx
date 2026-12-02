import { useTranslation } from 'react-i18next';
import { Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { SPORT_CATEGORY_CARDS, type SportImageKey } from '@/lib/sportsDisplay';

interface SportsExploreGridProps {
  selectedTile: SportImageKey | 'all';
  counts: Record<SportImageKey, number>;
  isLoading?: boolean;
  onSelect: (id: SportImageKey | 'all') => void;
}

export default function SportsExploreGrid({
  selectedTile,
  counts,
  isLoading = false,
  onSelect,
}: SportsExploreGridProps) {
  const { t } = useTranslation();

  return (
    <section aria-labelledby="sports-categories-title">
      <div className="home-section-header">
        <h2 id="sports-categories-title" className="home-section-title">
          {t('sportsHome.categoriesTitle', 'Explora por deporte')}
        </h2>
        {selectedTile !== 'all' && (
          <Button
            variant="ghost"
            className="home-section-action"
            onClick={() => onSelect('all')}
          >
            {t('sportsHome.clearCategory', 'Ver todos')}
          </Button>
        )}
      </div>

      <div
        className="sports-explore-track"
        role="group"
        aria-label={t('sportsHome.categoriesAria', 'Categorías deportivas')}
      >
        {SPORT_CATEGORY_CARDS.map((tile) => {
          const active = selectedTile === tile.id;
          const count = counts[tile.id] ?? 0;
          const label = t(tile.labelKey, tile.fallback);
          const countLabel = isLoading
            ? t('common.loading', 'Cargando…')
            : count > 0
            ? t('sportsHome.categoryCount', '{{count}} próximos', { count })
            : t('sportsHome.categoryEmpty', 'Sin próximos');

          return (
            <button
              key={tile.id}
              type="button"
              aria-pressed={active}
              aria-label={`${label}: ${countLabel}`}
              onClick={() => onSelect(active ? 'all' : tile.id)}
              className={cn(
                'sports-category-card group liquid-press',
                active && 'sports-category-card-active',
              )}
            >
              <img
                src={tile.image}
                alt=""
                width={1088}
                height={608}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transform-none"
              />
              <span className="sports-category-scrim" aria-hidden="true" />

              {active && (
                <span className="sports-category-check" aria-hidden="true">
                  <Check className="h-3.5 w-3.5" />
                </span>
              )}

              <span className="sports-category-meta">
                <span className="sports-category-name">{label}</span>
                <span className="sports-category-count">{countLabel}</span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}