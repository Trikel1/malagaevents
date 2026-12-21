# CLAUDE.md

Lee primero `AGENTS.md` (reglas de arquitectura) y `docs/flujo-de-trabajo.md` (cómo colaboran Lovable, Codex y Claude). Este archivo solo añade lo específico de Claude.

## Papel de Claude en este repo

- Plan y arquitectura, ingesta y fuentes de datos, migraciones y Edge Functions (siempre primero en staging), capa LLM y revisión de los PR de Lovable y Codex.
- Los retoques visuales los hace Lovable; las tareas de código acotadas (tests, refactors, rendimiento, CI), Codex.

## Reglas

- Trabaja en una rama `claude/<tema>`; nunca en `main` ni en la rama que tenga activa Lovable.
- Antes de dar algo por terminado: `npm run qa` en verde. Tras un fallo, repite solo lo que falló.
- Migraciones y funciones: `npm run staging:deploy` y prueba en staging antes de proponerlas para producción. Lee `docs/entornos.md`.
- Producción vive en Lovable Cloud: ningún cambio de esquema fuera de una migración versionada.
- Solo datos reales de fuentes propias (scraping, APIs, BD). El modelo de lenguaje transforma texto, nunca inventa eventos, horas, precios ni imágenes.
- Horas siempre en Europe/Madrid. Todo texto nuevo, traducido a todos los idiomas de `src/i18n/locales`.
- No borres ni debilites pruebas.
- Responde y documenta en español.
