"""HD-17.16C — deterministic rule-based screening classifier v0.2.0 (Lev, technical).
Addresses CLS-B01..10: title->abstract design detection, protocol context, population by title/explicit
evidence, multi-domain relevance, safety/clinical/measurement detectors, missing-abstract rule,
evidence spans with offsets, JSON params honored, scoping review not equated to systematic review.
Inputs: calibration_sample.csv, dedup_checkpoint.csv (domain memberships), rules_v0_2.json. Gold/notes not used.
"""
import argparse, csv, hashlib, html, json, math, re, time, pathlib

HERE = pathlib.Path(__file__).resolve().parent
DESIGN_ELIGIBLE = ['systematic_review', 'rct', 'nrct', 'observational', 'validation']

def strip_html(s):
    s = re.sub(r'<[^>]+>', ' ', s or '')
    return re.sub(r'\s+', ' ', html.unescape(s)).strip()

def term_re(term):
    return re.compile(r'(?<![a-z0-9])' + re.escape(term.lower()) + r'(?![a-z0-9])')

def find_terms(terms, text_l):
    out = []
    for t in terms:
        if term_re(t).search(text_l):
            out.append(t)
    return out

def locate(field_text, pattern):
    m = re.search(re.escape(pattern), field_text.lower())
    if not m:
        return None
    s, e = m.start(), m.end()
    return {'field': 'title' if field_text is title_ref[0] else 'abstract', 'start': s, 'end': e, 'quote': field_text[s:e]}

title_ref = ['']

def detect_design(title, abstract, rules):
    tl, xl = title.lower(), abstract.lower()
    for d in rules['design_order']:
        pats = rules['design_patterns'].get(d, [])
        for p in pats:
            if p in tl:
                return d, ('title', p)
    for d in rules['design_order']:
        if d in ('corrigendum', 'narrative_review', 'qualitative'):
            continue
        if d not in rules.get('abstract_only_designs', []):
            continue
        for p in rules['design_patterns'].get(d, []):
            if p in xl:
                return d, ('abstract', p)
    # qualitative / narrative only in title; fallback abstract for narrative review phrases
    for d in ('qualitative', 'narrative_review'):
        for p in rules['design_patterns'].get(d, []):
            if p in xl:
                return d, ('abstract', p)
    return 'none', None

