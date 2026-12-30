"""HD-17.10A: build adjudication evidence for collision pairs and a deterministic
calibration sample for screening (Lev, technical). No adjudication decisions made here.
Inputs: dedup_checkpoint.csv / dedup_candidates.csv (checkpoint 014), raw pages, PHY fill.
"""
import collections, csv, gzip, json, pathlib

ROOT = pathlib.Path('.').resolve()
OUT_ADJ = ROOT / 'adjudication'; OUT_ADJ.mkdir(exist_ok=True)
OUT_SCR = ROOT / 'screening'; OUT_SCR.mkdir(exist_ok=True)
D = ['PHY', 'INT', 'PSY', 'MOR', 'CH', 'MET']

rows = list(csv.DictReader(open(ROOT / 'dedup_checkpoint.csv', encoding='utf-8')))
by_raw = {r['raw_id']: r for r in rows}
cand = list(csv.DictReader(open(ROOT / 'dedup_candidates.csv', encoding='utf-8')))
pair_reasons = collections.defaultdict(list)
for c in cand:
    pair_reasons[(c['raw_id'], c['other_report'])].append(c['reason'])
pairs = sorted(pair_reasons)

# deterministic stratified calibration sample: 30 unique reports per domain, evenly spaced
uniq = [r for r in rows if r['decision'] == 'retain']
bydom = collections.defaultdict(list)
for r in uniq:
    bydom[r['domain']].append(r)
sample = []
for d in D:
    arr = sorted(bydom[d], key=lambda r: r['raw_id'])
    n = len(arr); k = 30
    idxs = [round(i * (n - 1) / (k - 1)) for i in range(k)]
    idxs = sorted(set(idxs))
    for i in idxs:
        sample.append(arr[i])
print('calibration sample size', len(sample), {d: sum(1 for s in sample if s['domain'] == d) for d in D})

needed = set()
for a, b in pairs:
    needed.add(a); needed.add(b)
for s in sample:
    needed.add(s['raw_id'])

records = {}

def consider(rid, r):
    if rid in needed:
        records[rid] = r

for d in D:
    for p in sorted((ROOT / 'raw' / d).glob('*.json.gz')):
        data = json.loads(gzip.decompress(p.read_bytes()))
        for j, r in enumerate(data['resultList']['result'], 1):
            consider(f'{d}-{p.name[:6]}-{j:03}', r)
    if d == 'PHY':
        cnt = 0
        for fp in sorted((ROOT / 'reconciliation' / 'PHY' / 'fill').glob('*.json.gz')):
            data = json.loads(gzip.decompress(fp.read_bytes()))
            for r in data['resultList']['result']:
                cnt += 1
                consider(f'PHY-fill-{cnt:03}', r)

missing_rec = sorted(needed - set(records))
print('records needed', len(needed), 'found', len(records), 'missing', len(missing_rec))

def jname(r):
    return r.get('journalTitle') or (r.get('journalInfo') or {}).get('journal', {}).get('title') or ''

def fld(r, name, default=''):
    return r.get(name) if r.get(name) not in (None, '') else default

ev_fields = ['pair_id', 'reason', 'raw_id', 'other_report', 'domain', 'source_id', 'pmid', 'doi', 'title', 'year',
             'authors', 'journal', 'firstPublicationDate', 'pubType', 'abstract_len', 'abstract_head', 'europepmc_url']
