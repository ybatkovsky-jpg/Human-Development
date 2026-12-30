# HD-17 — HOLDOUT sampling procedure (FINAL, 2026-12-30; Lev technical; VERA-approved methodology with conditions)

This is the single final edition; it supersedes earlier drafts/appendices. Sampling script: screening/sampling_script.py; rules: screening/sampling_rules.json; frame manifest: screening/holdout/sampling_frame_manifest.json.

## Data and frame
- Frame: 99,701 unique MED-ID reports (checkpoint 014 dedup_checkpoint.csv; report_id, domains, title/year/doi).
- Exclusions (HOLD-03): 180 calibration reports + 90 G4 pilot reports + linked versions sharing normalized DOI or normalized title+year with any calibration/pilot report. Recorded per report in screening/holdout/sampling_exclusions.csv (2369 excluded: 180+90+2099 linked).
- Eligible frame: 97,422 reports. Strata sizes after deterministic assignment: CH 375, INT 2488, MET 1276, MOR 3537, PHY 80016, PSY 9730 (see frame manifest for SHA256 and counts).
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
- VERA (assessor): evaluates titles/abstracts without classifier predictions; records include/exclude/uncertain + reason_code + evidence locator (HOLDOUT_decisions_template.csv).
- Owner: confirms and adjudicates disputed cases; must confirm calibration gold v2.1 before formation.
- Independent specialist recommended for external review; without one, sample is independent of rule development but not of assessor systematic error.

## Gate for formation
Formation of 900 records (--form-samples) is BLOCKED until owner confirms calibration gold v2.1: screening/holdout/OWNER_CONFIRMATION.json with {"gold_v21_confirmed": true, "confirmed_by": "owner"}. Without it the script exits with HOLD.

## Outputs when formed
screening/holdout/HOLDOUT_A_sample.csv (600), HOLDOUT_B_sample.csv (300), HOLDOUT_decisions_template.csv (empty), sampling_verification.json, SHA256SUMS.txt.
