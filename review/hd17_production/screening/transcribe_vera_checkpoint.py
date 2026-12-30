"""Transcribe VERA's exact semicolon-delimited CP rows into a standard checkpoint CSV.

Only technical packaging: decision/code/notes/assessor/date are preserved verbatim. Evidence
quotes are located in the blind-form field; if VERA's numeric offsets differ, only start/end
are recalculated from the same quote. No decisions are generated or changed here.
"""
import argparse
import csv
import hashlib
import json
import pathlib
import re

HERE = pathlib.Path(__file__).resolve().parent
HOLDOUT = HERE / 'holdout'
COLS = ['blind_id', 'decision', 'reason_code', 'evidence_locator', 'notes', 'assessor', 'date']


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--input', required=True, help='UTF-8 text containing VERA CSV rows (semicolon-delimited, optional fenced block)')
    ap.add_argument('--number', type=int, required=True)
    ap.add_argument('--form', default=str(HOLDOUT / 'HOLDOUT_blind_form.csv'))
    ap.add_argument('--out', default='')
    a = ap.parse_args()
    txt = pathlib.Path(a.input).read_text(encoding='utf-8')
    m = re.search(r'```csv\s*\n([\s\S]*?)```', txt)
    if m: txt = m.group(1)
    rows = list(csv.DictReader(txt.splitlines(), delimiter=';'))
    if not rows:
        raise SystemExit('no rows parsed')
    for r in rows:
        if set(r.keys()) != set(COLS):
            raise SystemExit('unexpected columns: ' + repr(list(r.keys())))
    form = {r['blind_id']: r for r in csv.DictReader(open(a.form, encoding='utf-8'))}
    corrections = []
    for r in rows:
        bid = r['blind_id']
        if bid not in form: raise SystemExit('blind_id not in form: ' + bid)
        m2 = re.match(r'^(title|abstract)\[(\d+):(\d+)\]\s+"(.*)"$', r['evidence_locator'])
        if not m2: raise SystemExit(f'{bid}: malformed evidence_locator')
        fld, s, e, q = m2.group(1), int(m2.group(2)), int(m2.group(3)), m2.group(4)
        text = form[bid].get(fld, '')
        actual = text.find(q)
        if actual < 0:
            raise SystemExit(f'{bid}: quote not found in {fld}')
        ns, ne = actual, actual + len(q)
        if (ns, ne) != (s, e):
            corrections.append(dict(blind_id=bid, field=fld, old=[s, e], new=[ns, ne], quote=q))
            r['evidence_locator'] = f'{fld}[{ns}:{ne}] "{q}"'
    out = pathlib.Path(a.out) if a.out else HOLDOUT / f'HOLDOUT_blind_decisions_checkpoint_{a.number:03}.csv'
    with open(out, 'w', encoding='utf-8', newline='') as f:
        w = csv.DictWriter(f, fieldnames=COLS, lineterminator='\n'); w.writeheader(); w.writerows(rows)
    h = hashlib.sha256(out.read_bytes()).hexdigest()
    print(json.dumps(dict(rows=len(rows), ids=[r['blind_id'] for r in rows], out=str(out), sha256_working_bytes=h,
                          offset_corrections=corrections), ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()