with open(OUT_ADJ / 'collisions_evidence.csv', 'w', encoding='utf-8', newline='') as f:
    w = csv.DictWriter(f, fieldnames=ev_fields); w.writeheader()
    for i, (a, b) in enumerate(pairs, 1):
        reason = '; '.join(sorted(set(pair_reasons[(a, b)])))
        for rid in (a, b):
            r = records.get(rid, {})
            row = by_raw.get(rid, {})
            sid = r.get('source', 'MED') + ':' + str(r.get('id', row.get('source_id', '')))
            abstract = r.get('abstractText') or ''
            w.writerow(dict(pair_id=f'{i:03}', reason=reason, raw_id=rid, other_report=b if rid == a else a,
                            domain=row.get('domain', ''), source_id=sid, pmid=fld(r, 'pmid', str(r.get('id', ''))),
                            doi=fld(r, 'doi'), title=fld(r, 'title', row.get('title', '')),
                            year=fld(r, 'pubYear', row.get('year', '')), authors=fld(r, 'authorString'),
                            journal=jname(r), firstPublicationDate=fld(r, 'firstPublicationDate'),
                            pubType=fld(r, 'pubType'), abstract_len=len(abstract),
                            abstract_head=abstract[:240].replace('\n', ' '),
                            europepmc_url='https://europepmc.org/article/MED/' + str(r.get('id', ''))))

with open(OUT_ADJ / 'collisions_evidence.csv', encoding='utf-8') as f:
    pass
(OUT_ADJ / 'README.md').write_text(f"""# HD-17.10A — collision adjudication evidence (2026-12-30, Lev, technical)
Source: checkpoint 014 dedup_candidates.csv (112 reason rows -> {len(pairs)} distinct pairs). No decisions made here.
collisions_evidence.csv: two rows per pair (raw_id and other_report), with domain, source_id, pmid, doi, title, year, authors, journal, firstPublicationDate, pubType, abstract_len, abstract_head, europepmc_url.
Adjudication options per pair (VERA assessor): merge (same study/report version) / keep_separate / uncertain, with reason and evidence (DOI, title/year/authors, abstract). Do not merge on assumption; uncertain stays separate pending evidence.
""", encoding='utf-8')

scr_fields = ['sample_id', 'domain', 'raw_id', 'report_id', 'source_id', 'pmid', 'doi', 'title', 'year', 'authors', 'journal',
              'firstPublicationDate', 'pubType', 'abstract']
with open(OUT_SCR / 'calibration_sample.csv', 'w', encoding='utf-8', newline='') as f:
    w = csv.DictWriter(f, fieldnames=scr_fields); w.writeheader()
    for i, s in enumerate(sample, 1):
        r = records.get(s['raw_id'], {})
        w.writerow(dict(sample_id=f'CAL-{i:03}', domain=s['domain'], raw_id=s['raw_id'], report_id=s['report_id'],
                        source_id=s['source_id'], pmid=fld(r, 'pmid', s.get('pmid', '')), doi=fld(r, 'doi', s.get('doi', '')),
                        title=fld(r, 'title', s['title']), year=fld(r, 'pubYear', s['year']),
                        authors=fld(r, 'authorString'), journal=jname(r), firstPublicationDate=fld(r, 'firstPublicationDate'),
                        pubType=fld(r, 'pubType'), abstract=(r.get('abstractText') or '')))

with open(OUT_SCR / 'calibration_decisions_template.csv', 'w', encoding='utf-8', newline='') as f:
    w = csv.writer(f)
    w.writerow(['sample_id', 'decision', 'reason_code', 'evidence_locator', 'notes', 'assessor', 'date'])

dist = collections.Counter()
for s in sample:
    dist[s['domain']] += 1
(OUT_SCR / 'README.md').write_text(f"""# HD-17.10A — screening calibration sample (2026-12-30, Lev, technical)
Deterministic stratified sample of unique MED-ID reports (checkpoint 014, decision=retain): 30 per domain, evenly spaced over each domain's rows sorted by raw_id; total {len(sample)} ({dict(dist)}).
calibration_sample.csv: full metadata + abstract (as returned by Europe PMC) for the sample.
calibration_decisions_template.csv: empty decision form per sample_id (decision include/exclude/uncertain, reason_code, evidence_locator, notes, assessor, date).
Mass automatic exclusion of publications is HOLD (VERA 2026-12-30). Calibration is for workflow testing; not representative; no eligibility count implied.
""", encoding='utf-8')
print('done: pairs', len(pairs), 'evidence rows', len(pairs) * 2, 'sample', len(sample))
