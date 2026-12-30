"""HD-17.17B.2 deterministic HOLDOUT sampling script (Lev, technical). SMP-08..15 + blind form checks.
prepare-frame: pilot identity mapping (PMID/DOI), distinct exclusions, exact canonical-exclusions=eligible, integrity verification.
form-samples: requires OWNER_CONFIRMATION bound to approved gold SHA256; checks frozen frame SHA256; draws A then B with
one RNG; extracts abstracts/language; verifies counts, quotas, categories, coverage; writes CSVs ONLY after verification;
post-write verification covers A/B CSVs and the blinded 900-record form (no set/category/report-id/decision columns).
"""
import argparse, csv, gzip, hashlib, html, json, pathlib, random, re, unicodedata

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
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', s or ''))).strip()

def load_reports():
    reps = {}
    for r in csv.DictReader(open(PROD / 'dedup_checkpoint.csv', encoding='utf-8')):
        rid = r['report_id']
        if rid not in reps:
            reps[rid] = dict(report_id=rid, source_id=r['source_id'], pmid=str(r['pmid']), doi=r['doi'], title=r['title'],
                             year=r['year'], domains=set(), raw_id_first=r['raw_id'])
        reps[rid]['domains'].add(r['domain'])
    return reps

def map_pilot_records(pilot_rows, reports):
    """SMP-08: map pilot local IDs to canonical report_ids via PMID (primary) or DOI (fallback)."""
    pmid_idx = {}; doi_idx = {}
    for rid, r in reports.items():
        pm = str(r.get('pmid') or '').strip()
        if pm: pmid_idx.setdefault(pm, []).append(rid)
        d = valid_doi(r.get('doi'))
        if d: doi_idx.setdefault(d, []).append(rid)
    out = []
    for p in pilot_rows:
        pm = str(p.get('pmid') or '').strip(); d = valid_doi(p.get('doi'))
        cands = pmid_idx.get(pm, []) if pm else []
        method = 'pmid'
        if not cands and d:
            cands = doi_idx.get(d, []); method = 'doi'
        if len(cands) == 1: status, cid = 'MATCHED', cands[0]
        elif len(cands) > 1: status, cid = 'AMBIGUOUS', ''
        else: status, cid, method = 'NOT_IN_FRAME', '', ''
        out.append(dict(pilot_id=p.get('report_id', ''), source_id=p.get('source_id') or ('MED:' + pm if pm else ''),
                        pmid=pm, doi=d or '', canonical_report_id=cid, match_method=method, match_status=status))
    return out

def load_exclusions(reports):
    """Distinct canonical exclusions + pilot mapping + stats. pilot local IDs are never added directly."""
    cal = list(csv.DictReader(open(HERE / 'calibration_sample.csv', encoding='utf-8')))
    pilot = list(csv.DictReader(open(REPO / 'review' / 'hd17_g4_pilot' / 'records.csv', encoding='utf-8')))
    ex = {}
    for r in cal:
        rid = r['report_id']
        if rid in reports: ex[rid] = 'calibration_180'
    mapping = map_pilot_records(pilot, reports)
    pilot_matched = [m for m in mapping if m['match_status'] == 'MATCHED']
    pilot_not_in_frame = sum(1 for m in mapping if m['match_status'] == 'NOT_IN_FRAME')
    pilot_ambiguous = sum(1 for m in mapping if m['match_status'] == 'AMBIGUOUS')
    overlap_pilot_cal = 0
    for m in pilot_matched:
        cid = m['canonical_report_id']
        if cid in ex: overlap_pilot_cal += 1; continue
        ex[cid] = 'pilot_90_matched'
    seeds = cal + pilot
    dois = {valid_doi(r.get('doi')) for r in seeds} - {None}
    tys = {valid_ty(r.get('title'), r.get('year')) for r in seeds} - {None}
    linked_added = 0
    for rid, rep in reports.items():
        if rid in ex: continue
        if valid_doi(rep['doi']) in dois or valid_ty(rep['title'], rep['year']) in tys:
            ex[rid] = 'linked_version_calibration_or_pilot'; linked_added += 1
    stats = dict(calibration_ids_in_frame=sum(1 for r in cal if r['report_id'] in reports), calibration_n=len(cal),
                 pilot_n=len(pilot), pilot_matched=len(pilot_matched), pilot_not_in_frame=pilot_not_in_frame,
                 pilot_ambiguous=pilot_ambiguous, pilot_matches_overlapping_calibration=overlap_pilot_cal,
                 linked_versions_added_beyond_calibration_pilot=linked_added,
                 exclusions_by_reason={})
    for v in ex.values(): stats['exclusions_by_reason'][v] = stats['exclusions_by_reason'].get(v, 0) + 1
    stats['exclusions_total'] = len(ex)
    return ex, stats, mapping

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
        out.append(dict(_stratum_expected=dict(domain=dom, quota=q, available=n, expected=take)))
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

