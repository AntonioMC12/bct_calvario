export const normalize = value => String(value ?? '').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();

export function samePart(file, member) {
  const instrument = normalize(member.instrument);
  const voice = normalize(file.voice);
  const secondary = normalize(member.secondary_voice);
  return Boolean(instrument) && normalize(file.instrument) === instrument &&
    (voice === normalize(member.voice) || (Boolean(secondary) && voice === secondary));
}
