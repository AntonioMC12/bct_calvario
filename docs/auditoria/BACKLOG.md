# Backlog de Calvario · 15 de diciembre de 2026

## Primer bloque cerrado

Reconstrucción local a partir de los requisitos existentes y de fallos observados en ccf05a1. No existía un backlog previo en esta copia. No implica aprobación de nuevas funciones.

| ID | Prioridad | Requisito y aceptación | Estado |
| --- | --- | --- | --- |
| A1 | P0 | RF01–04. El acceso alojado arranca aunque el navegador deniegue localStorage y sessionStorage. La sesión en memoria se puede cerrar. | Verificada |
| A2 | P1 | RF01–04, RF41. Con credenciales incorrectas a 568 × 320 el mensaje queda en la imagen, sin tapar controles ni cortar texto. | Verificada |
| A3 | P2 | RF05–06, DP02. Directorio indica una sola sección actual, también al cruzar el umbral de 780 px. | Verificada |
| A4 | P2 | RF06, RF16, DP02. Conciliar las propuestas antiguas con los cargos, repertorio y encuestas que ya existen. | Verificada |

Los pendientes de producto y pruebas físicas siguen en [Estado y pendientes](../estado-y-pendientes.md). No se incluyen en el porcentaje de estas correcciones.

## Auditoría integral · 20 entradas nuevas

**Cierre local de las fases 1–3.** B01–B09 y T01–T04 verificadas en la copia v84. La descripción de cada problema corresponde a la situación inicial. Consulta [resultados y límites](RESULTADOS.md). V01 y V02 siguen bloqueadas. E01–E05 están pendientes de aprobación.

Ver [informe](INFORME.md) y [evidencias](EVIDENCIAS.md). El estado se refiere a la ejecución de la solución. Un fallo reproducido sigue **Pendiente** hasta corregirlo y verificarlo. No se detectó una incidencia P0 que detenga a toda la banda en la muestra. P1 afecta a integridad, privacidad, acceso o aceptación del piloto. P2 mejora un flujo frecuente o reduce un riesgo. P3 requiere validar demanda.

Estimación orientativa en días de una persona, con prueba local incluida. S hasta 1 día, M entre 2 y 4, L entre 5 y 10. Se excluyen esperas, contratación y pruebas de campo. Cada fila indica sus dependencias. Los códigos E son propuestas sin aprobación. T y V separan trabajo técnico y validación de operación.

### Correcciones y decisiones de interfaz

| ID · prioridad · tamaño | Estado | Problema e impacto | Dependencia y aceptación |
| --- | --- | --- | --- |
| B01 · P1 · L | Verificada | Dos responsables guardan valores incompatibles para la misma persona. El último reemplaza al primero sin aviso. | RF22, CP05. Comparar versión por fila dentro de la transacción. Dos sesiones sobre la misma fila detectan conflicto y permiten revisar. Filas distintas se guardan sin interferir. Probar SQLite y PostgreSQL, incluidas marcas antiguas. |
| B02 · P1 · M | Verificada | La reconexión borra el título de Nuevo evento. Se puede perder la convocatoria en preparación. | RF11. Conservar borrador en memoria por cuenta y ruta durante la actualización. Verificar título, fecha, destinatarios, repertorio y foco. Descartar al salir de la cuenta. Probar también lista y formación sin guardar. |
| B03 · P1 · S | Verificada | Un segundo usuario ve la búsqueda previa de Repertorio y puede encontrar la lista vacía. | RF04, CP11. Reiniciar filtros de módulo en la limpieza privada. Cambiar de cuenta sin recargar deja búsqueda vacía, género inicial y ámbito autorizado. Conservar filtros al volver a una obra en la misma sesión. |
| B04 · P1 · M | Verificada | Adjuntar un PDF reconstruye la edición y pierde el nuevo título. | RF11, RF13. Coordinar con B02. Actualizar solo documentos o preservar el borrador. Subir y fallar una subida mantienen el formulario, sin duplicar adjuntos ni publicar cambios de texto anticipadamente. |
| B05 · P1 · M | Verificada | El alta con texto grande tiene controles fuera de la zona visible y sin desplazamiento táctil normal. | RF01, RNF05. Permitir desplazamiento cuando el contenido no cabe. A 320 × 568 y 200 % se alcanza Enviar con dedo y teclado. Al 100 % conservar entrada compacta y prueba A2. |
| B06 · P2 · M | Verificada | La aplicación conserva el conflicto de intención, pero ofrece Reintentar para un cambio que la sincronización excluye. | DP03, CP10. Enlazar Revisar con el evento, comparar estado local y remoto y permitir descartar o responder dentro de plazo. Con varios pendientes identificar cada evento. Tratar cancelación y pérdida de acceso sin bloquear la cola. |
| B07 · P2 · M | Verificada | El informe muestra «0 sin registrar» incluso cuando nadie pasó lista. Puede interpretarse como lista completa. | DP05, RF24. Indicar «Sin datos de lista» cuando no hay registros y nombrar el universo de cada cifra en pantalla y exportación. No inferir ausencias. Para contar todos los convocados acordar primero cómo fijar el histórico. |
| B08 · P2 · S | Verificada | En el atril hay botones de 40 × 40 frente al objetivo del brief de 44 × 44. Textos como «1 cambios locales» y «1 pendientes» dificultan la lectura. | RNF05. Ampliar la superficie pulsable compartida, mantener el icono y evitar solapamientos a 320 px. Probar recuentos 0, 1 y 2, foco y tema oscuro. |
| B09 · P2 · S | Verificada | El README promete mensajes genéricos pero el recordatorio incluye título y minutos. | DP10, RF34. Acordar qué puede mostrarse en pantalla bloqueada, documentar la excepción o ajustar el texto y verificar con una convocatoria ficticia. Conservar avisos de cancelación y caducidad. |

