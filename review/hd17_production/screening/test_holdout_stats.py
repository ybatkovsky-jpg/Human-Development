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

if __name__ == '__main__':
    unittest.main()
