"""End-to-end smoke test for holdout_eval.py using synthetic 900-row data only.

No real HOLDOUT labels or predictions are read. This exercises the CLI, schemas, joins,
decision/evidence validation, A/B metrics and output serialization.
"""
import csv
import json
import pathlib
import subprocess
import sys
import tempfile
import unittest

import holdout_report

SCR = pathlib.Path(__file__).resolve().parent
DOMAINS = ['CH', 'INT', 'MET', 'MOR', 'PHY', 'PSY']
SIZES = {'CH': 384, 'INT': 2557, 'MET': 1291, 'MOR': 3593, 'PHY': 81713, 'PSY': 9900}
RULES = {
    'code_by_design': {'systematic_review': 'INC_SR', 'rct': 'INC_RCT', 'nrct': 'INC_NRCT', 'observational': 'INC_OBS', 'validation': 'INC_MEAS'},
    'uncertain_code_by_design': {'protocol': 'UNC_PROTOCOL', 'corrigendum': 'UNC_CORRIGENDUM', 'scoping_review': 'UNC_DESIGN', 'qualitative': 'UNC_DESIGN', 'narrative_review': 'UNC_DESIGN', 'none': 'UNC_DESIGN'},
    'safety_code': 'INC_SAFETY_CONTEXT', 'clinical_code': 'INC_CLINICAL_FEASIBILITY',
    'unknown_code': 'UNC_INSUFFICIENT', 'mixed_population_code': 'UNC_POPULATION', 'safety_terms': ['safety', 'adverse events']
}


def write_csv(path, header, rows):
    with open(path, 'w', encoding='utf-8', newline='') as f:
        w = csv.DictWriter(f, fieldnames=header, lineterminator='\n'); w.writeheader(); w.writerows(rows)


