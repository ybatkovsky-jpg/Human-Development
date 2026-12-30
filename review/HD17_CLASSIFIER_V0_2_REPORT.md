# HD-17.16C — classifier v0.2.0 (rule-based) vs v0.1.0 on internal calibration (2026-12-30, Lev technical)

Internal calibration on 180 records (gold v2.1). Not independent validation. Mass classification and auto-exclusion remain HOLD. No gold/notes are used as inputs.

## Changes vs v0.1.0 (HD-17.16B review)
- CLS-B01/B02: design detection over title first, then abstract; protocol detection uses explicit protocol phrases (title or abstract).
- CLS-B03: nonhuman population requires nonhuman evidence in TITLE or >=2 distinct nonhuman terms in abstract without human terms.
- CLS-B04/B05: relevance requires >=1 domain term across ALL report domains (domains from dedup_checkpoint membership; sample domain fallback).
- CLS-B06: separate safety/clinical detectors and track_pred (measurement / clinical_safety / core / decision).
- CLS-B07: missing abstract (<50 chars) -> UNCERTAIN (UNC_INSUFFICIENT) mandatory.
- CLS-B08: evidence with field, start, end, quote (offsets in stripped plain text).
- CLS-B09: scoping_review is NOT equated to systematic_review -> UNC_DESIGN.
- CLS-B10: thresholds, design order, codes, terms from rules_v0_2.json all drive behavior.
- Gold v2.1 metadata corrections (GOLD-01..05) with change log; decisions unchanged.

## Comparison v0.1.0 (gold v2) vs v0.2.0 (gold v2.1)
| metric | v0.1.0 | v0.2.0 |
|---|---|---|
| accuracy | 0.7056 | 0.7222 |
| ADVANCE sensitivity (95% CI) | 1 ([0.9766,1]) | 1 ([0.9766,1]) |
| false exclusion of ADVANCE | 0 | 0 |
| exclude precision / recall | 1 / 0.1 | 1 / 0.1 |
| uncertain precision / recall | 0.5429 / 0.4419 | 0.5581 / 0.5581 |
| include precision / recall | 0.7413 / 0.906 | 0.7704 / 0.8889 |

## v0.2.0 confusion matrix (gold v2.1 rows, predicted columns)
| gold \ pred | include | uncertain | exclude |
|---|---:|---:|---:|
| include | 104 | 13 | 0 |
| uncertain | 19 | 24 | 0 |
| exclude | 12 | 6 | 2 |

## Per-domain v0.2.0
| domain | accuracy | ADVANCE sensitivity | false exclusions ADVANCE |
|---|---:|---:|---:|
| CH | 0.7667 | 1 | 0 |
| INT | 0.6667 | 1 | 0 |
| MET | 0.7667 | 1 | 0 |
| MOR | 0.5667 | 1 | 0 |
| PHY | 0.7333 | 1 | 0 |
| PSY | 0.8333 | 1 | 0 |

## Consistency v0.2.0
- reason_code track consistent with decision: 1
- reason_code exact agreement with gold v2.1: 0.5667
- design exact agreement (normalized): 0.3667; family agreement: 0.4389

## Validation (actual checks, EVAL-01..08)
- format errors: []; duplicates: 0; missing/lost: 0; extra: 0; auto_excluded (from output column): 0; canonical input SHA256 unchanged: true
- two consecutive runs: identical decision_sha256 9ace65dc508637ed87cdd9f0b83b66207a5c7b8faeec220a393f217929b5a5da (PASS)
- negative tests: python -m unittest test_evaluator -v -> 10 tests OK (duplicates, invalid decision, missing column, width errors, None precision, design normalization, manifest missing/mismatch/build, auto-excluded count)
- timing: total 1294.07 ms, mean 7.1893 ms/record, max 27.5945 ms

## Thresholds for next version (per VERA HD-17.16B; to be assessed on HOLDOUT)
ADVANCE sensitivity >=98% and lower 95% CI >=98%; 0 false exclusions of critical safety records; EXCLUDE precision >=95% (undefined if no exclusions); format 100%; reproducibility 100%; lost 0; auto-excluded 0.
v0.2.0 still proposes 178/180 advance (no meaningful volume reduction) and exclude recall 10%: not ready for mass use; remains a conservative baseline.

## Files
- review/hd17_production/screening/calibration_gold_v2.1.csv (+changes log)
- rules_v0_2.json, classifier_v0_2.py, evaluate_v0_2.py, evaluator_lib.py, test_evaluator.py, make_gold_v21.py
- classifier_v0_2/: predictions_v0_2.csv, predictions_v0_2_run_meta.json, confusion_matrix_v0_2.csv, metrics_v0_2.json, errors_v0_2.csv, SHA256SUMS.txt

## Reproduction
```
cd review/hd17_production/screening
python make_gold_v21.py  (run from review/hd17_production for gold v2.1; or adjust ROOT)
python classifier_v0_2.py   (twice; compare decision_sha256)
python evaluate_v0_2.py
python -m unittest test_evaluator -v
```
