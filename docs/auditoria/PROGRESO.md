# Progreso de la auditoría

## Publicación del piloto · 15 de diciembre de 2026

**Verificada.** Tras la auditoría local se autorizó y publicó la web v84 (`6500887`) y la API v30. Se comprobaron los diez archivos cambiados, la salud de la API y el acceso anónimo en escritorio, tableta y móvil emulados en Chrome. Sin migraciones ni cambios en datos reales. Véase el [registro de publicación](../development.md). Siguen pendientes las verificaciones físicas y de proveedores.

## Ejecución de las fases 1–3 · 15 de diciembre de 2026

**Estado general · Verificada en local.** Fase actual de cierre técnico, caché v84. Completadas 13 de 13 actuaciones autorizadas (100 % del bloque local). En la auditoría integral son 13 de 20 entradas (65 %). El primer bloque A1–A4 se contabiliza aparte.

| Fase | Estado | Control de calidad |
| --- | --- | --- |
| 1 · B01–B05 | Verificada | Conflicto por componente con dos responsables. Borrador, foco y adjuntos. Cambio de cuenta. Alta con texto al 200 %. |
| 2 · B06–B09 | Verificada | Comparación de respuestas, retirada de dos cambios inaccesibles, informe y CSV sin marcas, botones de 44 px, teclado, tema oscuro y recordatorios simulados con título y minutos. |
| 3 · T01–T04 | Verificada | Escenarios de una y cinco temporadas, actualización simulada con dos pestañas, PDF y cola, referencias musicales con y sin ID, ejecución automatizada y detección de una regresión inducida en una copia. |

[Resultados, decisiones, métricas y capturas](RESULTADOS.md) · [Backlog](BACKLOG.md) · [Roadmap](ROADMAP.md)

- Pasaron `npm run test:audit` y la ampliación de pruebas de navegador con `node scripts/audit-browser.mjs --flows`. Sintaxis correcta, 52/52 generales y 42/42 de PostgreSQL local. Sin regresiones observadas en los casos ejecutados.
- Archivos de aplicación en este ciclo: `server/api.mjs`, `server/events.mjs`, `server/music.mjs`, `server/security.mjs`, `src/events.js`, `src/main.js`, `src/management.js`, `src/parts.js`, `src/repertoire.js`, `src/report.js`, `src/storage.js`, `src/styles.css` y `sw.js`.
- Pruebas y herramientas: `package.json`, `scripts/audit-browser.mjs`, `scripts/audit-flows.mjs`, `scripts/audit-performance.mjs`, `test/core.test.mjs` y `test/worker-notices.test.mjs`. Documentación en README, desarrollo y auditoría.
- Pendientes E01–E05 por decisión de producto. Bloqueadas V01 y V02. Próximos pasos para el piloto: validar los equipos y proveedores reales en un entorno de prueba y ensayar la restauración de una copia representativa. Acordar red y catálogo oficiales para validar las mediciones y equivalencias con la banda.
- Sin despliegue, migraciones ni modificación de datos reales. Las pruebas físicas y la disponibilidad de servicios externos quedan fuera del porcentaje local.

## Histórico del diagnóstico integral anterior a las correcciones

Al cerrar el diagnóstico había 18 entradas pendientes y 2 bloqueadas. El estado vigente figura arriba.

- [Informe integral](INFORME.md) · [Pruebas y capturas](EVIDENCIAS.md) · [Backlog](BACKLOG.md) · [Roadmap](ROADMAP.md)
- Revisión completada de los flujos principales, diseño, accesibilidad, permisos, privacidad, consistencia, PWA, rendimiento y operación. Se comprobaron dos sesiones simultáneas y tres cuentas ficticias.
- Calidad local verificada con 49 pruebas generales, 40 de PostgreSQL, sintaxis, 56 combinaciones de pantalla y tamaño y recorridos CP09 y CP10. CP11 detectó un filtro residual. El detalle de cobertura y limitaciones está en las evidencias.
- Documentación modificada en este ciclo: INFORME.md, EVIDENCIAS.md, BACKLOG.md, ROADMAP.md, PROGRESO.md y ../development.md. Capturas locales en tmp/audit/integral. Se conservaron los cambios anteriores de la copia de trabajo. Sin cambios adicionales en la aplicación, datos reales o despliegues.

