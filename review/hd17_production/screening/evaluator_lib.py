"""Evaluator library for HD-17 classifier evaluation (EVAL-01..08 fixes). Pure functions + CLI helpers."""
import csv, hashlib, json, math, pathlib

DEF_DECISIONS = ('include', 'uncertain', 'exclude')
DESIGN_SYN = {
    'randomized_controlled_trial': 'rct', 'randomised_controlled_trial': 'rct', 'controlled_trial': 'nrct',
    'crossover': 'controlled_crossover', 'rct_crossover': 'rct', 'crossover_rct': 'rct',
    'controlled crossover': 'controlled_crossover', 'single-arm': 'single_arm_feasibility',
    'systematic review': 'systematic_review', 'meta-analysis': 'systematic_review', 'meta_analysis': 'systematic_review',
    'scoping review': 'scoping_review', 'cohort': 'observational', 'cross-sectional': 'observational',
    'case-control': 'observational', 'unclear': 'not_reported', 'design unclear': 'not_reported',
    'design_or_methods_unclear': 'not_reported', 'relevance_or_outcomes_unclear': 'not_reported',
    'comparative_unspecified': 'not_reported', 'narrative_review': 'narrative_review', 'narrative_review_excluded': 'narrative_review',
}
DESIGN_FAMILY = {
    'systematic_review': 'review', 'meta_analysis': 'review', 'scoping_review': 'review',
    'rct': 'rct', 'nrct': 'nrct', 'controlled_crossover': 'crossover', 'observational': 'observational',
    'validation': 'validation', 'measurement': 'validation', 'protocol': 'protocol', 'corrigendum': 'corrigendum',
    'qualitative': 'qualitative', 'narrative_review': 'review', 'single_arm_feasibility': 'feasibility',
    'pilot': 'feasibility', 'not_reported': 'unknown', 'none': 'unknown', 'unspecified': 'unknown', '': 'unknown',
}

def sha256_file(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for chunk in iter(lambda: f.read(1 << 20), b''):
            h.update(chunk)
    return h.hexdigest()

def read_csv_rows(path):
    """Return (header, rows, errors) without collapsing duplicates."""
    with open(path, encoding='utf-8', newline='') as f:
        r = csv.reader(f)
        rows = list(r)
    if not rows:
        return [], [], ['empty csv']
    header, data = rows[0], rows[1:]
    errs = []
    for i, row in enumerate(data, 2):
        if len(row) != len(header):
            errs.append(f'row {i}: width {len(row)} != header {len(header)}')
    return header, data, errs

def validate_predictions(header, rows, required, decisions=DEF_DECISIONS, id_col='sample_id', decision_col='decision_pred'):
    errors = []
    for c in required:
        if c not in header:
            errors.append('missing column ' + c)
    if errors:
        return errors
    idx_id = header.index(id_col); idx_dec = header.index(decision_col)
    ids = set(); dup = 0
    for i, row in enumerate(rows, 2):
        if len(row) != len(header):
            continue
        sid = row[idx_id].strip(); dec = row[idx_dec].strip()
        if not sid: errors.append(f'row {i}: empty id')
        if sid in ids: dup += 1; errors.append(f'row {i}: duplicate id {sid}')
        ids.add(sid)
        if dec not in decisions: errors.append(f'row {i}: invalid decision {dec!r}')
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
        f1 = None if (prec is None or rec is None or (prec + rec) == 0) else round(2 * prec * rec / (prec + rec), 4)
        out[c] = dict(support=tp + fn, tp=tp, fp=fp, fn=fn, tn=tn, precision=prec, recall_sensitivity=rec,
                      specificity=spec, f1=f1, recall_ci95=wilson(tp, tp + fn),
                      precision_ci95=wilson(tp, tp + fp), specificity_ci95=wilson(tn, tn + fp))
    return out

def norm_design(d):
    d = (d or '').strip().lower()
    return DESIGN_SYN.get(d, d)

def design_family(d):
    d = norm_design(d)
    return DESIGN_FAMILY.get(d, d or 'unknown')

def verify_manifest(base_dir, manifest_path):
    """Strict: every listed file must exist and match; returns (ok, details)."""
    base = pathlib.Path(base_dir)
    ok = True; details = []
    lines = pathlib.Path(manifest_path).read_text(encoding='utf-8').splitlines()
    for ln in lines:
        if not ln.strip(): continue
        try:
            h, rel = ln.split('  ', 1)
        except ValueError:
            ok = False; details.append('malformed: ' + ln[:80]); continue
        p = (base / rel).resolve()
        if not p.exists():
            ok = False; details.append('missing: ' + rel); continue
        if sha256_file(p) != h:
            ok = False; details.append('mismatch: ' + rel)
    return ok, details

def build_manifest(base_dir, files, out_path):
    base = pathlib.Path(base_dir); lines = []
    for rel in files:
        p = base / rel
        if not p.exists():
            raise FileNotFoundError(rel)
        lines.append(sha256_file(p) + '  ' + rel)
    pathlib.Path(out_path).write_text('\n'.join(lines) + '\n', encoding='utf-8')
    return len(lines)
