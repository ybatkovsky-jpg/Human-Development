"""Synthetic tests for sampling_script (HD-17.17B; SMP-01..07)."""
import copy, csv, json, pathlib, random, tempfile, unittest
import sampling_script as S

class TestSampling(unittest.TestCase):
    def test_rarest_domain_tiebreak_alphabetical(self):
        self.assertEqual(S.assign_stratum({'PHY', 'CH'}, {'PHY': 100, 'CH': 50}), 'CH')
        self.assertEqual(S.assign_stratum({'PHY', 'CH'}, {'PHY': 50, 'CH': 50}), 'CH')

    def test_clean_keys_ignore_sentinels(self):
        self.assertIsNone(S.valid_doi('not_reported'))
        self.assertIsNone(S.valid_ty('not_reported', '2020'))
        self.assertEqual(S.valid_doi('https://doi.org/10.1/ABC'), '10.1/abc')

    def test_draw_a_deterministic_quota_shortfall_weights(self):
        frame = [dict(report_id=f'PHY-{i:04}', domains={'PHY'}, stratum='PHY') for i in range(120)] + \
                [dict(report_id=f'CH-{i:04}', domains={'CH'}, stratum='CH') for i in range(50)]
        rules = copy.deepcopy(S.RULES)
        rules['holdout_a']['domain_quotas'] = {'PHY': 100, 'CH': 100}
        a1 = S.draw_a(frame, rules, random.Random(rules['seed'])); a2 = S.draw_a(frame, rules, random.Random(rules['seed']))
        self.assertEqual(a1, a2)
        got = [x for x in a1 if 'report_id' in x]; short = [x for x in a1 if '_stratum_expected' in x and x['_stratum_expected']['expected'] < x['_stratum_expected']['quota']]
        phy = [x for x in got if x['stratum'] == 'PHY']; ch = [x for x in got if x['stratum'] == 'CH']
        self.assertEqual(len(phy), 100); self.assertEqual(len(ch), 50)
        self.assertEqual(len({x['report_id'] for x in got}), 150)
        self.assertEqual(phy[0]['inclusion_probability'], round(100 / 120, 8))
        self.assertEqual(ch[0]['weight'], 1.0)
        self.assertEqual(short[0]['_stratum_expected']['domain'], 'CH')

    def test_draw_b_categories_rng_continuation(self):
        rules = copy.deepcopy(S.RULES)
        rules['holdout_a']['domain_quotas'] = {'MOR': 0}
        rules['holdout_b']['categories'] = [
            {'id': 'B1', 'name': 'potentially_irrelevant_publications', 'quota': 2},
            {'id': 'B5', 'name': 'incomplete_abstracts_or_other_languages', 'quota': 2},
        ]
        frame = [dict(report_id='R1', title='Fairness in machine learning', domains={'MOR'}, stratum='MOR'),
                 dict(report_id='R2', title='Trust in autonomous systems', domains={'MOR'}, stratum='MOR'),
                 dict(report_id='R3', title='Kindness and wellbeing', domains={'MOR'}, stratum='MOR'),
                 dict(report_id='R4', title='Some neutral title', domains={'MOR'}, stratum='MOR')]
        features = {'R4': {'incomplete_or_language': True}, 'R3': {'incomplete_or_language': True}}
        def run():
            rng = random.Random(rules['seed']); a = S.draw_a(frame, rules, rng); rng_after = rng.getstate()
            already = {x['report_id'] for x in a if 'report_id' in x}
            b = S.draw_b(frame, rules, features, already, rng)
            return already, rng_after, b
        al1, st1, b1 = run(); al2, st2, b2 = run()
        self.assertEqual(st1, st2); self.assertEqual(b1, b2)
        got = [(x['category_id'], x['report_id']) for x in b1 if 'report_id' in x]
        self.assertEqual(sum(1 for c, _ in got if c == 'B1'), 2)
        self.assertEqual(sum(1 for c, _ in got if c == 'B5'), 2)
        self.assertEqual(len({rid for _, rid in got}), len(got))

    def test_b2_title_patterns(self):
        flags = S.title_flags('A review of mindful parenting')
        tl = 'a review of mindful parenting'
        pats = next(c for c in S.RULES['holdout_b']['categories'] if c['id'] == 'B2').get('title_patterns', [])
        self.assertTrue(S._b2(flags, tl, pats))

    def test_incomplete_or_language(self):
        self.assertTrue(S.is_incomplete_or_language('short', 'eng'))
        self.assertFalse(S.is_incomplete_or_language('x' * 200, 'eng'))
        self.assertTrue(S.is_incomplete_or_language('x' * 200, 'rus'))
        self.assertFalse(S.is_incomplete_or_language('x' * 200, ''))  # missing language is NOT non-English

    def test_verify_samples_catches_overlap(self):
        frame = [dict(report_id='R1', stratum='PHY', domains={'PHY'}), dict(report_id='R2', stratum='PHY', domains={'PHY'})]
        rules = copy.deepcopy(S.RULES); rules['holdout_a']['domain_quotas'] = {'PHY': 1}
        ex = {'R1': 'calibration_180'}
        v = S.verify_samples({'R1'}, {'R1'}, frame, ex, rules)
        self.assertTrue(v['errors'])
        self.assertGreaterEqual(v['overlap'], 1)

    def test_owner_confirmation_sha_bound(self):
        with tempfile.TemporaryDirectory() as td:
            old = S.HOLDOUT; S.HOLDOUT = pathlib.Path(td)
            try:
                ok, _ = S.owner_confirmed(); self.assertFalse(ok)
                good = dict(gold_v21_confirmed=True, confirmed_by='owner', confirmed_at_utc='2026-12-30T00:00:00Z',
                            gold_sha256=S.sha256_file(S.HERE / 'calibration_gold_v2.1.csv'), confirmed_records=180, decision_changes=0)
                (S.HOLDOUT / 'OWNER_CONFIRMATION.json').write_text(json.dumps(good)); ok, _ = S.owner_confirmed(); self.assertTrue(ok)
                bad = dict(good); bad['gold_sha256'] = '0' * 64
                (S.HOLDOUT / 'OWNER_CONFIRMATION.json').write_text(json.dumps(bad)); ok, _ = S.owner_confirmed(); self.assertFalse(ok)
                bad2 = dict(good); bad2['confirmed_records'] = 179
                (S.HOLDOUT / 'OWNER_CONFIRMATION.json').write_text(json.dumps(bad2)); ok, _ = S.owner_confirmed(); self.assertFalse(ok)
            finally:
                S.HOLDOUT = old

    def test_map_pilot_records(self):
        reports = {'R1': dict(pmid='111', doi='10.1/x'), 'R2': dict(pmid='222', doi='not_reported')}
        pilot = [dict(report_id='PHY-001', pmid='111', doi='not_reported'), dict(report_id='PHY-002', pmid='999', doi='not_reported'), dict(report_id='PHY-003', pmid='', doi='10.1/x')]
        m = S.map_pilot_records(pilot, reports)
        st = {x['pilot_id']: x['match_status'] for x in m}
        self.assertEqual(st['PHY-001'], 'MATCHED'); self.assertEqual(st['PHY-002'], 'NOT_IN_FRAME'); self.assertEqual(st['PHY-003'], 'MATCHED')
        self.assertEqual(m[0]['canonical_report_id'], 'R1')

    def test_empty_selection_rejected(self):
        frame = [dict(report_id='R1', stratum='PHY', domains={'PHY'})]
        v = S.verify_samples(set(), set(), frame, {}, S.RULES)
        self.assertTrue(any('stratum' in e for e in v['errors']))

    def test_duplicate_ids_detected_before_set(self):
        frame = [dict(report_id='R1', stratum='PHY', domains={'PHY'})]
        rules = copy.deepcopy(S.RULES); rules['holdout_a']['domain_quotas'] = {'PHY': 1}
        v = S.verify_samples(['R1', 'R1'], [], frame, {}, rules)
        self.assertTrue(any('duplicate A ids' in e for e in v['errors']))

    def test_written_csvs_duplicate_detected(self):
        with tempfile.TemporaryDirectory() as td:
            d = pathlib.Path(td)
            pa = d / 'A.csv'; pb = d / 'B.csv'
            pa.write_text('sample_id,report_id\nHA-001,R1\nHA-002,R1\n', encoding='utf-8')
            pb.write_text('sample_id,report_id\nHB-001,R2\n', encoding='utf-8')
            errs = S.verify_written_csvs(pa, pb, ['R1', 'R2'], ['R2'])
            self.assertTrue(any('duplicate report_id' in e for e in errs) or any('row count' in e for e in errs))

    def test_blind_csvs_bijection_blank_and_no_leak(self):
        with tempfile.TemporaryDirectory() as td:
            d = pathlib.Path(td); fp = d / 'form.csv'; kp = d / 'key.csv'
            a_ids = [f'A{i:03}' for i in range(600)]
            b_ids = [f'B{i:03}' for i in range(300)]
            cats = [c['id'] for c in S.RULES['holdout_b']['categories'] for _ in range(c['quota'])]
            with open(fp, 'w', encoding='utf-8', newline='') as f:
                w = csv.writer(f); w.writerow(['blind_id', 'title', 'abstract', 'language', 'decision', 'reason_code', 'evidence_locator', 'notes', 'assessor', 'date'])
                for i in range(900): w.writerow([f'BLD-{i+1:04}', 'Title', 'Abstract', 'eng', '', '', '', '', '', ''])
            with open(kp, 'w', encoding='utf-8', newline='') as f:
                w = csv.writer(f); w.writerow(['blind_id', 'set', 'report_id', 'stratum', 'category_id'])
                for i, rid in enumerate(a_ids): w.writerow([f'BLD-{i+1:04}', 'A', rid, 'PHY', ''])
                for j, (rid, cid) in enumerate(zip(b_ids, cats)): w.writerow([f'BLD-{600+j+1:04}', 'B', rid, '', cid])
            expected = {c['id']: c['quota'] for c in S.RULES['holdout_b']['categories']}
            self.assertEqual(S.verify_blind_csvs(fp, kp, a_ids, b_ids, expected), [])
            # non-blank decision is a blinding failure
            rows = list(csv.reader(open(fp, encoding='utf-8')))
            rows[1][4] = 'include'
            with open(fp, 'w', encoding='utf-8', newline='') as f: csv.writer(f).writerows(rows)
            self.assertTrue(any('not blank' in e for e in S.verify_blind_csvs(fp, kp, a_ids, b_ids, expected)))

    def test_seed_and_quota_constants(self):
        self.assertEqual(S.RULES['seed'], 20261230)
        self.assertEqual(sum(S.RULES['holdout_a']['domain_quotas'].values()), 600)
        self.assertEqual(sum(c['quota'] for c in S.RULES['holdout_b']['categories']), 300)

if __name__ == '__main__':
    unittest.main()
