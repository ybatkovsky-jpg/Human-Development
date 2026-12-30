# HD-17.16E — classifier v0.3.0 + gold verification + evaluator fixes (2026-12-30, Lev)

Internal calibration on 180 records (gold v2.1). Not independent validation. Mass classification and auto-exclusion remain HOLD.

## P0 results
- Gold v2/v2.1 full row-by-row verification: [] errors; n=180; decisions {"include":117,"exclude":20,"uncertain":43}; v2→v2.1 decision changes 0; change log ids ["CAL-008","CAL-033","CAL-131"] (CAL-008 controlled_crossover/allocation unknown; CAL-033 UNC_DESIGN; CAL-131 UNC_RELEVANCE + scoping_review). File: gold_v21_verification.json.
- EVAL-C01..05 fixed: duplicate column names rejected; full value validation (reason/design/track/evidence/excluded_from_dataset/elapsed); empty manifest fails; zero F1 (defined) = 0.0 vs undefined None; unknown design rejected (strict known dictionary). Output path collision rejected in classifier; input SHA256 re-checked after all writes; decision_sha256 covers all substantive fields.
- CLS-C01 fixed: EXCLUDE only on explicit nonhuman evidence (explicit context or nonhuman subject in title) with no human terms; mixed/ambiguous population → UNCERTAIN (UNC_POPULATION). Regression test: human microbiome/mixed study not excluded.
- CLS-C02 fixed: relevance requires strong semantic phrase (with negation guard for abstract mentions) or non-ambiguous domain term; ambiguous single terms (fairness, trust, conflict, learning, stress, etc.) do not establish relevance by themselves. MOR/INT homonyms addressed.
- CLS-C03/C04: design from title first, then abstract (protocol patterns in abstract; pubType used when present).
- CLS-C05: safety/clinical contextual phrase lists (not single generic words).
- CLS-C06: relevance evidence with field/start/end/quote added.
- CLS-C07: eligible_designs in rules JSON.
- CLS-C08: input SHA256 re-checked after output writes.
- CLS-C09: decision hash includes all substantive fields (sample, domains, decision, code, design, track, population, hits, evidence, rule ids).

## Comparison (internal calibration; gold decisions identical across v1/v2/v2.1)
| version | accuracy | ADVANCE sensitivity | false exclusion ADVANCE | include P/R | uncertain P/R | exclude P/R |
|---|---:|---:|---:|---|---|---|
| 0.1.0 | 0.7056 | 1 | 0 | 0.7413 / 0.906 | 0.5429 / 0.4419 | 1 / 0.1 |
| 0.2.0 | 0.7222 | 1 | 0 | 0.7704 / 0.8889 | 0.5581 / 0.5581 | 1 / 0.1 |
| 0.3.0 | 0.6944 | 1 | 0 | 0.8067 / 0.8205 | 0.4576 / 0.6279 | 1 / 0.1 |

## v0.3.0 confusion matrix (gold v2.1 rows, predicted columns)
| gold \ pred | include | uncertain | exclude |
|---|---:|---:|---:|
| include | 96 | 21 | 0 |
| uncertain | 16 | 27 | 0 |
| exclude | 7 | 11 | 2 |

## Per-domain v0.3.0
| domain | accuracy | ADVANCE sensitivity | false exclusions ADVANCE |
|---|---:|---:|---:|
| CH | 0.7667 | 1 | 0 |
| INT | 0.6667 | 1 | 0 |
| MET | 0.7333 | 1 | 0 |
| MOR | 0.4667 | 1 | 0 |
| PHY | 0.7 | 1 | 0 |
| PSY | 0.8333 | 1 | 0 |

## Consistency v0.3.0
reason code track 1; code exact agreement with gold v2.1 0.5444; design exact 0.4111, family 0.4833.

## Validation & tests
- format errors []; duplicates 0; lost 0; auto-excluded 0; canonical SHA256 unchanged true
- two consecutive runs: identical decision_sha256 900f88d330285120505aebe1c7fad34936acc72da3dee3ab1f9c9160f1c49259 (PASS)
- tests: python -m unittest test_evaluator test_evaluator_v2 test_classifier_v03 -v → 29 tests OK (10 original + 8 EVAL-C + 11 classifier regression)
- timing: total 1388.31 ms, mean 7.7128 ms/record, max 29.5884 ms

## Trade-off note
v0.3.0 is stricter (strong/negation-aware relevance, mixed population -> uncertain): accuracy 0.6944 vs v0.2.0 0.7222; include precision 0.8067 vs 0.7704; include recall 0.8205 vs 0.8889; uncertain recall 0.6279 vs 0.5581. It advances 178/180 records (no volume reduction) and excludes only 2/20 gold excludes. Intended as frozen conservative baseline for independent HOLDOUT validation; not for mass screening.

## Files
review/hd17_production/screening/: rules_v0_3.json, classifier_v0_3.py, evaluate_v0_3.py, evaluator_lib.py, verify_gold.py, gold_v21_verification.json, test_evaluator.py, test_evaluator_v2.py, test_classifier_v03.py; classifier_v0_3/: predictions_v0_3.csv, predictions_v0_3_run_meta.json, confusion_matrix_v0_3.csv, metrics_v0_3.json, errors_v0_3.csv, SHA256SUMS.txt. Procedure: review/HD17_HOLDOUT_SAMPLING_PROCEDURE.md.
