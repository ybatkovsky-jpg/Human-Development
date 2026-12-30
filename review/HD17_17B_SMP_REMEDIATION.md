# HD-17.17B — SMP-01..07 remediation (2026-12-30, Lev)

## SMP-01 linked-version audit (P0) — DONE
Audit script: audit_linked.py; results: holdout/linked_exclusion_audit.json + linked_exclusion_audit_top20.csv.
- Seeds: 270 (180 calibration + 90 pilot; unique ids 270). Seeds without valid DOI: 6; valid DOI keys 257 (13 shared keys); valid title+year keys 263.
- Matching reports (valid keys only): by DOI 83 hits in 83 groups; by title+year 83 hits in 83 groups; union 83; both 83; DOI-only 0; title+year-only 0. All groups size 1 (no large collision groups). Top-20 lists in CSV.
- Sentinels ('not_reported', empty, n/a, none, unknown, etc.) excluded from keys. Previous 2,099 linked exclusions were a sentinel-key artifact (not_reported DOI/title matched broadly); replaced.
- New exclusions: 353 (180 calibration + 90 pilot + 83 linked) → eligible frame 99,438. Strata: CH 384, INT 2,557, MET 1,291, MOR 3,593, PHY 81,713, PSY 9,900. Frame manifest updated.

## SMP-02 --form-samples implementation — DONE
sampling_script.form_samples: owner gate → load frame → draw A → compute B5 features → draw B (shared RNG) → verify → extract abstracts/language → write HOLDOUT_A_sample.csv, HOLDOUT_B_sample.csv, HOLDOUT_decisions_template.csv, sampling_verification.json. NOT executed (owner confirmation absent → HOLD).

## SMP-03 owner confirmation bound to gold SHA256 — DONE
OWNER_CONFIRMATION.json must contain: gold_v21_confirmed=true, confirmed_by='owner', confirmed_at_utc, gold_sha256='0c93a014e29f9d9c07a96583bc2ac89be9f6d11f04455b942d54c46800fe9a31' (actual sha256 of calibration_gold_v2.1.csv; checked), confirmed_records=180, decision_changes=0. Script rejects mismatch. No confirmation file was created.

## SMP-04 RNG sequence A→B — DONE
One random.Random(seed=20261230) instance used for A then B (no re-initialization); deterministic tests.

## SMP-05 B2 consistency — DONE
B2 rule comes from sampling_rules.json title_patterns + design flags; identical in JSON and Python.

## SMP-06 abstracts/language for B5 — IMPLEMENTED
compute_b5_flags/is_incomplete_or_language/extract_abstracts implemented (streaming raw pages + PHY fill; language missing is NOT non-English). Logic unit-tested; full raw pass executes at formation.

## SMP-07 verification of formed samples — DONE
verify_samples checks counts, A/B overlap, exclusion overlap, frame membership, stratum quotas; form_samples writes sampling_verification.json with shortfalls, seed and output SHA256; errors abort.

## Weighted CI method frozen (pre-specified)
screening/holdout_stats.py + test_holdout_stats.py: stratified weighted proportion with FPC and Agresti-Coull boundary adjustment (documented in review/HD17_HOLDOUT_SAMPLING_PROCEDURE.md).
Tests: test_sampling 9/9 OK; test_holdout_stats 4/4 OK. Full unit suite: 34 evaluator/classifier tests + 13 sampling/stats tests = 47 OK (run locally 2026-12-30).
