# Entornos: local, staging y producción

| Entorno | Proyecto Supabase | Frontend | Para qué |
|---|---|---|---|
| **Producción** | `nfmrmndskkbiwlnaiztw` (`.env`, versionado) | `malagaevents.lovable.app` | Lo que ven los usuarios. Solo se cambia con PR fusionado en `main`. |
| **Staging** | `cvdmgkomakcuacwexiqq` (`malagaevents-staging`, Frankfurt, plan gratuito, organización «Trikel1's Org»). Claves en `.env.staging.local`, no versionado. | `npm run dev:staging` | Probar migraciones, Edge Functions, ingesta y cambios de datos antes de producción. |
| **Local** | `supabase start` (Docker) | `npm run dev` con `.env.local` | Pendiente de montar (Fase 0). |

> El proyecto de producción **no está en la cuenta de Supabase del equipo**: lo gestiona Lovable Cloud.
> Lovable sigue conectado a él, así que cualquier cambio de base de datos hecho desde Lovable se aplica en
> directo. Úsalo solo para prototipar interfaz. Pendiente: decidir si migrar producción a una cuenta propia.

## Deriva entre el repositorio y producción (detectada el 2026-12-02)

Al reconstruir staging desde cero aparecieron cambios hechos en producción fuera de las migraciones:

- **Villanueva de la Concepción** (INE 29902) se insertó a mano. Se añadió a la migración `20260713130835`.
- La migración `20260714105546` creaba alias de recintos que solo existían como datos de producción. Ahora
  ignora los recintos que no existen.
- **Tres tablas sin migración:** `sports_favorites`, `user_interest_preferences` y `event_image_quarantine`.
  Se reconstruyeron en `20261202120000` a partir de los tipos y del uso en el código. Hay que compararlas con
  producción cuando haya acceso directo.
- **Fallo latente en producción:** el trigger `trg_sports_venues_updated_at` escribe una columna que no existía.
  Se corrige en `20261202120100`.

Las migraciones ya aplicadas en producción no se vuelven a ejecutar, así que estas ediciones solo afectan a
bases de datos nuevas. Las dos migraciones de `20261202…` son idempotentes y seguras para producción.

## Protecciones

- `scripts/staging/guard.mjs` contiene la referencia de producción. `vite --mode staging`, `staging:deploy`
  y `staging:seed` **abortan** si la configuración de staging falta o apunta a producción. Sin esa
  protección, Vite caería en silencio sobre `.env` (producción) si no existe `.env.staging.local`.
- Todos los comandos del CLI usan `--remote=<STAGING_PROJECT_REF>` explícito. No se usa `supabase link`,
  así que nunca dependen del proyecto que haya quedado enlazado.
- `staging:seed` **solo lee** producción, con la clave pública. El RLS impide leer usuarios, favoritos,
  entradas o tokens. La configuración de fuentes solo se copia si defines `PROD_READ_SERVICE_ROLE_KEY`, y
  únicamente para una lista cerrada de tablas (`CONFIG_TABLES`).
- Tres migraciones antiguas (`20260818160429`, `20260818160659` y `20260818161334`) lanzaban una
  sincronización contra la URL de producción. Se neutralizaron: en producción ya se ejecutaron, y en staging
  o en local ya no llaman a producción.

## Crear staging (una vez)

1. **Crear el proyecto** en el dashboard de Supabase, por ejemplo `malagaevents-staging`, en la misma región
   que producción. El plan gratuito basta.
2. **Configurar el frontend y los scripts:**
   ```bash
   cp .env.staging.example .env.staging.local
   cp supabase/.env.functions.staging.example supabase/.env.functions.staging.local
   ```
   Rellena los dos archivos. Genera claves nuevas para `SYNC_SPORTS_KEY` y `SYNC_ADMIN_KEY` con
   `openssl rand -hex 32`; no reutilices las de producción.
3. **Iniciar sesión en el CLI** (una vez por equipo): `supabase login`.
4. **Ver qué migraciones se aplicarán:** `npm run staging:deploy -- db --dry-run`.
5. **Desplegar** base de datos, secretos y Edge Functions: `npm run staging:deploy`.
6. **Copiar datos públicos:** primero `npm run staging:seed -- --dry-run` y después
   `npm run staging:seed -- --reset`. La primera vez hace falta `--reset`: las migraciones crean municipios,
   recintos y fuentes con ids distintos a los de producción, y el reset los sustituye por los reales. Ojo:
   también vacía los favoritos y las entradas de prueba de staging.
7. **Auth**, en el dashboard de staging (Authentication → URL Configuration): añade
   `http://localhost:8080` y `http://127.0.0.1:8080` a las Redirect URLs.
8. **Usuario administrador:** regístrate en `npm run dev:staging` y, en el SQL Editor de **staging**:
   ```sql
   insert into public.user_roles (user_id, role)
   select id, 'admin' from auth.users where email = '<tu-email>';
   ```

## Uso diario

- Arrancar la app contra staging: `npm run dev:staging` (puerto 8080). En la app de Claude, la
  configuración `staging` de `.claude/launch.json` la abre en el navegador integrado.
- Desde un agente (sin terminal interactiva), los comandos que cambian staging necesitan
  `SUPABASE_YES=1` delante.
- Aplicar migraciones nuevas: `npm run staging:deploy -- db`.
- Desplegar solo funciones: `npm run staging:deploy -- functions`.
- Refrescar datos: `npm run staging:seed` (hace upsert por `id`, se puede repetir).

## Qué no se replica

- **Tareas `pg_cron`:** las de producción se crearon fuera de las migraciones y no están en git. En staging,
  la ingesta se lanza a mano desde `/admin`. Cuando se versionen, deberán leer la URL del proyecto desde
  Vault, no llevarla escrita en el código.
- **Usuarios, favoritos y entradas:** nunca se copian.
- **Archivos de Storage:** los buckets se crean con las migraciones, pero vacíos.
- **Secretos:** cada entorno tiene los suyos.
