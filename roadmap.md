# Roadmap — Málaga Connect (Plan Deportes + toda la app)

Estados: [ ] pendiente · [~] en curso · [x] hecho

## Fase 1 · Diseño visual de Deportes
- [x] «Explora por deporte» con 8 tarjetas fotográficas (`src/assets/sports/*.jpg`), degradado inferior, nombre y contador real de próximos eventos (carrusel scroll-snap en móvil, rejilla de 4 columnas en escritorio)
- [x] Retirar `SportIcon` como ilustración principal en Deportes; mostrar foto de la disciplina con etiqueta discreta «Imagen ilustrativa» cuando no hay imagen oficial
- [x] Evento destacado arriba con imagen, equipos (local vs visitante si existen), competición, fecha y hora (Europe/Madrid), recinto, «Cómo llegar» y «Añadir al calendario»
- [x] Chips de filtro sticky al hacer scroll: Hoy · Este finde · Próximos · Gratis (solo si existe) · Municipio · Deporte
- [x] Sacar fuentes de la parte superior y cuerpo de Deportes; crear `/sources` («Fuentes y aviso legal») enlazada desde el pie de Deportes y el pie global de la app, traducida a los 10 idiomas
- [x] Esqueletos con la forma real de las tarjetas, transiciones suaves al filtrar y estados vacíos con alternativa accionable
- [x] Verificación Fase 1 (vitest, Playwright 375 px y 1280 px, claro/oscuro, RTL); lista para revisión humana antes de Fase 2

## Fase 2 · Inventario y cobertura real (esperar OK tras inventario)
- [ ] Inventario de cada fuente de `sources.ts` (eventos en 60 días, fallos o vacías) y pausa para OK del usuario antes de añadir fuentes nuevas
- [ ] Reparar fuentes fallidas y ampliar solo con fuentes oficiales reales y permitidas por `robots.txt`
- [ ] Mantener `sportsDedupe.ts` intacto (solo ampliar con pruebas si hace falta)
- [ ] Antes/después por deporte y municipio + 5 ejemplos reales con URL de origen

## Fase 3 · Interactividad y fichas
- [ ] Vista calendario semanal/mensual en `/sports` con puntos de color por deporte
- [ ] Favoritos (`useSportsFavorites`) con corazón y sección «Mis equipos y deportes»
- [ ] Ficha de evento completa (cuenta atrás < 7 días, mapa, cómo llegar, entradas, compartir, Google/Apple ICS)
- [ ] Recintos deportivos con foto, dirección, deportes y agenda propia
- [ ] Búsqueda tolerante a tildes (`String.normalize('NFD')` en cliente, sin cambios de BD) y alias
- [ ] Conservar filtros, municipio, búsqueda y scroll al volver desde una ficha

## Fase 4 · Inicio, Eventos, Calendario y Recintos
- [ ] Aplicar mismo lenguaje visual y retirar fuentes de las zonas superiores
- [ ] Optimización móvil (imágenes lazy con tamaño reservado, sin peticiones duplicadas entre `/` y `/sports`)
- [ ] Recorrido móvil completo de cierre (buscar → filtrar → abrir ficha → favorito → volver)

## Correcciones actuales de recintos
- [x] Clasificar Cine Albéniz como cine, fuera de salas de conciertos.
- [x] Renombrar Sala Marte a Classic Malagueta conservando identidad, alias y seis eventos.
- [x] Verificar nombres y exclusión de Albéniz de Salas en móvil y escritorio, con dos pruebas de clasificación e identidad; no se han añadido nuevas fuentes.

## Repaso Deportes (plan aprobado)
- [x] Eventos deportivos con partidos reales, filtros, agrupado por día y estado vacío útil
- [x] Calendario y Perfil en verde en modo Deportes
- [ ] Recintos: foto del deporte principal como respaldo (sin fotos inventadas de recintos), mapa por UUID con respaldo por nombre, WebP <150 KB y tamaño reservado, campo para foto real con crédito en «Fuentes y aviso legal»
- [ ] Barrido de azules restantes en toda la sección (claro/oscuro) y capturas ES/EN/DE/AR
- [ ] No debilitar E2E existentes de Deportes (municipio, selector, imágenes)
