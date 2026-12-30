"""HD-17.16E P0: full gold v1/v2/v2.1 consistency verification (Lev)."""
import csv, json, pathlib
SCR = pathlib.Path('.').resolve() / 'screening'
v1 = list(csv.DictReader(open(SCR / 'calibration_gold_v1.csv', encoding='utf-8')))
v2 = list(csv.DictReader(open(SCR / 'calibration_gold_v2.csv', encoding='utf-8')))
v21 = list(csv.DictReader(open(SCR / 'calibration_gold_v2.1.csv', encoding='utf-8')))
g1 = {r['sample_id']: r for r in v1}; g2 = {r['sample_id']: r for r in v2}; g21 = {r['sample_id']: r for r in v21}
errors = []
ids = sorted(g1)
if not (len(v1) == len(v2) == len(v21) == 180): errors.append('row count')
if set(g1) != set(g2) != set(g21) or len(g21) != 180: errors.append('id sets')
for s in ids:
    a, b, c = g1[s], g2[s], g21[s]
    if not (a['decision'] == b['decision'] == c['decision']): errors.append('decision changed ' + s)
    if not (a['reason_code_raw'] == b['reason_code_raw'] == c['reason_code_raw']): errors.append('raw code changed ' + s)
    if b['reason_code_canonical_v1'] != a['reason_code_canonical']: errors.append('v2 canonical v1 mismatch ' + s)
# v2 -> v2.1 diffs must be covered by change log or systematic v2.1 columns only
chg = list(csv.DictReader(open(SCR / 'calibration_gold_v2.1_changes.csv', encoding='utf-8')))
chg_ids = {r['sample_id'] for r in chg}
for s in ids:
    b, c = g2[s], g21[s]
    if b['reason_code_canonical_v2'] != c['reason_code_v21'] and s not in chg_ids:
        errors.append('code change not logged ' + s)
    if b['design_v2'] != c['design_v21'] and s not in chg_ids:
        # systematic design/uncertainty split from GOLD-04 (design_or_methods_unclear etc.)
        if b['design_v2'] not in ('design_or_methods_unclear', 'relevance_or_outcomes_unclear'):
            errors.append('design change not logged ' + s)
    if c['reason_code_v21'] == 'EXC_NONHUMAN' and s not in ('CAL-125', 'CAL-140'): errors.append('unexpected nonhuman ' + s)
# 09/44 etc expected corrections
expected = {'CAL-008': ('INC_NRCT', 'controlled_crossover'), 'CAL-033': ('UNC_DESIGN', None), 'CAL-131': ('UNC_RELEVANCE', 'scoping_review')}
for s, (code, design) in expected.items():
    c = g21[s]
    if c['reason_code_v21'] != code: errors.append('expected code ' + s)
    if design and c['design_v21'] != design: errors.append('expected design ' + s)
# counts
from collections import Counter
res = dict(n=len(v21), errors=errors, decisions=dict(Counter(r['decision'] for r in v21)),
           raw_codes=dict(Counter(r['reason_code_raw'] for r in v21)),
           v21_codes=dict(Counter(r['reason_code_v21'] for r in v21)),
           changes_logged=len(chg), change_ids=sorted(chg_ids),
           v1_v2_decision_changes=sum(1 for s in ids if g1[s]['decision'] != g2[s]['decision']),
           v2_v21_decision_changes=sum(1 for s in ids if g2[s]['decision'] != g21[s]['decision']))
(SCR / 'gold_v21_verification.json').write_text(json.dumps(res, indent=2) + '\n')
print(json.dumps(res, indent=1))
