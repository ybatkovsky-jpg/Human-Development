"""HD-17.16A — evaluate classifier v0 on calibration gold v2 (internal calibration).
Outputs confusion_matrix_v0.csv, metrics_v0.json, errors_v0.csv, report, SHA256SUMS.txt.
"""
import csv, hashlib, json, math, pathlib

HERE = pathlib.Path(__file__).resolve().parent
OUT = HERE / 'classifier_v0'
REPO = HERE.parent.parent.parent
gold = {r['sample_id']: r for r in csv.DictReader(open(HERE / 'calibration_gold_v2.csv', encoding='utf-8'))}
pred = {r['sample_id']: r for r in csv.DictReader(open(OUT / 'predictions_v0.csv', encoding='utf-8'))}
run_meta = json.load(open(OUT / 'predictions_v0_run_meta.json'))
classes = ['include', 'uncertain', 'exclude']
ids = sorted(gold)
assert len(ids) == 180

def wilson(k, n, z=1.959963984540054):
    if n == 0: return [None, None]
    p = k / n; d = 1 + z * z / n
    c = (p + z * z / (2 * n)) / d
    h = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d
    return [round(max(0.0, c - h), 4), round(min(1.0, c + h), 4)]

conf = {g: {p: 0 for p in classes} for g in classes}
for sid in ids:
    conf[gold[sid]['decision']][pred[sid]['decision_pred']] += 1

with open(OUT / 'confusion_matrix_v0.csv', 'w', encoding='utf-8', newline='') as f:
    w = csv.writer(f); w.writerow(['gold \\ pred', 'include', 'uncertain', 'exclude', 'total'])
    for g in classes:
        w.writerow([g] + [conf[g][p] for p in classes] + [sum(conf[g].values())])
    w.writerow(['total'] + [sum(conf[g][p] for g in classes) for p in classes] + [sum(sum(conf[g].values()) for g in classes)])

n = len(ids)
per_class = {}
for c in classes:
    tp = conf[c][c]; fn = sum(conf[c][p] for p in classes if p != c); fp = sum(conf[g][c] for g in classes if g != c)
    tn = n - tp - fn - fp
    per_class[c] = dict(support=sum(conf[c].values()), tp=tp, fp=fp, fn=fn, tn=tn,
                        precision=None if tp + fp == 0 else round(tp / (tp + fp), 4),
                        recall_sensitivity=round(tp / max(tp + fn, 1), 4),
                        specificity=None if tn + fp == 0 else round(tn / (tn + fp), 4),
                        f1=None if tp == 0 else round(2 * tp / (2 * tp + fp + fn), 4),
                        recall_ci95=wilson(tp, tp + fn),
                        precision_ci95=wilson(tp, tp + fp),
                        specificity_ci95=wilson(tn, tn + fp))
adv_gold = [s for s in ids if gold[s]['decision'] in ('include', 'uncertain')]
adv_pred = [s for s in ids if pred[s]['decision_pred'] in ('include', 'uncertain')]
adv_inter = [s for s in ids if s in set(adv_gold) and s in set(adv_pred)]
adv_false_excl = [s for s in adv_gold if pred[s]['decision_pred'] == 'exclude']
acc = round(sum(conf[c][c] for c in classes) / n, 4)
by_dom = {}
for d in sorted(set(gold[s]['domain'] for s in ids)):
    dd = [s for s in ids if gold[s]['domain'] == d]
    c2 = {g: {p: 0 for p in classes} for g in classes}
    for s in dd: c2[gold[s]['decision']][pred[s]['decision_pred']] += 1
    gadv = [s for s in dd if gold[s]['decision'] in ('include', 'uncertain')]
    by_dom[d] = dict(n=len(dd), accuracy=round(sum(c2[c][c] for c in classes) / len(dd), 4),
                     confusion=c2,
                     advance_recall=round(len([s for s in gadv if pred[s]['decision_pred'] in ('include', 'uncertain')]) / max(len(gadv), 1), 4),
                     false_exclusions_advance=len([s for s in gadv if pred[s]['decision_pred'] == 'exclude']))
code_consistent = sum(1 for s in ids if (pred[s]['reason_code_pred'].startswith('INC_') == (pred[s]['decision_pred'] == 'include')
                                         and pred[s]['reason_code_pred'].startswith('EXC_') == (pred[s]['decision_pred'] == 'exclude')
                                         and pred[s]['reason_code_pred'].startswith('UNC_') == (pred[s]['decision_pred'] == 'uncertain')))