### Calidad técnica y aceptación

| ID · prioridad · tamaño | Estado | Valor | Dependencia y aceptación |
| --- | --- | --- | --- |
| T01 · P2 · M | Verificada | Evitar que el historial completo ralentice la pantalla inicial. | RNF06, DP13. Crear escenarios sintéticos de temporada y varios años. Medir bytes y P95 por consulta en red acordada. Comparar con el objetivo propuesto de menos de 2 s. Paginar solo si procede y conservar historial y pendientes. |
| T02 · P2 · M | Verificada | Detectar recursos offline ausentes y cambios de versión incompatibles. | RF38–40, CP09–11. Automatizar instalación, PDF, cambio de versión con dos pestañas, cola, reintento y limpieza al salir. Medir tamaño sin comprimir y transferido por separado. |
| T03 · P2 · L | Verificada | Las etiquetas de instrumento y voz conviven con identificadores. Los alias ambiguos complican la distribución de PDF. | DP01, DP08. Inventario ficticio de casos exactos, ambiguos y sin voz. Comparar catálogo, enlace, ZIP y caché antes de migrar lecturas. Mantener compatibilidad y no ampliar permisos. |
| T04 · P2 · M | Verificada | Evitar que las regresiones dependan de pruebas manuales dispersas. | RNF08. Preparar una ejecución repetible de sintaxis, suites, navegador y pruebas B01–05. Debe fallar ante una regresión inducida en una copia aislada. Sin credenciales ni despliegue. |
| V01 · P1 · M | Bloqueada | Confirmar instalación, acceso federado, notificaciones, correo, ICS y modo avión en los equipos de la banda. | CP01–14, B09. Requiere iOS y Android físicos y proveedores de prueba. Registrar versión, rol, resultado, evidencia y repetición tras cierre. No enviar a cuentas reales. |
| V02 · P1 · M | Bloqueada | Conocer la capacidad de recuperación de PostgreSQL y archivos. | DP13, RNF07. Requiere copia de ensayo representativa y entorno de restauración independiente. Verificar relaciones, huellas PDF y audio, sesiones excluidas y tiempos reales. No restaurar sobre producción. |

### Evolutivos para valorar con la banda

| ID · prioridad · tamaño | Estado | Para quién y para qué | Dependencia y aceptación |
| --- | --- | --- | --- |
| E01 · P2 · M | Pendiente | **Partitura desde la convocatoria.** El músico localiza su parte siguiendo el orden del ensayo. | RF16, CP13, permisos RF30. Reutilizar visor y obra. Una acción si hay una única parte, selector si hay dos. Probar parte común, ninguna autorizada, versión sustituida y copia offline cuando exista el contexto local. |
| E02 · P2 · M | Pendiente | **Duplicar convocatoria.** Dirección prepara ensayos repetidos con menos campos. | B02, B04. Abrir una copia editable con fecha nueva obligatoria. Revisar destinatarios y repertorio antes de guardar. No copiar respuestas, lecturas, préstamos ni adjuntos privados automáticamente. Un solo aviso al publicar. |
| E03 · P2 · M | Pendiente | **Pendientes de gestión en Inicio.** Quien gestiona ve solicitudes y validaciones sin recorrer Perfil. | Reutilizar contadores y permisos de gestión. Mostrar solo categorías autorizadas con pendientes, enlazar al filtro correspondiente y retirar la alerta al resolverla. Músico sin tarjetas de gestión. |
| E04 · P3 · L | Pendiente | **Mi puesto en la formación.** El músico identifica fila, columna y frente sin acceder al editor. | DP06–07. Acordar borrador y publicación. Solo convocados autorizados ven su último puesto publicado. Cambios sin publicar no alteran la vista. Probar retirada, reasignación y baja. |
| E05 · P3 · M | Pendiente | **Devoluciones previstas.** Material organiza recogidas sin revisar cada ficha. | Validar necesidad y reglas de préstamo. Fecha opcional, filtro por vencimiento y visibilidad propia en Mi material. Préstamos históricos sin fecha siguen válidos. Devolver una pieza la retira del filtro. |

No se incluyen como trabajo aprobado cuotas, red social, galería multimedia o sustitución del sistema visual. La asignación de cargos, el orden de obras y las encuestas ya existen.
