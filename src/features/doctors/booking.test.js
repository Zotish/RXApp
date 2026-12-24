import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bookingDays, canCancel, isUpcoming, joinLink, monthLabel, parseSlot, sortAppointments } from './booking.js';

const NOW = new Date('2026-12-14T09:00:00');

test('offers the five days after today', () => {
  assert.deepEqual(bookingDays('2026-12-29'), ['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03']);
});

test('the month label covers both months when the days cross over', () => {
  assert.equal(monthLabel(bookingDays('2026-12-13')), 'December 2026');
  assert.equal(monthLabel(bookingDays('2026-12-29')), 'December 2026 – January 2027');
});

test('a slot from the address must be real and in the future', () => {
  const slot = parseSlot('2026-12-15T10:30', NOW);
  assert.deepEqual([slot.date, slot.time], ['2026-12-15', '10:30']);
  for (const bad of [null, '', '2026-12-15', '2026-12-15T10:30:00', '2026-02-31T10:00', '2026-13-01T10:00', '2026-12-14T08:59', 'x']) {
    assert.equal(parseSlot(bad, NOW), null, String(bad));
  }
});

test('an appointment stays upcoming until two hours after it starts', () => {
  const a = { status: 'confirmed', when: new Date('2026-12-14T07:30:00') };
  assert.equal(isUpcoming(a, NOW), true);
  assert.equal(isUpcoming({ ...a, when: new Date('2026-12-14T06:59:00') }, NOW), false);
  assert.equal(isUpcoming({ ...a, status: 'cancelled' }, NOW), false);
  assert.equal(canCancel(a, NOW), true);
  assert.equal(canCancel({ ...a, status: 'in_progress' }, NOW), false);
});

test('soonest upcoming first, then the most recent past ones', () => {
  const at = (id, day, status = 'confirmed') => ({ id, status, when: new Date(`${day}T10:00:00`) });
  const sorted = sortAppointments([at('old', '2026-12-01'), at('later', '2026-12-20'), at('soon', '2026-12-15'), at('recent', '2026-12-10'), at('off', '2026-12-16', 'cancelled')], NOW);
  assert.deepEqual(sorted.map((a) => a.id), ['soon', 'later', 'off', 'recent', 'old']);
});

test('video links open the call itself, and only our own service gets the setting', () => {
  assert.equal(joinLink('https://meet.jit.si/veda-1'), 'https://meet.jit.si/veda-1#config.deeplinking.disabled=true');
  assert.equal(joinLink('https://meet.jit.si/veda-1#lang=bn'), 'https://meet.jit.si/veda-1#lang=bn');
  assert.equal(joinLink('https://zoom.example/j/1'), 'https://zoom.example/j/1');
  assert.deepEqual([joinLink(null), joinLink('')], ['', '']);
});
