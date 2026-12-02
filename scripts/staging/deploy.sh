#!/usr/bin/env bash
# Despliega base de datos, Edge Functions y secretos al proyecto Supabase de STAGING.
#
# Uso:  npm run staging:deploy [-- db|functions|secrets|all]   (por defecto: all)
#       npm run staging:deploy -- db --dry-run                   (solo muestra las migraciones pendientes)
#
# Cada comando usa --remote=<STAGING_PROJECT_REF> de forma explícita: nunca depende del
# proyecto "enlazado" con `supabase link`, que podría ser producción.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"

ENV_FILE=".env.staging.local"
FN_ENV_FILE="supabase/.env.functions.staging.local"
STEP="${1:-all}"
DRY_RUN="${2:-}"

if [[ ! -f "$ENV_FILE" ]]; then
  echo "Falta $ENV_FILE. Copia .env.staging.example y rellénalo con los datos de staging." >&2
  exit 1
fi
set -a
# shellcheck disable=SC1090
source "$ENV_FILE"
set +a

: "${STAGING_PROJECT_REF:?Define STAGING_PROJECT_REF en $ENV_FILE}"

# Misma protección que Vite y el seed: aborta si algo apunta a producción.
node --input-type=module -e "
  import { assertNotProduction } from './scripts/staging/guard.mjs';
  assertNotProduction({ url: process.env.VITE_SUPABASE_URL, projectRef: process.env.STAGING_PROJECT_REF, label: 'staging:deploy' });
"

REMOTE="--remote=${STAGING_PROJECT_REF}"
echo "▶ Destino: proyecto de STAGING ${STAGING_PROJECT_REF}"

deploy_db() {
  echo "▶ Migraciones de base de datos"
  local args=(db push "$REMOTE")
  [[ -n "${STAGING_DB_PASSWORD:-}" ]] && args+=(--password "$STAGING_DB_PASSWORD")
  if [[ "$DRY_RUN" == "--dry-run" ]]; then
    supabase "${args[@]}" --dry-run
  else
    supabase "${args[@]}"
  fi
}

deploy_secrets() {
  if [[ ! -f "$FN_ENV_FILE" ]]; then
    echo "⚠ No existe $FN_ENV_FILE: se omiten los secretos de las Edge Functions." >&2
    echo "  Copia supabase/.env.functions.staging.example para configurarlos." >&2
    return 0
  fi
  echo "▶ Secretos de Edge Functions"
  supabase secrets set "$REMOTE" --env-file "$FN_ENV_FILE"
}

deploy_functions() {
  echo "▶ Edge Functions (verify_jwt según supabase/config.toml)"
  supabase functions deploy "$REMOTE" --use-api
}

case "$STEP" in
  db) deploy_db ;;
  secrets) deploy_secrets ;;
  functions) deploy_functions ;;
  all)
    deploy_db
    deploy_secrets
    deploy_functions
    ;;
  *)
    echo "Paso desconocido: $STEP (usa db, functions, secrets o all)" >&2
    exit 1
    ;;
esac

echo "✔ Staging actualizado (${STEP})."
