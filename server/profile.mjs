import { Buffer } from 'node:buffer';
import { JpegEmbedder } from 'pdf-lib';
import { requireThat, text } from './http.mjs';

const maxPhoto = 131_072;
export const profileBodyLimit = maxPhoto + 8_192;

const fullName = (givenName, familyName) => [givenName, familyName].filter(Boolean).join(' ');

export async function personalProfile(db, id) {
  const profile = await db.prepare(`
    SELECT name, profile_given_name AS given_name, profile_family_name AS family_name,
      profile_address AS address, profile_phone AS phone, profile_nickname AS nickname, profile_photo AS photo
    FROM members WHERE id = ? AND status = 'active'
  `).get(id);
  requireThat(profile,403,'Tu membresía no está activa.','inactive');
  const { name, ...details } = profile;
  // Las fichas anteriores (o renombradas desde el directorio) conservan el nombre completo.
  if (fullName(details.given_name,details.family_name) !== name) {
    details.given_name = name;
    details.family_name = '';
  }
  return details;
}

async function validatePhoto(value) {
  if (value === '') return;
  const message = 'Selecciona una foto válida.';
  requireThat(typeof value === 'string' && value.length <= maxPhoto,422,message);
  const decoded = Buffer.from(value,'base64');
  requireThat(decoded.length > 4 && decoded.toString('base64') === value &&
    decoded.readUInt16BE(decoded.length - 2) === 0xffd9,422,message);
  const image = await JpegEmbedder.for(Uint8Array.from(decoded)).catch(() => null);
  requireThat(image?.width > 0 && image.height > 0 && image.width <= 256 && image.height <= 256,422,message);
}

export async function savePersonalProfile(db, id, input) {
  const givenName = text(input.given_name,120,'Nombre',true);
  const familyName = text(input.family_name,120,'Apellidos');
  const name = text(fullName(givenName,familyName),120,'Nombre y apellidos',true);
  const address = text(input.address,300,'Dirección');
  const phone = text(input.phone,40,'Teléfono');
  const nickname = text(input.nickname,60,'Apodo');
  requireThat([name,address,phone,nickname].every(value => !value.includes('\0')),422,'Revisa los caracteres de los datos del perfil.');
  if (input.photo !== undefined) await validatePhoto(input.photo);
  const member = await db.prepare(`
    UPDATE members SET name = ?, profile_given_name = ?, profile_family_name = ?,
      profile_address = ?, profile_phone = ?, profile_nickname = ?,
      profile_photo = COALESCE(?, profile_photo)
    WHERE id = ? AND status = 'active'
    RETURNING name, profile_nickname, profile_photo
  `).get(name,givenName,familyName,address,phone,nickname,input.photo ?? null,id);
  requireThat(member,403,'Tu membresía no está activa.','inactive');
  return member;
}
