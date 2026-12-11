import { actionLink, back, bindForm, button, displayTime, empty, errorRegion, esc, field, header, icon, normalize,
  options, pill, sectionTitle, area } from './ui.js';
import { canManageMaterial } from './roles.js';

const root = '#/gestion/material';
const conditions = { usable:'En buen estado', repair:'En reparación', unusable:'Fuera de servicio' };

function availableCount(item, loans = []) {
  return !item.archived && item.condition === 'usable' ? Math.max(0,item.quantity - loans.filter(loan => !loan.returned_at).length) : 0;
}

function availability(item, loan, available = 0) {
  if (item.archived) return pill('Archivado');
  if (loan && !available) return pill('Sin unidades libres','waiting');
  return item.condition === 'usable' ? pill('Disponible','good') : pill(conditions[item.condition],'waiting');
}

export async function materialPage(content, ctx, id) {
  const previous = back('Gestión','#/gestion');
  if (ctx.state.offline || !canManageMaterial(ctx.state.member.role)) {
    content.innerHTML = previous + empty('Gestionar material requiere permisos y conexión.');
    return;
  }
  content.innerHTML = previous + header('Material') + '<p role="status">Cargando…</p>';
  const { items, loans, members, requests } = await ctx.api('/material');
  const categories = [...new Set(items.map(item => item.category))].sort((a,b) => a.localeCompare(b,'es'));
  if (id === 'nuevo') return editMaterial(content,ctx,undefined,[],[],categories);
  const history = Map.groupBy(loans,loan => loan.item_id);
  if (id) {
    const item = items.find(item => item.id === id);
    if (item) return editMaterial(content,ctx,item,history.get(id) ?? [],members,categories);
    content.innerHTML = back('Material',root) + empty('No se encuentra el material.');
    return;
  }
  content.innerHTML = previous + '<div class="material-view stack">' + header('Material','Inventario y préstamos',
    '<a class="button primary" href="' + root + '/nuevo">' + icon('plus') + 'Añadir material</a>') +
    requestQueue(requests,items,loans) + '<div class="catalog-tools field-grid material-filters">' + field('query','Buscar por nombre o categoría','type="search"') +
    '<label>Disponibilidad<select name="status">' + options({ current:'En inventario', available:'Disponibles',
      loaned:'Prestados', archived:'Archivados', all:'Todos' }) + '</select></label></div><div class="stack" id="inventory"></div></div>';
  for (const form of content.querySelectorAll('[data-review-request]')) {
    form.addEventListener('submit',event => { form.dataset.choice = event.submitter?.dataset.choice; });
    bindForm(form,async () => {
      const action = form.dataset.choice;
      if (!action) return;
      await ctx.api('/material-requests/' + form.dataset.reviewRequest + '/' + action,'POST',{});
      ctx.toast(action === 'approve' ? 'Solicitud aprobada y préstamo registrado' : 'Solicitud rechazada');
      await materialPage(content,ctx);
    });
  }
  const target = content.querySelector('#inventory');
  const query = content.querySelector('[name="query"]');
  const status = content.querySelector('[name="status"]');
  function draw() {
    const term = normalize(query.value);
    const visible = items.filter(item => {
      if (!normalize([item.name,item.category].join(' ')).includes(term)) return false;
      const loan = history.get(item.id)?.some(loan => !loan.returned_at);
      const available = availableCount(item,history.get(item.id) ?? []);
      if (status.value === 'all') return true;
      if (status.value === 'archived') return Boolean(item.archived);
      if (item.archived) return false;
      if (status.value === 'available') return available > 0;
      if (status.value === 'loaned') return loan;
      return true;
    });
    target.innerHTML = visible.length ? Array.from(Map.groupBy(visible,item => item.category)).sort(([a],[b]) => a.localeCompare(b,'es')).map(([category,group]) =>
      '<section class="stack">' + sectionTitle(category) + group.map(item => {
      const loans = history.get(item.id) ?? [];
      const loan = loans.find(entry => !entry.returned_at);
      const available = availableCount(item,loans);
      return '<article class="card inventory-card"><span class="tile" aria-hidden="true">' + icon('grid') +
        '</span><h2 title="' + esc(item.name) + '">' + esc(item.name) + '</h2>' +
        '<div class="inventory-stock"><p class="muted">' + available + ' de ' + item.quantity + ' disponibles</p>' +
        availability(item,loan,available) + '</div><a class="button secondary section-action" aria-label="Ver ficha de ' + esc(item.name) +
        '" href="' + root + '/' + esc(item.id) + '">Ver ficha' + icon('right') + '</a></article>';
    }).join('') + '</section>').join('') : empty('No hay material con esos filtros.');
  }
  query.oninput = status.onchange = draw;
  draw();
}