def category_match(cid, r, features, tl_patterns=None):
    tl = (r['title'] or '').lower(); f = title_flags(r['title']); ex = features.get(r['report_id'], {})
    if cid == 'B1': return f['ambiguous_title'] and not f['strong_title']
    if cid == 'B2': return _b2(f, tl, tl_patterns or [])
    if cid == 'B3': return f['clinical_title']
    if cid == 'B4': return f['safety_title']
    if cid == 'B5': return bool(ex.get('incomplete_or_language'))
    if cid == 'B6': return (len(r.get('domains', [])) >= 2) or (len(f['designs_title']) >= 2)
    return False

def draw_b(frame, rules, features, already, rng):
    out = []
    for cat in rules['holdout_b']['categories']:
        cid = cat['id']; pats = cat.get('title_patterns', [])
        cand = sorted(r['report_id'] for r in frame if r['report_id'] not in already and category_match(cid, r, features, pats))
        take = min(cat['quota'], len(cand))
        chosen = rng.sample(cand, take) if take > 0 else []
        for rid in chosen:
            out.append(dict(report_id=rid, category=cat['name'], category_id=cid)); already.add(rid)
        out.append(dict(_category_expected=dict(category=cat['name'], category_id=cid, quota=cat['quota'], available=len(cand), expected=take)))
    return out

def owner_confirmed():
    p = HOLDOUT / 'OWNER_CONFIRMATION.json'
    if not p.exists(): return False, 'missing ' + str(p)
    try: o = json.loads(p.read_text(encoding='utf-8'))
    except Exception as e: return False, 'bad json: ' + str(e)
    approved = RULES.get('approved_gold_sha256')
    actual = sha256_file(HERE / 'calibration_gold_v2.1.csv')
    if not approved or actual != approved: return False, 'approved_gold_sha256 missing or does not match actual gold file'
    if o.get('gold_sha256') != approved: return False, 'gold_sha256 mismatch with approved baseline'
    for k, v in dict(gold_v21_confirmed=True, confirmed_by='owner', confirmed_records=180, decision_changes=0).items():
        if o.get(k) != v: return False, f'{k} mismatch or missing'
    if not o.get('confirmed_at_utc'): return False, 'confirmed_at_utc missing'
    return True, 'ok'

