# Resultado de las fases 1–3 · 15 de diciembre de 2026

Versión local de la caché v84. Comparación con el diagnóstico de la copia de trabajo v83. El primer bloque A1–A4 se documentó por separado en [la comparativa inicial](COMPARATIVA.md). [Evidencias anteriores](EVIDENCIAS.md) · [Backlog](BACKLOG.md) · [Seguimiento](PROGRESO.md).

## Fase 1 · Integridad y acceso

| ID | Antes | Resultado local |
| --- | --- | --- |
| B01 · RF22 | Dos responsables podían recibir confirmaciones incompatibles. | El segundo recibe un conflicto por componente. Puede conservar la marca actual o mantener su selección para revisar y guardar. Se probó la conservación de la primera marca en Chrome y la reversión de lotes, la edición posterior y las filas independientes en SQLite y PostgreSQL. |
| B02 · RF11 | El título desaparecía en 4 de 4 tamaños al reconectar. | En 4 de 4 se conservaron título, fecha, miembro convocado, obra y foco. También se mantuvieron la presencia provisional y una asignación de formación. |
| B03 · CP11 | La siguiente cuenta veía el filtro anterior. | Al salir se reinician los filtros de repertorio, fecha, vista de calendario y filtro de avisos. Dirección → Músico en la misma pestaña muestra la obra autorizada sin búsqueda previa. |
| B04 · RF13 | Subir un PDF recargaba todo el formulario. | El adjunto aparece una vez. Una segunda subida idéntica da error y conserva el título sin publicar. Reabrir sin guardar confirma que el título original sigue en el servidor. |
| B05 · RNF05 | El botón de alta empezaba a 931 px en una pantalla de 568 px con fuente al 200 %. | El panel permite desplazarse cuando falta espacio. Los campos se apilan y el botón se alcanza a 320 × 568. Se mantuvo la prueba horizontal de 568 × 320 a tamaño normal. |

La protección de presencia compara la versión que se leyó con la marca temporal actual dentro de la transacción. Cuando no existe marca se admite la primera escritura sin versión. Una versión antigua de la aplicación que no envíe este dato tendrá que actualizarse antes de modificar marcas existentes. No hubo migración. El borrador permanece mientras siga abierto el editor y se conserve la cuenta activa con el mismo cargo. Cerrar la pestaña, recargar manualmente o abandonar el editor no guarda un borrador permanente.

| Problema | Antes | Después |
| --- | --- | --- |
| Reconexión | ![Título perdido](../../tmp/audit/integral/borrador-perdido.png) | ![Edición conservada](../../tmp/audit/despues/390-borrador.png) |
| Cuenta compartida | ![Filtro heredado](../../tmp/audit/integral/filtro.png) | ![Filtro limpio](../../tmp/audit/despues/filtros.png) |
| Texto ampliado | ![Alta recortada](../../tmp/audit/integral/texto200.png) | ![Botón alcanzable al desplazarse](../../tmp/audit/despues/texto200.png) |

[Conflicto de presencia](../../tmp/audit/despues/presencia.png) · [Borrador en tablet](../../tmp/audit/despues/768-borrador.png) · [Borrador en escritorio](../../tmp/audit/despues/1440-borrador.png)

## Fase 2 · Claridad y controles

- **B06 · CP10.** Ante una corrección de Dirección durante un corte, la cola conserva la intención local. El aviso lleva a la convocatoria y compara las dos respuestas. Reintentar se reserva para fallos de conexión o envíos todavía pendientes. Si la convocatoria ya no está disponible, se puede retirar ese cambio con confirmación. Se mantienen los plazos vigentes y la autoridad del servidor.
- **B07 · RF24.** Una convocatoria sin marcas muestra «Sin datos de lista». El CSV incorpora estado y evita presentar las columnas sin datos como recuentos comprobados. Se conservan el universo de personas con intención o presencia y la tasa sobre presencias comprobadas. Los consumidores del CSV que dependan del encabezado anterior deberán revisar el nombre de la columna y el campo final.
- **B08 · RNF05.** En el atril se midieron las tres acciones a 320, 390, 768 y 1440 px. La superficie pasa de 40 × 40 a 44 × 44 px. Las solicitudes, cambios de presencia y respuestas en cola distinguen el singular.
- **B09 · RF34.** Por decisión de producto se mantienen título y minutos, incluso en pantalla bloqueada según la configuración del dispositivo. Se corrigió README. La prueba local usa un título ficticio y comprueba singular, plural, respaldo sin minutos válidos y cancelación. La suite de integración cubre el envío simulado. No se envió ninguna notificación externa.

