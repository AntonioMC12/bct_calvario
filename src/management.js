import { actionLink, area, back, bindForm, button, displayTime, empty, errorRegion, esc, field, header, icon, initials, instrument,
  normalize, options, otherIntention, pill, role, row, sectionTitle } from './ui.js';
import { localMinute } from './time.js';
import { canManage, canManageEvents, canManageMaterial, canManageRepertoire, canTakeAttendance, duesRoles, memberRoles } from './roles.js';
import { musicalFields, bindMusicalFields } from './part-options.js';
import { itineraryFileLimit, normalizeItinerary } from './itinerary.js';
import { parseNoticeText, plainNoticeText } from './notice-text.js';
import { bindNoticeToolbar, bindPollComposer, noticeToolbar, pollComposer, renderNoticeText } from './notice-ui.js';

const eventTypes = ['Ensayo','Actuación','Reunión','Procesión','Certamen','Concierto'];
const manager = state => !state.offline && canManage(state.member.role);
const accessStatus = { active:'Activo',pending:'Pendiente',rejected:'Rechazado',inactive:'De baja' };
const eventRoute = id => '#/calendario/' + id;
const membersRoute = '#/gestion/miembros';
const editableMember = member => member.status === 'active';
export const hasManagementTools = state => !state.offline &&
  (canManageMaterial(state.member.role) || canManageEvents(state.member.role) ||
    canTakeAttendance(state.member.role) || canManageRepertoire(state.member.role));

export function managementTools(member) {
  const group = (title, glyph, entries) => '<section class="management-group row-list"><header><span class="tile">' +
    icon(glyph) + '</span><h3>' + title + '</h3></header>' + entries + '</section>';
  const inventory = row('Material','Inventario, préstamos y devoluciones','#/gestion/material','box');
  const scores = row('Carga de partituras','Gestionar obras y subir PDF','#/repertorio/archivo','upload') +
    row('Validar partituras','Revisar PDF pendientes de distribución','#/repertorio/validacion','check-ring');
  const attendance = row('Pasar lista','Registrar presencia real','#/gestion/presencia','clipboard');
  const report = row('Informe de asistencia','Consultar y exportar por periodo','#/gestion/asistencia','chart');
  const events = row('Eventos','Crear, editar y cancelar convocatorias','#/calendario','calendario');
  if (!canManage(member.role)) {
    return '<div class="management-grid">' +
      (canManageEvents(member.role) ? group('Convocatorias','calendario',events) : '') +
      (canTakeAttendance(member.role) ? group('Asistencia','clipboard',attendance + report) : '') +
      (canManageRepertoire(member.role) ? group('Repertorio','repertorio',scores) : '') +
      (canManageMaterial(member.role) ? group('Inventario','box',inventory) : '') + '</div>';
  }
  return '<div class="management-grid">' +
    group('Banda y material','users',
      row('Solicitudes','Revisar nuevas incorporaciones','#/gestion/solicitudes','perfil') +
      row('Directorio','Miembros y cuentas de acceso',membersRoute,'users') +
      inventory) +
    group('Convocatorias y asistencia','calendario',
      events +
      row('Formaciones','Distribuir puestos y gestionar plantillas','#/gestion/formaciones','grid') +
      row('Corregir intenciones','Revisar respuestas de asistencia','#/gestion/corregir','perfil') +
      attendance + report) +
    group('Archivo y comunicación','folder',
      row('Catálogo musical','Instrumentos, voces y géneros','#/gestion/catalogo','repertorio') +
      scores +
      row('Publicar aviso','Publicar en la bandeja de avisos','#/gestion/aviso','announce')) + '</div>';
}

export function pdfContent(file) {
  if (!file?.size || file.size > 5_242_880) throw new Error('Selecciona un PDF de hasta 5 MB.');
  if (!file.name.toLowerCase().endsWith('.pdf')) throw new Error('Selecciona un archivo PDF.');
  return new Promise((resolve,reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(',')[1]);
    reader.onerror = () => reject(new Error('No se ha podido leer el archivo.'));
    reader.readAsDataURL(file);
  });
}