def prepare_frame():
    HOLDOUT.mkdir(exist_ok=True)
    reps = load_reports(); ex, stats, mapping = load_exclusions(reps); frame, counts = build_frame(reps, ex)
    import datetime
    with open(HOLDOUT / 'pilot_identity_mapping.csv', 'w', encoding='utf-8', newline='') as f:
        w = csv.DictWriter(f, fieldnames=['pilot_id', 'source_id', 'pmid', 'doi', 'canonical_report_id', 'match_method', 'match_status']); w.writeheader(); w.writerows(mapping)
    manifest = dict(date_utc=datetime.datetime.now(datetime.timezone.utc).isoformat(),
                    source='review/hd17_production/dedup_checkpoint.csv', source_sha256=sha256_file(PROD / 'dedup_checkpoint.csv'),
                    calibration_sha256=sha256_file(HERE / 'calibration_sample.csv'),
                    pilot_sha256=sha256_file(REPO / 'review' / 'hd17_g4_pilot' / 'records.csv'),
                    unique_reports=len(reps), exclusions_total=len(ex), exclusions_by_reason=stats['exclusions_by_reason'],
                    pilot_stats=dict(pilot_n=stats['pilot_n'], pilot_matched=stats['pilot_matched'], pilot_not_in_frame=stats['pilot_not_in_frame'],
                                     pilot_ambiguous=stats['pilot_ambiguous'], pilot_matches_overlapping_calibration=stats['pilot_matches_overlapping_calibration'],
                                     linked_versions_added_beyond_calibration_pilot=stats['linked_versions_added_beyond_calibration_pilot']),
                    eligible_reports=len(frame), domain_counts_eligible=counts,
                    stratum_sizes={d: sum(1 for r in frame if r['stratum'] == d) for d in sorted(RULES['holdout_a']['domain_quotas'])},
                    seed=RULES['seed'])
    (HOLDOUT / 'sampling_frame_manifest.json').write_text(json.dumps(manifest, indent=2) + '\n')
    with open(HOLDOUT / 'sampling_exclusions.csv', 'w', encoding='utf-8', newline='') as f:
        w = csv.writer(f); w.writerow(['report_id', 'reason'])
        for rid in sorted(ex): w.writerow([rid, ex[rid]])
    with gzip.open(HOLDOUT / 'frame.json.gz', 'wt', encoding='utf-8') as f:
        f.write(json.dumps([dict(report_id=r['report_id'], source_id=r['source_id'], pmid=r['pmid'], doi=r['doi'], title=r['title'],
                                 year=r['year'], domains=sorted(r['domains']), stratum=r['stratum'], raw_id_first=r['raw_id_first']) for r in frame], ensure_ascii=False))
    integrity = dict(passed=(len(frame) == len(reps) - len(ex) and sum(manifest['stratum_sizes'].values()) == len(frame)
                             and set(ex) <= set(reps) and len(mapping) == stats['pilot_n']),
                     canonical=len(reps), exclusions=len(ex), eligible=len(frame), strata_sum=sum(manifest['stratum_sizes'].values()),
                     all_exclusions_in_frame=set(ex) <= set(reps), pilot_mapping_rows=len(mapping),
                     pilot_matched=stats['pilot_matched'], pilot_not_in_frame=stats['pilot_not_in_frame'], pilot_ambiguous=stats['pilot_ambiguous'])
    (HOLDOUT / 'frame_integrity_verification.json').write_text(json.dumps(integrity, indent=2) + '\n')
    if not integrity['passed']: raise SystemExit('FRAME INTEGRITY FAILED: ' + json.dumps(integrity))
    print(json.dumps({k: manifest[k] for k in ['unique_reports', 'exclusions_total', 'exclusions_by_reason', 'pilot_stats', 'eligible_reports', 'stratum_sizes']}))
    print(json.dumps(integrity))

def _rawid2report():
    m = {}
    for r in csv.DictReader(open(PROD / 'dedup_checkpoint.csv', encoding='utf-8')):
        m[r['raw_id']] = r['report_id']
    return m

def _iter_raw_records():
    for d in ('PHY', 'INT', 'PSY', 'MOR', 'CH', 'MET'):
        for fp in sorted((PROD / 'raw' / d).glob('*.json.gz')):
            page = int(fp.name[:6]); o = json.loads(gzip.decompress(fp.read_bytes()))
            for j, r in enumerate(o['resultList']['result'], 1): yield f'{d}-{page:06}-{j:03}', r
    fill = PROD / 'reconciliation' / 'PHY' / 'fill'; cnt = 0
    if fill.exists():
        for fp in sorted(fill.glob('*.json.gz')):
            o = json.loads(gzip.decompress(fp.read_bytes()))
            for r in o['resultList']['result']: cnt += 1; yield f'PHY-fill-{cnt:03}', r

