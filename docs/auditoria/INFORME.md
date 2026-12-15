# Auditoría integral de Calvario

15 de diciembre de 2026 · Copia de trabajo v83 sobre main ccf05a1 · Evaluación local

Este informe conserva el diagnóstico de partida. Para consultar las correcciones posteriores y sus pruebas, ver [resultados v84](RESULTADOS.md).

## Decisión recomendada

**Proteger el trabajo de músicos y responsables antes de ampliar el producto.** La misma lista puede aceptar dos respuestas incompatibles para un músico y confirmar ambas. Además, reconectar o subir un documento puede descartar cambios de una convocatoria. Priorizar B01–B05 antes de la siguiente publicación. La publicación y las nuevas funciones quedan pendientes de decisión.

La primera ampliación que probaría es **abrir la partitura propia desde el repertorio de la convocatoria**. Hoy la banda define el orden de las obras y el músico tiene sus PDF autorizados, pero la ficha solo ofrece los controles de grabación. El cambio conectaría dos funciones existentes y permitiría medir si disminuye el tiempo para empezar a tocar.

- [Backlog con impacto, esfuerzo, dependencias y aceptación](BACKLOG.md)
- [Plan de ejecución y decisiones de producto](ROADMAP.md)
- [Pruebas, capturas y límites de la evaluación](EVIDENCIAS.md)
- [Seguimiento del bloque anterior y del actual](PROGRESO.md)

## Base de evaluación

Se contrastaron la especificación funcional v1.1, el manual de marca v1.1 y el brief de pantallas v1.0 de la carpeta original de PDF con README, historial de desarrollo, código, pruebas y demo. Para el comportamiento vigente se tuvieron en cuenta los cambios posteriores. Por ejemplo, la respuesta propia sigue abierta hasta terminar el día del inicio en Madrid, los permisos son por cargo y el músico recibe las partes autorizadas, incluidas las segundas voces. Recuperar literalmente el borrador anterior introduciría regresiones.

Se usaron tres cuentas ficticias, dos con Dirección General y una de Músico. Se revisó la distribución de permisos de los demás cargos en código y pruebas. Los resultados describen la versión local. Faltan observación de usuarios, datos de uso real y aceptación del piloto. Las propuestas de valor son hipótesis para validar con la banda.

## Recorridos y cobertura

| Área | Qué funciona y conviene conservar | Hallazgo o decisión | Evidencia |
| --- | --- | --- | --- |
| Acceso y cuenta · RF01–04, RF41 | Aprobación, recuperación, cambio de cuenta, identidad externa y sesión en memoria. | El alta se recorta al ampliar texto. La revocación y el acceso de Google necesitan ensayo físico. | B03, B05, V01 |
| Directorio y permisos · RF05–08 | Vincular fichas sin cuenta conserva presencia. El Director General asigna cargos. Hay pruebas de bajas, autoeliminación y préstamos. | Las preferencias temporales deben reiniciarse al cambiar de titular. Distinguir alta, baja y borrado en la formación de responsables. | B03, V01 |
| Inicio y calendario · RF09–12 | Respuesta rápida, vistas Mes, Lista y Semana Santa, recordatorio y cancelación. | El formulario de convocatoria pierde trabajo. Las actividades repetitivas se podrían preparar a partir de otra. | B02, B04, E02 |
| Ficha, itinerario y archivos · RF13–16 | Enlace a mapas, ICS, trazado GeoJSON, documentos, obras ordenadas y audio. | CP13 queda parcial. La partitura exige buscar la obra en otro lugar. No se comprobó la importación ICS externa. | E01, V01 |
| Intención y presencia · RF17–24 | Estados separados, motivos privados, correcciones, lista por filtros, registro masivo e informe exportable. | La intención controla versiones y la presencia puede sobrescribirse. El informe no representa a quien nunca tuvo marca. | B01, B06, B07 |
| Formaciones · RF25–28 | Cuadrícula por evento, selección, intercambio, copia y plantillas sin personas. Protección frente a versiones antiguas. | Validar visibilidad antes de mostrar posiciones a músicos. En móvil la cuadrícula y la asignación quedan separadas verticalmente. | E04, V01 |
| Repertorio · RF29–32 | Catálogo, PDF por parte y voz, segunda voz, aprobación, historial, ZIP, visor y copia local. | Corregir filtros heredados y objetivos táctiles. Completar la transición de etiquetas a identificadores con casos ambiguos. | B03, B08, T03 |
| Avisos · RF33–36 | Bandeja, confirmación, recuento agregado, audiencias y encuestas. Abrir la convocatoria puede confirmar avisos relacionados. | El texto de recordatorio puede incluir el título. Difiere de la descripción genérica del README. Revisar la expectativa de privacidad. | B09, E03 |
| PWA · RF37–40 | Caché por cuenta, hora de actualización, PDF offline y cola de intención con clave y versión. | El conflicto se conserva pero el aviso general ofrece un reintento ineficaz. El cambio de versión con cola necesita un ensayo específico. | B06, T02 |
| Material | Solicitud, cancelación, resolución, préstamo, devolución y archivo. Hay pruebas de existencias y solicitudes duplicadas. | Falta decidir si la banda necesita fechas de devolución. Evitar recordatorios sin validar el proceso. | E05 |

## Seguridad, privacidad y consistencia

