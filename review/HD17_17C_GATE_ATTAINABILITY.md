# HD-17.17C — gate attainability check for weighted ADVANCE sensitivity (OPEN QUESTION, no labels used)

Date: 2026-12-30. Author: Lev (technical local test). Status: **RESOLVED by VERA on 2026-12-30** — she kept the weighted design-aware estimate/CI as the primary criterion and clarified the INSUFFICIENT_EVIDENCE versus FAIL boundary. No rules, thresholds, samples or predictions were changed.

## Question

The frozen procedure contains two different statements that can be read as specifying the ADVANCE sensitivity gate:

- `HD17_HOLDOUT_SAMPLING_PROCEDURE.md` line 34: "sensitivity = fraction of gold-ADVANCE records not proposed EXCLUDE; lower Wilson 95% bound >=98% on the actual number of ADVANCE records."
- The same procedure (lines 15, 37, and the SMP-11 ratio-CI section) says HOLDOUT-A estimates must be design-aware/weighted and that ADVANCE sensitivity and EXCLUDE precision are conditional weighted ratios computed by `holdout_stats.stratified_ratio_ci` (Taylor linearization + FPC; zero-variance boundary = weighted Wilson with Kish effective n).

The second reading may make the >=98% lower-bound gate unattainable even for a classifier with **zero errors**, because the equal-per-stratum sample of 100 has extremely unequal population weights (PHY 81,713 vs CH 384).

## Local computation (no HOLDOUT labels used)

Inputs only: frozen `holdout/sampling_frame_manifest.json` stratum sizes and the frozen `holdout_stats.stratified_ratio_ci` implementation.

When sensitivity has zero errors (all gold-ADVANCE retained), the weighted ratio point estimate is 1.0 and the function returns the zero-variance boundary: weighted Wilson with `n_eff = D^2 / sum_h(w_h^2 a_h)`.

| Hypothetical gold-ADVANCE composition in HOLDOUT-A | n_eff | weighted lower 95% | lower >= 0.98? |
|---|---:|---:|:---:|
| all 600 records (100 in every stratum) | 145.49 | 0.974276 | NO |
| 100 in each of CH/INT/MET/MOR/PSY + **1** in PHY | 184.80 | 0.979636 | NO |
| same + 5 in PHY | ~104.98 | 0.964701 | NO |
| 80 gold-ADVANCE in every stratum | 116.39 | 0.968050 | NO |
| 100 in each of CH/INT/MET/MOR/PSY + **0** in PHY | 263.41 | 0.985626 | YES |

Only the last, artificial composition (no PHY record is gold-ADVANCE) passes the weighted gate in this family of examples. Across all k=1..100 PHY gold-ADVANCE records (with the other five strata held at 100 each), the **maximum** weighted lower bound was 0.979636 at k=1 and every value was below 0.98 (minimum 0.953975 at k=18). Thus any positive PHY gold-ADVANCE count makes the weighted gate fail in this family, even though the classifier made **no false exclusions**.

For comparison, the **unweighted** Wilson interval on 600/600 is `[0.993638, 1.0]`, which comfortably passes 0.98. The unweighted zero-error interval first exceeds 0.98 at n=189 (lower 0.98008).

## Why this matters

If the gate is operationalized with the weighted ratio lower bound, it does not measure only classifier errors: a perfect classifier can FAIL solely because of the frozen design's weight distribution. No amount of classifier improvement can fix this for most realistic gold-ADVANCE compositions. The same evaluation would then not be a fair test of the frozen classifier.

The issue is independent of VERA's decisions; it follows from the sample design, the frozen interval method and the threshold wording. It is separate from the still-open question about `INSUFFICIENT_EVIDENCE` and critical-safety operationalization.

## Decision needed (before interpreting final results; no post-label threshold changes)

VERA/owner should specify which pre-specified interval is authoritative for the ADVANCE sensitivity **gate**:

1. **Unweighted Wilson lower bound on the actual gold-ADVANCE count** — literal reading of procedure line 34. The stratified weighted ratio estimate and its weighted interval would still be reported as the design-aware primary estimate, with the unweighted interval used only for the pre-declared sensitivity threshold. This makes a perfect classifier pass and is consistent with the explicitly stated "actual number of ADVANCE records" wording.
2. **Weighted ratio lower bound** — then the >=98% gate is effectively unattainable for most gold-ADVANCE compositions, including perfect predictions; record this consequence and obtain an explicit methodological/owner decision before labels. Changing the sample size or interval after seeing labels would not be acceptable.

The same wording should be confirmed for EXCLUDE precision (unweighted zero-error adequacy 73/73 vs weighted interval). This memo does not choose an option and does not modify the frozen procedure, `holdout_stats.py`, thresholds, predictions or decisions.

## Reproducibility

The calculation uses only the public frame manifest and frozen module; it can be rerun with:

```python
import json, holdout_stats as H
sizes = json.load(open('holdout/sampling_frame_manifest.json'))['stratum_sizes']
strata = [dict(k=100, a=100, n=100, N=sizes[h]) for h in sizes]
print(H.stratified_ratio_ci(strata))  # lower 0.974276 for perfect 600/600
```

The evaluator harness implements the clarified rule (see Resolution) and still reports the unweighted reading as a diagnostic only.

## Resolution (VERA, 2026-12-30; before payload reveal)

VERA chose **option 2** — retain the weighted estimate and design-aware confidence interval for the primary admission criterion; moving to unweighted Wilson would change the statistical meaning because PHY is >82% of the frame while A takes 100 per stratum. She clarified the verdict boundary:

| Condition | Verdict |
|---|---|
| point >= 0.98, lower >= 0.98, no false exclusion of gold-ADVANCE | PASS |
| point >= 0.98, lower < 0.98, no false exclusion of gold-ADVANCE | INSUFFICIENT_EVIDENCE |
| point < 0.98 | FAIL |
| any false exclusion of gold-ADVANCE | FAIL |

Unweighted Wilson remains diagnostic only and has no admission authority. This is an interpretation clarification, not a threshold reduction. If the classifier is error-free but the design power is insufficient, a further independent sample with stratum-size-aware allocation would require separate approval; HOLDOUT and the 0.98 threshold are unchanged. The evaluator and regression tests were updated accordingly (zero errors with insufficient lower bound returns INSUFFICIENT_EVIDENCE, not FAIL; any false exclusion returns FAIL).
