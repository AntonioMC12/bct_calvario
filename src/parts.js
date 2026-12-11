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

export function samePart(file, member) {
  const instrument = normalizePartLabel(member.instrument);
  if (!instrument || normalizePartLabel(file.instrument) !== instrument) return false;
  if (!normalizePartLabel(file.voice)) return true;
  const voice = normalizeVoice(file.voice,instrument);
  const secondary = normalizeVoice(member.secondary_voice,instrument);
  return voice === normalizeVoice(member.voice,instrument) || (Boolean(secondary) && voice === secondary);
}