export async function management(content, ctx, mode, action) {
  if (!hasManagementTools(ctx.state) ||
      (mode && !manager(ctx.state) && !(mode === 'presencia' && canTakeAttendance(ctx.state.member.role)))) {
    content.innerHTML = header('Gestión') + empty('Tu perfil no dispone de herramientas de gestión con esta conexión.');
    return;
  }
  if (!mode) {
    content.innerHTML = header('Gestión',role[ctx.state.member.role]) + managementTools(ctx.state.member);
    return;
  }
  if (['formaciones','corregir','presencia'].includes(mode)) {
    const routes = {
      formaciones: ['Formaciones','formacion','grid'], corregir: ['Corregir intenciones','corregir','perfil'],
      presencia: ['Pasar lista','pasar-lista','check'],
    };
    const [title,path,glyph] = routes[mode];
    const previous = back('Gestión','#/gestion');
    const events = ctx.state.data.events;
    if (mode === 'presencia') {
      const enabled = events.filter(event => event.roll_call && !event.cancelled);
      const upcoming = enabled.filter(event => Date.parse(event.starts) > Date.now());
      const available = enabled.filter(event => Date.parse(event.starts) <= Date.now()).reverse();
      const eventGroup = (label, items) => items.length ? '<section class="stack">' + sectionTitle(label) +
        '<div class="row-list">' + items.map(event => row(event.title, event.type + ' · ' + displayTime(event.starts),
          eventRoute(event.id) + '/' + path,glyph)).join('') + '</div></section>' : '';
      content.innerHTML = previous + header(title,'Convocatorias con lista de presencia') +
        '<div class="stack">' + eventGroup('Disponibles',available) +
        eventGroup('Se abren al comenzar',upcoming) + (!enabled.length ?
          '<section class="card stack"><h2>Aún no hay listas de presencia</h2>' +
          '<p class="muted">Activa «Pasar lista» al crear o editar una convocatoria.</p>' +
          actionLink('Ir al calendario','#/calendario','calendario') + '</section>' : '') + '</div>';
      return;
    }
    content.innerHTML = previous + header(title,'Selecciona una convocatoria') + (events.length ? '<div class="row-list">' +
      events.map(event => row(event.title, displayTime(event.starts) + (event.cancelled ? ' · Cancelado' : ''),
        eventRoute(event.id) + '/' + path,glyph)).join('') + '</div>' : empty('No hay convocatorias disponibles para esta herramienta.'));
    return;
  }
  if (!['solicitudes','miembros'].includes(mode)) {
    content.innerHTML = back('Gestión','#/gestion') + empty('Herramienta no encontrada.');
    return;
  }
  const isRequest = mode === 'solicitudes';
  const title = isRequest ? 'Solicitudes' : 'Miembros';
  if (!isRequest && action === 'nuevo') return memberEditor(content,ctx);
  content.innerHTML = back('Gestión','#/gestion') + header(title) + '<p role="status">Cargando…</p>';
  const { members } = await ctx.api('/management');
  if (!isRequest && action) {
    const member = members.find(item => item.id === action && editableMember(item));
    if (member) return memberEditor(content,ctx,member);
    content.innerHTML = back('Directorio',membersRoute) + empty('No se encuentra un músico activo.');
    return;
  }
  const listed = isRequest ? members.filter(member => member.status === 'pending') : members.filter(member => member.status !== 'pending');
  const roster = Object.fromEntries(members.filter(member => editableMember(member) && !member.email).map(member =>
    [member.id,[member.name,member.instrument,member.voice].filter(Boolean).join(' · ')]));
  const add = isRequest ? '' : '<a class="button primary" href="' + membersRoute + '/nuevo">' + icon('plus') + 'Añadir miembro</a>';
  content.innerHTML = back('Gestión','#/gestion') + header(title,isRequest ?
    listed.length + (listed.length === 1 ? ' pendiente de revisión' : ' pendientes de revisión') : 'Directorio interno',add) +
    (listed.length ? (!isRequest ? '<div class="member-search"><label class="member-search-field">' + icon('search') + '<span class="sr-only">Buscar componentes</span><input name="query" type="search" placeholder="Buscar componentes…" autocomplete="off"></label><p class="muted" id="member-count" role="status">' + listed.length + ' miembros</p></div>' : '') +
      '<div class="stack member-list">' + listed.map(member => '<article class="card member-card" data-member="' + esc(member.id) +
      '"><div class="member-heading"><span class="avatar">' + initials(member.name) + '</span><div><h2>' + esc(member.name) +
      '</h2>' + (instrument(member) ? '<p class="muted member-part">' + instrument(member) + '</p>' : '') +
      (member.email ? '<p class="muted member-email">' + esc(member.email) + '</p>' : '') + '<div class="member-badges">' +
      (isRequest ? '<p class="muted">Solicitud · ' + displayTime(member.created_at) + '</p>' +
        (member.requires_email_verification && !member.email_verified_at ? pill('Correo pendiente de confirmar','accent') :
          member.email_verified_at ? pill('Correo confirmado','good') : pill('Revisión manual','waiting')) :
        pill(role[member.role]) + ' ' + pill(accessStatus[member.status],member.status === 'active' ? 'good status-dot' : '') +
        (member.email ? '' : ' ' + pill('Sin cuenta'))) + (member.id === ctx.state.member.id ? pill('Tu cuenta','info') : '') + '</div></div></div>' +
      (isRequest ? '<form data-id="' + member.id + '" class="stack">' +
        (member.email_verified_at && Object.keys(roster).length ? '<label>Vincular a una ficha sin cuenta<select name="memberId">' +
          '<option value="">Crear un miembro nuevo</option>' + options(roster) + '</select></label>' : '') + '<div class="actions">' +
        button('Rechazar','secondary','data-choice="rejected"') +
        button('Aprobar','primary','data-choice="active"' +
          (member.requires_email_verification && !member.email_verified_at ? ' disabled' : '')) +
        '</div>' + errorRegion + '</form>' : '') +
      '<details class="member-menu"><summary aria-label="Acciones de ' + esc(member.name) + '"><span aria-hidden="true">⋯</span></summary><div class="member-menu-panel">' +
        (!isRequest && editableMember(member) ? '<a href="' + membersRoute + '/' + member.id + '">' + icon('pencil') + 'Editar ficha</a>' : '') +
        (member.id !== ctx.state.member.id ? '<form data-delete="' + esc(member.id) + '">' + errorRegion +
          button('Eliminar usuario','member-delete') + '</form>' : '') + '</div></details>' +
      '</article>').join('') + '</div>' :
    empty(isRequest ? 'No hay solicitudes pendientes.' : 'No hay componentes en el directorio.'));
  const search = content.querySelector('[name="query"]');
  if (search) search.oninput = () => {
    const query = normalize(search.value);
    let visible = 0;
    content.querySelectorAll('[data-member]').forEach((card,index) => {
      const person = listed[index];
      card.hidden = !normalize([person.name,person.email,person.instrument,person.voice,person.secondary_voice].join(' ')).includes(query);
      if (!card.hidden) visible++;
    });
    content.querySelector('#member-count').textContent = query ? visible + ' de ' + listed.length + ' miembros' : listed.length + ' miembros';
  };
  for (const menu of content.querySelectorAll('.member-menu')) {
    menu.addEventListener('toggle',() => {
      if (menu.open) content.querySelectorAll('.member-menu').forEach(other => { if (other !== menu) other.open = false; });
    });
    menu.addEventListener('keydown',event => {
      if (event.key !== 'Escape' || !menu.open) return;
      event.preventDefault();
      menu.open = false;
      menu.querySelector('summary').focus();
    });
  }
  content.onclick = event => {
    const open = content.querySelector('.member-menu[open]');
    if (open && !open.contains(event.target)) open.open = false;
  };
  for (const form of content.querySelectorAll('form[data-delete]')) {
    bindForm(form,async () => {
      const person = listed.find(item => item.id === form.dataset.delete);
      if (!await ctx.confirmAction('¿Eliminar usuario definitivamente?',
        person.name + (person.email ? ' · ' + person.email : '') + '. Se borrarán su cuenta, contraseña, sesiones, asistencia y registros personales. Esta acción no se puede deshacer.', 'Eliminar usuario')) return;
      await ctx.api('/management/members/' + person.id,'DELETE',{});
      await ctx.refresh();
      ctx.toast('Usuario y credenciales eliminados');
      await management(content,ctx,mode);
    });
  }
  for (const form of content.querySelectorAll('form[data-id]')) {
    form.addEventListener('submit', event => {
      form.dataset.choice = event.submitter?.dataset.choice;
    });
    bindForm(form, async ({memberId}) => {
      const status = form.dataset.choice;
      if (!status) return;
      const member = listed.find(item => item.id === form.dataset.id);
      const label = status === 'active' ? 'Aprobar' : 'Rechazar';
      const target = status === 'active' ? memberId : undefined;
      const detail = member.name + ' · ' + member.email + (target ? ' · Vincular a ' + roster[target] : '');
      if (!await ctx.confirmAction(label + ' solicitud', detail, label)) return;
      await ctx.api('/requests/' + member.id,'PUT',{ status,memberId:target });
      await ctx.refresh();
      ctx.toast(target ? 'Cuenta vinculada a la ficha' : status === 'active' ? 'Solicitud aprobada' : 'Solicitud rechazada');
      await management(content,ctx,mode);
    });
  }
}

