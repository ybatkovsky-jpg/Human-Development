"""HD-17.17C final HOLDOUT evaluation (Lev, technical; no rule tuning; gate definitions VERA-approved 2026-12-30).

REFUSES to evaluate until exactly 900 complete, valid VERA blinded decisions exist.
Uses classifier predictions produced under the hash-only prediction commitment and the
pre-specified weighted methods in holdout_stats.py. Gate/critical-safety definitions were
approved by VERA on 2026-12-30 before payload reveal; thresholds are the frozen ones
(ADVANCE sensitivity lower 95% bound >= 0.98; EXCLUDE precision lower 95% bound >= 0.95
with adequacy, else INSUFFICIENT_EVIDENCE; zero false exclusions).
"""
import argparse
import collections
import csv
import datetime
import hashlib
import json
import pathlib
import re

import evaluator_lib as E
import holdout_stats as H

HERE = pathlib.Path(__file__).resolve().parent
ADVANCE = {'include', 'uncertain'}
DECISIONS = ('include', 'uncertain', 'exclude')
SENS_THRESHOLD = 0.98
PREC_THRESHOLD = 0.95
EVIDENCE_RE = re.compile(r'^(title|abstract)\[(\d+):(\d+)\]\s+"(.*)"$')


def sha256_file(p):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        for chunk in iter(lambda: f.read(1 << 20), b''):
            h.update(chunk)
    return h.hexdigest()


def read_rows(p):
    with open(p, encoding='utf-8', newline='') as f:
        return list(csv.DictReader(f))


def term_re(term):
    return re.compile(r'(?<![a-z0-9])' + re.escape(term.lower()) + r'(?![a-z0-9])')


def safety_signal(title, abstract, safety_terms):
    text = (E.strip_html(title or '') + ' ' + E.strip_html(abstract or '')).lower()
    return any(term_re(t).search(text) for t in safety_terms)


def merge_decision_files(paths):
    """Merge checkpoint/final decision CSVs; duplicate identical rows allowed, conflicts rejected."""
    merged = {}
    sources = []
    errors = []
    for p in paths:
        path = pathlib.Path(p)
        if not path.exists():
            errors.append('missing decision file ' + str(path)); continue
        rows = read_rows(path)
        sources.append(dict(path=str(path), n=len(rows), sha256=sha256_file(path)))
        for r in rows:
            bid = r.get('blind_id', '')
            if bid in merged:
                if merged[bid] != r:
                    errors.append('conflicting duplicate blind_id ' + bid)
            else:
                merged[bid] = r
    return merged, sources, errors


def audit_decisions(rows_by_id, form_by_id, allowed_codes, expected_ids=None):
    errors = []
    expected = expected_ids or {f'BLD-{i:04}' for i in range(1, 901)}
    if set(rows_by_id) != expected:
        errors.append('decision blind_id set is not exactly BLD-0001..BLD-0900')
    for bid in sorted(rows_by_id):
        r = rows_by_id[bid]
        if bid not in form_by_id:
            errors.append(f'{bid}: not in blinded form'); continue
        dec = r.get('decision', '').strip()
        code = r.get('reason_code', '').strip()
        if dec not in DECISIONS: errors.append(f'{bid}: invalid decision {dec!r}')
        if code not in allowed_codes: errors.append(f'{bid}: reason_code not in gold v2.1 taxonomy {code!r}')
        if (dec == 'include' and not code.startswith('INC_')) or (dec == 'exclude' and not code.startswith('EXC_')) or (dec == 'uncertain' and not code.startswith('UNC_')):
            errors.append(f'{bid}: decision/code prefix mismatch')
        for k in ('decision', 'reason_code', 'evidence_locator', 'notes', 'assessor', 'date'):
            if not (r.get(k) or '').strip(): errors.append(f'{bid}: blank {k}')
        m = EVIDENCE_RE.match(r.get('evidence_locator', ''))
        if not m:
            errors.append(f'{bid}: malformed evidence_locator'); continue
        field, s, e, q = m.group(1), int(m.group(2)), int(m.group(3)), m.group(4)
        text = form_by_id[bid].get(field, '')
        if not (0 <= s <= e <= len(text)) or text[s:e] != q:
            errors.append(f'{bid}: evidence span does not equal source field')
    return errors


