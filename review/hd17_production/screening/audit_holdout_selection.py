"""Independent technical audit of the frozen HOLDOUT selection (no VERA decisions).

- Recomputes HOLDOUT-A by seed from frame.json.gz and compares exact report_ids/weights.
- Recomputes B5 flags from raw pages, then replays the full HOLDOUT-B draw with the same
  deterministic RNG state and compares all 300 report_id/category assignments.
- Also checks every selected B record against its assigned rule using the blinded form text.
- Checks set membership/exclusion overlap, count quotas and key agreement.
This is an independent reimplementation, not a call to sampling_script.draw_a/draw_b.
"""
import argparse
import collections
import csv
import gzip
import html
import json
import pathlib
import random
import re

D = ['PHY', 'INT', 'PSY', 'MOR', 'CH', 'MET']
DESIGNS = ('protocol', 'corrigendum', 'scoping_review', 'narrative_review', 'qualitative',
           'systematic_review', 'validation', 'rct', 'nrct', 'observational')


def read_rows(p):
    with open(p, encoding='utf-8', newline='') as f:
        return list(csv.DictReader(f))


def strip_html(s):
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', s or ''))).strip()


def compute_b5_flags(prod, dedup_path, frame_ids):
    """Mirror the frozen B5 criterion: short/missing abstract OR reported non-English language.
    Missing language is not treated as non-English."""
    raw_to_report = {}
    with open(dedup_path, encoding='utf-8', newline='') as f:
        for r in csv.DictReader(f):
            raw_to_report[r['raw_id']] = r['report_id']
    flags = set()

    def consider(raw_id, r):
        rid = raw_to_report.get(raw_id)
        if rid not in frame_ids:
            return
        abstract = strip_html(r.get('abstractText') or '')
        lang = (r.get('language') or '').strip().lower()
        if len(abstract) < 50 or (bool(lang) and not lang.startswith('eng')):
            flags.add(rid)

    for d in D:
        for p in sorted((prod / 'raw' / d).glob('*.json.gz')):
            page = int(p.name[:6])
            o = json.loads(gzip.decompress(p.read_bytes()))
            for j, r in enumerate(o['resultList']['result'], 1):
                consider(f'{d}-{page:06}-{j:03}', r)
        if d == 'PHY':
            cnt = 0
            for fp in sorted((prod / 'reconciliation' / 'PHY' / 'fill').glob('*.json.gz')):
                o = json.loads(gzip.decompress(fp.read_bytes()))
                for r in o['resultList']['result']:
                    cnt += 1
                    consider(f'PHY-fill-{cnt:03}', r)
    return flags


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default=str(pathlib.Path(__file__).resolve().parent / 'holdout_eval' / 'HOLDOUT_SELECTION_AUDIT.json'))
    ap.add_argument('--dedup', default='')
    a = ap.parse_args()
    here = pathlib.Path(__file__).resolve().parent
    prod = here.parent
    hold = here / 'holdout'
    dedup_path = pathlib.Path(a.dedup) if a.dedup else prod / 'dedup_checkpoint.csv'
    frame = json.loads(gzip.decompress((hold / 'frame.json.gz').read_bytes()))
    frame_by_rid = {r['report_id']: r for r in frame}
    rules = json.load(open(here / 'rules_v0_3.json', encoding='utf-8'))
    srules = json.load(open(here / 'sampling_rules.json', encoding='utf-8'))
    A = read_rows(hold / 'HOLDOUT_A_sample.csv')
    B = read_rows(hold / 'HOLDOUT_B_sample.csv')
    key = read_rows(hold / 'HOLDOUT_blind_key.csv')
    form = {r['blind_id']: r for r in read_rows(hold / 'HOLDOUT_blind_form.csv')}
    exclusions = {r['report_id'] for r in read_rows(hold / 'sampling_exclusions.csv')}
    errors = []
    checks = {}

    # exact HOLDOUT-A recomputation; keep this rng state for B
    rng = random.Random(srules['seed'])
    by_stratum = collections.defaultdict(list)
    for r in frame: by_stratum[r['stratum']].append(r['report_id'])
    recomputed_a = {}
    for dom in sorted(srules['holdout_a']['domain_quotas']):
        q = srules['holdout_a']['domain_quotas'][dom]
        pool = sorted(by_stratum.get(dom, []))
        take = min(q, len(pool))
        for rid in rng.sample(pool, take): recomputed_a[rid] = dom
    a_ids = {r['report_id'] for r in A}
    checks['A_reselected_n'] = len(recomputed_a)
    checks['A_ids_exact_match'] = (a_ids == set(recomputed_a))
    if a_ids != set(recomputed_a): errors.append('A report_id set differs from seed-reselection')
    if len(A) != 600 or len(a_ids) != 600: errors.append('A is not 600 unique rows')
    stratum_counts = collections.Counter(r['stratum'] for r in A)
    expected_strata = {h: 100 for h in srules['holdout_a']['domain_quotas']}
    checks['A_strata_counts'] = dict(stratum_counts)
    if dict(stratum_counts) != expected_strata: errors.append('A stratum counts != 100 each')
    N = json.load(open(hold / 'sampling_frame_manifest.json', encoding='utf-8'))['stratum_sizes']
    weight_bad = []
    for r in A:
        exp_w = N[r['stratum']] / 100.0
        try: got = float(r.get('weight', ''))
        except ValueError: weight_bad.append(r['report_id']); continue
        if abs(got - exp_w) > 0.011: weight_bad.append(r['report_id'])
    checks['A_weight_mismatches'] = len(weight_bad)
    if weight_bad: errors.append('A weights differ from N_h/100 for ' + str(len(weight_bad)))

    # Precompute title-level rules once for the full frame.
    amb = {t for lst in rules.get('ambiguous_terms', {}).values() for t in lst}
    strong = {t for lst in rules.get('strong_terms', {}).values() for t in lst}
    pt = rules.get('design_patterns', {})
    clinical = rules.get('clinical_terms', [])
    safety = rules.get('safety_terms', [])
    b_rules = {c['id']: c for c in srules['holdout_b']['categories']}

    def flags_for(title):
        tl = (title or '').lower(); designs = set()
        for d in DESIGNS:
            if any(p in tl for p in pt.get(d, [])): designs.add(d)
        return dict(ambiguous=any(t in tl for t in amb), strong=any(t in tl for t in strong),
                    designs=designs, clinical=any(p in tl for p in clinical), safety=any(p in tl for p in safety))

    ft = {rid: flags_for(fr['title']) for rid, fr in frame_by_rid.items()}

    # Full B replay: B5 flags from raw (not from blind form), then draw B with the A-continued rng.
    frame_ids = set(frame_by_rid) - a_ids
    b5 = compute_b5_flags(prod, dedup_path, frame_ids)
    already = set(a_ids); recomputed_b = {}; shortfalls = []
    for cat in srules['holdout_b']['categories']:
        cid = cat['id']; pats = cat.get('title_patterns', [])
        cand = []
        for rid, fr in frame_by_rid.items():
            if rid in already: continue
            fg = ft[rid]
            if cid == 'B1': ok = fg['ambiguous'] and not fg['strong']
            elif cid == 'B2': ok = bool(fg['designs'] & {'protocol', 'corrigendum', 'scoping_review', 'narrative_review', 'qualitative'}) or any(p in (fr['title'] or '').lower() for p in pats)
            elif cid == 'B3': ok = fg['clinical']
            elif cid == 'B4': ok = fg['safety']
            elif cid == 'B5': ok = rid in b5
            elif cid == 'B6': ok = len(fr.get('domains', [])) >= 2 or len(fg['designs']) >= 2
            else: ok = False
            if ok: cand.append(rid)
        cand.sort(); take = min(cat['quota'], len(cand))
        chosen = rng.sample(cand, take) if take > 0 else []
        if take < cat['quota']: shortfalls.append((cid, cat['quota'], take))
        for rid in chosen: recomputed_b[rid] = cid; already.add(rid)

    actual_b = {r['report_id']: r['category_id'] for r in B}
    checks['B_reselected_n'] = len(recomputed_b)
    checks['B_exact_reselection'] = (recomputed_b == actual_b)
    checks['B_shortfalls'] = shortfalls
    if recomputed_b != actual_b:
        errors.append('B report_id/category set differs from full RNG reselection')
    if shortfalls: errors.append('B shortfalls from full reselection')

    # Cross-check the selected 300 against their assigned rule via blinded form text.
    key_by_rid = {k['report_id']: k for k in key if k['set'] == 'B'}
    matched = 0; mismatched = []
    for r in B:
        rid = r['report_id']; k = key_by_rid.get(rid); bid = k['blind_id'] if k else None
        if not bid or bid not in form:
            mismatched.append((rid, 'no blinded form')); continue
        f = form[bid]; fr = frame_by_rid.get(rid)
        if fr is None:
            mismatched.append((rid, 'not in frame')); continue
        fg = flags_for(f['title']); cid = r['category_id']
        if cid == 'B1': ok = fg['ambiguous'] and not fg['strong']
        elif cid == 'B2': ok = bool(fg['designs'] & {'protocol', 'corrigendum', 'scoping_review', 'narrative_review', 'qualitative'}) or any(p in f['title'].lower() for p in b_rules['B2'].get('title_patterns', []))
        elif cid == 'B3': ok = fg['clinical']
        elif cid == 'B4': ok = fg['safety']
        elif cid == 'B5':
            lang = (f.get('language') or '').strip().lower()
            ok = len((f.get('abstract') or '').strip()) < 50 or (bool(lang) and not lang.startswith('eng'))
        elif cid == 'B6': ok = len(fr.get('domains', [])) >= 2 or len(fg['designs']) >= 2
        else: ok = False
        if ok: matched += 1
        else: mismatched.append((rid, cid))
    checks['B_rules_checked'] = len(B); checks['B_rules_matched'] = matched; checks['B_rule_mismatches'] = len(mismatched)
    if len(B) != 300 or len({r['report_id'] for r in B}) != 300: errors.append('B is not 300 unique rows')
    if matched != len(B): errors.append('B category rule mismatches: ' + str(mismatched[:5]))
    b_counts = dict(sorted(collections.Counter(r['category_id'] for r in B).items()))
    expected_b = {c['id']: c['quota'] for c in srules['holdout_b']['categories']}
    checks['B_category_counts'] = b_counts
    if b_counts != expected_b: errors.append('B category counts differ from quotas')
    checks['B_key_category_matches_sample'] = (set(key_by_rid) == set(actual_b) and
                                               all(key_by_rid[r]['category_id'] == c for r, c in actual_b.items()))
    if not checks['B_key_category_matches_sample']: errors.append('key B categories do not match B sample')

    # membership and exclusion checks
    b_ids = set(actual_b)
    checks['A_B_overlap'] = len(a_ids & b_ids)
    checks['A_exclusion_overlap'] = len(a_ids & exclusions)
    checks['B_exclusion_overlap'] = len(b_ids & exclusions)
    if checks['A_B_overlap'] or checks['A_exclusion_overlap'] or checks['B_exclusion_overlap']:
        errors.append('unexpected overlap among A/B/exclusions')
    key_a = {k['report_id'] for k in key if k['set'] == 'A'}
    key_b = {k['report_id'] for k in key if k['set'] == 'B'}
    checks['key_matches_A_and_B'] = (key_a == a_ids and key_b == b_ids)
    if key_a != a_ids or key_b != b_ids: errors.append('key report_ids do not match A/B sample files')

    result = dict(passed=not errors, errors=errors, checks=checks,
                  note='Independent local audit; no VERA decisions or predictions read. A and B are both reselected exactly from frame/seed/raw; B5 uses raw abstracts/language, not blind-form text. All 300 B are also checked against their assigned category using the blinded form.')
    out = pathlib.Path(a.out); out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(result, indent=2) + '\n', encoding='utf-8')
    print(json.dumps(result, indent=2))
    if errors: raise SystemExit(1)


if __name__ == '__main__':
    main()
