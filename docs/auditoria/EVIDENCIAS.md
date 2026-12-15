# Evidencias de la auditoría integral

15 de diciembre de 2026 · Chrome local, Windows, Node 24, demo SQLite nueva con cuentas ficticias. Se activó el service worker para estudiar el modo avión. Las imágenes están en `tmp/audit/integral/`, fuera del control de versiones por la norma del repositorio. Los pasos de reproducción permanecen en este documento.

## Casos que requieren atención

| ID | Reproducción | Resultado | Origen que revisar |
| --- | --- | --- | --- |
| B01 | En dos contextos independientes entrar con Dirección y Administración. Abrir en ambos Perfil → Pasar lista → Ensayo de sección. Para la misma persona, marcar Presente en la primera ventana y guardar. Sin recargar la segunda, marcar No presente y guardar. Reabrir en la primera. | Ambas mostraron «Presencia guardada». Al volver figuraba No presente. Se reprodujo una vez en SQLite. | [Envío de filas](../../src/events.js) en rollCall y [savePresence](../../server/events.mjs). La fila solo envía ID y valor. |
| B02 | En Calendario → Nuevo evento escribir un título. Desconectar y reconectar la red desde el navegador sin salir. | El título quedó vacío en 320, 390, 768 y 1440 px. | [main.js](../../src/main.js) invoca bootstrap al recibir online y vuelve a renderizar. [eventEditor](../../src/management.js) crea otra vez los campos. |
| B03 | Dirección busca «búsqueda de Dirección» en Repertorio. Cerrar sesión desde Perfil. En la misma pestaña entrar como Músico sin recordar el correo. Abrir Repertorio. | Se conserva el filtro de la persona anterior en los cuatro tamaños. Al vaciarlo aparece la obra del músico. | [repertoire.js](../../src/repertoire.js) mantiene query, scope y genre en el módulo. Revisar también noticeFilter y la selección de fecha. |
| B04 | Editar Ensayo general. Cambiar título a «Prueba edición». Sin guardar la ficha, subir un PDF ficticio válido desde Documentos. | Aparece el adjunto y el título vuelve a «Ensayo general». Repetido dos veces. | [management.js](../../src/management.js) vuelve a llamar a eventEditor tras subir el adjunto. |
| B05 | Solicitar acceso a 320 × 568. Simular tamaño de fuente raíz del 200 % manteniendo el ancho. | El panel mide 465 px para 956 px de contenido y tiene overflow oculto. El botón empieza a 931 px. Es una simulación de texto ampliado, no una prueba de zoom nativo. | [styles.css](../../src/styles.css), reglas de access-entry y access-panel. |
| B06 | CP10. Músico responde Sí sin conexión. Dirección corrige a No antes de reconectar. Volver a conectar al músico y abrir la convocatoria. | Se conserva el cambio local y prevalece No en servidor. La cabecera indica Reintentar, pero sync excluye entradas con error. En la ficha se puede retirar o volver a responder si sigue abierta. | [main.js](../../src/main.js), sync y updateConnectionBanner. [events.js](../../src/events.js), bloque queue. |
| B07 | Abrir Informe de asistencia en demo nueva con un ensayo ya iniciado, sin marcas. | El resumen aclara su alcance, pero la fila muestra «0 presentes · 0 no presentes · 0 sin registrar». No equivale al total convocado. | [attendanceReport](../../server/events.mjs) usa la unión de intenciones y presencias. [report.js](../../src/report.js) calcula sobre recorded. |
| B08 | Inspeccionar las acciones de una partitura desplegada a 390 px, el contador de Solicitudes y la cola offline. | Ver, descargar y guardar miden 40 × 40 px. Se leen «1 pendientes de revisión» y «1 cambios locales». El objetivo de diseño del brief es 44 × 44. | [Repertorio](../../src/repertoire.js), [estilos](../../src/styles.css), [gestión](../../src/management.js) e [Inicio](../../src/main.js). |
| B09 | Comparar el apartado Web Push del README con la composición del recordatorio. | El texto puede incluir el título. Comprobación estática, sin enviar una notificación real. | [Servidor push](../../server/push.mjs) y [notificationText](../../sw.js). |