- **RNF01 y RNF08.** La autorización se distribuye entre `src/roles.js`, `server/api.mjs` y los módulos de dominio. Director Musical gestiona eventos, asistencia y repertorio. Personal gestiona asistencia, Material gestiona inventario y Comunicación gestiona eventos. Tesorería tiene reservado el permiso de cuotas. Otro y Músico conservan el acceso básico. Las pruebas cubren visibilidad de contactos y motivos, archivos directos, ZIP, baja y operaciones sensibles. Existen registros de auditoría en el servidor. Mantener pruebas por permiso al añadir cualquier ruta.
- **RNF02.** La aplicación alojada conserva una sesión de hasta 365 días. La copia de consulta caduca a las 24 horas, limita eventos a una ventana de 30 días pasados y 90 futuros y conserva hasta 50 avisos de los últimos 30 días. Se omiten correo y motivos del resumen de eventos. La cola puede contener el motivo propio pendiente. La caducidad de lectura no equivale por sí sola a eliminación física. Acordar DP12 para equipos compartidos, fin de sesión, cuenta inactiva y copias exportadas fuera de la PWA. El hallazgo B03 afecta al texto del filtro. No se observó lectura de partituras de otra cuenta.
- **RNF03.** La protección de intenciones, eventos y formaciones ofrece un patrón reutilizable. Para presencia, una transacción serializa escrituras pero no detecta que la segunda persona partió de datos antiguos. La unidad de conflicto debe ser el componente dentro del evento para conservar el trabajo en filas distintas.
- **RNF07.** Hay utilidad de copia SQLite que comprueba integridad, relaciones y huellas de PDF. Las pruebas de migración/importación no acreditan una restauración actual de PostgreSQL con todas las grabaciones. Medir pérdida y tiempo de recuperación en un entorno aislado antes de asumir los objetivos propuestos de 24 horas y un día laborable.

## Experiencia y sistema de diseño

La aplicación tiene una base coherente de rojo, marfil y tonos cálidos, iconografía compartida, Cinzel en marca y titulares destacados e Inter como texto base. El acceso utiliza además Plus Jakarta Sans y su propia variación de rojo. Preservar el tratamiento fotográfico y documentar esta excepción. El manual propone rojo #D3070E, negro #0B0B0B, marfil #F4F0E8 y oro #9E8054. La interfaz incluye variantes para superficies, estados y tema oscuro. No se justifica sustituir toda la paleta.

| Patrón | Decisión propuesta | Prueba de diseño |
| --- | --- | --- |
| Acción principal | Mantener una acción dominante por grupo. Conservar texto junto al icono cuando hay espacio y nombres accesibles en botones compactos. | Probar con teclado, ampliación y ambas apariencias. Medir la zona interactiva completa. |
| Formulario | Reutilizar campos, mensajes y `bindForm`. Separar el estado de edición de las actualizaciones de red. | Al fallar el envío permanecen los valores. Con texto ampliado se alcanza el último control. |
| Estado y avisos | Mostrar qué se guardó localmente, qué aceptó el servidor y qué requiere intervención. Retirar mensajes antiguos cuando cambia la conexión. | Un conflicto tiene una acción de revisión, un error transitorio tiene reintento. Singular y plural correctos. |
| Navegación | Conservar la barra inferior para cinco destinos y el menú lateral desde 780 px. Usar Perfil para las herramientas por cargo en móvil. | Un único destino activo y el mismo contexto al rotar. Evitar reconstruir la edición en curso. |
| Datos densos | Mantener lista alternativa al mes, búsqueda de componentes y desplazamiento interno en formaciones. | La página no desborda horizontalmente. La selección de casilla es identificable con teclado y táctil. |

## Rendimiento, arquitectura y operación

En la demo pequeña el inicio fue rápido. El principal riesgo de crecimiento es que `dashboard()` recupera conjuntamente avisos, calendario, catálogo, opciones y perfil. Las consultas de avisos y `eventList()` carecen de ventana temporal. El recorte posterior en `cacheDashboard()` reduce almacenamiento, pero la respuesta ya viajó al cliente. Medir por volumen antes de paginar. Al hacerlo, preservar contadores, historial e informes.

La PWA precarga 58 recursos. PDF.js y el escudo pesan una parte importante. No retirar el visor de la caché sin demostrar que se puede abrir una partitura guardada tras reiniciar en modo avión. `sw.js` usa una lista manual, activación inmediata y red con respaldo de caché. Probar actualización con dos pestañas y una respuesta en cola.

La separación entre cliente, servidor y herramientas es útil. `main.js` coordina sesión, navegación, sincronización y vistas. `management.js` reúne varios editores y `styles.css` contiene la mayoría de los estilos. El primer límite de refactorización debería ser la conservación de estado de edición, donde ya hay fallos medidos. Evitar una reescritura general. El repositorio no incluye flujos en `.github/workflows`. Se desconoce si hay automatización externa.

## Qué medir con la banda

| Objetivo | Indicador propuesto | Línea base disponible |
| --- | --- | --- |
| Integridad de la lista | Escrituras antiguas aceptadas sin aviso en el caso de dos responsables | 1 de 1 intento conflictivo |
| Continuidad de edición | Borradores que sobreviven a corte y retorno de red | 0 de 4 tamaños en la prueba de título |
| Preparar un ensayo | Tiempo y acciones desde la ficha hasta leer la parte propia | Medir con músicos antes de E01 |
| Calidad del informe | Convocados con presencia comprobada sobre total convocado fiable | Requiere acordar el denominador histórico |
| Operación | P95 de consultas principales, duración de restauración y pérdida máxima observada | Solo hay medición local de recarga. Faltan carga representativa y restauración |

Registrar tiempos y recuentos agregados sin almacenar nombres, búsquedas, motivos de ausencia ni títulos de convocatorias en métricas. Ningún objetivo de producción queda certificado por estas pruebas.
