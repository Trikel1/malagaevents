# Plan: app publicada rápida y sin falsos «sin conexión»

## Lo que ya he comprobado
- La primera pintura de los visitantes reales es rápida (FCP p75 ≈ 0,15 s, LCP p75 ≈ 0,24 s, pocas lecturas). El problema no es la carga inicial de la página.
- La base de datos está sana (memoria 57 %, conexiones bajas, sin alertas), pero las sincronizaciones deportivas la machacan: ~132.000 actualizaciones fila a fila y ~14.000 inserciones masivas en partidos, hasta 600 ms cada una, compitiendo con las lecturas de los usuarios.
- La app instala un modo sin conexión que, tras cada publicación, descarga de golpe todos los archivos de la app y, si la red tarda más de 4 s, muestra la pantalla «sin conexión». Es el sospechoso principal del lag y del aviso falso en Chrome y Safari.
- Hay consultas que se refrescan cada 30 s (estado de sincronización).

## Pasos (en orden)
1. **Modo sin conexión**: dejar de precargar todo; solo la portada y lo esencial. Las pantallas siempre desde la red primero, sin cortar a los 4 s, y la pantalla «sin conexión» solo si de verdad no hay red. Actualización de versión sin recargas en bucle.
2. **Sincronización deportiva**: agrupar las marcas «visto por última vez» en una sola operación por fuente en vez de una por partido, y no reescribir partidos que no han cambiado. Reduce la carga de la base de datos a una fracción.
3. **Lecturas de la app**: pedir solo las columnas que se muestran en listas y tarjetas, limitar resultados, quitar el refresco cada 30 s fuera del panel de administración y revisar índices de las consultas más usadas con su plan de ejecución.
4. **Interfaz**: revisar animaciones y efectos de cristal (desenfoques) costosos en Safari, imágenes sin tamaño reservado y listas largas; carga diferida de mapas y escudos.
5. **Verificación**: medir antes/después en la app publicada (tiempos de respuesta, consultas lentas, web vitals) y en móvil y escritorio, con pruebas de que el modo sin conexión no aparece con red lenta.

## Detalles técnicos
- `vite.config.ts` VitePWA: `globPatterns` reducido a html/css/js de entrada, quitar `navigateFallback` o limitarlo a fallo real, `NetworkFirst` sin `networkTimeoutSeconds` agresivo; revisar `src/pwa/register.ts`.
- `sync-sports` / `_shared/sports-sync/upsert.ts`: un único `update ... where id in (...)` para `last_seen_at/missed_syncs`; upsert solo de filas con cambios (comparar hash).
- Hooks `useSportsEvents`, `useEventsOptimized`, `useSyncStatus`: `select` explícito, `staleTime` mayor, `refetchInterval` solo en admin.
- No se tocan datos, permisos ni diseño; no se publica sin tu revisión.
