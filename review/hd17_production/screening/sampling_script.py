"""HD-17.17B deterministic HOLDOUT sampling script (Lev, technical). SMP-01..07 fixed.
prepare-frame: frame manifest + exclusions (clean keys) + compact frame.
form-samples: requires holdout/OWNER_CONFIRMATION.json bound to gold v2.1 SHA256; draws HOLDOUT-A (600) and
HOLDOUT-B (300) with the SAME deterministic RNG sequence (A then B), extracts abstracts/language, verifies.
"""
import argparse, csv, gzip, hashlib, json, pathlib, random, re, unicodedata, importlib.util

HERE = pathlib.Path(__file__).resolve().parent
PROD = HERE.parent
REPO = PROD.parent.parent
RULES = json.loads((HERE / 'sampling_rules.json').read_text(encoding='utf-8'))
RULES_V03 = json.loads((HERE / 'rules_v0_3.json').read_text(encoding='utf-8'))
HOLDOUT = HERE / 'holdout'
SENT = {'', 'not_reported', 'not reported', 'n/a', 'na', 'none', 'null', 'unknown', '-', 'n.a.'}

def sha256_file(p):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        for chunk in iter(lambda: f.read(1 << 20), b''): h.update(chunk)
    return h.hexdigest()

def norm_doi(x):
    return re.sub(r'^(https?://(dx\.)?doi\.org/|doi:\s*)', '', (x or '').strip().casefold()).strip()

def norm_title(x):
    return re.sub(r'[^\w]+', ' ', unicodedata.normalize('NFKC', x or '').casefold()).strip()

def valid_doi(x):
    d = norm_doi(x); return d if d not in SENT else None

def valid_ty(title, year):
    t = norm_title(title)
    return None if t in SENT else t + '|' + str(year or '').strip()

def strip_html(s):
    return re.sub(r'\s+', ' ', __import__('html').unescape(re.sub(r'<[^>]+>', ' ', s or ''))).strip()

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
    ex = {}
    cal = list(csv.DictReader(open(HERE / 'calibration_sample.csv', encoding='utf-8')))
    pilot = list(csv.DictReader(open(REPO / 'review' / 'hd17_g4_pilot' / 'records.csv', encoding='utf-8')))
    seeds = cal + pilot
    for r in cal: ex[r['report_id']] = 'calibration_180'
    for r in pilot: ex.setdefault(r['report_id'], 'pilot_90')
    dois = {valid_doi(r.get('doi')) for r in seeds} - {None}
    tys = {valid_ty(r.get('title'), r.get('year')) for r in seeds} - {None}
    for rid, rep in reports.items():
        if rid in ex: continue
        if valid_doi(rep['doi']) in dois or valid_ty(rep['title'], rep['year']) in tys:
            ex[rid] = 'linked_version_calibration_or_pilot'
    return ex, len(dois), len(tys)

def assign_stratum(domains, counts):
    return sorted(set(domains), key=lambda d: (counts.get(d, 0), d))[0]

def build_frame(reports, exclusions):
    eligible = [r for rid, r in reports.items() if rid not in exclusions]
    counts = {}
    for rep in eligible:
        for d in rep['domains']: counts[d] = counts.get(d, 0) + 1
    frame = []
    for rep in eligible:
        rep = dict(rep); rep['stratum'] = assign_stratum(rep['domains'], counts); frame.append(rep)
    return frame, counts

def draw_a(frame, rules, rng):
    a = rules['holdout_a']; strata = {}
    for rep in frame: strata.setdefault(rep['stratum'], []).append(rep['report_id'])
    out = []
    for dom in sorted(a['domain_quotas']):
        pool = sorted(strata.get(dom, [])); q = a['domain_quotas'][dom]; n = len(pool); take = min(q, n)
        chosen = rng.sample(pool, take) if take > 0 else []
        prob = (take / n) if n else 0; weight = (n / take) if take else None
        for rid in chosen: out.append(dict(report_id=rid, stratum=dom, inclusion_probability=round(prob, 8), weight=weight))
        if take < q: out.append(dict(_shortfall=dict(domain=dom, quota=q, available=n)))
    return out

