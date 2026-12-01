# Reinvención de Deportes (en un draft revisable)

## Enfoque
Todo el trabajo se hace en un draft nuevo del proyecto principal, llamado «Reinvención de Deportes», con el brief completo como primera instrucción. El proyecto principal no se toca, no se publica, no se despliega y el draft no se integra.

Presupuesto: objetivo 30–40 créditos, límite 50, sin Max mode. Si el draft prevé superar el límite, se detiene y explica lo pendiente.

## Fases (las ejecuta el draft seguidas, registrando cada una)
1. Investigar: /sports, modo Deportes de /events, SportsContent, SportsAgenda, SportEventCard, SportsEventsPage y /sports/:id; rutas, hooks y si las dos agendas usan la misma fuente. Registrar problemas comprobados, jerarquía móvil/tablet/escritorio, archivos, riesgos de las dos fuentes y pruebas necesarias.
2. Implementar: entrada por modalidades con dos intenciones («ver deporte» / «practicar»), sin modalidades solapadas ni inventadas; recorrido modalidad → fecha → municipio → resultados → detalle → acciones reales. Tarjetas con qué, cuándo, dónde, modalidad, precio/estado, fuente y acción; sin «Gratis» ni horas inventadas; imágenes reales, ilustraciones identificadas o sin imagen.
3. Verificar: 360, 390, 430, 768, 1280 y 1440 px; claro y oscuro; ES, EN, DE y AR (RTL); teclado y movimiento reducido; recorridos funcionales y pruebas E2E para regresiones demostradas, sin debilitar aserciones. Capturas antes/después.

## Límites
- No cambia: navegación global, posición y rutas del selector Eventos/Deportes (solo se corrige el salto vertical), paleta, Home, Eventos culturales, farmacias, mapa, calendario, backend, base de datos, sincronizadores, autenticación, pagos, apps móviles ni dependencias.
- Se respeta AGENTS.md (shell de Home compartido entre / y /sports, burbuja de navegación, cines como tipo distinto).

## Entrega
Informe del draft: diseño, decisiones de modalidades, flujos, archivos, pruebas con resultados exactos, capturas, riesgos pendientes y créditos usados. Queda listo para revisión humana.
