/* Reads Bangladesh's places of care out of Overture Maps' places data, for scripts/build-hospitals.mjs (--overture).

   Overture Maps Foundation, https://overturemaps.org , publishes one list of places for the whole world, put
   together from Meta, Microsoft and Foursquare (licences: see the README). It is a set of large Parquet files on a
   public server. This script reads only what it needs with range requests: the index of each file that covers
   Bangladesh, then the parts of it that touch the country, and of those only the columns used here. For the release
   of 16 December 2026 that was one file of 810 MB, of which about 100 MB were read.

     npm install --no-save hyparquet hyparquet-compressors
     node scripts/fetch-overture.mjs path/to/overture-places.jsonl [--release 2026-12-16.0] [--bbox west,south,east,north]

   Without --release the newest one is taken. --bbox reads a smaller area, to try the script out.
   What is kept is wider than what Nearby lists: every place Overture files under health care, and every place whose
   name says hospital, clinic or the like. scripts/build-hospitals.mjs decides which of them are listed.
   Each line of the output is one place:
     { id, name, lat, lon, tree (Overture's categories, the widest first), confidence (0 to 1: how sure Overture is
       that the place exists), phones, address, locality, postcode, sources (whose data it is) } */
import fs from 'node:fs';

const args = process.argv.slice(2);
const arg = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : null);
const out = args[0];
if (!out || out.startsWith('--')) { console.error('usage: node scripts/fetch-overture.mjs places.jsonl [--release 2026-12-16.0] [--bbox w,s,e,n]'); process.exit(1); }
let hyparquet; let compressors;
try { hyparquet = await import('hyparquet'); ({ compressors } = await import('hyparquet-compressors')); } catch {
  console.error('This script needs two small packages that the app itself does not use:\n  npm install --no-save hyparquet hyparquet-compressors'); process.exit(1);
}
const { asyncBufferFromUrl, parquetMetadataAsync, parquetReadObjects } = hyparquet;

const BANGLADESH = [88.0, 20.5, 92.7, 26.7]; // west, south, east, north: generously, so parts of India and Myanmar are read too and dropped by country
const [W, S, E, N] = arg('--bbox') ? arg('--bbox').split(',').map(Number) : BANGLADESH;
const STAC = 'https://stac.overturemaps.org';
const AGENT = { headers: { 'User-Agent': 'health-facility-list-builder/1.0' } };
const json = async (url) => { const res = await fetch(url, AGENT); if (!res.ok) throw new Error(`${url} answered ${res.status}`); return res.json(); };
const touches = (b) => b && !(b[2] < W || b[0] > E || b[3] < S || b[1] > N);

const release = arg('--release') || (await json(`${STAC}/catalog.json`)).latest;
const collection = await json(`${STAC}/${release}/places/place/collection.json`);
const items = await Promise.all(collection.links.filter((l) => l.rel === 'item').map((l) => json(new URL(l.href, `${STAC}/${release}/places/place/collection.json`).href)));
const files = items.filter((item) => touches(item.bbox)).map((item) => ({ url: item.assets.aws.href, byteLength: item.assets.aws['file:size'] }));
console.log(`Overture release ${release}: ${files.length} of ${items.length} places files touch the area`);

/* A place is kept when Overture files it under health care or as a medical school, or when its name says what it is. */
const SAYS_CARE = /hospital|clinic|diagnos|medical cent|health (complex|cent|care)|nursing home|patholog|হাসপাতাল|হসপিটাল|ক্লিনিক|ডায়াগ|স্বাস্থ্য|নার্সিং হোম|প্যাথলজি/i;
const COLUMNS = ['id', 'names', 'taxonomy', 'confidence', 'bbox', 'addresses', 'phones', 'sources'];
const round = (n) => Number(n.toFixed(6));
const pause = (ms) => new Promise((done) => { setTimeout(done, ms); });

const lines = [];
let read = 0; let inCountry = 0;
for (const { url, byteLength } of files) {
  const whole = await asyncBufferFromUrl({ url, byteLength, requestInit: AGENT });
  const file = { byteLength, slice: async (from, to) => { read += (to ?? byteLength) - from; return whole.slice(from, to); } };
  const metadata = await parquetMetadataAsync(file);
  // Each row group says between which longitudes and latitudes its places lie.
  const edge = (group, column, end) => group.columns.find((c) => c.meta_data.path_in_schema.join('.') === column)?.meta_data.statistics?.[end];
  let start = 0;
  const groups = metadata.row_groups.map((group) => {
    const g = { start, rows: Number(group.num_rows), box: [edge(group, 'bbox.xmin', 'min_value'), edge(group, 'bbox.ymin', 'min_value'), edge(group, 'bbox.xmax', 'max_value'), edge(group, 'bbox.ymax', 'max_value')] };
    start += g.rows;
    return g;
  }).filter((g) => g.box.every((n) => typeof n === 'number') && touches(g.box));
  console.log(`${url.split('/').pop()}: ${groups.length} of ${metadata.row_groups.length} row groups touch the area`);
  for (const [at, g] of groups.entries()) {
    let rows;
    for (let tries = 1; ; tries += 1) {
      try { rows = await parquetReadObjects({ file, metadata, columns: COLUMNS, rowStart: g.start, rowEnd: g.start + g.rows, compressors }); break; } catch (err) {
        if (tries >= 4) throw err;
        console.log(`  ${err.message}: trying that part again`); await pause(5000);
      }
    }
    for (const r of rows) {
      if (!r.bbox || r.bbox.xmin < W || r.bbox.xmin > E || r.bbox.ymin < S || r.bbox.ymin > N) continue;
      const address = r.addresses?.[0] || {};
      if ((address.country || 'BD') !== 'BD') continue;
      inCountry += 1;
      const name = String(r.names?.primary || '').replace(/\s+/g, ' ').trim();
      const tree = r.taxonomy?.hierarchy || [];
      if (!name || !(tree[0] === 'health_care' || tree.includes('medical_school') || SAYS_CARE.test(name))) continue;
      lines.push(JSON.stringify({
        id: r.id, name, lat: round((r.bbox.ymin + r.bbox.ymax) / 2), lon: round((r.bbox.xmin + r.bbox.xmax) / 2), tree, confidence: Number(Number(r.confidence).toFixed(2)),
        phones: r.phones || [], address: address.freeform || '', locality: address.locality || '', postcode: address.postcode || '',
        sources: [...new Set((r.sources || []).map((s) => s.dataset))].sort(),
      }));
    }
    console.log(`  ${at + 1}/${groups.length}: ${lines.length} places of care so far, ${(read / 1e6).toFixed(0)} MB read`);
  }
}
fs.writeFileSync(out, `${lines.join('\n')}\n`);
console.log(`${lines.length} places of care of ${inCountry} places in Bangladesh written to ${out} (Overture release ${release}, ${(read / 1e6).toFixed(0)} MB read)`);
