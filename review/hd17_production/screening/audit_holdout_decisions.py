"""Audit all VERA blinded decision checkpoints and write a rolling acceptance ledger.

No classifier predictions or blind key are read. Canonical file hashes are computed from
Git blobs at HEAD (falling back to working bytes only for an untracked file).
"""
import argparse
import collections
import csv
import datetime
import hashlib
import json
import pathlib
import subprocess

import holdout_eval as HE


def read_rows(p):
    with open(p, encoding='utf-8', newline='') as f:
        return list(csv.DictReader(f))


def git_bytes(rel):
    try:
        return subprocess.check_output(['git', 'show', 'HEAD:' + rel], cwd=HE.REPO_FOR_AUDIT, stderr=subprocess.DEVNULL)
    except Exception:
        return None


def git_commit(rel):
    try:
        return subprocess.check_output(['git', 'log', '-1', '--format=%H', '--', rel], cwd=HE.REPO_FOR_AUDIT, text=True, stderr=subprocess.DEVNULL).strip()
    except Exception:
        return ''


def main():
    here = pathlib.Path(__file__).resolve().parent
    repo = here.parents[2]
    hold = here / 'holdout'
    ap = argparse.ArgumentParser()
    ap.add_argument('--json-out', default=str(here / 'holdout_eval' / 'DECISION_AUDIT_LOG.json'))
    ap.add_argument('--md-out', default=str(here.parent.parent / 'HD17_17C_CHECKPOINT_AUDIT_LOG.md'))
    a = ap.parse_args()
    # expose repo root to the Git helpers
    HE.REPO_FOR_AUDIT = repo
    files = sorted(hold.glob('HOLDOUT_blind_decisions_checkpoint_*.csv'))
    if not files:
        raise SystemExit('no checkpoint files')
    rows_by_id, sources, merge_errs = HE.merge_decision_files(files)
    form = {r['blind_id']: r for r in read_rows(hold / 'HOLDOUT_blind_form.csv')}
    allowed = {r['reason_code_v21'] for r in read_rows(here / 'calibration_gold_v2.1.csv')}
    n = len(rows_by_id)
    expected = {f'BLD-{i:04}' for i in range(1, n + 1)}
    errors = list(merge_errs)
    errors += HE.audit_decisions(rows_by_id, form, allowed, expected_ids=expected)
    if n > 900: errors.append('more than 900 decisions')
    files_out = []
    for p in files:
        rel = p.relative_to(repo).as_posix()
        blob = git_bytes(rel)
        sha = hashlib.sha256(blob).hexdigest() if blob is not None else hashlib.sha256(p.read_bytes()).hexdigest()
        rr = read_rows(p)
        files_out.append(dict(file=p.name, rows=len(rr), commit=git_commit(rel),
                              sha256_git_blob=sha if blob is not None else '',
                              sha256_working_fallback=sha if blob is None else '',
                              decisions=dict(collections.Counter(r['decision'] for r in rr))))
    counts = dict(collections.Counter(r['decision'] for r in rows_by_id.values()))
    result = dict(
        passed=not errors, checked_utc=datetime.datetime.now(datetime.timezone.utc).isoformat(),
        head_commit=subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=repo, text=True).strip(),
        cumulative=dict(rows=n, decisions=counts,
                        ids=(f'BLD-0001..BLD-{n:04}' if expected == set(rows_by_id) else 'NOT A CONTIGUOUS PREFIX')),
        checkpoints=files_out, errors=errors,
        note='No classifier predictions or blind key read; technical audit only. Final evaluation still requires all 900 decisions.')
    out = pathlib.Path(a.json_out); out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(result, indent=2) + '\n', encoding='utf-8')
    md = ['# HD-17.17C — checkpoint decision audit ledger', '',
          f"Last audit (UTC): {result['checked_utc']}  ",
          f"HEAD commit: `{result['head_commit']}`  ",
          f"Status: **{'PASS' if not errors else 'FAILED'}**  ",
          f"Cumulative: **{n}/900**; include {counts.get('include', 0)} / uncertain {counts.get('uncertain', 0)} / exclude {counts.get('exclude', 0)}.", '',
          '| checkpoint file | rows | decisions (inc/unc/exc) | canonical Git-blob SHA256 | commit |',
          '|---|---:|---|---|---|']
    for f in files_out:
        d = f['decisions']; md.append(f"| {f['file']} | {f['rows']} | {d.get('include',0)}/{d.get('uncertain',0)}/{d.get('exclude',0)} | `{f.get('sha256_git_blob') or f.get('sha256_working_fallback')}` | `{f['commit']}` |")
    md += ['', 'All listed checkpoints were audited for unique sequential IDs (contiguous prefix BLD-0001..BLD-%04d), decision/code taxonomy and consistency, evidence spans against the blinded form, and populated required fields.' % n,
           '', 'This is a technical audit, not scientific acceptance. Blinding remains ACTIVE; classifier predictions and the blind key are not read. Final evaluation is blocked until all 900 decisions are present. HD-16 OPEN; scientific acceptance 0/39; doses D.']
    if errors:
        md += ['', '## Errors', ''] + ['- ' + e for e in errors[:50]]
    pathlib.Path(a.md_out).write_text('\n'.join(md) + '\n', encoding='utf-8')
    print(json.dumps({k: result[k] for k in ('passed', 'head_commit', 'cumulative', 'errors')}, indent=2))
    if errors: raise SystemExit(1)


if __name__ == '__main__':
    main()
