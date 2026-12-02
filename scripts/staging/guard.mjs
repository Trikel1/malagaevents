// Protecciones compartidas para que nada de staging pueda apuntar a producción.
// Lo usan vite.config.ts (modo staging), deploy.sh y seed-from-prod.ts.

/** Proyecto Supabase de producción (el que usa la web publicada y Lovable). */
export const PROD_PROJECT_REF = 'nfmrmndskkbiwlnaiztw';

const refFromUrl = (url) => {
  try {
    return new URL(url).hostname.split('.')[0];
  } catch {
    return '';
  }
};

/**
 * Lanza un error si la configuración de staging falta o apunta a producción.
 * @param {{ url?: string, projectRef?: string, label?: string }} target
 */
export function assertNotProduction({ url, projectRef, label = 'staging' }) {
  if (!url) {
    throw new Error(`[${label}] Falta VITE_SUPABASE_URL. Copia .env.staging.example a .env.staging.local y rellénalo.`);
  }
  const urlRef = refFromUrl(url);
  if (!urlRef) {
    throw new Error(`[${label}] VITE_SUPABASE_URL no es una URL válida.`);
  }
  if (urlRef === PROD_PROJECT_REF || projectRef === PROD_PROJECT_REF) {
    throw new Error(`[${label}] ABORTADO: la configuración apunta al proyecto de PRODUCCIÓN (${PROD_PROJECT_REF}).`);
  }
  if (projectRef && projectRef !== urlRef) {
    throw new Error(`[${label}] STAGING_PROJECT_REF (${projectRef}) no coincide con VITE_SUPABASE_URL (${urlRef}).`);
  }
  return urlRef;
}
