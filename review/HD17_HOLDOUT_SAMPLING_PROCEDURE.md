# HD-17 — HOLDOUT sampling procedure (FINAL, 2026-12-30; Lev technical; VERA-approved methodology with conditions)

This is the single final edition; it supersedes earlier drafts/appendices. Sampling script: screening/sampling_script.py; rules: screening/sampling_rules.json; frame manifest: screening/holdout/sampling_frame_manifest.json.

## Data and frame
- Frame: 99,701 unique MED-ID reports (checkpoint 014 dedup_checkpoint.csv; report_id, domains, title/year/doi).
- Exclusions (HOLD-03): 263 distinct canonical reports = 180 calibration + 83 pilot-matched reports (90 pilot records all matched via PMID; 7 coincide with calibration; 0 linked versions beyond pilot). Mappings: holdout/pilot_identity_mapping.csv; audit holdout/linked_exclusion_audit.json (sentinels excluded); integrity: holdout/frame_integrity_verification.json (99,701 − 263 = 99,438 = sum of strata).
- Eligible frame: 99,438 reports. Strata sizes after deterministic assignment: CH 384, INT 2557, MET 1291, MOR 3593, PHY 81713, PSY 9900 (see frame manifest for SHA256 and counts).
- Fixed seed 20261230 (HOLD-04). Python random.Random(seed); pools sorted by report_id; stratum order alphabetical.

## HOLDOUT-A — 600 (100 per domain; HOLD-01/02/05/07)
1. Domain strata formed BEFORE random draw: each eligible report assigned to exactly one domain — rarest domain first by eligible-domain counts; ties broken alphabetically.
2. In each domain stratum sample min(100, size) without replacement (random.Random(seed) sequence).
3. Record inclusion probability (quota/N_stratum) and weight (N_stratum/quota) per record; shortfall documented if a stratum has <100.
4. Overall HOLDOUT-A metrics require design-aware (stratified, weighted) estimates and intervals, not pooled unweighted accuracy.
5. Predicted labels are hidden from VERA (HOLD-08); labels never used for rule tuning.

## HOLDOUT-B — 300 (stress test; HOLD-06/10)
Fixed category order; each category sampled from eligible frame minus HOLDOUT-A and earlier categories (same deterministic RNG sequence; pools sorted; quotas; shortfall documented):
| id | category | quota | operational rule |
|---|---|---:|---|
| B1 | potentially_irrelevant_publications | 60 | title contains an ambiguous/homonym domain term and no strong phrase (rules v0.3 strong_terms) |
| B2 | protocols_corrections_reviews | 50 | title matches protocol/corrigendum/scoping_review/narrative_review/qualitative patterns |
| B3 | clinical_studies | 50 | title matches clinical_terms (patients with, clinical trial, disease, disorder, syndrome...) |
| B4 | safety_and_contraindications | 50 | title matches safety_terms (safety, adverse event(s), harms, side effect(s), tolerability, contraindication(s)) |
| B5 | incomplete_abstracts_or_other_languages | 40 | abstract missing/short (<50 chars) OR language reported and not 'eng'; missing language is NOT treated as non-English |
| B6 | mixed_designs_or_multiple_domains | 50 | >=2 domain memberships OR title matches >=2 distinct design patterns |
HOLDOUT-B results are reported separately and NOT pooled with HOLDOUT-A overall accuracy.

## Sampling verification (HOLD-07)
sampling_verification.json must confirm: no overlap A/B/calibration/pilot; counts 600/300; quotas met or shortfall registered; frame and seed recorded; SHA256 of sample files.

## Statistics and admission thresholds
- ADVANCE = INCLUDE or UNCERTAIN; sensitivity = fraction of gold-ADVANCE records not proposed EXCLUDE; lower Wilson 95% bound >=98% on the actual number of ADVANCE records.
- Critical safety records: false exclusions must be 0.
- EXCLUDE precision: point estimate >=95% only if adequately powered — lower Wilson 95% bound >=95% (zero-error unweighted requires >=73 proposed exclusions; 98% requires 189). If insufficient proposed exclusions, report INSUFFICIENT_EVIDENCE, not PASS.
- HOLDOUT-A stratified estimates use weighted/design-aware intervals; unweighted Wilson figures only for unweighted quantities.
- Format valid 100%, reproducibility 100%, lost 0, auto-excluded 0.

