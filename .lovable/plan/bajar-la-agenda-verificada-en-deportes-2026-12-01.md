# Bajar la agenda verificada en Deportes

## Qué cambia
En la pantalla de Deportes, el bloque «Eventos verificados» (con su aviso de lista vacía) y «Calendarios externos pendientes de sincronización» salen ahora justo después de los accesos rápidos, antes de «Explora por deporte». Pasan a ir mucho más abajo: después de las dos columnas (municipio, resultados, recintos, fuentes oficiales) y justo antes de la tarjeta «¿Organizas actividades deportivas?».

Así lo primero que se ve es el próximo evento, los accesos rápidos, las categorías y los resultados por municipio.

## Qué no cambia
Contenido, textos, filtros y comportamiento de los dos bloques; la página «Eventos deportivos» que los usa por separado; navegación, selector Eventos/Deportes y paleta. Sin cambios en base de datos ni publicación.

## Comprobación
Abrir /sports en móvil y escritorio y confirmar el nuevo orden: «Explora por deporte» aparece antes que «Eventos verificados», y este antes de «¿Organizas actividades deportivas?».

## Detalles técnicos
- `src/components/sports/SportsContent.tsx`: mover `<SportsAgenda />` desde detrás de la sección de accesos rápidos hasta después del `div` de dos columnas (`lg:grid ...`) y antes de la sección «Organizadores».
- `SportsAgenda.tsx` no se toca, así `SportsEventsPage` queda igual.
- El plan anterior de «Reinvención de Deportes» queda fuera de este cambio.
