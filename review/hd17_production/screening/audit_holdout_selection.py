"""Independent technical audit of the frozen HOLDOUT selection (no VERA decisions).

- Recomputes HOLDOUT-A by seed from frame.json.gz and compares exact report_ids/weights.
- Checks all 300 HOLDOUT-B records against their assigned category rule using the blinded
  form text and the frozen rules; B5 flags use the blinded abstract/language.
- Checks set membership/exclusion overlap and quota counts.
This is an independent reimplementation, not a call to sampling_script.draw_a/draw_b.
"""
import argparse
import collections
import csv
import gzip
import json
import pathlib
import random

D = ['PHY', 'INT', 'PSY', 'MOR', 'CH', 'MET']
DESIGNS = ('protocol', 'corrigendum', 'scoping_review', 'narrative_review', 'qualitative',
           'systematic_review', 'validation', 'rct', 'nrct', 'observational')


def read_rows(p):
    with open(p, encoding='utf-8', newline='') as f:
        return list(csv.DictReader(f))


def title_flags(title, rules):
    tl = (title or '').lower()
    amb = {t for lst in rules.get('ambiguous_terms', {}).values() for t in lst}
    strong = {t for lst in rules.get('strong_terms', {}).values() for t in lst}
    pt = rules.get('design_patterns', {})
    designs = set()
    for d in DESIGNS:
        if any(p in tl for p in pt.get(d, [])): designs.add(d)
    return dict(ambiguous=any(t in tl for t in amb), strong=any(t in tl for t in strong), designs=designs,
                clinical=any(p in tl for p in rules.get('clinical_terms', [])),
                safety=any(p in tl for p in rules.get('safety_terms', [])))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default=str(pathlib.Path(__file__).resolve().parent / 'holdout_eval' / 'HOLDOUT_SELECTION_AUDIT.json'))
    a = ap.parse_args()
    here = pathlib.Path(__file__).resolve().parent
    hold = here / 'holdout'
    frame = json.loads(gzip.decompress((hold / 'frame.json.gz').read_bytes()))
    rules = json.load(open(here / 'rules_v0_3.json', encoding='utf-8'))
    srules = json.load(open(here / 'sampling_rules.json', encoding='utf-8'))
    A = read_rows(hold / 'HOLDOUT_A_sample.csv')
    B = read_rows(hold / 'HOLDOUT_B_sample.csv')
    key = read_rows(hold / 'HOLDOUT_blind_key.csv')
    form = {r['blind_id']: r for r in read_rows(hold / 'HOLDOUT_blind_form.csv')}
    exclusions = {r['report_id'] for r in read_rows(hold / 'sampling_exclusions.csv')}
    errors = []
    checks = {}

    # exact HOLDOUT-A recomputation
    rng = random.Random(srules['seed'])
    by_stratum = collections.defaultdict(list)
    for r in frame: by_stratum[r['stratum']].append(r['report_id'])
    recomputed = {}
    for dom in sorted(srules['holdout_a']['domain_quotas']):
        q = srules['holdout_a']['domain_quotas'][dom]
        pool = sorted(by_stratum.get(dom, []))
        take = min(q, len(pool))
        for rid in rng.sample(pool, take): recomputed[rid] = dom
    a_ids = {r['report_id'] for r in A}
    checks['A_reselected_n'] = len(recomputed)
    checks['A_ids_exact_match'] = (a_ids == set(recomputed))
    if a_ids != set(recomputed): errors.append('A report_id set differs from seed-reselection')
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

    # B category membership against the blinded text and frozen rules
    b_rules = {c['id']: c for c in srules['holdout_b']['categories']}
    matched = 0; mismatched = []
    for r in B:
        bid = next((k['blind_id'] for k in key if k['report_id'] == r['report_id'] and k['set'] == 'B'), None)
        if bid is None or bid not in form:
            mismatched.append((r['report_id'], 'no blinded form')); continue
        f = form[bid]; fr = next((x for x in frame if x['report_id'] == r['report_id']), None)
        if fr is None:
            mismatched.append((r['report_id'], 'not in frame')); continue
        fg = title_flags(f['title'], rules)
        cid = r['category_id']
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
        else: mismatched.append((r['report_id'], cid))
    checks['B_rules_checked'] = len(B); checks['B_rules_matched'] = matched; checks['B_rule_mismatches'] = len(mismatched)
    if len(B) != 300 or len({r['report_id'] for r in B}) != 300: errors.append('B is not 300 unique rows')
    if matched != len(B): errors.append('B category rule mismatches: ' + str(mismatched[:5]))
    b_counts = dict(sorted(collections.Counter(r['category_id'] for r in B).items()))
    expected_b = {c['id']: c['quota'] for c in srules['holdout_b']['categories']}
    checks['B_category_counts'] = b_counts
    if b_counts != expected_b: errors.append('B category counts differ from quotas')

    # membership and exclusion checks
    b_ids = {r['report_id'] for r in B}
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
                  note='Independent local audit; no VERA decisions read. B exact RNG reselection is not re-run here; all selected B records are checked against their category rule. A is reselected exactly from frame/seed.')
    out = pathlib.Path(a.out); out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(result, indent=2) + '\n', encoding='utf-8')
    print(json.dumps(result, indent=2))
    if errors: raise SystemExit(1)


if __name__ == '__main__':
    main()