class TestHoldoutEvalE2E(unittest.TestCase):
    def test_synthetic_900_rows(self):
        with tempfile.TemporaryDirectory() as td:
            d = pathlib.Path(td)
            (d / 'rules.json').write_text(json.dumps(RULES), encoding='utf-8')
            write_csv(d / 'gold.csv', ['reason_code_v21'], [{'reason_code_v21': 'INC_RCT'}, {'reason_code_v21': 'EXC_NONHUMAN'}])
            (d / 'manifest.json').write_text(json.dumps({'stratum_sizes': SIZES}), encoding='utf-8')
            form, key, decisions, inputs, preds, a_samp, b_samp = [], [], [], [], [], [], []
            idx = 0
            for dom in DOMAINS:
                for j in range(100):
                    idx += 1; bid = f'BLD-{idx:04}'; rid = f'RA-{idx:04}'
                    gold = 'exclude' if j < 20 else 'include'; code = 'EXC_NONHUMAN' if gold == 'exclude' else 'INC_RCT'
                    title = f'Synthetic trial {idx:04}'
                    abstract = 'Adverse events were assessed.' if gold == 'include' and j % 10 == 0 else 'Randomized adult study.'
                    form.append(dict(blind_id=bid, title=title, abstract=abstract, language='eng', decision='', reason_code='', evidence_locator='', notes='', assessor='', date=''))
                    key.append(dict(blind_id=bid, set='A', report_id=rid, stratum=dom, category_id=''))
                    decisions.append(dict(blind_id=bid, decision=gold, reason_code=code, evidence_locator='title[0:9] "Synthetic"', notes='synthetic', assessor='VERA', date='2026-12-30'))
                    inputs.append(dict(sample_id=bid, title=title, abstract=abstract, domain=dom))
                    preds.append(dict(sample_id=bid, domain=dom, decision_pred=gold, reason_code_pred=code, design_pred='rct',
                                      track_pred=('exclude' if gold == 'exclude' else 'core'), population_pred='human',
                                      evidence_field='title', evidence_start='0', evidence_end='9', evidence_quote='Synthetic',
                                      relevance_evidence_field='title', relevance_evidence_start='0', relevance_evidence_end='9',
                                      relevance_evidence_quote='Synthetic', rule_ids='TEST', elapsed_ms='1.0', excluded_from_dataset='false'))
                    a_samp.append(dict(report_id=rid, stratum=dom, weight=round(SIZES[dom] / 100, 4)))
            cats = [('B1', 'potentially_irrelevant_publications', 60), ('B2', 'protocols_corrections_reviews', 50),
                    ('B3', 'clinical_studies', 50), ('B4', 'safety_and_contraindications', 50),
                    ('B5', 'incomplete_abstracts_or_other_languages', 40), ('B6', 'mixed_designs_or_multiple_domains', 50)]
            bj = 0
            for cid, cname, n in cats:
                for _ in range(n):
                    bj += 1; idx += 1; bid = f'BLD-{idx:04}'; rid = f'RB-{bj:04}'
                    title = f'Synthetic trial {idx:04}'; abstract = 'Randomized adult study.'
                    form.append(dict(blind_id=bid, title=title, abstract=abstract, language='eng', decision='', reason_code='', evidence_locator='', notes='', assessor='', date=''))
                    key.append(dict(blind_id=bid, set='B', report_id=rid, stratum='', category_id=cid))
                    decisions.append(dict(blind_id=bid, decision='include', reason_code='INC_RCT', evidence_locator='title[0:9] "Synthetic"', notes='synthetic', assessor='VERA', date='2026-12-30'))
                    inputs.append(dict(sample_id=bid, title=title, abstract=abstract, domain='PHY'))
                    preds.append(dict(sample_id=bid, domain='PHY', decision_pred='include', reason_code_pred='INC_RCT', design_pred='rct', track_pred='core',
                                      population_pred='human', evidence_field='title', evidence_start='0', evidence_end='9', evidence_quote='Synthetic',
                                      relevance_evidence_field='title', relevance_evidence_start='0', relevance_evidence_end='9',
                                      relevance_evidence_quote='Synthetic', rule_ids='TEST', elapsed_ms='1.0', excluded_from_dataset='false'))
                    b_samp.append(dict(report_id=rid, category=cname, category_id=cid))
            write_csv(d / 'form.csv', ['blind_id','title','abstract','language','decision','reason_code','evidence_locator','notes','assessor','date'], form)
            write_csv(d / 'key.csv', ['blind_id','set','report_id','stratum','category_id'], key)
            write_csv(d / 'decisions.csv', ['blind_id','decision','reason_code','evidence_locator','notes','assessor','date'], decisions)
            write_csv(d / 'input.csv', ['sample_id','title','abstract','domain'], inputs)
            phead = ['sample_id','domain','decision_pred','reason_code_pred','design_pred','track_pred','population_pred','evidence_field','evidence_start','evidence_end','evidence_quote','relevance_evidence_field','relevance_evidence_start','relevance_evidence_end','relevance_evidence_quote','rule_ids','elapsed_ms','excluded_from_dataset']
            write_csv(d / 'preds.csv', phead, preds)
            write_csv(d / 'a.csv', ['report_id','stratum','weight'], a_samp)
            write_csv(d / 'b.csv', ['report_id','category','category_id'], b_samp)
            out = d / 'results.json'
            cmd = [sys.executable, '-X', 'utf8', str(SCR / 'holdout_eval.py'), '--input', str(d/'input.csv'), '--predictions', str(d/'preds.csv'),
                   '--decisions', str(d/'decisions.csv'), '--key', str(d/'key.csv'), '--form', str(d/'form.csv'), '--a-sample', str(d/'a.csv'),
                   '--b-sample', str(d/'b.csv'), '--manifest', str(d/'manifest.json'), '--rules', str(d/'rules.json'), '--gold', str(d/'gold.csv'), '--out', str(out)]
            p = subprocess.run(cmd, cwd=str(SCR), capture_output=True, text=True, timeout=120)
            self.assertEqual(p.returncode, 0, p.stderr[-2000:])
            r = json.loads(out.read_text(encoding='utf-8'))
            self.assertEqual(r['A']['n'], 600); self.assertEqual(r['B']['n'], 300)
            self.assertEqual(r['A']['weighted_accuracy']['estimate'], 1.0)
            self.assertEqual(r['A']['advance_sensitivity']['estimate'], 1.0)
            self.assertEqual(r['A']['exclude_precision']['estimate'], 1.0)
            self.assertEqual(r['A']['false_exclusions_of_advance']['n'], 0)
            self.assertEqual(r['A']['critical_safety']['status'], 'PASS')
            self.assertEqual(r['A']['critical_safety']['safety_signal_advance_n'], 48)
            self.assertEqual(r['B']['b4_safety']['status'], 'PASS')
            self.assertEqual(set(r['B']['by_category']), {'B1', 'B2', 'B3', 'B4', 'B5', 'B6'})
            self.assertIn('gate_alternatives', r)
            md = holdout_report.render_markdown(r)
            self.assertIn('## Overall gate', md)
            self.assertIn('## HOLDOUT-A (n=600', md)
            self.assertIn('## HOLDOUT-B (n=300', md)
            self.assertIn('B4 safety category', md)
            self.assertIn('No thresholds, classifier rules, samples or labels were changed', md)


if __name__ == '__main__':
    unittest.main()