def validate_predictions(input_rows, prediction_path, rules):
    header, rows, width_errors = E.read_csv_rows(prediction_path)
    required = ['sample_id', 'domain', 'decision_pred', 'reason_code_pred', 'design_pred', 'track_pred',
                'population_pred', 'evidence_field', 'evidence_start', 'evidence_end', 'evidence_quote',
                'relevance_evidence_field', 'relevance_evidence_start', 'relevance_evidence_end',
                'relevance_evidence_quote', 'rule_ids', 'elapsed_ms', 'excluded_from_dataset']
    allowed = set(rules['code_by_design'].values()) | set(rules['uncertain_code_by_design'].values()) | {
        rules['safety_code'], rules['clinical_code'], rules['unknown_code'], rules['mixed_population_code'],
        'EXC_NONHUMAN', 'UNC_RELEVANCE'}
    fmt = list(width_errors) + E.validate_predictions(header, rows, required, allowed_reasons=allowed)
    preds = [dict(zip(header, r)) for r in rows if len(r) == len(header)]
    ev = E.verify_evidence_spans(input_rows, preds)
    return preds, fmt, ev


def validate_key_and_samples(key_rows, a_rows, b_rows):
    errs = []
    expected = {f'BLD-{i:04}' for i in range(1, 901)}
    if len(key_rows) != 900: errs.append(f'key rows {len(key_rows)} != 900')
    if set(k.get('blind_id') for k in key_rows) != expected: errs.append('key blind_id set is not BLD-0001..BLD-0900')
    if len(set(k.get('report_id') for k in key_rows)) != 900: errs.append('key report_id values are not 900 unique')
    if sum(1 for k in key_rows if k.get('set') == 'A') != 600: errs.append('key set A count != 600')
    if sum(1 for k in key_rows if k.get('set') == 'B') != 300: errs.append('key set B count != 300')
    if len(a_rows) != 600 or len(set(r.get('report_id') for r in a_rows)) != 600: errs.append('A sample is not 600 unique rows')
    if len(b_rows) != 300 or len(set(r.get('report_id') for r in b_rows)) != 300: errs.append('B sample is not 300 unique rows')
    kA = {k.get('report_id') for k in key_rows if k.get('set') == 'A'}
    kB = {k.get('report_id') for k in key_rows if k.get('set') == 'B'}
    if {r.get('report_id') for r in a_rows} != kA: errs.append('A sample report_ids differ from key A')
    if {r.get('report_id') for r in b_rows} != kB: errs.append('B sample report_ids differ from key B')
    if kA & kB: errs.append('key A/B report_id sets overlap')
    return errs


def weighted_ratio_and_raw(rows, usable, stratum_sizes):
    """rows: list of dicts with stratum; usable(row)->bool; returns weighted + raw."""
    by = collections.defaultdict(list)
    for r in rows: by[r['stratum']].append(r)
    strata = []
    ksum = 0; asum = 0
    for h in sorted(stratum_sizes):
        n = len(by.get(h, []))
        if n == 0: continue
        a = sum(1 for r in by[h] if usable(r))
        k = sum(1 for r in by[h] if usable(r) and r['correct'])
        strata.append(dict(k=k, a=a, n=n, N=stratum_sizes[h]))
        ksum += k; asum += a
    w = H.stratified_ratio_ci(strata)
    w['denominator'] = asum
    w['numerator'] = ksum
    w['raw_estimate'] = None if asum == 0 else round(ksum / asum, 6)
    w['raw_wilson95'] = H.wilson_float(ksum, asum) if asum else [None, None]
    return w


