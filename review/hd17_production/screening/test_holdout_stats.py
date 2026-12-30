"""Tests for pre-specified weighted CI (HD-17.17B)."""
import unittest
import holdout_stats as H

class TestHoldoutStats(unittest.TestCase):
    def test_bounds_and_estimate(self):
        r = H.stratified_proportion_ci([90, 45], [100, 50], [1000, 2000])
        self.assertTrue(0 <= r['lower'] <= r['estimate'] <= r['upper'] <= 1)
        self.assertAlmostEqual(r['estimate'], (1000 / 3000) * 0.9 + (2000 / 3000) * 0.9, places=4)
        self.assertTrue(r['method'].startswith('stratified'))

    def test_perfect_value_lower_below_one(self):
        r = H.stratified_proportion_ci([100, 100], [100, 100], [10000, 10000])
        self.assertEqual(r['estimate'], 1.0)
        self.assertLess(r['lower'], 1.0)
        self.assertEqual(r['upper'], 1.0)

    def test_zero_value_upper_above_zero(self):
        r = H.stratified_proportion_ci([0, 0], [100, 100], [10000, 10000])
        self.assertEqual(r['estimate'], 0.0)
        self.assertGreater(r['upper'], 0.0)
        self.assertEqual(r['lower'], 0.0)

    def test_small_stratum_weight(self):
        # one rare stratum of 100 sampled 100% has zero variance contribution
        r = H.stratified_proportion_ci([10, 0], [10, 100], [10, 900])
        self.assertTrue(r['lower'] >= 0 and r['upper'] <= 1)
        # estimate dominated by the large stratum (0 successes there)
        self.assertLess(r['estimate'], 0.2)

    def test_ratio_conditional_boundary_not_degenerate(self):
        r = H.stratified_ratio_ci([dict(k=50, a=50, n=100, N=100000)])
        self.assertEqual(r['estimate'], 1.0)
        self.assertLess(r['lower'], 1.0); self.assertGreater(r['lower'], 0.9)

    def test_ratio_mixed_estimate(self):
        r = H.stratified_ratio_ci([dict(k=40, a=50, n=100, N=1000), dict(k=10, a=25, n=50, N=500)])
        self.assertAlmostEqual(r['estimate'], 500 / 750, places=4)
        self.assertLessEqual(r['lower'], r['estimate']); self.assertGreaterEqual(r['upper'], r['estimate'])

    def test_ratio_zero_denominator(self):
        r = H.stratified_ratio_ci([dict(k=0, a=0, n=100, N=1000)])
        self.assertIsNone(r['estimate'])

    def test_wilson_float_bounds(self):
        lo, hi = H.wilson_float(30, 30); self.assertLess(lo, 1.0); self.assertEqual(hi, 1.0)

if __name__ == '__main__':
    unittest.main()
