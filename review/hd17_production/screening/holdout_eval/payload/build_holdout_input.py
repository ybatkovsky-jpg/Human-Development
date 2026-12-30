"""HD-17.17C — build the classifier input for the blinded HOLDOUT (Lev, technical).

Uses only frozen manifest/raw metadata and the blinded form. No VERA decisions are read.
The resulting input mirrors calibration_sample.csv: raw title/abstract, raw pubType, first
raw membership domain, and blind_id as sample_id. Output is kept outside the public repo
until all 900 VERA decisions are fixed, to preserve blinding.
"""
import argparse
import csv
import gzip
import hashlib
import html
import json
import pathlib
import re

DOMAINS = ['PHY', 'INT', 'PSY', 'MOR', 'CH', 'MET']
COLUMNS = ['sample_id', 'domain', 'raw_id', 'report_id', 'source_id', 'pmid', 'doi', 'title',
           'year', 'authors', 'journal', 'firstPublicationDate', 'pubType', 'abstract']


def strip_html(s):
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', s or ''))).strip()


def sha256_file(p):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        for chunk in iter(lambda: f.read(1 << 20), b''):
            h.update(chunk)
    return h.hexdigest()


def fld(r, name, default=''):
    return r.get(name) if r.get(name) not in (None, '') else default


def jname(r):
    return r.get('journalTitle') or (r.get('journalInfo') or {}).get('journal', {}).get('title') or ''


def iter_raw(prod):
    for d in DOMAINS:
        for p in sorted((prod / 'raw' / d).glob('*.json.gz')):
            page = int(p.name[:6])
            o = json.loads(gzip.decompress(p.read_bytes()))
            for j, r in enumerate(o['resultList']['result'], 1):
                yield f'{d}-{page:06}-{j:03}', r
    cnt = 0
    for p in sorted((prod / 'reconciliation' / 'PHY' / 'fill').glob('*.json.gz')):
        o = json.loads(gzip.decompress(p.read_bytes()))
        for r in o['resultList']['result']:
            cnt += 1
            yield f'PHY-fill-{cnt:03}', r


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--repo', required=True)
    ap.add_argument('--out', required=True)
    ap.add_argument('--meta', required=True)
    args = ap.parse_args()

    repo = pathlib.Path(args.repo).resolve()
    prod = repo / 'review' / 'hd17_production'
    scr = prod / 'screening'
    hold = scr / 'holdout'
    out = pathlib.Path(args.out).resolve()
    meta_path = pathlib.Path(args.meta).resolve()
    out.parent.mkdir(parents=True, exist_ok=True)
    meta_path.parent.mkdir(parents=True, exist_ok=True)

    frame_path = hold / 'frame.json.gz'
    key_path = hold / 'HOLDOUT_blind_key.csv'
    form_path = hold / 'HOLDOUT_blind_form.csv'
    frame = json.loads(gzip.decompress(frame_path.read_bytes()))
    fmap = {r['report_id']: r for r in frame}
    key = list(csv.DictReader(open(key_path, encoding='utf-8')))
    form = {r['blind_id']: r for r in csv.DictReader(open(form_path, encoding='utf-8'))}
    if len(key) != 900 or len(form) != 900:
        raise SystemExit('expected 900 key/form rows')
    if {k['blind_id'] for k in key} != set(form):
        raise SystemExit('key/form blind_id sets differ')
    needed = {}
    for k in key:
        fr = fmap.get(k['report_id'])
        if fr is None:
            raise SystemExit('missing frame report_id ' + k['report_id'])
        needed[fr['raw_id_first']] = k['report_id']
    if len(set(needed.values())) != 900:
        raise SystemExit('expected 900 unique report_ids')

    raw_by_id = {}
    scanned = 0
    for raw_id, r in iter_raw(prod):
        scanned += 1
        if raw_id in needed:
            raw_by_id[raw_id] = r
            if len(raw_by_id) == len(needed):
                break
    if len(raw_by_id) != len(needed):
        raise SystemExit(f'raw coverage incomplete: {len(raw_by_id)}/{len(needed)}')

    rows = []
    title_errors = []
    abstract_errors = []
    pubtypes = {}
    domain_counts = {}
    for k in sorted(key, key=lambda x: x['blind_id']):
        bid = k['blind_id']; rid = k['report_id']; fr = fmap[rid]
        raw_id = fr['raw_id_first']; r = raw_by_id[raw_id]
        f = form[bid]
        if strip_html(r.get('title', '')) != strip_html(f.get('title', '')):
            title_errors.append(bid)
        if strip_html(r.get('abstractText') or '') != f.get('abstract', ''):
            abstract_errors.append(bid)
        dom = raw_id.split('-')[0]
        if dom not in DOMAINS:
            raise SystemExit('bad domain for ' + raw_id)
        domain_counts[dom] = domain_counts.get(dom, 0) + 1
        pt = fld(r, 'pubType')
        pubtypes[pt] = pubtypes.get(pt, 0) + 1
        rows.append(dict(sample_id=bid, domain=dom, raw_id=raw_id, report_id=rid,
                         source_id=fr.get('source_id', ''), pmid=fld(r, 'pmid', fr.get('pmid', '')),
                         doi=fld(r, 'doi', fr.get('doi', '')), title=fld(r, 'title', fr.get('title', '')),
                         year=fld(r, 'pubYear', fr.get('year', '')), authors=fld(r, 'authorString'),
                         journal=jname(r), firstPublicationDate=fld(r, 'firstPublicationDate'),
                         pubType=pt, abstract=(r.get('abstractText') or '')))
    if title_errors or abstract_errors:
        raise SystemExit(f'blinded-form mismatch: title {title_errors[:5]}, abstract {abstract_errors[:5]}')

    with open(out, 'w', encoding='utf-8', newline='') as f:
        w = csv.DictWriter(f, fieldnames=COLUMNS, lineterminator='\n')
        w.writeheader(); w.writerows(rows)

    meta = dict(
        builder='build_holdout_input.py',
        row_count=len(rows),
        sample_id='blind_id (BLD-0001..BLD-0900)',
        columns=COLUMNS,
        source_sha256=dict(frame=sha256_file(frame_path), key=sha256_file(key_path), blind_form=sha256_file(form_path)),
        output_sha256=sha256_file(out),
        raw_records_scanned=scanned,
        raw_selected=len(raw_by_id),
        title_checks='900/900 stripped raw title == stripped blind form title' if not title_errors else 'FAILED',
        abstract_checks='900/900 stripped raw abstract == blind-form abstract' if not abstract_errors else 'FAILED',
        pubType_counts=pubtypes,
        domain_counts=domain_counts,
        labels_used=False,
        note='No VERA decisions/checkpoints read. Held outside public repo until all 900 decisions are fixed.'
    )
    with open(meta_path, 'w', encoding='utf-8', newline='\n') as f:
        f.write(json.dumps(meta, indent=2) + '\n')
    print(json.dumps({k: meta[k] for k in ('row_count', 'output_sha256', 'title_checks', 'abstract_checks', 'pubType_counts', 'domain_counts')}, ensure_ascii=False))


if __name__ == '__main__':
    main()