def compute_A(rows, stratum_sizes, safety_terms):
    by = collections.defaultdict(list)
    for r in rows: by[r['stratum']].append(r)
    strata = sorted(stratum_sizes)
    ns = [len(by.get(h, [])) for h in strata]
    Ns = [stratum_sizes[h] for h in strata]
    acc_k = [sum(1 for r in by.get(h, []) if r['gold'] == r['pred']) for h in strata]
    accuracy = H.stratified_proportion_ci(acc_k, ns, Ns)

    def preds_exclude(r): return r['pred'] == 'exclude'
    def gold_exclude(r): return r['gold'] == 'exclude'
    def gold_advance(r): return r['gold'] in ADVANCE
    def advance_retained(r): return r['gold'] in ADVANCE and r['pred'] in ADVANCE

    # numerator: gold-ADVANCE retained (pred include/uncertain); denominator: gold-ADVANCE
    for r in rows:
        r['correct'] = (r['gold'] in ADVANCE and r['pred'] in ADVANCE)
    sens = weighted_ratio_and_raw(rows, gold_advance, stratum_sizes)
    for r in rows:
        r['correct'] = (r['pred'] == 'exclude' and r['gold'] == 'exclude')
    prec = weighted_ratio_and_raw(rows, preds_exclude, stratum_sizes)

    conf = {g: {p: 0 for p in DECISIONS} for g in DECISIONS}
    for r in rows: conf[r['gold']][r['pred']] += 1
    per_stratum = {}
    for h in strata:
        rr = by.get(h, [])
        c = {g: {p: 0 for p in DECISIONS} for g in DECISIONS}
        for r in rr: c[r['gold']][r['pred']] += 1
        den_s = sum(1 for r in rr if r['gold'] in ADVANCE)
        k_s = sum(1 for r in rr if r['gold'] in ADVANCE and r['pred'] in ADVANCE)
        den_p = sum(1 for r in rr if r['pred'] == 'exclude')
        k_p = sum(1 for r in rr if r['pred'] == 'exclude' and r['gold'] == 'exclude')
        per_stratum[h] = dict(n=len(rr), N=stratum_sizes[h], confusion=c,
                              accuracy=None if not rr else round(sum(1 for r in rr if r['gold'] == r['pred']) / len(rr), 6),
                              advance_denominator=den_s, advance_retained=k_s,
                              advance_sensitivity=None if den_s == 0 else round(k_s / den_s, 6),
                              predicted_exclude=den_p, exclude_correct=k_p,
                              exclude_precision=None if den_p == 0 else round(k_p / den_p, 6),
                              false_exclusion_of_advance=sum(1 for r in rr if r['gold'] in ADVANCE and r['pred'] == 'exclude'))

    false_adv = sorted(r['blind_id'] for r in rows if r['gold'] in ADVANCE and r['pred'] == 'exclude')
    safety_rows = [r for r in rows if safety_signal(r.get('title'), r.get('abstract'), safety_terms)]
    safety_adv = [r for r in safety_rows if r['gold'] in ADVANCE]
    safety_false = sorted(r['blind_id'] for r in safety_adv if r['pred'] == 'exclude')
    return dict(
        n=len(rows),
        weighted_accuracy=accuracy,
        confusion=conf,
        advance_sensitivity=sens,
        exclude_precision=prec,
        false_exclusions_of_advance=dict(n=len(false_adv), ids=false_adv),
        per_stratum=per_stratum,
        critical_safety=dict(
            operationalization='VERA-APPROVED 2026-12-30: gold-ADVANCE records whose title/abstract matches any safety_terms in rules_v0_3.json',
            safety_signal_n=len(safety_rows), safety_signal_advance_n=len(safety_adv),
            false_exclusions_n=len(safety_false), false_exclusion_ids=safety_false,
            status='FAIL' if safety_false else ('PASS' if safety_adv else 'NOT_APPLICABLE')),
        unweighted=dict(
            accuracy=None if not rows else round(sum(1 for r in rows if r['gold'] == r['pred']) / len(rows), 6),
            advance_sensitivity=dict(numerator=sens['numerator'], denominator=sens['denominator'],
                                     estimate=sens['raw_estimate'], wilson95=sens['raw_wilson95']),
            exclude_precision=dict(numerator=prec['numerator'], denominator=prec['denominator'],
                                   estimate=prec['raw_estimate'], wilson95=prec['raw_wilson95']))
    )