def compute_b5_flags(frame_ids):
    r2id = _rawid2report(); flags = {}
    for raw_id, r in _iter_raw_records():
        rid = r2id.get(raw_id)
        if rid not in frame_ids: continue
        if is_incomplete_or_language(r.get('abstractText') or '', r.get('language') or ''):
            flags[rid] = dict(incomplete_or_language=True)
    return flags

def is_incomplete_or_language(abstract, language):
    lang = (language or '').strip().lower(); abstract = strip_html(abstract or '')
    return (len(abstract) < 50) or (bool(lang) and not lang.startswith('eng'))

def extract_abstracts(needed):
    r2id = _rawid2report(); out = {}
    for raw_id, r in _iter_raw_records():
        rid = r2id.get(raw_id)
        if rid in needed and rid not in out:
            out[rid] = dict(title=r.get('title') or '', abstract=strip_html(r.get('abstractText') or ''), language=(r.get('language') or '').strip())
    return out

def verify_samples(a_ids, b_ids, frame, exclusions, rules, a_expected=None, b_expected=None, extra=None):
    errs = []
    fa = {r['report_id']: r for r in frame}
    if len(a_ids) != len(set(a_ids)): errs.append('duplicate A ids')
    if len(b_ids) != len(set(b_ids)): errs.append('duplicate B ids')
    a_ids = set(a_ids); b_ids = set(b_ids)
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
    if a_expected is None:
        a_expected = {dom: min(q, sum(1 for r in frame if r['stratum'] == dom)) for dom, q in rules['holdout_a']['domain_quotas'].items()}
    if a_expected:
        for dom, exp in a_expected.items():
            if counts.get(dom, 0) != exp: errs.append(f'stratum {dom}: got {counts.get(dom, 0)} expected {exp}')
    if b_expected:
        bcounts = {}
        for rid in b_ids:
            cat = (extra or {}).get(rid, {}).get('category_id')
            bcounts[cat] = bcounts.get(cat, 0) + 1
        for cid, exp in b_expected.items():
            if bcounts.get(cid, 0) != exp: errs.append(f'category {cid}: got {bcounts.get(cid, 0)} expected {exp}')
    return dict(errors=errs, a_n=len(a_ids), b_n=len(b_ids), overlap=len(a_ids & b_ids), a_strata=counts,
                exclusions_overlap=len((a_ids | b_ids) & set(exclusions)))

def verify_written_csvs(path_a, path_b, expected_a, expected_b):
    """SMP-12: verify the written sample CSVs (row counts, unique report_id/sample_id, exact ids)."""
    errs = []
    for name, path, expected in (('A', path_a, set(expected_a)), ('B', path_b, set(expected_b))):
        if not pathlib.Path(path).exists():
            errs.append(name + ' file missing'); continue
        rows = list(csv.DictReader(open(path, encoding='utf-8')))
        ids = [r.get('report_id', '') for r in rows]
        if len(ids) != len(expected): errs.append(f'{name} row count {len(ids)} != expected {len(expected)}')
        if len(ids) != len(set(ids)): errs.append(name + ' duplicate report_id in CSV')
        if set(ids) != expected: errs.append(name + ' ids differ from selection')
        sids = [r.get('sample_id', '') for r in rows]
        if len(sids) != len(set(sids)): errs.append(name + ' duplicate sample_id')
    return errs

