"""HD-17.16A — deterministic rule-based screening classifier v0 (Lev, technical).
Input: calibration_sample.csv (title, abstract, domain, sample_id, ...), rules_v0.json.
Output: predictions_v0.csv (preliminary suggestions; no automatic exclusion; canonical set untouched).
No gold labels or notes are read as features.
"""
import argparse, csv, hashlib, html, json, re, time, pathlib

HERE = pathlib.Path(__file__).resolve().parent
DESIGN_ORDER = ['corrigendum', 'protocol', 'systematic_review', 'validation', 'rct', 'nrct', 'observational', 'narrative_review']
ELIGIBLE = ['systematic_review', 'rct', 'nrct', 'observational', 'validation']

def strip_html(s):
    s = s or ''
    s = re.sub(r'<[^>]+>', ' ', s)
    s = html.unescape(s)
    return re.sub(r'\s+', ' ', s).strip()

def compile_terms(terms):
    return [(t, re.compile(r'(?<![a-z0-9])' + re.escape(t.lower()) + r'(?![a-z0-9])')) for t in terms]

def hits(compiled, text):
    return [t for t, rx in compiled if rx.search(text)]

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--input', default=str(HERE / 'calibration_sample.csv'))
    ap.add_argument('--rules', default=str(HERE / 'rules_v0.json'))
    ap.add_argument('--out', default=str(HERE / 'classifier_v0' / 'predictions_v0.csv'))
    a = ap.parse_args()
    rules = json.load(open(a.rules, encoding='utf-8'))
    outdir = pathlib.Path(a.out).parent; outdir.mkdir(parents=True, exist_ok=True)
    rows = list(csv.DictReader(open(a.input, encoding='utf-8')))
    design_rx = {k: [p.lower() for p in v] for k, v in rules['design_patterns'].items()}
    nonhuman = compile_terms(rules['nonhuman_terms']); human = compile_terms(rules['human_terms'])
    dom_terms = {d: compile_terms(v) for d, v in rules['domain_relevance_terms'].items()}
    code_by_design = rules['code_by_design']; unc_by_design = rules['uncertain_code_by_design']
    out = []; t_total0 = time.perf_counter(); decision_lines = []
    for r in sorted(rows, key=lambda x: x['sample_id']):
        t0 = time.perf_counter()
        sid = r['sample_id']; dom = r['domain']
        title = strip_html(r.get('title', '')); abstract = strip_html(r.get('abstract', ''))
        tl = title.lower(); xl = (title + ' ' + abstract).lower()
        # design (report-level)
        design = 'none'; evidence = ''; rule_ids = []
        for d in DESIGN_ORDER:
            pats = design_rx.get(d, [])
            hit = next((p for p in pats if p in tl), None)
            if hit is None and d not in ('corrigendum', 'protocol', 'narrative_review'):
                hit = next((p for p in pats if p in xl), None)
            if hit is not None:
                design = d; evidence = f'title/abstract: "{hit}"'; rule_ids.append('DESIGN:' + d)
                break
        nh = hits(nonhuman, xl); hu = hits(human, xl)
        nonhuman_evidence = ('nonhuman: ' + ','.join(nh[:3])) if nh else ''
        rel_terms = dom_terms.get(dom, [])
        rel = hits(rel_terms, xl)
        rel_hits = len(rel)
        min_rel = rules['thresholds'].get('min_relevance_hits', 1)
        is_nonhuman = (len(nh) >= 1 and len(hu) == 0)
        if design == 'corrigendum':
            decision, code = 'uncertain', unc_by_design.get('corrigendum', 'UNC_CORRIGENDUM')
        elif is_nonhuman:
            decision, code = 'exclude', 'EXC_NONHUMAN'; evidence = nonhuman_evidence; rule_ids.append('POP:nonhuman')
        elif design == 'protocol':
            decision, code = 'uncertain', unc_by_design.get('protocol', 'UNC_PROTOCOL')
        elif design in ELIGIBLE:
            if rel_hits >= min_rel:
                decision = 'include'; code = code_by_design[design]
                evidence = (evidence + ' | ' if evidence else '') + 'relevant: ' + ','.join(rel[:4]); rule_ids.append('REL:' + dom)
            else:
                decision = 'uncertain'; code = 'UNC_RELEVANCE'
                evidence = (evidence + ' | ' if evidence else '') + 'no domain relevance terms matched'
        else:
            decision = 'uncertain'; code = unc_by_design.get(design, 'UNC_DESIGN')
            rule_ids.append('DEFAULT:uncertain')
        elapsed = (time.perf_counter() - t0) * 1000.0
        out.append(dict(sample_id=sid, domain=dom, decision_pred=decision, reason_code_pred=code, design_pred=design,
                        relevance_hits=rel_hits, nonhuman_hits=len(nh), human_hits=len(hu),
                        evidence=evidence[:500], rule_ids=';'.join(rule_ids), classifier_version=rules['version'],
                        elapsed_ms=f'{elapsed:.4f}'))
        decision_lines.append('|'.join([sid, decision, code, design, ';'.join(rule_ids), evidence[:300]]))
    cols = ['sample_id', 'domain', 'decision_pred', 'reason_code_pred', 'design_pred', 'relevance_hits', 'nonhuman_hits',
            'human_hits', 'evidence', 'rule_ids', 'classifier_version', 'elapsed_ms']
    with open(a.out, 'w', encoding='utf-8', newline='') as f:
        w = csv.DictWriter(f, fieldnames=cols); w.writeheader(); w.writerows(out)
    total = (time.perf_counter() - t_total0) * 1000.0
    dhash = hashlib.sha256('\n'.join(decision_lines).encode('utf-8')).hexdigest()
    meta = {'classifier_version': rules['version'], 'n': len(out), 'decision_sha256': dhash,
            'total_ms': round(total, 2), 'mean_ms_per_record': round(total / max(len(out), 1), 4),
            'max_ms': max(float(o['elapsed_ms']) for o in out) if out else 0}
    pathlib.Path(str(outdir / 'predictions_v0_run_meta.json')).write_text(json.dumps(meta, indent=2) + '\n')
    print(json.dumps(meta))

if __name__ == '__main__':
    main()
