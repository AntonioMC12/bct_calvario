import { area, back, bindForm, button, empty, errorRegion, esc, field, header, initials } from './ui.js';

const profileHref = '#/perfil';
const photoSource = photo => 'data:image/jpeg;base64,' + photo;

export function profileAvatar(member) {
  return member.profile_photo ? '<img src="' + esc(photoSource(member.profile_photo)) + '" alt="">' : initials(member.name);
}

async function preparePhoto(file) {
  if (!file.size || file.size > 10 * 1024 * 1024) throw new Error('Selecciona una imagen de hasta 10 MB.');
  if (!['image/jpeg','image/png','image/webp'].includes(file.type)) throw new Error('Selecciona una imagen JPG, PNG o WebP.');
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode().catch(() => { throw new Error('No se ha podido abrir la imagen.'); });
    const side = Math.min(image.naturalWidth,image.naturalHeight);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = Math.min(side,256);
    const context = canvas.getContext('2d',{ alpha:false });
    context.fillStyle = '#fff';
    context.fillRect(0,0,canvas.width,canvas.height);
    context.drawImage(image,(image.naturalWidth - side) / 2,(image.naturalHeight - side) / 2,side,side,
      0,0,canvas.width,canvas.height);
    return canvas.toDataURL('image/jpeg',.85).split(',')[1];
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function editProfile(content, ctx, save) {
  const heading = back('Perfil',profileHref) + header('Editar perfil');
  if (ctx.state.offline) {
    content.innerHTML = heading + empty('Conéctate a internet para editar tu perfil.');
    return;
  }
  content.innerHTML = heading + '<p class="muted" role="status">Cargando perfil…</p>';
  const details = await ctx.api('/profile');
  if (!content.isConnected) return;
  const member = ctx.state.member;
  content.innerHTML = heading + '<form class="card stack profile-editor">' +
    '<div class="profile-photo-field"><span class="avatar large" data-photo-preview>' +
    profileAvatar({ ...member, profile_photo:details.photo }) + '</span><div>' +
    '<label>Foto de perfil<input type="file" name="photo" accept="image/jpeg,image/png,image/webp" aria-describedby="photo-formats"></label>' +
    '<p class="muted" id="photo-formats">JPG, PNG o WebP. Hasta 10 MB.</p>' +
    (details.photo ? '<label class="choice profile-photo-remove"><input type="checkbox" name="removePhoto">Quitar foto</label>' : '') +
    '</div></div><div class="field-grid">' +
    field('given_name','Nombre','required maxlength="120" autocomplete="given-name"',details.given_name) +
    field('family_name','Apellidos','maxlength="120" autocomplete="family-name"',details.family_name) +
    '</div><div class="field-grid profile-contact-fields">' +
    field('nickname','Apodo','maxlength="60" autocomplete="nickname"',details.nickname) +
    field('phone','Número de teléfono','type="tel" maxlength="40" autocomplete="tel"',details.phone) + '</div>' +
    area('address','Dirección','aria-label="Dirección" rows="3" maxlength="300" autocomplete="street-address"',details.address) +
    errorRegion + '<div class="actions">' + button('Guardar cambios') +
    '<a class="button secondary" href="' + profileHref + '">Cancelar</a></div></form>';
  const form = content.querySelector('form');
  const input = form.elements.photo;
  const remove = form.elements.removePhoto;
  const preview = form.querySelector('[data-photo-preview]');
  const feedback = form.querySelector('.form-error');
  let pendingPhoto;
  const showPhoto = photo => {
    preview.innerHTML = profileAvatar({ ...member, profile_photo:photo });
  };
  input.addEventListener('change', () => {
    if (remove) remove.checked = false;
    feedback.hidden = true;
    const [file] = input.files;
    pendingPhoto = file && preparePhoto(file);
    if (!pendingPhoto) return showPhoto(details.photo);
    const selected = pendingPhoto;
    selected.then(photo => {
      if (pendingPhoto === selected) showPhoto(photo);
    }, error => {
      if (pendingPhoto !== selected) return;
      showPhoto(details.photo);
      feedback.textContent = error.message;
      feedback.hidden = false;
    });
  });
  remove?.addEventListener('change', () => {
    if (remove.checked) {
      input.value = '';
      pendingPhoto = undefined;
      feedback.hidden = true;
    }
    showPhoto(remove.checked ? '' : details.photo);
  });
  bindForm(form,async ({ photo, removePhoto, ...data }) => {
    if (photo.name && pendingPhoto) data.photo = await pendingPhoto;
    else if (removePhoto) data.photo = '';
    if (!form.isConnected) return;
    const updated = await ctx.api('/profile','PUT',data);
    if (ctx.state.member?.id !== member.id) return;
    save(updated);
    ctx.toast('Perfil actualizado.');
    if (form.isConnected) ctx.go(profileHref);
    else ctx.render();
  });
}