def title_flags(title):
    tl = (title or '').lower()
    amb = {t for lst in RULES_V03.get('ambiguous_terms', {}).values() for t in lst}
    strong = {t for lst in RULES_V03.get('strong_terms', {}).values() for t in lst}
    pt = RULES_V03['design_patterns']; desigs = set()
    for d in ('protocol', 'corrigendum', 'scoping_review', 'narrative_review', 'qualitative', 'systematic_review', 'validation', 'rct', 'nrct', 'observational'):
        if any(p in tl for p in pt.get(d, [])): desigs.add(d)
    return dict(ambiguous_title=any(t in tl for t in amb), strong_title=any(t in tl for t in strong),
                designs_title=sorted(desigs), clinical_title=any(p in tl for p in RULES_V03.get('clinical_terms', [])),
                safety_title=any(p in tl for p in RULES_V03.get('safety_terms', [])))

def _b2(flags, tl, patterns):
    return any(p in tl for p in patterns) or bool(set(flags['designs_title']) & {'protocol', 'corrigendum', 'scoping_review', 'narrative_review', 'qualitative'})

def draw_b(frame, rules, features, already, rng):
    out = []
    pool = [r for r in frame if r['report_id'] not in already]
    byid = {r['report_id']: r for r in frame}
    for cat in rules['holdout_b']['categories']:
        cid = cat['id']; cand = []
        for r in pool:
            rid = r['report_id']
            if rid in already: continue
            tl = (r['title'] or '').lower(); f = title_flags(r['title']); ex = features.get(rid, {})
            if cid == 'B1': ok = f['ambiguous_title'] and not f['strong_title']
            elif cid == 'B2': ok = _b2(f, tl, cat.get('title_patterns', []))
            elif cid == 'B3': ok = f['clinical_title']
            elif cid == 'B4': ok = f['safety_title']
            elif cid == 'B5': ok = bool(ex.get('incomplete_or_language'))
            elif cid == 'B6': ok = (len(r['domains']) >= 2) or (len(f['designs_title']) >= 2)
            else: ok = False
            if ok: cand.append(rid)
        cand = sorted(cand); take = min(cat['quota'], len(cand))
        chosen = rng.sample(cand, take) if take > 0 else []
        for rid in chosen:
            out.append(dict(report_id=rid, category=cat['name'], category_id=cid)); already.add(rid)
        if take < cat['quota']: out.append(dict(_shortfall=dict(category=cat['name'], quota=cat['quota'], available=len(cand))))
    return out

def owner_confirmed():
    p = HOLDOUT / 'OWNER_CONFIRMATION.json'
    if not p.exists(): return False, 'missing ' + str(p)
    try: o = json.loads(p.read_text(encoding='utf-8'))
    except Exception as e: return False, 'bad json: ' + str(e)
    gold_actual = sha256_file(HERE / 'calibration_gold_v2.1.csv')
    need = dict(gold_v21_confirmed=True, confirmed_by='owner', confirmed_records=180, decision_changes=0, gold_sha256=gold_actual)
    for k, v in need.items():
        if o.get(k) != v: return False, f'{k} mismatch or missing (expected {v!r})'
    if not o.get('confirmed_at_utc'): return False, 'confirmed_at_utc missing'
    return True, 'ok'

def prepare_frame():
    HOLDOUT.mkdir(exist_ok=True)
    reps = load_reports(); ex, ndoi, nty = load_exclusions(reps); frame, counts = build_frame(reps, ex)
    exc = {}
    for v in ex.values(): exc[v] = exc.get(v, 0) + 1
    import datetime
    manifest = dict(date_utc=datetime.datetime.now(datetime.timezone.utc).isoformat(),
                    source='review/hd17_production/dedup_checkpoint.csv', source_sha256=sha256_file(PROD / 'dedup_checkpoint.csv'),
                    calibration_sha256=sha256_file(HERE / 'calibration_sample.csv'),
                    pilot_sha256=sha256_file(REPO / 'review' / 'hd17_g4_pilot' / 'records.csv'),
                    unique_reports=len(reps), exclusions_total=len(ex), exclusions_by_reason=exc,
                    linked_version_keys_doi=ndoi, linked_version_keys_title_year=nty,
                    linked_audit='holdout/linked_exclusion_audit.json',
                    eligible_reports=len(frame), domain_counts_eligible=counts,
                    stratum_sizes={d: sum(1 for r in frame if r['stratum'] == d) for d in sorted(RULES['holdout_a']['domain_quotas'])},
                    seed=RULES['seed'],
                    eligible_inclusion_probability={d: round(100.0 / max(1, sum(1 for r in frame if r['stratum'] == d)), 8) for d in sorted(RULES['holdout_a']['domain_quotas'])})
    (HOLDOUT / 'sampling_frame_manifest.json').write_text(json.dumps(manifest, indent=2) + '\n')
    with open(HOLDOUT / 'sampling_exclusions.csv', 'w', encoding='utf-8', newline='') as f:
        w = csv.writer(f); w.writerow(['report_id', 'reason'])
        for rid in sorted(ex): w.writerow([rid, ex[rid]])
    with gzip.open(HOLDOUT / 'frame.json.gz', 'wt', encoding='utf-8') as f:
        f.write(json.dumps([dict(report_id=r['report_id'], source_id=r['source_id'], pmid=r['pmid'], doi=r['doi'], title=r['title'],
                                 year=r['year'], domains=sorted(r['domains']), stratum=r['stratum'], raw_id_first=r['raw_id_first']) for r in frame], ensure_ascii=False))
    print(json.dumps({k: manifest[k] for k in ['unique_reports', 'exclusions_total', 'exclusions_by_reason', 'eligible_reports', 'stratum_sizes']}))

