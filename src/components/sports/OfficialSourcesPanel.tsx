import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ShieldCheck, RefreshCw } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { es, enUS, de, fr, it, pt, ja, zhCN, ru, ar, type Locale } from 'date-fns/locale';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useSportsOfficialSources } from '@/hooks/useSportsEntities';

const DATE_LOCALES: Record<string, Locale> = {
  es, en: enUS, de, fr, it, pt, ja, zh: zhCN, ru, ar,
};

interface OfficialSourcesPanelProps {
  showEmptyState?: boolean;
}

/**
 * Read-only official sports sources attribution panel, hosted inside the
 * dedicated `/sources` ("Fuentes y aviso legal") page.
 */
const OfficialSourcesPanel = ({ showEmptyState = false }: OfficialSourcesPanelProps) => {
  const { t, i18n } = useTranslation();
  const { data: sources = [], isLoading } = useSportsOfficialSources();
  const langKey = (i18n.language || 'es').split('-')[0].toLowerCase();
  const dateLocale = DATE_LOCALES[langKey] ?? es;

  const lastChecked = useMemo(() => {
    const dates = sources
      .map((s) => s.source_last_checked)
      .filter((d): d is string => Boolean(d))
      .map((d) => new Date(d).getTime());
    if (!dates.length) return null;
    return new Date(Math.max(...dates));
  }, [sources]);

  if (isLoading) {
    if (!showEmptyState) return null;
    return (
      <div role="status" aria-label={t('common.loading')} className="space-y-2">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-24 w-full rounded-xl" />
      </div>
    );
  }

  if (sources.length === 0) {
    if (!showEmptyState) return null;
    return (
      <Card className="border-border bg-card">
        <CardContent className="p-4 text-sm text-muted-foreground">
          {t(
            'sportsHome.sources.footnote',
            'Datos verificados a partir de fuentes públicas del Ayuntamiento de Málaga, la Junta de Andalucía y federaciones oficiales.',
          )}
        </CardContent>
      </Card>
    );
  }

  return (
    <section aria-label={t('sportsHome.sources.aria', 'Fuentes oficiales de datos deportivos')}>
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
        <h2 className="text-base font-semibold tracking-tight flex items-center gap-1.5">
          <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
          {t('sportsHome.sources.title', 'Fuentes oficiales')}
        </h2>
        {lastChecked && (
          <span className="text-xs text-muted-foreground flex items-center gap-1">
            <RefreshCw className="h-3 w-3" aria-hidden="true" />
            {t('sportsHome.sources.lastChecked', 'Última comprobación')}:{' '}
            {formatDistanceToNow(lastChecked, {
              addSuffix: true,
              locale: dateLocale,
            })}
          </span>
        )}
      </div>
      <Card className="border-border bg-card">
        <CardContent className="p-3">
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {sources.map((s) => (
              <li
                key={s.id}
                className="flex items-center gap-2 px-2.5 py-2 rounded-lg bg-muted/50"
              >
                <ShieldCheck
                  className="h-3.5 w-3.5 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <span className="text-[13px] font-medium truncate flex-1">{s.name}</span>
                {s.sport && (
                  <span className="text-[10px] uppercase tracking-wide text-muted-foreground shrink-0">
                    {s.sport}
                  </span>
                )}
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted-foreground mt-2.5 px-1 leading-relaxed">
            {t(
              'sportsHome.sources.footnote',
              'Datos verificados a partir de fuentes públicas del Ayuntamiento de Málaga, la Junta de Andalucía y federaciones oficiales.',
            )}
          </p>
        </CardContent>
      </Card>
    </section>
  );
};

export default OfficialSourcesPanel;