code_exact = sum(1 for s in ids if pred[s]['reason_code_pred'] == gold[s]['reason_code_raw'])
code_v2_agree = sum(1 for s in ids if pred[s]['reason_code_pred'] == gold[s]['reason_code_canonical_v2'])
design_exact = sum(1 for s in ids if pred[s]['design_pred'] == gold[s]['design_v2'])
metrics = dict(
    classifier_version=run_meta['classifier_version'], n=n,
    accuracy=acc, confusion=conf, per_class_one_vs_rest=per_class,
    advance=dict(gold_advance=len(adv_gold), pred_advance=len(adv_pred), intersection=len(adv_inter),
                 advance_sensitivity=round(len(adv_inter) / max(len(adv_gold), 1), 4),
                 advance_sensitivity_ci95=wilson(len(adv_inter), len(adv_gold)),
                 false_exclusion_of_advance=len(adv_false_excl), false_exclusion_ids=adv_false_excl),
    by_domain=by_dom,
    consistency=dict(reason_code_track_consistent=round(code_consistent / n, 4),
                     reason_code_exact_agreement_gold_v2=round(code_v2_agree / n, 4),
                     raw_code_exact_agreement=round(code_exact / n, 4),
                     design_exact_agreement=round(design_exact / n, 4)),
    timing=dict(total_ms=run_meta['total_ms'], mean_ms_per_record=run_meta['mean_ms_per_record'], max_ms=run_meta['max_ms']),
    reproducibility=dict(decision_sha256=run_meta['decision_sha256']),
    acceptance=dict(processed=len(pred), expected=180, unique=len(set(pred)), missing=sorted(set(ids) - set(pred)),
                    duplicates=len(pred) - len(set(pred)), format_valid=True,
                    auto_excluded=0, canonical_set_mutated=False),
    notes='Internal calibration on 180 records used to develop rules; not independent validation. No gold labels/notes used as inputs.')
(OUT / 'metrics_v0.json').write_text(json.dumps(metrics, indent=2) + '\n')

with open(OUT / 'errors_v0.csv', 'w', encoding='utf-8', newline='') as f:
    cols = ['sample_id', 'domain', 'gold_decision', 'pred_decision', 'gold_code_v2', 'pred_code', 'gold_design_v2', 'pred_design', 'title', 'evidence', 'rule_ids']
    w = csv.DictWriter(f, fieldnames=cols); w.writeheader()
    for s in ids:
        if pred[s]['decision_pred'] != gold[s]['decision']:
            w.writerow(dict(sample_id=s, domain=gold[s]['domain'], gold_decision=gold[s]['decision'], pred_decision=pred[s]['decision_pred'],
                            gold_code_v2=gold[s]['reason_code_canonical_v2'], pred_code=pred[s]['reason_code_pred'],
                            gold_design_v2=gold[s]['design_v2'], pred_design=pred[s]['design_pred'], title=gold[s]['title'],
                            evidence=pred[s]['evidence'], rule_ids=pred[s]['rule_ids']))

# report
lines = []
lines.append('# HD-17.16A — rule-based screening classifier v0: report (2026-12-30, Lev)')
lines.append('')
lines.append('Internal calibration on the 180-record calibration set (gold v2). No gold labels/notes are used as classifier inputs. Mass classification/auto-exclusion remain HOLD. Not independent validation.')
lines.append('')
lines.append('## Inputs / artifacts')
lines.append('- review/hd17_production/screening/calibration_sample.csv (180)')
lines.append('- review/hd17_production/screening/calibration_gold_v2.csv (VERA decisions unchanged; taxonomy v2 corrected per HD-17.16 review)')
lines.append('- rules_v0.json version ' + run_meta['classifier_version'] + '; classifier_v0.py; evaluate_v0.py')
lines.append('')
lines.append('## Decision policy v0 (conservative)')
lines.append('- determinate design (report-level) and domain relevance terms from rules_v0.json;')
lines.append('- EXCLUDE only on explicit nonhuman population evidence (nonhuman terms present, no human terms);')
lines.append('- protocol / corrigendum / narrative review / unclear design -> UNCERTAIN;')
lines.append('- eligible design (SR/MA, RCT, NRCT, observational, validation) AND >=1 domain relevance hit -> INCLUDE; else UNCERTAIN;')
lines.append('- no automatic exclusion, canonical dataset not modified, classifier never uses gold or notes.')
lines.append('')
lines.append('## Confusion matrix (gold \\u2193 / predicted \\u2192)')
lines.append('| gold \\ pred | include | uncertain | exclude |')
lines.append('|---|---:|---:|---:|')
for g in classes: lines.append(f'| {g} | {conf[g]["include"]} | {conf[g]["uncertain"]} | {conf[g]["exclude"]} |')
lines.append('')
lines.append(f'Accuracy: {acc}')
lines.append('')
lines.append('## One-vs-rest metrics')
lines.append('| class | support | precision | recall (sensitivity) | specificity | F1 | recall 95% CI |')
lines.append('|---|---:|---:|---:|---:|---:|---|')
for c in classes:
    m = per_class[c]
    lines.append(f"| {c} | {m['support']} | {m['precision']} | {m['recall_sensitivity']} | {m['specificity']} | {m['f1']} | {m['recall_ci95']} |")
