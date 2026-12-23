import { test } from 'node:test';
import assert from 'node:assert/strict';
import { screenFor } from '../../ui/screens.js';
import { AGE_GROUPS } from '../conditions/conditionSearch.js';
import { ageIn, conditionIn, conditionNamed, destinationFor, screenForCommand } from './commands.js';

test('commands open the right screen in both languages', () => {
  const cases = {
    home: '/', 'Go home': '/', 'হোম': '/',
    'first aid': '/first-aid', 'ফার্স্ট এইড': '/first-aid',
    'find a hospital': '/nearby', 'হাসপাতাল': '/nearby',
    doctors: '/teleconsultation', 'ডাক্তার': '/teleconsultation',
    today: '/my-health/today', 'আজ': '/my-health/today',
    'my appointments': '/appointments', 'book an appointment': '/teleconsultation', 'follow-ups': '/follow-ups', 'ফলো-আপ': '/follow-ups',
    family: '/family', 'health documents': '/documents', 'health report': '/report',
    profile: '/profile', 'body map': '/body-map', 'check symptoms': '/symptom-checker',
  };
  for (const [said, path] of Object.entries(cases)) assert.equal(screenForCommand(said), path, said);
});

test('every command leads to a screen that exists', () => {
  for (const said of ['reminder', 'journal', 'history', 'language', 'voice alert', 'settings', 'chamber', 'my health']) {
    const path = screenForCommand(said);
    assert.ok(path, said);
    assert.notEqual(screenFor(path).id, 'home', `${said} → ${path}`);
  }
});

test('a condition is searched, and an emergency opens its guide', () => {
  assert.equal(destinationFor('Fever'), '/symptom-checker?q=Fever');
  assert.equal(destinationFor('জ্বর'), `/symptom-checker?q=${encodeURIComponent('জ্বর')}`);
  assert.equal(destinationFor('snake bite'), '/first-aid/snake_bite');
});

test('a word that fits several conditions shows them all', () => {
  assert.equal(conditionNamed('pain'), null);
  assert.equal(destinationFor('pain'), '/symptom-checker?q=pain');
  assert.equal(conditionNamed('fever').name, 'Fever');
});

test('a sentence opens the condition it names first', () => {
  assert.equal(conditionIn('I have fever and cough').name, 'Fever');
  assert.equal(conditionIn('cough, and then a fever').name, 'Cough');
  assert.equal(conditionIn('আমার জ্বর ও কাশি').name, 'Fever');
  assert.equal(conditionIn('কাশি আর জ্বরের সমস্যা').name, 'Cough');
  assert.equal(conditionIn('a routine question'), null, '"uti" inside another word is not a match');
  assert.equal(conditionIn('chest pain'), null);
});

test('an age is understood by years, months or name, and never guessed', () => {
  for (const group of AGE_GROUPS) for (const label of [group.en, group.bn]) assert.equal(ageIn(label), group.id, label);
  const cases = {
    '5 years old': 'child_s', '৫ বছর': 'child_s', '9': 'child', '13 years': 'child', '16 years': 'teen', '40': 'adult', '৬৫ বছর': 'adult',
    '8 months': 'infant', '২ বছর': 'infant', '18 months': 'infant', '3 months old': 'newborn', '৬ মাস': 'newborn', 'নবজাতক': 'newborn',
    adult: 'adult', 'প্রাপ্তবয়স্ক': 'adult', teenager: 'teen', child: 'which-child', 'শিশু': 'which-child',
    'call 999': '', 'fever for 3 days': '', '৩ দিন ধরে জ্বর': '', 'set reminder': '',
  };
  for (const [said, age] of Object.entries(cases)) assert.equal(ageIn(said), age, said);
});

test('"family medicine" is a specialty, not the family screen', () => {
  assert.equal(screenForCommand('family medicine'), null);
  assert.equal(screenForCommand('my family'), '/family');
});

test('nonsense is not guessed at', () => {
  assert.equal(destinationFor('qwertyuiop'), null);
  assert.equal(destinationFor('   '), null);
  assert.equal(destinationFor(null), null);
});
