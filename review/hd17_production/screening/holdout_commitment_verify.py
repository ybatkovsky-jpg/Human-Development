"""Verify the revealed HOLDOUT classifier payload against PREDICTION_COMMITMENT.json.

Run only after all 900 VERA decisions are fixed and the withheld payload is placed under
holdout_eval/payload/ (or pass a different payload root). No labels are read here.
"""
import argparse
import hashlib
import json
import pathlib

DEFAULT_MAP = {
    'input': 'payload/HOLDOUT_classifier_input_v0_3_1.csv',
    'input_meta': 'payload/input_build_meta.json',
    'builder': 'payload/build_holdout_input.py',
    'predictions': 'payload/v0_3_1/predictions_v0_3_1.csv',
    'run_meta': 'payload/v0_3_1/predictions_v0_3_1_run_meta.json',
    'predictions_repeat': 'payload/v0_3_1_repeat/predictions_v0_3_1.csv',
    'run_meta_repeat': 'payload/v0_3_1_repeat/predictions_v0_3_1_run_meta.json',
}


def sha256_file(p):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        for chunk in iter(lambda: f.read(1 << 20), b''):
            h.update(chunk)
    return h.hexdigest()


def verify_commitment(commitment_path, payload_root, mapping=None):
    mapping = mapping or DEFAULT_MAP
    commitment = json.loads(pathlib.Path(commitment_path).read_text(encoding='utf-8'))
    root = pathlib.Path(payload_root)
    errors = []
    matched = []
    actual = {}
    for key, rel in mapping.items():
        p = root / rel
        if not p.exists():
            errors.append(f'missing {key}: {rel}')
            continue
        got = sha256_file(p)
        actual[key] = got
        exp = commitment.get('hashes', {}).get(key)
        if exp is None:
            errors.append(f'no committed hash for {key}')
        elif got != exp:
            errors.append(f'hash mismatch for {key}: expected {exp[:16]}... got {got[:16]}...')
        else:
            matched.append(key)
    # Validate the run-meta substantive fields and core input hashes when present.
    for key in ('run_meta', 'run_meta_repeat'):
        p = root / mapping.get(key, '')
        if not p.exists():
            continue
        try:
            rm = json.loads(p.read_text(encoding='utf-8'))
        except Exception as e:
            errors.append(f'{key}: bad JSON: {e}'); continue
        if rm.get('n') != commitment.get('n'): errors.append(f'{key}: n != {commitment.get("n")}')
        if rm.get('classifier_version') != commitment.get('classifier_version'): errors.append(f'{key}: classifier_version mismatch')
        if rm.get('decision_sha256') != commitment.get('decision_sha256'): errors.append(f'{key}: decision_sha256 mismatch')
        before = rm.get('input_sha256_before', {}); after = rm.get('input_sha256_after', {})
        if before != after: errors.append(f'{key}: input hashes changed during classifier run')
        vals = set(before.values()) if isinstance(before, dict) else set()
        for k in ('input', 'rules_sha256', 'dedup_checkpoint_sha256'):
            exp = commitment.get('hashes', {}).get(k) if k == 'input' else commitment.get(k)
            if exp and exp not in vals:
                errors.append(f'{key}: run-meta lacks expected {k} hash')
    return dict(ok=not errors, matched=len(matched), expected=len(mapping), errors=errors, actual_hashes=actual)


def main():
    here = pathlib.Path(__file__).resolve().parent
    ap = argparse.ArgumentParser()
    ap.add_argument('--commitment', default=str(here / 'holdout_eval' / 'PREDICTION_COMMITMENT.json'))
    ap.add_argument('--payload-root', default=str(here / 'holdout_eval'))
    ap.add_argument('--map', default='', help='optional JSON file mapping commitment keys to paths relative to payload-root')
    a = ap.parse_args()
    mapping = json.load(open(a.map, encoding='utf-8')) if a.map else None
    r = verify_commitment(a.commitment, a.payload_root, mapping)
    print(json.dumps({k: r[k] for k in ('ok', 'matched', 'expected', 'errors')}, indent=2))
    if not r['ok']:
        raise SystemExit(1)


if __name__ == '__main__':
    main()