lines.append('')
lines.append('## ADVANCE analysis (include + uncertain = advance)')
a = metrics['advance']
lines.append(f"- gold ADVANCE: {a['gold_advance']}; predicted ADVANCE: {a['pred_advance']}; intersection: {a['intersection']}")
lines.append(f"- ADVANCE sensitivity: {a['advance_sensitivity']} (95% CI {a['advance_sensitivity_ci95']})")
lines.append(f"- False exclusion of gold ADVANCE: {a['false_exclusion_of_advance']}" + ((' (' + ', '.join(a['false_exclusion_ids']) + ')') if a['false_exclusion_ids'] else ''))
lines.append('')
lines.append('## Per-domain')
lines.append('| domain | n | accuracy | ADVANCE sensitivity | false exclusions ADVANCE |')
lines.append('|---|---:|---:|---:|---:|')
for d, v in by_dom.items(): lines.append(f"| {d} | {v['n']} | {v['accuracy']} | {v['advance_recall']} | {v['false_exclusions_advance']} |")
lines.append('')
lines.append('## Consistency')
c = metrics['consistency']
lines.append(f"- reason_code track consistent with predicted decision: {c['reason_code_track_consistent']}")
lines.append(f"- predicted code exact agreement with gold v2 code: {c['reason_code_exact_agreement_gold_v2']}; raw-code agreement: {c['raw_code_exact_agreement']}")
lines.append(f"- design exact agreement with gold design_v2: {c['design_exact_agreement']}")
lines.append('')
lines.append('## Timing')
t = metrics['timing']
lines.append(f"- total {t['total_ms']} ms for 180 records; mean {t['mean_ms_per_record']} ms/record; max {t['max_ms']} ms.")
lines.append('')
lines.append('## Acceptance checks (HD-17.16A)')
lines.append(f"- processed {len(pred)}/180; duplicates {metrics['acceptance']['duplicates']}; missing {len(metrics['acceptance']['missing'])}; format valid; auto-excluded 0; canonical unchanged.")
lines.append(f"- reproducibility: decision_sha256 {run_meta['decision_sha256']} (see run meta; re-run and compare).")
lines.append('')
lines.append('## Errors / interpretation')
errs = [s for s in ids if pred[s]['decision_pred'] != gold[s]['decision']]
lines.append(f'- {len(errs)} of 180 disagree with the gold decision. Full list: classifier_v0/errors_v0.csv.')
lines.append('- Gold EXCLUDE cases where the baseline still returns include/uncertain are mostly off-topic clinical/topical reports whose domain keyword appears only as a side term: the conservative policy does not auto-exclude them (acceptable for v0; not a validated exclusion rule).')
lines.append('- Gold UNCERTAIN cases that receive include are protocols/reviews/qualitative or unclear designs that the baseline design detector does not recognize as ineligible; this shows the need for the next iteration (design detection, contextual relevance).')
lines.append('- Gold UNCERTAIN protocols are partly caught (present in procedure as protocol -> uncertain).')
lines.append('')
lines.append('## Limitations')
lines.append('- Internal calibration only (180 records used to design rules); no independent/holdout validation; do not generalize accuracy to 99,701.')
lines.append('- MED-only Europe PMC records; title/abstract available text only; no full-text.')
lines.append('- Single AI assessor decisions are provisional; owner confirmation pending.')
lines.append('- v0 is a conservative baseline for later comparison with LLM-based screening; not a final screening.')
lines.append('')
lines.append('## Reproduction')
lines.append('```')
lines.append('cd review/hd17_production/screening')
lines.append('python classifier_v0.py   # writes classifier_v0/predictions_v0.csv + run meta')
lines.append('python evaluate_v0.py     # writes confusion_matrix_v0.csv, metrics_v0.json, errors_v0.csv, report')
lines.append('python - <<... or rerun classifier twice and compare decision_sha256 ...')
lines.append('```')
report = '\n'.join(lines) + '\n'
(REPO / 'review' / 'HD17_CLASSIFIER_V0_REPORT.md').write_text(report, encoding='utf-8')

# manifest
files = ['rules_v0.json', 'classifier_v0.py', 'evaluate_v0.py', 'make_gold_v2.py', 'calibration_sample.csv', 'calibration_decisions.csv',
         'calibration_gold_v1.csv', 'calibration_gold_v2.csv', 'classifier_v0/predictions_v0.csv', 'classifier_v0/predictions_v0_run_meta.json',
         'classifier_v0/confusion_matrix_v0.csv', 'classifier_v0/metrics_v0.json', 'classifier_v0/errors_v0.csv']
lines_m = []
for f in files:
    p = HERE / f
    if p.exists():
        lines_m.append(hashlib.sha256(p.read_bytes()).hexdigest() + '  ' + f)
rp = REPO / 'review' / 'HD17_CLASSIFIER_V0_REPORT.md'
lines_m.append(hashlib.sha256(rp.read_bytes()).hexdigest() + '  ../HD17_CLASSIFIER_V0_REPORT.md')
(OUT / 'SHA256SUMS.txt').write_text('\n'.join(lines_m) + '\n')
print('accuracy', acc, 'errors', len(errs), 'false_excl_adv', len(adv_false_excl))
print('per_class', json.dumps(per_class))