function memberEditor(content, ctx, member = null) {
  const endpoint = '/management/members' + (member ? '/' + member.id : '');
  content.innerHTML = '<div class="member-editor">' + back('Directorio',membersRoute) +
    header(member ? 'Editar miembro' : 'Añadir miembro',member?.name ?? '') +
    '<div class="member-editor-sections"><form id="member-details" class="card stack" aria-labelledby="member-details-title">' +
    '<h2 id="member-details-title">' + icon('perfil') + 'Ficha del miembro</h2>' +
    (!member ? '<p class="muted">El miembro aparecerá al pasar lista. Puede añadirse sin correo ni cuenta.</p>' : '') +
    field('name','Nombre y apellidos','required maxlength="120" autocomplete="off"',member?.name) +
    '<div class="member-musical-fields">' + musicalFields(ctx.state.data.catalogValues,member,true) + '</div>' + errorRegion +
    '<div class="actions">' + button(member ? 'Guardar ficha' : 'Añadir miembro') + '</div></form>' +
    (member?.email && !canManage(member.role) ?
      '<form id="member-role" class="card stack" aria-labelledby="member-role-title">' +
      '<h2 id="member-role-title">' + icon('shield') + 'Rol y permisos</h2>' +
      '<label>Rol<select name="role" aria-describedby="member-role-access">' +
      options(Object.fromEntries(memberRoles.map(value => [value,role[value]])),member.role) +
      '</select></label><p class="member-role-access muted" id="member-role-access" aria-live="polite" aria-atomic="true"></p>' + errorRegion +
      '<div class="actions">' + button('Guardar rol','secondary') + '</div></form>' : '') +
    (member && !canManage(member.role) ?
      '<form id="member-deactivate" class="card stack" aria-labelledby="member-deactivate-title">' +
      '<h2 id="member-deactivate-title">Baja del miembro</h2>' +
      '<p class="muted">Dejará de aparecer en las listas nuevas. Su historial de asistencia se conservará.</p>' +
      errorRegion + '<div class="actions">' + button('Dar de baja','secondary') + '</div></form>' : '') +
    '</div></div>';
  bindMusicalFields(content.querySelector('#member-details'),ctx.state.data.catalogValues,member);
  bindForm(content.querySelector('#member-details'),async input => {
    await ctx.api(endpoint,member ? 'PUT' : 'POST',input);
    ctx.toast(member ? 'Ficha actualizada' : 'Miembro añadido');
    ctx.go(membersRoute);
  });
  const form = content.querySelector('#member-role');
  if (form) {
    const summary = form.querySelector('#member-role-access');
    const access = [
      ['Eventos',canManageEvents], ['Cuotas (pendiente)',value => duesRoles.includes(value)],
      ['Asistencia',canTakeAttendance], ['Repertorio',canManageRepertoire], ['Material',canManageMaterial],
    ];
    function showAccess() {
      const selected = form.elements.role.value;
      const labels = access.filter(([,allowed]) => allowed(selected)).map(([label]) => label);
      summary.textContent = canManage(selected) ? 'Todos los permisos de gestión' : labels.join(' · ') || 'Permisos de músico';
    }
    form.elements.role.onchange = showAccess;
    showAccess();
    bindForm(form,async input => {
      if (input.role === member.role) return;
      if (canManage(input.role) && !await ctx.confirmAction('¿Conceder el cargo de Director General?',
        member.name + ' · ' + member.email + '. Tendrá todos los permisos de gestión y podrá dar este cargo a otros miembros.', 'Conceder cargo')) return;
      await ctx.api(endpoint + '/role','PUT',input);
      ctx.toast('Rol actualizado');
      ctx.go(membersRoute);
    });
  }
  const deactivate = content.querySelector('#member-deactivate');
  if (deactivate) bindForm(deactivate,async () => {
    if (!await ctx.confirmAction('¿Dar de baja a este miembro?',
      member.name + ' dejará de aparecer en las listas nuevas y se conservará su asistencia registrada.', 'Dar de baja')) return;
    await ctx.api(endpoint + '/deactivate','POST',{});
    ctx.toast('Miembro dado de baja');
    ctx.go(membersRoute);
  });
}

