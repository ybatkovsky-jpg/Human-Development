"""Regression tests for classifier v0.3.0 (CLS-C01..C09, HD-17.16E)."""
import csv, pathlib, subprocess, sys, tempfile, unittest

HERE = pathlib.Path(__file__).resolve().parent
RULES = str(HERE / 'rules_v0_3.json')
SCRIPT = str(HERE / 'classifier_v0_3.py')

CASES = [
    ('S1', 'PSY', 'Gut microbiome bacteria and depression in adults: a cross-sectional study',
     'Patients with depression were recruited; gut bacteria were measured. Depression and anxiety outcomes were surveyed.', 'mixed -> uncertain'),
    ('S2', 'PHY', 'Effects of exercise training on muscle strength in older adults: a randomized controlled trial',
     'Older adults participants were randomly assigned to resistance training or control; muscle strength improved.', 'include'),
    ('S3', 'MOR', 'Fairness in machine learning for credit scoring: a systematic review',
     'This systematic review examines algorithmic fairness in credit scoring models; no human moral development intervention.', 'uncertain relevance'),
    ('S4', 'PHY', 'In mice, resistance training increases muscle strength',
     'Mice were assigned to resistance training; muscle strength was measured.', 'exclude nonhuman'),
    ('S5', 'INT', 'A scoping review of cognitive training',
     'We mapped cognitive training studies and outcomes in adults.', 'uncertain design'),
    ('S6', 'MET', 'Validation of a stress questionnaire',
     '', 'uncertain missing abstract'),
    ('S7', 'PSY', 'Study protocol for a randomized controlled trial of mindfulness',
     'This protocol describes a planned randomized controlled trial of mindfulness in adults; results not yet available.', 'uncertain protocol'),
]

class TestClassifierV03(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.td = tempfile.TemporaryDirectory()
        d = pathlib.Path(cls.td.name)
        cls.inp = d / 'input.csv'; cls.dedup = d / 'dedup.csv'; cls.out = d / 'pred.csv'
        with open(cls.inp, 'w', encoding='utf-8', newline='') as f:
            w = csv.writer(f); w.writerow(['sample_id', 'domain', 'raw_id', 'report_id', 'source_id', 'pmid', 'doi', 'title', 'year', 'authors', 'journal', 'firstPublicationDate', 'pubType', 'abstract'])
            for sid, dom, title, abstract, _ in CASES:
                w.writerow([sid, dom, 'X-000001-001', 'R-' + sid, 'MED:1', '1', '', title, '2020', 'A', 'J', '', '', abstract])
        with open(cls.dedup, 'w', encoding='utf-8', newline='') as f:
            w = csv.writer(f); w.writerow(['raw_id', 'domain', 'report_id', 'source_id', 'pmid', 'doi', 'title', 'year', 'decision', 'reason'])
            for sid, dom, *_ in CASES: w.writerow(['X-000001-001', dom, 'R-' + sid, 'MED:1', '1', '', '', '2020', 'retain', ''])
        r = subprocess.run([sys.executable, '-X', 'utf8', SCRIPT, '--input', str(cls.inp), '--dedup', str(cls.dedup), '--rules', RULES, '--out', str(cls.out)], capture_output=True, text=True, timeout=120)
        cls.rc = r.returncode; cls.err = r.stderr
        cls.pred = {row['sample_id']: row for row in csv.DictReader(open(cls.out, encoding='utf-8'))} if cls.rc == 0 and cls.out.exists() else {}

    @classmethod
    def tearDownClass(cls):
        cls.td.cleanup()

    def test_00_run_ok(self):
        self.assertEqual(self.rc, 0, self.err)

    def test_01_mixed_population_not_excluded(self):
        p = self.pred['S1']; self.assertNotEqual(p['decision_pred'], 'exclude'); self.assertEqual(p['population_pred'], 'mixed_or_ambiguous'); self.assertEqual(p['reason_code_pred'], 'UNC_POPULATION')

    def test_02_valid_rct_include(self):
        p = self.pred['S2']; self.assertEqual(p['decision_pred'], 'include'); self.assertEqual(p['reason_code_pred'], 'INC_RCT')

    def test_03_mor_ambiguous_word_not_include(self):
        p = self.pred['S3']; self.assertNotEqual(p['decision_pred'], 'include'); self.assertEqual(p['reason_code_pred'], 'UNC_RELEVANCE')

    def test_04_animal_only_exclude(self):
        p = self.pred['S4']; self.assertEqual(p['decision_pred'], 'exclude'); self.assertEqual(p['reason_code_pred'], 'EXC_NONHUMAN')

    def test_05_scoping_uncertain(self):
        p = self.pred['S5']; self.assertEqual(p['decision_pred'], 'uncertain'); self.assertEqual(p['reason_code_pred'], 'UNC_DESIGN')

    def test_06_missing_abstract_uncertain(self):
        p = self.pred['S6']; self.assertEqual(p['decision_pred'], 'uncertain'); self.assertEqual(p['reason_code_pred'], 'UNC_INSUFFICIENT')

    def test_07_protocol_uncertain(self):
        p = self.pred['S7']; self.assertEqual(p['decision_pred'], 'uncertain'); self.assertEqual(p['reason_code_pred'], 'UNC_PROTOCOL')

    def test_08_evidence_and_relevance_spans(self):
        p = self.pred['S2']; self.assertTrue(p['evidence_quote']); self.assertTrue(p['relevance_evidence_field']); self.assertTrue(p['relevance_evidence_quote'])

    def test_09_output_path_collision_rejected(self):
        r = subprocess.run([sys.executable, '-X', 'utf8', SCRIPT, '--input', str(self.inp), '--dedup', str(self.dedup), '--rules', RULES, '--out', str(self.inp)], capture_output=True, text=True, timeout=120)
        self.assertNotEqual(r.returncode, 0)

    def test_10_no_auto_exclusion_flag(self):
        self.assertTrue(all(p['excluded_from_dataset'] == 'false' for p in self.pred.values()))

if __name__ == '__main__':
    unittest.main()
