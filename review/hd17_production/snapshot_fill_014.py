"""Checkpoint 014 — fill-aware deterministic report dedup (Lev).
Includes PHY cursor chain + PHY idlist reconciliation fill (37 unique MED-ID records).
Mirrors dedup_checkpoint.py/snapshot.py semantics; does not change frozen query/eligibility.
"""
import collections, csv, gzip, hashlib, io, json, pathlib, re, unicodedata

ROOT = pathlib.Path('.').resolve()
D = ['PHY', 'INT', 'PSY', 'MOR', 'CH', 'MET']
P = ROOT / 'checkpoints' / '014'
P.mkdir(parents=True, exist_ok=False)

def doi(x):
    return re.sub(r'^(https?://(dx\.)?doi\.org/|doi:\s*)', '', x.strip().casefold())

def title(x):
    return re.sub(r'[^\w]+', ' ', unicodedata.normalize('NFKC', x).casefold()).strip()

ids = {}
doi_index = collections.defaultdict(set)
title_index = collections.defaultdict(set)
canonical = {}
rows = []
candidates = []
memberships = set()
fill_count = 0

def process(d, raw_id, r):
    sid = r['source'] + ':' + r['id']
    pmid = r.get('pmid') or r['id']
    normdoi = doi(r.get('doi') or '')
    ty = (title(r.get('title') or ''), str(r.get('pubYear') or ''))
    if sid in ids:
        rep = ids[sid]
        old = canonical[rep]
        decision = 'duplicate_same_MED_ID'
        reason = 'boundary_overlap; retain raw occurrence' if (d, sid) in memberships else 'cross-domain same source:id (PMID); retain domain membership'
        if (normdoi and old[0] and normdoi != old[0]) or (ty[0] and old[1][0] and ty != old[1]):
            candidates.append(dict(raw_id=raw_id, other_report=rep, reason='same MED ID metadata discrepancy; verify versions'))
    else:
        rep = raw_id
        ids[sid] = rep
        canonical[rep] = (normdoi, ty)
        decision = 'retain'
        reason = 'first occurrence of MED ID; possible collisions separately flagged'
        for other in sorted(doi_index[normdoi] if normdoi else set()):
            candidates.append(dict(raw_id=raw_id, other_report=other, reason='same normalized DOI, distinct MED ID; adjudicate'))
        for other in sorted(title_index[ty] if all(ty) else set()):
            candidates.append(dict(raw_id=raw_id, other_report=other, reason='same normalized title/year, distinct MED ID; verify authors/version'))
    if normdoi:
        doi_index[normdoi].add(rep)
    if all(ty):
        title_index[ty].add(rep)
    memberships.add((d, sid))
    rows.append(dict(raw_id=raw_id, domain=d, report_id=rep, source_id=sid, pmid=pmid, doi=normdoi or 'not_reported',
                     title=r.get('title') or 'not_reported', year=r.get('pubYear') or 'not_reported',
                     decision=decision, reason=reason))

# chain pages (hash verified by replay_state in export.py) + PHY fill (verified reconciliation manifest)
for d in D:
    for p in sorted((ROOT / 'raw' / d).glob('*.json.gz')):
        data = json.loads(gzip.decompress(p.read_bytes()))
        for j, r in enumerate(data['resultList']['result'], 1):
            process(d, f'{d}-{p.name[:6]}-{j:03}', r)
    if d == 'PHY':
        for fp in sorted((ROOT / 'reconciliation' / 'PHY' / 'fill').glob('*.json.gz')):
            data = json.loads(gzip.decompress(fp.read_bytes()))
            for r in data['resultList']['result']:
                fill_count += 1
                process(d, f'PHY-fill-{fill_count:03}', r)

out = dict(identified_retrieved=len(rows), same_MED_ID_duplicates=len(rows) - len(canonical),
           boundary_overlap_duplicates=len(rows) - len(memberships), cross_domain_duplicates=len(memberships) - len(canonical),
           unique_MED_ID_reports=len(canonical), collision_candidate_pairs=len(candidates), screened_production=0,
           final=False, fill_records=fill_count, includes='PHY cursor chain + PHY idlist reconciliation fill; other domains cursor chain')

# root (latest) dedup files — fill-aware
with open(ROOT / 'dedup_checkpoint.csv', 'w', encoding='utf-8', newline='') as f:
    w = csv.DictWriter(f, fieldnames=list(rows[0])); w.writeheader(); w.writerows(rows)
with open(ROOT / 'dedup_candidates.csv', 'w', encoding='utf-8', newline='') as f:
    w = csv.DictWriter(f, fieldnames=['raw_id', 'other_report', 'reason']); w.writeheader(); w.writerows(candidates)
(ROOT / 'dedup_checkpoint.json').write_text(json.dumps(out, indent=2) + '\n')

# fill-aware checkpoint state
base = json.loads((ROOT / 'checkpoint.json').read_text())
state = []
for c in base:
    c = dict(c)
    if c['domain'] == 'PHY':
        c.update(dict(pages=173, retrieved=82693, hitCount=82693, complete=True, next_cursor=None,
                      raw_memberships=82709, unique_in_domain=82693, boundary_overlaps=16, missing_unique=0,
                      status='COMPLETE_RECONCILED', terminal_reason='empty_page+idlist_fill', fill_records=37,
                      idlist_unique=82693, idlist_pages=84))
    state.append(c)
