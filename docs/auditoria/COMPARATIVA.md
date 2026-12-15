# Comparativa local · 15 de diciembre de 2026

Esta comparación corresponde al primer bloque A1–A4. La [comparación de las fases 1–3](RESULTADOS.md) recoge los resultados posteriores.

La referencia es main en ccf05a1, con la interfaz v82. El resultado corresponde a la copia de trabajo con caché v83. Chrome ejecutó los mismos flujos con una demo SQLite aislada y datos ficticios. Las medidas son de ventanas en píxeles CSS.

| Indicador | Antes | Después |
| --- | ---: | ---: |
| Tamaños donde arranca el formulario alojado con almacenamiento bloqueado | 0/5 | 5/5 |
| Modos de movimiento con error dentro del área de imagen a 568 × 320 | 1/2 | 2/2 |
| Comprobaciones con una sola sección actual en el DOM y visible en Directorio | 0/10 | 10/10 |
| Pruebas generales superadas | 48/48 | 49/49 |
| Pruebas PostgreSQL superadas | 40/40 | 40/40 |

En móvil el segundo enlace actual estaba oculto. En escritorio se veían las dos selecciones. La prueba comprueba tanto el marcado como la visibilidad. Las suites comparten casos y sus cantidades se presentan por separado.

## Capturas antes y después

| Escenario | Antes | Después |
| --- | --- | --- |
| Acceso con almacenamiento bloqueado · 390 × 844 | ![Antes](../../tmp/audit/antes/390-restringido.png) | ![Después](../../tmp/audit/despues/390-restringido.png) |
| Contraseña incorrecta · 568 × 320 | ![Antes](../../tmp/audit/antes/568-error.png) | ![Después](../../tmp/audit/despues/568-error.png) |
| Directorio · 1440 × 900 | ![Antes](../../tmp/audit/antes/1440-directorio.png) | ![Después](../../tmp/audit/despues/1440-directorio.png) |
| Directorio · 768 × 1024 | ![Antes](../../tmp/audit/antes/768-directorio.png) | ![Después](../../tmp/audit/despues/768-directorio.png) |
| Directorio · 390 × 844 | ![Antes](../../tmp/audit/antes/390-directorio.png) | ![Después](../../tmp/audit/despues/390-directorio.png) |
| Error en vertical · 320 × 480 | ![Antes](../../tmp/audit/antes/320-error.png) | ![Después](../../tmp/audit/despues/320-error.png) |

## Reproducción y límites

Desde la raíz de la aplicación con Node 24, Chrome y Playwright disponible localmente o mediante NODE_PATH, ejecutar `node scripts/audit-browser.mjs`. El script inicia una demo en el puerto 31829, prueba credenciales incorrectas, acceso de Dirección, Perfil → Directorio, cambio de ancho, arranque restringido y entrada y salida de Músico. Las capturas se conservan en `tmp/audit/`, fuera de Git según AGENTS.md. Repetir el script actualiza únicamente las capturas posteriores.

La prueba usa una URL absoluta de la API local para activar el cliente alojado y deshabilita el service worker en las ventanas de prueba. No mide la actualización de una instalación existente ni la latencia de producción. Queda la [aceptación en dispositivos y servicios reales](PROGRESO.md).