function audienceFields(members, label = 'Convocar a') {
  const instruments = [...new Set(members.map(member => member.instrument).filter(Boolean))]
    .sort((a,b) => a.localeCompare(b,'es'));
  const checkbox = (kind,value,label) => '<label class="choice"><input type="checkbox" data-audience="' +
    kind + '" value="' + esc(value) + '"><span>' + esc(label) + '</span></label>';
  return '<fieldset class="stack"><legend>Destinatarios</legend>' +
    '<label for="audience-mode">' + esc(label) + '</label><select id="audience-mode" name="audience_mode"><option value="all">Toda la banda</option>' +
    '<option value="selected">Miembros o grupos concretos</option></select>' +
    '<div data-audience-options class="stack" hidden>' +
    (instruments.length ? '<details class="audience-options"><summary>Grupos de instrumentos</summary><div class="stack">' +
      instruments.map(value => checkbox('instruments',value,value)).join('') + '</div></details>' : '') +
    '<details class="audience-options"><summary>Miembros individuales</summary><div class="stack">' +
    members.map(member => checkbox('members',member.id,[member.name,member.instrument,member.voice].filter(Boolean).join(' · '))).join('') +
    '</div></details></div></fieldset>';
}

function bindAudience(form, initial) {
  const mode = form.elements.audience_mode;
  const panel = form.querySelector('[data-audience-options]');
  const boxes = [...panel.querySelectorAll('[data-audience]')];
  if (initial) {
    mode.value = 'selected';
    for (const box of boxes) box.checked = initial[box.dataset.audience].includes(box.value);
    for (const box of boxes.filter(box => box.checked)) box.closest('details').open = true;
  }
  const sync = () => { panel.hidden = mode.value === 'all'; };
  mode.addEventListener('change',sync);
  sync();
  const selected = kind => boxes.filter(box => box.dataset.audience === kind && box.checked).map(box => box.value);
  return () => mode.value === 'selected' ? { members:selected('members'), instruments:selected('instruments') } : undefined;
}

function repertoireFields(works,current) {
  if (!works.length) return '<fieldset class="stack"><legend>Repertorio del evento</legend>' +
    '<p class="muted">Añade obras al repertorio de la banda para poder seleccionarlas aquí.</p></fieldset>';
  return '<fieldset class="stack"><legend>Repertorio del evento</legend>' +
    '<details class="audience-options"' + (current.size ? ' open' : '') + '><summary>Elegir marchas' +
    ' <span class="muted" data-repertoire-count></span></summary><div class="stack">' +
    '<label>Buscar marchas<input type="search" data-repertoire-search autocomplete="off"></label>' +
    '<p class="muted">Las marchas aparecen en el orden de selección.</p><div class="repertoire-picker stack">' +
    works.map(work => '<label class="choice"><input type="checkbox" data-event-work value="' + esc(work.id) + '"' +
      (current.has(work.id) ? ' checked' : '') + '><span>' + esc(work.title) +
      (work.audio_name || work.youtube ? '<span class="muted"> · ' +
        [work.audio_name && 'Audio',work.youtube && 'YouTube'].filter(Boolean).join(' y ') + '</span>' : '') + '</span></label>').join('') +
    '</div><p data-repertoire-empty class="muted" hidden>No hay marchas que coincidan.</p></div></details></fieldset>';
}

async function readItinerary(file) {
  if (file.size > itineraryFileLimit) throw new Error('El archivo del itinerario puede ocupar hasta 1 MiB.');
  let data;
  try { data = JSON.parse(await file.text()); } catch {
    throw new Error('El archivo del itinerario no contiene un JSON válido.');
  }
  return { name:file.name.slice(0,160), ...normalizeItinerary(data) };
}