def _rawid2report():
    m = {}
    for r in csv.DictReader(open(PROD / 'dedup_checkpoint.csv', encoding='utf-8')):
        m[r['raw_id']] = r['report_id']
    return m

def _iter_raw_records(domains=('PHY', 'INT', 'PSY', 'MOR', 'CH', 'MET')):
    """Yield (raw_id, record) over all raw pages and PHY fill."""
    for d in domains:
        pdir = PROD / 'raw' / d
        for fp in sorted(pdir.glob('*.json.gz')):
            page = int(fp.name[:6])
            o = json.loads(gzip.decompress(fp.read_bytes()))
            for j, r in enumerate(o['resultList']['result'], 1):
                yield f'{d}-{page:06}-{j:03}', r
    fill = PROD / 'reconciliation' / 'PHY' / 'fill'; cnt = 0
    if fill.exists():
        for fp in sorted(fill.glob('*.json.gz')):
            o = json.loads(gzip.decompress(fp.read_bytes()))
            for r in o['resultList']['result']:
                cnt += 1; yield f'PHY-fill-{cnt:03}', r

def compute_b5_flags(frame_ids):
    r2id = _rawid2report(); flags = {}
    for raw_id, r in _iter_raw_records():
        rid = r2id.get(raw_id)
        if rid not in frame_ids: continue
        lang = (r.get('language') or '').strip().lower()
        abstract = strip_html(r.get('abstractText') or '')
        f = (len(abstract) < 50) or (bool(lang) and not lang.startswith('eng'))
        if f: flags[rid] = dict(incomplete_or_language=True)
    return flags

def is_incomplete_or_language(abstract, language):
    lang = (language or '').strip().lower(); abstract = strip_html(abstract or '')
    return (len(abstract) < 50) or (bool(lang) and not lang.startswith('eng'))

def extract_abstracts(needed):
    r2id = _rawid2report(); out = {}
    for raw_id, r in _iter_raw_records():
        rid = r2id.get(raw_id)
        if rid in needed and rid not in out:
            out[rid] = dict(title=r.get('title') or '', abstract=strip_html(r.get('abstractText') or ''),
                            language=(r.get('language') or '').strip())
    return out

def verify_samples(a_ids, b_ids, frame, exclusions, rules):
    errs = []
    fa = {r['report_id']: r for r in frame}
    if a_ids & b_ids: errs.append('A/B overlap: ' + str(len(a_ids & b_ids)))
    if (a_ids | b_ids) & set(exclusions): errs.append('sample intersects exclusions')
    if any(x not in fa for x in a_ids | b_ids): errs.append('sample outside eligible frame')
    if len(a_ids) > 600: errs.append('A>600')
    if len(b_ids) > 300: errs.append('B>300')
    counts = {}
    for rid in a_ids:
        s = fa[rid]['stratum']; counts[s] = counts.get(s, 0) + 1
    for s, q in rules['holdout_a']['domain_quotas'].items():
        if counts.get(s, 0) > q: errs.append(f'stratum {s} quota exceeded')
    return dict(errors=errs, a_n=len(a_ids), b_n=len(b_ids), overlap=len(a_ids & b_ids),
                a_strata=counts, exclusions_overlap=len((a_ids | b_ids) & set(exclusions)))

