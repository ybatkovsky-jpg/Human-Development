"""HD-17.16A: gold v2 taxonomy per VERA HD-17.16 review (2026-12-30). Keeps v1 and raw decisions unchanged.
Decision (include/exclude/uncertain) is copied unchanged from gold v1; only normalized taxonomy/design changes.
"""
import csv, pathlib

ROOT = pathlib.Path('.').resolve(); SCR = ROOT / 'screening'
rows = list(csv.DictReader(open(SCR / 'calibration_gold_v1.csv', encoding='utf-8')))
assert len(rows) == 180

PHY_DESIGN = {}
for x in ['001', '015', '030']: PHY_DESIGN['CAL-' + x] = ('systematic_review', 'INC_SR')
for x in ['004', '010', '013', '020', '021', '028']: PHY_DESIGN['CAL-' + x] = ('rct', 'INC_RCT')
PHY_DESIGN['CAL-008'] = ('controlled_crossover', 'INC_NRCT')
for x in ['002', '005', '011', '014', '016', '018', '024', '026', '029']: PHY_DESIGN['CAL-' + x] = ('observational', 'INC_OBS')

# I02 split: clinical feasibility vs safety context (from VERA notes)
I02_MAP = {
    'CAL-003': ('INC_CLINICAL_FEASIBILITY', 'single_arm_feasibility'),
    'CAL-062': ('INC_CLINICAL_FEASIBILITY', 'rct'),
    'CAL-087': ('INC_SAFETY_CONTEXT', 'observational'),
    'CAL-123': ('INC_SAFETY_CONTEXT', 'rct'),
    'CAL-128': ('INC_SAFETY_CONTEXT', 'controlled_crossover'),
    'CAL-132': ('INC_SAFETY_CONTEXT', 'rct'),
    'CAL-133': ('INC_SAFETY_CONTEXT', 'unspecified'),
    'CAL-135': ('INC_SAFETY_CONTEXT', 'comparative_unspecified'),
    'CAL-139': ('INC_SAFETY_CONTEXT', 'rct_crossover'),
    'CAL-141': ('INC_SAFETY_CONTEXT', 'unspecified'),
    'CAL-143': ('INC_SAFETY_CONTEXT', 'rct'),
    'CAL-148': ('INC_SAFETY_CONTEXT', 'observational'),
    'CAL-161': ('INC_SAFETY_CONTEXT', 'systematic_review'),
}
# U02 split (REJECT U02->UNC_PROTOCOL as universal): protocol-only subset vs design/methods vs relevance/outcomes
U02_PROTOCOL = {'CAL-007', 'CAL-022', 'CAL-025', 'CAL-064', 'CAL-072', 'CAL-088', 'CAL-102', 'CAL-114', 'CAL-134'}
U02_DESIGN = {'CAL-036', 'CAL-041', 'CAL-049', 'CAL-050', 'CAL-053', 'CAL-058', 'CAL-059', 'CAL-070', 'CAL-089', 'CAL-098',
              'CAL-106', 'CAL-111', 'CAL-131', 'CAL-165', 'CAL-172'}
# everything else U02 -> UNC_RELEVANCE (relevance/outcomes unclear)

out = []
for r in rows:
    sid = r['sample_id']; raw = r['reason_code_raw']; dec = r['decision']
    code = r['reason_code_canonical']; design = r['design']; track = r['track']
    basis = 'v1'
    if raw == 'I01':
        d = PHY_DESIGN.get(sid)
        if d:
            design, code = d; track = 'core'; basis = 'vera_hd17_16_phy_design_from_notes'
    elif raw == 'I02':
        code, design = I02_MAP[sid]; track = 'clinical_safety'; basis = 'vera_hd17_16_i02_split'
    elif raw == 'E04':
        code = 'EXC_DESIGN'; track = 'excluded'; design = 'narrative_or_nonempirical'; basis = 'vera_hd17_16_broaden_design_exclusion'
    elif raw == 'U02':
        track = 'uncertain'
        if sid in U02_PROTOCOL:
            code = 'UNC_PROTOCOL'; design = 'protocol_only'; basis = 'vera_hd17_16_u02_split_protocol'
        elif sid in U02_DESIGN:
            code = 'UNC_DESIGN'; design = 'design_or_methods_unclear'; basis = 'vera_hd17_16_u02_split_design'
        else:
            code = 'UNC_RELEVANCE'; design = 'relevance_or_outcomes_unclear'; basis = 'vera_hd17_16_u02_split_relevance'
    elif raw == 'U03':
        code = 'UNC_CORRIGENDUM'; design = 'corrigendum'; basis = 'record_specific_only'
    out.append({**r, 'reason_code_canonical_v2': code, 'design_v2': design, 'track_v2': track, 'taxonomy_basis': basis})

cols = ['sample_id', 'domain', 'pmid', 'doi', 'title', 'decision', 'reason_code_raw', 'reason_code_canonical_v1',
        'reason_code_canonical_v2', 'design_v2', 'track_v2', 'taxonomy_basis', 'evidence_locator', 'notes', 'assessor', 'date']
with open(SCR / 'calibration_gold_v2.csv', 'w', encoding='utf-8', newline='') as f:
    w = csv.DictWriter(f, fieldnames=cols); w.writeheader()
    for o in out:
        o['reason_code_canonical_v1'] = o.get('reason_code_canonical', '')
        w.writerow({k: o.get(k, '') for k in cols})
print('gold v2 rows', len(out))
from collections import Counter
print('v2 codes', dict(Counter(o['reason_code_canonical_v2'] for o in out)))