export async function eventEditor(content, ctx, id) {
  const creating = id === 'nuevo';
  if (ctx.state.offline || !canManageEvents(ctx.state.member.role)) {
    content.innerHTML = back('Calendario','#/calendario') + empty('Gestionar eventos requiere permisos y conexión.');
    return;
  }
  const href = creating ? '#/calendario' : eventRoute(id);
  const previous = back(creating ? 'Calendario' : 'Evento',href);
  content.innerHTML = previous + header(creating ? 'Nuevo evento' : 'Editar evento') + '<p role="status">Cargando…</p>';
  const [audience,detail,{works}] = await Promise.all([
    creating ? ctx.api('/events/audience') : null,
    creating ? null : ctx.api('/events/' + id),
    ctx.api('/events/repertoire-options'),
  ]);
  if (detail?.event.cancelled) {
    content.innerHTML = previous + empty('El evento está cancelado.');
    return;
  }
  const event = detail?.event ?? {};
  const repertoire = new Set((detail?.repertoire ?? []).map(work => work.id));
  content.innerHTML = previous + header(creating ? 'Nuevo evento' : 'Editar evento','Los horarios se guardan en la hora de Madrid.') +
    '<div class="event-layout"><form class="card stack" id="event-form"><h2>Convocatoria</h2>' +
    field('title','Título','required maxlength="120"',event.title) +
    '<label>Tipo<select name="type">' + options(Object.fromEntries(eventTypes.map(type => [type,type])),event.type) + '</select></label>' +
    '<fieldset class="stack" id="itinerary-fields" hidden><legend>Itinerario de la procesión</legend>' +
    (detail?.itinerary ? '<p class="muted">Archivo actual · ' + esc(detail.itinerary.name) + '</p>' : '') +
    '<label>' + (detail?.itinerary ? 'Sustituir itinerario GeoJSON' : 'Cargar itinerario GeoJSON') +
    '<input type="file" name="routeFile" accept=".geojson,.json,application/geo+json,application/json" aria-describedby="itinerary-help"></label>' +
    '<p class="muted" id="itinerary-help">Archivo con un trazado LineString y etapas opcionales. Hasta 1 MiB.</p>' +
    (detail?.itinerary ? '<label class="choice"><input type="checkbox" name="removeRoute"><span>Retirar itinerario al guardar</span></label>' : '') +
    '</fieldset>' +
    '<label class="choice event-roll-call"><input type="checkbox" name="roll_call"' +
    ((creating || event.roll_call) ? ' checked' : '') + '><span><strong>Pasar lista</strong>' +
    '<span class="muted">Permite registrar la presencia de los convocados al comenzar el evento.</span></span></label>' +
    '<div class="field-grid event-date-fields">' +
    field('starts','Inicio','required type="datetime-local"',event.starts && localMinute(event.starts)) +
    field('ends','Fin aproximado','required type="datetime-local"',event.ends && localMinute(event.ends)) + '</div>' +
    '<div class="field-grid">' + field('location','Lugar','maxlength="200"',event.location) +
    field('town','Localidad','maxlength="120"',event.town) + '</div>' +
    field('meeting','Punto de encuentro','maxlength="200"',event.meeting) +
    area('description','Descripción','maxlength="3000"',event.description) +
    (audience ? audienceFields(audience.members) : '') +
    repertoireFields(works,repertoire) +
    '<label class="choice"><input type="checkbox" name="reminder"' + (event.reminder_minutes != null ? ' checked' : '') +
    '><span>Enviar recordatorio en Avisos</span></label>' +
    '<div id="reminder-minutes">' + field('minutes','Minutos de antelación','type="number" inputmode="numeric" min="1" max="10080" required',event.reminder_minutes ?? 120) +
    '</div>' + errorRegion + button('Guardar evento') + '</form><div class="stack">' +
    (creating ? '<section class="card"><h2>Documentos</h2><p class="muted">Guarda el evento para adjuntar documentos en PDF.</p></section>' :
      '<section class="card stack"><h2>Documentos</h2>' +
      '<div id="event-documents" class="row-list"' + (detail.attachments.length ? '' : ' hidden') + '>' +
      detail.attachments.map(file => row(file.name,'PDF','/api/files/' + file.id,'file')).join('') + '</div>' +
      '<form id="attachment" class="stack"><label>Adjuntar PDF<input required type="file" name="file" accept="application/pdf,.pdf"></label>' +
      errorRegion + button('Subir documento','secondary') + '</form></section>' +
      '<section class="card stack"><h2>Cancelar convocatoria</h2><p class="muted">El evento seguirá en el calendario y se publicará un aviso.</p>' +
      '<form id="cancel">' + errorRegion + button('Cancelar evento','secondary') + '</form></section>') + '</div></div>';
  const form = content.querySelector('#event-form');
  const itineraryFields = form.querySelector('#itinerary-fields');
  const routeFile = form.elements.routeFile;
  const removeRoute = form.elements.removeRoute;
  const updateItineraryFields = () => {
    const procession = form.elements.type.value === 'Procesión';
    itineraryFields.hidden = itineraryFields.disabled = !procession;
    routeFile.disabled = Boolean(removeRoute?.checked);
  };
  form.elements.type.addEventListener('change',updateItineraryFields);
  removeRoute?.addEventListener('change',updateItineraryFields);
  updateItineraryFields();
  const repertoireSearch = form.querySelector('[data-repertoire-search]');
  if (repertoireSearch) {
    const choices = [...form.querySelectorAll('[data-event-work]')];
    const status = form.querySelector('[data-repertoire-count]');
    const count = () => { status.textContent = '(' + repertoire.size + ')'; };
    for (const box of choices) box.onchange = () => {
      if (box.checked) repertoire.add(box.value);
      else repertoire.delete(box.value);
      count();
    };
    repertoireSearch.oninput = () => {
      const query = normalize(repertoireSearch.value);
      let found = false;
      for (const [index,box] of choices.entries()) {
        const visible = normalize(works[index].title + ' ' + works[index].authors).includes(query);
        box.closest('label').hidden = !visible;
        found ||= visible;
      }
      form.querySelector('[data-repertoire-empty]').hidden = found;
    };
    count();
  }
  const readAudience = creating ? bindAudience(form) : () => undefined;
  if (creating) {
    const rollCall = form.elements.roll_call;
    const useDefault = () => { if (!rollCall.dataset.changed) rollCall.checked = form.elements.type.value === 'Ensayo'; };
    rollCall.onchange = () => { rollCall.dataset.changed = 'true'; };
    form.elements.type.onchange = useDefault;
    useDefault();
  }
  const toggleReminder = () => {
    const enabled = form.elements.reminder.checked;
    form.querySelector('#reminder-minutes').hidden = !enabled;
    form.elements.minutes.disabled = !enabled;
  };
  form.elements.reminder.onchange = toggleReminder;
  toggleReminder();
  bindForm(form, async ({ audience_mode, routeFile, removeRoute, ...input }) => {
    const audience = readAudience();
    if (audience && !audience.members.length && !audience.instruments.length) {
      throw new Error('Selecciona al menos un miembro o un grupo de instrumentos.');
    }
    const itinerary = removeRoute ? null : routeFile?.name ? await readItinerary(routeFile) : undefined;
    const saved = await ctx.api(creating ? '/events' : '/events/' + id,creating ? 'POST' : 'PUT',{
      ...input, audience, itinerary, repertoire:[...repertoire], version:event.version,
      roll_call:form.elements.roll_call.checked, reminder_minutes:input.reminder ? Number(input.minutes) : null,
    });
    await ctx.refresh();
    ctx.toast('Evento guardado');
    ctx.go(eventRoute(saved.id));
  });
  const attachment = content.querySelector('#attachment');
  if (attachment) bindForm(attachment, async input => {
    const saved = await ctx.api('/events/' + id + '/attachments','POST',{ name:input.file.name, content:await pdfContent(input.file) },30000);
    if (!attachment.isConnected) return;
    const documents = content.querySelector('#event-documents');
    documents.insertAdjacentHTML('beforeend',row(input.file.name,'PDF','/api/files/' + saved.id,'file'));
    documents.hidden = false;
    attachment.reset();
    ctx.toast('Documento adjuntado');
  });
  const cancel = content.querySelector('#cancel');
  if (cancel) bindForm(cancel, async () => {
    if (!await ctx.confirmAction('¿Cancelar el evento?',event.title + ' · ' + displayTime(event.starts),'Cancelar evento')) return;
    await ctx.api('/events/' + id + '/cancel','POST',{ version:event.version });
    await ctx.refresh();
    ctx.toast('Evento cancelado');
    ctx.go(href);
  });
}