function editMaterial(content, ctx, item, history = [], members = [], categories = []) {
  const loans = history.filter(entry => !entry.returned_at);
  const available = item ? availableCount(item,history) : 0;
  const endpoint = '/material' + (item ? '/' + item.id : '');
  const form = '<form id="material-form" class="stack"' + (item ? ' hidden' : '') + '><div class="field-grid">' +
    field('name','Nombre','required maxlength="120"',item?.name) +
    field('category','Categoría','required maxlength="80" list="material-categories" aria-describedby="category-help"',item?.category) +
    '<datalist id="material-categories">' + categories.map(category => '<option value="' + esc(category) + '"></option>').join('') + '</datalist>' +
    '<label>Estado<select name="condition">' + options(conditions,item?.condition) + '</select></label>' +
    field('quantity','Unidades totales','type="number" required min="1" max="10000" step="1"',item?.quantity ?? 1) + '</div>' +
    '<p class="muted" id="category-help">Elige una categoría existente o escribe una nueva. Se crea al guardar el material.</p>' +
    '<p class="muted">Indica cuántas unidades tiene la banda. Las disponibles se calculan descontando los préstamos activos.</p>' +
    area('notes','Notas','maxlength="1200" rows="3"',item?.notes) + errorRegion +
    '<div class="actions">' + button(item ? 'Guardar cambios' : 'Añadir material') +
    (item ? button('Cancelar','secondary','type="button" id="cancel-material-edit"') : '') + '</div></form>';
  content.innerHTML = back('Material',root) + '<div class="material-detail-view stack">' +
    header(item?.name ?? 'Añadir material',item ? item.category : 'Inventario de la banda',
      item ? button('Editar','secondary','type="button" id="edit-material"') : '') +
    (item ? '<div class="material-stock" aria-label="Existencias"><div><strong>' + available + '</strong><span>Disponibles</span></div>' +
      '<div><strong>' + loans.length + '</strong><span>Prestadas</span></div><div><strong>' + item.quantity + '</strong><span>En total</span></div></div>' +
      '<details class="card material-details" id="material-data"><summary><strong>Datos del material</strong><span class="muted">' +
      esc(item.category) + '</span>' + icon('right') + '</summary><div class="material-details-body stack">' +
      '<dl class="material-facts" id="material-facts"><div><dt>Nombre</dt><dd>' + esc(item.name) + '</dd></div>' +
      '<div><dt>Categoría</dt><dd>' + esc(item.category) + '</dd></div>' +
      '<div><dt>Estado</dt><dd>' + esc(conditions[item.condition]) + '</dd></div><div><dt>Unidades totales</dt><dd>' + item.quantity +
      '</dd></div><div><dt>Notas</dt><dd>' + esc(item.notes || 'Sin notas') + '</dd></div></dl>' + form + '</div></details>' :
      '<section class="card">' + form + '</section>') + '</div>';
  const editor = content.querySelector('#material-form');
  if (item) {
    const toggle = editing => {
      content.querySelector('#material-data').open = editing;
      content.querySelector('#material-facts').hidden = editing;
      editor.hidden = !editing;
      if (editing) editor.elements.name.focus();
      else { editor.reset(); content.querySelector('#edit-material').focus(); }
    };
    content.querySelector('#edit-material').onclick = () => toggle(true);
    content.querySelector('#cancel-material-edit').onclick = () => toggle(false);
  }
  bindForm(editor,async input => {
    const { id } = await ctx.api(endpoint,item ? 'PUT' : 'POST',{ ...input,code:item?.code ?? crypto.randomUUID(),quantity:Number(input.quantity),version:item?.version });
    ctx.toast(item ? 'Ficha actualizada' : 'Material añadido');
    ctx.go(root + '/' + id);
  });
  if (!item) return;
  const memberOptions = Object.fromEntries(members.map(member => [member.id,[member.name,member.instrument].filter(Boolean).join(' · ')]));
  const loanForm = available > 0 && members.length ?
    '<form data-action="loan" class="stack"><label>Prestar una unidad a<select name="memberId" required>' +
    '<option value="">Selecciona un miembro</option>' + options(memberOptions) + '</select></label>' + errorRegion +
    '<div class="actions">' + button('Registrar préstamo') + '</div></form>' : empty(item.archived ? 'Este material está archivado.' :
      item.condition !== 'usable' ? 'El material no está en condiciones de préstamo.' : 'No quedan unidades disponibles.');
  const active = loans.length ? '<div class="stack">' + loans.map(loan => '<form data-action="return" class="material-loan stack">' +
    '<input type="hidden" name="loanId" value="' + esc(loan.id) + '"><div><strong>' + esc(loan.member_name) +
    '</strong><p class="muted">Desde el ' + displayTime(loan.lent_at) + '</p></div>' + errorRegion +
    '<div class="actions">' + button('Registrar devolución','secondary') + '</div></form>').join('') + '</div>' :
      '<p class="muted">No hay préstamos activos.</p>';
  const archive = loans.length ? '' : '<form data-action="' + (item.archived ? 'restore' : 'archive') + '" class="stack">' + errorRegion +
    '<div class="actions">' + button(item.archived ? 'Restaurar al inventario' : 'Archivar material','quiet') + '</div></form>';
  const returned = history.filter(entry => entry.returned_at);
  content.querySelector('.material-detail-view').insertAdjacentHTML('beforeend','<section class="card stack">' + sectionTitle('Préstamos activos') +
    active + loanForm + '</section><details class="card material-details"><summary><strong>Historial de devoluciones</strong><span class="muted">' +
    returned.length + '</span>' + icon('right') + '</summary><div class="material-details-body stack">' + (returned.length ?
    returned.map(entry => '<div class="row"><div class="row-copy"><strong>' + esc(entry.member_name) + '</strong><span>' +
    displayTime(entry.lent_at) + ' · Devuelto el ' + displayTime(entry.returned_at) + '</span></div></div>').join('') :
    '<p class="muted">Aún no hay devoluciones.</p>') + '</div></details>' + archive);
  const messages = { loan:'Préstamo registrado', return:'Devolución registrada', archive:'Material archivado', restore:'Material restaurado' };
  for (const form of content.querySelectorAll('[data-action]')) bindForm(form,async input => {
    const action = form.dataset.action;
    if (action === 'archive' && !await ctx.confirmAction('¿Archivar material?',item.name,'Archivar')) return;
    await ctx.api(endpoint + '/' + action,'POST',{ ...input,version:item.version });
    ctx.toast(messages[action]);
    ctx.go(root + '/' + item.id);
  });
}

