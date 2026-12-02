-- Reconstruye tres tablas que existen en producción pero nunca tuvieron migración
-- (Lovable las creó directamente en la base de datos). Detectado el 2026-12-02 al
-- crear staging. Columnas tomadas de src/integrations/supabase/types.ts y RLS
-- deducido del uso en el frontend.
--
-- Cada tabla solo se crea si NO existe: en producción este archivo no cambia nada
-- (ni la tabla ni sus políticas). Cuando tengamos acceso directo a producción,
-- comparar con su definición real y ajustar si difiere.

-- ── sports_favorites: favoritos deportivos por usuario (useSportsFavorites.ts) ──
DO $$
BEGIN
  IF to_regclass('public.sports_favorites') IS NULL THEN
    CREATE TABLE public.sports_favorites (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
      sports_event_id uuid NOT NULL REFERENCES public.sports_events(id) ON DELETE CASCADE,
      created_at timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT sports_favorites_user_event_unique UNIQUE (user_id, sports_event_id)
    );
    CREATE INDEX sports_favorites_user_idx ON public.sports_favorites (user_id);
    ALTER TABLE public.sports_favorites ENABLE ROW LEVEL SECURITY;

    CREATE POLICY "Users can view own sports favorites" ON public.sports_favorites
      FOR SELECT TO authenticated USING (auth.uid() = user_id);
    CREATE POLICY "Users can insert own sports favorites" ON public.sports_favorites
      FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
    CREATE POLICY "Users can delete own sports favorites" ON public.sports_favorites
      FOR DELETE TO authenticated USING (auth.uid() = user_id);
  END IF;
END $$;

-- ── user_interest_preferences: "Mis gustos", una fila por usuario (modules/interests/service.ts) ──
DO $$
BEGIN
  IF to_regclass('public.user_interest_preferences') IS NULL THEN
    CREATE TABLE public.user_interest_preferences (
      user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
      interest_ids text[] NOT NULL DEFAULT '{}',
      catalog_version integer NOT NULL DEFAULT 1,
      updated_at timestamptz NOT NULL DEFAULT now()
    );
    ALTER TABLE public.user_interest_preferences ENABLE ROW LEVEL SECURITY;

    CREATE POLICY "Users can view own interests" ON public.user_interest_preferences
      FOR SELECT TO authenticated USING (auth.uid() = user_id);
    CREATE POLICY "Users can insert own interests" ON public.user_interest_preferences
      FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
    CREATE POLICY "Users can update own interests" ON public.user_interest_preferences
      FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
    CREATE POLICY "Users can delete own interests" ON public.user_interest_preferences
      FOR DELETE TO authenticated USING (auth.uid() = user_id);
  END IF;
END $$;

-- ── event_image_quarantine: imágenes descartadas por la ingesta (solo servidor y admins) ──
DO $$
BEGIN
  IF to_regclass('public.event_image_quarantine') IS NULL THEN
    CREATE TABLE public.event_image_quarantine (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
      image_url text NOT NULL,
      reason text NOT NULL,
      shared_with integer,
      created_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE INDEX event_image_quarantine_event_idx ON public.event_image_quarantine (event_id);
    ALTER TABLE public.event_image_quarantine ENABLE ROW LEVEL SECURITY;

    -- Sin políticas para anon/authenticated: solo service_role (ingesta) escribe.
    CREATE POLICY "Admins can view image quarantine" ON public.event_image_quarantine
      FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::app_role));
  END IF;
END $$;