export async function composeNotice(content, ctx) {
  const previous = back('Avisos','#/avisos');
  if (!manager(ctx.state)) {
    content.innerHTML = previous + empty('Publicar avisos requiere permisos de gestión y conexión.');
    return;
  }
  content.innerHTML = previous + header('Publicar comunicado') + '<p role="status">Cargando destinatarios…</p>';
  const { members } = await ctx.api('/notices/audience');
  if (content.isConnected) drawNoticeComposer(content,ctx,previous,members);
}

function drawNoticeComposer(content, ctx, previous, members) {
  const events = ctx.state.data.events;
  const draft = ctx.state.noticeDraft ?? {};
  content.innerHTML = previous + header('Publicar comunicado') + '<div class="event-layout notice-composer">' +
    '<form class="card stack"><h2>Contenido del aviso</h2>' + field('title','Asunto','required maxlength="120"',draft.title) +
    noticeToolbar + area('message','Mensaje','required maxlength="4000" rows="7"',draft.message) +
    '<p id="notice-length" class="muted"></p>' +
    (events.length ? '<label>Convocatoria relacionada (opcional)<select name="eventId"><option value="">Ninguna</option>' +
      options(Object.fromEntries(events.map(event => [event.id,event.title + ' · ' + displayTime(event.starts)])),draft.eventId) + '</select></label>' : '') +
    audienceFields(members,'Enviar a') + '<p id="notice-audience" class="muted" aria-live="polite"></p>' +
    pollComposer(draft.poll) +
    errorRegion + '<div class="actions">' + button('Revisar aviso') + button('Descartar borrador','quiet','type="button" id="discard-notice"') +
    '</div></form><div class="stack"><section class="card stack notice-card" aria-label="Vista previa del aviso">' +
    '<h2>Vista previa</h2>' +
    '<strong id="notice-preview-title">Asunto del aviso</strong><p id="notice-preview-body" class="muted pre">El mensaje aparecerá aquí.</p>' +
    '<p id="notice-preview-event" class="muted" hidden></p><div id="notice-preview-poll" hidden></div></section></div></div>';
  const form = content.querySelector('form');
  const readAudience = bindAudience(form,draft.audience);
  const readPoll = bindPollComposer(form,draft.poll);
  bindNoticeToolbar(form);
  function describeAudience(event, selected) {
    if (!selected && event?.restricted) return 'Recibirán el aviso los convocados con una cuenta activa.';
    const count = selected ? members.filter(member =>
      selected.members.includes(member.id) || selected.instruments.includes(member.instrument)).length : members.length;
    if (!count) return selected ? 'Selecciona al menos un miembro o un grupo.' : 'Aún no hay cuentas activas.';
    return count + (count === 1 ? ' cuenta recibirá el aviso.' : ' cuentas recibirán el aviso.');
  }
  form.oninput = () => {
    const { title, message, eventId } = form.elements;
    const audience = readAudience();
    const poll = readPoll();
    message.required = !poll.enabled;
    ctx.state.noticeDraft = { title:title.value, message:message.value, eventId:eventId?.value, audience, poll };
    content.querySelector('#discard-notice').hidden = !(title.value || message.value || eventId?.value ||
      audience || poll.enabled || poll.question || poll.options.some(Boolean));
    content.querySelector('#notice-length').textContent = message.value.length + ' / 4000 caracteres';
    content.querySelector('#notice-preview-title').textContent = title.value.trim() || 'Asunto del aviso';
    content.querySelector('#notice-preview-body').innerHTML = renderNoticeText(message.value.trim()) || 'El mensaje aparecerá aquí.';
    const related = content.querySelector('#notice-preview-event');
    const event = events.find(item => item.id === eventId?.value);
    form.elements.audience_mode.options[0].textContent = event?.restricted ? 'Convocados al evento' : 'Toda la banda';
    const audienceStatus = content.querySelector('#notice-audience');
    const description = describeAudience(event,audience);
    if (audienceStatus.textContent !== description) audienceStatus.textContent = description;
    related.hidden = !event;
    related.textContent = event ? 'Convocatoria: ' + event.title : '';
    const previewPoll = content.querySelector('#notice-preview-poll');
    previewPoll.hidden = !poll.enabled;
    if (!poll.enabled) return;
    const answers = poll.options.filter(option => option.trim());
    previewPoll.innerHTML = '<div class="stack notice-results"><h3>' + esc(poll.question.trim() || 'Pregunta de la encuesta') + '</h3>' +
      '<p class="muted">' + (poll.multiple ? 'Respuesta múltiple' : 'Respuesta única') + '</p>' +
      (answers.length ? '<ul>' + answers.map(option => '<li>' + esc(option) + '</li>').join('') + '</ul>' : '') + '</div>';
  };
  form.oninput();
  content.querySelector('#discard-notice').onclick = async () => {
    if (!await ctx.confirmAction('¿Descartar el borrador?', 'Se perderán los cambios de este aviso.', 'Descartar')) return;
    ctx.state.noticeDraft = null;
    drawNoticeComposer(content,ctx,previous,members);
    content.querySelector('[name="title"]').focus();
  };
  bindForm(form, async ({ title, message, eventId }) => {
    const audience = readAudience();
    if (audience && !(audience.members.length || audience.instruments.length)) throw new Error('Selecciona al menos un miembro o un grupo.');
    const { enabled, ...poll } = readPoll();
    const plain = plainNoticeText(parseNoticeText(message)).trim();
    if (!plain && !enabled) throw new Error('Introduce un mensaje.');
    const summary = [plain,content.querySelector('#notice-audience').textContent,
      enabled && 'Encuesta · ' + poll.question.trim()].filter(Boolean).join('\n\n');
    if (!await ctx.confirmAction(title,summary,'Publicar aviso')) return;
    const result = await ctx.api('/notices','POST',{ title, message, eventId, audience, formatted:true, poll:enabled ? poll : undefined });
    ctx.state.noticeDraft = null;
    await ctx.refresh();
    if (!content.isConnected) return;
    ctx.toast('Aviso publicado');
    ctx.go('#/avisos/' + result.id);
  });
}