def verify_blind_csvs(form_path, key_path, expected_a, expected_b, b_expected):
    """SMP-07: re-read blinded form/key and verify 900 rows, bijection, blank decisions, no leakage, quotas."""
    errs = []
    for name, path in (('blind form', form_path), ('blind key', key_path)):
        if not pathlib.Path(path).exists(): errs.append(name + ' missing')
    if errs: return errs
    with open(form_path, encoding='utf-8', newline='') as f:
        reader = csv.DictReader(f); form = list(reader); form_header = reader.fieldnames or []
    with open(key_path, encoding='utf-8', newline='') as f:
        key = list(csv.DictReader(f))
    forbidden = {'set', 'stratum', 'category', 'category_id', 'report_id', 'domain', 'prediction',
                 'predicted_decision', 'weight', 'inclusion_probability'}
    extra = sorted(set(form_header) & forbidden)
    if extra: errs.append('blind form contains unblinding columns: ' + ', '.join(extra))
    if len(form) != 900: errs.append(f'blind form rows {len(form)} != 900')
    if len(key) != 900: errs.append(f'blind key rows {len(key)} != 900')
    fids = [r.get('blind_id', '') for r in form]; kids = [r.get('blind_id', '') for r in key]
    if len(fids) != len(set(fids)): errs.append('duplicate blind_id in form')
    if len(kids) != len(set(kids)): errs.append('duplicate blind_id in key')
    if set(fids) != set(kids): errs.append('blind form/key blind_id sets differ')
    if any(not x for x in fids) or any(not x for x in kids): errs.append('empty blind_id')
    if any(not all(str(r.get(k, '') or '').strip() == '' for k in ('decision', 'reason_code', 'evidence_locator', 'notes', 'assessor', 'date')) for r in form):
        errs.append('blind form decision fields are not blank')
    sets = [r.get('set', '') for r in key]
    if sets.count('A') != len(expected_a): errs.append(f"blind key A count {sets.count('A')} != {len(expected_a)}")
    if sets.count('B') != len(expected_b): errs.append(f"blind key B count {sets.count('B')} != {len(expected_b)}")
    kids_set = {r.get('report_id') for r in key if r.get('set') == 'A'}
    if kids_set != set(expected_a): errs.append('blind key A report_ids differ from selection')
    kids_b = {r.get('report_id') for r in key if r.get('set') == 'B'}
    if kids_b != set(expected_b): errs.append('blind key B report_ids differ from selection')
    b_categories = {}
    for r in key:
        if r.get('set') == 'B':
            c = r.get('category_id', ''); b_categories[c] = b_categories.get(c, 0) + 1
    for cid, exp in b_expected.items():
        if b_categories.get(cid, 0) != exp:
            errs.append(f'blind key category {cid}: got {b_categories.get(cid, 0)} expected {exp}')
    return errs

def write_samples_csv(a_list, b_list, frame, abstracts):
    fa = {r['report_id']: r for r in frame}
    HOLDOUT.mkdir(exist_ok=True)
    acols = ['sample_id', 'set', 'stratum', 'report_id', 'source_id', 'pmid', 'doi', 'title', 'year', 'language', 'abstract', 'inclusion_probability', 'weight']
    with open(HOLDOUT / 'HOLDOUT_A_sample.csv', 'w', encoding='utf-8', newline='') as f:
        w = csv.DictWriter(f, fieldnames=acols); w.writeheader(); k = 0
        for x in a_list:
            if 'report_id' not in x: continue
            k += 1; r = fa[x['report_id']]; ab = abstracts.get(x['report_id'], {})
            w.writerow(dict(sample_id=f'HA-{k:03}', set='A', stratum=x['stratum'], report_id=x['report_id'], source_id=r['source_id'], pmid=r['pmid'],
                            doi=r['doi'], title=r['title'], year=r['year'], language=ab.get('language', ''), abstract=ab.get('abstract', ''),
                            inclusion_probability=x['inclusion_probability'], weight=x['weight']))
    bcols = ['sample_id', 'set', 'category_id', 'category', 'report_id', 'source_id', 'pmid', 'doi', 'title', 'year', 'language', 'abstract']
    with open(HOLDOUT / 'HOLDOUT_B_sample.csv', 'w', encoding='utf-8', newline='') as f:
        w = csv.DictWriter(f, fieldnames=bcols); w.writeheader(); k = 0
        for x in b_list:
            if 'report_id' not in x: continue
            k += 1; r = fa[x['report_id']]; ab = abstracts.get(x['report_id'], {})
            w.writerow(dict(sample_id=f'HB-{k:03}', set='B', category_id=x['category_id'], category=x['category'], report_id=x['report_id'],
                            source_id=r['source_id'], pmid=r['pmid'], doi=r['doi'], title=r['title'], year=r['year'], language=ab.get('language', ''), abstract=ab.get('abstract', '')))
    with open(HOLDOUT / 'HOLDOUT_decisions_template.csv', 'w', encoding='utf-8', newline='') as f:
        w = csv.writer(f); w.writerow(['sample_id', 'set', 'sample_report_id', 'decision', 'reason_code', 'evidence_locator', 'notes', 'assessor', 'date'])

