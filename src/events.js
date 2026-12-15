import { area, attendanceBadge, back, bindForm, button, dateOnly, dayKey, displayHour, displayTime, empty, errorRegion, esc, eventCard, field, fullDate,
  header, icon, instrument, intention, normalize, options, otherIntention, pill, presence, row, sectionTitle, segment, timeRange } from './ui.js';
import { canManage, canManageEvents, canTakeAttendance } from './roles.js';
import { bindRecordings, recordingControls } from './recordings.js';
import { showEventItinerary } from './event-itinerary.js';
import { canRespondToEvent, holyWeekDates } from './time.js';

const today = () => dayKey(new Date());
let selected = today();
let mode = 'month';
let holyWeekYear;
globalThis.addEventListener?.('calvario:private-cleared', () => {
  selected = today();
  mode = 'month';
  holyWeekYear = undefined;
});
const manager = state => !state.offline && canManage(state.member.role);
const rollManager = state => !state.offline && canTakeAttendance(state.member.role);
const eventHref = id => '#/calendario/' + id;

function whatsappEventLink(event, places) {
  const summary = [
    (event.cancelled ? 'Evento cancelado · ' : '') + event.title,
    fullDate(event.starts) + ' · ' + timeRange(event) + ' (hora de Madrid)',
    places,
    event.meeting ? 'Punto de encuentro: ' + event.meeting : '',
  ].filter(Boolean).join('\n');
  const message = [summary,event.description?.trim()].filter(Boolean).join('\n\n');
  return 'https://wa.me/?text=' + encodeURIComponent(message);
}

function changeMonth(direction) {
  const [year, month] = selected.split('-').map(Number);
  selected = new Date(Date.UTC(year, month - 1 + direction, 1)).toISOString().slice(0,10);
}

