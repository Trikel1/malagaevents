# Cobertura de adaptadores de ingesta

Inventario del registro `supabase/functions/_shared/ingestion/adapters.ts`. La columna indica pruebas existentes específicas del adaptador o de sus funciones; no implica que todas comprueben todos los requisitos de fecha y hora. Los archivos bajo `adapters/` son pruebas Deno y no están incluidos en el Vitest de `npm run qa`. El barrido genérico `adapters/coverage-report.test.ts` ejecuta adaptadores en vivo, pero no sustituye pruebas con fixtures.

| Adaptador | Archivo de prueba |
| --- | --- |
| ayto-malaga | Ninguno específico; véase limitación abajo |
| ayto-malaga-csv | `src/test/ayto-malaga-csv-adapter.test.ts`, `src/test/legacy-cultural-ingestion-dates.test.ts` |
| malaga-open-data-csv | `supabase/functions/_shared/adapters/malaga-open-data-csv.test.ts` |
| teatro-cervantes | `supabase/functions/_shared/adapters/teatro-cervantes.test.ts` |
| teatro-soho | `supabase/functions/_shared/adapters/teatro-soho.test.ts` |
| teatro-canovas | `supabase/functions/_shared/adapters/teatro-canovas.test.ts` |
| la-termica | `supabase/functions/_shared/adapters/la-termica.test.ts` |
| mva | `supabase/functions/_shared/adapters/mva.test.ts` |
| museo-picasso | `supabase/functions/_shared/adapters/museo-picasso.test.ts` |
| museo-thyssen | `supabase/functions/_shared/adapters/museo-thyssen.test.ts` |
| sala-trinchera | `supabase/functions/_shared/adapters/sala-trinchera.test.ts` |
| sala-paris-15 | `supabase/functions/_shared/adapters/sala-paris-15.test.ts` |
| la-cochera-cabaret | `supabase/functions/_shared/adapters/la-cochera-cabaret.test.ts` |
| contenedor-cultural-uma | `supabase/functions/_shared/adapters/contenedor-cultural-uma.test.ts` |
| cine-albeniz | `supabase/functions/_shared/adapters/cine-albeniz.test.ts` |
| diputacion-malaga | `src/test/malaga-es-adapters.test.ts` |
| culturama | `src/test/malaga-es-adapters.test.ts` |
| junta-andalucia-cultura | `src/test/junta-visit-adapters.test.ts` |
| visit-costa-del-sol | `src/test/junta-visit-adapters.test.ts` |
| axarquia-costa-del-sol | `src/test/comarcas-adapters.test.ts` |
| serrania-de-ronda | `src/test/comarcas-adapters.test.ts` |
| fycma | `src/test/fycma-adapter-time.test.ts` |
| entradas-fuengirola | Ninguno específico; `src/test/wp-cpt-secutix-adapters.test.ts` prueba el parser compartido |
| marbella-congresos | `src/test/congress-adapters.test.ts` (parser) |
| eventos-uma | `src/test/congress-adapters.test.ts` (parser) |
| palacio-congresos-torremolinos | `src/test/congress-adapters.test.ts` (parser) |

## Limitaciones para nuevos fixtures

- **ayto-malaga**: el adaptador consume la respuesta de Firecrawl y después la del extractor de IA. No hay claves `FIRECRAWL_API_KEY` ni `LOVABLE_API_KEY` disponibles para obtener esas respuestas reales y reproducir un evento; no se ha fabricado una respuesta. El barrido genérico no demuestra extracción de eventos.
- **entradas-fuengirola**: `robots.txt` permite `/list/events`. La descarga del listado devolvió HTTP 200, pero contenía un producto de tipo servicio y ningún evento que pudiera procesar `parseSecutixList` (cero resultados). No permite construir una prueba real de título, fecha, hora y recinto. Hay una muestra histórica recortada en el test del parser, pero no una descarga íntegra verificable que cumpla el requisito de fixture.