## Capturas decisivas

| Antes de reconectar | Después de reconectar | Cambio de cuenta |
| --- | --- | --- |
| ![Título escrito](../../tmp/audit/integral/borrador.png) | ![Campo vacío](../../tmp/audit/integral/borrador-perdido.png) | ![Filtro heredado](../../tmp/audit/integral/filtro.png) |

| Alta con texto al 200 % | Conflicto en Inicio | Revisión en la convocatoria |
| --- | --- | --- |
| ![Alta recortada](../../tmp/audit/integral/texto200.png) | ![Conflicto](../../tmp/audit/integral/conflicto.png) | ![Detalle](../../tmp/audit/integral/conflicto-detalle.png) |

## Comprobaciones positivas

- Se midieron 14 pantallas a 320 × 568, 390 × 844, 768 × 1024 y 1440 × 900. En las 56 combinaciones el ancho del documento coincidió con el de la ventana. Esto no descarta recortes internos. La tablet utilizó el tema oscuro y las otras ventanas el claro.
- Dirección recorrió Inicio, evento, formación, mes, alta de evento, material, solicitudes, informe, catálogo musical y composición de aviso. Músico recorrió Repertorio, Avisos, Perfil y Mi material. Se verificó la carga de las vistas, sin afirmar que se probó cada acción.
- CP09. Con sesión de Músico, guardar un PDF, desactivar red, recargar, abrir el visor y consultar la página 1 de 1. Responder desde Inicio y comprobar la cola. Reconectar y recargar. Se recuperó la intención esperada en los cuatro tamaños. En el primer recorrido se reutilizó una respuesta previa y el botón estaba oculto en tres tamaños. Se repitió con contextos separados, usando «Cambiar intención» cuando correspondía y alternando Sí y No.
- CP10 preservó la intención local ante conflicto. CP11 detectó el filtro residual. CP13 queda parcial. La prueba física CP08–12 y el acceso Google real CP14 siguen pendientes.
- Sintaxis correcta mediante `npm run check`. `npm test` con 49 de 49 y `npm run test:postgres` con 40 de 40. Las suites comparten casos. El resultado verde no cubre automáticamente B01–09.

| Escritorio | Tablet | Móvil |
| --- | --- | --- |
| [Inicio](../../tmp/audit/integral/1440-inicio.png) | [Evento en oscuro](../../tmp/audit/integral/768-nuevo.png) | [Calendario](../../tmp/audit/integral/390-mes.png) |
| [Formaciones](../../tmp/audit/integral/1440-formacion.png) | [Material](../../tmp/audit/integral/768-material.png) | [Solicitudes](../../tmp/audit/integral/320-solicitudes.png) |
| [PDF sin conexión](../../tmp/audit/integral/1440-pdf.png) | [PDF sin conexión](../../tmp/audit/integral/768-pdf.png) | [PDF sin conexión](../../tmp/audit/integral/390-pdf.png) |

## Mediciones locales

- 20 recargas consecutivas con sesión de músico, caché caliente, una obra y cuatro eventos. Desde el inicio de la recarga hasta que aparece Inicio, mediana 72,5 ms y P95 por rango más próximo 80 ms. Muestra ordenada en ms: 67, 68, 70, 70, 71, 71, 71, 72, 72, 72, 73, 74, 74, 74, 74, 75, 75, 79, 80, 86. No son métricas de experiencia real ni una validación de RNF06 en Supabase.
- Caché de interfaz leída mediante Cache Storage. 58 recursos y 4 725 537 bytes de cuerpos sin comprimir. Los cuatro mayores fueron el worker PDF (1 078 612), escudo PNG (468 247), alternativa OpenJPEG (451 777) y biblioteca PDF (424 135). No se incluye la caché privada de partituras ni se deduce el tráfico de red de estas cifras.
- Sin pruebas de carga externa, auditoría de infraestructura remota, evaluación legal, lector de pantalla físico, dispositivos de la banda o restauración real. Los ensayos se hicieron en localhost, sin modificar producción.