## Histórico del primer bloque

**15 de diciembre de 2026 · Fase de revisión local · Verificada.** 4 de 4 tareas del [backlog reconstruido](BACKLOG.md) verificadas (100 % de este bloque). El porcentaje se calcula sobre tres correcciones y una revisión documental. Se desconoce el porcentaje del producto completo. Al inicio no había carpeta de auditoría, backlog aprobado ni roadmap en el repositorio.

## Tareas completadas y control de calidad

| Fase del [plan](ROADMAP.md) | Estado | Resultado |
| --- | --- | --- |
| Referencia | Verificada | main limpio en ccf05a1. 48 pruebas generales y 40 de PostgreSQL. Se reprodujeron los tres defectos en Chrome. |
| A1 · Entrada | Verificada | Cinco tamaños con almacenamiento denegado. Se comprobó el arranque del cliente alojado con API local, el ciclo de sesión en memoria en pruebas unitarias y la entrada y salida con cookie en la demo. |
| A2 · Formulario | Verificada | A 568 × 320 el error permanece sobre la fotografía con movimiento normal y reducido. Se pudo corregir la clave y continuar. |
| A3 · Directorio | Verificada | Una sección activa visible en diez comprobaciones, incluidas transiciones entre menú lateral y barra inferior. |
| A4 · Documentación y regresión | Verificada | Se contrastaron cargos, repertorio de eventos y votaciones con src/roles.js, src/management.js, src/events.js, src/notice-ui.js y los tres casos correspondientes de test/core.test.mjs. |

## Archivos y decisiones técnicas

- `src/connection.js` y `src/storage.js` protegen el acceso a las propiedades del navegador y permiten continuar la limpieza de PDF. Sin almacenamiento, la sesión alojada se pierde al recargar y no se puede garantizar el uso sin conexión.
- `src/styles.css` desactiva la animación del contenido de acceso solo en horizontal hasta 420 px de alto. Se conservan tipografías, colores y componentes existentes.
- `src/main.js` ajusta la sección activa al cambiar de ancho sin reconstruir el formulario. `sw.js` actualiza la caché a v83. Sin cambios de esquema, permisos o datos reales.
- Pruebas en `test/browser-auth.test.mjs` y `scripts/audit-browser.mjs`. Documentación en `docs/development.md`, `docs/estado-y-pendientes.md` y los cuatro archivos de `docs/auditoria/`.

## Pruebas finales

`npm run check` correcto. `npm test` con 49/49 y `npm run test:postgres` con 40/40 en local. El script de navegador pasó en los cinco tamaños. Sin regresiones observadas en los casos ejecutados. [Métricas, capturas y reproducción](COMPARATIVA.md).

## Pendientes, bloqueos y próximos pasos

- **Pendiente** · Validar acceso, instalación, navegación y descargas en iOS y Android físicos (CP01–14). No se dispone de esos dispositivos en esta sesión.
- **Bloqueada** · La comprobación de extremo a extremo con Google, correo y Web Push requiere cuentas y proveedores de prueba configurados. La demo no realiza envíos reales.
- **Pendiente** · Decisiones de producto sobre catálogo, conservación, asistencia y formaciones detalladas en [Estado y pendientes](../estado-y-pendientes.md). No se dedujeron reglas nuevas.
- **Verificada** · Publicación posterior incluida en v84. Véase el registro de publicación al inicio.

Estados de seguimiento disponibles: Pendiente, En progreso, Implementada, Verificada, Bloqueada y Descartada con justificación.
