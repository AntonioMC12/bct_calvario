# Calvario

PWA para la Banda de Cornetas y Tambores del Santísimo Cristo del Calvario. La versión 0.5 admite PostgreSQL en Supabase y conserva la demo SQLite. El núcleo incluye acceso con Google y Web Push configurables, recuperación de contraseña, asistencia, avisos, formaciones y partituras privadas.

## Probar con datos ficticios

Con Node.js 24, instala las dependencias y arranca la demo.

```sh
npm ci
npm run demo
```

Abre [localhost:3000](http://localhost:3000). El primer arranque crea `data/demo.sqlite` y muestra una contraseña aleatoria para las tres cuentas de prueba.

| Cuenta | Permisos de prueba |
| --- | --- |
| `musico@demo.invalid` | Consultar, responder, descargar partituras y confirmar lectura |
| `direccion@demo.invalid` | Dirección. Gestión de miembros, material, eventos, formaciones, partituras y avisos |
| `administracion@demo.invalid` | Segunda cuenta de Dirección con los mismos permisos |

La base se reutiliza al volver a arrancar. Si necesitas otra contraseña de prueba, define `CALVARIO_DEMO_PASSWORD` en el entorno al iniciar la demo. Si ya existían las tres cuentas, se cambia su contraseña y se invalidan sus sesiones. `CALVARIO_DEMO_DB` permite crear una demo separada.

## Piloto en GitHub Pages y Supabase

La [aplicación del piloto](https://antoniomc12.github.io/bct_calvario/) se publica desde la raíz de la rama `gh-pages`. Pages sirve la PWA. La función `calvario-api` del proyecto Supabase `vsmmpccqaywetuiyhevm` ejecuta la API y conecta con el esquema privado `calvario`. El navegador conserva la sesión del piloto en este dispositivo al cerrar la pestaña o la aplicación instalada. Las nuevas sesiones duran hasta 365 días, salvo cierre de sesión, cambio de contraseña o baja. En desarrollo local, el servidor sigue usando su cookie HTTP-only.

Con Node.js 24 y la CLI de Supabase 3.3, genera ambos paquetes desde PowerShell en la raíz del repositorio. Utiliza una ruta de salida nueva en cada compilación.

```powershell
$env:CALVARIO_EDGE_URL = 'https://vsmmpccqaywetuiyhevm.supabase.co/functions/v1/calvario-api'
npm run build:pilot -- dist/piloto
npx supabase login
npx supabase db query --remote=vsmmpccqaywetuiyhevm --read-only "SELECT to_regnamespace('calvario') AS schema, to_regclass('calvario.schema_version') AS version_table;"
```

Si el esquema está libre, inicialízalo con `dist/piloto/edge/schema.sql`. Si ya existe, consulta `calvario.schema_version`. Para actualizar a la versión 16, haz una copia y usa el archivo `upgrade-from-vN.sql` de `dist/piloto/edge`, donde N es la versión instalada (de 1 a 15). Si ya está en la versión 16, pasa al despliegue de la función.

```powershell
npx supabase db query --remote=vsmmpccqaywetuiyhevm --file dist/piloto/edge/schema.sql --yes
npx supabase functions deploy calvario-api --remote=vsmmpccqaywetuiyhevm --workdir dist/piloto/edge --use-api --yes
Invoke-RestMethod "$env:CALVARIO_EDGE_URL/health"
```

La comprobación devuelve `status: ready` cuando la función puede leer la versión del esquema. Si el piloto parte de cero, crea la primera cuenta de Dirección con `npm run account` y la conexión privada a PostgreSQL descrita más abajo. Para publicar cambios en la PWA, copia el contenido de `dist/piloto/pages`, incluido `.nojekyll`, a la rama `gh-pages`. El paquete `dist/piloto/edge`, los secretos, los datos y los ficheros `.env` quedan fuera de Pages.

La función usa la conexión PostgreSQL del entorno Supabase. Si necesitas un pooler explícito o un certificado de CA, configura `CALVARIO_EDGE_DATABASE_URL` y `CALVARIO_DATABASE_CA_PEM` como secretos de la función. Para habilitar la entrega de correos en el piloto, configura `CALVARIO_RESEND_API_KEY` y un `CALVARIO_MAIL_FROM` con un remitente verificado. El acceso con Google utiliza las variables públicas de Firebase descritas abajo y el secreto `CALVARIO_FIREBASE_ADMIN_JSON` en la función. Los recordatorios y los reintentos de Web Push requieren programar una llamada `POST` a `/jobs` de la función con la cabecera `X-Calvario-Job` y el valor privado de `CALVARIO_JOB_SECRET`.

## Arrancar con una base vacía

```sh
npm start
```

El servidor escucha en la interfaz local. `PORT` cambia el puerto y `CALVARIO_DB` cambia el archivo de base de datos, que por defecto es `data/calvario.sqlite`. Ejecuta `npm ci` tras clonar o actualizar las dependencias. La interfaz se sirve sin compilar.

El **Director General** puede asignar cargos a miembros activos con cuenta desde **Gestión → Directorio → Editar ficha → Rol y permisos**. El **Director Musical** gestiona eventos, asistencia y repertorio. **Encargado de Personal** puede pasar lista y consultar el informe de asistencia. **Encargado de Material** gestiona inventario y préstamos. **Comunicación y RRSS** gestiona eventos. El permiso de cuotas corresponde a **Tesorería** cuando se incorpore ese módulo. **Otro** y **Músico** conservan los permisos básicos. Conceder el cargo de **Director General** requiere confirmación.

Para crear la primera cuenta de gestión en desarrollo, define `CALVARIO_PASSWORD` en un entorno privado y ejecuta uno de estos comandos:

```sh
npm run account -- provision direccion@ejemplo.invalid director "Dirección"
```

Los músicos pueden solicitar acceso desde **Solicitar acceso** en la pantalla de entrada. En el piloto, si no hay servicio de correo, las solicitudes se revisan manualmente por Dirección sin confirmar el correo; hasta aprobarlas no tienen acceso a los datos de la banda. Cuando hay servicio de correo configurado, las altas deben confirmar su dirección antes de que Dirección las apruebe. Desde **Gestión → Directorio → Añadir miembro** se puede crear una ficha sin cuenta para pasar lista. En **Gestión → Solicitudes**, vincula la solicitud verificada a esa ficha al aprobarla para conservar la asistencia y el perfil musical. Desde **Editar ficha** se pueden actualizar los datos de un músico o darlo de baja. La baja conserva sus registros e invalida sus sesiones. Dirección también dispone de **Eliminar usuario** en Directorio y Solicitudes: elimina definitivamente la cuenta, la contraseña, las sesiones y sus registros personales, previa confirmación. Se impide eliminar la propia cuenta y se debe devolver antes el material prestado. En desarrollo también está disponible `npm run account -- deactivate músico@ejemplo.invalid`.

En **Gestión → Material**, Dirección puede registrar cada pieza con su código, categoría y estado, prestarla a un miembro activo y registrar la devolución. El historial se conserva al archivar la pieza. Los músicos acceden a **Perfil → Mi material → Pedir material** para consultar las unidades disponibles y enviar o cancelar solicitudes. Dirección y Administración las aprueban o rechazan desde **Gestión → Material**; la aprobación registra el préstamo y descuenta la unidad disponible. En **Gestión → Catálogo musical** Dirección define los instrumentos de la banda y las voces o partes de cada uno, además de los géneros. Al solicitar acceso, se elige un instrumento y, si tiene voces configuradas, una de sus voces.

## Perfil personal

En **Perfil → Ajustes y cuenta → Editar perfil**, cada miembro puede cambiar su nombre, apellidos, apodo, teléfono y dirección, y cargar, sustituir o quitar su foto. La dirección, el teléfono y el apodo se consultan desde la cuenta del titular. El nombre completo se usa en los listados de la banda.

Las nuevas solicitudes de alta generan un aviso privado para Dirección General. Los directores con notificaciones activadas reciben también un push. **Perfil → Herramientas de gestión → Solicitudes** muestra en rojo el número de solicitudes pendientes.

## Convocatorias

En **Calendario → Nuevo evento → Destinatarios** puedes convocar a toda la banda o combinar miembros individuales y grupos por instrumento. La selección se fija al guardar. Los avisos, las respuestas y la lista de presencia se dirigen a los convocados.

Al crear o editar una convocatoria, abre **Repertorio del evento → Elegir marchas** y selecciona las obras en el orden previsto. Desde la ficha del evento se pueden reproducir sus grabaciones o abrir los enlaces de YouTube.

Al elegir **Procesión**, puedes cargar un archivo **GeoJSON** de hasta 1 MiB. Admite un trazado `LineString` con un máximo de 5000 puntos, directamente, dentro de una `Feature` o en una `FeatureCollection` de un elemento. Las etapas opcionales se pueden incluir en `properties.etapas` de la `Feature` o en un objeto `{ "trazado": ..., "etapas": [...] }`, siguiendo el formato de Compás de calle. En la ficha se abre el visor con el recorrido y su resumen de 20 segundos. Desde **Editar** puedes sustituir o retirar el itinerario.

## Partituras

Los músicos pueden ver y descargar los PDF vigentes de su instrumento y de sus voces asignadas. El Director General puede añadir una segunda voz del mismo instrumento desde **Gestión → Directorio → Editar ficha → Segunda voz (opcional)**. **Ver** abre el visor con cambio de página, zoom, ajuste de anchura y pantalla completa. Las copias guardadas se pueden leer también sin conexión. **Descargar** exporta el PDF y **Sin conexión** lo guarda en este dispositivo. En **Repertorio → Descargar mis partituras** se descarga todo su repertorio autorizado en un ZIP. **Descarga por lotes** permite seleccionar PDF concretos. Dirección tiene acceso al catálogo completo y puede cargar hasta 20 PDF por lote, con un máximo de 5 MiB por archivo.

Para reemplazar un PDF, abre la obra y elige **Subir nueva versión**. Al validarla, el PDF anterior pasa al historial de la obra y la versión nueva queda disponible para su instrumento y voz.

En **Repertorio → Ver obra → Grabación de la marcha**, los responsables de repertorio pueden subir un MP3, M4A o WAV de hasta 12 MB y añadir un enlace a YouTube. El audio requiere conexión y una cuenta activa. Los eventos enlazan la grabación actual de cada obra.

### Audio para practicar una partitura PDF

En **Repertorio → Ver obra → Partituras**, abre una parte publicada y pulsa **Generar audio**. El proceso toma el PDF existente y deja una pista en revisión. Puedes escucharla, descargar el MusicXML para corregirlo en MuseScore, subir una pista corregida o descartar el borrador. Al pulsar **Publicar audio**, los músicos con acceso a ese PDF ven **Escuchar mi parte** y pueden cambiar la velocidad. Cada versión del PDF tiene su propio audio.

Instala Audiveris y MuseScore Studio en el equipo que va a procesar la cola. Configura las rutas absolutas `CALVARIO_AUDIVERIS` y `CALVARIO_MUSESCORE` como en `.env.example`. Si necesitas reconocer texto impreso, configura también los idiomas de Tesseract en ese equipo. [Instaladores de Audiveris](https://audiveris.github.io/audiveris/_pages/tutorials/install/binaries/) · [Idiomas OCR](https://audiveris.github.io/audiveris/_pages/guides/main/languages/) · [MuseScore Studio en línea de comandos](https://handbook.musescore.org/appendix/command-line-usage)

Arranca el proceso con este comando.

```sh
npm run score-audio
```

El proceso usa la misma base que Calvario. Para la demo ejecuta `npm run score-audio -- --demo`, y añade `--once` si quieres procesar un único trabajo y cerrar el conversor. Para el piloto, aplica el esquema vigente de Calvario y configura las variables de conexión privada de Supabase en el equipo del conversor. Mantén el proceso activo para atender la cola desde la web. Cada tarea tiene un directorio temporal que se elimina al terminar y un límite de tiempo. El audio y el MusicXML permanecen en el esquema privado.

Para probar el reconocimiento en la demo, sube un PDF con notas musicales y valídalo desde Repertorio.

## Conectar Supabase

1. Crea un proyecto de pruebas. En **Connect**, copia la cadena **Session pooler** del puerto 5432. También se admite la conexión directa si tu red tiene IPv6. Sustituye el marcador de contraseña y aplica codificación URL si contiene caracteres reservados.
2. Descarga el certificado desde **Database → Settings → SSL Configuration**. Define `CALVARIO_DATABASE_URL` y `CALVARIO_DATABASE_CA` en `.env`. Solo Node.js usa ese archivo. El servidor verifica el certificado y el nombre del servidor de Supabase.
3. Ejecuta `npm run db:setup` y `npm run db:check`. El primer comando crea el esquema privado `calvario` o lo actualiza desde las versiones anteriores. Mantén ese esquema fuera de la lista de esquemas expuestos por la Data API.
4. Si partes de cero, crea una cuenta de gestión con `npm run account` como se indica arriba. Si quieres conservar datos, importa primero la copia SQLite.
5. Arranca con `npm start`. La consola debe indicar **Supabase PostgreSQL**. `npm run demo` sigue usando SQLite y sus cuentas ficticias.

Firebase sigue verificando el acceso con Google. Node.js aplica los permisos, sirve los PDF privados y envía Web Push. Los PDF permanecen en PostgreSQL y cuentan para la cuota de la base de datos. Supabase Storage sería una migración aparte.

### Migrar una base SQLite existente

Detén la instancia que escribe en SQLite durante el cambio o utiliza una copia coherente del archivo de esquema 3 a 16. Prepara primero un destino vacío con `npm run db:setup`, y luego ejecuta:

```sh
npm run db:import -- data/copias/antes-supabase.sqlite
```

La importación conserva las cuentas, las fichas sin cuenta, las vinculaciones con Google, el historial, los avisos, el inventario, los PDF con sus versiones, las grabaciones, el repertorio y los itinerarios de cada evento. Comprueba las relaciones, verifica las huellas de los archivos y cancela la operación si hay un error o el destino contiene datos. Las sesiones, enlaces temporales y suscripciones push se vuelven a crear desde la app. Guarda la copia de origen hasta verificar el piloto.

## Confirmar un correo o recuperar la contraseña

En la demo, busca el mensaje para tu dirección en `data/demo-mailbox/` y abre el enlace en el navegador. Si arrancas con `npm start` sin SMTP, el buzón es `data/mailbox/`. Puedes cambiarlo mediante `CALVARIO_MAILBOX`. Los archivos del buzón contienen enlaces temporales de acceso y deben quedarse en el entorno local.

El enlace de confirmación caduca en 24 horas. Desde **¿Has olvidado la contraseña?** puedes pedir un enlace de recuperación que caduca en 30 minutos. Al cambiar la contraseña se invalidan los enlaces y las sesiones previas de esa cuenta.

Para preparar una instancia de piloto, usa `.env.example` como referencia. Configura `CALVARIO_PUBLIC_ORIGIN` con el origen HTTPS, `CALVARIO_SMTP_URL` con la conexión al proveedor y `CALVARIO_MAIL_FROM` con el remitente. El proxy debe terminar TLS y pasar la cabecera `Host` del origen público al servidor local. Arranca con `node --env-file=.env scripts/serve.mjs`. `smtp://` exige STARTTLS y `smtps://` usa TLS desde el inicio. La demo escribe siempre en archivos de prueba.

## Activar el acceso con Google

1. Registra una aplicación web en un proyecto de Firebase. En Authentication, activa Google en Métodos de inicio de sesión y autoriza el dominio de Calvario. Añade también `localhost` al proyecto de pruebas si vas a usarlo en ese equipo.
2. Pon el `projectId`, la `apiKey` pública y el `appId` de la aplicación web en las variables `CALVARIO_FIREBASE_*` de `.env`. El navegador usa el dominio de autenticación estándar del proyecto.
3. Da al servidor credenciales de aplicación de Google para ese proyecto. En desarrollo, puedes apuntar `GOOGLE_APPLICATION_CREDENTIALS` a un archivo privado fuera del repositorio. El servidor verifica la firma, el proyecto y el estado de revocación de la identidad antes de abrir una sesión de Calvario.
4. Arranca con `node --env-file=.env scripts/serve.mjs`. Para probar con los datos ficticios, usa `node --env-file=.env scripts/demo.mjs`.

Las cuentas que ya tienen acceso con Google pueden seguir entrando con **Continuar con Google**. Las cuentas con correo y contraseña que no se vincularon siguen entrando con su contraseña. Quien solicite acceso con Google completa nombre e instrumento. Dirección aprueba las altas y puede vincularlas a fichas existentes. La recuperación por correo de Calvario se aplica a las cuentas con contraseña.

El acceso habitual con Google aprovecha la sesión del navegador sin forzar el selector. **Usar otra cuenta de Google** permite elegir una distinta. Desde Perfil, **Cerrar sesión / cambiar de cuenta** elimina la sesión de Calvario.

La redirección móvil requiere servir el helper de Firebase en el mismo dominio, en **/__/auth/**, autorizar ese dominio y su URI de retorno en Firebase/Google y configurar **CALVARIO_FIREBASE_AUTH_DOMAIN**. En GitHub Pages, mientras el helper esté en el dominio externo de Firebase, se mantiene la ventana emergente para evitar los bloqueos de almacenamiento de terceros de Safari. Consulta las [opciones oficiales de Firebase](https://firebase.google.com/docs/auth/web/redirect-best-practices).

## Activar Web Push

Genera un par de claves VAPID con `npx --no-install web-push generate-vapid-keys --json`. Guarda ambas claves y un contacto `mailto:` en las variables `CALVARIO_PUSH_*` del servidor. Usa HTTPS en el piloto.

Al entrar en **Inicio** desde un navegador móvil, Calvario explica cómo añadir la app a la pantalla de inicio. Al abrirla desde el icono, el miembro puede elegir **Activar notificaciones** en Inicio y aceptar el permiso del dispositivo. También puede gestionarlas desde **Perfil → Notificaciones**. En iPhone y iPad, el permiso se solicita desde la app instalada.

El servidor registra el aviso y encola su envío a las sesiones suscritas. El texto visible dice que hay un aviso nuevo en Calvario, sin mostrar los detalles de la convocatoria en la pantalla bloqueada. La lectura se confirma en la bandeja. Al cerrar sesión se retira la suscripción de esa sesión y, cuando caduca, hay que activar de nuevo los avisos. La demo deja desactivado el envío push real.

## Probar sin conexión

Abre la aplicación con una cuenta activa y deja que el navegador instale el service worker. Guarda una partitura desde Repertorio para consultarla luego en Perfil → Descargas. Desactiva la conexión, vuelve a abrir la app y responde a un evento futuro. La respuesta aparece como pendiente hasta que el servidor la acepta. Si la convocatoria se cierra o la respuesta ha cambiado, se conserva el cambio local para revisión.

El navegador puede ofrecer instalación como PWA. La disponibilidad depende del dispositivo y del navegador. Para trabajar sobre los recursos de la interfaz durante el desarrollo puedes desactivar temporalmente el service worker en las herramientas del navegador.

## Comprobar y respaldar

```sh
npm run check
npm test
npm run test:postgres
npm run backup -- data/copias/calvario.sqlite
```

Las pruebas cubren migraciones, permisos, alta, recuperación, validaciones, asistencia, avisos, formaciones y PDF. `npm run test:postgres` vuelve a ejecutar los flujos principales contra PostgreSQL local por el protocolo de red, sin conectarse a Supabase.

El comando `npm run backup` respalda SQLite y comprueba su integridad. Para ensayar su restauración, arranca una instancia aislada con una **copia** del archivo en `CALVARIO_DB` y otro `PORT`. Para Supabase, usa `pg_dump` con el esquema `calvario` y excluye los datos de `sessions`, `account_tokens`, `push_subscriptions` y `push_jobs`.

## Código y seguimiento

- `src/` contiene vistas, componentes, fechas y datos sin conexión.
- `server/` contiene la API, la autorización, las reglas y la migración SQLite.
- `scripts/` contiene el servidor local, la demo, las cuentas operativas y la copia.
- `deployment/edge/` contiene el adaptador Supabase y su configuración de despliegue.
- `public/` contiene el escudo original, los iconos derivados y las fuentes Inter y Cinzel con sus licencias OFL.
- `docs/development.md` registra cobertura, pruebas y decisiones. `AGENTS.md` orienta las siguientes sesiones.

Consulta el [estado y los pendientes de Calvario](docs/estado-y-pendientes.md) para ver qué está implementado y qué queda por desarrollar o validar en el piloto.