def compute_B(rows, safety_terms):
    conf = {g: {p: 0 for p in DECISIONS} for g in DECISIONS}
    for r in rows: conf[r['gold']][r['pred']] += 1
    n = len(rows)
    adv_den = sum(1 for r in rows if r['gold'] in ADVANCE)
    adv_k = sum(1 for r in rows if r['gold'] in ADVANCE and r['pred'] in ADVANCE)
    ex_den = sum(1 for r in rows if r['pred'] == 'exclude')
    ex_k = sum(1 for r in rows if r['pred'] == 'exclude' and r['gold'] == 'exclude')
    false_adv = sorted(r['blind_id'] for r in rows if r['gold'] in ADVANCE and r['pred'] == 'exclude')
    by_cat = {}
    for cat in sorted(set(r['category_id'] for r in rows)):
        rr = [r for r in rows if r['category_id'] == cat]
        c = {g: {p: 0 for p in DECISIONS} for g in DECISIONS}
        for r in rr: c[r['gold']][r['pred']] += 1
        a_den = sum(1 for r in rr if r['gold'] in ADVANCE); a_k = sum(1 for r in rr if r['gold'] in ADVANCE and r['pred'] in ADVANCE)
        p_den = sum(1 for r in rr if r['pred'] == 'exclude'); p_k = sum(1 for r in rr if r['pred'] == 'exclude' and r['gold'] == 'exclude')
        by_cat[cat] = dict(n=len(rr), confusion=c,
                           advance_sensitivity=None if a_den == 0 else round(a_k / a_den, 6),
                           exclude_precision=None if p_den == 0 else round(p_k / p_den, 6),
                           false_exclusions_of_advance=sum(1 for r in rr if r['gold'] in ADVANCE and r['pred'] == 'exclude'))
    b4 = [r for r in rows if r['category_id'] == 'B4']
    b4_adv = [r for r in b4 if r['gold'] in ADVANCE]
    b4_false = sorted(r['blind_id'] for r in b4_adv if r['pred'] == 'exclude')
    return dict(
        n=n, note='HOLDOUT-B is a quota stress sample; reported separately, unweighted, not pooled with A and not used for the admission thresholds.',
        confusion=conf,
        accuracy=None if n == 0 else round(sum(1 for r in rows if r['gold'] == r['pred']) / n, 6),
        advance_sensitivity=dict(numerator=adv_k, denominator=adv_den, estimate=None if adv_den == 0 else round(adv_k / adv_den, 6), wilson95=H.wilson_float(adv_k, adv_den) if adv_den else [None, None]),
        exclude_precision=dict(numerator=ex_k, denominator=ex_den, estimate=None if ex_den == 0 else round(ex_k / ex_den, 6), wilson95=H.wilson_float(ex_k, ex_den) if ex_den else [None, None]),
        false_exclusions_of_advance=dict(n=len(false_adv), ids=false_adv),
        by_category=by_cat,
        b4_safety=dict(n=len(b4), advance_n=len(b4_adv), false_exclusions_n=len(b4_false), false_exclusion_ids=b4_false,
                       status='FAIL' if b4_false else ('PASS' if b4_adv else 'NOT_APPLICABLE')),
    )


def precision_status(metric):
    est = metric.get('estimate'); lower = metric.get('lower')
    if est is None: return 'INSUFFICIENT_EVIDENCE'
    if est < PREC_THRESHOLD: return 'FAIL'
    if lower is not None and lower >= PREC_THRESHOLD: return 'PASS'
    return 'INSUFFICIENT_EVIDENCE'


def _combine_statuses(s_status, p_status, safety_status):
    statuses = [s_status, p_status] + ([safety_status] if safety_status != 'NOT_APPLICABLE' else [])
    if 'FAIL' in statuses: return 'FAIL'
    if 'INSUFFICIENT_EVIDENCE' in statuses: return 'INSUFFICIENT_EVIDENCE'
    return 'PASS'


