"""HD-17.16E — deterministic rule-based screening classifier v0.3.0 (Lev, technical).
CLS-C01..C09: strict nonhuman evidence (mixed/ambiguous population -> UNCERTAIN), strong-term relevance
(with ambiguous homonyms for MOR/INT), pubType-aware design, contextual safety/clinical, relevance evidence
with offsets, eligible designs from JSON, input SHA256 re-checked after writes, decision hash covers all
substantive fields. No auto-exclusion; canonical dataset untouched; gold/notes not used.
"""
import argparse, csv, hashlib, html, json, re, time, pathlib, sys

HERE = pathlib.Path(__file__).resolve().parent
CLASSIFIER_VERSION = '0.3.1'

def strip_html(s):
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', s or ''))).strip()

def term_re(term):
    return re.compile(r'(?<![a-z0-9])' + re.escape(term.lower()) + r'(?![a-z0-9])')

def find_terms(terms, text_l):
    return [t for t in terms if term_re(t).search(text_l)]

def strong_term_hits(terms, title_l, abs_l):
    out = []; padded = ' ' + abs_l
    for t in terms:
        rx = term_re(t)
        if rx.search(title_l):
            out.append(t); continue
        m = rx.search(abs_l)
        if m:
            pre = padded[max(0, m.start() - 40):m.start() + 1]
            if any(n in pre for n in (' no ', ' not ', ' without ', ' none ', ' neither ', ' never ')):
                continue
            out.append(t)
    return out

def sha256_file(p):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        for chunk in iter(lambda: f.read(1 << 20), b''): h.update(chunk)
    return h.hexdigest()

def detect_design(title, abstract, pubtype, rules):
    tl, xl = title.lower(), abstract.lower()
    pt = (pubtype or '').lower()
    if pt:
        for k, v in rules.get('pubtype_design', {}).items():
            if k in pt: return v, ('pubType', k)
    for d in rules['design_order']:
        for p in rules['design_patterns'].get(d, []):
            if p in tl: return d, ('title', p)
    for d in rules['design_order']:
        if d in ('corrigendum', 'narrative_review', 'qualitative'): continue
        if d not in rules.get('abstract_only_designs', []): continue
        for p in rules['design_patterns'].get(d, []):
            if p in xl: return d, ('abstract', p)
    for d in ('qualitative', 'narrative_review'):
        for p in rules['design_patterns'].get(d, []):
            if p in xl: return d, ('abstract', p)
    return 'none', None

