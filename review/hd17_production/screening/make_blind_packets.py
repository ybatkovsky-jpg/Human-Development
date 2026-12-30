"""Create small blinded-form packets for VERA from the frozen blind form.

Pure packaging: each packet contains 5 original rows unchanged (same columns, blank decision
fields) so VERA can read and assess the next range without loading the full 900-row form.
No key, predictions or labels are read. Existing packets are regenerated deterministically.
"""
import argparse
import csv
import hashlib
import json
import pathlib

HERE = pathlib.Path(__file__).resolve().parent
HOLDOUT = HERE / 'holdout'
OUT = HERE / 'holdout_eval' / 'blind_packets'
HEADER = ['blind_id', 'title', 'abstract', 'language', 'decision', 'reason_code',
          'evidence_locator', 'notes', 'assessor', 'date']


def sha256_file(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--start', type=int, default=136)
    ap.add_argument('--end', type=int, default=900)
    ap.add_argument('--size', type=int, default=5)
    a = ap.parse_args()
    form_path = HOLDOUT / 'HOLDOUT_blind_form.csv'
    rows = list(csv.DictReader(open(form_path, encoding='utf-8', newline='')))
    by_id = {r['blind_id']: r for r in rows}
    if len(by_id) != 900:
        raise SystemExit('blind form is not 900 unique rows')
    OUT.mkdir(parents=True, exist_ok=True)
    expected = [f'BLD-{i:04}' for i in range(a.start, a.end + 1)]
    for r in rows:
        if r['blind_id'] not in expected and any((r.get(k) or '').strip() for k in ('decision', 'reason_code', 'evidence_locator', 'notes', 'assessor', 'date')):
            raise SystemExit('source blind form decisions are not blank')
    produced = []
    for i in range(a.start, a.end + 1, a.size):
        ids = [f'BLD-{j:04}' for j in range(i, min(i + a.size, a.end + 1))]
        name = f'HOLDOUT_blind_form_BLD-{ids[0][4:]}-{ids[-1][4:]}.csv'
        path = OUT / name
        with open(path, 'w', encoding='utf-8', newline='') as f:
            w = csv.DictWriter(f, fieldnames=HEADER, lineterminator='\n'); w.writeheader()
            for bid in ids:
                w.writerow({k: by_id[bid].get(k, '') for k in HEADER})
        produced.append((name, len(ids), sha256_file(path)))
    # verify every row of every packet equals the original form row, and the range is complete
    seen = []
    for name, n, _ in produced:
        pr = list(csv.DictReader(open(OUT / name, encoding='utf-8', newline='')))
        if len(pr) != n: raise SystemExit('packet size mismatch ' + name)
        for r in pr:
            bid = r['blind_id']; seen.append(bid)
            if any(r.get(k, '') != by_id[bid].get(k, '') for k in HEADER): raise SystemExit('row content mismatch ' + bid)
    if sorted(seen) != expected or len(set(seen)) != len(expected):
        raise SystemExit('packet coverage mismatch')
    with open(OUT / 'SHA256SUMS.txt', 'w', encoding='utf-8', newline='\n') as f:
        for name, _, h in produced: f.write(f'{h}  {name}\n')
    with open(OUT / 'README.md', 'w', encoding='utf-8', newline='\n') as f:
        f.write('# Blinded-form packets for VERA\n\n')
        f.write('Each file contains five original rows from `holdout/HOLDOUT_blind_form.csv` with the same columns and empty decision fields. No key, predictions, categories or labels are included. Use only the packet for the range you are currently assessing; do not open the blind key or prediction payload.\n\n')
        f.write(f'Range: BLD-{a.start:04}..BLD-{a.end:04}; {len(seen)} rows; {len(produced)} files of up to {a.size} rows. Source blind-form SHA256: `{sha256_file(form_path)}`. `SHA256SUMS.txt` lists packet hashes.\n')
    print(json.dumps({'range': [a.start, a.end], 'rows': len(seen), 'packets': len(produced),
                      'source_form_sha256': sha256_file(form_path), 'out_dir': str(OUT)}, indent=2))


if __name__ == '__main__':
    main()
