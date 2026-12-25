/* Looks for large hospitals on OpenStreetMap by name, for scripts/build-hospitals.mjs.

   The map's export of health facilities only has what is tagged as a hospital or clinic. Large hospitals are often
   drawn as a building or as grounds instead, so the export misses them. The build writes the hospitals it could not
   find there (--wanted); this script asks OpenStreetMap's own search (Nominatim) for each one and keeps the answers
   (© OpenStreetMap contributors, Open Database License).

     node scripts/find-on-map.mjs path/to/wanted.json path/to/found.json

   It asks once a second at most, as the search's rules require, and never asks twice for the same hospital: answers
   are kept in found.json, also "not found". Delete an entry there to have it looked for again. An answer kept
   earlier that the rules of scripts/map-names.mjs no longer take is looked for again by itself. */
import fs from 'node:fs';
import { isTheHospital, searchesFor } from './map-names.mjs';

const [wantedFile, foundFile] = process.argv.slice(2);
if (!wantedFile || !foundFile) { console.error('usage: node scripts/find-on-map.mjs wanted.json found.json'); process.exit(1); }
const wanted = JSON.parse(fs.readFileSync(wantedFile, 'utf8'));
const found = fs.existsSync(foundFile) ? JSON.parse(fs.readFileSync(foundFile, 'utf8')) : {};
const SEARCH = 'https://nominatim.openstreetmap.org/search';
const PAUSE_MS = 1100;
const sleep = (ms) => new Promise((done) => { setTimeout(done, ms); });

async function ask(q) {
  const url = `${SEARCH}?format=jsonv2&countrycodes=bd&limit=5&namedetails=1&accept-language=en&q=${encodeURIComponent(q)}`;
  const res = await fetch(url, { headers: { 'User-Agent': 'health-facility-list-builder/1.0' } });
  if (!res.ok) throw new Error(`the search answered ${res.status}`);
  // `name` is what the place is called on the map; its Bangla name, when it has another one, goes along in name_en's place holder.
  return (await res.json()).map((a) => ({ osm: `${a.osm_type[0]}${a.osm_id}`, lat: Number(a.lat), lon: Number(a.lon),
    name: [a.namedetails?.name, a.namedetails?.['name:bn']].filter(Boolean).join(' / ') || a.name || '', name_en: a.namedetails?.['name:en'] || '', category: a.category, type: a.type }));
}

// An answer kept under looser rules, or before a search was added for its kind of hospital, is looked for again.
const stale = (h) => {
  const kept = found[h.key];
  if (!kept) return false;
  if (kept.hit) return !isTheHospital(kept.hit, h, kept.hit.generic);
  return searchesFor(h).list.some(({ q }) => !kept.tried.includes(q));
};
const todo = wanted.filter((h) => found[h.key] === undefined || stale(h));
console.log(`${wanted.length} hospitals wanted, ${todo.length} to look for`);
let asked = 0; let hits = 0; let since = 0;
for (const h of todo) {
  const before = found[h.key];
  const tried = [...(before?.tried || [])];
  let hit = null;
  try {
    for (const { q, generic } of searchesFor(h).list) {
      if (tried.includes(q) && !before?.hit) continue; // asked before, without an answer that counts
      const answers = await ask(q);
      asked += 1; since += 1;
      if (!tried.includes(q)) tried.push(q);
      const good = answers.find((a) => isTheHospital(a, h, generic));
      await sleep(PAUSE_MS);
      if (good) { hit = { ...good, q, ...(generic && { generic }) }; break; }
    }
  } catch (err) {
    console.log(`stopped at "${h.name}": ${err.message}. Run again later to go on.`);
    break;
  }
  found[h.key] = { hit, tried };
  if (hit) hits += 1;
  if (since >= 25) { since = 0; fs.writeFileSync(foundFile, JSON.stringify(found, null, 1)); console.log(`  ${asked} searches, ${hits} hospitals found so far`); }
}
fs.writeFileSync(foundFile, JSON.stringify(found, null, 1));
const all = wanted.filter((h) => found[h.key]);
console.log(`done: ${all.filter((h) => found[h.key].hit).length} of ${all.length} wanted hospitals are on the map; ${wanted.length - all.length} still to look for`);
