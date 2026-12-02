-- 1. Restrict public.url_health_checks to admins only
REVOKE ALL ON public.url_health_checks FROM anon;
GRANT SELECT ON public.url_health_checks TO authenticated;
GRANT ALL ON public.url_health_checks TO service_role;

DROP POLICY IF EXISTS "URL health is publicly readable" ON public.url_health_checks;
DROP POLICY IF EXISTS "Admins can view URL health checks" ON public.url_health_checks;

CREATE POLICY "Admins can view URL health checks"
  ON public.url_health_checks
  FOR SELECT
  TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin')));

-- 2. Restrict public.sources_config to admins only
REVOKE ALL ON public.sources_config FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.sources_config TO authenticated;
GRANT ALL ON public.sources_config TO service_role;

DROP POLICY IF EXISTS "Sources config publicly readable" ON public.sources_config;
DROP POLICY IF EXISTS "Admins can manage sources config" ON public.sources_config;

CREATE POLICY "Admins can manage sources config"
  ON public.sources_config
  FOR ALL
  TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin')))
  WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));

-- 3. Remove unrestricted public read policy on private bucket event-images-ai
DROP POLICY IF EXISTS "Public read event AI images" ON storage.objects;