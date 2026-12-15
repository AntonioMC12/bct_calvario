export const normalize = value => String(value ?? '').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();

const voiceNumbers = new Map([
  ['primer','1'], ['primero','1'], ['primera','1'],
  ['segundo','2'], ['segunda','2'],
  ['tercer','3'], ['tercero','3'], ['tercera','3'],
  ['cuarto','4'], ['cuarta','4'], ['quinto','5'], ['quinta','5'],
  ['sexto','6'], ['sexta','6'], ['septimo','7'], ['septima','7'],
  ['octavo','8'], ['octava','8'], ['noveno','9'], ['novena','9'],
  ['decimo','10'], ['decima','10'],
]);

const normalizePartLabel = value => normalize(value).replace(/\s+/gu,' ');

function normalizeVoice(value, instrument) {
  const label = normalizePartLabel(value);
  const prefix = instrument + ' ';
  const part = label.startsWith(prefix) ? label.slice(prefix.length).replace(/^de /,'') : label;
  const numbered = part.replace(/^(?:voz|parte) /,'').replace(/ (?:voz|parte)$/,'');
  const match = /^(?:(\d+)(?:\s*\.?\s*[ºª°])?|([a-z]+))(?:[ -]+(.+)|([a-z]))?$/u.exec(numbered);
  if (!match) return part;
  const number = match[1] ?? voiceNumbers.get(match[2]);
  return number ? [number,match[3] ?? match[4]].filter(Boolean).join(' ') : part;
}

// Las referencias nunca autorizan una parte que las etiquetas originales excluyen.
// Las copias previas a las referencias y las variantes ordinales conservan su lectura.
export function partMatch(file, member) {
  const instrument = normalizePartLabel(member.instrument);
  if (!instrument || normalizePartLabel(file.instrument) !== instrument) return null;
  if (file.catalog_instrument_id && member.catalog_instrument_id &&
      file.catalog_instrument_id !== member.catalog_instrument_id) return null;
  if (!normalizePartLabel(file.voice)) return 'common';
  const voice = normalizeVoice(file.voice,instrument);
  const primary = voice === normalizeVoice(member.voice,instrument);
  const secondary = Boolean(voice) && voice === normalizeVoice(member.secondary_voice,instrument);
  if (!primary && !secondary) return null;
  if (!file.catalog_voice_id || !file.catalog_instrument_id || !member.catalog_instrument_id) return 'legacy';
  if ((primary && file.catalog_voice_id === member.catalog_voice_id) ||
      (secondary && file.catalog_voice_id === member.catalog_secondary_voice_id)) return 'catalog';
  // Distintas entradas para una misma voz normalizada se tratan como alias históricos.
  return 'alias';
}

export const samePart = (file,member) => partMatch(file,member) !== null;