def write_blind_form(a_list, b_list, frame, abstracts):
    """SMP-07/HD-17.17B.2: blinded evaluation form: one random order across all 900, no set/category/predictions."""
    fa = {r['report_id']: r for r in frame}
    entries = [('A', x['report_id'], x.get('stratum', ''), '') for x in a_list if 'report_id' in x]
    entries += [('B', x['report_id'], '', x.get('category_id', '')) for x in b_list if 'report_id' in x]
    rng = random.Random(RULES['seed'] + 1); rng.shuffle(entries)
    with open(HOLDOUT / 'HOLDOUT_blind_form.csv', 'w', encoding='utf-8', newline='') as f:
        w = csv.writer(f); w.writerow(['blind_id', 'title', 'abstract', 'language', 'decision', 'reason_code', 'evidence_locator', 'notes', 'assessor', 'date'])
        for i, (s, rid, stratum, cid) in enumerate(entries, 1):
            r = fa[rid]; ab = abstracts.get(rid, {})
            w.writerow([f'BLD-{i:04}', r['title'], ab.get('abstract', ''), ab.get('language', ''), '', '', '', '', '', ''])
    with open(HOLDOUT / 'HOLDOUT_blind_key.csv', 'w', encoding='utf-8', newline='') as f:
        w = csv.writer(f); w.writerow(['blind_id', 'set', 'report_id', 'stratum', 'category_id'])
        for i, (s, rid, stratum, cid) in enumerate(entries, 1):
            w.writerow([f'BLD-{i:04}', s, rid, stratum, cid])
    return len(entries)