def weighted_sensitivity_status(a):
    """VERA clarification 2026-12-30: separate insufficient precision from classifier error.

    Any false exclusion of gold-ADVANCE is FAIL. With zero false exclusions, a point
    estimate below 0.98 is FAIL; a point at/above 0.98 with lower bound below 0.98 is
    INSUFFICIENT_EVIDENCE (not PASS and not FAIL); lower bound at/above 0.98 is PASS.
    """
    ws = a['advance_sensitivity']
    if ws.get('denominator', 0) == 0: return 'INSUFFICIENT_EVIDENCE'
    if a['false_exclusions_of_advance']['n'] > 0: return 'FAIL'
    est = ws.get('estimate')
    if est is None: return 'INSUFFICIENT_EVIDENCE'
    if est < SENS_THRESHOLD: return 'FAIL'
    if ws.get('lower') is not None and ws['lower'] >= SENS_THRESHOLD: return 'PASS'
    return 'INSUFFICIENT_EVIDENCE'


def unweighted_sensitivity_status(a):
    u = a['advance_sensitivity']['unweighted'] if 'unweighted' in a['advance_sensitivity'] else a.get('unweighted', {}).get('advance_sensitivity', {})
    den = u.get('denominator', 0)
    if den == 0: return 'INSUFFICIENT_EVIDENCE'
    lower = u.get('wilson95', [None, None])[0]
    return 'PASS' if lower is not None and lower >= SENS_THRESHOLD and a['false_exclusions_of_advance']['n'] == 0 else 'FAIL'


def unweighted_precision_status(a):
    u = a['exclude_precision']['unweighted'] if 'unweighted' in a['exclude_precision'] else a.get('unweighted', {}).get('exclude_precision', {})
    return precision_status(dict(estimate=u.get('estimate'), lower=(u.get('wilson95') or [None, None])[0]))


def gate_alternatives(a):
    """Report all pre-specified-interval readings without choosing the final reading."""
    ws = a['advance_sensitivity']
    sv_w = weighted_sensitivity_status(a)
    pv_w = precision_status(a['exclude_precision'])
    sv_u = unweighted_sensitivity_status(a)
    pv_u = unweighted_precision_status(a)
    safety = a['critical_safety']['status']
    return dict(
        note='Reference-only diagnostic readings; the primary gate uses the VERA-APPROVED 2026-12-30 weighted design-aware point/lower semantics. Unweighted Wilson is diagnostic only and has no admission authority.',
        weighted_sensitivity_weighted_precision=dict(advance_sensitivity=sv_w, exclude_precision=pv_w, critical_safety=safety, overall=_combine_statuses(sv_w, pv_w, safety)),
        unweighted_sensitivity_unweighted_precision=dict(advance_sensitivity=sv_u, exclude_precision=pv_u, critical_safety=safety, overall=_combine_statuses(sv_u, pv_u, safety)),
        unweighted_sensitivity_weighted_precision=dict(advance_sensitivity=sv_u, exclude_precision=pv_w, critical_safety=safety, overall=_combine_statuses(sv_u, pv_w, safety)),
    )


