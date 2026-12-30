"""HD-17.16C: gold v2.1 metadata corrections per VERA HD-17.16B review (GOLD-01..05).
Decisions unchanged (include/exclude/uncertain copied). Raw codes unchanged. v2 kept.
"""
import csv, pathlib
ROOT = pathlib.Path('.').resolve(); SCR = ROOT / 'screening'
rows = list(csv.DictReader(open(SCR / 'calibration_gold_v2.csv', encoding='utf-8')))
assert len(rows) == 180
changes = []
out = []
for r in rows:
    sid = r['sample_id']; code = r['reason_code_canonical_v2']; design = r['design_v2']
    new = dict(r)
    new['reason_code_v21'] = code
    new['design_v21'] = design
    new['uncertainty_reason_v21'] = ''
    new['allocation_v21'] = ''
    new['clinical_context_v21'] = 'not_applicable'
    new['safety_topic_v21'] = 'not_applicable'
    # GOLD-04: separate actual design from uncertainty reason for U02-derived design values
    if design in ('design_or_methods_unclear', 'relevance_or_outcomes_unclear'):
        new['design_v21'] = 'not_reported'
    if r['reason_code_raw'] == 'U02':
        new['uncertainty_reason_v21'] = {'UNC_PROTOCOL': 'protocol_only', 'UNC_DESIGN': 'design_or_methods_unclear',
                                         'UNC_RELEVANCE': 'relevance_or_outcomes_unclear'}.get(code, '')
    if r['reason_code_raw'] == 'U03':
        new['uncertainty_reason_v21'] = 'corrigendum'
    # GOLD-01: CAL-008 controlled crossover, allocation unknown
    if sid == 'CAL-008':
        new['design_v21'] = 'controlled_crossover'; new['allocation_v21'] = 'unknown'
        changes.append(dict(sample_id=sid, field='design_v21/allocation_v21', old=design + '/', new='controlled_crossover/unknown',
                            reason='GOLD-01: randomization not established'))
    # GOLD-02: CAL-033 -> UNC_DESIGN
    if sid == 'CAL-033':
        new['reason_code_v21'] = 'UNC_DESIGN'; new['uncertainty_reason_v21'] = 'comparator_unclear'
        changes.append(dict(sample_id=sid, field='reason_code_v21', old=code, new='UNC_DESIGN',
                            reason='GOLD-02: comparator unknown -> design/methods uncertainty'))
    # GOLD-03: CAL-131 -> UNC_RELEVANCE, design is scoping review
    if sid == 'CAL-131':
        new['reason_code_v21'] = 'UNC_RELEVANCE'; new['uncertainty_reason_v21'] = 'relevant_outcomes_unclear'
        new['design_v21'] = 'scoping_review'
        changes.append(dict(sample_id=sid, field='reason_code_v21/design_v21', old=code + '/' + design, new='UNC_RELEVANCE/scoping_review',
                            reason='GOLD-03: design known (scoping review); uncertainty concerns outcomes'))
    # GOLD-05: independent clinical / safety attributes (from v2 track codes / notes)
    if code in ('INC_CLINICAL_FEASIBILITY',):
        new['clinical_context_v21'] = 'clinical_feasibility'; new['safety_topic_v21'] = 'not_primary'
    if code == 'INC_SAFETY_CONTEXT':
        new['clinical_context_v21'] = 'context_only'; new['safety_topic_v21'] = 'yes'
    out.append(new)

cols = list(rows[0].keys()) + ['reason_code_v21', 'design_v21', 'uncertainty_reason_v21', 'allocation_v21', 'clinical_context_v21', 'safety_topic_v21']
with open(SCR / 'calibration_gold_v2.1.csv', 'w', encoding='utf-8', newline='') as f:
    w = csv.DictWriter(f, fieldnames=cols); w.writeheader()
    for o in out: w.writerow({k: o.get(k, '') for k in cols})
with open(SCR / 'calibration_gold_v2.1_changes.csv', 'w', encoding='utf-8', newline='') as f:
    w = csv.DictWriter(f, fieldnames=['sample_id', 'field', 'old', 'new', 'reason']); w.writeheader(); w.writerows(changes)
print('gold v2.1 rows', len(out), 'changes', len(changes))
from collections import Counter
print('codes v21', dict(Counter(o['reason_code_v21'] for o in out)))
