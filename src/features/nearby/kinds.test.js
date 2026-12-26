import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { KIND_NAMES, markOf } from './kinds.js';
import { KINDS } from './placeRules.js';

const css = fs.readFileSync(new URL('../../ui/veda.css', import.meta.url), 'utf8');
const lookOf = (kind) => css.match(new RegExp(`\\.kind-${kind} \\{ --kind: (#[0-9a-f]{3,6}|var\\(--green\\)); --glyph: (url\\("[^"]+"\\));`));

test('every kind of place has a name, and a colour and a picture of its own', () => {
  const colours = new Set(['var(--green)']); // a hospital's, the first look in veda.css
  const pictures = new Set();
  assert.match(css, /\.map-pin, \.kindmark \{ --kind: var\(--green\); --glyph: url\("[^"]+"\); \}/);
  for (const kind of KINDS) {
    assert.equal(KIND_NAMES[kind].length, 2, kind);
    assert.equal(markOf(kind), kind);
    if (kind === 'hospital') continue;
    const look = lookOf(kind);
    assert.ok(look, `veda.css has no .kind-${kind}`);
    colours.add(look[1]);
    pictures.add(look[2]);
  }
  assert.equal(colours.size, KINDS.length, 'two kinds share a colour');
  assert.equal(pictures.size, KINDS.length - 1, 'two kinds share a picture');
  assert.ok(lookOf('all'), 'the neutral look for places of several kinds');
});

test('a place of a kind the app does not know, or saved without one, is drawn as a hospital', () => {
  assert.equal(markOf(undefined), 'hospital');
  assert.equal(markOf('pharmacy'), 'hospital');
  assert.equal(markOf('toString'), 'hospital');
});