function requestQueue(requests, items, loans) {
  return '<section class="stack">' + sectionTitle('Solicitudes de material',requests.length + (requests.length === 1 ? ' pendiente' : ' pendientes')) +
    (requests.length ? requests.map(request => {
      const item = items.find(item => item.id === request.item_id);
      const available = item && request.member_status === 'active' && items.some(unit => unit.name === item.name &&
        unit.category === item.category && !unit.archived && unit.condition === 'usable' &&
        loans.filter(loan => loan.item_id === unit.id && !loan.returned_at).length < unit.quantity);
      return '<form class="card stack" data-review-request="' + esc(request.id) + '"><h3>' + esc(request.item_name) +
        '</h3><p>' + esc(request.member_name) + '</p><p class="muted">' +
        displayTime(request.created_at) + (available ? '' : ' · Material o solicitante no disponible') + '</p>' + errorRegion +
        '<div class="actions">' + button('Aprobar y prestar','primary','data-choice="approve"' + (available ? '' : ' disabled')) +
        button('Rechazar','secondary','data-choice="reject"') + '</div></form>';
    }).join('') : empty('No hay solicitudes pendientes.')) + '</section>';
}

const requestStatuses = { pending:'Pendiente',approved:'Aprobada',rejected:'Rechazada',cancelled:'Cancelada' };