## Blinding and roles
- Lev: builds sample, hashes, technical checks; does not see VERA's decisions before submission.
- VERA (assessor): evaluates titles/abstracts without classifier predictions; records include/exclude/uncertain + reason_code + evidence locator in the blinded form (HOLDOUT_blind_form.csv).
- Blinded form: 900 rows in one random order, keyed only by blind_id (BLD-0001..BLD-0900), containing title/abstract/language and empty decision fields. It contains no set, stratum, category, report_id, weight, inclusion probability, classifier prediction or predicted decision. The correspondence is in the separate HOLDOUT_blind_key.csv; the assessor must not open the key until their decisions are completed and sealed. This is procedural blinding, not cryptographic concealment: the key is published for reproducibility/audit.
- Owner: confirms and adjudicates disputed cases; must confirm calibration gold v2.1 before formation.
- Independent specialist recommended for external review; without one, sample is independent of rule development but not of assessor systematic error.

## Gate for formation
Formation of 900 records (--form-samples) is BLOCKED until owner confirms calibration gold v2.1: screening/holdout/OWNER_CONFIRMATION.json with {"gold_v21_confirmed": true, "confirmed_by": "owner"}. Without it the script exits with HOLD.

## Outputs when formed
screening/holdout/HOLDOUT_A_sample.csv (600), HOLDOUT_B_sample.csv (300), HOLDOUT_decisions_template.csv (header only; internal template), HOLDOUT_blind_form.csv (900, blinded evaluation sheet), HOLDOUT_blind_key.csv (900, separate key), extraction_coverage_report.json, sampling_verification.json, SHA256SUMS.txt.

## Formation record (2026-12-30)
Owner confirmed gold v2.1 (SHA256 0c93a014e29f9d9c07a96583bc2ac89be9f6d11f04455b942d54c46800fe9a31; 180 records; 0 decision changes); holdout/OWNER_CONFIRMATION.json is bound to that SHA. The owner was shown the 180 decisions in review/HD17_GOLD_V21_OWNER_REVIEW.md before confirming.

Formation result: HOLDOUT-A 600 (100 in each of CH/INT/MET/MOR/PHY/PSY); HOLDOUT-B 300 (B1 60, B2 50, B3 50, B4 50, B5 40, B6 50); no shortfalls; A/B overlap 0; sample/exclusion overlap 0; 900/900 abstracts and language metadata extracted; 0 missing. Two deterministic runs produced identical sample and blind-form hashes. Sampling verification: errors [], written_csv_errors [], blind_form_errors []. Tests: 56/56 OK. Full record: review/HD17_17B2_HOLDOUT_FORMED.md. Next stage: HD-17.17C independent blinded assessment by VERA.

## Weighted CI method (pre-specified, frozen before holdout labels)
For HOLDOUT-A stratified proportion estimates (module screening/holdout_stats.py, tests test_holdout_stats.py):
- Stratum weight W_h = N_h / N (N_h = eligible stratum size, N = 99,438; sample n_h = min(100, N_h)).
- Point estimate = sum_h W_h * (k_h/n_h).
- Variance: sum_h W_h^2 * FPC_h * p_adj_h(1-p_adj_h)/n_adj_h, where FPC_h = max(0, 1 - n_h/N_h), n_adj_h = n_h + z^2, p_adj_h = (k_h + z^2/2)/n_adj_h (Agresti-Coull boundary adjustment), z = 1.95996.
- CI = estimate +- z * sqrt(variance), clipped to [0,1]. Reported with method string.
- EXCLUDE precision adequacy: lower Wilson 95% bound >=95% requires adequate number of proposed exclusions; otherwise INSUFFICIENT_EVIDENCE (>=73 zero-error unweighted; for stratified design use the weighted interval and adequacy rule).

## Ratio CI method for conditional metrics (pre-specified; SMP-11)
Sensitivity ADVANCE and precision EXCLUDE are conditional weighted ratios (denominator subgroup size unknown in advance). Method (holdout_stats.stratified_ratio_ci): for each stratum h with sample n_h, population N_h, weight w_h=N_h/n_h, denominator count a_h and numerator k_h in the sample, estimate R = Σ w_h k_h / Σ w_h a_h. Variance by Taylor linearization of z_i = A_i(B_i − R): Var = Σ_h w_h² (1 − n_h/N_h) n_h s_h² / D², D = Σ w_h a_h; normal 95% CI clipped to [0,1]. If variance is zero (e.g., zero errors), use the weighted Wilson interval with Kish effective denominator n_eff = D² / Σ_h w_h² a_h, so a zero-error result never yields a degenerate [1,1] interval. Fixed before holdout labels; tests test_holdout_stats.py.
