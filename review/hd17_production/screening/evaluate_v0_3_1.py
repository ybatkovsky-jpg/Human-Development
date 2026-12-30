"""HD-17.16E — evaluator for classifier v0.3.0 on gold v2.1 (EVAL-C01..05 included)."""
import csv, json, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import evaluator_lib as E

HERE = pathlib.Path(__file__).resolve().parent
OUT = HERE / 'classifier_v0_3_1'
REPO = HERE.parent.parent.parent
gold_rows = list(csv.DictReader(open(HERE / 'calibration_gold_v2.1.csv', encoding='utf-8')))
gold = {r['sample_id']: r for r in gold_rows}
header, rows, width_errors = E.read_csv_rows(OUT / 'predictions_v0_3_1.csv')
required = ['sample_id', 'domain', 'decision_pred', 'reason_code_pred', 'design_pred', 'track_pred', 'population_pred',
            'evidence_field', 'evidence_start', 'evidence_end', 'evidence_quote', 'relevance_evidence_field',
            'relevance_evidence_start', 'relevance_evidence_end', 'relevance_evidence_quote', 'rule_ids', 'elapsed_ms',
            'excluded_from_dataset']
rules = json.load(open(HERE / 'rules_v0_3.json', encoding='utf-8'))
allowed_reasons = set(rules['code_by_design'].values()) | set(rules['uncertain_code_by_design'].values()) | {rules['safety_code'], rules['clinical_code'], rules['unknown_code'], rules['mixed_population_code'], 'EXC_NONHUMAN', 'UNC_RELEVANCE'}
fmt_errors = list(width_errors) + E.validate_predictions(header, rows, required, allowed_reasons=allowed_reasons)
sample_rows_for_ev = list(csv.DictReader(open(HERE / 'calibration_sample.csv', encoding='utf-8')))
pred_rows_list = [dict(zip(header, r)) for r in rows if len(r) == len(header)]
evidence_errors = E.verify_evidence_spans(sample_rows_for_ev, pred_rows_list)
fmt_errors += evidence_errors
idx = {c: header.index(c) for c in header}
pred = {}; seen = set(); dup_rows = []
for r in rows:
    if len(r) != len(header): continue
    sid = r[idx['sample_id']]
    if sid in seen: dup_rows.append(sid)
    seen.add(sid)
    pred[sid] = {c: r[idx[c]] for c in header}
ids = sorted(gold)
missing = sorted(set(ids) - set(pred)); extra = sorted(set(pred) - set(ids)); dup = len(rows) - len(seen)
meta = json.load(open(OUT / 'predictions_v0_3_1_run_meta.json'))
cur = {str(HERE / 'calibration_sample.csv'): E.sha256_file(HERE / 'calibration_sample.csv'),
       str(HERE.parent / 'dedup_checkpoint.csv'): E.sha256_file(HERE.parent / 'dedup_checkpoint.csv'),
       str(HERE / 'rules_v0_3.json'): E.sha256_file(HERE / 'rules_v0_3.json')}
before = meta.get('input_sha256_before', {}); after = meta.get('input_sha256_after', {})
canonical_unchanged = (before == after) and all(cur.get(k) == before.get(k) for k in cur)
auto_excluded = sum(1 for r in rows if len(r) == len(header) and r[idx['excluded_from_dataset']].strip().lower() == 'true')
gold_dec = {s: gold[s]['decision'] for s in ids}
pred_dec = {s: pred[s]['decision_pred'] for s in ids if s in pred}
conf = E.confusion(gold_dec, pred_dec, [s for s in ids if s in pred_dec])
n = len([s for s in ids if s in pred_dec]); per_class = E.per_class_metrics(conf, n)
acc = round(sum(conf[c][c] for c in E.DEF_DECISIONS) / max(n, 1), 4)
adv_gold = [s for s in ids if gold_dec.get(s) in ('include', 'uncertain')]
adv_pred = {s for s in ids if pred_dec.get(s) in ('include', 'uncertain')}
adv_inter = [s for s in adv_gold if s in adv_pred]
adv_false = [s for s in adv_gold if pred_dec.get(s) == 'exclude']
by_dom = {}
for d in sorted(set(gold[s]['domain'] for s in ids)):
    dd = [s for s in ids if gold[s]['domain'] == d and s in pred_dec]
    c2 = E.confusion(gold_dec, pred_dec, dd)
    gadv = [s for s in dd if gold_dec[s] in ('include', 'uncertain')]
    by_dom[d] = dict(n=len(dd), accuracy=round(sum(c2[c][c] for c in E.DEF_DECISIONS) / max(len(dd), 1), 4), confusion=c2,
                     advance_recall=round(len([s for s in gadv if s in adv_pred]) / max(len(gadv), 1), 4),
                     false_exclusions_advance=len([s for s in gadv if pred_dec.get(s) == 'exclude']))
