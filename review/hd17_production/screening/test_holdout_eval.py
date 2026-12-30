"""Synthetic tests for the HD-17.17C HOLDOUT evaluator (no real holdout labels/predictions)."""
import copy
import tempfile
import pathlib
import unittest

import holdout_eval as HE


def make_rows(n_per=10, correct=True):
    rows = []
    i = 0
    for h in ('CH', 'INT', 'MET', 'MOR', 'PHY', 'PSY'):
        for j in range(n_per):
            i += 1
            if j < n_per // 2:
                gold = 'include'
            elif j < n_per - max(1, n_per // 5):
                gold = 'uncertain'
            else:
                gold = 'exclude'
            pred = gold if correct else ('exclude' if gold == 'include' and j == 0 else gold)
            rows.append(dict(blind_id=f'BLD-{i:04}', stratum=h, gold=gold, pred=pred,
                             title='Adverse events of an exercise program' if j == 0 and h == 'PHY' else 'Neutral title',
                             abstract='Randomized study of adults.'))
    return rows


class TestHoldoutEval(unittest.TestCase):
    def test_precision_status_semantics(self):
        self.assertEqual(HE.precision_status(dict(estimate=None, lower=None)), 'INSUFFICIENT_EVIDENCE')
        self.assertEqual(HE.precision_status(dict(estimate=0.94, lower=0.80)), 'FAIL')
        self.assertEqual(HE.precision_status(dict(estimate=1.0, lower=0.80)), 'INSUFFICIENT_EVIDENCE')
        self.assertEqual(HE.precision_status(dict(estimate=0.97, lower=0.96)), 'PASS')

    def test_compute_A_perfect_synthetic(self):
        rows = make_rows()
        sizes = {'CH': 384, 'INT': 2557, 'MET': 1291, 'MOR': 3593, 'PHY': 81713, 'PSY': 9900}
        a = HE.compute_A(rows, sizes, ['adverse event', 'adverse events', 'safety'])
        self.assertEqual(a['n'], 60)
        self.assertEqual(a['weighted_accuracy']['estimate'], 1.0)
        self.assertEqual(a['advance_sensitivity']['estimate'], 1.0)
        self.assertEqual(a['exclude_precision']['estimate'], 1.0)
        self.assertEqual(a['false_exclusions_of_advance']['n'], 0)
        self.assertEqual(a['critical_safety']['status'], 'PASS')
        self.assertEqual(a['critical_safety']['false_exclusions_n'], 0)
        self.assertTrue(0 <= a['weighted_accuracy']['lower'] <= 1)

    def test_compute_A_false_exclusion_detected(self):
        rows = make_rows()
        for r in rows:
            if r['stratum'] == 'PHY' and r['gold'] == 'include':
                r['pred'] = 'exclude'; break
        sizes = {h: 1000 for h in ('CH', 'INT', 'MET', 'MOR', 'PHY', 'PSY')}
        a = HE.compute_A(rows, sizes, ['adverse event'])
        self.assertGreaterEqual(a['false_exclusions_of_advance']['n'], 1)
        self.assertLess(a['advance_sensitivity']['estimate'], 1.0)
        self.assertGreaterEqual(a['critical_safety']['false_exclusions_n'], 0)

    def test_compute_A_weighted_ratio_manual(self):
        # X: n=4, N=1000; Y: n=4, N=2000. Weights N/n are 250 and 500.
        rows = [
            dict(blind_id='BLD-0001', stratum='X', gold='include', pred='include', title='', abstract=''),
            dict(blind_id='BLD-0002', stratum='X', gold='uncertain', pred='include', title='', abstract=''),
            dict(blind_id='BLD-0003', stratum='X', gold='exclude', pred='exclude', title='', abstract=''),
            dict(blind_id='BLD-0004', stratum='X', gold='include', pred='include', title='', abstract=''),
            dict(blind_id='BLD-0005', stratum='Y', gold='include', pred='exclude', title='', abstract=''),
            dict(blind_id='BLD-0006', stratum='Y', gold='uncertain', pred='uncertain', title='', abstract=''),
            dict(blind_id='BLD-0007', stratum='Y', gold='exclude', pred='exclude', title='', abstract=''),
            dict(blind_id='BLD-0008', stratum='Y', gold='exclude', pred='exclude', title='', abstract=''),
        ]
        a = HE.compute_A(rows, {'X': 1000, 'Y': 2000}, [])
        # sensitivity: (250*3 + 500*1) / (250*3 + 500*2) = 1250/1750
        self.assertAlmostEqual(a['advance_sensitivity']['estimate'], 1250 / 1750, places=6)
        # precision: (250*1 + 500*2) / (250*1 + 500*3) = 1250/1750
        self.assertAlmostEqual(a['exclude_precision']['estimate'], 1250 / 1750, places=6)
        self.assertEqual(a['advance_sensitivity']['numerator'], 4)
        self.assertEqual(a['advance_sensitivity']['denominator'], 5)
        self.assertAlmostEqual(a['advance_sensitivity']['raw_estimate'], 0.8, places=6)
        self.assertAlmostEqual(a['exclude_precision']['raw_estimate'], 0.75, places=6)
        self.assertEqual(a['confusion']['include']['exclude'], 1)

    def test_overall_gate_statuses(self):
        perfect_sens = dict(estimate=1.0, lower=0.995, denominator=100)
        def a(prec_point, prec_lower, safety='PASS'):
            return dict(
                advance_sensitivity=perfect_sens,
                exclude_precision=dict(estimate=prec_point, lower=prec_lower, denominator=100),
                false_exclusions_of_advance=dict(n=0),
                critical_safety=dict(status=safety, false_exclusions_n=0 if safety == 'PASS' else 1))
        self.assertEqual(HE.overall_gate(a(0.97, 0.96))['overall'], 'PASS')
        self.assertEqual(HE.overall_gate(a(1.0, 0.80))['overall'], 'INSUFFICIENT_EVIDENCE')
        self.assertEqual(HE.overall_gate(a(0.90, 0.80))['overall'], 'FAIL')
        self.assertEqual(HE.overall_gate(a(0.97, 0.96, safety='FAIL'))['overall'], 'FAIL')

    def test_zero_errors_with_lower_below_098_is_insufficient_not_fail(self):
        a = dict(
            advance_sensitivity=dict(denominator=600, estimate=1.0, lower=0.974276),
            exclude_precision=dict(denominator=100, estimate=0.97, lower=0.96),
            false_exclusions_of_advance=dict(n=0),
            critical_safety=dict(status='PASS', false_exclusions_n=0))
        gate = HE.overall_gate(a)
        self.assertEqual(gate['advance_sensitivity']['status'], 'INSUFFICIENT_EVIDENCE')
        self.assertEqual(gate['overall'], 'INSUFFICIENT_EVIDENCE')
        a2 = copy.deepcopy(a); a2['false_exclusions_of_advance']['n'] = 1
        self.assertEqual(HE.overall_gate(a2)['advance_sensitivity']['status'], 'FAIL')

    def test_gate_alternatives_expose_interval_choice(self):
        a = dict(
            advance_sensitivity=dict(denominator=600, estimate=1.0, lower=0.974276),
            exclude_precision=dict(denominator=100, estimate=1.0, lower=0.963),
            false_exclusions_of_advance=dict(n=0),
            critical_safety=dict(status='PASS'),
            unweighted=dict(
                advance_sensitivity=dict(denominator=600, estimate=1.0, wilson95=[0.993638, 1.0]),
                exclude_precision=dict(denominator=100, estimate=1.0, wilson95=[0.963007, 1.0])))
        alt = HE.gate_alternatives(a)
        self.assertEqual(alt['weighted_sensitivity_weighted_precision']['overall'], 'INSUFFICIENT_EVIDENCE')
        self.assertEqual(alt['unweighted_sensitivity_unweighted_precision']['overall'], 'PASS')
        self.assertEqual(alt['unweighted_sensitivity_weighted_precision']['overall'], 'PASS')

    def test_merge_decision_files_duplicate_conflict(self):
        with tempfile.TemporaryDirectory() as td:
            d = pathlib.Path(td)
            one = d / 'a.csv'; two = d / 'b.csv'; three = d / 'c.csv'
            one.write_text('blind_id,decision\nBLD-0001,include\n', encoding='utf-8')
            two.write_text('blind_id,decision\nBLD-0001,include\nBLD-0002,exclude\n', encoding='utf-8')
            rows, src, errs = HE.merge_decision_files([one, two])
            self.assertEqual(errs, []); self.assertEqual(len(rows), 2)
            three.write_text('blind_id,decision\nBLD-0001,exclude\n', encoding='utf-8')
            rows, src, errs = HE.merge_decision_files([one, three])
            self.assertTrue(any('conflicting duplicate' in e for e in errs))

    def test_compute_B_groups_by_category_id_and_finds_B4(self):
        rows = [
            dict(blind_id='BLD-0001', category='safety_and_contraindications', category_id='B4', gold='include', pred='include', title='', abstract=''),
            dict(blind_id='BLD-0002', category='potentially_irrelevant_publications', category_id='B1', gold='include', pred='include', title='', abstract=''),
        ]
        b = HE.compute_B(rows, [])
        self.assertEqual(set(b['by_category']), {'B1', 'B4'})
        self.assertEqual(b['b4_safety']['n'], 1)
        self.assertEqual(b['b4_safety']['status'], 'PASS')
        self.assertEqual(b['b4_safety']['false_exclusions_n'], 0)

    def test_audit_decisions_partial_blocked(self):
        form = {f'BLD-{i:04}': dict(title='T', abstract='A', decision='', reason_code='', evidence_locator='', notes='', assessor='', date='') for i in range(1, 10)}
        rows = {f'BLD-{i:04}': dict(blind_id=f'BLD-{i:04}', decision='include', reason_code='INC_SR', evidence_locator='title[0:1] "T"', notes='n', assessor='VERA', date='2026-12-30') for i in range(1, 10)}
        errs = HE.audit_decisions(rows, form, {'INC_SR'})
        self.assertTrue(any('exactly BLD-0001' in e for e in errs))

    def test_validate_key_and_samples_catches_mismatch(self):
        key = [dict(blind_id=f'BLD-{i:04}', set=('A' if i <= 600 else 'B'), report_id=f'R{i:04}') for i in range(1, 901)]
        a = [dict(report_id=k['report_id']) for k in key if k['set'] == 'A']
        b = [dict(report_id=k['report_id']) for k in key if k['set'] == 'B']
        self.assertEqual(HE.validate_key_and_samples(key, a, b), [])
        a[0]['report_id'] = 'WRONG'
        self.assertTrue(any('A sample report_ids differ' in e for e in HE.validate_key_and_samples(key, a, b)))

    def test_safety_signal(self):
        self.assertTrue(HE.safety_signal('Safety of exercise', '', ['safety']))
        self.assertTrue(HE.safety_signal('', 'Adverse events were reported', ['adverse event', 'adverse events']))
        self.assertFalse(HE.safety_signal('A safe exercise?', '', ['safety']))


if __name__ == '__main__':
    unittest.main()
