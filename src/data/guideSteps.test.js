import { test } from 'node:test';
import assert from 'node:assert/strict';
import { firstAidGuides } from './firstAidGuides.js';
import { splitStep } from './guideSteps.js';

const squash = (s) => s.toLowerCase().replace(/[\s:]+/gu, '');

test('splits at the first sentence or a short lead-in', () => {
  assert.deepEqual(splitStep('Call 999. Lay them down.'), { headline: 'Call 999.', detail: 'Lay them down.' });
  assert.deepEqual(splitStep('Not breathing: give 5 breaths.'), { headline: 'Not breathing', detail: 'Give 5 breaths.' });
  assert.deepEqual(splitStep('Ask "Are you choking?" If they can cough, wait.'), { headline: 'Ask "Are you choking?"', detail: 'If they can cough, wait.' });
  assert.deepEqual(splitStep('কামড়ের জায়গা কাটবেন না। চুষবেন না।'), { headline: 'কামড়ের জায়গা কাটবেন না।', detail: 'চুষবেন না।' });
  assert.deepEqual(splitStep('Only one'), { headline: 'Only one', detail: '' });
  assert.deepEqual(splitStep(''), { headline: '', detail: '' });
});

test('no first-aid instruction loses or gains a word', () => {
  for (const guide of firstAidGuides) {
    for (const steps of [guide.steps, guide.translations.bn.steps]) {
      for (const step of steps) {
        const { headline, detail } = splitStep(step);
        assert.ok(headline, `${guide.id}: a headline`);
        assert.equal(squash(headline + detail), squash(step), `${guide.id}: ${step}`);
      }
    }
  }
});