def overall_gate(a):
    sv = a['advance_sensitivity']; pv = a['exclude_precision']
    s_status = weighted_sensitivity_status(a)
    p_status = precision_status(pv)
    safety_status = a['critical_safety']['status']
    overall = _combine_statuses(s_status, p_status, safety_status)
    return dict(
        advance_sensitivity=dict(status=s_status, point=sv.get('estimate'), lower95=sv.get('lower'), threshold=SENS_THRESHOLD, false_exclusions=a['false_exclusions_of_advance']['n']),
        exclude_precision=dict(status=p_status, point=pv.get('estimate'), lower95=pv.get('lower'), threshold=PREC_THRESHOLD, denominator=pv.get('denominator')),
        critical_safety=dict(status=safety_status, false_exclusions=a['critical_safety']['false_exclusions_n']),
        overall=overall,
        policy_note='VERA-APPROVED 2026-12-30 (before payload reveal; sensitivity clarified after attainability finding): any false exclusion of gold-ADVANCE is FAIL; with zero false exclusions, sensitivity point<0.98 is FAIL, point>=0.98 with lower<0.98 is INSUFFICIENT_EVIDENCE, point>=0.98 with lower>=0.98 is PASS. Critical safety false exclusions zero; precision point/lower>=0.95 is PASS, point>=0.95/lower<0.95 is INSUFFICIENT_EVIDENCE, point<0.95 FAIL.'
    )


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--input', required=True)
    ap.add_argument('--predictions', required=True)
    ap.add_argument('--run-meta', default='')
    ap.add_argument('--decisions', nargs='+', required=True)
    ap.add_argument('--key', default=str(HERE / 'holdout' / 'HOLDOUT_blind_key.csv'))
    ap.add_argument('--form', default=str(HERE / 'holdout' / 'HOLDOUT_blind_form.csv'))
    ap.add_argument('--a-sample', default=str(HERE / 'holdout' / 'HOLDOUT_A_sample.csv'))
    ap.add_argument('--b-sample', default=str(HERE / 'holdout' / 'HOLDOUT_B_sample.csv'))
    ap.add_argument('--manifest', default=str(HERE / 'holdout' / 'sampling_frame_manifest.json'))
    ap.add_argument('--rules', default=str(HERE / 'rules_v0_3.json'))
    ap.add_argument('--gold', default=str(HERE / 'calibration_gold_v2.1.csv'))
    ap.add_argument('--out', required=True)
    a = ap.parse_args()
    out = pathlib.Path(a.out); out.parent.mkdir(parents=True, exist_ok=True)

    key = read_rows(a.key); form = {r['blind_id']: r for r in read_rows(a.form)}
    dec, sources, merge_errs = merge_decision_files(a.decisions)
    gold = read_rows(a.gold)
    allowed_human = {r['reason_code_v21'] for r in gold}
    d_errs = audit_decisions(dec, form, allowed_human)
    errors = merge_errs + d_errs
    if errors:
        raise SystemExit('DECISION AUDIT FAILED (evaluation blocked): ' + '; '.join(errors[:20]))
    if len(dec) != 900:
        raise SystemExit(f'INCOMPLETE: {len(dec)}/900 decisions; evaluation refused')

    rules = json.load(open(a.rules, encoding='utf-8'))
    input_rows = read_rows(a.input)
    input_by = {r['sample_id']: r for r in input_rows}
    if len(input_rows) != 900 or len(input_by) != 900:
        raise SystemExit('classifier input is not 900 unique sample rows')
    preds, fmt_errs, ev_errs = validate_predictions(input_rows, a.predictions, rules)
    if fmt_errs or ev_errs:
        raise SystemExit('PREDICTION VALIDATION FAILED: ' + '; '.join((fmt_errs + ev_errs)[:20]))
    p_by = {p['sample_id']: p for p in preds}
    if len(preds) != 900 or len(p_by) != 900:
        raise SystemExit('prediction rows/IDs not 900 unique')
    auto_excluded = sum(1 for p in preds if p.get('excluded_from_dataset', '').strip().lower() == 'true')
    if auto_excluded:
        raise SystemExit(f'PREDICTION VALIDATION FAILED: {auto_excluded} auto-excluded records')

    A_samp_rows = read_rows(a.a_sample)
    B_samp_rows = read_rows(a.b_sample)
    key_errs = validate_key_and_samples(key, A_samp_rows, B_samp_rows)
    if key_errs:
        raise SystemExit('KEY/SAMPLE VALIDATION FAILED: ' + '; '.join(key_errs))
    A_samp = {r['report_id']: r for r in A_samp_rows}
    B_samp = {r['report_id']: r for r in B_samp_rows}
    manifest = json.load(open(a.manifest, encoding='utf-8'))
    A_rows = []; B_rows = []
    for k in key:
        bid = k['blind_id']; rid = k['report_id']
        if bid not in dec or bid not in p_by:
            raise SystemExit('missing decision/prediction for ' + bid)
        p = p_by[bid]
        base = dict(blind_id=bid, report_id=rid, title=p.get('title', ''), abstract=p.get('abstract', ''),
                    gold=dec[bid]['decision'].strip(), pred=p['decision_pred'].strip(),
                    gold_code=dec[bid]['reason_code'].strip(), pred_code=p['reason_code_pred'].strip())
        # Titles/abstracts for safety term matching come from the classifier input, not predictions.
        inp = input_by.get(bid)
        if inp is None: raise SystemExit('missing classifier input for ' + bid)
        base['title'] = inp.get('title', ''); base['abstract'] = inp.get('abstract', '')
        if k['set'] == 'A':
            if rid not in A_samp: raise SystemExit('A sample missing report ' + rid)
            base['stratum'] = A_samp[rid]['stratum']; base['set'] = 'A'
            A_rows.append(base)
        elif k['set'] == 'B':
            if rid not in B_samp: raise SystemExit('B sample missing report ' + rid)
            base['category'] = B_samp[rid]['category']; base['category_id'] = B_samp[rid]['category_id']; base['set'] = 'B'
            B_rows.append(base)
        else:
            raise SystemExit('bad set for ' + bid)
    if len(A_rows) != 600 or len(B_rows) != 300:
        raise SystemExit(f'wrong counts A={len(A_rows)} B={len(B_rows)}')

    safety_terms = rules.get('safety_terms', [])
    A = compute_A(A_rows, manifest['stratum_sizes'], safety_terms)
    B = compute_B(B_rows, safety_terms)
    gate = overall_gate(A)
    result = dict(
        protocol='HD-17.17C final HOLDOUT evaluation',
        generated_utc=datetime.datetime.now(datetime.timezone.utc).isoformat(),
        notes=['Frozen classifier v0.3.1; rules v0.3.0; no rule changes.', 'HOLDOUT-A is stratified/weighted; HOLDOUT-B is a separate quota stress sample and is not pooled.', 'Decision audit passed for 900/900; prediction validation passed; evaluation is unblinded at this stage.'],
        input_sha256=sha256_file(a.input), predictions_sha256=sha256_file(a.predictions),
        decision_sources=sources, decisions_sha256=';'.join(s['sha256'] for s in sources),
        thresholds=dict(advance_sensitivity_lower95=SENS_THRESHOLD, exclude_precision_lower95=PREC_THRESHOLD, false_exclusions_advance=0, critical_safety_false_exclusions=0),
        validation=dict(decisions=900, predictions=900, auto_excluded=auto_excluded,
                        format_errors=len(fmt_errs), evidence_errors=len(ev_errs),
                        key_rows=len(key), a_sample_rows=len(A_samp_rows), b_sample_rows=len(B_samp_rows),
                        decision_audit='PASS', prediction_audit='PASS'),
        gate=gate, gate_alternatives=gate_alternatives(A), A=A, B=B,
        limits='Single AI assessor (VERA) also produced calibration gold; no independent credentialed human review; title/abstract screening only; HD-16 OPEN; acceptance 0/39; doses D; mass classification and auto-exclusion HOLD.'
    )
    if a.run_meta:
        try:
            rm = json.load(open(a.run_meta, encoding='utf-8'))
            result['run_meta'] = dict(classifier_version=rm.get('classifier_version'), n=rm.get('n'), decision_sha256=rm.get('decision_sha256'), input_sha256_before=rm.get('input_sha256_before'), input_sha256_after=rm.get('input_sha256_after'))
        except Exception as e:
            result['run_meta_error'] = str(e)
    out.write_text(json.dumps(result, indent=2) + '\n', encoding='utf-8')
    print(json.dumps({k: gate[k] for k in ('advance_sensitivity','exclude_precision','critical_safety','overall')}, indent=2))


if __name__ == '__main__':
    main()
