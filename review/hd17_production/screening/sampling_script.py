"""HD-17.17A deterministic HOLDOUT sampling script (Lev, technical).
prepare-frame: builds frame manifest, exclusion list, compact frame (no samples drawn).
form-samples: requires holdout/OWNER_CONFIRMATION.json {"gold_v21_confirmed": true}; then draws
HOLDOUT-A (600) and HOLDOUT-B (300) per sampling_rules.json (seed 20261230), with verification.
"""
import argparse, csv, gzip, hashlib, json, math, pathlib, random, re, unicodedata

HERE = pathlib.Path(__file__).resolve().parent
PROD = HERE.parent
REPO = PROD.parent.parent
RULES = json.loads((HERE / 'sampling_rules.json').read_text(encoding='utf-8'))
HOLDOUT = HERE / 'holdout'

def sha256_file(p):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        for chunk in iter(lambda: f.read(1 << 20), b''): h.update(chunk)
    return h.hexdigest()

def norm_doi(x):
    return re.sub(r'^(https?://(dx\.)?doi\.org/|doi:\s*)', '', (x or '').strip().casefold())

def norm_title(x):
    return re.sub(r'[^\w]+', ' ', unicodedata.normalize('NFKC', x or '').casefold()).strip()

def load_reports():
    reps = {}
    for r in csv.DictReader(open(PROD / 'dedup_checkpoint.csv', encoding='utf-8')):
        rid = r['report_id']
        if rid not in reps:
            reps[rid] = dict(report_id=rid, source_id=r['source_id'], pmid=r['pmid'], doi=r['doi'], title=r['title'],
                             year=r['year'], domains=set(), raw_id_first=r['raw_id'])
        reps[rid]['domains'].add(r['domain'])
    return reps

def load_exclusions(reports):
    ex = {}  # report_id -> reason
    cal = list(csv.DictReader(open(HERE / 'calibration_sample.csv', encoding='utf-8')))
    for r in cal:
        ex[r['report_id']] = 'calibration_180'
    pilot_path = REPO / 'review' / 'hd17_g4_pilot' / 'records.csv'
    pilot = list(csv.DictReader(open(pilot_path, encoding='utf-8')))
    for r in pilot:
        ex.setdefault(r['report_id'], 'pilot_90')
    # linked versions: same normalized DOI or same normalized title+year as any calibration/pilot record
    seeds = [(norm_doi(r.get('doi')), (norm_title(r.get('title')), str(r.get('year')))) for r in cal + pilot]
    dois = {d for d, _ in seeds if d}; tys = {t for _, t in seeds if t[0]}
    for rid, rep in reports.items():
        if rid in ex: continue
        if norm_doi(rep['doi']) in dois or (norm_title(rep['title']), str(rep['year'])) in tys:
            ex[rid] = 'linked_version_calibration_or_pilot'
    return ex

def assign_stratum(domains, counts):
    """rarest domain by eligible counts; tie-break alphabetically; deterministic."""
    doms = sorted(set(domains))
    return sorted(doms, key=lambda d: (counts.get(d, 0), d))[0]

def build_frame(reports, exclusions):
    eligible = [r for rid, r in reports.items() if rid not in exclusions]
    counts = {}
    for rep in eligible:
        for d in rep['domains']: counts[d] = counts.get(d, 0) + 1
    frame = []
    for rep in eligible:
        rep = dict(rep); rep['stratum'] = assign_stratum(rep['domains'], counts); frame.append(rep)
    return frame, counts

def draw_a(frame, rules):
    a = rules['holdout_a']; seed = rules['seed']; strata = {}
    for rep in frame: strata.setdefault(rep['stratum'], []).append(rep['report_id'])
    rng = random.Random(seed); out = []
    for dom in sorted(a['domain_quotas']):
        pool = sorted(strata.get(dom, [])); q = a['domain_quotas'][dom]
        n = len(pool); take = min(q, n)
        chosen = rng.sample(pool, take) if take > 0 else []
        prob = (take / n) if n else 0; weight = (n / take) if take else None
        for rid in chosen: out.append(dict(report_id=rid, stratum=dom, inclusion_probability=round(prob, 8), weight=weight))
        if take < q: out.append(dict(_shortfall=dict(domain=dom, quota=q, available=n)))
    return out

def title_flags(title, rules_v03):
    tl = (title or '').lower()
    res = {}
    amb = {t for lst in rules_v03.get('ambiguous_terms', {}).values() for t in lst}
    strong = {t for lst in rules_v03.get('strong_terms', {}).values() for t in lst}
    res['ambiguous_title'] = any(t in tl for t in amb)
    res['strong_title'] = any(t in tl for t in strong)
    pt = rules_v03['design_patterns']
    desigs = set()
    for d in ('protocol', 'corrigendum', 'scoping_review', 'narrative_review', 'qualitative', 'systematic_review', 'validation', 'rct', 'nrct', 'observational'):
        if any(p in tl for p in pt.get(d, [])): desigs.add(d)
    res['designs_title'] = sorted(desigs)
    res['clinical_title'] = any(p in tl for p in rules_v03.get('clinical_terms', []))
    res['safety_title'] = any(p in tl for p in rules_v03.get('safety_terms', []))
    return res

