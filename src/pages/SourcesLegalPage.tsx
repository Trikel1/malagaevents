import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Building2, Scale, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import OfficialSourcesPanel from '@/components/sports/OfficialSourcesPanel';
import SEO from '@/components/common/SEO';

export default function SourcesLegalPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  const handleBack = () => {
    if (window.history.length > 1) navigate(-1);
    else navigate('/');
  };

  return (
    <main className="mx-auto max-w-[860px] px-4 sm:px-6 pt-5 pb-12 space-y-8">
      <SEO
        title={`${t('sourcesPage.title', 'Fuentes y aviso legal')} | Málaga Connect`}
        description={t(
          'sourcesPage.subtitle',
          'Origen de los datos públicos, atribución institucional y condiciones de uso de Málaga Connect.',
        )}
        path="/sources"
      />

      <header className="space-y-4">
        <Button
          type="button"
          variant="ghost"
          onClick={handleBack}
          className="min-h-11 -ms-3 gap-2 text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
          <span>{t('common.back', 'Volver')}</span>
        </Button>

        <div className="space-y-2">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            {t('sourcesPage.title', 'Fuentes y aviso legal')}
          </h1>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            {t(
              'sourcesPage.subtitle',
              'Origen de los datos públicos, atribución institucional y condiciones de uso de Málaga Connect.',
            )}
          </p>
        </div>
      </header>

      <section aria-labelledby="sources-sports-heading" className="space-y-3">
        <h2 id="sources-sports-heading" className="sr-only">
          {t('sportsHome.sources.title', 'Fuentes oficiales')}
        </h2>
        <OfficialSourcesPanel showEmptyState />
      </section>

      <section aria-labelledby="sources-culture-heading" className="space-y-3">
        <h2 id="sources-culture-heading" className="text-base font-semibold tracking-tight flex items-center gap-2">
          <Building2 className="h-4 w-4 text-primary" aria-hidden="true" />
          {t('sourcesPage.publicDataTitle', 'Agendas culturales y datos abiertos')}
        </h2>
        <Card className="border-border bg-card">
          <CardContent className="p-4 space-y-2 text-sm text-muted-foreground leading-relaxed">
            <p>
              {t(
                'sourcesPage.publicDataBody',
                'La información cultural, deportiva y de farmacias procede exclusivamente de portales de datos abiertos, agendas municipales de Málaga y su provincia, teatros, salas, clubes y federaciones oficiales.',
              )}
            </p>
            <p>
              {t(
                'sourcesPage.illustrativeNote',
                'Cuando un evento no dispone de cartel oficial verificado en alta resolución, se muestra una fotografía ilustrativa de la disciplina o categoría debidamente etiquetada.',
              )}
            </p>
          </CardContent>
        </Card>
      </section>

      <section aria-labelledby="sources-legal-heading" className="space-y-3">
        <h2 id="sources-legal-heading" className="text-base font-semibold tracking-tight flex items-center gap-2">
          <Scale className="h-4 w-4 text-primary" aria-hidden="true" />
          {t('sourcesPage.legalTitle', 'Aviso legal y responsabilidad')}
        </h2>
        <Card className="border-border bg-card">
          <CardContent className="p-4 space-y-3 text-sm text-muted-foreground leading-relaxed">
            <p>
              {t(
                'sourcesPage.legalAccuracy',
                'Málaga Connect ofrece esta agenda con carácter meramente informativo. Los horarios, recintos, precios y aforos pueden sufrir cambios de última hora por parte de los organizadores oficiales.',
              )}
            </p>
            <p>
              {t(
                'sourcesPage.legalRights',
                'Las marcas, nombres comerciales, carteles y enlaces externos pertenecen a sus respectivos titulares y se muestran únicamente con fines informativos y de atribución.',
              )}
            </p>
            <p className="flex items-start gap-2 pt-1 text-xs text-muted-foreground/90">
              <ShieldCheck className="h-4 w-4 text-primary shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                {t(
                  'sourcesPage.legalTimezone',
                  'Todas las fechas y horas se muestran en horario oficial de España peninsular (Europe/Madrid).',
                )}
              </span>
            </p>
          </CardContent>
        </Card>
      </section>
    </main>
  );
}