# Plan local de verificación

1. Registrar el estado de main, ejecutar las suites y capturar la demo sin modificar. Usar cuentas ficticias.
2. A1. Recuperar la entrada antes de abordar los flujos que dependen de la sesión. Comprobar persistencia normal, sesión en memoria y cierre.
3. A2. Provocar un error real en el formulario y revisar el diseño horizontal con y sin movimiento. Conservar la presentación vertical.
4. A3. Entrar desde Perfil en Directorio y cambiar de ancho sin perder la vista ni duplicar la selección.
5. A4. Revisar la documentación, repetir las suites y comparar las evidencias. No publicar.

## Ejecución tras la aprobación · 15 de diciembre de 2026

El alcance aprobado agrupó B01–B05 en la fase 1, B06–B09 en la fase 2 y T01–T04 en la fase 3. Las tres se verificaron en local. Se mantuvieron título y minutos en los recordatorios por decisión expresa. La fase 4 agrupa V01 y V02, pendientes de medios de prueba. La fase 5 reserva E01–E05 para decisión posterior. [Resultados](RESULTADOS.md).

## Secuencia original de la auditoría

El bloque A1–A4 es histórico. Esta secuencia ordena las 20 entradas del [backlog](BACKLOG.md). Las estimaciones no constituyen fechas comprometidas. La auditoría no autoriza la publicación ni la ampliación funcional.

| Orden | Objetivo | Entradas y dependencias | Criterio de salida |
| --- | --- | --- | --- |
| 1 | Proteger integridad, privacidad y acceso | B01 primero. B03 y B05 son independientes. B02 antes de B04. Preparar T04 con cada corrección. | Dos responsables no se pisan, la cuenta nueva empieza sin búsquedas heredadas, se puede completar el alta y el borrador sobrevive al retorno de red y a los adjuntos. |
| 2 | Evitar decisiones basadas en estados confusos | B06 depende de DP03. B07 depende de DP05. B08 es independiente. B09 requiere acordar la exposición del recordatorio antes de V01. | Un músico resuelve un conflicto y un responsable distingue lista sin abrir de lista completa. Mensajes y controles verificados en ambos temas. |
| 3 | Preparar el piloto | T01 y T02 antes de optimizar. Iniciar la preparación de V01 y V02 desde el comienzo y ejecutarlas en entornos de prueba disponibles. | Medición representativa de rendimiento, prueba física, actualización offline y restauración documentadas. Registrar cualquier excepción antes de valorar una publicación. |
| 4 | Consolidar el catálogo y probar el acceso desde evento | T03 requiere DP01 y DP08. E01 se puede prototipar por separado con la autorización vigente si se aprueba. | Coincidencia de permisos entre catálogo y PDF. En un ensayo de prueba medir tiempo hasta abrir la parte correcta y número de errores por voz. |
| 5 | Validar demanda de nuevas herramientas | E02 tras B02 y B04. E03 con permisos existentes. E04 requiere DP06–07. E05 depende del proceso de inventario. | Priorizar según frecuencia observada y tiempo ahorrado. Dejar fuera del desarrollo cualquier propuesta sin decisión de producto. |

### Decisiones para Dirección

1. **DP03 y DP05.** Recomiendo mostrar ambos valores cuando una presencia o intención cambie en otra sesión. Para informes, separar personas con registro y total convocado. Marcar los históricos sin denominador fiable como desconocidos.
2. **DP10 y DP12.** Elegir qué se ve con el dispositivo bloqueado y cuánto tiempo se conserva cada categoría de datos locales. Explicar que un PDF exportado queda fuera del control de la PWA.
3. **DP01, DP08 y DP09.** Acordar nombres y alias oficiales de voces, partes comunes y lote representativo. Revisar correspondencias ambiguas antes de cambiar permisos.
4. **DP06 y DP07.** Decidir si se comparte solo el puesto propio, una sección o la formación completa y quién la publica. Recomiendo empezar con la posición propia publicada.
5. **DP13, DP15 y DP16.** Definir dispositivos, carga, cuentas de ensayo y objetivos de recuperación. Registrar la última restauración exitosa y su duración.

En cada bloque comenzar con el caso de reproducción, añadir prueba de regresión, hacer el cambio mínimo, ejecutar sintaxis y suites aplicables y repetir el recorrido desde la entrada habitual. Para cambios de datos, incluir ambos motores. Mantener el estado Implementada hasta disponer de evidencia de verificación.
