"""Tests for FREEZE-03..06 fixes (HD-17.17A)."""
import pathlib, tempfile, unittest
import evaluator_lib as E

class TestFreeze(unittest.TestCase):
    BASE = ['sample_id', 'decision_pred', 'reason_code_pred', 'design_pred', 'track_pred', 'evidence_field', 'evidence_start', 'evidence_end', 'evidence_quote', 'excluded_from_dataset', 'elapsed_ms']

    def test_reason_not_in_approved_list_rejected(self):
        row = [['A', 'include', 'INC_FAKE', 'rct', 'core', 'title', '0', '4', 'test', 'false', '1.0']]
        errs = E.validate_predictions(self.BASE, row, self.BASE, allowed_reasons={'INC_RCT'})
        self.assertTrue(any('approved list' in x for x in errs))

    def test_elapsed_nan_inf_negative_rejected(self):
        for v in ['nan', 'inf', '-1.0']:
            row = [['A', 'include', 'INC_RCT', 'rct', 'core', 'title', '0', '4', 'test', 'false', v]]
            errs = E.validate_predictions(self.BASE, row, self.BASE, allowed_reasons={'INC_RCT'})
            self.assertTrue(any('elapsed_ms' in x for x in errs), v)

    def test_manifest_duplicate_paths_rejected(self):
        with tempfile.TemporaryDirectory() as td:
            p = pathlib.Path(td) / 'a.txt'; p.write_text('x')
            h = E.sha256_file(p)
            m = pathlib.Path(td) / 'man.txt'; m.write_text(h + '  a.txt\n' + h + '  a.txt\n')
            ok, d = E.verify_manifest(td, m)
            self.assertFalse(ok); self.assertTrue(any('duplicate manifest entry' in x for x in d))

    def test_evidence_span_must_match_text(self):
        title = 'Effects of exercise: a randomized trial'
        samples = [{'sample_id': 'A', 'title': title, 'abstract': 'Adults were randomized to exercise.'}]
        q = 'Effects of exercise: a rand'
        s = title.index(q); en = s + len(q)
        base = {'sample_id': 'A', 'excluded_from_dataset': 'false'}
        good = dict(base, evidence_field='title', evidence_start=str(s), evidence_end=str(en), evidence_quote=q)
        bad = dict(base, evidence_field='title', evidence_start=str(s), evidence_end=str(en), evidence_quote='Effects of DIFFERENT')
        out = dict(base, evidence_field='title', evidence_start='990', evidence_end='1000', evidence_quote='x')
        self.assertEqual(E.verify_evidence_spans(samples, [good]), [])
        errs = E.verify_evidence_spans(samples, [bad, out])
        self.assertEqual(len(errs), 2)
        self.assertTrue(any('does not match' in x for x in errs))
        self.assertTrue(any('out of range' in x for x in errs))

    def test_evidence_quote_with_field_card(self):
        # empty quote with field set is rejected already by validate_predictions
        row = [['A', 'include', 'INC_RCT', 'rct', 'core', 'title', '0', '4', '', 'false', '1.0']]
        errs = E.validate_predictions(self.BASE, row, self.BASE, allowed_reasons={'INC_RCT'})
        self.assertTrue(any('empty evidence_quote' in x for x in errs))

if __name__ == '__main__':
    unittest.main()
