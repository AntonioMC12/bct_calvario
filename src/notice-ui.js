import { bindForm, button, errorRegion, esc, field } from './ui.js';
import { noticeLink, parseNoticeText } from './notice-text.js';

function renderParts(parts) {
  return parts.map(part => {
    if (typeof part === 'string') return esc(part);
    const attributes = part.href ? ' href="' + esc(part.href) + '" target="_blank" rel="noopener noreferrer"' : '';
    return '<' + part.tag + attributes + '>' + renderParts(part.children) + '</' + part.tag + '>';
  }).join('');
}

export const renderNoticeText = message => renderParts(parseNoticeText(message));

export const noticeToolbar = '<div class="notice-toolbar" role="group" aria-label="Formato del mensaje">' +
  '<button type="button" class="button secondary" data-format="**" aria-label="Negrita"><strong>Negrita</strong></button>' +
  '<button type="button" class="button secondary" data-format="__" aria-label="Cursiva"><em>Cursiva</em></button>' +
  '<button type="button" class="button secondary" data-format="++" aria-label="Subrayado"><u>Subrayado</u></button>' +
  '<button type="button" class="button secondary" data-add-link aria-controls="notice-link-fields" aria-expanded="false">Enlace</button></div>' +
  '<div class="stack notice-link-fields" id="notice-link-fields" hidden>' +
  field('linkLabel','Texto del enlace','maxlength="300"') +
  field('linkUrl','Dirección del enlace','maxlength="1500" inputmode="url" autocomplete="off" placeholder="https://"') +
  '<div class="actions">' + button('Insertar enlace','secondary','type="button" data-insert-link') +
  button('Cancelar','quiet','type="button" data-cancel-link') + '</div></div>' +
  '<p class="form-error" data-format-feedback role="status" hidden></p>';

export function bindNoticeToolbar(form) {
  const { message, linkUrl, linkLabel } = form.elements;
  const fields = form.querySelector('#notice-link-fields');
  const toggle = form.querySelector('[data-add-link]');
  const feedback = form.querySelector('[data-format-feedback]');
  let linkSelection;
  const select = () => [message.selectionStart,message.selectionEnd];
  const showError = error => {
    feedback.textContent = error;
    feedback.hidden = !error;
  };
  const setLinkFields = open => {
    fields.hidden = !open;
    toggle.setAttribute('aria-expanded',String(open));
    showError('');
  };
  function replace(start, end, value, selection = [value.length,value.length]) {
    if (message.value.length - (end - start) + value.length > message.maxLength) {
      showError('El mensaje con formato puede ocupar hasta 4000 caracteres.');
      return false;
    }
    message.setRangeText(value,start,end);
    message.focus();
    message.setSelectionRange(start + selection[0],start + selection[1]);
    showError('');
    form.oninput();
    return true;
  }
  for (const control of form.querySelectorAll('[data-format]')) control.onclick = () => {
    const [start,end] = select();
    const mark = control.dataset.format;
    const current = message.value.slice(start,end);
    if (current && message.value.slice(start - mark.length,start) === mark && message.value.slice(end,end + mark.length) === mark) {
      replace(start - mark.length,end + mark.length,current,[0,current.length]);
    } else {
      const label = current || 'texto';
      replace(start,end,mark + label + mark,[mark.length,mark.length + label.length]);
    }
  };
  toggle.onclick = () => {
    if (!fields.hidden) return void setLinkFields(false);
    linkSelection = select();
    linkLabel.value = message.value.slice(...linkSelection).trim().replace(/\s+/g,' ').slice(0,300);
    linkUrl.value = '';
    setLinkFields(true);
    (linkLabel.value ? linkUrl : linkLabel).focus();
  };
  form.querySelector('[data-insert-link]').onclick = () => {
    const href = noticeLink(linkUrl.value);
    if (!href) {
      showError('Introduce una dirección que empiece por https:// o http://.');
      linkUrl.focus();
      return;
    }
    const label = linkLabel.value.trim() || href;
    const safeHref = href.replaceAll('(','%28').replaceAll(')','%29');
    if (replace(...linkSelection,'[' + label + '](' + safeHref + ')')) setLinkFields(false);
  };
  form.querySelector('[data-cancel-link]').onclick = () => {
    setLinkFields(false);
    toggle.focus();
  };
  fields.onkeydown = event => {
    if (event.key !== 'Enter' || event.target.tagName !== 'INPUT') return;
    event.preventDefault();
    form.querySelector('[data-insert-link]').click();
  };
}

export function pollComposer(draft) {
  return '<fieldset class="stack"><legend>Encuesta</legend><label class="choice">' +
    '<input type="checkbox" name="includePoll"' + (draft?.enabled ? ' checked' : '') + '>Añadir encuesta</label>' +
    '<fieldset class="stack" data-poll-fields hidden disabled><legend class="sr-only">Preguntas y respuestas</legend>' +
    field('question','Pregunta','required maxlength="200"',draft?.question) +
    '<label>Tipo de respuesta<select name="pollMode"><option value="single">Respuesta única</option>' +
    '<option value="multiple"' + (draft?.multiple ? ' selected' : '') + '>Respuesta múltiple</option></select></label>' +
    '<div class="stack" data-poll-options></div>' +
    button('Añadir opción','secondary','type="button" data-add-option') + '</fieldset></fieldset>';
}

