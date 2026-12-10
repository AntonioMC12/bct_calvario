import assert from 'node:assert/strict';
import { test } from 'node:test';
import { holyWeekDates } from '../src/time.js';

test('Semana Santa abarca de Ramos a Resurrección aunque cambie el mes', () => {
  assert.deepEqual(holyWeekDates(2024),{ start:'2024-03-24', end:'2024-03-31' });
  assert.deepEqual(holyWeekDates(2026),{ start:'2026-03-29', end:'2026-04-05' });
  assert.deepEqual(holyWeekDates(2027),{ start:'2027-03-21', end:'2027-03-28' });
  assert.deepEqual(holyWeekDates(2038),{ start:'2038-04-18', end:'2038-04-25' });
});
