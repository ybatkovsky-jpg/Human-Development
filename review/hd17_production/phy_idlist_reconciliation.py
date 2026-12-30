"""HD-17.6/17.7 PHY reconciliation supplement (Lev, technical).

Method (to be recorded by VERA as a dated amendment; frozen v0.2 unchanged):
1. Read the cursor-chain PHY unique MED IDs from raw/PHY/*.json.gz.
2. Independent idlist pass over the same frozen PHY query:
   resultType=idlist, pageSize=1000, sort="P_PDATE_D asc", full cursor chain.
   Raw responses + meta (url, cursor, next, hitCount, timestamp, sha256) saved
   under reconciliation/PHY/idlist/.
3. missing = idlist IDs - chain IDs. Fetch each missing record via
   resultType=core query EXT_ID list AND SRC:MED; raw saved under
   reconciliation/PHY/fill/.
4. Write reconciliation/PHY/reconciliation.json with counts and lists.

No change to the frozen query, eligibility, or raw cursor-chain pages.
"""
import datetime, gzip, hashlib, json, pathlib, sys, time, urllib.parse, urllib.request

ROOT = pathlib.Path('.').resolve()
Q = json.loads((ROOT / 'queries.json').read_text())['PHY']
OUT = ROOT / 'reconciliation' / 'PHY'
IDL = OUT / 'idlist'; FILL = OUT / 'fill'
IDL.mkdir(parents=True, exist_ok=True); FILL.mkdir(parents=True, exist_ok=True)
BASE = 'https://www.ebi.ac.uk/europepmc/webservices/rest/search'
SORT = 'P_PDATE_D asc'
PAGE = 1000

def sha(b): return hashlib.sha256(b).hexdigest()
def now(): return datetime.datetime.now(datetime.timezone.utc).isoformat()

def fetch(url, tries=7):
    last = None
    for a in range(tries):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'Lev-HD17-reconciliation', 'Accept-Encoding': 'gzip'})
            with urllib.request.urlopen(req, timeout=120) as r:
                body = r.read()
                if 'gzip' in (r.headers.get('Content-Encoding') or '').lower():
                    body = gzip.decompress(body)
                return body, r.status
        except Exception as e:
            last = e
            print('retry', a + 1, repr(e), flush=True)
            time.sleep(min(2 ** a, 15))
    raise RuntimeError('fetch failed: ' + repr(last))

def load_ids_from_gz(d):
    ids = set()
    for f in sorted(d.glob('*.json.gz')):
        o = json.loads(gzip.decompress(f.read_bytes()))
        for r in o['resultList']['result']:
            ids.add(r['source'] + ':' + r['id'])
    return ids

existing = load_ids_from_gz(ROOT / 'raw' / 'PHY')
print('chain unique', len(existing), flush=True)

# resume idlist pass from saved pages
metas = sorted(IDL.glob('*.meta.json'))
cursor = json.loads(metas[-1].read_text())['next_cursor'] if metas else '*'
page = len(metas)
idlist_ids = load_ids_from_gz(IDL)
hit = json.loads(metas[-1].read_text())['hitCount'] if metas else None

while True:
    url = BASE + '?' + urllib.parse.urlencode(dict(query=Q, format='json', resultType='idlist',
                                                    pageSize=PAGE, cursorMark=cursor, sort=SORT))
    ts = now(); raw, status = fetch(url)
    o = json.loads(raw)
    rs = o['resultList']['result']; cnt = o['hitCount']; nxt = o.get('nextCursorMark')
    if hit is None: hit = cnt
    if cnt != hit:
        print('hitCount drift', hit, '->', cnt, flush=True); sys.exit(2)
    page += 1
    keys = [r['source'] + ':' + r['id'] for r in rs]
    idlist_ids.update(keys)
    gz = gzip.compress(raw, mtime=0)
    (IDL / f'{page:06}.json.gz').write_bytes(gz)
    meta = dict(page=page, cursor=cursor, next_cursor=nxt, sort=SORT, hitCount=cnt, returned=len(rs),
                cumulative=len(idlist_ids), url=url, timestamp_utc=ts, status=status,
                raw_sha256=sha(raw), gzip_sha256=sha(gz))
    (IDL / f'{page:06}.meta.json').write_text(json.dumps(meta, ensure_ascii=False, indent=2) + '\n')
    print('idlist page', page, 'returned', len(rs), 'cum', len(idlist_ids), flush=True)
    if not rs or not nxt or nxt == cursor:
        break
    cursor = nxt
    time.sleep(0.8)

print('idlist pass done; unique', len(idlist_ids), 'hitCount', hit, flush=True)

missing = sorted(idlist_ids - existing)
extra = sorted(existing - idlist_ids)
print('missing (idlist - chain):', len(missing), 'extra (chain - idlist):', len(extra), flush=True)

filled = set()
if missing:
    ids = [m.split(':', 1)[1] for m in missing]
    fpage = 0
    for i in range(0, len(ids), 80):
        chunk = ids[i:i + 80]
        fq = '(' + ' OR '.join('EXT_ID:' + x for x in chunk) + ') AND SRC:MED'
        url = BASE + '?' + urllib.parse.urlencode(dict(query=fq, format='json', resultType='core', pageSize=100))
        ts = now(); raw, status = fetch(url)
        o = json.loads(raw)
        rs = o['resultList']['result']
        gz = gzip.compress(raw, mtime=0); fpage += 1
        (FILL / f'{fpage:06}.json.gz').write_bytes(gz)
        got = [r['source'] + ':' + r['id'] for r in rs]
        filled.update(got)
        meta = dict(page=fpage, requested_ids=chunk, returned=len(rs), hitCount=o.get('hitCount'),
                    url=url, timestamp_utc=ts, status=status, raw_sha256=sha(raw), gzip_sha256=sha(gz))
        (FILL / f'{fpage:06}.meta.json').write_text(json.dumps(meta, ensure_ascii=False, indent=2) + '\n')
        print('fill page', fpage, 'requested', len(chunk), 'returned', len(rs), flush=True)
        time.sleep(0.5)

still = sorted(set(missing) - filled)
summary = dict(
    general='HD-17 PHY idlist reconciliation supplement (Lev, technical); amendment to be recorded by VERA; frozen v0.2 query unchanged',
    date_utc=now(), query_sort=SORT, page_size=PAGE,
    chain_unique_before=len(existing), idlist_hitCount=hit, idlist_unique=len(idlist_ids),
    missing_from_chain=len(missing), extra_in_chain=len(extra),
    fill_requested=len(missing), fill_returned_records=len(filled), fill_unique_new=len(filled - existing),
    still_missing=len(still), missing_ids=missing, extra_ids=extra, still_missing_ids=still,
    phy_unique_after_reconciliation=len(existing | filled),
)
(OUT / 'reconciliation.json').write_text(json.dumps(summary, ensure_ascii=False, indent=2) + '\n')
print(json.dumps(summary, ensure_ascii=False, indent=1), flush=True)
