export const zone = 'Europe/Madrid';

const partsFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

export function localMinute(date) {
  const p = Object.fromEntries(partsFormat.formatToParts(new Date(date)).map(x => [x.type, x.value]));
  return p.year + '-' + p.month + '-' + p.day + 'T' + p.hour + ':' + p.minute;
}

export function canRespondToEvent(event, at = Date.now()) {
  return !event.cancelled &&
    localMinute(at).slice(0,10) <= localMinute(event.starts).slice(0,10);
}

export function madridInstant(value) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const guess = Date.parse(value + 'Z');
  if (!Number.isFinite(guess)) return null;
  const candidates = [1, 2].map(hours => new Date(guess - hours * 3600000))
    .filter(date => localMinute(date) === value);
  return candidates.length === 1 ? candidates[0].toISOString() : null;
}

// Cómputo gregoriano de Oudin. https://aa.usno.navy.mil/faq/easter
export function holyWeekDates(year) {
  const div = (value, divisor) => Math.trunc(value / divisor);
  const century = div(year,100);
  const lunarCycle = year % 19;
  const lunarCorrection = div(century - 17,25);
  const epact = (century - div(century,4) - div(century - lunarCorrection,3) + 19 * lunarCycle + 15) % 30;
  const correction = div(epact,28) * (1 - div(epact,28) * div(29,epact + 1) * div(21 - lunarCycle,11));
  const fullMoon = epact - correction;
  const weekday = (year + div(year,4) + fullMoon + 2 - century + div(century,4)) % 7;
  const offset = fullMoon - weekday;
  const month = 3 + div(offset + 40,44);
  const day = offset + 28 - 31 * div(month,4);
  const date = delta => new Date(Date.UTC(year,month - 1,day + delta)).toISOString().slice(0,10);
  return { start:date(-7), end:date(0) };
}
