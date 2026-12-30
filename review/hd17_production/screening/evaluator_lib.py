"""Evaluator library for HD-17 classifier evaluation (EVAL-01..08, EVAL-C01..05, FREEZE-03..06)."""
import csv, hashlib, html, json, math, pathlib, re

DEF_DECISIONS = ('include', 'uncertain', 'exclude')
DESIGN_SYN = {
    'randomized_controlled_trial': 'rct', 'randomised_controlled_trial': 'rct', 'controlled_trial': 'nrct',
    'crossover': 'controlled_crossover', 'rct_crossover': 'rct', 'crossover_rct': 'rct',
    'controlled crossover': 'controlled_crossover', 'single-arm': 'single_arm_feasibility',
    'systematic review': 'systematic_review', 'meta-analysis': 'systematic_review', 'meta_analysis': 'systematic_review',
    'scoping review': 'scoping_review', 'cohort': 'observational', 'cross-sectional': 'observational',
    'case-control': 'observational', 'unclear': 'not_reported', 'design unclear': 'not_reported',
    'design_or_methods_unclear': 'not_reported', 'relevance_or_outcomes_unclear': 'not_reported',
    'comparative_unspecified': 'not_reported', 'narrative_review': 'narrative_review',
    'qualitative': 'qualitative', 'qualitative_study': 'qualitative', 'protocol_only': 'protocol',
}
DESIGN_FAMILY = {
    'systematic_review': 'review', 'meta_analysis': 'review', 'scoping_review': 'review',
    'rct': 'rct', 'nrct': 'nrct', 'controlled_crossover': 'crossover', 'observational': 'observational',
    'validation': 'validation', 'measurement': 'validation', 'protocol': 'protocol', 'corrigendum': 'corrigendum',
    'qualitative': 'qualitative', 'narrative_review': 'review', 'single_arm_feasibility': 'feasibility',
    'pilot': 'feasibility', 'not_reported': 'unknown', 'none': 'unknown', 'unspecified': 'unknown', '': 'unknown',
}
KNOWN_DESIGNS = set(DESIGN_FAMILY) | set(DESIGN_SYN.values())
KNOWN_TRACKS = {'core', 'clinical_safety', 'measurement', 'include', 'uncertain', 'exclude', 'excluded'}
REASON_RE = re.compile(r'^(INC|EXC|UNC)_[A-Z][A-Z0-9_]*$')

