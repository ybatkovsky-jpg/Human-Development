// HD-17 PHY idlist reconciliation supplement (Lev, technical) — Node fetch version.
// Same method as phy_idlist_reconciliation.py: independent idlist pass (sort P_PDATE_D asc,
// pageSize=1000) over the frozen PHY query, then fill missing IDs via EXT_ID core query.
// Resumes from saved idlist/fill pages. Frozen query unchanged.
import fs from 'node:fs/promises';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import path from 'node:path';

const ROOT = process.cwd();
const Q = JSON.parse(await fs.readFile(path.join(ROOT, 'queries.json'), 'utf8')).PHY;
const OUT = path.join(ROOT, 'reconciliation', 'PHY');
const IDL = path.join(OUT, 'idlist');
const FILL = path.join(OUT, 'fill');
await fs.mkdir(IDL, { recursive: true });
await fs.mkdir(FILL, { recursive: true });
const BASE = 'https://www.ebi.ac.uk/europepmc/webservices/rest/search';
const SORT = 'P_PDATE_D asc';
const PAGE = 1000;
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchText(url, tries = 6) {
  let last;
  for (let a = 0; a < tries; a++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': 'Lev-HD17-reconciliation' }, signal: AbortSignal.timeout(90000) });
      const text = await r.text();
      if (r.status !== 200) throw new Error('status ' + r.status + ' ' + text.slice(0, 80));
      return text;
    } catch (e) { last = e; console.log('retry', a + 1, String(e).slice(0, 100)); await sleep(Math.min(2000 * (a + 1), 10000)); }
  }
  throw new Error('fetch failed ' + String(last));
}

async function idsFromDir(dir) {
  const ids = new Set();
  let files = [];
  try { files = (await fs.readdir(dir)).filter((f) => f.endsWith('.json.gz')).sort(); } catch {}
  for (const f of files) {
    const o = JSON.parse(zlib.gunzipSync(await fs.readFile(path.join(dir, f))).toString('utf8'));
    for (const r of o.resultList?.result || []) ids.add(r.source + ':' + r.id);
  }
  return ids;
}

const existing = await idsFromDir(path.join(ROOT, 'raw', 'PHY'));
console.log('chain unique', existing.size);

const metas = (await fs.readdir(IDL)).filter((f) => f.endsWith('.meta.json')).sort();
let cursor = '*';
let page = 0;
let hit = null;
const drift = [];
if (metas.length) {
  const last = JSON.parse(await fs.readFile(path.join(IDL, metas[metas.length - 1]), 'utf8'));
  cursor = last.next_cursor; page = last.page; hit = last.hitCount;
}
const idlistIds = await idsFromDir(IDL);

for (;;) {
  const url = BASE + '?' + new URLSearchParams({ query: Q, format: 'json', resultType: 'idlist', pageSize: String(PAGE), cursorMark: cursor, sort: SORT }).toString();
  const text = await fetchText(url);
  const o = JSON.parse(text);
  const rs = o.resultList?.result || []; const cnt = o.hitCount; const nxt = o.nextCursorMark;
  if (hit === null) hit = cnt;
  if (cnt !== hit) { drift.push({ page, from: hit, to: cnt, ts: new Date().toISOString() }); console.log('hitCount drift', hit, '->', cnt, 'at page', page); hit = cnt; }
  page += 1;
  for (const r of rs) idlistIds.add(r.source + ':' + r.id);
  const gz = zlib.gzipSync(Buffer.from(text, 'utf8'), { level: 9 });
  await fs.writeFile(path.join(IDL, String(page).padStart(6, '0') + '.json.gz'), gz);
  const meta = { page, cursor, next_cursor: nxt, sort: SORT, hitCount: cnt, returned: rs.length, cumulative: idlistIds.size, url, timestamp_utc: new Date().toISOString(), raw_sha256: sha(Buffer.from(text, 'utf8')), gzip_sha256: sha(gz) };
  await fs.writeFile(path.join(IDL, String(page).padStart(6, '0') + '.meta.json'), JSON.stringify(meta, null, 2) + '\n');
  console.log('idlist page', page, 'returned', rs.length, 'cum', idlistIds.size);
  if (!rs.length || !nxt || nxt === cursor) break;
  cursor = nxt;
  await sleep(400);
}
console.log('idlist pass done; unique', idlistIds.size, 'hitCount', hit);

const missing = [...idlistIds].filter((x) => !existing.has(x)).sort();
const extra = [...existing].filter((x) => !idlistIds.has(x)).sort();
console.log('missing (idlist - chain):', missing.length, 'extra (chain - idlist):', extra.length);

const filled = new Set();
if (missing.length) {
  const ids = missing.map((m) => m.split(':')[1]);
  let fpage = 0;
  for (let i = 0; i < ids.length; i += 80) {
    const chunk = ids.slice(i, i + 80);
    const fq = '(' + chunk.map((x) => 'EXT_ID:' + x).join(' OR ') + ') AND SRC:MED';
    const url = BASE + '?' + new URLSearchParams({ query: fq, format: 'json', resultType: 'core', pageSize: '100' }).toString();
    const text = await fetchText(url);
    const o = JSON.parse(text);
    const rs = o.resultList?.result || [];
    const gz = zlib.gzipSync(Buffer.from(text, 'utf8'), { level: 9 });
    fpage += 1;
    await fs.writeFile(path.join(FILL, String(fpage).padStart(6, '0') + '.json.gz'), gz);
    const got = rs.map((r) => r.source + ':' + r.id);
    got.forEach((g) => filled.add(g));
    const meta = { page: fpage, requested_ids: chunk, returned: rs.length, hitCount: o.hitCount, url, timestamp_utc: new Date().toISOString(), raw_sha256: sha(Buffer.from(text, 'utf8')), gzip_sha256: sha(gz) };
    await fs.writeFile(path.join(FILL, String(fpage).padStart(6, '0') + '.meta.json'), JSON.stringify(meta, null, 2) + '\n');
    console.log('fill page', fpage, 'requested', chunk.length, 'returned', rs.length);
    await sleep(400);
  }
}
const still = missing.filter((x) => !filled.has(x));
const after = new Set([...existing, ...filled]);
const summary = {
  general: 'HD-17 PHY idlist reconciliation supplement (Lev, technical); amendment to be recorded by VERA; frozen v0.2 query unchanged',
  date_utc: new Date().toISOString(), query_sort: SORT, page_size: PAGE, hitcount_drift_events: drift,
  chain_unique_before: existing.size, idlist_hitCount: hit, idlist_unique: idlistIds.size,
  missing_from_chain: missing.length, extra_in_chain: extra.length,
  fill_requested: missing.length, fill_returned_records: filled.size, fill_unique_new: [...filled].filter((x) => !existing.has(x)).length,
  still_missing: still.length, missing_ids: missing, extra_ids: extra, still_missing_ids: still,
  phy_unique_after_reconciliation: after.size,
};
await fs.writeFile(path.join(OUT, 'reconciliation.json'), JSON.stringify(summary, null, 2) + '\n');
console.log(JSON.stringify(summary, null, 1));