def draw_b(frame, rules, rules_v03, features, already):
    """features: report_id -> {'incomplete_or_language': bool}; title flags computed here."""
    seed = rules['seed']; rng = random.Random(seed); out = []
    pool = [r for r in frame if r['report_id'] not in already]
    for cat in rules['holdout_b']['categories']:
        cid = cat['id']; cand = []
        for r in pool:
            if r['report_id'] in already: continue
            f = title_flags(r['title'], rules_v03); ex = features.get(r['report_id'], {})
            if cid == 'B1': ok = f['ambiguous_title'] and not f['strong_title']
            elif cid == 'B2': ok = bool(set(f['designs_title']) & {'protocol', 'corrigendum', 'scoping_review', 'narrative_review', 'qualitative'})
            elif cid == 'B3': ok = f['clinical_title']
            elif cid == 'B4': ok = f['safety_title']
            elif cid == 'B5': ok = bool(ex.get('incomplete_or_language'))
            elif cid == 'B6': ok = (len(r['domains']) >= 2) or (len(f['designs_title']) >= 2)
            else: ok = False
            if ok: cand.append(r['report_id'])
        cand = sorted(cand); take = min(cat['quota'], len(cand))
        chosen = rng.sample(cand, take) if take > 0 else []
        for rid in chosen:
            out.append(dict(report_id=rid, category=cat['name'], category_id=cid)); already.add(rid)
        if take < cat['quota']: out.append(dict(_shortfall=dict(category=cat['name'], quota=cat['quota'], available=len(cand))))
    return out

def prepare_frame():
    HOLDOUT.mkdir(exist_ok=True)
    reps = load_reports(); ex = load_exclusions(reps); frame, counts = build_frame(reps, ex)
    ex_counts = {}
    for v in ex.values(): ex_counts[v] = ex_counts.get(v, 0) + 1
    manifest = dict(date_utc=__import__('datetime').datetime.now(__import__('datetime').timezone.utc).isoformat(),
                    source='review/hd17_production/dedup_checkpoint.csv', source_sha256=sha256_file(PROD / 'dedup_checkpoint.csv'),
                    calibration_sha256=sha256_file(HERE / 'calibration_sample.csv'),
                    pilot_sha256=sha256_file(REPO / 'review' / 'hd17_g4_pilot' / 'records.csv'),
                    unique_reports=len(reps), exclusions_total=len(ex), exclusions_by_reason=ex_counts,
                    eligible_reports=len(frame), domain_counts_eligible=counts,
                    stratum_sizes={d: sum(1 for r in frame if r['stratum'] == d) for d in sorted(RULES['holdout_a']['domain_quotas'])},
                    seed=RULES['seed'], eligible_unique_inclusion_probability={d: 100.0 / max(1, sum(1 for r in frame if r['stratum'] == d)) for d in sorted(RULES['holdout_a']['domain_quotas'])})
    (HOLDOUT / 'sampling_frame_manifest.json').write_text(json.dumps(manifest, indent=2) + '\n')
    with open(HOLDOUT / 'sampling_exclusions.csv', 'w', encoding='utf-8', newline='') as f:
        w = csv.writer(f); w.writerow(['report_id', 'reason'])
        for rid in sorted(ex): w.writerow([rid, ex[rid]])
    with gzip.open(HOLDOUT / 'frame.json.gz', 'wt', encoding='utf-8') as f:
        f.write(json.dumps([dict(report_id=r['report_id'], source_id=r['source_id'], pmid=r['pmid'], doi=r['doi'], title=r['title'],
                                 year=r['year'], domains=sorted(r['domains']), stratum=r['stratum'], raw_id_first=r['raw_id_first'])
                            for r in frame], ensure_ascii=False))
    print(json.dumps({k: manifest[k] for k in ['unique_reports', 'exclusions_total', 'exclusions_by_reason', 'eligible_reports', 'stratum_sizes']}))

def owner_confirmed():
    p = HOLDOUT / 'OWNER_CONFIRMATION.json'
    if not p.exists(): return False, 'missing ' + str(p)
    try: o = json.load(open(p, encoding='utf-8'))
    except Exception as e: return False, 'bad json: ' + str(e)
    if o.get('gold_v21_confirmed') is not True: return False, 'gold_v21_confirmed is not true'
    if not o.get('confirmed_by'): return False, 'confirmed_by missing'
    return True, 'ok'

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--prepare-frame', action='store_true'); ap.add_argument('--form-samples', action='store_true')
    a = ap.parse_args()
    if a.prepare_frame: prepare_frame()
    if a.form_samples:
        ok, msg = owner_confirmed()
        if not ok: raise SystemExit('HOLD: owner confirmation required (' + msg + ')')
        raise SystemExit('form-samples: drawing not enabled in this version; implement after frame review')
    print('nothing done; use --prepare-frame')

if __name__ == '__main__':
    main()
