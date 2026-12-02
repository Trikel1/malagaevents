-- La migración 20260226045622 creó el trigger trg_sports_venues_updated_at
-- (BEFORE UPDATE → public.set_updated_at()), pero sports_venues nunca tuvo la
-- columna updated_at. Resultado: cualquier UPDATE sobre la tabla falla con
-- 'record "new" has no field "updated_at"', también en producción.
-- Hoy ningún código la actualiza, así que el fallo estaba latente.
-- Detectado el 2026-12-02 al copiar datos a staging. Cambio aditivo e idempotente.
ALTER TABLE public.sports_venues
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
