# Flujo de trabajo: Lovable, Codex y Claude

Todo cambio llega a `main` por pull request, con el QA en verde y, si toca base de datos o funciones, probado antes en staging.

## Quién hace qué

| Herramienta | Para qué | No toca | Rama |
| --- | --- | --- | --- |
| Lovable | Diseño visual, pantallas, maquetación móvil y escritorio, textos de interfaz | Migraciones, Edge Functions, datos de producción | `lovable/<tema>` |
| Codex | Tareas de código acotadas: tests, refactors, rendimiento, CI, bugs con reproducción clara | Arquitectura y fuentes nuevas sin plan aprobado | `codex/<tema>` |
| Claude | Plan y arquitectura, ingesta y fuentes, migraciones en staging, capa LLM, revisión de PR | Retoques visuales | `claude/<tema>` |

## Pasos

1. Una rama por tarea y por herramienta, creada desde `main` actualizado.
2. Lovable sincroniza en los dos sentidos solo la rama activa de su selector. Cámbiala a `lovable/<tema>` antes de cada tarea de diseño. No hagas push a esa rama desde otra herramienta mientras Lovable la use.
3. PR pequeño, con la plantilla: qué cambia, qué no cambia, cómo comprobarlo.
4. CI «Málaga Connect QA» (`npm run qa`) en verde. Sin verde no hay merge.
5. Migraciones y Edge Functions: primero `npm run staging:deploy` y prueba en staging.
6. Revisión cruzada: Claude revisa los PR de Lovable y Codex; Codex puede revisar los de Claude.
7. Al cerrar una fase, actualizar `roadmap.md`.

## Reglas que no cambian

- Solo datos reales de fuentes oficiales; nada inventado.
- Horas en Europe/Madrid; un partido es una sola tarjeta.
- Todo texto nuevo, traducido a todos los idiomas de la app.
- No se borran ni debilitan pruebas.
