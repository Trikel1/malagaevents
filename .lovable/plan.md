# Repaso completo de Deportes (Inicio, Eventos, Calendario, Recintos, Perfil)

## Qué está fallando hoy (comprobado)
- **Eventos vacío**: la pestaña Eventos en modo Deportes lee solo "entidades verificadas" y ahora mismo hay 0 próximas. Los partidos reales (los que sí salen en Inicio) están en otra lista que esta pestaña no usa.
- **Calendario y Perfil en azul**: el tema verde de Deportes solo se aplica a Inicio, Eventos y Recintos; Calendario y Perfil se quedan con los colores de la parte cultural.
- **Recintos sin fotos**: hay 10 recintos deportivos y ninguno tiene imagen guardada.

## 1. Eventos deportivos (prioridad máxima)
- Usar los mismos partidos y eventos que ya aparecen en Inicio de Deportes, con la limpieza de duplicados existente.
- Diseño calcado al de Eventos culturales, pero solo con datos deportivos (sin mezclarlos):
  - Cabecera con buscador y fila de filtros: **Hoy / Este finde / Próximos / Gratis**, **Municipio**, **Deporte** y **Recinto**, con el mismo patrón "Mostrar / Limpiar".
  - Rejilla de 2 columnas en móvil y más en escritorio, con las tarjetas de evento deportivas, agrupadas por fecha.
  - Estado vacío útil: nunca una pantalla en blanco; ofrece "Ver este finde" / "Ver próximos" / "Quitar filtros".
- Los "eventos verificados" y "calendarios pendientes" se mantienen al final de la página, como pediste antes.

## 2. Calendario en verde
- Aplicar el tema verde de Deportes al Calendario cuando estás en modo Deportes: fondo, día seleccionado, puntos de eventos, botones y filtros. En modo Eventos sigue igual.

## 3. Perfil en verde
- Igual que el Calendario: en modo Deportes, el Perfil usa la gama verde/blanca. Los favoritos deportivos ya se separan por modo; no cambia la lógica.

## 4. Recintos con fotos
- Cada recinto tendrá una foto en la tarjeta (formato panorámico), con el nombre, municipio y deportes encima.
- Fotos: imágenes generadas, cada una con la etiqueta "Imagen ilustrativa" (no son fotos reales del recinto). Se guardan en la propia app y se enlazan a cada recinto; los recintos nuevos sin foto usan la imagen de su deporte principal.
- Tarjeta más visual: buscador y chips de deporte con estilo verde, botón "Cómo llegar".

## 5. Repaso de colores en toda la sección
- Revisar Inicio, Eventos, Calendario, Recintos, Perfil y la ficha de evento deportivo para quitar los azules que quedan (botones secundarios, enlaces, chips y estados de foco) y dejar la gama de Inicio: verdes profundos, verde menta como acento y blancos.
- Claro y oscuro, legibles (contraste AA).

## Verificación
- Capturas en móvil (375) y escritorio (1280) de las cinco pestañas, en español y árabe (derecha a izquierda), claro y oscuro.
- Prueba automática: Eventos de Deportes muestra tarjetas cuando hay partidos próximos, y el estado vacío ofrece salidas.
- Prueba automática: Calendario y Perfil usan el tema verde en modo Deportes y no en modo Eventos.
- Sin publicar hasta que lo revises.

## Detalles técnicos
- `src/components/sports/SportsEventsPage.tsx`: reescribir sobre `useSportsEvents` + `dedupeSportsEvents` (sin tocar `sportsDedupe.ts`), reutilizando `SportsStickyFilters`, `SportEventCard`, `SportsVenuesDropdown` y el patrón de borrador de filtros de `src/pages/events`. `SportsAgenda` al final.
- `src/components/layout/MainLayout.tsx`: añadir `calendar` y `profile` a `SPORTS_ROUTES` para aplicar `.sports-theme`; revisar en `src/index.css` que `--secondary`/azul de `[data-mode="deportes"]` no se filtre (cambiar `--secondary 220…` a un verde del tema).
- `src/pages/CalendarPage.tsx` / `ProfilePage.tsx`: sustituir colores fijos azules si los hay por tokens.
- `src/pages/VenuesPage.tsx` + nuevo `src/lib/sportsVenueImages.ts`: mapa por UUID/nombre normalizado → imagen en `src/assets/sports/venues/`, con respaldo por deporte. Sin cambios de base de datos.
- Traducciones nuevas en los 10 idiomas.

## Fuera de alcance
- No se añaden fuentes nuevas (eso es la Fase 2, con tu OK al inventario).
- No se toca la parte cultural ni la base de datos.