def sha256_file(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for chunk in iter(lambda: f.read(1 << 20), b''):
            h.update(chunk)
    return h.hexdigest()

def read_csv_rows(path):
    with open(path, encoding='utf-8', newline='') as f:
        rows = list(csv.reader(f))
    if not rows: return [], [], ['empty csv']
    header, data = rows[0], rows[1:]
    errs = []
    for i, row in enumerate(data, 2):
        if len(row) != len(header): errs.append(f'row {i}: width {len(row)} != header {len(header)}')
    return header, data, errs

def validate_schema(header, required):
    """EVAL-C01: duplicate column names forbidden."""
    errors = []
    seen = set()
    for h in header:
        if h in seen: errors.append('duplicate column name: ' + h)
        seen.add(h)
    for c in required:
        if c not in header: errors.append('missing column ' + c)
    return errors

def is_known_design(d):
    return norm_design(d) in KNOWN_DESIGNS

def strip_html(s):
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', s or ''))).strip()

def validate_predictions(header, rows, required, decisions=DEF_DECISIONS, id_col='sample_id', decision_col='decision_pred', allowed_reasons=None):
    errors = validate_schema(header, required)
    if errors: return errors
    idx = {c: header.index(c) for c in header}
    ids = set(); dup = 0
    for i, row in enumerate(rows, 2):
        if len(row) != len(header): continue
        g = lambda c: row[idx[c]].strip()
        sid = g(id_col); dec = g(decision_col)
        if not sid: errors.append(f'row {i}: empty id')
        if sid in ids: dup += 1; errors.append(f'row {i}: duplicate id {sid}')
        ids.add(sid)
        if dec not in decisions: errors.append(f'row {i}: invalid decision {dec!r}')
        if 'reason_code_pred' in idx:
            rc = g('reason_code_pred')
            if allowed_reasons is not None:
                if rc not in allowed_reasons: errors.append(f'row {i}: reason_code not in approved list {rc!r}')
            elif not REASON_RE.match(rc):
                errors.append(f'row {i}: invalid reason_code {rc!r}')
        if 'design_pred' in idx and not is_known_design(g('design_pred')):
            errors.append(f'row {i}: unknown design {g("design_pred")!r}')
        if 'track_pred' in idx and g('track_pred') not in KNOWN_TRACKS:
            errors.append(f'row {i}: invalid track {g("track_pred")!r}')
        if 'excluded_from_dataset' in idx and g('excluded_from_dataset') not in ('true', 'false'):
            errors.append(f'row {i}: invalid excluded_from_dataset')
        if 'evidence_field' in idx:
            fld = g('evidence_field'); quote = g('evidence_quote')
            if fld not in ('', 'title', 'abstract'): errors.append(f'row {i}: invalid evidence_field {fld!r}')
            for c in ('evidence_start', 'evidence_end'):
                if c in idx and g(c) != '':
                    try: int(g(c))
                    except ValueError: errors.append(f'row {i}: non-integer {c}')
            if fld and not quote: errors.append(f'row {i}: empty evidence_quote with field {fld}')
        if 'elapsed_ms' in idx:
            try:
                ev = float(g('elapsed_ms'))
                if not math.isfinite(ev) or ev < 0: errors.append(f'row {i}: elapsed_ms not finite/non-negative')
            except ValueError: errors.append(f'row {i}: non-numeric elapsed_ms')
    if dup: errors.append(f'duplicates: {dup}')
    return errors

def wilson(k, n, z=1.959963984540054):
    if n == 0: return [None, None]
    p = k / n; d = 1 + z * z / n
    c = (p + z * z / (2 * n)) / d
    h = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d
    return [round(max(0.0, c - h), 4), round(min(1.0, c + h), 4)]

def confusion(gold, pred, ids, classes=DEF_DECISIONS):
    c = {g: {p: 0 for p in classes} for g in classes}
    for s in ids: c[gold[s]][pred[s]] += 1
    return c

def per_class_metrics(conf, n, classes=DEF_DECISIONS):
    out = {}
    for c in classes:
        tp = conf[c][c]; fn = sum(conf[c][p] for p in classes if p != c)
        fp = sum(conf[g][c] for g in classes if g != c); tn = n - tp - fn - fp
        prec = None if tp + fp == 0 else round(tp / (tp + fp), 4)
        rec = None if tp + fn == 0 else round(tp / (tp + fn), 4)
        spec = None if tn + fp == 0 else round(tn / (tn + fp), 4)
        # EVAL-C04: zero F1 (defined, both zero) must be 0.0, not None; None only when undefined
        if prec is None or rec is None: f1 = None
        elif prec + rec == 0: f1 = 0.0
        else: f1 = round(2 * prec * rec / (prec + rec), 4)
        out[c] = dict(support=tp + fn, tp=tp, fp=fp, fn=fn, tn=tn, precision=prec, recall_sensitivity=rec,
                      specificity=spec, f1=f1, recall_ci95=wilson(tp, tp + fn),
                      precision_ci95=wilson(tp, tp + fp), specificity_ci95=wilson(tn, tn + fp))
    return out

def norm_design(d):
    d = (d or '').strip().lower()
    return DESIGN_SYN.get(d, d)

def design_family(d):
    return DESIGN_FAMILY.get(norm_design(d), 'unknown')

def verify_manifest(base_dir, manifest_path, expected=None):
    """EVAL-C03: empty manifest fails; if expected list given, exact membership required."""
    base = pathlib.Path(base_dir)
    ok = True; details = []
    text = pathlib.Path(manifest_path).read_text(encoding='utf-8')
    lines = [l for l in text.splitlines() if l.strip()]
    if not lines:
        return False, ['empty manifest']
    listed = set()
    for ln in lines:
        try: h, rel = ln.split('  ', 1)
        except ValueError: ok = False; details.append('malformed: ' + ln[:80]); continue
        if rel in listed: ok = False; details.append('duplicate manifest entry: ' + rel)
        listed.add(rel)
        p = (base / rel).resolve()
        if not p.exists(): ok = False; details.append('missing: ' + rel); continue
        if sha256_file(p) != h: ok = False; details.append('mismatch: ' + rel)
    if expected is not None:
        exp = set(expected)
        for m in sorted(exp - listed): ok = False; details.append('not in manifest: ' + m)
        for e in sorted(listed - exp): ok = False; details.append('unexpected in manifest: ' + e)
    return ok, details

def build_manifest(base_dir, files, out_path):
    base = pathlib.Path(base_dir); lines = []
    for rel in files:
        p = base / rel
        if not p.exists(): raise FileNotFoundError(rel)
        lines.append(sha256_file(p) + '  ' + rel)
    pathlib.Path(out_path).write_text('\n'.join(lines) + '\n', encoding='utf-8')
    return len(lines)

def verify_evidence_spans(sample_rows, pred_rows):
    """FREEZE-04: verify evidence/relevance evidence offsets & quotes against stripped title/abstract."""
    errors = []
    texts = {}
    for r in sample_rows:
        texts[r['sample_id']] = {'title': strip_html(r.get('title', '')), 'abstract': strip_html(r.get('abstract', ''))}
    for p in pred_rows:
        sid = p.get('sample_id', '')
        if sid not in texts: continue
        for prefix in ('evidence', 'relevance_evidence'):
            fld = (p.get(prefix + '_field') or '').strip(); q = p.get(prefix + '_quote') or ''
            if fld in ('title', 'abstract'):
                try: s = int(p.get(prefix + '_start')); e = int(p.get(prefix + '_end'))
                except (TypeError, ValueError):
                    errors.append(f'{sid}: {prefix} non-integer offsets'); continue
                src = texts[sid][fld]
                if s < 0 or e > len(src) or e < s:
                    errors.append(f'{sid}: {prefix} offsets out of range'); continue
                if src[s:e] != q:
                    errors.append(f'{sid}: {prefix} quote does not match span')
    return errors
