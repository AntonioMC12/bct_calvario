# Seguimiento del desarrollo

## 2026-12-15 · Publicación autorizada del piloto v84

- Código `cb01857`, función `calvario-api` versión 30 activa y [GitHub Pages](https://antoniomc12.github.io/bct_calvario/) en `6500887`. El piloto ya tenía el esquema 17. Sin migraciones ni cambios en datos reales.
- Antes de publicar pasó `npm run test:audit` con 52 pruebas generales, 42 de PostgreSQL, navegador y rendimiento.
- Tras publicar, HTTP 200 en portada, salud (ready) y sesión anónima. Los diez archivos modificados coinciden con la compilación al normalizar los saltos de línea. Acceso revisado en Chrome a 1440, 768 y 390 px sin desbordamiento horizontal. Capturas locales en `tmp/audit/piloto-*.png`. Los flujos autenticados se probaron en local.

## 2026-12-15 · Fases 1–3 de la auditoría · v84 local

- RF01, RF04, RF11, RF13, RF22, CP05 y CP11. La revisión de presencia usa la fecha de modificación por componente y revierte cambios conflictivos. Los editores conservan su estado al reconectar en la misma sesión y los adjuntos se actualizan por separado. Al salir se reinician los filtros. Alta accesible con texto ampliado.
- RF24, RF34 y CP10. Revisión de cambios locales, recuentos en singular, superficies de 44 px y aclaración del informe y CSV. Se mantienen los títulos y minutos en los recordatorios.
- RF29–32, RF38–40, CP07, CP09 y RNF06. Referencias de catálogo con compatibilidad de texto y pruebas de equivalencia de archivos. Medición sintética y actualización del controlador en dos pestañas. Sin nuevas dependencias de aplicación ni cambios de esquema.
- Pasó `npm run test:audit` con 52 pruebas generales, 42 PostgreSQL, Chrome y rendimiento. Se repitieron los flujos ampliados. Ver [resultados y condiciones de ejecución](auditoria/RESULTADOS.md). Pendientes pruebas físicas y de recuperación. No publicado.

## 2026-12-15 · Auditoría integral de producto y técnica

- [Informe](auditoria/INFORME.md), [evidencias locales](auditoria/EVIDENCIAS.md) y [20 entradas priorizadas](auditoria/BACKLOG.md). Se reprodujeron conflictos de presencia (RF22), pérdida de borradores (RF11 y RF13), filtros entre cuentas (CP11) y recorte del alta con texto grande (RNF05).
- Pasaron sintaxis, 49 pruebas generales y 40 de PostgreSQL. Se comprobó PDF y respuesta sin conexión en cuatro tamaños (CP09) y conservación de la intención en conflicto (CP10). Pendientes las correcciones, aceptación física y restauración representativa. Solo documentación en este ciclo.

## 2026-12-15 · Auditoría local de acceso y navegación

- RF01–06, RF41, DP02, CP01. El cliente alojado admite una sesión en memoria cuando se bloquea el almacenamiento. El error de entrada horizontal vuelve al área de marca y Directorio indica una sola sección actual. Caché local v83, sin despliegue.
- Pasaron `npm run check`, 49 pruebas generales, 40 de PostgreSQL y la [verificación de navegador](auditoria/COMPARATIVA.md). El script opcional `node scripts/audit-browser.mjs` usa Chrome y Playwright del entorno de pruebas para medir la interfaz con una demo aislada. No añade paquetes al cliente ni al servidor.
- Se revisaron RF06, RF16 y las encuestas existentes. Quedan las pruebas físicas y de proveedores del [seguimiento](auditoria/PROGRESO.md).

- Publicación v82 en GitHub Pages (7b32500). Se verificaron la versión pública, la navegación y las cinco imágenes del carrusel.

- Publicación v80 en GitHub Pages (d6db280) y Supabase. Se verificaron la API, los recursos de la guía de instalación y la respuesta parcial del MP4.

- Publicación v75 en GitHub Pages (47c196a) y Supabase. Se verificaron los recursos públicos, la salud de la API y el rechazo de la confirmación de lectura sin sesión.

## 2026-12-11 · Navegación Atrás en la app instalada

- En modo instalado, Atrás cierra el diálogo abierto o sigue el enlace superior de la pantalla. Las pantallas principales vuelven a Inicio. La navegación en una pestaña conserva el historial habitual. Caché PWA v82.
- Pasaron `npm run check` y 48 pruebas generales. Chromium y WebKit verificaron el regreso a Calendario tras guardar la intención. WebKit también comprobó el recorrido desde Pasar lista. Publicado en v82.

## 2026-12-11 · Carrusel de instalación en iOS

- La guía de instalación en el navegador de iPhone y iPad muestra las cinco capturas originales con una instrucción por paso. Se puede navegar deslizando, con los botones Anterior y Siguiente o con las flechas del teclado. Se retiraron el vídeo y su configuración. Caché PWA v81.
- Pasaron `npm run check` y 48 pruebas generales. Chromium y WebKit verificaron los cinco pasos, su ajuste a 320 px y el cierre. Chromium comprobó también el gesto táctil. Publicado en v82.

## 2026-12-11 · Vídeo de instalación en iOS

- En iPhone y iPad, Calvario muestra una guía de instalación al entrar desde un navegador. Incluye un vídeo de 15 segundos con las capturas aportadas y los pasos en texto. Se puede cerrar y aparece una vez por sesión de navegación. El vídeo se carga al reproducirlo. Caché PWA v80.
- Pasaron `npm run check` y 48 pruebas generales. Chromium y WebKit verificaron el aviso en modo navegador de iOS, el cierre y la ausencia del vídeo en modo instalado, Android y escritorio. Chromium comprobó la duración y la lectura por rangos. Publicado en v80.

## 2026-12-11 · Resumen de asistencia por instrumento y voz

- En Asistentes, el resumen desplegable muestra una tarjeta por instrumento y voz. La intención y la presencia real tienen tres recuentos con etiquetas visibles. Las tarjetas se apilan en móvil y se distribuyen en columnas cuando cabe. Caché PWA v79.
- Pasaron `npm run check` y 48 pruebas generales. Chromium y WebKit verificaron el ajuste entre 320 y 900 px y los recuentos frente a los datos del listado. Publicado en v80.

## 2026-12-11 · Plazo de asistencia y permisos de compartir

- Los convocados pueden responder y cambiar su intención hasta la medianoche que cierra el día de inicio en Madrid. En Inicio aparecen las convocatorias de hoy que ya han comenzado. La lista de presencia se abre al comenzar el evento. Compartir por WhatsApp solo se muestra a Dirección General. Caché PWA v78.
- Pasaron `npm run check`, 48 pruebas generales y 40 en PostgreSQL. Chromium verificó la respuesta desde Inicio tras la hora de comienzo, el acceso a la lista y la visibilidad de WhatsApp para Dirección General y músicos. Publicado en v80.

## 2026-12-11 · Resumen de convocatoria por WhatsApp

- Compartir por WhatsApp prepara el título, la fecha, el horario, la ubicación, el punto de encuentro y la descripción. El mensaje ya no añade un enlace a Calvario. Caché PWA v77.
- Pasaron `npm run check` y 48 pruebas generales. Chromium verificó el texto generado desde una convocatoria de prueba. Publicado en v80.

## 2026-12-11 · Cierre del visor y actualización de los avisos push

- «Cerrar» queda centrado dentro del botón del visor. El aviso general de la banda tiene un texto propio. El service worker se activa tras guardar sus recursos, aunque haya ventanas abiertas con la versión anterior.
- Caché PWA v76 publicada en GitHub Pages (`e025c33`). Pasaron `npm run check` y 48 pruebas generales. Chromium y WebKit verificaron el centrado y el cierre. Se comprobaron los textos y la activación del service worker en los recursos públicos.

## 2026-12-11 · Acciones de partitura y convocatorias por WhatsApp

- RF25–RF32. Se retiraron el conversor de PDF a audio, su cola de trabajo activa, las rutas de API, los controles y la configuración. Las migraciones históricas se conservan para respetar el historial de esquema y los datos existentes. Las grabaciones subidas a cada obra siguen disponibles.
- El desplegable agrupa Ver, Descargar y Guardar sin conexión, con Subir nueva versión como acción secundaria. La convocatoria prepara un mensaje de WhatsApp con el título, la fecha, el lugar y el enlace directo. iOS gestiona la apertura del enlace externo. Caché PWA v75.
- Pasaron `npm run check`, 48 pruebas generales y 40 con PostgreSQL. Chromium y WebKit verificaron el desplegable a 320 px, la apertura del PDF y el enlace preparado para WhatsApp. Publicado en v75.

## 2026-12-11 · Controles del visor de partituras

- En móvil, la barra inferior agrupa paginación, zoom, pantalla completa y descarga. Respeta las áreas seguras del dispositivo, usa botones de al menos 44 × 44 px y deja la partitura en una zona de desplazamiento independiente. El modo de pantalla completa permite ocultar la barra. Caché PWA v74.
- Pasaron `npm run check` y 49 pruebas generales. Chromium y WebKit verificaron el visor desde Repertorio entre 320 y 900 px, el zoom, la pantalla completa y la visibilidad de los controles. Publicado en v75.

## 2026-12-11 · Intención de asistencia y lectura de convocatorias

- Inicio muestra «Cambiar intención» tras responder al ensayo y recupera las dos opciones al pulsarlo. El detalle de la convocatoria adapta el texto del enlace según la intención actual.
- Los avisos disponibles se abren desde los datos de sesión. Si el aviso aún no está disponible, se muestra un estado de carga. Abrir la convocatoria con conexión o guardar una respuesta personal confirma los avisos de ese evento en el buzón del miembro. El guardado diferido confirma la lectura al sincronizarse. Caché PWA v73.
- Pasaron `npm run check`, 49 pruebas generales y 41 con PostgreSQL. Chromium verificó el cambio de intención, la lectura al responder y los estados de carga de Avisos. Publicado en v75.

## 2026-12-11 · Textos de las notificaciones push

- Los recordatorios de eventos muestran el título y los minutos que quedan al enviar el push. Los ensayos tienen un encabezado propio. Las convocatorias nuevas, los cambios de horario, las cancelaciones y las encuestas tienen textos específicos.
- Las solicitudes de material generan un aviso y un push para las cuentas activas con permisos de gestión de material. El push abre la cola de Material. La pantalla bloqueada muestra un texto genérico sin identificar al solicitante. Caché PWA v72.
- Pasaron `npm run check`, 49 pruebas generales y 41 con PostgreSQL. Se verificaron la clasificación y los destinatarios mediante la API y un proveedor push simulado. Se comprobaron los textos y destinos del service worker en una ejecución simulada. Publicado en v75.

## 2026-12-11 · Push al crear una convocatoria

- El aviso de alta del evento genera un push «Nueva convocatoria» en los dispositivos suscritos de los convocados. Se envía a través de la cola existente, con un texto genérico y acceso al aviso al tocarlo. Es independiente del recordatorio previo. Caché PWA v71.
- Pasaron `npm run check`, 49 pruebas generales y 41 con PostgreSQL. Se comprobó desde el alta por API que el trabajador entrega un único push a la persona convocada y excluye al dispositivo no convocado. Publicado en v75.

## 2026-12-11 · Solicitudes de material y formulario de eventos

- La tarjeta de solicitud agrupa el material, la fecha y el estado. La cancelación aparece al pie. Material se resalta en Herramientas de gestión con el total pendiente y se actualiza al entrar, al volver a mostrar la pestaña y cada 30 segundos mientras la pantalla está visible.
- Los campos de fecha usan una columna en móviles y se emparejan cuando hay espacio suficiente. Los minutos de antelación solicitan teclado numérico y conservan la validación del intervalo. Caché PWA v70.
- Pasaron `npm run check`, 49 pruebas generales y 41 con PostgreSQL. Chromium y WebKit verificaron las fechas a 320, 375 y 768 px, el atributo del teclado y el indicador antes y después de cancelar una solicitud. Publicado en GitHub Pages (`8606b48`) y en Supabase. Se verificaron los recursos v70, la salud de la API y el rechazo de la consulta del contador sin sesión.

## 2026-12-11 · Edición de miembros

- La ficha, los permisos y la baja tienen secciones propias. En pantallas estrechas los selectores musicales ocupan el ancho disponible. El selector de rol comunica los permisos asociados y la baja mantiene su confirmación.
- Caché PWA v69. Pasaron `npm run check`, 49 pruebas generales y 41 con PostgreSQL. Se confirmó que el piloto ya tenía el esquema 17.
- En Chromium se comprobó la ficha desde Directorio a 320, 390 y 768 px, el orden de tabulación, la cancelación de la baja y el guardado. Se desplegó la API en Supabase y GitHub Pages publicó la versión v69 (`6b06688`). Se verificaron la respuesta de salud de la API y los recursos servidos por Pages.

## 2026-12-11 · Tarjetas de Repertorio

- RF25–RF32. Las tarjetas mantienen el contador de partituras a la derecha y permiten que los títulos y créditos largos ocupen varias líneas. Caché PWA v68.
- Pasaron `npm run check` y las 49 pruebas generales. Se comprobó en Chromium la alineación con 1, 2 y 112 partituras entre 320 y 768 px, así como la apertura de la tarjeta. Incluido en la publicación v69.

## 2026-12-11 · Partituras para todas las voces

- Los PDF de repertorio sin voz asignada quedan disponibles para todas las voces de su mismo instrumento y se identifican como «Todas las voces». La regla es común al catálogo, al acceso sin conexión y a las descargas. Los PDF con una voz concreta conservan su asignación. Caché PWA v67.
- Publicado en Supabase y GitHub Pages (`332cd91`). En el piloto la regla incluye los 25 PDF sin voz de Bombardino, los 25 de Percusión y los 2 de Corneta. Pasaron 49 pruebas generales y 41 con PostgreSQL.

## 2026-12-11 · Referencias compartidas del catálogo musical

- Los miembros y los PDF de repertorio guardan referencias al catálogo existente. Se vinculan por instrumento y voz cuando hay una coincidencia inequívoca. Las etiquetas históricas de Bombardino `1°` y `2º` se enlazan a `1` y `2`. La migración conserva el valor original de la voz.
- PostgreSQL v17 y SQLite v19. Los disparadores mantienen las referencias desde las rutas existentes de alta, edición y carga. Esta fase conserva las etiquetas de texto y los permisos vigentes. Queda pendiente que los formularios y la autorización del repertorio usen los identificadores directamente.

## 2026-12-11 · Etiquetas equivalentes de las partituras

- RF25–RF32. El repertorio, las descargas y el acceso sin conexión reconocen variantes de una voz dentro del mismo instrumento, como `1°`, `Voz 1` y `Primera`, o `Trompeta 1ª A` y `Primera A`. Se conservan las diferencias de parte como A, B y Acordes y la asignación de los PDF con la voz en blanco. Caché PWA v66.
- En el piloto se encontraron dos PDF vigentes de Bombardino etiquetados con ordinales y 25 con la voz en blanco. También hay un PDF de Corneta con la etiqueta Trompeta 2ª pendiente de revisar. Las pruebas de permisos cubren el catálogo, los enlaces directos y el ZIP. Chromium y WebKit verificaron el atril ficticio de Trompeta y la distinción entre las partes A y B. Corrección publicada en Supabase y GitHub Pages (`bdbd6a3`). Se verificaron la API y la caché v66 servida por la web pública.

## 2026-12-11 · Avisos de nuevas solicitudes de acceso

- RF01–RF08 y RF33–RF36. Las altas por correo o Google crean un aviso privado para las cuentas activas de Dirección General en la misma transacción de la solicitud. El push reutiliza la cola existente y llega a los dispositivos suscritos. La notificación abre el aviso y desde él se puede ir a Solicitudes. El aviso y el push muestran textos genéricos.
- Perfil y Gestión resaltan Solicitudes mientras haya pendientes. El contador incluye las solicitudes cuyo correo aún debe confirmarse y se actualiza al volver a la pantalla y periódicamente mientras está visible. La lectura del aviso y la resolución de la solicitud son independientes.
- SQLite v18, esquema Calvario de PostgreSQL v16 y caché PWA v65. Pasaron `npm run check`, 47 pruebas generales y 39 con PostgreSQL. Chromium y WebKit verificaron el indicador, el aviso y la aprobación con datos ficticios. El envío del push y su apertura se verificaron con un proveedor simulado.
- Piloto publicado con `a801475` en la API y `f90affd` en GitHub Pages. Se guardó una copia privada antes de migrar al esquema 16. Se verificaron la API, la protección del contador, la tarea programada de push y la versión v65 servida por Pages. En la comprobación de producción aún no había dispositivos suscritos para Dirección General. [Despliegue de Pages](https://github.com/AntonioMC12/bct_calvario/actions/runs/48759361785)

## 2026-12-11 · Pantalla de entrada sin desplazamiento

- RF01–RF04 y RF41. Se aumenta la separación de los campos en Iniciar sesión y Solicitar acceso. El encabezado y la disposición de controles se adaptan a pantallas bajas y al modo horizontal para que los formularios de entrada ocupen una sola pantalla. En horizontal y a poca altura, los errores aparecen en la zona de la imagen para mantener accesibles los botones. El ajuste se publicó en la caché PWA v65.
- Chromium y WebKit verificaron el inicio de sesión, el envío de solicitudes, la entrada al alta con Google y los errores sin desplazamiento, incluidos formatos de 320 × 480 y 568 × 320 px. En Chromium se comprobaron también los márgenes de seguridad simulados.

## 2026-12-11 · Edición del perfil personal

- RF05–RF08 y CP01. En Perfil → Ajustes y cuenta → Editar perfil, cada miembro puede guardar su nombre, apellidos, apodo, teléfono y dirección, y cargar, sustituir o quitar la foto. Los nombres existentes se mantienen completos hasta que el miembro los separe. La dirección y el teléfono se consultan desde la cuenta del titular y quedan fuera de la caché sin conexión.
- La foto usa el avatar del perfil y de la navegación. El navegador recorta la imagen a un formato cuadrado y guarda una miniatura JPEG de hasta 256 px. La API solo permite editar el perfil de la cuenta activa y valida el tamaño y formato de la miniatura. SQLite v17, esquema Calvario de PostgreSQL v15 y caché PWA v63.
- Pasaron `npm run check`, 46 pruebas generales y 38 con PostgreSQL. Chromium y WebKit verificaron el formulario a 320, 390 y 1200 px, la persistencia, la cancelación y la retirada de la foto.
- Se aplicó `upgrade-from-v14.sql` en Supabase tras guardar una copia privada del esquema y los datos. Se verificaron la versión 15, los seis campos del perfil y la conservación de las fichas.
- Se desplegó `calvario-api` con los cambios de `4dc64ac`. El control de salud y la ruta de sesión devuelven HTTP 200, la comprobación CORS del perfil devuelve HTTP 204 y la consulta sin sesión devuelve HTTP 401.
- Se publicó la PWA en GitHub Pages (`997bd21`). El despliegue terminó correctamente. Se verificaron en la web pública la caché v63, la ruta de edición de perfil, el recurso de carga de fotos y el estado de la API.

## 2026-12-11 · Ajustes de cuenta en Perfil

- RF05–RF08 y CP01. Se retiran Actualizar datos y Acceso con Google de Perfil. Cerrar sesión pasa a ocupar todo el ancho de su fila. La sincronización automática y la entrada con Google para las cuentas vinculadas siguen disponibles. Caché PWA v62.
- Pasaron `npm run check` y las 45 pruebas generales. Chromium verificó Perfil a 320, 390 y 1200 px, el enlace anterior, el cierre de sesión y el acceso con Google simulado.

## 2026-12-11 · Cabecera de Inicio

- RF09–RF15. El nombre Calvario y la fecha comparten fila cuando hay espacio y pasan a dos líneas con fechas largas. Se retira el lema de Inicio. La tarjeta del próximo evento aparece 70 px más arriba a 390 px. Caché PWA v61.
- Pasaron `npm run check` y las 45 pruebas generales. Chromium verificó el diseño a 320, 390 y 1200 px, una fecha larga en modo oscuro y los accesos a Calendario y a la convocatoria.

## 2026-12-11 · Cabecera de la ficha del evento

- RF09–RF15. El tipo y la acción Editar comparten una fila. El título dispone de todo el ancho de la tarjeta y la descripción queda justo debajo del encabezado cuando se muestra. Caché PWA v60.
- Pasaron `npm run check` y las 45 pruebas generales. En Chromium se comprobó la ficha a 320, 390 y 1200 px, el título largo, el tema oscuro, la edición, el acceso a la lista y la respuesta de asistencia como músico.

## 2026-12-10 · Audio de práctica desde partituras PDF

- RF25–RF32. Dirección y repertorio pueden enviar una partitura publicada a la cola. El conversor externo ejecuta Audiveris y MuseScore y guarda un borrador por versión del PDF. El editor puede escuchar, descargar MusicXML, sustituir el audio, aprobar o retirar la pista. Los músicos acceden según las reglas de instrumento y voz del PDF y pueden ajustar la velocidad.
- Las conversiones se ejecutan fuera de la API. El proceso solo atiende una tarea a la vez y recupera las tareas abandonadas al vencer su reserva. SQLite v16, PostgreSQL v14 y caché PWA v59. La configuración y el comando del proceso están en el README.
- Pasaron `npm run check`, 45 pruebas generales y 37 con PostgreSQL. Con un PDF musical ficticio se verificó la conversión real a MusicXML y MP3, el comando de procesamiento de una tarea y el recorrido en Chromium desde Repertorio hasta la reproducción como músico.
- Publicado en GitHub Pages (`9a3deb8`) y Supabase. Se respaldaron los datos, se verificó el esquema privado v14 y se comprobó la API. El recorrido con las herramientas reales se repitió en la web publicada usando una base aislada. Para procesar solicitudes reales queda pendiente ejecutar el conversor en un equipo o servidor con conexión privada a Supabase. [Despliegue de Pages](https://github.com/AntonioMC12/bct_calvario/actions/runs/48614720015)

## 2026-12-10 · Resultados visuales de las encuestas

- RF33–RF36. Los resultados incluyen una barra, el porcentaje de participantes y el recuento por opción. Las respuestas propias se identifican con texto. En selección múltiple, el porcentaje de cada opción se calcula sobre el total de personas que votaron.
- Caché PWA v58. Pasaron `npm run check` y las 44 pruebas generales. Chromium y WebKit verificaron los estados sin votos, con respuesta única y múltiple, el cambio de voto, el tema oscuro y la lectura de resultados en móvil. La versión publicada superó en Chromium las comprobaciones de encuestas y del orden de la ficha con datos ficticios. La API de producción respondió al control de salud. [Despliegue de Pages](https://github.com/AntonioMC12/bct_calvario/actions/runs/48597161987)

## 2026-12-10 · Orden del itinerario en la ficha de procesión

- RF09–RF15. Cuando hay itinerario, la ficha muestra los datos de la convocatoria, Mi asistencia y el visor. El mapa de ubicación pasa a un bloque inferior. Las fichas sin recorrido mantienen su orden habitual.
- Pasaron `npm run check` y las 44 pruebas generales. Chromium verificó el orden a 320, 390 y 1200 px, el acceso a responder asistencia y la apertura de fichas sin itinerario o sin ubicación desde Calendario. El ajuste forma parte de la caché PWA v58.

## 2026-12-10 · Tarjetas de Material y avisos con encuestas

- Material. El nombre tiene hasta dos líneas visibles y el botón Ver ficha ocupa la misma columna en todas las tarjetas. El detalle conserva el nombre completo.
- RF33–RF36. Nuevo aviso incluye negrita, cursiva, subrayado, enlaces HTTP y HTTPS y vista previa. Se guarda el contenido con formato y una versión de texto para la bandeja. La vista interpreta un conjunto cerrado de formatos sin dependencias nuevas.
- Los avisos aceptan toda la banda o una combinación de instrumentos y cuentas concretas. Si el aviso se vincula a una convocatoria restringida, sus convocados son la selección inicial. Una selección explícita define los destinatarios del aviso. La bandeja y Web Push usan el mismo conjunto de cuentas activas, sin duplicados. Quien publica ve el aviso en Todos aunque quede fuera del envío.
- Cada aviso admite una encuesta de respuesta única o múltiple con 2 a 10 opciones. Los destinatarios pueden cambiar su voto y ver los recuentos después de responder. Quien publica puede consultar el recuento desde el principio. La confirmación de lectura sigue siendo independiente.
- SQLite v15, PostgreSQL v13 y caché PWA v56. Pasaron `npm run check`, 44 pruebas generales y 36 con PostgreSQL. Chromium y WebKit verificaron la alineación de Material a 320, 390 y 1100 px y el flujo de publicación, formato, destinatarios, ambos tipos de voto y lectura. Publicado en GitHub Pages (fb7e696) y Supabase. Se respaldó la base de datos, se verificó el esquema privado v13 y la API respondió al control de salud. La web publicada superó el recorrido de Material y Avisos en Chromium con una API aislada y datos ficticios. [Despliegue de Pages](https://github.com/AntonioMC12/bct_calvario/actions/runs/48594456797)

## 2026-12-10 · Tamaño del mapa de ubicación de la convocatoria

- RF09–RF15. El mapa de Google se muestra en un marco propio. El borde queda fuera del área de dibujo, que conserva al menos 200 px de altura en móvil. El ajuste forma parte de la caché PWA v58.
- En la revisión inicial pasaron `npm run check` y las 43 pruebas generales. Con la dirección de la parroquia de Nueva Carteya, Chromium y WebKit mostraron el mapa completo a 320 px y al pasar a horizontal. El recorte de la captura original fue intermitente.

## 2026-12-10 · Semana Santa en Calendario

- RF09–RF15. El selector Mes, Lista y Semana Santa abre inicialmente la edición en curso o la próxima. La vista agrupa por día las procesiones vigentes desde el Domingo de Ramos hasta el Domingo de Resurrección, ambos incluidos según la hora de Madrid. Las flechas permiten cambiar de año y cada tarjeta abre la convocatoria. Se usan los eventos visibles para la cuenta y, sin conexión, los guardados por la app. Caché PWA v54.
- Pasaron `npm run check` y las 43 pruebas generales. Publicado en GitHub Pages (`3112569`). En Chromium a 320 px se verificaron en la web publicada, con datos de prueba aislados, los límites en hora de Madrid, la agrupación, el acceso a la convocatoria, el cambio de año y las vistas Mes y Lista. [Despliegue de Pages](https://github.com/AntonioMC12/bct_calvario/actions/runs/48588175530)

## 2026-12-10 · Apertura y colores del visor de itinerarios

- RF09–RF15. El mapa abre en Aéreo cuando hay ortofoto y centra la cámara en la salida. El primer punto se destaca en el mapa y en la lista. Si el itinerario no tiene una etapa en el primer vértice, el visor muestra un marcador de salida. Los controles y la lista toman los colores del tema de Calvario, y el trazado usa el rojo de la marca con un borde marfil. Caché PWA v53.
- Pasaron `npm run check` y las 42 pruebas generales. Publicado en GitHub Pages (`f6f9bc6`). En Chromium a 390 px se comprobó en la web publicada, con datos de prueba aislados, la apertura en Aéreo y la selección de la salida con las 14 etapas de la Borriquita, los temas claro y oscuro, el cambio de fondo y otro recorrido sin etapas. [Despliegue de Pages](https://github.com/AntonioMC12/bct_calvario/actions/runs/48585506054)

## 2026-12-10 · Fondo aéreo en Nueva Carteya

- RF09–RF15. El visor ofrece los fondos Aéreo e Ilustrado si el trazado queda dentro del casco urbano de Nueva Carteya. Abre con el callejero y carga las teselas de PNOA Máxima Actualidad al elegir Aéreo. La ortofoto se solicita directamente al servicio oficial con créditos visibles. La detección usa las coordenadas del GeoJSON y se aplica a los itinerarios ya guardados. Caché PWA v52.
- Pasaron `npm run check` y las 42 pruebas generales. Publicado en GitHub Pages (`9945b20`). En Chromium a 390 px se comprobó con la web publicada y datos de prueba aislados la alternancia de fondos, la recepción de las teselas y los créditos con el trazado de la Borriquita. [Despliegue de Pages](https://github.com/AntonioMC12/bct_calvario/actions/runs/48557684676)

## 2026-12-10 · Itinerarios de procesiones

- RF09–RF15. El formulario de Procesión permite adjuntar, sustituir o retirar un GeoJSON con un trazado y etapas opcionales. La escritura comparte la transacción y el control de versión del evento. El itinerario se consulta desde la ficha con los mismos permisos que la convocatoria. Cambiar el tipo oculta el itinerario y conserva el archivo por si el evento vuelve a ser una procesión.
- Se reutiliza el Web Component de `demo_SS` (`8ca36fe`) con importaciones relativas para servirlo sin Vite. MapLibre GL JS 6.21 se distribuye con su worker y licencia. El visor se carga al abrir la ficha y usa OpenFreeMap para el callejero con sus créditos. Los recursos del mapa y la cartografía se cargan bajo demanda. SQLite v14, PostgreSQL v12 y caché PWA v51.
- Pasaron `npm run check`, 42 pruebas generales y 35 de PostgreSQL. En Chromium a 390 px se comprobó la carga desde Nuevo evento, el rechazo de un GeoJSON inválido, la apertura como músico, la cartografía y las etapas, el cambio de vista y la pausa del resumen, y la retirada del itinerario. El paquete del piloto incluye la actualización desde PostgreSQL 11.
- Piloto publicado en GitHub Pages (`554e12d`) y Supabase. Se respaldaron los datos de Calvario, se migró el esquema a la versión 12 y se verificó la salud de la API y el acceso privado al evento. Se comprobó el recorrido completo en Chromium con la web publicada y datos de prueba aislados. [PR a main](https://github.com/AntonioMC12/bct_calvario/pull/1) · [Despliegue de Pages](https://github.com/AntonioMC12/bct_calvario/actions/runs/48550996191)

## 2026-12-10 · Instalación móvil y notificaciones en Inicio

- RF37–RF40. Inicio muestra una guía de instalación una vez por pestaña en navegadores móviles, con pasos para iPhone, iPad y Android. Usa el diálogo nativo de instalación si el navegador lo ofrece. La guía se omite al abrir la app en modo independiente. Caché PWA v50.
- RF33–RF36. En la app móvil instalada, Inicio permite solicitar el permiso y registrar el dispositivo con el flujo Web Push de Perfil. El botón aparece si el servidor admite Web Push y todavía se puede activar en ese dispositivo.
- Pasaron `npm run check` y las 41 pruebas de `npm test`. Se comprobó la guía en WebKit y Chromium con emulación móvil y la activación y desactivación contra la API local con las interfaces de instalación y notificaciones simuladas. Queda por verificar el permiso del sistema y la recepción de un aviso en dispositivos físicos.
- Publicado en GitHub Pages (`1145b2f`). La API del piloto anuncia Web Push habilitado con claves VAPID de producción. El trabajo `calvario-push-and-reminders` llama a `/jobs` cada minuto mediante `pg_cron` y la extensión `http`. La credencial de la llamada se guarda en Vault como `calvario_web_push_job_secret` y se comparte con la función mediante el secreto `CALVARIO_JOB_SECRET`. La llamada de comprobación devolvió HTTP 204.

## 2026-12-06 · Ocultar controles de la partitura

- RF29–RF32. En pantalla completa, el botón de la esquina superior izquierda permite alternar la visibilidad de los controles. Conserva la página y el zoom. Caché PWA v49.
- Pasaron `npm run check` y las 41 pruebas. Se verificó el botón en WebKit con emulación horizontal de iPhone y en la pantalla completa de Chromium. Publicado en GitHub Pages (`f4c05be`) y verificado en los recursos públicos.

## 2026-12-06 · Edición táctil, visor y avisos

- RF05–RF08. El menú del directorio permite completar la pulsación de «Editar ficha» aunque el navegador cambie el foco durante el toque. Se cierra con Escape o al pulsar fuera.
- RF29–RF32. En pantallas táctiles, la vista ampliada de partituras retira el encabezado, ajusta el PDF a la anchura disponible y deja los controles de navegación, zoom y salida en una barra inferior. Caché PWA v48.
- RF09–RF15 y RF33–RF36. El aviso enlazado muestra el título, tipo, fecha, horario, lugar y punto de encuentro que estén disponibles. Conserva el enlace al evento y la confirmación de lectura.
- Pasaron `npm run check` y las 41 pruebas. En WebKit y Chromium con emulación táctil de iPhone se comprobó editar y guardar una ficha con un cambio de foco durante el toque, ampliar y cerrar el PDF a 390 y 320 px y abrir el evento desde la vista previa. Publicado en GitHub Pages (`f7af40e`). Se verificaron los recursos públicos y la salud de la API.

## 2026-12-05 · Grabaciones y repertorio de eventos

- RF09–RF15 y RF29–RF32. Los responsables de repertorio pueden subir un MP3, M4A o WAV de hasta 12 MB y guardar un enlace de YouTube por obra. El reproductor obtiene el archivo con la sesión de Calvario y libera el audio al salir de la vista. YouTube se abre desde un enlace al vídeo.
- Quien gestiona eventos puede elegir y editar el repertorio de cada convocatoria. La ficha muestra las marchas según el orden de selección con sus grabaciones actuales. SQLite v13, PostgreSQL v11 y caché PWA v47. La importación conserva las grabaciones y comprueba su huella.
- Verificado con `npm run check`, 41 pruebas generales y 34 de PostgreSQL. En Chrome a 390 px se comprobó la subida de un WAV, la selección de una marcha al crear un ensayo y la reproducción con una cuenta de músico. Piloto publicado en GitHub Pages (`93a8fd1`) y Supabase. Se comprobó el esquema 11, el recuento de los datos existentes, la salud de la API, el acceso autenticado y los recursos de la web pública.

## 2026-12-05 · Segunda voz y visor a pantalla completa

- RF05–RF08 y RF29–RF32. Director General puede asignar o retirar una segunda voz del mismo instrumento desde el directorio. Ambas voces dan acceso a sus partituras vigentes, incluidos enlaces directos, ZIP y copias guardadas. Se conserva la voz principal para agrupar la asistencia. SQLite v12, PostgreSQL v10 y caché PWA v46.
- RF29–RF32 y RF37–RF40. El visor añade pantalla completa del navegador y usa todo el espacio de la app cuando el navegador no ofrece ese modo. Conserva la página y el zoom al cambiar de tamaño.
- Pasaron `npm run check`, 40 pruebas generales y 33 de PostgreSQL. En Chrome se asignó una segunda voz desde el directorio, se abrió su PDF desde la cuenta de músico y se comprobó la entrada y salida de pantalla completa nativa y la alternativa a 390 px. Publicado en el piloto junto con las grabaciones y el repertorio de eventos.

## 2026-12-05 · Cargos y permisos de la banda

- DP02, RF05–RF08, RF09–RF15, RF17–RF24 y RF29–RF32. Director General conserva los permisos de Dirección y Administración. Director Musical gestiona eventos, asistencia y repertorio. Encargado de Personal pasa lista y consulta informes. Encargado de Material gestiona inventario y préstamos. Comunicación y RRSS gestiona convocatorias. Otro y Músico tienen acceso básico. Tesorería figura con el permiso de cuotas previsto para el futuro módulo.
- La asignación se hace desde el directorio con permisos por cargo. Las correcciones de intenciones ajenas y los motivos privados siguen reservados a Director General. SQLite v11 y PostgreSQL v9 conservan las cuentas y sus sesiones y migran Encargado de Voz a Director Musical. Caché PWA v45.
- Pasaron `npm run check`, las 40 pruebas generales y las 33 de PostgreSQL, incluidas las migraciones y la autorización por cargo. En Chrome a 390 px se comprobó el selector, la confirmación de Director General y las herramientas después de asignar Director Musical a una cuenta de prueba. Piloto publicado en GitHub Pages (`9fd345b`) y Supabase. Se verificaron el esquema 9, las dos cuentas de Dirección, la salud de la API y los recursos servidos por Pages.

## 2026-12-05 · Validación por lotes de partituras

- RF29–RF32. «Validar lote completo» publica, previa confirmación, todos los PDF pendientes que aparecen en la pantalla, incluso si pertenecen a obras distintas. La publicación se aplica en una transacción con los mismos permisos que la validación individual y registra cada partitura publicada. Si algún PDF del lote se ha descartado, se cancela la publicación completa. Caché PWA v44.
- Pasaron `npm run check`, las 39 pruebas de `npm test` y las 33 de `npm run test:postgres`. En Chrome a 390 px se comprobó el acceso desde Repertorio, la cancelación, la publicación de PDF de dos obras y el estado de cola vacía. Publicado junto con los cargos. La API del piloto exige sesión activa para validar lotes.

## 2026-12-04 · Encargados y destinatarios de eventos

- DP02, RF05–RF08, RF17–RF24 y RF29–RF32. Dirección asigna los roles desde el directorio a miembros activos con cuenta. Encargado de material gestiona inventario, préstamos, obras y partituras. Encargado de Voz crea eventos y registra la presencia, incluida la de fichas sin cuenta.
- RF09–RF15 y RF17–RF24. Al crear un evento se puede convocar a toda la banda o combinar componentes y grupos por instrumento. Se guarda la unión de miembros activos al crear el evento. La agenda personal, la descarga de adjuntos, los avisos, las respuestas y la presencia aplican la convocatoria. Dirección conserva acceso de gestión a todos los eventos y Encargado de Voz puede consultar los que crea o requieren lista.
- Verificación local con 39 pruebas generales y 33 de PostgreSQL, incluidas las migraciones, permisos y convocatorias dirigidas. Recorrido de Chrome móvil para asignar roles, crear una convocatoria combinada, pasar lista y abrir material y repertorio. SQLite v10, PostgreSQL v8 y caché PWA v43. Piloto publicado en GitHub Pages (70b1739) y Supabase. Se comprobó la versión 8 del esquema, la salud de la API, el acceso autenticado exigido por el selector y los recursos de la web pública.

## 2026-12-03 · Acciones de cuenta en una fila

- RF05–RF08 y CP01. Actualizar datos y Cerrar sesión se distribuyen en dos columnas iguales, con controles de al menos 44 px. Se acorta la etiqueta de salida manteniendo el mismo comportamiento. Caché PWA v42.
- Verificación: check y 38 pruebas generales; botones en la misma fila a 320 y 390 px en navegador. Publicación de interfaz en gh-pages.

## 2026-12-03 · Directorio compacto

- RF05–RF08 y CP01. Tarjetas con avatar y tipografía compactos, sin huecos para instrumentos vacíos; estado activo con indicador y cuenta propia identificada. Menú contextual ⋯ uniforme para editar y eliminar, manteniendo confirmación y permisos existentes. Controles de 44 px y navegación por teclado con cierre mediante Escape.
- Búsqueda con icono, etiqueta accesible y contador de resultados; tarjetas en dos columnas en escritorio ancho. Ajuste del encabezado móvil. Caché PWA v41.
- Publicado en gh-pages. Verificación: check y 38 pruebas generales; recorrido en navegador desde Perfil → Directorio → menú → Editar ficha y búsqueda sin resultados, a 320 y 390 px y escritorio.

## 2026-12-03 · Eliminación definitiva de usuarios

- RF05–RF08 y CP01. Dirección puede eliminar otras cuentas desde Directorio y Solicitudes, incluidas pendientes, rechazadas, inactivas y otros directores. Confirmación explícita; autoeliminación bloqueada. Se mantiene la baja reversible que conserva historial.
- Se borra físicamente la fila de membresía y su hash de contraseña, sesiones, enlaces, identidades Google, suscripciones push y datos personales asociados. Los puestos de formación quedan vacíos y su versión aumenta. Los avisos de banda se conservan sin autor. El gestor que elimina asume la custodia de correcciones previas sobre otros miembros; el borrado se registra en auditoría solo con identificador. No requiere migración. Caché PWA v40.
- Se exige devolver el material antes de borrar, para conservar el inventario real. Las copias históricas externas a la base activa siguen su propia retención. La identidad externa de Firebase no permite acceso sin una membresía aprobada; se elimina la vinculación local, no la cuenta externa de Google.
- Cuenta solicitada eliminada del piloto y comprobada su ausencia y la de sus credenciales asociadas, sin guardar datos personales en Git. API desplegada y control publicado en gh-pages.
- Verificación: check, 38 pruebas generales y 32 de PostgreSQL aislado. API remota con salud ready; recurso publicado con el nuevo control. Navegador desde inicio de sesión → Gestión → Directorio → confirmación de borrado y cancelación. Las pruebas HTTP verifican borrado real, sesiones revocadas, rechazo de login, permisos, autoeliminación, material pendiente y limpieza de relaciones.

## 2026-12-03 · Botón de acceso con Google

- Se retira «Otra cuenta» y «Continuar con Google» ocupa todo el ancho en ambos formularios. Caché PWA v39.

## 2026-12-03 · Acceso móvil según la referencia

- RF05–RF08 y CP01. Se recompone la pantalla de entrada con la foto, el escudo y el panel de la referencia. El selector cambia entre Iniciar sesión y Solicitar acceso por las rutas existentes. Google sigue disponible en ambos formularios cuando está configurado. Se conserva la contraseña en el alta por correo y el campo de voz cuando corresponde.
- El acceso ocupa la altura visible en móvil y la foto absorbe el espacio restante. El panel puede desplazarse si el contenido supera la altura disponible por el teclado, los errores o el tamaño de texto. Caché PWA v38. Publicación de la interfaz en GitHub Pages.
- Se comprobó en navegador a 320 × 568, 375 × 667 y 390 × 844. Ambos formularios caben completos con Google habilitado y una voz visible en la solicitud. Se envió una solicitud de prueba desde el selector. Pasaron check y 36 pruebas.

## 2026-12-03 · Solicitudes con revisión manual y acceso sin tirador

- RF05–RF08 y CP01. El usuario elige explícitamente revisión manual por Dirección sin confirmar el correo. El piloto habilita allowManualRequests: las altas con nombre, correo, contraseña, instrumento y voz quedan pendientes, sin acceso a los datos privados hasta aprobación. Si se configura envío de correo, las nuevas altas siguen exigiendo verificación. No se marcan correos como verificados por aprobar manualmente, ni se permite vincular fichas sin confirmar identidad.
- La API distingue accessRequestsEnabled de mailEnabled. La pantalla muestra Solicitar acceso aunque no haya envío de correo; recuperación sigue dependiendo de correo configurado. Gestión muestra Revisión manual en solicitudes sin correo confirmado.
- Se elimina el pseudoelemento de la barra decorativa del panel de acceso y se ajusta el margen superior. Caché PWA v35. No cambia el esquema.
- Verificación: check, 36 pruebas generales y 30 PostgreSQL. El ensayo Edge cubre alta sin correo configurado, contraseña corta, duplicados, bloqueo de datos antes de aprobación, imposibilidad de autoaprobar, aprobación por Dirección y posterior acceso sin marcar el correo como verificado. El modo manual permanece desactivado salvo configuración explícita del servidor.
- Navegador en demo aislada: Solicitar acceso → formulario → Solicitud pendiente → revisión y aprobación por Dirección. Revisado a 390 px: sin tirador y formulario accesible. API desplegada: accessRequestsEnabled true con mailEnabled false. Se inicia la publicación en Pages.

## 2026-12-03 · Sesión persistente y acceso Google

- RF05–RF08 y CP01. Por petición del usuario, las nuevas sesiones caducan a los 365 días tanto en el piloto como en local. Se mantienen la revocación por cierre, cambio de contraseña y baja. Las sesiones existentes conservan su caducidad; se aplica el año al volver a entrar.
- El piloto migra el token de sessionStorage a localStorage para conservarlo al cerrar la pestaña o la PWA. La salida sin conexión conserva por separado el token a revocar y no lo utiliza para consultar datos; al reconectar se revoca y elimina. No cambia el esquema.
- Google deja de forzar select_account en el acceso habitual. Usar otra cuenta de Google sí abre el selector; Perfil ofrece Cerrar sesión / cambiar de cuenta. Vincular una cuenta conserva el selector y popup, sin guardar la contraseña.
- Se implementa retorno de signInWithRedirect en móvil/iPad con persistencia temporal y marcador de operación consumido una sola vez. Solo se activa si authDomain coincide con el host: el helper debe servirse en /__/auth/ según https://firebase.google.com/docs/auth/web/redirect-best-practices. CALVARIO_FIREBASE_AUTH_DOMAIN permite configurar ese dominio. GitHub Pages actual usa un dominio Firebase externo, por lo que mantiene popup: habilitar redirección móvil real queda pendiente de disponer del helper en el mismo sitio. No se realiza una migración de alojamiento en esta entrega.
- Verificación: check, 36 pruebas generales y 30 PostgreSQL. Se prueban reapertura, migración de sesión, cierre sin conexión y revocación, expiración anual, selector normal/otra cuenta, retorno único de redirect y alternativa popup. Navegador: SDK Google carga y habilita acceso, inicio de sesión de prueba, cierre/reapertura conservando acceso y salida desde Perfil. No se dispone de iPhone físico ni se completa OAuth real con una cuenta personal.
- Caché PWA v34. API desplegada con health ready; se inicia la publicación en Pages, autorizada por el usuario. La comprobación OAuth completa en iPhone sigue pendiente.

## 2026-12-03 · Conceder Dirección desde el directorio

- RF05–RF08 y CP01. Un director activo puede conceder Dirección desde Gestión → Directorio → Editar ficha a un músico activo con cuenta. Se confirma el alcance de los permisos y se registra actor, destinatario y fecha en auditoría.
- La API comprueba el rol y la membresía activa, también dentro de la transacción. Rechaza músicos sin cuenta, miembros inactivos y usuarios que ya tienen Dirección. No se modifica la contraseña ni los datos musicales. El nuevo rol se aplica en las siguientes peticiones; una sesión abierta puede necesitar recargar para mostrar Gestión.
- Verificación: check, 34 pruebas generales y 30 PostgreSQL. Cobertura de acceso anónimo, músico, autopromoción, inactivos, fichas sin cuenta, repetición, auditoría y concesión por el nuevo director. En demo aislada se recorrió el directorio, se canceló la confirmación y después se concedió el rol, visible en el listado.
- Caché PWA v33. API desplegada y health ready; se inicia la publicación del cliente en Pages. No requiere migración del esquema.

## 2026-12-03 · Material por categorías

- Se retira el código de formularios, fichas, solicitudes y préstamos visibles. Se conserva internamente por compatibilidad y se genera automáticamente para nuevas fichas.
- El inventario se agrupa por categoría y mantiene la búsqueda y los filtros. La categoría se crea al guardar el material; el campo sugiere categorías ya utilizadas.
- La ficha abre con los datos y la edición colapsados. Editar despliega el formulario y Cancelar vuelve a cerrarlo.
- Verificación: npm run check y 33 pruebas correctas. En una demo aislada se recorrió Gestión → Material → Añadir material, se creó Bombardino en Viento sin código manual y se comprobó la ficha cerrada, Editar, Cancelar y la agrupación del inventario. Caché PWA v32. También pasaron las 29 pruebas PostgreSQL. Se aplicó la migración remota al esquema 7 conservando la ficha existente y se desplegó la API, con health ready. Se publica el cliente en Pages.

El [estado y los pendientes de Calvario](estado-y-pendientes.md) recoge la cobertura actual y los requisitos añadidos el 26 de noviembre de 2026. Las entradas siguientes conservan el historial de cada entrega.

## 2026-11-27 · Partituras en filas compactas

- RF29–RF32. En el catálogo, cada parte reúne los datos a la izquierda y las acciones de icono a la derecha en una única fila. Se elimina el icono decorativo de archivo, se agrupan tamaño y estado y se conservan nombres accesibles y ayudas para Ver, Descargar y Guardar sin conexión. Las acciones miden 40 px y no saltan debajo de los datos.
- Verificado a 475 px (fila de 62 px de alto) y 320 px (texto adaptado, acciones de 42 px y sin desbordamiento). Pasaron check y las 32 pruebas generales. Caché PWA v30. Se lanza la publicación en Pages sin esperar a su finalización.

## 2026-11-27 · Barra uniforme de acciones de partitura

- Ver, Descargar y Guardar forman una barra de columnas iguales bajo los datos de cada parte, con icono sobre el texto y separadores interiores. Ver conserva el énfasis de color. Guardar mantiene el nombre accesible y la ayuda «Guardar sin conexión». El foco de teclado se dibuja dentro de la barra.
- Se comprobó en la demo a 390 y 320 px; a 320 las tres acciones tienen la misma altura y anchura (77 px), sin saltar de fila. Pasaron check y las 32 pruebas generales. Caché PWA v29. Se publica en Pages sin esperar a terminar el despliegue.

## 2026-11-27 · Visor de partituras dentro de Repertorio

- RF29–RF32 y RF37–RF40. Las acciones se compactan como Ver, Descargar y Sin conexión. Ver abre un diálogo de lectura en la misma página, con navegación entre páginas, zoom y ajuste de anchura; en móvil llena la pantalla. También se usa desde la obra, la validación y Descargas.
- Se añade pdfjs-dist 5.4.624, fijado en el lockfile, para representar el PDF en canvas sin depender del visor nativo de cada móvil. El módulo, worker, fuentes, mapas y decodificadores se sirven desde el propio sitio; la compilación los copia desde node_modules junto con su licencia. La CSP permite compilar los decodificadores WebAssembly, sin habilitar evaluación de JavaScript. La caché PWA v28 incluye el visor, sus fuentes básicas y decodificadores para leer las copias guardadas sin conexión.
- Se mantienen la descarga autenticada y el control de cuenta sobre las copias locales. El visor se destruye al cerrar, navegar o limpiar los datos privados; se libera su worker y se limita el tamaño del canvas. Los documentos visualizados no se guardan automáticamente.
- Verificación: check y 32 pruebas generales, incluido el empaquetado del visor en Pages. En la demo se abrió un PDF ficticio de dos páginas, se probó el cambio de página, zoom, cierre y regreso a Repertorio y se revisó la disposición móvil a 390 px. Se guardó el PDF y, tras detener el servidor y recargar, se comprobó su lectura dentro del visor sin conexión.
- Se publica el cliente en Pages; no se cambia el esquema ni la API remota. No se espera a terminar el despliegue, según la preferencia del usuario.

## 2026-11-27 · Espaciado de Material

- Se separan cabecera, solicitudes, filtros y resultados con un ritmo de 1,5 rem. Se elimina el margen duplicado del título de solicitudes. En móvil, Añadir material llena su fila y los filtros se apilan; en anchuras mayores los campos se alinean por la base.
- Verificado en la demo a 512 y 320 px, con resultados vacíos; sin desbordamiento horizontal a 320 px. Pasaron check y las 32 pruebas generales. La caché PWA pasa a v27. Se publica el ajuste de interfaz en Pages sin cambios en la API ni el esquema; no se espera al despliegue.

## 2026-11-27 · Publicación de cambios pendientes

- Se prepara la publicación conjunta del catálogo de instrumentos y voces, la edición de integrantes y las solicitudes de material. Los cambios de acceso con Google ya están configurados en los servicios del piloto.
- La base remota se actualiza desde el esquema 4 al 6 con las migraciones aditivas de instrumentación y solicitudes de material. El paquete de Pages y Edge se genera desde la misma copia de código. Verificación previa: check, 32 pruebas generales, 28 pruebas PostgreSQL local y revisión de los flujos en navegador.
- Se lanza la publicación de Pages y la actualización de calvario-api. Por petición del usuario, no se espera a la finalización del despliegue; la comprobación posterior de la versión publicada queda pendiente.

## 2026-11-27 · Acceso con Google activado en el piloto

- RF01–RF04, RF41 y CP01. Se habilita Google en Firebase, se registra la app web y se autoriza el dominio de GitHub Pages del piloto. Supabase conserva los identificadores públicos y la credencial Admin en secretos de Edge Functions; no se añaden credenciales al repositorio.
- La API publicada devuelve la configuración de Google y el botón de acceso carga correctamente. Se comprobó el selector de cuenta, la autenticación real y la validación por el servidor hasta el formulario de solicitud de una identidad nueva. No se envió ninguna solicitud ni se cambió su rol. Las cuentas existentes siguen requiriendo vincular Google desde Perfil tras entrar con contraseña; las altas nuevas requieren aprobación de la banda.
- Esta operación configura el acceso en la versión ya publicada. Los cambios locales de instrumentación y solicitudes de material siguen pendientes de publicación.

## 2026-11-27 · Solicitudes de material de la banda

- Ampliación de Material solicitada por el usuario, con los permisos de RF05–RF08 y las comprobaciones de CP01. Perfil → Mi material muestra solicitudes propias, préstamos activos e historial de devoluciones. Pedir material abre un diálogo con las unidades disponibles agrupadas por nombre y categoría; se pide una unidad por solicitud. Se excluyen piezas prestadas, archivadas, en reparación o fuera de servicio.
- Dirección y Administración mantienen el alta y edición de piezas desde Gestión → Material y disponen de una cola para aprobar o rechazar solicitudes. Aprobar asigna una unidad disponible del mismo nombre y categoría y registra el préstamo en una transacción. Las peticiones no reservan existencias; al agotarlas se rechazan las demás pendientes de ese grupo. El solicitante puede cancelar las pendientes propias. Las devoluciones reponen disponibilidad.
- El servidor comprueba membresía activa, permisos, propietario, estado de la petición y disponibilidad. Los músicos no reciben notas internas, peticiones ajenas ni datos de otros prestatarios. Se conservan la auditoría y las restricciones contra préstamos simultáneos de una misma pieza.
- Migraciones SQLite 008 y PostgreSQL 006; esquema PostgreSQL 6, importación de SQLite 8 y paquete upgrade-from-v5.sql. Caché PWA v26. Sin dependencias nuevas.
- Verificación: check, 32 pruebas generales y 28 PostgreSQL local. Cubren permisos, privacidad, cancelación, duplicados, aprobación concurrente, asignación de varias unidades del mismo tipo, devolución, reparación, archivo e importación de solicitudes. En navegador se recorrieron alta y edición por Administración, solicitud y cancelación por músico, aprobación por Dirección y consulta del préstamo concedido. Pendiente publicar y aplicar las migraciones en el piloto.

## 2026-11-27 · Edición musical de integrantes

- RF05–RF08, CP01. Las cuentas de Dirección y Administración consultan los integrantes en Gestión → Directorio → Editar ficha. La edición usa los instrumentos del catálogo y las voces o partes dependientes del instrumento; cambiarlo limpia la voz anterior.
- Se conserva la asignación antigua al abrir y guardar una ficha. Las asignaciones nuevas se validan en el servidor; un músico no puede consultar el directorio de gestión ni editar otros integrantes. Administración mantiene los mismos permisos que Dirección con el rol de gestión unificado existente.
- Verificado en navegador con Administración: abrir el directorio, editar un músico y guardar Bombardinos / Voz 2, visible después en la lista. Pasaron check, 31 pruebas generales y 27 de PostgreSQL local, con cobertura de edición por ambas cuentas y rechazo de combinaciones inválidas. Caché PWA v25. Pendiente publicar en el piloto.

## 2026-11-27 · Instrumentos y voces en las solicitudes

- RF01–RF08, CP01. Dirección define los instrumentos y las voces o partes de cada instrumento desde Gestión → Catálogo musical. Se admite el mismo nombre de voz en distintos instrumentos. Retirar un instrumento retira sus opciones de voz, sin modificar las fichas ni las partituras existentes.
- Las solicitudes por correo y Google seleccionan un instrumento del catálogo. Solo se muestra el selector de voz cuando el instrumento tiene voces, y entonces es obligatorio. Cambiar de instrumento limpia la voz. El servidor rechaza instrumentos ajenos y combinaciones inválidas.
- Compatibilidad provisional: mientras no se haya creado ningún instrumento, el alta conserva los campos de texto anteriores. Las voces antiguas sin asociación se identifican en el catálogo como «Sin instrumento asignado»; Dirección debe recrearlas vinculadas a su instrumento para ofrecerlas en las solicitudes.
- Migración SQLite 007 y PostgreSQL 005 (esquema 5); la compilación del piloto incluye upgrade-from-v4.sql. Caché PWA v24. No hay nuevas dependencias.
- Verificación: check, 31 pruebas generales y 27 pruebas PostgreSQL local. En navegador se recorrió Acceso → Gestión → Catálogo, se creó Bombardinos / Voz 2 y se comprobó su selección desde el alta pública. Queda pendiente publicar y aplicar la migración en el piloto.

## 2026-11-26 · Acceso a pasar lista en el detalle del evento

- Dirección encuentra «Pasar lista» debajo del título, como acción principal junto a «Editar». Antes del inicio, su lugar muestra la hora de apertura. El ajuste es de interfaz y la caché de la PWA pasa a `v23`.
- En la demo se comprobaron la disposición a 320, 390 y 1280 px, el acceso a edición, la apertura de la lista con teclado y la vista de músico. Pasaron `npm run check` y las 30 pruebas de `npm test`.

## 2026-11-26 · Lista de presencia por convocatoria

- Dirección puede activar «Pasar lista» al crear o editar un evento. La opción viene marcada en ensayos nuevos. Las convocatorias existentes conservan la lista habilitada y las presencias registradas. Una lista con marcas de presencia debe mantenerse habilitada.
- El botón del evento abre el registro para todos los miembros activos, incluidos los que no tienen cuenta. En las convocatorias futuras muestra la hora a la que se abre la lista. Gestión agrupa las listas disponibles y las futuras. El informe usa los eventos iniciados y vigentes con lista habilitada y apila los campos de fecha en móviles estrechos.
- Se añaden las migraciones SQLite 006 y PostgreSQL 004 y el paquete `upgrade-from-v3.sql`. Pasaron `npm run check`, 30 pruebas generales y 26 de PostgreSQL local. Se ejecutó el SQL de instalación y de actualización desde PostgreSQL 3 en bases aisladas. En la demo se creó un ensayo, se registró presencia desde su detalle y se comprobó el informe a 320 px.

## 2026-11-26 · Partituras desplegables en el detalle de obra

- El detalle muestra una fila plegada por partitura con instrumento, voz, tamaño y estado. Al abrirla se ven el nombre del archivo y sus acciones. Las versiones anteriores conservan su propia sección y los permisos siguen aplicándose al listado y a las acciones.
- Los recursos de la PWA se revalidan al recargar con conexión y se sirven desde la caché cuando falla la red. La caché pasa a `v22`. Se probó en la demo una obra con tres partes, la apertura con teclado, el guardado con la fila abierta, los permisos por rol y la recarga sin conexión. Pasaron `npm run check` y las 29 pruebas.

## 2026-11-26 · Repertorio desplegable por obras

- Cada obra tiene una ficha desplegable con título, autoría y recuento de las partituras visibles. Las partes aparecen ordenadas por instrumento y voz. Dirección abre el catálogo completo por defecto y puede volver a «Mis partituras». El repertorio del músico mantiene el filtro de instrumento y voz. La ficha «Ver obra» permite consultar el detalle y, para Dirección, el historial de versiones.
- Se comprobó una obra ficticia con tres partes a 320, 512 y 1280 px, la apertura con teclado y el guardado sin conexión dentro de la ficha. Con una cuenta de músico solo se mostró su parte. Pasaron `npm run check` y las 29 pruebas. La caché de la PWA pasa a `v21`.

## 2026-11-26 · Legibilidad de Asistentes y Repertorio

- Asistentes muestra los filtros en dos columnas en móvil, con el recuento separado de la etiqueta. En Repertorio, las fichas de partitura reservan una fila completa para el instrumento, la voz y el estado y sitúan los botones debajo. Se comprobaron los filtros y el buscador de asistentes, y el ancho de las fichas a 320, 512 y 1280 px. Pasaron `npm run check` y las 29 pruebas. La caché pasa a `v20`.

## 2026-11-26 · Selectores y acciones superiores

- «Mes / Lista» ocupa todo el ancho del calendario. Se comprobó la alineación en las dos vistas a 320, 390, 512 y 1280 px. Pasaron `npm run check` y las 29 pruebas. La caché de la PWA pasa a `v19`.
- Avisos y Repertorio comparten el selector de ancho completo, con dos opciones del mismo tamaño y selección destacada. En móvil, «Nuevo aviso» y «Nuevo evento» llenan su fila. En Repertorio, la descarga queda debajo de las acciones de gestión y el buscador gana anchura en pantallas estrechas. Se probaron las tres pantallas a 320, 512 y 1280 px.

## 2026-11-26 · Botones de navegación y gestión

- «Ver calendario», «Ver todos», «Repertorio» y «Descarga por lotes» tienen fondo, borde e icono. En la demo se revisaron los tamaños de móvil y escritorio y se abrieron los cuatro destinos. La caché de la PWA pasa a `v18`.
- El mismo estilo se aplica a la edición de convocatorias, las fichas del Directorio y de Material, la sustitución de partituras y el regreso a Inicio desde un error. Se probaron en la demo las cuatro acciones de gestión. Pasaron `npm run check` y las 29 pruebas.

## 2026-11-26 · Acciones de Dirección en Repertorio

- «Cargar partituras» y «Validar partituras» aparecen juntas sobre los filtros, con iconos y jerarquía de botón principal y secundario. En móviles estrechos se apilan. Se verificaron los dos destinos y la vista de músico en la demo. Pasaron las 29 pruebas de `npm test`.

## 2026-11-26 · Asistencia desde Inicio y mapa de la convocatoria

- Los iconos y textos de «Asistiré» y «No asistiré» quedan centrados en ambos estados. Se comprobó en la demo tras seleccionar cada respuesta. Pasaron las 29 pruebas y la caché de la PWA pasa a `v17`.
- El próximo ensayo con respuestas abiertas permite indicar «Asistiré» o «No asistiré» directamente desde Inicio. Si antes hay otro evento, el ensayo tiene su propia tarjeta. Se reutilizan el guardado, la cola sin conexión y el cierre de respuestas de las convocatorias. El motivo opcional se edita en el detalle.
- El detalle incorpora un mapa de Google Maps con el lugar y la localidad de la convocatoria, seguido de los accesos a Mapas y al archivo de calendario. El punto de encuentro permanece como indicación de texto. El mapa requiere conexión y la caché de la PWA pasa a `v16`.
- Pasaron `npm run check` y las 29 pruebas de `npm test`. En la demo del navegador se enviaron ambas respuestas desde Inicio, se verificó la selección tras recargar y se comprobó que carga el mapa integrado.

## 2026-11-26 · Acceso adaptable y escudo de la banda

- El acceso presenta la portada y el formulario apilados en móvil y en dos columnas desde 840 px. La portada muestra el escudo vectorial facilitado y el nombre completo «Banda de Cornetas y Tambores del Santísimo Cristo del Calvario».
- Los campos de acceso, alta y recuperación usan al menos 16 px para evitar que Safari en iOS amplíe la página al enfocarlos. Se conserva el zoom manual. El escudo se sirve en el paquete del piloto y se precarga en la caché `v15`.
- Pasaron `npm run check`, las 29 pruebas de `npm test` y la compilación del piloto. La demo se comprobó en vistas de 320 a 1440 px, incluida una vista horizontal. Se probó el acceso, la visibilidad de la contraseña y la navegación a alta y recuperación. Queda pendiente probar el foco con el teclado de un iPhone físico.

## 2026-11-26 · Login Cinemático de Stitch

- El acceso reproduce la composición móvil de «Login Cinemático · CALVARIO» con la fotografía original de Stitch, la corona, Cinzel, Plus Jakarta Sans y el formulario marfil. En escritorio se centra el marco de la maqueta. Los indicadores del dispositivo los aporta el sistema. [Proyecto de Stitch](https://stitch.withgoogle.com/projects/5747176225622362011)
- Los campos y enlaces usan los métodos configurados en Calvario. El selector de recuerdo guarda solo el correo cuando se activa y se completa el acceso. Al desactivarlo se borra el correo guardado. El acceso con Google queda deshabilitado cuando el proveedor no está configurado.
- La fotografía y Plus Jakarta Sans se sirven desde el mismo origen y se incluyen en la caché `v14`. El paquete estático incorpora la licencia SIL OFL de la fuente. [Plus Jakarta Sans en Google Fonts](https://fonts.google.com/specimen/Plus+Jakarta+Sans)
- Pasaron `npm run check` y las 29 pruebas de `npm test`. La demo se comprobó en móvil y escritorio, con acceso, visibilidad de contraseña, recuerdo del correo, solicitud y recuperación. La publicación se inicia mediante `gh-pages`.

## 2026-11-26 · Renovación visual de Calvario

- RF09–RF15, RF17–RF24 y RF29–RF41. Se revisaron las 16 pantallas de [Calvario PWA Gestión Banda en Stitch](https://stitch.withgoogle.com/projects/5747176225622362011). Inicio, Calendario, Repertorio, Avisos, Perfil y las herramientas de Dirección comparten tipografía Inter, identidad en Cinzel, fondo marfil y acentos rojos y dorados. Las composiciones se adaptan al ancho de pantalla y muestran los estados, datos y permisos de la aplicación.
- El acceso usa un panel fotográfico con el escudo de la banda y un formulario con etiquetas visibles. La portada es una ilustración fotográfica generada con ImageGen e integrada como JPEG local en `public/login-hero.jpg`. La misma composición acompaña la solicitud, la recuperación y los estados de la cuenta.
- La navegación utiliza barra inferior en móvil y barra lateral en escritorio. Las animaciones de entrada y de interacción respetan `prefers-reduced-motion`. La foto se incluye en el paquete del piloto y en la caché `v13` de la PWA. El cambio no requiere migraciones.
- Pasaron `npm run check` y las 29 pruebas de `npm test`. Se revisó en navegador la demo aislada en móvil y escritorio, en tema claro y oscuro, con sesiones de músico y Dirección.
- El código de la entrega es `59fa4c5`. GitHub Pages publica `6a492ef` desde `gh-pages`. Se comprobó que la pantalla de acceso abre en la URL pública, que la portada y la caché `v13` coinciden con el paquete y que la API responde desde ese origen. [Despliegue de GitHub Pages](https://github.com/AntonioMC12/bct_calvario/actions/runs/45851380226)

<details>
<summary>Instrucción de ImageGen para la portada</summary>

> Use case: photorealistic-natural. Asset type: editorial photograph for the sign-in page of Calvario, a Spanish cornet and drum band. Primary request: a richly textured close-up of a polished brass Spanish marching cornet resting diagonally over folded black wool band uniform fabric with a restrained dark-crimson seam. Single instrument, authentic compact tubing and warm brass reflections. Style: premium editorial still-life photography, calm and contemporary, realistic materials. Composition: vertical 2:3, cornet centered slightly to the right, bell pointing towards the upper right, instrument visible in the middle half for a horizontal mobile crop, charcoal negative space in the lower third for overlaid web lettering. Lighting: soft directional late-afternoon stage light, deep garnet and near-black shadows, muted champagne-gold highlights. No people, logos, insignia, text, graphics, or watermarks.

</details>

## 2026-11-26 · Publicación del piloto con Dirección e inventario

- GitHub Pages publica `f35c9cf` desde `gh-pages` y sirve los archivos de la PWA con caché `v12`. El código de la entrega es `ab7f2df`.
- Supabase se actualizó del esquema 1 al 3 antes de desplegar `calvario-api`. Se guardó una copia lógica cifrada fuera de Git y se comprobó su restauración en PostgreSQL aislado, incluidas las huellas de los PDF.
- La API publicada devuelve `ready`, responde desde el origen de Pages y exige sesión para el inventario. Se conservaron los recuentos de miembros y archivos, y el esquema sigue privado. El asesor de seguridad de Supabase no detectó incidencias.
- Quedan por validar los proveedores reales de Google, correo y Web Push y completar la aceptación del piloto en dispositivos físicos.

## 2026-11-26 · Dirección, inventario y repertorio autorizado

- DP02 y RF01–RF08. Administración se integra en Dirección. La migración conserva los identificadores y las sesiones de las cuentas. Dirección vincula una solicitud de correo verificado o Google a una ficha sin cuenta al aprobarla. Se mantienen el perfil musical, la presencia, las asignaciones de material y la identidad de acceso.
- Dirección registra inventario por pieza, préstamos a miembros activos y devoluciones. Se rechazan préstamos simultáneos de la misma pieza y el archivo conserva el historial. El catálogo editable ofrece sugerencias de instrumentos, voces y géneros y admite los valores libres existentes.
- RF29–RF32 y CP07. Los músicos acceden a las partituras vigentes de su parte en el catálogo, por enlace directo y en ZIP. La app depura las descargas internas al actualizar el catálogo. Dirección puede sustituir un PDF y consultar las versiones anteriores. La sustitución se publica solo tras validar la nueva versión.
- Se añade `pdf-lib` para comprobar la estructura, el acceso a las páginas y el cifrado durante la carga. `fflate` genera el ZIP sin volver a comprimir los PDF y el servidor lo entrega leyendo un PDF cada vez. Los adjuntos de eventos mantienen su política de acceso.
- La migración SQLite 005 y la de PostgreSQL 003 conservan los datos. La compilación genera el esquema completo y las rutas de actualización desde PostgreSQL 1 y 2. La importación acepta copias SQLite 3, 4 y 5. La caché de la app pasa a `v12`.
- Pasaron `npm run check`, 29 pruebas generales y 25 de PostgreSQL local. Se ejecutaron el SQL de instalación y los dos SQL de actualización sobre bases aisladas. Deno comprobó el paquete Edge. En el navegador se verificaron inventario, catálogo, vinculación de solicitud, sustitución de PDF y el contenido de los ZIP completo y por selección. Quedan la configuración y la aceptación con el piloto real.

## 2026-11-26 · Miembros sin cuenta y directorio

- RF01, RF05, RF08 y RF22–RF24. Administración y Dirección pueden crear fichas sin cuenta desde Gestión → Directorio, editar los datos de músicos activos y darles de baja. Para dar de alta una ficha basta el nombre. Instrumento y voz son opcionales y siguen siendo texto libre hasta definir el catálogo (DP01).
- Las fichas sin cuenta se incluyen en presencia, informes y formaciones. Las usan las mismas referencias que las membresías con cuenta, con correo vacío en base de datos y acceso por contraseña deshabilitado. Los avisos se destinan a las cuentas activas. La baja conserva las anotaciones y revoca sesiones y enlaces temporales. Queda pendiente vincular una ficha a una futura solicitud de acceso sin duplicar el miembro.
- La migración SQLite 004 y la de PostgreSQL 002 conservan las referencias existentes. El paquete del piloto incluye `upgrade-from-v1.sql`. La importación acepta copias SQLite de las versiones 3 y 4. La caché de aplicación pasa a `v11`.
- Pasaron `npm run check`, 24 pruebas generales y 20 de PostgreSQL local. En navegador y con una demo aislada se creó y editó una ficha, se registró su presencia en un ensayo y se comprobó que seguía en el informe después de la baja.

## 2026-11-24 · Permisos de Administración y Dirección

- DP02. Administración y Dirección comparten los permisos de gestión en la interfaz y la API. Ambos roles pueden gestionar formaciones, asistencia, obras, partituras y avisos. Los motivos privados de ausencia son visibles para quien los escribió y para ambos roles de gestión. El informe de asistencia sigue siendo agregado.
- Los perfiles mantienen sus nombres y los músicos conservan sus permisos. El cambio no requiere migración y actualiza la caché de la PWA a `v10`.
- Se comprobó en navegador que ambos roles tienen las mismas herramientas y acceden a los motivos privados, con una cuenta de músico como control. Pasaron `npm run check`, 22 pruebas generales y 18 de PostgreSQL.

## 2026-11-24 · Carga de partituras por dirección

- RF31–RF32. Dirección puede entrar en Carga de partituras, crear obras y subir PDF en lotes. El catálogo de gestión muestra obras aún sin archivos para que puedan usarse como destino. Editar los datos de una obra existente sigue reservado a administración. Los PDF nuevos quedan privados hasta que dirección los valide expresamente.
- Se comprobó en navegador el recorrido completo de carga y validación por dirección, incluida la visibilidad para el músico después de validar. Pasaron `npm run check`, 22 pruebas generales y 18 de PostgreSQL. La caché de la PWA pasa a `v9`.

## 2026-11-24 · Selector de tema

- RF37–RF40. Perfil permite elegir tema Claro, Oscuro o Sistema. La preferencia se guarda en el navegador y se aplica antes de cargar los estilos. El modo Sistema sigue los cambios del dispositivo y la caché de la PWA pasa a `v8`.
- Se comprobaron los tres modos, la persistencia, la sincronización entre pestañas y el cambio sin conexión. Pasaron `npm run check` y las 21 pruebas de `npm test`.

## 2026-11-24 · Rediseño de las pantallas restantes

- RF01–RF08 y RF41. Acceso, solicitud, verificación, recuperación y estado de la cuenta usan el diseño de Calvario. Perfil reúne historial, descargas, ajustes y herramientas del rol. El directorio interno permite buscar componentes y las solicitudes conservan la verificación previa a la aprobación.
- RF21–RF28. Dirección dispone de un selector de convocatorias, lista de presencia con filtros y totales, e informe por fechas, tipo, instrumento y voz, con CSV e impresión a PDF. Hasta validar el alcance definitivo de DP05, el informe se reserva a dirección, excluye motivos y nombres, y cuenta parejas de evento y componente con alguna anotación. La tasa se calcula sobre la presencia comprobada. Administración puede reordenar filas de formación y descartar cambios antes de guardar.
- RF29–RF36. El repertorio agrupa por género y da acceso a las copias sin conexión. Administración puede crear y editar obras y cargar lotes de PDF. Dirección dispone de una cola de validación y un editor de comunicados con borrador durante la sesión, vista previa, convocatoria vinculada y recuento agregado de lecturas. Se mantiene como audiencia la banda activa y el seguimiento agregado se reserva a dirección mientras se valida DP10.
- Las maquetas son referencias de interfaz. La presencia conserva los estados oficiales de RF22 y se distingue de la intención. La difusión conserva el canal interno y el push opcional de RF36. Los cambios no requieren migración y actualizan la caché de la PWA a `v7`.
- Se verificaron los tres roles en navegador con una demo aislada: solicitud, directorio, formaciones, carga y validación de partituras, presencia, informe y exportación, publicación y lectura de avisos y descarga local. Pasaron `npm run check`, las 21 pruebas de `npm test` y las 17 de `npm run test:postgres`.

## 2026-11-24 · Rediseño de Inicio, Calendario y Detalle de evento

- RF09–RF15, RF17–RF24 y RF33–RF40. Las tres vistas siguen las propuestas de Calvario PWA Gestión Banda en Stitch. Inicio destaca la próxima convocatoria y muestra avisos pendientes y partituras acordes al instrumento. Calendario conserva las vistas Mes y Lista. Detalle reúne convocatoria, asistencia, asistentes y documentos.
- La navegación usa cinco destinos en móvil y una barra lateral en escritorio. Los avisos sin leer se cuentan con los datos de la sesión. Las acciones de administración y dirección conservan sus condiciones de rol, estado del evento y conexión. La interfaz usa recursos locales y actualiza la versión de la caché de la PWA a `v6`.
- Se verificaron en la demo aislada los tres roles, las vistas del calendario, el guardado de asistencia y su privacidad, la lectura de avisos, la apertura de PDF y la descarga ICS. También se comprobó la recarga sin conexión y la sincronización de una respuesta al volver a conectarse. Pasaron `npm run check` y las 19 pruebas de `npm test`.

## 2026-11-24 · Piloto alojado

- GitHub Pages sirve la [PWA del piloto](https://antoniomc12.github.io/bct_calvario/) desde `gh-pages`. La compilación publica una lista cerrada de recursos estáticos y configura la URL de Supabase. El manifiesto y el service worker respetan la ruta `/bct_calvario/`.
- Una Edge Function adapta la API de Calvario a Deno y reutiliza las consultas y las reglas de autorización. PostgreSQL conserva el esquema privado. Pages envía un identificador revocable de sesión en una cabecera. Las descargas privadas requieren la misma sesión.
- La prueba de integración genera los dos paquetes y verifica con PostgreSQL local el acceso desde Pages, el rechazo de otro origen, la autenticación y revocación de sesión y la URL de recuperación. Se comprobó la resolución de dependencias del paquete Edge con Deno.
- El esquema privado y la función `calvario-api` están desplegados en el proyecto `vsmmpccqaywetuiyhevm`. La comprobación de salud devolvió `ready`. Los roles `anon` y `authenticated` carecen de acceso al esquema y el asesor de seguridad de Supabase no notificó incidencias.
- Se comprobó el formulario publicado y, contra la API remota con el origen de Pages, el inicio de sesión de la cuenta ficticia de dirección, la consulta de su panel, el cierre y la revocación. Google, la entrega de correo y los trabajos programados de push requieren configuración y pruebas aparte.

## 2026-11-24 · Base de datos Supabase v0.5

- Se añadió PostgreSQL como opción del servidor y se conserva SQLite para desarrollo y demo. `pg` conecta al esquema privado `calvario` mediante TLS con certificado verificado. La API de Calvario conserva la autorización y Firebase sigue identificando a quienes usan Google.
- Las escrituras relacionadas se agrupan en transacciones. PostgreSQL usa un bloqueo de transacción para coordinar escrituras como cambios de asistencia y asignación de trabajos push. La demo sigue usando las transacciones SQLite.
- `db:setup` prepara el esquema, `db:check` prueba la conexión y `db:import` importa una copia SQLite de esquema 3 a un destino vacío. Verifica relaciones, recuentos y huellas de los PDF. Las sesiones, enlaces de uso único, suscripciones y envíos pendientes no migran.
- Las pruebas PostgreSQL usan PGlite como dependencia de desarrollo y pasan por el cliente de red `pg`. Cubren los flujos existentes y la recuperación de una cuenta y de su PDF tras importar. Falta ejecutar la comprobación de conexión contra el proyecto real y ensayar su copia y restauración.
- Los PDF permanecen en la base privada y consumen espacio de PostgreSQL. Moverlos a Supabase Storage requeriría trasladar los binarios y conservar el control de acceso del servidor.

## 2026-11-24 · Google y Web Push v0.4

- RF01–RF04 y RF41. Firebase Authentication verifica el acceso con Google. SQLite conserva el rol, el estado y el historial. Las cuentas existentes se vinculan solo tras confirmar su contraseña y seleccionar el mismo correo. Las altas nuevas completan su solicitud y pasan por aprobación. Las cuentas de baja no reciben sesión de Google.
- RF33–RF36. Cada dispositivo opta por push desde su perfil. La migración 003 añade las identidades y una cola persistente con reintentos. El aviso se escribe junto con la cola y sigue consultable si falla el envío. El texto de pantalla bloqueada es genérico. El cierre o la caducidad de la sesión retiran la suscripción y la lectura se confirma en la bandeja. Las copias de seguridad conservan identidades, pero limpiar sesiones también retira suscripciones y trabajos en cola.
- El SDK web de Firebase se carga desde su CDN solo cuando está configurado. El SDK Admin verifica las credenciales en servidor. `web-push` prepara el envío VAPID. Las dos integraciones son opcionales y los datos de la banda siguen en SQLite.
- Pasaron 16 pruebas automatizadas. En Chrome, con el proveedor simulado, se comprobó la vinculación, la entrada con Google, el alta y la baja de una suscripción push y la presentación del aviso por el service worker. Quedan por activar el proveedor de Google en un proyecto real, probar el envío Web Push en dispositivos físicos y validar el flujo de vinculación con dirección.

## 2026-11-23 · Correo técnico y acceso v0.3

- RF01–RF04. El alta nueva por contraseña requiere confirmar su correo antes de la aprobación. La migración SQLite 002 conserva el acceso y las solicitudes de v0.2. El correo verificado acredita el buzón y la aprobación sigue siendo tarea de administración o dirección.
- Los enlaces de confirmación y recuperación se canjean mediante una acción explícita. Los tokens se almacenan como huellas. La caducidad de prueba es de 24 horas para confirmar y 30 minutos para recuperar. La recuperación responde igual para direcciones existentes y desconocidas, invalida enlaces y sesiones, y conserva rol e historial.
- Nodemailer es la primera dependencia de ejecución. Se usa para SMTP con TLS cuando se configura un proveedor. La demo usa archivos de buzón y las pruebas usan destinatarios ficticios. La aplicación admite un origen HTTPS configurado detrás de un proxy que entrega la cabecera `Host`. El servidor sigue escuchando en la interfaz local.
- Pasaron 12 pruebas automatizadas. En Chrome se recorrió el alta, confirmación desde el buzón, aprobación, cambio de contraseña y revocación de la sesión anterior. El dominio real, las credenciales SMTP y la entrega con un proveedor quedan por validar en el piloto.
- Siguiente entrega de acceso. Cerrar DP16 y conectar Google, conservando una sola membresía por persona. El envío push sigue pendiente y se mantiene separado del correo técnico.

## 2026-11-23 · Primer núcleo funcional

Las referencias de producto son la ERF 1.1, el manual de marca 1.1 y el brief de pantallas 1.0. Los PDF se conservan en la carpeta de documentación original. Se sigue la matriz confirmada de la ERF. Los valores de trabajo sujetos a DP sirven para desarrollo y prueba con datos ficticios.

### Cobertura actual

| Área | Implementación local | Pendiente de aceptación o desarrollo |
| --- | --- | --- |
| RF01–RF08, RF41 · Acceso | Solicitud, confirmación de correo, aprobación o rechazo, autenticación local y recuperación, sesiones y separación de roles, contactos restringidos, retirada de acceso mediante CLI local. | Entrega con SMTP real, catálogo y edición de perfiles, Google y vinculación, reglas de baja desde la app. DP01, DP02, DP12 y DP16. |
| RF09–RF15 · Eventos | Mes y lista, ficha, creación, edición, cancelación, avisos automáticos, PDF privado, mapas y copia ICS. | Validar campos, importación ICS en los calendarios del piloto y política de documentos. DP04 y DP09. RF16 permanece como propuesta. |
| RF17–RF24 · Asistencia | Tres estados de intención y motivo privado, lista con filtros, corrección por dirección, presencia separada, historial propio y resumen para dirección. | Validar periodos de corrección, lectores del informe y formato de exportación. DP03 y DP05. |
| RF25–RF28 · Formaciones | Edición por administración, 1–12 columnas y hasta 240 posiciones, mover o intercambiar, advertencia de retiradas, guardado con versión, copia independiente y plantillas de posiciones. | Validar visibilidad, rango y contenido de plantillas. DP02, DP06 y DP07. |
| RF29–RF32 · Partituras | Catálogo buscable por título, autoría y género, selección personal por instrumento y voz, lote con resultado individual, PDF privado y validación de distribución por dirección. | Reglas de sustitución y versiones, límites reales del archivo y validación de estructura completa del PDF. DP08 y DP09. |
| RF33–RF36 · Avisos | Bandeja, publicación manual por dirección, audiencia activa, confirmación de lectura y recordatorio interno configurable. | Web Push, seguimiento agregado y política de audiencias. DP10. |
| RF37–RF40 · PWA | Pantallas adaptables, manifiesto, recursos públicos guardados, datos recientes, partituras guardadas por cuenta, cola de intención, reintento con versión, indicador de conflicto y limpieza al cerrar sesión. | Validar límites, instalación, actualización, caducidad y almacenamiento en dispositivos reales. DP03, DP11 y DP12. |

### Decisiones de desarrollo

- JavaScript nativo y Node.js 24 con el módulo SQLite integrado para ejecutar el núcleo de forma reproducible. Los PDF se guardan privados en SQLite, junto con su huella y estado. El alojamiento y los proveedores siguen pendientes en DP13.
- Los roles excluyentes aplican el mínimo de la matriz. Solo administración edita formaciones y carga partituras. Solo dirección corrige a otros, registra presencia, publica avisos y valida partituras. Los responsables se aprovisionan mediante CLI local, sin asignación de roles desde la interfaz. La baja operativa se limita a músicos.
- Se guardan instantes UTC y se muestran en Europe/Madrid. Los cambios propios se aceptan durante el día de inicio según la hora del servidor y se cierran en una cancelación. El servidor rechaza versiones en conflicto. Un reintento de la última operación aceptada recibe el mismo resultado sin escribir de nuevo. Como regla de prueba, la presencia puede registrarse desde que empieza un evento sin cancelar.
- Los adjuntos son PDF de hasta 5 MiB. Un lote admite hasta 20 PDF y conserva el resultado por archivo. Se detectan duplicados por contenido y asignación. La distribución del archivo musical requiere validación del director.
- El recordatorio es opcional y su formulario propone 120 minutos al activarlo. Se aplica solo a eventos sin cancelar y todavía futuros. Cambiar el inicio o la antelación recalcula la programación. La lectura requiere confirmación expresa.
- Para la prueba local, la instantánea offline se puede abrir durante 24 horas. Incluye eventos de los últimos 30 y próximos 90 días, hasta 50 avisos de los últimos 30 días y el catálogo publicado. Se pueden guardar hasta 20 partituras por cuenta. La sesión se revisa al reconectar. Una salida sin red retira los datos de la app y revoca la sesión en servidor al recuperar conexión. Las copias exportadas quedan bajo control de quien las descargó.
- Paleta roja y negra normalizada, neutros cálidos, escudo original, Inter funcional, Cinzel en la marca, navegación inferior móvil y lateral en escritorio. Los iconos de instalación se derivan del escudo, manteniendo proporción y colores.

### Verificación

- `npm run check` y `npm test` validan sintaxis y ocho recorridos de integración HTTP. Incluyen cuentas pendientes e inactivas, roles separados, privacidad de motivos y archivos, reintentos, reversión de una lista de presencia inválida, concurrencia de formación, recordatorios y lectura individual de avisos.
- Chrome en escritorio y con tamaño de pantalla móvil. Se probaron el acceso, la consulta y el filtrado de asistentes, la asistencia en línea y en modo avión, la recarga sin red, la sincronización, el conflicto con una corrección de dirección, la lectura de avisos, el PDF en línea y guardado, la salida sin red con limpieza local, la formación y la aprobación de altas.
- Se comprobó la integridad de una copia de la demo con miembros, eventos y PDF. La copia no incluye sesiones activas.

### Siguiente fase

1. Validar las DP de acceso, roles, asistencia y archivos con dirección. Mantener AM01–AM04 y RF16 en el alcance propuesto.
2. Preparar proveedor de identidad y correo técnico, HTTPS, almacenamiento y entorno de piloto. Incorporar el envío push con una cola de trabajo y conservar la bandeja interna.
3. Ejecutar el piloto CP01–CP14 en los dispositivos acordados, incluida la instalación en iOS y Android, el manejo de conflictos y la restauración operativa.

## 2026-11-23 · Base inicial

Commit `baf75c2`. «Hola mundo», servidor de desarrollo sin dependencias, README, exclusiones de Git y guía para agentes. Subido a `main`.