def sha256_file(p):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        for chunk in iter(lambda: f.read(1 << 20), b''):
            h.update(chunk)
    return h.hexdigest()

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--input', default=str(HERE / 'calibration_sample.csv'))
    ap.add_argument('--dedup', default=str(HERE.parent / 'dedup_checkpoint.csv'))
    ap.add_argument('--rules', default=str(HERE / 'rules_v0_2.json'))
    ap.add_argument('--out', default=str(HERE / 'classifier_v0_2' / 'predictions_v0_2.csv'))
    a = ap.parse_args()
    rules = json.load(open(a.rules, encoding='utf-8'))
    outdir = pathlib.Path(a.out).parent; outdir.mkdir(parents=True, exist_ok=True)
    # canonical invariance: hash inputs before/after
    input_hash_before = {p: sha256_file(p) for p in (a.input, a.dedup)}
    # domain memberships per report
    dommap = {}
    if pathlib.Path(a.dedup).exists():
        for r in csv.DictReader(open(a.dedup, encoding='utf-8')):
            d = r.get('domain'); rid = r.get('report_id')
            if rid and d:
                dommap.setdefault(rid, set()).add(d)
    rows = list(csv.DictReader(open(a.input, encoding='utf-8')))
    th = rules['thresholds']; min_rel = th['min_relevance_hits']; min_abs = th['min_abstract_chars']
    codes = rules['code_by_design']; uncs = rules['uncertain_code_by_design']
    out = []; decision_lines = []; t_total = time.perf_counter()
    for r in sorted(rows, key=lambda x: x['sample_id']):
        t0 = time.perf_counter()
        sid = r['sample_id']; dom = r['domain']
        title = strip_html(r.get('title', '')); abstract = strip_html(r.get('abstract', ''))
        title_ref[0] = title
        tl, al = title.lower(), abstract.lower()
        domains = set(dommap.get(r.get('report_id', ''), set())) or {dom}
        design, dev = detect_design(title, abstract, rules)
        missing_abs = len(abstract) < min_abs
        nh_title = find_terms(rules['nonhuman_terms'], tl)
        nh_abs = find_terms(rules['nonhuman_terms'], al)
        hu = find_terms(rules['human_terms'], (title + ' ' + abstract).lower())
        is_nonhuman = (len(nh_title) >= 1) or (len(set(nh_abs)) >= th['nonhuman_min_terms_in_abstract'] and len(hu) == 0)
        rel_map = {}
        for d in sorted(domains):
            rr = find_terms(rules['domain_relevance_terms'].get(d, []), (title + ' ' + abstract).lower())
            if rr: rel_map[d] = rr
        rel_hits = len(set(t for v in rel_map.values() for t in v))
        safety = find_terms(rules['safety_terms'], (title + ' ' + abstract).lower())
        clinical = find_terms(rules['clinical_terms'], (title + ' ' + abstract).lower())
        clin_feas = find_terms(rules['clinical_feasibility_terms'], (title + ' ' + abstract).lower())
        # primary evidence (field/start/end/quote)
        ev_field = ev_start = ev_end = ev_quote = ''
        def set_evidence(field, pattern):
            nonlocal ev_field, ev_start, ev_end, ev_quote
            src = title if field == 'title' else abstract
            m = re.search(re.escape(pattern.lower()), src.lower())
            if m:
                ev_field, ev_start, ev_end, ev_quote = field, m.start(), m.end(), src[m.start():m.end()]
        if missing_abs:
            decision, code = 'uncertain', rules.get('unknown_code', 'UNC_INSUFFICIENT')
            rule = 'MISSING_ABSTRACT'
        elif design == 'corrigendum':
            decision, code, rule = 'uncertain', uncs.get('corrigendum', 'UNC_CORRIGENDUM'), 'DESIGN:corrigendum'
            set_evidence(dev[0], dev[1])
        elif is_nonhuman:
            decision, code, rule = 'exclude', 'EXC_NONHUMAN', 'POP:nonhuman'
            if nh_title:
                m = re.search(re.escape(nh_title[0].lower()), tl); ev_field, ev_start, ev_end, ev_quote = 'title', m.start(), m.end(), title[m.start():m.end()]
            else:
                set_evidence('abstract', nh_abs[0])
        elif design == 'protocol':
            decision, code, rule = 'uncertain', uncs.get('protocol', 'UNC_PROTOCOL'), 'DESIGN:protocol'
            set_evidence(dev[0], dev[1])
        elif design in DESIGN_ELIGIBLE:
            if rel_hits >= min_rel:
                decision = 'include'; rule = 'DESIGN:' + design + ';REL:' + ','.join(sorted(rel_map))
                if design == 'validation':
                    code = codes['validation']
                elif safety and not clin_feas:
                    code = rules['safety_code']
                elif clin_feas and ('clinical' in ' '.join(clinical) or clinical):
                    code = rules['clinical_code']
                else:
                    code = codes[design]
                # evidence for include: design or relevance evidence
                set_evidence(dev[0], dev[1])
            else:
                decision, code, rule = 'uncertain', 'UNC_RELEVANCE', 'REL:none'
        else:
            decision = 'uncertain'; code = uncs.get(design, 'UNC_DESIGN'); rule = 'DEFAULT:' + design
            if dev:
                set_evidence(dev[0], dev[1])
        if code == 'INC_MEAS':
            track = 'measurement'
        elif code in (rules['safety_code'], rules['clinical_code']):
            track = 'clinical_safety'
        elif decision == 'include':
            track = 'core'
        else:
            track = decision
        elapsed = (time.perf_counter() - t0) * 1000.0
        out.append(dict(sample_id=sid, domain=dom, domains_all=';'.join(sorted(domains)),
                        decision_pred=decision, reason_code_pred=code, design_pred=design, track_pred=track,
                        relevance_hits=rel_hits, rel_domains=';'.join(sorted(rel_map)),
                        nonhuman_hits=len(nh_title) + len(nh_abs), human_hits=len(hu), safety_hits=len(safety),
                        clinical_hits=len(clinical), missing_abstract=str(missing_abs).lower(),
                        evidence_field=ev_field, evidence_start=ev_start, evidence_end=ev_end,
                        evidence_quote=ev_quote[:200], rule_ids=rule, classifier_version=rules['version'],
                        elapsed_ms=f'{elapsed:.4f}', excluded_from_dataset='false'))
        decision_lines.append('|'.join([sid, decision, code, design, track, rule, str(rel_hits), str(len(nh_title) + len(nh_abs))]))
    input_hash_after = {p: sha256_file(p) for p in (a.input, a.dedup)}
    assert input_hash_before == input_hash_after, 'input/canonical files modified during classification'
    cols = list(out[0].keys())
    with open(a.out, 'w', encoding='utf-8', newline='') as f:
        w = csv.DictWriter(f, fieldnames=cols); w.writeheader(); w.writerows(out)
    total = (time.perf_counter() - t_total) * 1000.0
    dhash = hashlib.sha256('\n'.join(decision_lines).encode('utf-8')).hexdigest()
    meta = {'classifier_version': rules['version'], 'n': len(out), 'decision_sha256': dhash,
            'total_ms': round(total, 2), 'mean_ms_per_record': round(total / max(len(out), 1), 4),
            'max_ms': max(float(o['elapsed_ms']) for o in out) if out else 0,
            'input_sha256_before': input_hash_before, 'input_sha256_after': input_hash_after,
            'input_names': {'input': pathlib.Path(a.input).name, 'dedup': pathlib.Path(a.dedup).name},
            'rules_version': rules['version']}
    pathlib.Path(str(outdir / 'predictions_v0_2_run_meta.json')).write_text(json.dumps(meta, indent=2) + '\n')
    print(json.dumps(meta))

if __name__ == '__main__':
    main()