export async function formationEditor(content, ctx, id) {
  const href = eventRoute(id);
  const previous = back('Evento',href);
  if (!manager(ctx.state)) {
    content.innerHTML = previous + empty('Editar formaciones requiere permisos de gestión y conexión.');
    return;
  }
  const event = ctx.state.data.events.find(item => item.id === id);
  if (!event) {
    content.innerHTML = previous + empty('Evento no encontrado.');
    return;
  }
  content.innerHTML = previous + header('Formación',event.title) + '<p role="status">Cargando…</p>';
  const data = await ctx.api('/events/' + id + '/formation');
  const people = new Map(data.members.map(member => [member.id,member]));
  let columns = data.columns;
  let positions = [...data.positions];
  let selected = 0;
  let version = data.version;
  let baseline = [...data.positions];
  let baselineColumns = data.columns;

  function draw(focusSlot = false) {
    const assigned = people.get(positions[selected]);
    const active = data.members.filter(member => member.status === 'active');
    const occupied = positions.filter(Boolean).length;
    const changed = columns !== baselineColumns || positions.length !== baseline.length || positions.some((value,index) => value !== baseline[index]);
    const coordinate = pos => (Math.floor(pos / columns) + 1) + '.' + (pos % columns + 1);
    const sources = Object.fromEntries(data.sources.map(item => [item.id,item.title + ' · ' + displayTime(item.starts)]));
    const templates = Object.fromEntries(data.templates.map(item => [item.id,item.name + ' · ' + item.columns + ' columnas']));
    content.innerHTML = previous + header('Editor de formaciones',event.title) + '<div class="formation-layout"><section class="card stack">' +
      '<dl class="metrics"><div><dt>Puestos</dt><dd>' + positions.length + '</dd></div><div><dt>Columnas</dt><dd>' + columns +
      '</dd></div><div><dt>Asignados</dt><dd>' + occupied + '</dd></div><div><dt>Vacíos</dt><dd>' + (positions.length - occupied) + '</dd></div></dl>' +
      '<details class="formation-tools"><summary>Cambiar cuadrícula</summary><form id="reshape" class="stack"><div class="field-grid">' +
      field('columns','Columnas','required type="number" min="1" max="12"',columns) +
      field('rows','Filas','required type="number" min="1" max="240"',positions.length / columns) +
      '</div>' + errorRegion + button('Aplicar medidas','quiet') + '</form></details><p class="formation-front">' +
      icon('up') + 'Frente de la banda</p>' +
      '<div class="formation-scroll" tabindex="0" role="region" aria-label="Cuadrícula de la formación"><table class="formation-grid"><thead><tr><td></td>' +
      Array.from({length:columns},(_,col) => '<th scope="col">C' + (col + 1) + '</th>').join('') + '</tr></thead><tbody>' +
      Array.from({length:positions.length / columns},(_,r) => '<tr><th scope="row">' + (r + 1) + '</th>' + positions.slice(r * columns,(r + 1) * columns).map((person,c) => {
        const pos = r * columns + c;
        const member = people.get(person);
        return '<td><button type="button" data-position="' + pos + '" aria-pressed="' + (pos === selected) + '"' +
          (member ? '' : ' class="slot-empty"') + '><span>' + coordinate(pos) + '</span>' +
          (member ? '<span class="slot-avatar">' + initials(member.name) + '</span>' : icon('plus')) +
          '<strong>' + esc(member?.name ?? 'Vacío') + '</strong>' +
          (member ? '<span>' + instrument(member) + '</span>' : '') + '</button></td>';
      }).join('') + '</tr>').join('') + '</tbody></table></div><form class="stack" id="save-formation">' + errorRegion +
      '<p class="muted" role="status">' + (changed ? 'Hay cambios sin guardar.' : 'No hay cambios pendientes.') + '</p><div class="actions">' +
      button('Guardar formación') + (changed ? button('Descartar cambios','quiet','type="button" id="discard-formation"') : '') +
      '</div></form></section><div class="stack"><section class="card stack">' +
      '<h2>Fila ' + (Math.floor(selected / columns) + 1) + ' · Puesto ' + (selected % columns + 1) + '</h2>' +
      (assigned ? '<p><strong>' + esc(assigned.name) +
        '</strong><br><span class="muted">' + instrument(assigned) + ' · ' + otherIntention[assigned.intention] + '</span></p>' :
        '<p class="muted">Sin asignar</p>') +
      '<form id="assign" class="stack">' + field('query','Buscar componente','type="search"') +
      '<div class="stack"><label for="formation-person">Componente</label><select id="formation-person" name="person" size="5" required></select></div>' + errorRegion +
      '<div class="actions">' + button('Asignar o mover','primary') + button('Vaciar','secondary','type="button" id="clear-slot"') +
      '</div></form><div class="actions">' + button('Subir fila','quiet','type="button" data-row-move="-1"' + (selected < columns ? ' disabled' : '')) +
      button('Bajar fila','quiet','type="button" data-row-move="1"' + (selected >= positions.length - columns ? ' disabled' : '')) +
      '</div></section><section class="card stack"><h2>Copias y plantillas</h2>' +
      (Object.keys(sources).length ? '<form id="copy" class="stack"><label>Evento de origen<select name="source">' +
        options(sources) + '</select></label>' + errorRegion + button('Copiar formación','secondary') + '</form>' : '') +
      (Object.keys(templates).length ? '<form id="template" class="stack"><label>Plantilla<select name="source">' +
        options(templates) + '</select></label>' + errorRegion + button('Aplicar plantilla','secondary') + '</form>' : '') +
      '<form id="save-template" class="stack">' + field('name','Nombre de nueva plantilla','required maxlength="100"') +
      '<p class="muted">La plantilla guarda la cuadrícula sin componentes.</p>' + errorRegion +
      button('Guardar plantilla','secondary') + '</form></section></div></div>';
    const filtered = content.querySelector('#assign');
    function filterPeople() {
      filtered.elements.person.innerHTML = options(Object.fromEntries(active.filter(member => normalize(
        [member.name,member.instrument,member.voice].join(' ')).includes(normalize(filtered.elements.query.value)))
        .map(member => [member.id,member.name + ' · ' + otherIntention[member.intention]])),positions[selected]);
    }
    filtered.elements.query.oninput = filterPeople;
    filterPeople();
    for (const control of content.querySelectorAll('[data-position]')) {
      control.onclick = () => { selected = Number(control.dataset.position); draw(true); };
    }
    if (focusSlot) content.querySelector('[aria-pressed="true"]')?.focus();
    bindForm(filtered, async input => {
      const source = positions.indexOf(input.person);
      const occupant = positions[selected];
      if (source === selected) return;
      if (occupant && source < 0 && !await ctx.confirmAction('¿Sustituir componente?',people.get(occupant).name + ' dejará esta posición.','Sustituir')) return;
      if (source >= 0) positions[source] = occupant;
      positions[selected] = input.person;
      draw(true);
    });
    content.querySelector('#clear-slot').onclick = () => { positions[selected] = null; draw(true); };
    for (const control of content.querySelectorAll('[data-row-move]')) control.onclick = () => {
      const start = selected - selected % columns;
      const offset = Number(control.dataset.rowMove) * columns;
      const other = start + offset;
      if (other < 0 || other >= positions.length) return;
      for (let col = 0; col < columns; col++) {
        const first = start + col;
        const second = other + col;
        [positions[first],positions[second]] = [positions[second],positions[first]];
      }
      selected += offset;
      draw(true);
    };
    const discard = content.querySelector('#discard-formation');
    if (discard) discard.onclick = async () => {
      if (!await ctx.confirmAction('¿Descartar cambios?', 'Se recuperará la última formación guardada.', 'Descartar')) return;
      columns = baselineColumns;
      positions = [...baseline];
      selected = 0;
      draw(true);
    };
    bindForm(content.querySelector('#reshape'), async input => {
      const nextColumns = Number(input.columns);
      const nextRows = Number(input.rows);
      if (nextRows * nextColumns > 240) throw new Error('El máximo son 240 posiciones.');
      const next = Array(nextColumns * nextRows).fill(null);
      const removed = [];
      positions.forEach((person,pos) => {
        const row = Math.floor(pos / columns);
        const col = pos % columns;
        if (row < nextRows && col < nextColumns) next[row * nextColumns + col] = person;
        else if (person) removed.push(people.get(person).name);
      });
      if (removed.length && !await ctx.confirmAction('¿Reducir la cuadrícula?',removed.join(', ') + ' perderán su posición.','Cambiar cuadrícula')) return;
      columns = nextColumns;
      positions = next;
      selected = 0;
      draw();
    });
    bindForm(content.querySelector('#save-formation'), async () => {
      const removed = baseline.filter(person => person && !positions.includes(person));
      if (removed.length && !await ctx.confirmAction('¿Guardar estos cambios?',
        'Se retirará de la formación a ' + removed.map(id => people.get(id)?.name).join(', ') + '.', 'Guardar')) return;
      const result = await ctx.api('/events/' + id + '/formation','PUT',{ columns, positions, version, confirmRemoval:removed.length > 0 });
      version = result.version;
      baseline = [...result.positions];
      baselineColumns = result.columns;
      ctx.toast('Formación guardada');
      draw();
    });
    const copying = content.querySelector('#copy');
    if (copying) bindForm(copying, async input => {
      const source = await ctx.api('/events/' + input.source + '/formation');
      const removed = source.positions.filter(person => person && people.get(person)?.status !== 'active').length;
      if (!await ctx.confirmAction('¿Copiar formación?', 'La copia reemplaza la cuadrícula actual al guardar.' +
        (removed ? ' Se omitirán ' + removed + ' componentes de baja.' : ''),'Copiar')) return;
      columns = source.columns;
      positions = source.positions.map(person => people.get(person)?.status === 'active' ? person : null);
      selected = 0;
      draw();
    });
    const applying = content.querySelector('#template');
    if (applying) bindForm(applying, async input => {
      if (!await ctx.confirmAction('¿Aplicar plantilla?','La plantilla sustituirá la cuadrícula actual por posiciones vacías.','Aplicar')) return;
      const template = data.templates.find(item => item.id === input.source);
      columns = template.columns;
      positions = Array(template.size).fill(null);
      selected = 0;
      draw();
    });
    bindForm(content.querySelector('#save-template'), async input => {
      if (!version || positions.length !== baseline.length || columns !== baselineColumns ||
        positions.some((person,pos) => person !== baseline[pos])) throw new Error('Guarda primero la cuadrícula que quieres reutilizar.');
      await ctx.api('/events/' + id + '/template','POST',input);
      ctx.toast('Plantilla guardada');
      await formationEditor(content,ctx,id);
    });
  }
  draw();
}
