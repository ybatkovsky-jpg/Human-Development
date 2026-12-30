# HD-17.17C — final HOLDOUT evaluation plan (Lev technical; gate interpretation PROVISIONAL pending VERA)

Status: **proposed interpretation, sent to VERA on 2026-12-30, awaiting confirmation.** Classifier rules v0.3.0/v0.3.1, predictions, sample design and numeric thresholds are unchanged. This note does not lower or raise any threshold; it makes the operational meaning of the pre-specified criteria explicit before the prediction payload is revealed. If VERA specifies different wording, this document will be amended before evaluation; results will not be selected to fit the interpretation.

**OPEN METHODOLOGICAL ISSUE (added 2026-12-30):** a local attainability test found that if the >=98% ADVANCE-sensitivity gate uses the frozen weighted ratio lower bound, a perfect classifier on all 600 records (zero false exclusions) gets lower 0.974276 and FAILS; for any positive PHY gold-ADVANCE count in the tested 100-per-other-stratum family the weighted lower bound is below 0.98. The literal procedure wording also refers to the unweighted Wilson lower bound on the actual number of ADVANCE records. This must be resolved by VERA/owner before the gate is interpreted. No labels were used in the calculation. Details and reproducible numbers: `HD17_17C_GATE_ATTAINABILITY.md`. Thresholds/rules are unchanged; the evaluator reports both weighted and unweighted quantities.

## When evaluation is allowed

1. VERA has published complete blinded decisions for all 900 `BLD-*` records and the merged decisions pass the technical audit (unique IDs, valid gold v2.1 code taxonomy, decision/code consistency, evidence spans, required fields).
2. The withheld prediction payload is published and verified against the hash-only commitment in `screening/holdout_eval/PREDICTION_COMMITMENT.json`.
3. Only then is the key used to join predictions and decisions to HOLDOUT-A/B and the evaluation is run by `screening/holdout_eval.py`.

Partial checkpoints are audited but never evaluated against predictions.

## HOLDOUT-A (600; primary, stratified weighted)

Estimators from the frozen `holdout_stats.py`:

- Overall accuracy: `stratified_proportion_ci` with `N_h` from the frozen frame and `n_h=100` per stratum (FPC, Agresti–Coull per-stratum variance).
- ADVANCE sensitivity (gold include/uncertain retained as prediction include/uncertain): `stratified_ratio_ci` over stratum-specific numerator/denominator counts (Taylor linearization + FPC; zero-variance boundary uses Kish-effective weighted Wilson).
- EXCLUDE precision (gold exclude among prediction exclude): the same pre-specified weighted ratio method.
- Unweighted counts and Wilson intervals are reported as descriptive secondary quantities, not substituted for the weighted primary intervals.

The frozen thresholds remain: ADVANCE sensitivity lower 95% bound >= 0.98; EXCLUDE precision lower 95% bound >= 0.95 **with adequacy**, otherwise `INSUFFICIENT_EVIDENCE`; zero false exclusions of gold-ADVANCE records; zero false exclusions of critical safety records. `FAIL` means the observed point estimate is below the relevant threshold (or a zero-error requirement is violated). `INSUFFICIENT_EVIDENCE` means the point estimate is at/above threshold but the lower 95% bound is below threshold (including too few proposed exclusions); it is not a pass.

### Proposed gate interpretation (awaiting VERA)

- **ADVANCE sensitivity**: PASS iff lower weighted 95% bound >= 0.98 and the number of gold-ADVANCE records predicted EXCLUDE is zero; otherwise FAIL (INSUFFICIENT_EVIDENCE only if the gold-ADVANCE denominator is zero, which is not expected).
- **EXCLUDE precision**: PASS iff weighted point estimate >= 0.95 and lower weighted 95% bound >= 0.95; FAIL iff point estimate < 0.95; INSUFFICIENT_EVIDENCE iff point >= 0.95 and lower < 0.95 (including no proposed exclusions).
- **Critical safety records**: proposed operationalization — gold-ADVANCE records whose title or abstract matches any `safety_terms` entry in frozen `rules_v0_3.json` using the classifier's exact term-boundary matching. A predicted EXCLUDE is a false exclusion. For HOLDOUT-B, the whole B4 safety category is also reported separately. This operationalization is provisional; it is computed but not treated as final until VERA confirms or replaces it.
- **Overall**: PASS iff sensitivity, precision (with adequate evidence) and critical-safety conditions pass; FAIL if any criterion fails; otherwise INSUFFICIENT_EVIDENCE.

## HOLDOUT-B (300; separate stress sample)

B is a fixed-quota category sample, not a probability sample of the frame. It is reported unweighted and separately; it is never pooled with A and is not used for the A admission thresholds. Counts, category breakdowns, ADVANCE sensitivity, EXCLUDE precision and B4 safety false exclusions are descriptive stress-test results. Any zero-variance boundary interval there is descriptive.

## Context

HD-16 OPEN; scientific acceptance 0/39; doses D; mass classification of 99,701 and automatic exclusion remain HOLD. The single AI assessor (VERA) also produced calibration gold; no credentialed independent human review exists. Title/abstract decisions are not full-text eligibility judgments.