function monthCalendar(state) {
  const visible = state.data.events.filter(event => dayKey(event.starts).slice(0,7) === selected.slice(0,7));
  const byDay = Map.groupBy(visible, event => dayKey(event.starts));
  const [year, month] = selected.split('-').map(Number);
  const startDay = new Date(Date.UTC(year, month - 1, 1));
  const monthLabel = new Intl.DateTimeFormat('es-ES', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(startDay);
  const days = new Date(Date.UTC(year,month,0)).getUTCDate();
  const blanks = (startDay.getUTCDay() + 6) % 7;
  const previousDays = new Date(Date.UTC(year,month - 1,0)).getUTCDate();
  const trailing = (7 - (days + blanks) % 7) % 7;
  const inactiveDay = value => '<span class="inactive-day" aria-hidden="true">' + value + '</span>';
  const calendarGrid = mode === 'month' ? '<div class="month-grid">' +
    ['L','M','X','J','V','S','D'].map(label => '<span class="weekday" aria-hidden="true">' + label + '</span>').join('') +
    Array.from({length:blanks}, (_, i) => inactiveDay(previousDays - blanks + i + 1)).join('') +
    Array.from({length:days}, (_, i) => {
      const key = selected.slice(0,8) + String(i + 1).padStart(2,'0');
      const dayEvents = byDay.get(key) ?? [];
      const count = dayEvents.length;
      const dots = (dayEvents.some(event => !event.cancelled && event.type === 'Ensayo') ? '<i class="dot-rehearsal"></i>' : '') +
        (dayEvents.some(event => !event.cancelled && event.type !== 'Ensayo') ? '<i class="dot-event"></i>' : '') +
        (dayEvents.some(event => event.cancelled) ? '<i class="dot-cancelled"></i>' : '');
      return '<button type="button" class="day" data-day="' + key + '" aria-label="' + dateOnly(key) +
        (count ? ', ' + count + ' evento' + (count === 1 ? '' : 's') : '') + '" aria-pressed="' + (key === selected) + '"' +
        (key === today() ? ' aria-current="date"' : '') + '><span>' + (i + 1) + '</span>' +
        (dots ? '<span class="calendar-dots" aria-hidden="true">' + dots + '</span>' : '') + '</button>';
    }).join('') + Array.from({length:trailing}, (_, i) => inactiveDay(i + 1)).join('') + '</div>' +
    '<div class="calendar-legend"><span><i class="dot-rehearsal"></i>Ensayo</span><span><i class="dot-event"></i>Acto o concierto</span>' +
    (visible.some(event => event.cancelled) ? '<span><i class="dot-cancelled"></i>Cancelado</span>' : '') + '</div>' : '';
  const upcoming = visible.filter(event => Date.parse(event.starts) > Date.now() && !event.cancelled);
  const past = visible.filter(event => !upcoming.includes(event)).reverse();
  const cards = list => list.map(event => eventCard(event, state.pending[event.id])).join('');
  const daily = byDay.get(selected) ?? [];
  const schedule = mode === 'month' ? sectionTitle(dateOnly(selected),
    daily.length ? pill(daily.length + (daily.length === 1 ? ' evento' : ' eventos')) : '', 'calendario') +
    (daily.length ? cards(daily) : empty('No hay eventos este día.')) :
    (visible.length ? (upcoming.length ? '<div class="schedule-group">' + sectionTitle('Próximos') + cards(upcoming) + '</div>' : '') +
    (past.length ? '<div class="schedule-group">' + sectionTitle('Pasados y cancelados') + cards(past) + '</div>' : '') :
      empty('No hay eventos este mes.'));
  return '<div class="calendar-layout' + (mode === 'list' ? ' calendar-list' : '') + '"><section class="card calendar-card">' +
    '<div class="calendar-head"><div class="month-controls"><button type="button" id="previous" aria-label="Mes anterior">' + icon('left') +
    '</button><h2 aria-live="polite">' + monthLabel[0].toUpperCase() + monthLabel.slice(1) +
    '</h2><button type="button" id="next" aria-label="Mes siguiente">' + icon('right') + '</button></div>' +
    '<button type="button" id="today" class="button quiet">Hoy</button></div>' + calendarGrid + '</section>' +
    '<section class="schedule">' + schedule + '</section></div>';
}

const shortDate = new Intl.DateTimeFormat('es-ES',{ day:'numeric', month:'long', timeZone:'UTC' });

function holyWeekCalendar(state) {
  const currentDate = today();
  const currentYear = Number(currentDate.slice(0,4));
  holyWeekYear ??= currentYear + Number(currentDate > holyWeekDates(currentYear).end);
  const { start, end } = holyWeekDates(holyWeekYear);
  const processions = state.data.events.filter(event => {
    if (event.type !== 'Procesión' || event.cancelled) return false;
    const date = dayKey(event.starts);
    return date >= start && date <= end;
  });
  const groups = [...Map.groupBy(processions,event => dayKey(event.starts))].map(([date,events]) => {
    const label = date === start ? 'Domingo de Ramos' : date === end ? 'Domingo de Resurrección' : dateOnly(date);
    return '<div class="schedule-group">' + sectionTitle(label) +
      events.map(event => eventCard(event,state.pending[event.id])).join('') + '</div>';
  }).join('');
  const dateText = value => '<time datetime="' + value + '">' + shortDate.format(new Date(value + 'T12:00:00Z')) + '</time>';
  return '<div class="calendar-layout calendar-list"><section class="card calendar-card holy-week-card">' +
    '<div class="month-controls"><button type="button" id="previous" aria-label="Semana Santa del año anterior">' + icon('left') + '</button>' +
    '<h2 aria-live="polite">Semana Santa ' + holyWeekYear + '</h2>' +
    '<button type="button" id="next" aria-label="Semana Santa del año siguiente">' + icon('right') + '</button></div>' +
    '<dl class="holy-week-dates"><div><dt>Domingo de Ramos</dt><dd>' + dateText(start) + '</dd></div>' +
    '<div><dt>Domingo de Resurrección</dt><dd>' + dateText(end) + '</dd></div></dl>' +
    (state.offline ? '<p class="muted">Sin conexión. Se muestran las convocatorias guardadas.</p>' : '') + '</section>' +
    '<section class="schedule" aria-label="Procesiones programadas">' +
    (groups || empty('No hay procesiones programadas para esta Semana Santa.')) + '</section></div>';
}

export function calendar(content, ctx, focus) {
  const { state } = ctx;
  content.innerHTML = '<div class="calendar-view">' + header('Calendario','',
    !state.offline && canManageEvents(state.member.role) ? '<a class="button primary" href="#/calendario/nuevo">' + icon('plus') + 'Nuevo evento</a>' : '') +
    segment('Vista de calendario',[['month','Mes','grid'],['list','Lista','list'],['holy-week','Semana Santa','calendario']],mode) +
    (mode === 'holy-week' ? holyWeekCalendar(state) : monthCalendar(state)) + '</div>';
  const step = (direction,selector) => {
    if (mode === 'holy-week') holyWeekYear += direction;
    else changeMonth(direction);
    calendar(content,ctx,selector);
  };
  content.querySelector('#previous').onclick = () => step(-1,'#previous');
  content.querySelector('#next').onclick = () => step(1,'#next');
  content.querySelector('#today')?.addEventListener('click', () => { selected = today(); calendar(content,ctx,'#today'); });
  content.querySelector('.segments').onclick = event => {
    const value = event.target.closest('button')?.dataset.value;
    if (value) { mode = value; calendar(content,ctx,'.segments [aria-pressed="true"]'); }
  };
  content.querySelector('.month-grid')?.addEventListener('click', event => {
    const day = event.target.closest('button')?.dataset.day;
    if (day) { selected = day; calendar(content,ctx,'.day[aria-pressed="true"]'); }
  });
  if (focus) content.querySelector(focus)?.focus();
}

export async function eventPage(content, ctx, id, action) {
  const { state, api } = ctx;
  let event = state.data.events.find(item => item.id === id);
  if (!event) {
    content.innerHTML = back('Calendario','#/calendario') + empty('No se encuentra el evento.');
    return;
  }
  const href = eventHref(id);
  const prev = back('Calendario','#/calendario');
  let detail = null;
  if (!state.offline) {
    content.innerHTML = prev + header(event.title) + '<p class="muted" role="status">Cargando convocatoria…</p>';
    try {
      detail = await api('/events/' + id);
      event = detail.event;
      if (content.isConnected && (!action || action === 'responder')) ctx.confirmEventReading(id);
    } catch (error) {
      if (!error.network) throw error;
      ctx.networkFailure(error);
    }
  }
  const at = Date.now();
  const beforeStart = Date.parse(event.starts) > at;
  const open = canRespondToEvent(event,at);

  if (action === 'responder') {
    if (event.invited !== 0) return respond(content,ctx,event,open);
    content.innerHTML = back('Evento',href) + empty('No estás convocado a este evento.');
    return;
  }
  if (action === 'asistentes' || action === 'pasar-lista' || action === 'corregir') {
    const titles = { asistentes:'Asistentes', 'pasar-lista':'Pasar lista', corregir:'Corregir intención' };
    content.innerHTML = back('Evento',href) + header(titles[action],event.title);
    if (!detail) {
      content.insertAdjacentHTML('beforeend',empty('Necesitas conexión para consultar la lista.'));
    } else if (action === 'asistentes') {
      attendees(content, detail.roster, rollManager(state));
    } else if (action === 'corregir' && manager(state)) {
      corrections(content,ctx,event,detail.roster.filter(member => member.active && member.id !== state.member.id));
    } else if (action === 'pasar-lista' && rollManager(state)) {
      if (event.cancelled || !event.roll_call) {
        content.insertAdjacentHTML('beforeend',empty(event.cancelled ?
          'La convocatoria está cancelada.' : 'La lista de presencia se activa al editar este evento.'));
      } else if (beforeStart) {
        content.insertAdjacentHTML('beforeend','<section class="card stack"><h2>La lista se abre al comenzar</h2><p class="muted">' +
          displayTime(event.starts) + ' · Hora de Madrid</p></section>');
      } else {
        rollCall(content,ctx,event,detail.roster.filter(member => member.active));
      }
    } else {
      content.insertAdjacentHTML('beforeend',empty('Esta acción requiere permisos de gestión y depende del estado del evento.'));
    }
    return;
  }
  const pending = state.pending[id];
  const roster = detail?.roster ?? [];
  const counts = Object.fromEntries([...Map.groupBy(roster, member => member.intention)].map(([value, items]) => [value, items.length]));
  const places = [event.location,event.town].filter(Boolean).join(' · ');
  const map = encodeURIComponent([event.location,event.town].filter(Boolean).join(', '));
  const responses = (counts.yes ?? 0) + ' asistirán · ' + (counts.no ?? 0) + ' no asistirán · ' + (counts.unset ?? 0) + ' sin confirmar';
  const canEdit = !state.offline && canManageEvents(state.member.role) && !event.cancelled;
  const canShare = canManage(state.member.role);
  const repertoire = detail?.repertoire ?? [];
  const itinerary = event.type === 'Procesión' ? detail?.itinerary : null;
  const itineraryPanel = itinerary ? '<section class="stack event-itinerary" aria-labelledby="event-itinerary-heading">' +
    '<h2 id="event-itinerary-heading">' + icon('map') + 'Itinerario de la procesión</h2><div data-itinerary-viewer>' +
    '<p class="muted" role="status">Cargando el itinerario…</p></div></section>' : '';
  const mapPanel = !map ? '' : state.offline ? '<p class="muted">El mapa necesita conexión.</p>' :
    '<div class="event-map"><iframe title="Mapa de ' + esc(places) + '" width="400" height="230" ' +
    'loading="lazy" referrerpolicy="no-referrer" src="https://www.google.com/maps?q=' + map +
    '&amp;output=embed&amp;hl=es"></iframe></div>';
  const rollAction = !rollManager(state) || event.cancelled || !event.roll_call ? '' : beforeStart ?
    '<div class="event-roll-status">' + icon('clock') + '<div><strong>Pasar lista</strong>' +
    '<p>Se abre a las <time datetime="' + esc(event.starts) + '">' + displayHour(event.starts) + '</time></p></div></div>' :
    '<a class="button primary event-roll-action" href="' + href + '/pasar-lista">' + icon('clipboard') + 'Pasar lista</a>';
  const attendancePanel = '<section class="card stack event-attendance"><div class="event-labels"><h2>' +
    icon('clipboard') + 'Mi asistencia</h2>' +
    attendanceBadge(event.intention) + '</div>' +
    (pending ? '<div class="callout queue"><strong>' + (pending.error ? 'Cambio sin enviar' : 'Pendiente de envío') +
      '</strong><p>Tu selección local: ' + intention[pending.value] + '</p>' +
      (pending.error ? '<p>Respuesta registrada: ' + intention[event.intention] + '</p><p>' + esc(pending.error) + '</p>' : '') +
      button('Retirar cambio local','secondary','id="discard"') + '</div>' : '') +
    (event.reason ? '<p class="muted pre">Motivo privado: ' + esc(event.reason) + '</p>' : '') +
    '<p class="event-description muted">' + icon('clock') + (event.invited === 0 ? 'No estás convocado a este evento.' : open ? 'Puedes responder hasta que termine el día de inicio del evento (hora de Madrid).' :
      'Las respuestas están cerradas para este evento.') + '</p>' +
    (open && event.invited !== 0 ? '<a class="button primary event-action" href="' + href + '/responder"><span>' + icon('clipboard') +
      ((pending && !pending.error ? pending.value : event.intention) === 'unset' ? 'Responder asistencia' : 'Cambiar intención') +
      '</span>' + icon('arrow') + '</a>' : '') + '</section>';
  content.innerHTML = '<div class="event-view">' + prev + '<div class="event-layout">' +
    '<section class="card stack event-overview"><header class="event-heading">' +
    '<div class="event-labels">' + pill(event.type,'accent event-kind') +
    (canEdit ? '<a class="button quiet event-edit" href="' + href + '/editar">' + icon('pencil') + 'Editar</a>' : '') +
    '</div><h1 tabindex="-1">' + esc(event.title) + '</h1></header>' + rollAction +
    (event.cancelled ? '<div class="callout"><strong>Evento cancelado</strong><p>La convocatoria se conserva en el historial.</p></div>' : '') +
    (event.description ? '<p class="muted pre">' + esc(event.description) + '</p>' : '') +
    '<div class="event-facts"><div class="info-line"><span class="tile">' + icon('clock') + '</span><div><strong>' + fullDate(event.starts) +
    '</strong><p class="muted">' + timeRange(event) + ' · Hora de Madrid · Fin aproximado</p></div></div>' +
    (places ? '<div class="info-line"><span class="tile">' + icon('map') + '</span><div><strong>' +
      esc(event.location || event.town) + '</strong>' +
      (event.location && event.town ? '<p class="muted">' + esc(event.town) + '</p>' : '') + '</div></div>' : '') +
    (event.meeting ? '<div class="info-line"><span class="tile">' + icon('compass') + '</span><div><strong>Punto de encuentro</strong>' +
      '<p class="muted pre">' + esc(event.meeting) + '</p></div></div>' : '') + '</div>' +
    (canShare || map || detail ? '<div class="event-location-actions">' +
      (canShare ? '<a class="button section-action event-whatsapp" href="' + esc(whatsappEventLink(event,places)) +
        '" target="_blank" rel="noopener noreferrer">' + icon('share') + 'Compartir por WhatsApp</a>' : '') +
      (map ? '<a class="button secondary" target="_blank" rel="noopener noreferrer" href="https://www.google.com/maps/search/?api=1&amp;query=' +
        map + '">' + icon('compass') + 'Abrir en mapas</a>' : '') +
      (detail ? '<a class="button quiet" href="/api/events/' + id + '/calendar">' + icon('calendario') + 'Exportar .ics</a>' : '') + '</div>' : '') +
    (detail ? '<p class="event-description muted">La exportación crea una copia. Consulta aquí los cambios posteriores.</p>' : '') +
    (itinerary ? attendancePanel + itineraryPanel : mapPanel) +
    '</section><div class="stack event-side">' + (itinerary ? '' : attendancePanel) +
    (detail ? '<div class="row-list event-links">' +
    row('Asistentes',responses,href + '/asistentes','users') +
    (manager(state) ? row('Corregir intención','Revisar respuestas y motivos',href + '/corregir','perfil') +
      row('Formación','Editar posiciones y plantillas',href + '/formacion','grid') : '') +
    '</div>' : '') + '</div>' + (itinerary ? mapPanel : '') + (detail ? '<div class="stack">' + (repertoire.length ?
      '<section class="card stack"><h2>Repertorio del evento</h2><ol class="event-repertoire">' +
      repertoire.map(work => '<li><div class="stack"><h3>' + esc(work.title) + '</h3>' +
        recordingControls(work,state.offline) + '</div></li>').join('') + '</ol></section>' : '') +
    '<section class="card stack event-documents"><h2>' + icon('folder') + 'Documentación</h2>' +
    (detail.attachments.length ? '<div class="row-list">' + detail.attachments.map(file => row(file.name,'PDF','/api/files/' + file.id,'file')).join('') + '</div>' :
      '<p class="muted">Sin documentos adjuntos.</p>') +
    '</section></div>' : '') + '</div></div>';
  bindRecordings(content,ctx);
  if (itinerary) void showEventItinerary(content.querySelector('[data-itinerary-viewer]'),itinerary);
  content.querySelector('#discard')?.addEventListener('click', () => {
    ctx.setPending(id,null);
    ctx.render();
  });
}

function respond(content, ctx, event, open) {
  const href = eventHref(event.id);
  const pending = ctx.state.pending[event.id];
  const selected = pending?.value ?? event.intention;
  content.innerHTML = back('Evento',href) + header('Mi asistencia',event.title) +
    (!open ? empty('Las respuestas están cerradas.') : '<form class="card stack respond"><fieldset><legend>Selecciona tu respuesta</legend>' +
      Object.entries(intention).map(([value,label]) => '<label class="choice"><input type="radio" name="value" value="' + value + '"' +
        (value === selected ? ' checked' : '') + '><span>' + label + '</span></label>').join('') +
      '</fieldset><div id="reason">' + area('reason','Motivo de ausencia (opcional)','maxlength="500"',pending?.reason ?? event.reason) +
      '<p class="muted">Solo tú y Dirección podéis ver el motivo.</p></div>' + errorRegion +
      button('Guardar respuesta') + '</form>');
  const form = content.querySelector('form');
  if (!form) return;
  const reason = form.querySelector('#reason');
  function toggleReason() {
    reason.hidden = form.elements.value.value !== 'no';
    reason.querySelector('textarea').disabled = reason.hidden;
  }
  form.addEventListener('change',toggleReason);
  toggleReason();
  bindForm(form, async input => {
    await ctx.respond(event,input.value,input.reason ?? '');
    ctx.go(href);
  });
}

function attendees(content, members, showSummary) {
  const filters = [['all','Todos'],['yes','Asistirán'],['no','No asistirán'],['unset','Sin confirmar']];
  const totals = Map.groupBy(members, member => member.intention);
  let mode = 'all';
  content.insertAdjacentHTML('beforeend', '<div class="stack">' +
    '<div class="segments attendee-filters" role="group" aria-label="Filtrar asistentes">' +
    filters.map(([value,label]) => '<button type="button" data-value="' + value + '" aria-pressed="' + (value === mode) + '">' +
      '<span>' + label + '</span> <span class="attendee-count">' +
      (value === 'all' ? members.length : totals.get(value)?.length ?? 0) + '</span></button>').join('') + '</div>' +
    field('query','Buscar componente','type="search" autocomplete="off" placeholder="Nombre o instrumento"') +
    '<div id="roster" class="row-list attendee-roster"></div>' +
    (showSummary ? summary(members) : '') + '</div>');
  const search = content.querySelector('input');
  const groups = content.querySelector('.segments');
  const list = content.querySelector('#roster');
  function show() {
    const visible = members.filter(member => (member.intention === mode || mode === 'all') &&
      normalize(member.name + ' ' + member.instrument + ' ' + member.voice).includes(normalize(search.value)));
    list.innerHTML = visible.length ? visible.map(member => {
      const part = instrument(member);
      return '<div class="row"><div class="row-copy"><strong>' + esc(member.name) + '</strong>' +
        (part ? '<span class="muted">' + part + '</span>' : '') + '</div>' +
        pill(otherIntention[member.intention],member.intention === 'yes' ? 'good' : '') + '</div>';
    }).join('') : empty('No hay componentes con esos filtros.');
  }
  groups.onclick = event => {
    const chosen = event.target.closest('button');
    if (!chosen) return;
    mode = chosen.dataset.value;
    for (const control of groups.querySelectorAll('button')) control.setAttribute('aria-pressed',String(control === chosen));
    show();
  };
  search.oninput = show;
  show();
}

function summary(members) {
  const groups = Map.groupBy(members, member => JSON.stringify([member.instrument || '',member.voice || '']));
  const compare = new Intl.Collator('es',{ numeric:true }).compare;
  const entries = [...groups].map(([key, rows]) => ({ part:JSON.parse(key),rows }))
    .sort((a,b) => compare(a.part[0] || 'Sin instrumento',b.part[0] || 'Sin instrumento') || compare(a.part[1],b.part[1]));
  const metrics = (label, rows, key, statuses) => '<div class="attendee-metrics"><h4>' + label + '</h4><dl>' +
    statuses.map(([value, name, tone]) => '<div class="' + tone + '"><dt>' + name + '</dt><dd>' +
      rows.filter(row => row[key] === value).length + '</dd></div>').join('') + '</dl></div>';
  return '<details class="card attendee-summary"><summary><span>Resumen por instrumento y voz</span>' +
    icon('right') + '</summary>' + (entries.length ? '<div class="attendee-summary-grid">' + entries.map(
      ({ part:[instrumentName,voice],rows }) => '<section class="attendee-part"><header><h3>' +
      esc(instrumentName || 'Sin instrumento') + '</h3>' +
      (voice ? '<p class="muted">' + esc(voice) + '</p>' : '') + '</header>' +
      metrics('Intención',rows,'intention',[
        ['yes','Asistirán','positive'],['no','No asistirán','negative'],['unset','Sin confirmar','pending'],
      ]) +
      metrics('Presencia real',rows,'presence',[
        ['present','Presentes','positive'],['absent','No presentes','negative'],['unset','Sin registrar','pending'],
      ]) + '</section>').join('') + '</div>' : '<p class="muted">No hay componentes en esta convocatoria.</p>') + '</details>';
}

function rollCall(content, ctx, event, members) {
  if (!members.length) { content.insertAdjacentHTML('beforeend',empty('No hay componentes activos para pasar lista.')); return; }
  const values = new Map(members.map(member => [member.id,member.presence]));
  const status = [['present','Presente'],['absent','No presente'],['unset','Sin registrar']];
  content.insertAdjacentHTML('beforeend','<form class="stack roll-call"><section class="card stack"><p class="muted">' +
    'La presencia se registra por separado de la intención.</p><dl id="roll-totals" class="metrics"></dl>' +
    '<div class="field-grid">' + field('query','Buscar por nombre o instrumento','type="search" autocomplete="off"') +
    '<label>Estado de presencia<select name="filter"><option value="all">Todos</option>' + options(presence) + '</select></label></div>' +
    button('Marcar presentes los pendientes visibles','quiet','type="button" id="roll-bulk"') +
    '</section><div id="roll-list" class="stack"></div><div class="card roll-save">' + errorRegion +
    '<p id="roll-changes" class="muted" role="status"></p>' + button('Guardar presencia') + '</div></form>');
  const form = content.querySelector('.roll-call');
  const list = form.querySelector('#roll-list');
  const filter = () => members.filter(member => (form.elements.filter.value === 'all' ||
    values.get(member.id) === form.elements.filter.value) && normalize([member.name, member.instrument, member.voice].join(' '))
    .includes(normalize(form.elements.query.value)));
  const changes = () => members.filter(member => member.presence !== values.get(member.id));
  function drawSummary() {
    const counts = Map.groupBy(values.values(), value => value);
    const facts = [['Total',members.length],['Presentes', counts.get('present')?.length ?? 0],
      ['No presentes',counts.get('absent')?.length ?? 0],['Sin registrar',counts.get('unset')?.length ?? 0]];
    form.querySelector('#roll-totals').innerHTML = facts.map(([label,count]) => '<div><dt>' + label + '</dt><dd>' + count + '</dd></div>').join('');
    const count = changes().length;
    form.querySelector('#roll-changes').textContent = count + (count === 1 ? ' cambio por guardar' : ' cambios por guardar');
    form.querySelector('#roll-bulk').disabled = !filter().some(member => values.get(member.id) === 'unset');
  }
  function draw() {
    const visible = filter();
    list.innerHTML = visible.length ? visible.map(member => '<article class="card roll-person"><div class="event-labels">' +
      '<div><h2>' + esc(member.name) + '</h2><p class="muted">' + instrument(member) + '</p></div>' + pill(otherIntention[member.intention]) + '</div>' +
      (member.reason ? '<p class="muted pre">Motivo privado: ' + esc(member.reason) + '</p>' : '') +
      '<fieldset class="roll-options" data-person="' + esc(member.id) + '"><legend class="sr-only">Presencia de ' + esc(member.name) + '</legend>' +
      status.map(([key,label]) => '<label class="choice"><input type="radio" name="person-' + esc(member.id) + '" value="' + key +
        '"' + (values.get(member.id) === key ? ' checked' : '') + '><span>' + label + '</span></label>').join('') + '</fieldset></article>').join('') :
      empty('No hay componentes con esos filtros.');
    drawSummary();
  }
  form.elements.query.oninput = draw;
  form.elements.filter.onchange = draw;
  list.onchange = ({target}) => {
    const person = target.closest('[data-person]');
    if (!person || !values.has(person.dataset.person)) return;
    values.set(person.dataset.person,target.value);
    // Keep focus and visible selection until the filters change.
    drawSummary();
  };
  form.querySelector('#roll-bulk').onclick = async () => {
    const pending = filter().filter(member => values.get(member.id) === 'unset');
    if (!pending.length || !await ctx.confirmAction('¿Marcar como presentes?', 'Se marcarán ' + pending.length + ' componentes visibles sin registrar.', 'Marcar presentes')) return;
    pending.forEach(member => values.set(member.id,'present'));
    draw();
  };
  draw();
  bindForm(form, async () => {
    const rows = changes().map(member => ({ id:member.id, value:values.get(member.id), version:member.presence_version }));
    if (!rows.length) { ctx.toast('No hay cambios de presencia por guardar'); return; }
    try {
      await ctx.api('/events/' + event.id + '/presence','PUT',{ rows });
    } catch (error) {
      if (error.code !== 'presence_conflict') throw error;
      const { roster } = await ctx.api('/events/' + event.id);
      if (!form.isConnected) return;
      const latest = new Map(roster.filter(row => row.active).map(row => [row.id,row]));
      for (const member of members) {
        const remote = latest.get(member.id);
        if (!remote || remote.presence == null) throw new Error('La convocatoria ha cambiado. Vuelve a abrir la lista.');
        if (remote.presence_version === member.presence_version) continue;
        const local = values.get(member.id);
        if (local === member.presence || local === remote.presence ||
          !await ctx.confirmAction('Revisar presencia',member.name + ' · En la lista: ' + presence[remote.presence] +
            '. Tu selección: ' + presence[local] + '. Al volver se conserva la de la lista.', 'Mantener mi selección')) {
          values.set(member.id,remote.presence);
        }
        member.presence = remote.presence;
        member.presence_version = remote.presence_version;
      }
      draw();
      throw new Error('Lista actualizada. Revisa los cambios pendientes y vuelve a guardar si corresponde.');
    }
    await ctx.refresh();
    ctx.toast('Presencia guardada');
    ctx.go(eventHref(event.id));
  });
}

function corrections(content, ctx, event, members) {
  if (!members.length) {
    content.insertAdjacentHTML('beforeend',empty('No hay otros componentes activos.'));
    return;
  }
  content.insertAdjacentHTML('beforeend','<form class="card stack"><label>Componente<select name="person">' +
    options(Object.fromEntries(members.map(member => [member.id,member.name]))) + '</select></label>' +
    '<p id="private-reason" class="muted pre"></p><label>Intención<select name="value">' +
    options(otherIntention) + '</select></label>' + errorRegion + button('Guardar corrección') + '</form>');
  const form = content.querySelector('form');
  const current = () => members.find(member => member.id === form.elements.person.value);
  const selectMember = () => {
    const member = current();
    form.elements.value.value = member.intention;
    form.querySelector('#private-reason').textContent = member.reason ? 'Motivo privado: ' + member.reason : 'Sin motivo registrado.';
  };
  form.elements.person.onchange = selectMember;
  selectMember();
  bindForm(form,async input => {
    const member = current();
    if (!await ctx.confirmAction('¿Corregir la intención?', member.name + ' · ' + otherIntention[input.value], 'Guardar corrección')) return;
    await ctx.api('/events/' + event.id + '/intention/' + member.id,'PUT',{
      value:input.value,version:member.intention_version,
    });
    await ctx.refresh();
    ctx.toast('Corrección guardada');
    ctx.go(eventHref(event.id));
  });
}
