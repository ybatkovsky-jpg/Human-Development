"""HD-17.17B SMP-01 audit: linked-version exclusions breakdown (DOI vs title+year), sentinels, key frequencies, top-20 groups. Streaming; no external deps."""
import collections, csv, html, json, pathlib, re, unicodedata

HERE = pathlib.Path(__file__).resolve().parent; PROD = HERE.parent; REPO = PROD.parent.parent
OUT = HERE / 'holdout'; OUT.mkdir(exist_ok=True)
SENT = {'', 'not_reported', 'not reported', 'n/a', 'na', 'none', 'null', 'unknown', '-', 'n.a.'}

def norm_doi(x):
    return re.sub(r'^(https?://(dx\.)?doi\.org/|doi:\s*)', '', (x or '').strip().casefold()).strip()

def norm_title(x):
    return re.sub(r'[^\w]+', ' ', unicodedata.normalize('NFKC', x or '').casefold()).strip()

def valid_doi(x):
    d = norm_doi(x); return d if d not in SENT else None

def valid_ty(title, year):
    t = norm_title(title)
    if t in SENT: return None
    return t + '|' + str(year or '').strip()

cal = list(csv.DictReader(open(HERE / 'calibration_sample.csv', encoding='utf-8')))
pilot = list(csv.DictReader(open(REPO / 'review' / 'hd17_g4_pilot' / 'records.csv', encoding='utf-8')))
seeds = cal + pilot
seed_ids = {r['report_id'] for r in seeds}
doi_seed = collections.defaultdict(list); ty_seed = collections.defaultdict(list)
seed_no_doi = seed_no_ty = 0
for r in seeds:
    d = valid_doi(r.get('doi')); ty = valid_ty(r.get('title'), r.get('year'))
    if d: doi_seed[d].append(r['report_id'])
    else: seed_no_doi += 1
    if ty: ty_seed[ty].append(r['report_id'])
    else: seed_no_ty += 1
seed_dups_doi = {k: v for k, v in doi_seed.items() if len(v) > 1}
seed_dups_ty = {k: v for k, v in ty_seed.items() if len(v) > 1}

# frame: unique reports (first occurrence of report_id among dedup rows; decision == retain marks unique)
reports = {}
for r in csv.DictReader(open(PROD / 'dedup_checkpoint.csv', encoding='utf-8')):
    rid = r['report_id']
    if r['decision'] != 'retain': continue
    if rid not in reports:
        reports[rid] = (r['doi'], r['title'], r['year'])

doi_hits = collections.defaultdict(list); ty_hits = collections.defaultdict(list)
union = both = doi_only = ty_only = 0
key_freq_doi = collections.Counter(); key_freq_ty = collections.Counter()
for r in csv.DictReader(open(PROD / 'dedup_checkpoint.csv', encoding='utf-8')):
    if r['decision'] != 'retain': continue
    rid = r['report_id']
    if rid in seed_ids: continue
    d = valid_doi(r.get('doi')); ty = valid_ty(r.get('title'), r.get('year'))
    if d: key_freq_doi[d] += 1
    if ty: key_freq_ty[ty] += 1
    md = bool(d and d in doi_seed); mt = bool(ty and ty in ty_seed)
    if md: doi_hits[d].append(rid)
    if mt: ty_hits[ty].append(rid)
    if md or mt:
        union += 1
        if md and mt: both += 1
        elif md: doi_only += 1
        else: ty_only += 1

def top(groups, seedmap, n=20):
    rows = sorted(groups.items(), key=lambda kv: (-len(kv[1]), kv[0]))[:n]
    return [dict(key=k[:160], hits=len(v), seed_ids=seedmap.get(k, [])[:5], sample_report_ids=v[:5]) for k, v in rows]

# also top-20 overall key frequency among reports (duplicate key frequency)
freq_top = []
for k, c in key_freq_doi.most_common(10):
    freq_top.append(dict(kind='doi', key=k[:120], n=c))
for k, c in key_freq_ty.most_common(10):
    freq_top.append(dict(kind='title_year', key=k[:160], n=c))

suspicious_seed_doi = sorted([k for k in doi_seed if k in SENT or len(k) < 5 or k.startswith('not')])
audit = dict(date_utc=__import__('datetime').datetime.now(__import__('datetime').timezone.utc).isoformat(),
             seeds_total=len(seeds), unique_seed_ids=len(seed_ids), calibration_n=len(cal), pilot_n=len(pilot),
             seed_no_valid_doi=seed_no_doi, seed_no_valid_title=seed_no_ty,
             seed_doi_keys=len(doi_seed), seed_doi_shared_keys=len(seed_dups_doi), seed_ty_keys=len(ty_seed), seed_ty_shared_keys=len(seed_dups_ty),
             frame_unique_reports=len(reports),
             linked_by_doi_total=sum(len(v) for v in doi_hits.values()), linked_by_doi_groups=len(doi_hits),
             linked_by_ty_total=sum(len(v) for v in ty_hits.values()), linked_by_ty_groups=len(ty_hits),
             linked_union=union, linked_both=both, linked_doi_only=doi_only, linked_ty_only=ty_only,
             previous_linked_exclusions=2099,
             top20_doi=top(doi_hits, doi_seed, 20), top20_ty=top(ty_hits, ty_seed, 20),
             frequent_keys_top10=freq_top,
             seed_doi_sample_keys=list(doi_seed)[:10],
             note='SMP-01: exclusions recomputed with valid keys only (sentinels like not_reported excluded). Previously 2099 linked exclusions included sentinel-key matches (not_reported DOI/title) and must be replaced.')
(OUT / 'linked_exclusion_audit.json').write_text(json.dumps(audit, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
# top groups csv
with open(OUT / 'linked_exclusion_audit_top20.csv', 'w', encoding='utf-8', newline='') as f:
    w = csv.writer(f); w.writerow(['kind', 'key', 'hits', 'seed_ids_sample', 'report_ids_sample'])
    for kind, groups, sm in (('doi', doi_hits, doi_seed), ('title_year', ty_hits, ty_seed)):
        for k, v in sorted(groups.items(), key=lambda kv: -len(kv[1]))[:20]:
            w.writerow([kind, k, len(v), ';'.join(sm.get(k, [])[:5]), ';'.join(v[:5])])
print(json.dumps({k: audit[k] for k in ['seeds_total', 'seed_no_valid_doi', 'seed_doi_keys', 'linked_by_doi_total', 'linked_by_doi_groups', 'linked_by_ty_total', 'linked_by_ty_groups', 'linked_union', 'linked_both', 'linked_doi_only', 'linked_ty_only']}, indent=1))
print('top doi:', [(x['key'][:40], x['hits']) for x in audit['top20_doi'][:5]])
print('top ty:', [(x['key'][:50], x['hits']) for x in audit['top20_ty'][:5]])
