"""HD-17.16C — fixed evaluator for classifier v0.2.0 on gold v2.1 (EVAL-01..08)."""
import csv, hashlib, json, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import evaluator_lib as E

HERE = pathlib.Path(__file__).resolve().parent
OUT = HERE / 'classifier_v0_2'
REPO = HERE.parent.parent.parent
gold_rows = list(csv.DictReader(open(HERE / 'calibration_gold_v2.1.csv', encoding='utf-8')))
gold = {r['sample_id']: r for r in gold_rows}
header, rows, width_errors = E.read_csv_rows(OUT / 'predictions_v0_2.csv')
required = ['sample_id', 'domain', 'decision_pred', 'reason_code_pred', 'design_pred', 'track_pred',
            'evidence_field', 'evidence_start', 'evidence_end', 'evidence_quote', 'rule_ids', 'elapsed_ms',
            'excluded_from_dataset']
fmt_errors = list(width_errors) + E.validate_predictions(header, rows, required)
idx = {c: header.index(c) for c in header}
pred = {}
dup_rows = []
seen = set()
for r in rows:
    if len(r) != len(header): continue
    sid = r[idx['sample_id']]
    if sid in seen: dup_rows.append(sid)
    seen.add(sid)
    pred[sid] = {c: r[idx[c]] for c in header}
ids = sorted(gold)
missing = sorted(set(ids) - set(pred)); extra = sorted(set(pred) - set(ids)); dup = len(rows) - len(seen)
# canonical invariance & auto-excluded from actual outputs
meta = json.load(open(OUT / 'predictions_v0_2_run_meta.json'))
cur_hashes = {str(HERE / 'calibration_sample.csv'): E.sha256_file(HERE / 'calibration_sample.csv'),
              str(HERE.parent / 'dedup_checkpoint.csv'): E.sha256_file(HERE.parent / 'dedup_checkpoint.csv')}
before = meta.get('input_sha256_before', {}); after = meta.get('input_sha256_after', {})
canonical_unchanged = (before == after) and all(cur_hashes.get(k) == before.get(k) for k in cur_hashes)
auto_excluded = sum(1 for r in rows if len(r) == len(header) and r[idx['excluded_from_dataset']].strip().lower() == 'true')
gold_dec = {s: gold[s]['decision'] for s in ids if s in gold}
pred_dec = {s: pred[s]['decision_pred'] for s in ids if s in pred}
conf = E.confusion(gold_dec, pred_dec, [s for s in ids if s in pred_dec])
n = len([s for s in ids if s in pred_dec])
per_class = E.per_class_metrics(conf, n)
acc = round(sum(conf[c][c] for c in E.DEF_DECISIONS) / max(n, 1), 4)
adv_gold = [s for s in ids if gold_dec.get(s) in ('include', 'uncertain')]
adv_pred_set = {s for s in ids if pred_dec.get(s) in ('include', 'uncertain')}
adv_inter = [s for s in adv_gold if s in adv_pred_set]
adv_false_excl = [s for s in adv_gold if pred_dec.get(s) == 'exclude']
by_dom = {}
for d in sorted(set(gold[s]['domain'] for s in ids)):
    dd = [s for s in ids if gold[s]['domain'] == d and s in pred_dec]
    c2 = E.confusion(gold_dec, pred_dec, dd)
    gadv = [s for s in dd if gold_dec[s] in ('include', 'uncertain')]
    by_dom[d] = dict(n=len(dd), accuracy=round(sum(c2[c][c] for c in E.DEF_DECISIONS) / max(len(dd), 1), 4), confusion=c2,
                     advance_recall=round(len([s for s in gadv if s in adv_pred_set]) / max(len(gadv), 1), 4),
                     false_exclusions_advance=len([s for s in gadv if pred_dec.get(s) == 'exclude']))
code_v21_agree = sum(1 for s in ids if s in pred and pred[s]['reason_code_pred'] == gold[s]['reason_code_v21'])
code_track_ok = sum(1 for s in ids if s in pred and ((pred[s]['reason_code_pred'].startswith('INC_') and pred[s]['decision_pred'] == 'include') or
                                                   (pred[s]['reason_code_pred'].startswith('EXC_') and pred[s]['decision_pred'] == 'exclude') or
                                                   (pred[s]['reason_code_pred'].startswith('UNC_') and pred[s]['decision_pred'] == 'uncertain')))
