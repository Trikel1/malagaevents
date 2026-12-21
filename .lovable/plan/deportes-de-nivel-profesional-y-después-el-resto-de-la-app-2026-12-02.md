# Deportes de nivel profesional (y después el resto de la app)

El encargo es grande, así que se entrega por fases. Cada fase termina con capturas a 375 px y 1280 px, la lista de archivos cambiados y lo que queda pendiente. Paro para que lo revises antes de pasar a la siguiente. No se publica nada sin tu visto bueno.

## Fase 1 · Diseño visual de Deportes
1. «Explora por deporte» con tarjetas de foto (fútbol, baloncesto, acuáticos, atletismo, ciclismo, motor, raqueta, otros), degradado, nombre y número de eventos próximos. Carrusel deslizable en móvil y 4 columnas en escritorio. Al tocar una se filtra la lista y queda marcada como activa.
2. La foto del deporte sustituye al icono como ilustración principal en todas partes, con la etiqueta discreta «Imagen ilustrativa» cuando no hay imagen oficial.
3. Evento destacado arriba: imagen, local contra visitante cuando conste, competición, fecha y hora, recinto, «Cómo llegar» y «Añadir al calendario».
4. Chips fijos al hacer scroll: Hoy · Este finde · Próximos · Gratis (solo si hay datos de precio) · Municipio · Deporte.
5. Las fuentes salen de la parte de arriba y del cuerpo de la página. Pasan a un enlace discreto «Fuentes y aviso legal» en el pie, que abre una página aparte (/sources). Ese enlace también va en el pie global de la app, y la página se traduce a todos los idiomas.
6. Esqueletos de carga con la forma real de las tarjetas, transiciones suaves al filtrar y estados vacíos con una alternativa («No hay partidos hoy · Ver este finde»).

## Fase 2 · Inventario y cobertura real
1. Inventario de cada fuente registrada: eventos aportados en los próximos 60 días, y cuáles fallan o llegan vacías. Arreglo las que fallen.
2. Primero te enseño el inventario y espero tu OK. Solo después se añaden fuentes oficiales nuevas que publiquen un calendario de verdad y lo permitan (Málaga CF, Unicaja, Instituto Municipal del Deporte, Diputación, clubes, ayuntamientos). Si una no se puede leer, te lo digo en lugar de rellenar.
3. Cada evento guarda deporte, competición, equipos, fecha y hora, recinto enlazado, municipio, precio o gratis si consta, enlace oficial e imagen solo si es oficial.
4. Se usa la sincronización programada que ya existe, con la deduplicación por evento real. La deduplicación actual (`sportsDedupe.ts`) no se cambia; solo se amplía si hace falta, con pruebas.
5. Antes y después por deporte y municipio, y 5 ejemplos reales con su enlace de origen para que los verifiques.

## Fase 3 · Interactividad y fichas
1. Vista de calendario semanal/mensual en Deportes con puntos de color por deporte; al tocar un día se ven sus eventos.
2. Corazón de favorito en cada tarjeta y sección «Mis equipos y deportes» arriba cuando haya favoritos.
3. Ficha del evento: cabecera con imagen, equipos, competición, cuenta atrás si faltan menos de 7 días, mapa, «Cómo llegar», «Entradas», compartir y añadir a Google/Apple Calendar.
4. Recintos deportivos con foto, dirección, deportes que acoge y su propia agenda.
5. Búsqueda que ignora tildes y entiende alias: «unicaja», «malaga cf», «carrera», «padel», «rosaleda».
6. Al volver de una ficha se mantienen filtros, municipio, búsqueda y posición.

## Fase 4 · Inicio, Eventos, Calendario y Recintos
El mismo lenguaje visual (tarjetas con imagen, chips fijos, esqueletos, estados vacíos), las fuentes solo en «Fuentes y aviso legal», imágenes con espacio reservado para que la página no salte, y una primera pantalla rápida en el móvil.

## Cierre
Recorrido completo en el móvil: buscar → filtrar → abrir ficha → favorito → volver, arreglando todo lo que no fluya.

## Reglas que se mantienen
- Solo datos reales de fuentes oficiales; nunca eventos, horarios, precios ni imágenes inventados.
- Horas siempre en Europe/Madrid; un partido = una sola tarjeta.
- El selector Eventos/Deportes no se desmonta ni parpadea; los cines siguen siendo un tipo de recinto propio.
- Todo texto nuevo traducido a todos los idiomas de la app.
- Táctil de al menos 44 px, contraste AA, teclado y lector de pantalla.
- No se borran ni debilitan pruebas.

## Detalles técnicos
- Fase 1: `SportsContent`, `SportsHomeCard`, `SportEventCard`, `SportsAgenda`, `OfficialSourcesPanel` (movido a una ruta nueva `/sources`), `sportsDisplay.ts` para mapear disciplina → foto de `src/assets/sports`. Sticky con `position: sticky` bajo la cabecera, carrusel con `scroll-snap-type: x mandatory`.
- Fase 2: adaptadores existentes en `supabase/functions/_shared/sports-sync/` (ICS/JSON/HTML + robots), registro de fuentes y `upsert.ts`; respeta la identidad canónica de AGENTS.md. Es la única fase que toca backend y funciones; lo hago solo tras tu aprobación de esa fase.
- Fase 3: `useSportsFavorites`, export ICS existente, Leaflet ya usado en la app, búsqueda sin tildes en el cliente con `String.normalize('NFD')` + tabla de alias, sin cambios en la base de datos; estado de filtros y scroll en la URL / `sessionStorage`.
- Pruebas: vitest para filtros, búsqueda con alias, deduplicación y favoritos; e2e para el recorrido móvil completo y la conservación del contexto al volver.
- Coste: cada fase es un bloque de trabajo considerable; la Fase 2 depende de qué fuentes externas sean realmente legibles.