def span(text, pattern):
    m = re.search(re.escape(pattern.lower()), text.lower())
    return (m.start(), m.end(), text[m.start():m.end()]) if m else (None, None, None)

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--input', default=str(HERE / 'calibration_sample.csv'))
    ap.add_argument('--dedup', default=str(HERE.parent / 'dedup_checkpoint.csv'))
    ap.add_argument('--rules', default=str(HERE / 'rules_v0_3.json'))
    ap.add_argument('--out', default=str(HERE / 'classifier_v0_3_1' / 'predictions_v0_3_1.csv'))
    a = ap.parse_args()
    outp = pathlib.Path(a.out).resolve()
    for inp in (a.input, a.dedup, a.rules):
        if outp == pathlib.Path(inp).resolve():
            raise SystemExit('output path must not equal input ' + str(inp))
    rules = json.load(open(a.rules, encoding='utf-8'))
    outdir = outp.parent; outdir.mkdir(parents=True, exist_ok=True)
    metap = (outdir / 'predictions_v0_3_1_run_meta.json').resolve()
    for inp in (a.input, a.dedup, a.rules):
        if metap == pathlib.Path(inp).resolve():
            raise SystemExit('run-meta path must not equal input ' + str(inp))
    inputs = [a.input, a.dedup, a.rules]
    before = {p: sha256_file(p) for p in inputs}
    dommap = {}
    for r in csv.DictReader(open(a.dedup, encoding='utf-8')):
        if r.get('report_id') and r.get('domain'): dommap.setdefault(r['report_id'], set()).add(r['domain'])
    rows = list(csv.DictReader(open(a.input, encoding='utf-8')))
    th = rules['thresholds']; eligible = rules['eligible_designs']
    codes = rules['code_by_design']; uncs = rules['uncertain_code_by_design']
    out = []; dh_lines = []; t_total = time.perf_counter()
    for r in sorted(rows, key=lambda x: x['sample_id']):
        t0 = time.perf_counter()
        sid = r['sample_id']; dom = r['domain']
        title = strip_html(r.get('title', '')); abstract = strip_html(r.get('abstract', ''))
        tl, al = title.lower(), abstract.lower(); xl = (title + ' ' + abstract).lower()
        domains = set(dommap.get(r.get('report_id', ''), set())) or {dom}
        design, dev = detect_design(title, abstract, r.get('pubType', ''), rules)
        missing_abs = len(abstract) < th['min_abstract_chars']
        explicit_nh = find_terms(rules['explicit_nonhuman_context'], xl)
        nh_title = find_terms(rules['nonhuman_terms'], tl)
        hu = find_terms(rules['human_terms'], xl)
        has_nh = bool(explicit_nh) or bool(nh_title)
        population = 'unclear'
        if has_nh and hu: population = 'mixed_or_ambiguous'
        elif has_nh and not hu: population = 'nonhuman'
        elif hu: population = 'human'
        rel_total = 0; rel_domains = []; strong_all = []
        for d in sorted(domains):
            hits = find_terms(rules['domain_relevance_terms'].get(d, []), xl)
            strong = strong_term_hits(rules['strong_terms'].get(d, []), tl, al)
            amb = set(rules['ambiguous_terms'].get(d, []))
            nonamb = [t for t in hits if t not in amb]
            if strong or nonamb:
                rel_domains.append(d); strong_all += strong
                rel_total += len(set(hits))
        safety = find_terms(rules['safety_terms'], xl)
        clinical = find_terms(rules['clinical_terms'], xl); clin_feas = find_terms(rules['clinical_feasibility_terms'], xl)
        # primary evidence span
        ev_field = ev_start = ev_end = ev_quote = ''
        if dev and dev[0] in ('title', 'abstract'):
            src = title if dev[0] == 'title' else abstract
            s, e, q = span(src, dev[1]); ev_field, ev_start, ev_end, ev_quote = dev[0], s, e, q
        # relevance evidence (first strong term in title, else abstract)
        rv_field = rv_start = rv_end = rv_quote = ''
        for t in strong_all or [w for w in rules['domain_relevance_terms'].get(dom, []) if term_re(w).search(xl)]:
            s, e, q = span(title, t)
            if s is not None: rv_field, rv_start, rv_end, rv_quote = 'title', s, e, q; break
            s, e, q = span(abstract, t)
            if s is not None: rv_field, rv_start, rv_end, rv_quote = 'abstract', s, e, q; break
        if missing_abs:
            decision, code, rule = 'uncertain', rules.get('unknown_code', 'UNC_INSUFFICIENT'), 'MISSING_ABSTRACT'
        elif design == 'corrigendum':
            decision, code, rule = 'uncertain', uncs.get('corrigendum', 'UNC_CORRIGENDUM'), 'DESIGN:corrigendum'
        elif population == 'nonhuman':
            decision, code, rule = 'exclude', 'EXC_NONHUMAN', 'POP:nonhuman'
        elif population == 'mixed_or_ambiguous':
            decision, code, rule = 'uncertain', rules.get('mixed_population_code', 'UNC_POPULATION'), 'POP:mixed'
        elif design == 'protocol':
            decision, code, rule = 'uncertain', uncs.get('protocol', 'UNC_PROTOCOL'), 'DESIGN:protocol'
        elif design in eligible:
            if len(rel_domains) >= 1:
                decision = 'include'; rule = 'DESIGN:' + design + ';REL:' + ','.join(rel_domains)
                if design == 'validation': code = codes['validation']
                elif safety and not clin_feas: code = rules['safety_code']
                elif clin_feas and clinical: code = rules['clinical_code']
                else: code = codes[design]
            else:
                decision, code, rule = 'uncertain', 'UNC_RELEVANCE', 'REL:none'
        else:
            decision, code, rule = 'uncertain', uncs.get(design, 'UNC_DESIGN'), 'DEFAULT:' + design
        if code == 'INC_MEAS': track = 'measurement'
        elif code in (rules['safety_code'], rules['clinical_code']): track = 'clinical_safety'
        elif decision == 'include': track = 'core'
        else: track = decision
        elapsed = (time.perf_counter() - t0) * 1000.0
        row = dict(sample_id=sid, domain=dom, domains_all=';'.join(sorted(domains)), decision_pred=decision,
                   reason_code_pred=code, design_pred=design, track_pred=track, population_pred=population,
                   relevance_hits=rel_total, rel_domains=';'.join(rel_domains), nonhuman_terms=len(explicit_nh) + len(nh_title),
                   human_terms=len(hu), safety_hits=len(safety), clinical_hits=len(clinical), missing_abstract=str(missing_abs).lower(),
                   evidence_field=ev_field, evidence_start=ev_start, evidence_end=ev_end, evidence_quote=(ev_quote or ''),
                   relevance_evidence_field=rv_field, relevance_evidence_start=rv_start, relevance_evidence_end=rv_end,
                   relevance_evidence_quote=(rv_quote or ''), rule_ids=rule, classifier_version=CLASSIFIER_VERSION,
                   elapsed_ms=f'{elapsed:.4f}', excluded_from_dataset='false')
        out.append(row)
        dh_lines.append('|'.join(str(row[k]) for k in ['sample_id', 'domain', 'domains_all', 'decision_pred', 'reason_code_pred',
                        'design_pred', 'track_pred', 'population_pred', 'relevance_hits', 'rel_domains', 'nonhuman_terms',
                        'human_terms', 'safety_hits', 'clinical_hits', 'missing_abstract', 'evidence_field', 'evidence_start',
                        'evidence_end', 'evidence_quote', 'relevance_evidence_field', 'relevance_evidence_start',
                        'relevance_evidence_end', 'relevance_evidence_quote', 'rule_ids']))
    cols = list(out[0].keys())
    with open(outp, 'w', encoding='utf-8', newline='') as f:
        w = csv.DictWriter(f, fieldnames=cols); w.writeheader(); w.writerows(out)
    # FREEZE-02: re-check input SHA256 after predictions AND after run meta write
    after1 = {p: sha256_file(p) for p in inputs}
    if before != after1: raise SystemExit('input files changed during classification (after predictions)')
    total = (time.perf_counter() - t_total) * 1000.0
    dhash = hashlib.sha256('\n'.join(dh_lines).encode('utf-8')).hexdigest()
    meta = {'classifier_version': CLASSIFIER_VERSION, 'n': len(out), 'decision_sha256': dhash, 'total_ms': round(total, 2),
            'mean_ms_per_record': round(total / max(len(out), 1), 4),
            'max_ms': max(float(o['elapsed_ms']) for o in out) if out else 0,
            'input_sha256_before': before, 'input_sha256_after': after1, 'rules_version': rules['version']}
    metap.write_text(json.dumps(meta, indent=2) + '\n', encoding='utf-8')
    after2 = {p: sha256_file(p) for p in inputs}
    if before != after2: raise SystemExit('input files changed during classification (after run meta)')
    print(json.dumps({k: meta[k] for k in ['classifier_version', 'n', 'decision_sha256', 'total_ms', 'mean_ms_per_record']}))

if __name__ == '__main__':
    main()
