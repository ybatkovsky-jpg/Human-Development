"""Tests for the hash-only prediction commitment verifier (synthetic payload only)."""
import hashlib
import json
import pathlib
import tempfile
import unittest

import holdout_commitment_verify as V


def h(b):
    return hashlib.sha256(b).hexdigest()


class TestCommitmentVerify(unittest.TestCase):
    def test_verify_and_tamper_detection(self):
        with tempfile.TemporaryDirectory() as td:
            root = pathlib.Path(td)
            payload = root / 'payload'
            (payload / 'v0_3_1').mkdir(parents=True)
            (payload / 'v0_3_1_repeat').mkdir(parents=True)
            files = {
                'input': (payload / 'HOLDOUT_classifier_input_v0_3_1.csv', b'input'),
                'input_meta': (payload / 'input_build_meta.json', b'{}'),
                'builder': (payload / 'build_holdout_input.py', b'builder'),
                'predictions': (payload / 'v0_3_1/predictions_v0_3_1.csv', b'pred'),
                'run_meta': (payload / 'v0_3_1/predictions_v0_3_1_run_meta.json', b'placeholder'),
                'predictions_repeat': (payload / 'v0_3_1_repeat/predictions_v0_3_1.csv', b'pred2'),
                'run_meta_repeat': (payload / 'v0_3_1_repeat/predictions_v0_3_1_run_meta.json', b'placeholder'),
            }
            for k, (p, b) in files.items():
                p.write_bytes(b)
            decision = 'd' * 64
            rules = 'r' * 64
            dedup = 'q' * 64
            input_hash = h(b'input')
            rm = dict(classifier_version='0.3.1', n=900, decision_sha256=decision,
                      input_sha256_before={'input': input_hash, 'rules': rules, 'dedup': dedup},
                      input_sha256_after={'input': input_hash, 'rules': rules, 'dedup': dedup})
            for k in ('run_meta', 'run_meta_repeat'):
                files[k][0].write_text(json.dumps(rm), encoding='utf-8')
            commitment = dict(n=900, classifier_version='0.3.1', decision_sha256=decision,
                              rules_sha256=rules, dedup_checkpoint_sha256=dedup,
                              hashes={k: h(p.read_bytes()) for k, (p, b) in files.items()})
            cp = root / 'commitment.json'
            cp.write_text(json.dumps(commitment), encoding='utf-8')
            r = V.verify_commitment(cp, root)
            self.assertTrue(r['ok'], r['errors'])
            self.assertEqual(r['matched'], 7)
            files['predictions'][0].write_bytes(b'pred-TAMPER')
            r2 = V.verify_commitment(cp, root)
            self.assertFalse(r2['ok'])
            self.assertTrue(any('hash mismatch for predictions' in e for e in r2['errors']))


if __name__ == '__main__':
    unittest.main()