| Conflicto en Inicio | Comparación de respuestas | Informe sin marcas |
| --- | --- | --- |
| ![Acceso a la revisión](../../tmp/audit/despues/conflicto.png) | ![Respuesta local y registrada](../../tmp/audit/despues/comparacion.png) | ![Informe](../../tmp/audit/despues/informe.png) |

[Atril en móvil](../../tmp/audit/despues/320-atril.png) · [Atril en tablet](../../tmp/audit/despues/768-atril.png) · [Atril en escritorio](../../tmp/audit/despues/1440-atril.png)

## Fase 3 · Pruebas y capacidad

### T01 · RNF06

HTTP local, SQLite en memoria, una petición de calentamiento y 20 mediciones secuenciales por escenario. P95 por rango más próximo. Cada temporada suma 120 eventos, 360 mensajes y 120 obras sin binarios. Una cuenta de Dirección. El informe consulta 360 días en los dos escenarios.

| Consulta | Una temporada, bytes | P95 | Cinco temporadas, bytes | P95 |
| --- | ---: | ---: | ---: | ---: |
| Panel principal | 209 599 | 17,9 ms | 1 045 839 | 25,3 ms |
| Evento | 702 | 15,7 ms | 702 | 15,9 ms |
| Informe | 24 068 | 16,5 ms | 24 068 | 20,7 ms |

No se aplicó paginación. Los tiempos locales quedaron por debajo del umbral propuesto de 2 s, aunque la respuesta principal creció casi cinco veces. Antes de decidir, repetir con la red del piloto, datos representativos, concurrencia y PostgreSQL. No comparar estos tiempos de API con los de recarga completa de la auditoría inicial.

### T02 · RF38–40

Con Chrome y dos pestañas se instaló el service worker, se guardó una partitura, se recargó sin conexión y se abrió [el PDF local](../../tmp/audit/despues/pdf-offline.png). Una respuesta quedó en cola. Con la API simulada como inaccesible se registró el mismo worker con URL de revisión distinta y una caché anterior sintética. Se comprobó el relevo de controlador en ambas pestañas y la retirada de la caché anterior. Al recargar se conservaron cola y acceso al PDF. Reintentar sincronizó la respuesta, visible en la otra pestaña. El cierre retiró las copias privadas.

58 recursos y 4 731 919 bytes de cuerpos en caché en la ejecución de referencia. Una lectura en frío independiente sin service worker registró 4 749 319 bytes según Resource Timing, incluyendo la estimación de cabeceras del navegador. Se simuló la actualización, sin publicar ni sustituir una instalación física del piloto.

### T03 · RF29–32, CP07

Se usan las referencias ya existentes de instrumento y voz en la lectura del catálogo, el acceso directo, el ZIP y la copia offline. Un identificador por sí solo no autoriza una voz distinta. Para etiquetas equivalentes históricas se conserva la normalización, incluidas las segundas voces. Las referencias de instrumento contradictorias se rechazan.

La prueba compara seis PDF ficticios, incluidos parte común, dos voces, alias equivalente, tercera voz y variante A. Cuatro autorizados y dos excluidos con y sin referencias, en ambos motores. La retirada del catálogo de prueba conserva la lectura histórica. Se cubren además ordinales de Bombardino, instrumentos distintos y versiones archivadas. No se reasignaron etiquetas ni se decidió el catálogo oficial de la banda.

### T04 · RNF08

Con Node 24, Chrome y Playwright resoluble por Node (local o vía NODE_PATH), ejecutar desde la raíz de la aplicación:

```sh
npm run test:audit
```

La cadena detiene la ejecución ante el primer fallo. Incluye sintaxis, pruebas generales (52/52), PostgreSQL local (42/42), navegador y rendimiento. Ambas suites comparten casos. El navegador arranca una demo aislada en el puerto 31829 y deja capturas en tmp/audit/despues. El comando usa la instalación de Playwright del entorno sin añadirla al cliente de la banda.

Se anuló únicamente en una copia de ensayo la comparación de versiones de presencia. La prueba falló al recibir 200 en vez de 409. Se comprobó por separado la copia de trabajo correcta. No se modificaron las credenciales ni las bases del piloto.
