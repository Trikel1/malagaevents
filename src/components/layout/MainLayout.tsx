import { Link, Outlet, useLocation } from 'react-router-dom';
import { useEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useAppMode } from '@/contexts/AppModeContext';
import { cn } from '@/lib/utils';

import BottomNav from './BottomNav';
import homeStyles from '@/components/home/HomeEditorial.module.css';
import LiquidGlassBackdrop from './LiquidGlassBackdrop';

const routeKeyFromPath = (pathname: string): string => {
  if (pathname === '/' || pathname === '') return 'home';
  const seg = pathname.split('/').filter(Boolean)[0] ?? 'home';
  return seg;
};

const MainLayout = () => {
  const { appMode } = useAppMode();
  const { t } = useTranslation();
  const location = useLocation();
  const routeKey = useMemo(() => routeKeyFromPath(location.pathname), [location.pathname]);

  /**
   * Routes that belong to the (independent) Deportes module. Shared routes
   * such as /map, /calendar or /pharmacies keep the global theme untouched.
   */
  const SPORTS_ROUTES = ['home', 'events', 'venues', 'calendar', 'profile'];
  // `/sports` always belongs to Deportes, even on a first visit where the
  // persisted mode is still `eventos` (otherwise the dark hero never loads and
  // its light-on-dark text renders white on white).
  const isSportsSection =
    routeKey === 'sports' || (appMode === 'deportes' && SPORTS_ROUTES.includes(routeKey));

  // Both Home modes share the editorial layout; Deportes keeps its own palette
  // through `.sports-theme` (see the overrides in HomeEditorial.module.css).
  const isEditorialHome = routeKey === 'home' || routeKey === 'sports';

  // Route-change focus management: move focus to the top of the new page so
  // screen-reader and keyboard users are not left at the bottom nav. Skipped on
  // first paint (never steal focus on entry) and while a dialog is open.
  const contentRef = useRef<HTMLDivElement>(null);
  const firstRenderRef = useRef(true);
  useEffect(() => {
    if (firstRenderRef.current) {
      firstRenderRef.current = false;
      return;
    }
    if (document.querySelector('[role="dialog"],[role="alertdialog"]')) return;
    contentRef.current?.focus({ preventScroll: true });
  }, [location.pathname]);

  return (
    <div
      className={cn(
        'min-h-screen relative',
        isSportsSection ? 'sports-theme bg-background' : 'bg-background',
        (isEditorialHome || (isSportsSection && routeKey === 'events')) && homeStyles.scope,
      )}
      data-mode={appMode}
      data-route={routeKey}
    >
      <a href="#contenido-principal" className="skip-to-content">
        {t('a11y.skipToContent', 'Ir al contenido principal')}
      </a>

      <LiquidGlassBackdrop />
      {/* Pages render their own <main>; this wrapper must not create a second
          main landmark. */}
      <div
        id="contenido-principal"
        ref={contentRef}
        tabIndex={-1}
        className="relative z-[1] outline-none"
        style={{
          paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 104px)',
        }}
      >
        <div
          key={routeKey === 'home' || routeKey === 'sports' ? 'home-modes' : routeKey}
          className="liquid-page-shell"
          style={{ animationFillMode: 'backwards' }}
        >
          <Outlet />
          {routeKey !== 'map' && (
            <footer className="app-global-footer">
              <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-4 text-xs text-muted-foreground">
                <span dir="ltr" translate="no">Málaga Connect</span>
                {routeKey !== 'sources' && (
                  <Link
                    to="/sources"
                    className="inline-flex items-center min-h-11 px-2 -mx-2 rounded-lg text-muted-foreground hover:text-foreground underline-offset-4 hover:underline transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {t('footer.sourcesAndLegal', 'Fuentes y aviso legal')}
                  </Link>
                )}
              </div>
            </footer>
          )}
        </div>
      </div>
      <BottomNav />
    </div>
  );
};

export default MainLayout;
