"""Render the final HOLDOUT evaluation result JSON as a Markdown report (no data access)."""
import argparse
import json
import pathlib


def _n(x, digits=4):
    if x is None: return '—'
    if isinstance(x, float): return f'{x:.{digits}f}'
    return str(x)


def _ci(metric, digits=4):
    return f"{_n(metric.get('estimate'), digits)} [{_n(metric.get('lower'), digits)}, {_n(metric.get('upper'), digits)}]"


def _raw_ci(pair):
    if not pair or len(pair) < 2: return '—'
    return f'[{_n(pair[0])}, {_n(pair[1])}]'


def render_markdown(r):
    A = r.get('A', {}); B = r.get('B', {}); gate = r.get('gate', {}); val = r.get('validation', {})
    L = []
    L.append('# HD-17.17C — final HOLDOUT evaluation')
    L.append('')
    L.append(f"Generated (UTC): {r.get('generated_utc', '—')}")
    L.append('')
    L.append('**Status: final evaluation result; not deployment authorization.** Classifier rules v0.3.0 / technical patch v0.3.1 are frozen. HOLDOUT-A is stratified weighted; HOLDOUT-B is reported separately and is not pooled. Gate definitions were approved by VERA before payload reveal (2026-12-30).')
    L.append('')
    L.append('## Overall gate')
    L.append('')
    L.append('| Criterion | Result | Detail |')
    L.append('|---|---|---|')
    gs = gate.get('advance_sensitivity', {}); gp = gate.get('exclude_precision', {}); gc = gate.get('critical_safety', {})
    L.append(f"| ADVANCE sensitivity | **{gs.get('status', '—')}** | point {_n(gs.get('point'))}; lower 95% {_n(gs.get('lower95'))}; threshold {_n(gs.get('threshold'))}; false exclusions {gs.get('false_exclusions', '—')} |")
    L.append(f"| EXCLUDE precision | **{gp.get('status', '—')}** | point {_n(gp.get('point'))}; lower 95% {_n(gp.get('lower95'))}; threshold {_n(gp.get('threshold'))}; denominator {gp.get('denominator', '—')} |")
    L.append(f"| Critical safety | **{gc.get('status', '—')}** | false exclusions {gc.get('false_exclusions', '—')} |")
    L.append(f"| **Overall** | **{gate.get('overall', '—')}** | |")
    L.append('')
    if gate.get('policy_note'):
        L.append(gate['policy_note'])
        L.append('')
    L.append('## HOLDOUT-A (n=%s; primary)' % A.get('n', '—'))
    L.append('')
    L.append('| Metric | Weighted estimate [95% CI] | Unweighted descriptive |')
    L.append('|---|---|---|')
    wa = A.get('weighted_accuracy', {}); ua = A.get('unweighted', {})
    L.append(f"| Accuracy | {_ci(wa)} | {_n(ua.get('accuracy'))} |")
    sens = A.get('advance_sensitivity', {}); us = ua.get('advance_sensitivity', {})
    L.append(f"| ADVANCE sensitivity | {_ci(sens)} | {_n(us.get('estimate'))}; Wilson {_raw_ci(us.get('wilson95'))} |")
    prec = A.get('exclude_precision', {}); up = ua.get('exclude_precision', {})
    L.append(f"| EXCLUDE precision | {_ci(prec)} | {_n(up.get('estimate'))}; Wilson {_raw_ci(up.get('wilson95'))} |")
    L.append('')
    L.append(f"False exclusions of gold-ADVANCE: **{A.get('false_exclusions_of_advance', {}).get('n', '—')}**; ids: {', '.join(A.get('false_exclusions_of_advance', {}).get('ids', [])) or 'none'}.")
    L.append('')
    L.append('### Confusion matrix (gold rows, predicted columns)')
    L.append('')
    conf = A.get('confusion', {})
    if conf:
        L.append('| gold \\ pred | include | uncertain | exclude | total |')
        L.append('|---|---:|---:|---:|---:|')
        for g in ('include', 'uncertain', 'exclude'):
            row = conf.get(g, {}); L.append(f"| {g} | {row.get('include', 0)} | {row.get('uncertain', 0)} | {row.get('exclude', 0)} | {sum(row.get(p, 0) for p in ('include', 'uncertain', 'exclude'))} |")
        L.append('')
    cs = A.get('critical_safety', {})
    L.append('### Critical safety (A)')
    L.append('')
    L.append(f"Operationalization: {cs.get('operationalization', '—')}")
    L.append('')
    L.append(f"Safety-signal records: {cs.get('safety_signal_n', '—')}; gold-ADVANCE subset: {cs.get('safety_signal_advance_n', '—')}; false exclusions: **{cs.get('false_exclusions_n', '—')}**; status: **{cs.get('status', '—')}**. Ids: {', '.join(cs.get('false_exclusion_ids', [])) or 'none'}.")
    L.append('')
    L.append('### Per-stratum A')
    L.append('')
    L.append('| stratum | n | N_h | accuracy | ADVANCE sensitivity | EXCLUDE precision | false excl. |')
    L.append('|---|---:|---:|---:|---:|---:|---:|')
    for h, v in (A.get('per_stratum') or {}).items():
        L.append(f"| {h} | {v.get('n', '—')} | {v.get('N', '—')} | {_n(v.get('accuracy'))} | {_n(v.get('advance_sensitivity'))} | {_n(v.get('exclude_precision'))} | {v.get('false_exclusion_of_advance', '—')} |")
    L.append('')
    L.append('## HOLDOUT-B (n=%s; separate stress sample, unweighted)' % B.get('n', '—'))
    L.append('')
    L.append(B.get('note', ''))
    L.append('')
    L.append('| Metric | Estimate | 95% Wilson CI |')
    L.append('|---|---:|---:|')
    bs = B.get('advance_sensitivity', {}); bp = B.get('exclude_precision', {})
    L.append(f"| ADVANCE sensitivity | {_n(bs.get('estimate'))} ({bs.get('numerator', '—')}/{bs.get('denominator', '—')}) | {_raw_ci(bs.get('wilson95'))} |")
    L.append(f"| EXCLUDE precision | {_n(bp.get('estimate'))} ({bp.get('numerator', '—')}/{bp.get('denominator', '—')}) | {_raw_ci(bp.get('wilson95'))} |")
    L.append(f"| Accuracy | {_n(B.get('accuracy'))} | — |")
    L.append('')
    L.append('### Per-category B')
    L.append('')
    L.append('| category_id | n | ADVANCE sensitivity | EXCLUDE precision | false excl. |')
    L.append('|---|---:|---:|---:|---:|')
    for cid, v in (B.get('by_category') or {}).items():
        L.append(f"| {cid} | {v.get('n', '—')} | {_n(v.get('advance_sensitivity'))} | {_n(v.get('exclude_precision'))} | {v.get('false_exclusions_of_advance', '—')} |")
    L.append('')
    b4 = B.get('b4_safety', {})
    L.append(f"B4 safety category: n={b4.get('n', '—')}; gold-ADVANCE={b4.get('advance_n', '—')}; false exclusions=**{b4.get('false_exclusions_n', '—')}**; status=**{b4.get('status', '—')}**.")
    L.append('')
    L.append('## Validation and provenance')
    L.append('')
    L.append(f"Decisions: {val.get('decisions', '—')}; predictions: {val.get('predictions', '—')}; format errors: {val.get('format_errors', '—')}; evidence errors: {val.get('evidence_errors', '—')}; auto-excluded: {val.get('auto_excluded', '—')}; key rows: {val.get('key_rows', '—')}; A/B sample rows: {val.get('a_sample_rows', '—')}/{val.get('b_sample_rows', '—')}.")
    L.append('')
    L.append('Source files and hashes:')
    for s in r.get('decision_sources', []):
        L.append(f"- decisions: `{s.get('path')}`; n={s.get('n')}; SHA256 `{s.get('sha256')}`")
    L.append(f"- classifier input SHA256: `{r.get('input_sha256', '—')}`")
    L.append(f"- predictions SHA256: `{r.get('predictions_sha256', '—')}`")
    rm = r.get('run_meta', {})
    L.append(f"- run-meta: classifier_version={rm.get('classifier_version', '—')}; n={rm.get('n', '—')}; decision_sha256=`{rm.get('decision_sha256', '—')}`; input hashes before==after: {rm.get('input_sha256_before') == rm.get('input_sha256_after')}")
    L.append('')
    if r.get('gate_alternatives'):
        L.append('Reference-only interval diagnostics (not the primary gate):')
        L.append('')
        for name, v in r['gate_alternatives'].items():
            if isinstance(v, dict) and 'overall' in v:
                L.append(f"- `{name}`: sensitivity={v.get('advance_sensitivity')}, precision={v.get('exclude_precision')}, overall={v.get('overall')}")
        L.append('')
    L.append('## Limits')
    L.append('')
    L.append(r.get('limits', '—'))
    L.append('')
    L.append('No thresholds, classifier rules, samples or labels were changed by this report.')
    return '\n'.join(L) + '\n'


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--result', required=True)
    ap.add_argument('--out', required=True)
    a = ap.parse_args()
    r = json.loads(pathlib.Path(a.result).read_text(encoding='utf-8'))
    out = pathlib.Path(a.out); out.write_text(render_markdown(r), encoding='utf-8')
    print('wrote', out)


if __name__ == '__main__':
    main()