export function bindPollComposer(form, draft) {
  const fields = form.querySelector('[data-poll-fields]');
  const options = form.querySelector('[data-poll-options]');
  const add = form.querySelector('[data-add-option]');
  const { includePoll, question, pollMode } = form.elements;
  const readOptions = () => Array.from(options.querySelectorAll('input'),input => input.value);
  const drawOptions = values => {
    options.innerHTML = values.map((value,index) => '<div class="notice-option">' +
      field('pollOption','Opción ' + (index + 1),'required maxlength="120"',value) +
      (values.length > 2 ? button('Quitar','quiet','type="button" data-remove-option="' + index +
        '" aria-label="Quitar opción ' + (index + 1) + '"') : '') + '</div>').join('');
    add.disabled = values.length >= 10;
  };
  const sync = () => { fields.hidden = fields.disabled = !includePoll.checked; };
  includePoll.addEventListener('change',sync);
  add.onclick = () => {
    drawOptions([...readOptions(),'']);
    options.lastElementChild.querySelector('input').focus();
    form.oninput();
  };
  options.onclick = event => {
    const remove = event.target.closest('[data-remove-option]');
    if (!remove) return;
    const index = Number(remove.dataset.removeOption);
    const values = readOptions();
    values.splice(index,1);
    drawOptions(values);
    options.children[Math.min(index,values.length - 1)].querySelector('input').focus();
    form.oninput();
  };
  drawOptions(draft?.options ?? ['','']);
  sync();
  return () => ({ enabled:includePoll.checked, question:question.value, multiple:pollMode.value === 'multiple', options:readOptions() });
}

const percentFormat = new Intl.NumberFormat('es-ES',{ style:'percent', maximumFractionDigits:1 });

function pollResults(options, choices, multiple, { total, counts }) {
  const participation = total === 0 ? 'Aún no hay votos' :
    total === 1 ? '1 persona ha votado' : total + ' personas han votado';
  return '<section class="poll-results stack" aria-labelledby="poll-results-title">' +
    '<div><h3 id="poll-results-title" tabindex="-1">Resultados</h3><p class="muted">' + participation + '</p>' +
    (multiple && total ? '<p class="poll-results-note muted">Cada porcentaje se calcula sobre las personas que votaron. Se podía elegir más de una opción.</p>' : '') +
    '</div><ul>' + options.map((option,index) => {
      const count = counts[index];
      const selected = choices.includes(index);
      return '<li' + (selected ? ' class="poll-result-selected"' : '') + '><div class="poll-result-heading"><span>' + esc(option) +
        '</span><strong>' + percentFormat.format(total ? count / total : 0) + '</strong></div>' +
        '<progress class="poll-result-bar" aria-hidden="true" value="' + count + '" max="' + (total || 1) + '"></progress>' +
        '<div class="poll-result-meta"><span>' + count + (count === 1 ? ' voto' : ' votos') + '</span>' +
        (selected ? '<span class="poll-result-choice">' + esc(multiple ? 'Tu selección' : 'Tu voto') + '</span>' : '') + '</div></li>';
    }).join('') + '</ul></section>';
}

export async function showNoticePoll(target, api, id, toast) {
  const endpoint = '/notices/' + id + '/poll';
  function draw(poll) {
    const { question, options, multiple, choices, canVote, results } = poll;
    const type = multiple ? 'checkbox' : 'radio';
    const prompt = multiple ? 'Puedes elegir varias opciones.' : 'Elige una opción.';
    target.innerHTML = '<h2 id="notice-poll-question">' + esc(question) + '</h2>' +
      (canVote ? '<form class="stack"><fieldset class="stack" aria-labelledby="notice-poll-question">' +
      '<p class="muted">' + prompt + '</p>' + options.map((option,index) =>
        '<label class="choice"><input type="' + type + '" name="choice" value="' + index + '"' +
        (choices.includes(index) ? ' checked' : '') + '><span>' + esc(option) + '</span></label>').join('') +
      '</fieldset>' + errorRegion + button(choices.length ? 'Actualizar voto' : 'Votar') + '</form>' : '') +
      (results ? pollResults(options,choices,multiple,results) : '');
    const form = target.querySelector('form');
    if (form) bindForm(form, async () => {
      const selected = Array.from(form.querySelectorAll('input:checked'),input => Number(input.value));
      if (!selected.length) throw new Error('Elige al menos una opción para votar.');
      draw(await api(endpoint,'PUT',{ choices:selected }));
      target.querySelector('#poll-results-title').focus();
      toast('Voto guardado');
    });
  }
  try {
    draw(await api(endpoint));
  } catch (error) {
    target.innerHTML = '<h2>Encuesta</h2><p class="muted" role="status">' + esc(error.message) + '</p>' +
      button('Reintentar','secondary','type="button"');
    target.querySelector('button').onclick = () => showNoticePoll(target,api,id,toast);
  }
}
