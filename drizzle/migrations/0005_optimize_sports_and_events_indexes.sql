CREATE INDEX IF NOT EXISTS idx_sports_events_active_schedule
  ON public.sports_events (start_date, start_datetime)
  WHERE status = 'scheduled' AND is_in_malaga_province = true;

CREATE INDEX IF NOT EXISTS idx_events_published_start_at
  ON public.events (start_at)
  WHERE status = 'published';

DROP INDEX IF EXISTS public.idx_sports_events_cat_start;
DROP INDEX IF EXISTS public.idx_sports_events_category_start;
DROP INDEX IF EXISTS public.idx_sports_events_start;