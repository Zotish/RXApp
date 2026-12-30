import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bookingDays, canCancel, isInPart, isUpcoming, joinLink, monthLabel, parseSlot, sortAppointments } from './booking.js';
import { awayFromDhaka, dhakaDay, dhakaTime, isDoctorSlot, parseDays, parseHours, sitsOn, slotInstant, slotsFor } from './schedule.js';

const NOW = new Date('2026-12-14T09:00:00+06:00');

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
  const a = { status: 'confirmed', when: new Date('2026-12-14T07:30:00+06:00') };
  assert.equal(isUpcoming(a, NOW), true);
  assert.equal(isUpcoming({ ...a, when: new Date('2026-12-14T06:59:00+06:00') }, NOW), false);
  assert.equal(isUpcoming({ ...a, status: 'cancelled' }, NOW), false);
  assert.equal(canCancel(a, NOW), true);
  assert.equal(canCancel({ ...a, status: 'in_progress' }, NOW), false);
});

test('soonest upcoming first, then the most recent past ones', () => {
  const at = (id, day, status = 'confirmed') => ({ id, status, when: new Date(`${day}T10:00:00+06:00`) });
  const sorted = sortAppointments([at('old', '2026-12-01'), at('later', '2026-12-20'), at('soon', '2026-12-15'), at('recent', '2026-12-10'), at('off', '2026-12-16', 'cancelled')], NOW);
  assert.deepEqual(sorted.map((a) => a.id), ['soon', 'later', 'off', 'recent', 'old']);
});

test('video links open the call itself, and only our own service gets the setting', () => {
  assert.equal(joinLink('https://meet.jit.si/veda-1'), 'https://meet.jit.si/veda-1#config.deeplinking.disabled=true');
  assert.equal(joinLink('https://meet.jit.si/veda-1#lang=bn'), 'https://meet.jit.si/veda-1#lang=bn');
  assert.equal(joinLink('https://zoom.example/j/1'), 'https://zoom.example/j/1');
  assert.deepEqual([joinLink(null), joinLink('')], ['', '']);
});

const EVENING = { available_days: 'sat,sun,mon,tue,wed,thu', available_hours: '18:00-21:00' };

test('a doctor is offered only on the days and hours set for them', () => {
  assert.deepEqual(slotsFor(EVENING), ['18:00', '18:30', '19:00', '19:30', '20:00', '20:30']);
  assert.equal(sitsOn(EVENING, '2026-12-25'), false, '25 December 2026 is a Friday');
  assert.deepEqual(bookingDays('2026-12-24', EVENING), ['2026-12-26', '2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30']);
  assert.deepEqual(bookingDays('2026-12-24', { available_days: 'fri' }), ['2026-12-25', '2027-01-01', '2027-01-08', '2027-01-15']);
});

test('a doctor with nothing set keeps the usual six times on every day', () => {
  assert.deepEqual(slotsFor({}), ['10:00', '10:30', '11:00', '15:00', '15:30', '16:00']);
  assert.deepEqual(slotsFor({ available_hours: 'evenings' }), slotsFor(null), 'old free text counts as not set');
  assert.equal(sitsOn({ available_days: 'Sat–Thu' }, '2026-12-25'), true);
});

test('days and hours are read strictly', () => {
  assert.deepEqual(parseDays('thu, sat,SUN'), ['sat', 'sun', 'thu']);
  assert.equal(parseDays(''), null);
  assert.equal(parseDays('sat,funday'), null);
  assert.deepEqual([parseHours('09:00-13:30').from, parseHours('09:00-13:30').to], ['09:00', '13:30']);
  assert.equal(slotsFor({ available_hours: '22:00-24:00' }).at(-1), '23:30');
  for (const bad of ['', '9-5', '09:00-09:00', '13:00-09:00', '09:15-10:00', '09:00-24:30', '25:00-26:00']) assert.equal(parseHours(bad), null, bad);
});

test('a moment is one of the doctor\'s times only in Bangladesh time', () => {
  const when = slotInstant('2026-12-26', '18:30');
  assert.equal(when.toISOString(), '2026-12-26T12:30:00.000Z');
  assert.deepEqual([dhakaDay(when), dhakaTime(when)], ['2026-12-26', '18:30']);
  assert.equal(isDoctorSlot(EVENING, when), true);
  assert.equal(isDoctorSlot(EVENING, slotInstant('2026-12-25', '18:30')), false, 'Friday');
  assert.equal(isDoctorSlot(EVENING, slotInstant('2026-12-26', '10:00')), false, 'morning');
  assert.equal(isDoctorSlot(EVENING, new Date(when.getTime() + 17 * 60000)), false, 'not on the half hour');
  assert.equal(isDoctorSlot({}, slotInstant('2026-12-25', '03:17')), false);
  assert.equal(dhakaDay(new Date('2026-12-31T19:00:00Z')), '2027-01-01', 'late evening in UTC is already the next day in Dhaka');
});

test('a phone on another country\'s clock is away from Bangladesh time, so a visit\'s time is named there', () => {
  const zone = process.env.TZ;
  const visit = slotInstant('2026-12-27', '10:00');
  try {
    process.env.TZ = 'Asia/Dhaka';
    assert.equal(awayFromDhaka(visit), false);
    process.env.TZ = 'Asia/Dubai';
    assert.equal(awayFromDhaka(visit), true);
    assert.equal(visit.getHours(), 8, 'the same moment is 8 o\'clock there');
    process.env.TZ = 'Asia/Kolkata';
    assert.equal(awayFromDhaka(visit), true, 'half an hour off is off');
    process.env.TZ = 'Asia/Thimphu';
    assert.equal(awayFromDhaka(visit), false, 'another country with the same hour');
  } finally {
    if (zone === undefined) delete process.env.TZ; else process.env.TZ = zone;
  }
});

test('a part of the day covers its own hours', () => {
  assert.deepEqual(['10:00', '11:30', '12:00', '17:30', '20:00'].map((time) => isInPart(time, 'morning')), [true, true, false, false, false]);
  assert.deepEqual([isInPart('12:30', 'noon'), isInPart('16:00', 'afternoon'), isInPart('18:30', 'evening'), isInPart('20:30', 'night'), isInPart('09:00', '')], [true, true, true, true, true]);
});