(P / 'checkpoint.json').write_text(json.dumps(state, indent=2) + '\n')

# copy other checkpoint artifacts
for name in ['dedup_checkpoint.json', 'dedup_candidates.csv']:
    (P / name).write_bytes((ROOT / name).read_bytes())
(P / 'overlaps.json').write_bytes((ROOT / 'overlaps.json').read_bytes())

# per-domain dedup chunks (5000 rows per chunk)
for d in D:
    a = [r for r in rows if r['domain'] == d]
    for i in range(0, len(a), 5000):
        f = io.StringIO(newline=''); w = csv.DictWriter(f, fieldnames=list(rows[0])); w.writeheader(); w.writerows(a[i:i + 5000])
        (P / f"{d}.dedup.{i // 5000 + 1:03}.csv.gz").write_bytes(gzip.compress(f.getvalue().encode(), mtime=0))

# PRISMA (fill-aware)
header = ['domain', 'reported_hitCount', 'retrieved_memberships', 'unique_in_domain', 'boundary_overlap_duplicates', 'missing_unique',
          'cross_domain_duplicates', 'duplicate_same_MED_ID_removed', 'canonical_unique_reports', 'export_complete', 'screened',
          'excluded', 'candidates', 'context', 'uncertain']
with open(P / 'PRISMA.csv', 'w', newline='') as f:
    w = csv.writer(f); w.writerow(header)
    for d in state:
        name = d['domain']; a = [r for r in rows if r['domain'] == name]
        du = sum(r['decision'] != 'retain' for r in a)
        w.writerow([name, d['hitCount'], len(a), d['unique_in_domain'], d['boundary_overlaps'], d['missing_unique'],
                    du - d['boundary_overlaps'], du, len(a) - du, d['complete'], 0, 0, 0, 0, 0])
    total_du = sum(r['decision'] != 'retain' for r in rows)
    bound = sum(d['boundary_overlaps'] for d in state)
    w.writerow(['TOTAL', sum(d['hitCount'] for d in state), len(rows), sum(d['unique_in_domain'] for d in state), bound,
                sum(d['missing_unique'] for d in state), total_du - bound, total_du, len(rows) - total_du,
                all(d['complete'] for d in state), 0, 0, 0, 0, 0])
print((P / 'PRISMA.csv').read_text())
print(json.dumps(out, indent=1))

readme = f"""# Checkpoint 014 — PHY reconciliation fill-aware snapshot (2026-12-30, Lev)
Includes the PHY cursor chain (pages 1-173, raw 82,672; boundary overlaps 16; unique 82,656) plus the PHY idlist reconciliation fill (37 unique MED-ID core records) = 82,693 unique = hitCount 82,693 at 2026-12-30T00:34:59Z. Other five domains unchanged, complete.
Verified before snapshot: reconciliation SHA256SUMS 171/171 OK; chain unique 82656 + fill 37 = idlist 82693; chain∩fill=0; replay.py passes (chain-level PHY remains RECONCILIATION_REQUIRED by design; this snapshot records COMPLETE_RECONCILED via fill).
Counts: rows ({len(rows)} raw memberships incl. fill) -> same-MED-ID duplicates {len(rows)-len(canonical)} (boundary 16 + cross-domain {len(memberships)-len(canonical)}) -> unique MED-ID reports {len(canonical)}; collision candidate pairs {len(candidates)} (unadjudicated). Screening 0; no study linkage; no eligibility decisions.
See review/HD17_PHY_RECONCILIATION.md, review/HD17_8_VERA_VERIFICATION.md (VERA conditional acceptance) and review/hd17_production/reconciliation/PHY/.
"""
(P / 'README.md').write_text(readme, encoding='utf-8')

# manifest: raw + reconciliation + checkpoint files + key scripts/docs
paths = []
paths += sorted((ROOT / 'raw').rglob('*.*'))
paths += sorted((ROOT / 'reconciliation').rglob('*.*'))
paths += sorted(P.iterdir())
paths += [ROOT / n for n in ['queries.json', 'export.py', 'dedup_checkpoint.py', 'snapshot.py', 'replay.py', 'resume_500.py',
                             'test_reconciliation.py', 'README.md', 'phy_idlist_reconciliation.mjs', 'phy_idlist_reconciliation.py',
                             'snapshot_fill_014.py', 'checkpoint.json', 'overlaps.json']]
paths += [ROOT.parent / 'HD17_PHY_RECONCILIATION.md', ROOT.parent / 'HD17_8_VERA_VERIFICATION.md']
lines = []
for p in paths:
    if p.is_file() and p.name != 'SHA256SUMS.txt':
        try:
            rel = str(p.relative_to(ROOT))
        except ValueError:
            rel = '../' + p.name
        lines.append(hashlib.sha256(p.read_bytes()).hexdigest() + '  ' + rel)
(P / 'SHA256SUMS.txt').write_text('\n'.join(lines) + '\n')
print('manifest entries', len(lines))