def form_samples():
    ok, msg = owner_confirmed()
    if not ok: raise SystemExit('HOLD: owner confirmation required (' + msg + ')')
    import json as _json
    frame = _json.loads(gzip.decompress((HOLDOUT / 'frame.json.gz').read_bytes()))
    for r in frame: r['domains'] = set(r['domains'])
    # SMP-10: frozen frame SHA256 check
    frozen = RULES.get('frame_sha256'); actual = sha256_file(HOLDOUT / 'frame.json.gz')
    if not frozen or actual != frozen: raise SystemExit('frame SHA256 mismatch with frozen value')
    # SMP-12: use FROZEN exclusions written by --prepare-frame (never re-derive from the cleaned frame)
    ex = {r['report_id']: r['reason'] for r in csv.DictReader(open(HOLDOUT / 'sampling_exclusions.csv', encoding='utf-8'))}
    rng = random.Random(RULES['seed'])
    a = draw_a(frame, RULES, rng); a_list = [x['report_id'] for x in a if 'report_id' in x]; a_ids = set(a_list)
    a_expected = {x['_stratum_expected']['domain']: x['_stratum_expected']['expected'] for x in a if '_stratum_expected' in x}
    b5 = compute_b5_flags(set(r['report_id'] for r in frame) - a_ids)
    already = set(a_ids); b = draw_b(frame, RULES, b5, already, rng); b_list = [x['report_id'] for x in b if 'report_id' in x]; b_ids = set(b_list)
    b_expected = {x['_category_expected']['category_id']: x['_category_expected']['expected'] for x in b if '_category_expected' in x}
    abstracts = extract_abstracts(a_ids | b_ids)
    # SMP-13 coverage
    missing = sorted((a_ids | b_ids) - set(abstracts))
    cov = dict(selected=len(a_ids | b_ids), extracted=len(abstracts), missing=len(missing), missing_ids=missing[:20])
    (HOLDOUT / 'extraction_coverage_report.json').write_text(json.dumps(cov, indent=2) + '\n')
    if missing: raise SystemExit('extraction coverage incomplete: ' + str(len(missing)))
    # category membership re-check (SMP-12)
    feats = {**b5}
    cat_extra = {x['report_id']: {'category_id': x['category_id']} for x in b if 'report_id' in x}
    ver = verify_samples(a_list, b_list, frame, ex, RULES, a_expected=a_expected, b_expected=b_expected, extra=cat_extra)
    # verify each B record meets its category rule
    catmap = {c['id']: c for c in RULES['holdout_b']['categories']}
    fmap = {r['report_id']: r for r in frame}
    for x in b:
        if 'report_id' not in x: continue
        c = catmap[x['category_id']]
        if not category_match(x['category_id'], fmap[x['report_id']], b5, c.get('title_patterns', [])):
            ver['errors'].append('category rule failed: ' + x['report_id'])
    ver['shortfalls'] = dict(a=[x['_stratum_expected'] for x in a if '_stratum_expected' in x and x['_stratum_expected']['expected'] < x['_stratum_expected']['quota']],
                             b=[x['_category_expected'] for x in b if '_category_expected' in x and x['_category_expected']['expected'] < x['_category_expected']['quota']])
    ver['seed'] = RULES['seed']; ver['extraction_coverage'] = cov
    ver['owner_confirmation_sha256'] = sha256_file(HOLDOUT / 'OWNER_CONFIRMATION.json')
    if ver['errors']:
        (HOLDOUT / 'sampling_verification.json').write_text(json.dumps(ver, indent=2) + '\n')
        raise SystemExit('VERIFICATION FAILED: ' + '; '.join(ver['errors']))
    # SMP-14: write final CSVs only after successful verification
    write_samples_csv(a, b, frame, abstracts)
    write_blind_form(a, b, frame, abstracts)
    werr = verify_written_csvs(HOLDOUT / 'HOLDOUT_A_sample.csv', HOLDOUT / 'HOLDOUT_B_sample.csv', a_list, b_list)
    berr = verify_blind_csvs(HOLDOUT / 'HOLDOUT_blind_form.csv', HOLDOUT / 'HOLDOUT_blind_key.csv', a_list, b_list, b_expected)
    ver['written_csv_errors'] = werr
    ver['blind_form_errors'] = berr
    ver['errors'] += werr + berr
    if ver['errors']:
        (HOLDOUT / 'sampling_verification.json').write_text(json.dumps(ver, indent=2) + '\n')
        raise SystemExit('WRITTEN CSV VERIFICATION FAILED: ' + '; '.join(ver['errors']))
    ver['sha256'] = {n: sha256_file(HOLDOUT / n) for n in ['HOLDOUT_A_sample.csv', 'HOLDOUT_B_sample.csv', 'HOLDOUT_decisions_template.csv', 'HOLDOUT_blind_form.csv', 'HOLDOUT_blind_key.csv']}
    (HOLDOUT / 'sampling_verification.json').write_text(json.dumps(ver, indent=2) + '\n')
    print(json.dumps(ver))

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--prepare-frame', action='store_true'); ap.add_argument('--form-samples', action='store_true')
    a = ap.parse_args()
    if a.prepare_frame: prepare_frame()
    if a.form_samples: form_samples()
    if not a.prepare_frame and not a.form_samples: print('nothing done; use --prepare-frame or --form-samples')

if __name__ == '__main__':
    main()