export async function myMaterialPage(content, ctx) {
  const previous = back('Perfil','#/perfil');
  if (ctx.state.offline) {
    content.innerHTML = previous + header('Mi material') + empty('Necesitas conexión para consultar o solicitar material.');
    return;
  }
  content.innerHTML = previous + header('Mi material') + '<p role="status">Cargando…</p>';
  const { items, requests, loans } = await ctx.api('/my-material');
  const current = loans.filter(loan => !loan.returned_at);
  const returned = loans.filter(loan => loan.returned_at);
  const loanRows = entries => entries.map(loan => '<article class="card stack"><h3>' + esc(loan.item_name) +
    '</h3><p class="muted">' + 'Desde el ' + displayTime(loan.lent_at) + '</p>' +
    (loan.returned_at ? '<p>Devuelto el ' + displayTime(loan.returned_at) + '</p>' : pill('En préstamo','waiting')) + '</article>').join('');
  content.innerHTML = previous + header('Mi material','Solicita material de la banda y consulta tus préstamos.',
    button('Pedir material','primary','type="button" id="ask-material"')) +
    '<div class="my-material stack"><p class="muted">Cada solicitud es para una unidad. El préstamo se confirma cuando Dirección o Administración la aprueba.</p>' +
    '<section class="stack">' + sectionTitle('Mis solicitudes') + (requests.length ? requests.map(request =>
      '<article class="card material-request"><div class="material-request-head"><div class="material-request-title"><span class="tile">' +
      icon('box') + '</span><div><h3>' + esc(request.item_name) + '</h3><p class="muted">Solicitado el <time datetime="' +
      esc(request.created_at) + '">' + displayTime(request.created_at) + '</time></p></div></div>' +
      pill(requestStatuses[request.status],request.status === 'pending' ? 'waiting status-dot' : '') + '</div>' +
      (request.status === 'pending' ? '<form class="material-request-actions" data-cancel-request="' + esc(request.id) + '">' + errorRegion +
        button('Cancelar solicitud','secondary','aria-label="Cancelar solicitud de ' + esc(request.item_name) + '"') +
        '</form>' : '') + '</article>').join('') : empty('Todavía no has solicitado material.')) +
    '</section><section class="stack">' + sectionTitle('Material en préstamo') +
    (current.length ? loanRows(current) : empty('No tienes material prestado.')) + '</section>' +
    (returned.length ? '<section class="stack">' + sectionTitle('Material devuelto') + loanRows(returned) + '</section>' : '') +
    '</div><dialog id="material-picker" aria-labelledby="material-picker-title"><div class="stack"><div class="actions">' +
    '<h2 id="material-picker-title">Pedir material</h2>' + button('Cerrar','quiet','type="button" id="close-material-picker"') +
    '</div><p class="muted">Material disponible. Las solicitudes pendientes no reservan unidades.</p><div id="available-material" class="stack"></div></div></dialog>';
  const picker = content.querySelector('#material-picker');
  const available = content.querySelector('#available-material');
  const groups = Map.groupBy(items,item => JSON.stringify([item.name,item.category]));
  available.innerHTML = groups.size ? Array.from(groups.values()).map(group => {
    const candidates = group.filter(item => !requests.some(request => request.item_id === item.id && request.status === 'pending'));
    const availableUnits = group.reduce((total,item) => total + item.available,0);
    return '<form class="card stack" data-request-item="' + esc(candidates[0]?.id ?? '') + '"><h3>' + esc(group[0].name) +
      '</h3><p class="muted">' + esc(group[0].category) + ' · ' + availableUnits + (availableUnits === 1 ? ' disponible' : ' disponibles') +
      '</p>' + errorRegion + button(candidates.length ? 'Solicitar una unidad' : 'Ya solicitado','secondary',candidates.length ? '' : 'disabled') + '</form>';
  }).join('') : empty('Ahora no hay material disponible.');
  content.querySelector('#ask-material').onclick = () => picker.showModal();
  content.querySelector('#close-material-picker').onclick = () => picker.close();
  for (const form of available.querySelectorAll('[data-request-item]')) bindForm(form,async () => {
    await ctx.api('/material-requests','POST',{ itemId:form.dataset.requestItem });
    picker.close();
    ctx.toast('Solicitud enviada');
    await myMaterialPage(content,ctx);
  });
  for (const form of content.querySelectorAll('[data-cancel-request]')) bindForm(form,async () => {
    await ctx.api('/material-requests/' + form.dataset.cancelRequest + '/cancel','POST',{});
    ctx.toast('Solicitud cancelada');
    await myMaterialPage(content,ctx);
  });
}
