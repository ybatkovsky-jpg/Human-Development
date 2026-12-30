"""Negative tests for evaluator_lib (HD-17.16C, EVAL-01..08). Run: python -m unittest test_evaluator -v"""
import csv, pathlib, tempfile, unittest
import evaluator_lib as E

class TestEvaluator(unittest.TestCase):
    def test_duplicate_ids_detected(self):
        header = ['sample_id', 'decision_pred']
        rows = [['A', 'include'], ['A', 'exclude'], ['B', 'uncertain']]
        errs = E.validate_predictions(header, rows, header)
        self.assertTrue(any('duplicate' in x for x in errs))

    def test_invalid_decision_detected(self):
        header = ['sample_id', 'decision_pred']
        rows = [['A', 'maybe']]
        errs = E.validate_predictions(header, rows, header)
        self.assertTrue(any('invalid decision' in x for x in errs))

    def test_missing_column_detected(self):
        errs = E.validate_predictions(['sample_id'], [['A']], ['sample_id', 'decision_pred'])
        self.assertTrue(any('missing column' in x for x in errs))

    def test_width_errors_detected(self):
        with tempfile.TemporaryDirectory() as td:
            p = pathlib.Path(td) / 'x.csv'
            p.write_text('a,b\n1,2\n3\n', encoding='utf-8')
            h, rows, errs = E.read_csv_rows(p)
            self.assertTrue(errs)
            self.assertEqual(len(rows), 2)

    def test_confusion_and_metrics_none_precision(self):
        gold = {'A': 'include', 'B': 'uncertain', 'C': 'exclude'}
        pred = {'A': 'include', 'B': 'uncertain', 'C': 'uncertain'}  # no exclude predicted
        c = E.confusion(gold, pred, ['A', 'B', 'C'])
        self.assertEqual(c['include']['include'], 1)
        pc = E.per_class_metrics(c, 3)
        self.assertIsNone(pc['exclude']['precision'])
        self.assertEqual(pc['include']['recall_sensitivity'], 1.0)

    def test_design_normalization(self):
        self.assertEqual(E.norm_design('crossover'), 'controlled_crossover')
        self.assertEqual(E.design_family('rct_crossover'), 'rct')
        self.assertEqual(E.design_family('scoping_review'), 'review')
        self.assertEqual(E.design_family('design_or_methods_unclear'), 'unknown')

    def test_manifest_missing_fails(self):
        with tempfile.TemporaryDirectory() as td:
            d = pathlib.Path(td); (d / 'a.txt').write_text('x', encoding='utf-8')
            man = d / 'SHA256SUMS.txt'
            man.write_text(E.sha256_file(d / 'a.txt') + '  a.txt\n' + '0' * 64 + '  missing.txt\n', encoding='utf-8')
            ok, details = E.verify_manifest(d, man)
            self.assertFalse(ok)
            self.assertTrue(any('missing' in x for x in details))

    def test_manifest_mismatch_fails(self):
        with tempfile.TemporaryDirectory() as td:
            d = pathlib.Path(td); (d / 'a.txt').write_text('x', encoding='utf-8')
            man = d / 'SHA256SUMS.txt'
            man.write_text('0' * 64 + '  a.txt\n', encoding='utf-8')
            ok, details = E.verify_manifest(d, man)
            self.assertFalse(ok)
            self.assertTrue(any('mismatch' in x for x in details))

    def test_manifest_build_requires_existing(self):
        with tempfile.TemporaryDirectory() as td:
            d = pathlib.Path(td)
            with self.assertRaises(FileNotFoundError):
                E.build_manifest(d, ['nope.txt'], d / 'm.txt')

    def test_auto_excluded_counted_from_rows(self):
        header = ['sample_id', 'decision_pred', 'excluded_from_dataset']
        rows = [['A', 'exclude', 'false'], ['B', 'uncertain', 'true']]
        idx = header.index('excluded_from_dataset')
        cnt = sum(1 for r in rows if r[idx] == 'true')
        self.assertEqual(cnt, 1)

if __name__ == '__main__':
    unittest.main()
