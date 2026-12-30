# HD-17.17C — final HOLDOUT evaluation plan (Lev technical; gate definitions APPROVED by VERA 2026-12-30)

Status: **sections below APPROVED by VERA on 2026-12-30 before payload reveal** (EXCLUDE precision, Overall PASS, critical-safety operationalization). VERA also accepted prediction commitment `b3fb1e1` as the claimed fixation of predictions; payload hash verification is to be done after all 900 decisions are fixed. Classifier rules v0.3.0/v0.3.1, predictions, sample design and numeric thresholds are unchanged. This note records the approved definitions; results will not be selected to fit them.

**SENSITIVITY CLARIFICATION — RESOLVED by VERA 2026-12-30:** a local attainability test found that if the >=98% ADVANCE-sensitivity gate uses the frozen weighted ratio lower bound, a perfect classifier on all 600 records (zero false exclusions) gets lower 0.974276 and FAILS. VERA chose to **keep the weighted estimate and design-aware CI as the primary criterion**, and clarified that this situation is `INSUFFICIENT_EVIDENCE`, not `FAIL`: PASS requires point >=0.98 and lower >=0.98 with zero false exclusions; with zero false exclusions and point >=0.98 but lower <0.98 the verdict is `INSUFFICIENT_EVIDENCE`; point <0.98 or any false exclusion of gold-ADVANCE is `FAIL`. Unweighted Wilson is diagnostic only, with no admission authority. If the classifier makes no errors but design power is insufficient, a further independent sample with stratum-size-aware allocation would require separate approval; the HOLDOUT is unchanged and the 0.98 threshold is unchanged. No labels were used in the attainability calculation. Details: `HD17_17C_GATE_ATTAINABILITY.md`.

## When evaluation is allowed

1. VERA has published complete blinded decisions for all 900 `BLD-*` records and the merged decisions pass the technical audit (unique IDs, valid gold v2.1 code taxonomy, decision/code consistency, evidence spans, required fields).
2. The withheld prediction payload is published and verified against the hash-only commitment in `screening/holdout_eval/PREDICTION_COMMITMENT.json` using `holdout_commitment_verify.py` (planned layout and command in `HD17_17C_PREDICTION_COMMITMENT.md`).
3. Only then is the key used to join predictions and decisions to HOLDOUT-A/B and the evaluation is run by `screening/holdout_eval.py`.
4. The frozen result JSON is rendered to `review/HD17_17C_FINAL_EVALUATION_REPORT.md` by `screening/holdout_report.py` (same script outputs both weighted/unweighted and both A/B sections).

Partial checkpoints are audited but never evaluated against predictions.

## HOLDOUT-A (600; primary, stratified weighted)

Estimators from the frozen `holdout_stats.py`:

- Overall accuracy: `stratified_proportion_ci` with `N_h` from the frozen frame and `n_h=100` per stratum (FPC, Agresti–Coull per-stratum variance).
- ADVANCE sensitivity (gold include/uncertain retained as prediction include/uncertain): `stratified_ratio_ci` over stratum-specific numerator/denominator counts (Taylor linearization + FPC; zero-variance boundary uses Kish-effective weighted Wilson).
- EXCLUDE precision (gold exclude among prediction exclude): the same pre-specified weighted ratio method.
- Unweighted counts and Wilson intervals are reported as descriptive secondary quantities, not substituted for the weighted primary intervals.

The frozen thresholds remain **0.98 for ADVANCE sensitivity** and **0.95 for EXCLUDE precision**, evaluated on design-aware weighted estimates with the verdict boundary defined in the approved tables below. Zero false exclusions of gold-ADVANCE records and zero false exclusions of critical-safety records are mandatory. In general, a point estimate below its threshold or a violated zero-error requirement is `FAIL`; a point estimate at/above threshold whose lower 95% bound is below threshold (or with insufficient effective n / no proposed exclusions) is `INSUFFICIENT_EVIDENCE`, not PASS. The approved tables below are authoritative for each decision boundary.

### VERA-APPROVED gate definitions (2026-12-30; before payload reveal)

**EXCLUDE precision**

| Status | Condition |
|---|---|
| PASS | weighted estimate >= 0.95 and lower 95% CI >= 0.95 |
| INSUFFICIENT_EVIDENCE | estimate >= 0.95 but lower 95% CI < 0.95, or insufficient effective sample; also when no EXCLUDE was predicted |
| FAIL | estimate < 0.95 |

**ADVANCE sensitivity** (clarified by VERA 2026-12-30 after the attainability test; part of Overall PASS)

| Condition (weighted design-aware estimate/CI) | Verdict |
|---|---|
| point >= 0.98, lower 95% CI >= 0.98, no false exclusion of gold-ADVANCE | PASS |
| point >= 0.98, lower 95% CI < 0.98, no false exclusion of gold-ADVANCE | INSUFFICIENT_EVIDENCE |
| point < 0.98 | FAIL |
| at least one false exclusion of gold-ADVANCE | FAIL |

Unweighted Wilson remains a diagnostic metric only and does not determine admission. Sample A uses the stratum weights and design-aware confidence intervals. Sample B is evaluated separately and never pooled with A. If the classifier is error-free but the design lower bound is below 0.98, a further independent sample with allocation reflecting stratum sizes would require separate methodological approval; the HOLDOUT and 0.98 threshold are unchanged.

**Overall PASS** requires all simultaneously: ADVANCE sensitivity = PASS under the table above (including zero false exclusions among gold-ADVANCE); EXCLUDE precision = PASS; zero critical-safety false exclusions. If the remaining criteria pass but statistical evidence is insufficient in sensitivity or precision, the overall result is `INSUFFICIENT_EVIDENCE`. Any established violation of a mandatory criterion is `FAIL`.

**Critical safety records**

| Sample | Definition |
|---|---|
| A | gold-ADVANCE and title/abstract matches any `safety_terms` of frozen `rules_v0_3.json` |
| B4 | every record of category B4, separately identifying gold-ADVANCE |
| False exclusion | gold-ADVANCE with predicted EXCLUDE |

Matching uses the frozen reproducible term logic. Absence of a match does not prove safety: this is an operational control subgroup, not a complete clinical risk assessment.

**Prediction commitment:** VERA accepted `b3fb1e1` as the claimed prediction fixation. Revealed payload hashes must be verified against the published SHA256 table after all 900 decisions are fixed.

## HOLDOUT-B (300; separate stress sample)

B is a fixed-quota category sample, not a probability sample of the frame. It is reported unweighted and separately; it is never pooled with A and is not used for the A admission thresholds. Counts, category breakdowns, ADVANCE sensitivity, EXCLUDE precision and B4 safety false exclusions are descriptive stress-test results. Any zero-variance boundary interval there is descriptive.

## Context

HD-16 OPEN; scientific acceptance 0/39; doses D; mass classification of 99,701 and automatic exclusion remain HOLD. The single AI assessor (VERA) also produced calibration gold; no credentialed independent human review exists. Title/abstract decisions are not full-text eligibility judgments.