design_exact = sum(1 for s in ids if s in pred and E.norm_design(pred[s]['design_pred']) == E.norm_design(gold[s]['design_v21']))
design_family = sum(1 for s in ids if s in pred and E.design_family(pred[s]['design_pred']) == E.design_family(gold[s]['design_v21']))
metrics = dict(
    classifier_version=meta['classifier_version'], n=n, accuracy=acc, confusion=conf, per_class_one_vs_rest=per_class,
    advance=dict(gold_advance=len(adv_gold), pred_advance=len(adv_pred_set), intersection=len(adv_inter),
                 advance_sensitivity=round(len(adv_inter) / max(len(adv_gold), 1), 4),
                 advance_sensitivity_ci95=E.wilson(len(adv_inter), len(adv_gold)),
                 false_exclusion_of_advance=len(adv_false_excl), false_exclusion_ids=adv_false_excl),
    by_domain=by_dom,
    consistency=dict(reason_code_track_consistent=round(code_track_ok / max(n, 1), 4),
                     reason_code_exact_agreement_gold_v2_1=round(code_v21_agree / max(n, 1), 4),
                     design_exact_agreement=round(design_exact / max(n, 1), 4),
                     design_family_agreement=round(design_family / max(n, 1), 4)),
    timing=dict(total_ms=meta['total_ms'], mean_ms_per_record=meta['mean_ms_per_record'], max_ms=meta['max_ms']),
    reproducibility=dict(decision_sha256=meta['decision_sha256']),
    validation=dict(format_errors=fmt_errors, format_valid=len(fmt_errors) == 0, duplicates=dup, duplicate_rows=dup_rows,
                    missing=missing, extra=extra, lost=len(missing), auto_excluded=auto_excluded,
                    canonical_unchanged=bool(canonical_unchanged), input_hashes_current=cur_hashes,
                    excluded_from_dataset_values=sorted(set(r[idx['excluded_from_dataset']] for r in rows if len(r) == len(header)))),
    notes='Internal calibration on 180 records (gold v2.1). Not independent validation. No gold/notes as inputs.')
(OUT / 'metrics_v0_2.json').write_text(json.dumps(metrics, indent=2) + '\n')
with open(OUT / 'confusion_matrix_v0_2.csv', 'w', encoding='utf-8', newline='') as f:
    w = csv.writer(f); w.writerow(['gold \\ pred', 'include', 'uncertain', 'exclude', 'total'])
    for g in E.DEF_DECISIONS: w.writerow([g] + [conf[g][p] for p in E.DEF_DECISIONS] + [sum(conf[g].values())])
    w.writerow(['total'] + [sum(conf[g][p] for g in E.DEF_DECISIONS) for p in E.DEF_DECISIONS] + [n])
# errors: decision, design, code mismatches
with open(OUT / 'errors_v0_2.csv', 'w', encoding='utf-8', newline='') as f:
    cols = ['sample_id', 'domain', 'gold_decision', 'pred_decision', 'decision_mismatch', 'gold_code_v21', 'pred_code', 'code_mismatch',
            'gold_design_v21', 'pred_design', 'design_mismatch', 'title', 'rule_ids', 'evidence_quote']
    w = csv.DictWriter(f, fieldnames=cols); w.writeheader()
    for s in ids:
        if s not in pred: continue
        g = gold[s]; p = pred[s]
        dm = g['decision'] != p['decision_pred']; cm = g['reason_code_v21'] != p['reason_code_pred']
        dsm = E.norm_design(g['design_v21']) != E.norm_design(p['design_pred'])
        if dm or cm or dsm:
            w.writerow(dict(sample_id=s, domain=g['domain'], gold_decision=g['decision'], pred_decision=p['decision_pred'],
                            decision_mismatch=str(dm).lower(), gold_code_v21=g['reason_code_v21'], pred_code=p['reason_code_pred'],
                            code_mismatch=str(cm).lower(), gold_design_v21=g['design_v21'], pred_design=p['design_pred'],
                            design_mismatch=str(dsm).lower(), title=g['title'], rule_ids=p['rule_ids'], evidence_quote=p['evidence_quote']))
print('accuracy', acc, 'n', n, 'errors fmt', len(fmt_errors), 'dup', dup, 'missing', len(missing), 'auto_excl', auto_excluded, 'canon_unchanged', canonical_unchanged)
print('ADV', json.dumps(metrics['advance']))
print('consistency', json.dumps(metrics['consistency']))
