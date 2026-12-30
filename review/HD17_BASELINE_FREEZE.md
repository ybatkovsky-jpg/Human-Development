# HD-17.17A — baseline freeze (2026-12-30)

Rule-based classifier baseline is FROZEN for independent HOLDOUT evaluation. Further tuning of classification rules on the 180 calibration records is STOP (VERA HD-17.16F).

## Frozen components
- Rules: rules_v0_3.json (version 0.3.0; UNCHANGED in v0.3.1).
- Classifier code: classifier_v0_3_1.py (technical patch v0.3.1; no rule/classification changes).
- Evaluator: evaluate_v0_3_1.py + evaluator_lib.py (FREEZE-03..06 checks added).
- Calibration gold: calibration_gold_v2.1.csv (decisions 117 include / 20 exclude / 43 uncertain; 0 decision changes vs v1) — owner confirmation PENDING.
- Frame basis: review/hd17_production/dedup_checkpoint.csv (checkpoint 014, 99,701 unique MED-ID reports; sha256 a4f97c979f2fe7083f5b69655b5ed39880a67eed17e30462905b3d5d05602a9e).
- Environment: Python 3.12.10, Windows; standard library only.

## SHA256 (key components)
```
797b4d9cd1a2449c116c432119c28f0115e3b0b2756f474cd88df892185164d6  rules_v0_3.json
7e59b9970219580565c5328e0a17f4de9a50bca9720a2d91e358a564d41386a2  classifier_v0_3_1.py
3d99e0dd87d5d75abe453a555c5757d512f5478f0c2c7fb2cc087a5817b236ff  evaluate_v0_3_1.py
a591875545b530c36144ee1c20e7b333dbd0298a5b2836bd796cb428b6f1eb4b  evaluator_lib.py
0c93a014e29f9d9c07a96583bc2ac89be9f6d11f04455b942d54c46800fe9a31  calibration_gold_v2.1.csv
e51c32b960da6ee0011f9d37634b3faed3efb70c85ea69e99067f324e36891b1  calibration_gold_v2.1_changes.csv
51cfab197af5c79f01dd9746a1b1389b07f456ee273b952650141595b63254d9  calibration_sample.csv
153de1a232eb427db8e1d87ebeb5e6847fd3c6c0198ab5964be551d4876059a8  test_evaluator.py
6d5ef0c71e8dd6c0f44daff183439d12659cb32264da93c4802167e6649b83bf  test_evaluator_v2.py
3040277ef96f043220037bd4cf0e98e9e8bf095b62dee0f780761371310dfaa6  test_evaluator_v3.py
16deb734c6ecceadb10548c9a569d1a09686e5366e9ed68fb1342813c36c6d99  test_classifier_v03.py
ee5998abb5160639e7a7824dd9a574d369e73b22b2d4510a11b0dec50014b50d  sampling_rules.json
69f88be18a1b3b718c1aaa41bd14bb568f27fcbccb82f786db8c67de4147dd10  sampling_script.py
0a5e77bfc55355c82a2b615986c034e5036583430b2f09edcf4c9f172e67819c  test_sampling.py
f760ce3d40e3d5b4fad5b5058395708ab725c0b7a12bebf2fc39cd474aba8f42  holdout/sampling_frame_manifest.json
```

## Technical patch v0.3.1 (FREEZE-01..06, no rule changes)
- FREEZE-01: run-meta path also checked against input paths (output collisions rejected).
- FREEZE-02: input SHA256 re-checked after predictions AND after run-meta write.
- FREEZE-03: reason_code validated against approved rules list (not regex).
- FREEZE-04: evidence/relevance evidence offsets verified against stripped title/abstract text (0 errors on 180).
- FREEZE-05: elapsed_ms must be finite and non-negative.
- FREEZE-06: manifest rejects duplicate paths.
Verified: decisions on 180 identical to v0.3.0 (decision_sha256 900f88d330285120505aebe1c7fad34936acc72da3dee3ab1f9c9160f1c49259); accuracy 0.6944; ADVANCE sensitivity 1.0; false exclusions ADVANCE 0; evidence errors 0; format errors 0; duplicates 0; lost 0; auto-excluded 0; canonical SHA unchanged; two consecutive runs identical; 34/34 unit tests OK + 5/5 sampling tests OK. Metrics: classifier_v0_3_1/metrics_v0_3_1.json.

## Not allowed on this baseline
- Changing classification rules, thresholds, dictionaries after seeing any HOLDOUT labels (would require a new independent sample).
- Mass classification of 99,701 / automatic exclusion (HOLD).
- Treating internal calibration numbers as validation.

## Gate to HOLDOUT formation
Owner confirmation of calibration gold v2.1 (screening/holdout/OWNER_CONFIRMATION.json) is required; sampling script refuses --form-samples without it. HOLDOUT methodology approved with conditions (HOLD-01..10) — final procedure: review/HD17_HOLDOUT_SAMPLING_PROCEDURE.md.
