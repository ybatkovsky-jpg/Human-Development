"""Synthetic tests for sampling_script (HD-17.17A)."""
import copy, json, pathlib, tempfile, unittest
import sampling_script as S

class TestSampling(unittest.TestCase):
    def test_rarest_domain_tiebreak_alphabetical(self):
        self.assertEqual(S.assign_stratum({'PHY', 'CH'}, {'PHY': 100, 'CH': 50}), 'CH')
        self.assertEqual(S.assign_stratum({'PHY', 'CH'}, {'PHY': 50, 'CH': 50}), 'CH')

    def test_draw_a_deterministic_quota_shortfall_weights(self):
        frame = [dict(report_id=f'PHY-{i:04}', domains={'PHY'}, stratum='PHY') for i in range(120)] + \
                [dict(report_id=f'CH-{i:04}', domains={'CH'}, stratum='CH') for i in range(50)]
        rules = copy.deepcopy(S.RULES)
        rules['holdout_a']['domain_quotas'] = {'PHY': 100, 'CH': 100}
        for d in list(rules['holdout_a']['domain_quotas']):
            if d not in ('PHY', 'CH'): del rules['holdout_a']['domain_quotas'][d]
        a1 = S.draw_a(frame, rules); a2 = S.draw_a(frame, rules)
        self.assertEqual(a1, a2)
        got = [x for x in a1 if 'report_id' in x]; short = [x for x in a1 if '_shortfall' in x]
        phy = [x for x in got if x['stratum'] == 'PHY']; ch = [x for x in got if x['stratum'] == 'CH']
        self.assertEqual(len(phy), 100); self.assertEqual(len(ch), 50)
        self.assertEqual(len({x['report_id'] for x in got}), 150)
        self.assertEqual(phy[0]['inclusion_probability'], round(100 / 120, 8))
        self.assertEqual(ch[0]['weight'], 1.0)
        self.assertEqual(len(short), 1); self.assertEqual(short[0]['_shortfall']['domain'], 'CH')

    def test_draw_b_categories_and_no_overlap(self):
        rules = copy.deepcopy(S.RULES)
        rules['holdout_b']['categories'] = [
            {'id': 'B1', 'name': 'potentially_irrelevant_publications', 'quota': 2},
            {'id': 'B5', 'name': 'incomplete_abstracts_or_other_languages', 'quota': 2},
        ]
        frame = [dict(report_id='R1', title='Fairness in machine learning', domains={'MOR'}),
                 dict(report_id='R2', title='Trust in autonomous systems', domains={'MOR'}),
                 dict(report_id='R3', title='Kindness and wellbeing', domains={'MOR'}),
                 dict(report_id='R4', title='Some neutral title', domains={'MOR'})]
        v03 = json.loads((S.HERE / 'rules_v0_3.json').read_text(encoding='utf-8'))
        features = {'R4': {'incomplete_or_language': True}, 'R3': {'incomplete_or_language': True}}
        already = set()
        b = S.draw_b(frame, rules, v03, features, already)
        got = [(x['category_id'], x['report_id']) for x in b if 'report_id' in x]
        self.assertTrue(all(c == 'B1' for c, _ in got if _ in ('R1', 'R2') and any(c == 'B1' for c, r in got if r == _)))
        self.assertEqual(sum(1 for c, _ in got if c == 'B1'), 2)
        self.assertEqual(sum(1 for c, _ in got if c == 'B5'), 2)
        self.assertEqual(len({rid for _, rid in got}), len(got))

    def test_owner_confirmation_gate(self):
        with tempfile.TemporaryDirectory() as td:
            old = S.HOLDOUT; S.HOLDOUT = pathlib.Path(td)
            try:
                ok, msg = S.owner_confirmed(); self.assertFalse(ok)
                (S.HOLDOUT / 'OWNER_CONFIRMATION.json').write_text(json.dumps({'gold_v21_confirmed': False, 'confirmed_by': 'owner'}))
                ok, msg = S.owner_confirmed(); self.assertFalse(ok)
                (S.HOLDOUT / 'OWNER_CONFIRMATION.json').write_text(json.dumps({'gold_v21_confirmed': True, 'confirmed_by': 'owner'}))
                ok, msg = S.owner_confirmed(); self.assertTrue(ok)
            finally:
                S.HOLDOUT = old

    def test_seed_constant(self):
        self.assertEqual(S.RULES['seed'], 20261230)
        self.assertEqual(sum(S.RULES['holdout_a']['domain_quotas'].values()), 600)
        self.assertEqual(sum(c['quota'] for c in S.RULES['holdout_b']['categories']), 300)

if __name__ == '__main__':
    unittest.main()
