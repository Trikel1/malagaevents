# Entornos: local, staging y producción

| Entorno | Proyecto Supabase | Frontend | Para qué |
|---|---|---|---|
| **Producción** | `nfmrmndskkbiwlnaiztw` (`.env`, versionado) | `malagaevents.lovable.app` | Lo que ven los usuarios. Solo se cambia con PR fusionado en `main`. |
| **Staging** | Proyecto propio (`.env.staging.local`, no versionado) | `npm run dev:staging` | Probar migraciones, Edge Functions, ingesta y cambios de datos antes de producción. |
| **Local** | `supabase start` (Docker) | `npm run dev` con `.env.local` | Pendiente de montar (Fase 0). |

> Lovable sigue conectado a la base de datos de **producción**: cualquier cambio de base de datos hecho desde
> Lovable se aplica en directo. Úsalo solo para prototipar interfaz.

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
6. **Copiar datos públicos:** primero `npm run staging:seed -- --dry-run` y después `npm run staging:seed`.
7. **Auth**, en el dashboard de staging (Authentication → URL Configuration): añade
   `http://localhost:8080` y `http://127.0.0.1:8080` a las Redirect URLs.
8. **Usuario administrador:** regístrate en `npm run dev:staging` y, en el SQL Editor de **staging**:
   ```sql
   insert into public.user_roles (user_id, role)
   select id, 'admin' from auth.users where email = '<tu-email>';
   ```

## Uso diario

- Arrancar la app contra staging: `npm run dev:staging` (puerto 8080).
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