code_agree = sum(1 for s in ids if s in pred and pred[s]['reason_code_pred'] == gold[s]['reason_code_v21'])
code_track = sum(1 for s in ids if s in pred and ((pred[s]['reason_code_pred'].startswith('INC_') and pred[s]['decision_pred'] == 'include') or
                                                  (pred[s]['reason_code_pred'].startswith('EXC_') and pred[s]['decision_pred'] == 'exclude') or
                                                  (pred[s]['reason_code_pred'].startswith('UNC_') and pred[s]['decision_pred'] == 'uncertain')))
design_exact = sum(1 for s in ids if s in pred and E.norm_design(pred[s]['design_pred']) == E.norm_design(gold[s]['design_v21']))
design_family = sum(1 for s in ids if s in pred and E.design_family(pred[s]['design_pred']) == E.design_family(gold[s]['design_v21']))
metrics = dict(classifier_version=meta['classifier_version'], n=n, accuracy=acc, confusion=conf, per_class_one_vs_rest=per_class,
    advance=dict(gold_advance=len(adv_gold), pred_advance=len(adv_pred), intersection=len(adv_inter),
                 advance_sensitivity=round(len(adv_inter) / max(len(adv_gold), 1), 4),
                 advance_sensitivity_ci95=E.wilson(len(adv_inter), len(adv_gold)),
                 false_exclusion_of_advance=len(adv_false), false_exclusion_ids=adv_false),
    by_domain=by_dom,
    consistency=dict(reason_code_track_consistent=round(code_track / max(n, 1), 4),
                     reason_code_exact_agreement_gold_v2_1=round(code_agree / max(n, 1), 4),
                     design_exact_agreement=round(design_exact / max(n, 1), 4),
                     design_family_agreement=round(design_family / max(n, 1), 4)),
    timing=dict(total_ms=meta['total_ms'], mean_ms_per_record=meta['mean_ms_per_record'], max_ms=meta['max_ms']),
    reproducibility=dict(decision_sha256=meta['decision_sha256']),
    validation=dict(format_errors=fmt_errors, format_valid=len(fmt_errors) == 0, duplicates=dup, duplicate_rows=dup_rows,
                    missing=missing, extra=extra, lost=len(missing), auto_excluded=auto_excluded,
                    canonical_unchanged=bool(canonical_unchanged), input_hashes_current=cur, evidence_errors=len(evidence_errors)),
    notes='Internal calibration on 180 records (gold v2.1). Not independent validation. No gold/notes as inputs.')
(OUT / 'metrics_v0_3_1.json').write_text(json.dumps(metrics, indent=2) + '\n')
with open(OUT / 'confusion_matrix_v0_3_1.csv', 'w', encoding='utf-8', newline='') as f:
    w = csv.writer(f); w.writerow(['gold \\ pred', 'include', 'uncertain', 'exclude', 'total'])
    for g in E.DEF_DECISIONS: w.writerow([g] + [conf[g][p] for p in E.DEF_DECISIONS] + [sum(conf[g].values())])
    w.writerow(['total'] + [sum(conf[g][p] for g in E.DEF_DECISIONS) for p in E.DEF_DECISIONS] + [n])
with open(OUT / 'errors_v0_3_1.csv', 'w', encoding='utf-8', newline='') as f:
    cols = ['sample_id', 'domain', 'gold_decision', 'pred_decision', 'decision_mismatch', 'gold_code_v21', 'pred_code', 'code_mismatch',
            'gold_design_v21', 'pred_design', 'design_mismatch', 'title', 'rule_ids', 'evidence_quote']
    w = csv.DictWriter(f, fieldnames=cols); w.writeheader()
    for s in ids:
        if s not in pred: continue
        g = gold[s]; p = pred[s]
        dm = g['decision'] != p['decision_pred']; cm = g['reason_code_v21'] != p['reason_code_pred']; dsm = E.norm_design(g['design_v21']) != E.norm_design(p['design_pred'])
        if dm or cm or dsm:
            w.writerow(dict(sample_id=s, domain=g['domain'], gold_decision=g['decision'], pred_decision=p['decision_pred'],
                            decision_mismatch=str(dm).lower(), gold_code_v21=g['reason_code_v21'], pred_code=p['reason_code_pred'],
                            code_mismatch=str(cm).lower(), gold_design_v21=g['design_v21'], pred_design=p['design_pred'],
                            design_mismatch=str(dsm).lower(), title=g['title'], rule_ids=p['rule_ids'], evidence_quote=p['evidence_quote']))
print('accuracy', acc, 'n', n, 'errors fmt', len(fmt_errors), 'dup', dup, 'missing', len(missing), 'auto_excl', auto_excluded, 'canon', canonical_unchanged)
print('ADV', json.dumps(metrics['advance'])); print('consistency', json.dumps(metrics['consistency']))