def write_samples_csv(a_list, b_list, frame, abstracts):
    fa = {r['report_id']: r for r in frame}
    HOLDOUT.mkdir(exist_ok=True)
    acols = ['sample_id', 'set', 'stratum', 'report_id', 'source_id', 'pmid', 'doi', 'title', 'year', 'language', 'abstract', 'inclusion_probability', 'weight']
    with open(HOLDOUT / 'HOLDOUT_A_sample.csv', 'w', encoding='utf-8', newline='') as f:
        w = csv.DictWriter(f, fieldnames=acols); w.writeheader()
        k = 0
        for x in a_list:
            if 'report_id' not in x: continue
            k += 1; r = fa[x['report_id']]; ab = abstracts.get(x['report_id'], {})
            w.writerow(dict(sample_id=f'HA-{k:03}', set='A', stratum=x['stratum'], report_id=x['report_id'], source_id=r['source_id'],
                            pmid=r['pmid'], doi=r['doi'], title=r['title'], year=r['year'], language=ab.get('language', ''),
                            abstract=ab.get('abstract', ''), inclusion_probability=x['inclusion_probability'], weight=x['weight']))
    bcols = ['sample_id', 'set', 'category_id', 'category', 'report_id', 'source_id', 'pmid', 'doi', 'title', 'year', 'language', 'abstract']
    with open(HOLDOUT / 'HOLDOUT_B_sample.csv', 'w', encoding='utf-8', newline='') as f:
        w = csv.DictWriter(f, fieldnames=bcols); w.writeheader()
        k = 0
        for x in b_list:
            if 'report_id' not in x: continue
            k += 1; r = fa[x['report_id']]; ab = abstracts.get(x['report_id'], {})
            w.writerow(dict(sample_id=f'HB-{k:03}', set='B', category_id=x['category_id'], category=x['category'], report_id=x['report_id'],
                            source_id=r['source_id'], pmid=r['pmid'], doi=r['doi'], title=r['title'], year=r['year'],
                            language=ab.get('language', ''), abstract=ab.get('abstract', '')))
    with open(HOLDOUT / 'HOLDOUT_decisions_template.csv', 'w', encoding='utf-8', newline='') as f:
        w = csv.writer(f); w.writerow(['sample_id', 'set', 'sample_report_id', 'decision', 'reason_code', 'evidence_locator', 'notes', 'assessor', 'date'])

def form_samples():
    ok, msg = owner_confirmed()
    if not ok: raise SystemExit('HOLD: owner confirmation required (' + msg + ')')
    frame = json.loads(gzip.decompress((HOLDOUT / 'frame.json.gz').read_bytes()))
    for r in frame: r['domains'] = set(r['domains'])
    reps = {r['report_id']: r for r in frame}
    ex, _, _ = load_exclusions(dict((r['report_id'], r) for r in frame))
    rng = random.Random(RULES['seed'])
    a = draw_a(frame, RULES, rng)
    a_ids = {x['report_id'] for x in a if 'report_id' in x}
    b5 = compute_b5_flags(set(reps) - a_ids)
    already = set(a_ids)
    b = draw_b(frame, RULES, b5, already, rng)
    b_ids = {x['report_id'] for x in b if 'report_id' in x}
    ver = verify_samples(a_ids, b_ids, frame, ex, RULES)
    abstracts = extract_abstracts(a_ids | b_ids)
    write_samples_csv(a, b, frame, abstracts)
    ver['shortfalls'] = dict(a=[x['_shortfall'] for x in a if '_shortfall' in x], b=[x['_shortfall'] for x in b if '_shortfall' in x])
    ver['seed'] = RULES['seed']; ver['sha256'] = {n: sha256_file(HOLDOUT / n) for n in ['HOLDOUT_A_sample.csv', 'HOLDOUT_B_sample.csv', 'HOLDOUT_decisions_template.csv']}
    ver['owner_confirmation_sha256'] = sha256_file(HOLDOUT / 'OWNER_CONFIRMATION.json')
    (HOLDOUT / 'sampling_verification.json').write_text(json.dumps(ver, indent=2) + '\n')
    if ver['errors']: raise SystemExit('VERIFICATION FAILED: ' + '; '.join(ver['errors']))
    print(json.dumps(ver))

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--prepare-frame', action='store_true'); ap.add_argument('--form-samples', action='store_true')
    a = ap.parse_args()
    if a.prepare_frame: prepare_frame()
    if a.form_samples: form_samples()
    if not a.prepare_frame and not a.form_samples: print('nothing done; use --prepare-frame or --form-samples')

if __name__ == '__main__':
    main()
