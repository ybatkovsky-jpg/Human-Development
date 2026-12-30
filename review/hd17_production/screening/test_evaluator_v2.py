"""Tests for EVAL-C01..05 fixes (HD-17.16E)."""
import pathlib, tempfile, unittest
import evaluator_lib as E

class TestEvaluatorV2(unittest.TestCase):
    def test_duplicate_columns_rejected(self):
        errs = E.validate_schema(['sample_id', 'decision_pred', 'decision_pred'], ['sample_id', 'decision_pred'])
        self.assertTrue(any('duplicate column' in x for x in errs))

    def test_invalid_reason_design_track_evidence_rejected(self):
        header = ['sample_id', 'decision_pred', 'reason_code_pred', 'design_pred', 'track_pred', 'evidence_field', 'evidence_start', 'evidence_end', 'evidence_quote', 'excluded_from_dataset', 'elapsed_ms']
        rows = [['A', 'include', 'MAYBE', 'martian', 'weird', 'abstract', 'x', '5', '', 'nope', 'fast']]
        errs = E.validate_predictions(header, rows, header)
        txt = ' | '.join(errs)
        self.assertIn('invalid reason_code', txt)
        self.assertIn('unknown design', txt)
        self.assertIn('invalid track', txt)
        self.assertIn('non-integer', txt)
        self.assertIn('empty evidence_quote', txt)

    def test_zero_f1_is_zero_not_none(self):
        conf = {'include': {'include': 0, 'uncertain': 1, 'exclude': 0}, 'uncertain': {'include': 2, 'uncertain': 0, 'exclude': 0}, 'exclude': {'include': 0, 'uncertain': 0, 'exclude': 0}}
        pc = E.per_class_metrics(conf, 3)
        self.assertEqual(pc['include']['f1'], 0.0)
        self.assertEqual(pc['include']['precision'], 0.0)

    def test_none_precision_when_no_predicted_exclude(self):
        conf = {'include': {'include': 1, 'uncertain': 0, 'exclude': 0}, 'uncertain': {'include': 0, 'uncertain': 1, 'exclude': 0}, 'exclude': {'include': 0, 'uncertain': 1, 'exclude': 0}}
        pc = E.per_class_metrics(conf, 3)
        self.assertIsNone(pc['exclude']['precision'])
        self.assertIsNone(pc['exclude']['f1'] if pc['exclude']['precision'] is None else None)

    def test_empty_manifest_fails(self):
        with tempfile.TemporaryDirectory() as td:
            m = pathlib.Path(td) / 'man.txt'; m.write_text('')
            ok, d = E.verify_manifest(td, m)
            self.assertFalse(ok); self.assertIn('empty manifest', d)

    def test_expected_list_enforced(self):
        with tempfile.TemporaryDirectory() as td:
            p = pathlib.Path(td) / 'a.txt'; p.write_text('x')
            m = pathlib.Path(td) / 'man.txt'; E.build_manifest(td, ['a.txt'], m)
            ok, _ = E.verify_manifest(td, m, expected=['a.txt', 'b.txt'])
            self.assertFalse(ok)

    def test_unknown_design_not_known(self):
        self.assertFalse(E.is_known_design('martian'))
        self.assertTrue(E.is_known_design('crossover'))
        self.assertTrue(E.is_known_design('systematic_review'))

    def test_valid_row_passes(self):
        header = ['sample_id', 'decision_pred', 'reason_code_pred', 'design_pred', 'track_pred', 'evidence_field', 'evidence_start', 'evidence_end', 'evidence_quote', 'excluded_from_dataset', 'elapsed_ms']
        rows = [['A', 'include', 'INC_RCT', 'rct', 'core', 'title', '0', '4', 'test', 'false', '1.5']]
        self.assertEqual(E.validate_predictions(header, rows, header), [])

if __name__ == '__main__':
    unittest.main()
