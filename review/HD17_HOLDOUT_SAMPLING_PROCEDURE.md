# HD-17.16C — HOLDOUT sampling procedure (draft for VERA/owner, 2026-12-30, Lev technical)

Purpose: independent evaluation of the frozen classifier version on records not used for rule development. Holdout labels must NOT be used for tuning; if rules change after evaluation, a new independent sample is required for the final estimate. Mass classification remains HOLD until thresholds are met on holdout and the owner approves.

## Sources
- Unique MED-ID reports: review/hd17_production/dedup_checkpoint.csv (checkpoint 014, 99,701 reports; report_id/source_id/pmid/doi/title/year/domain).
- Evidence text: raw/<domain>/*.json.gz + reconciliation/PHY/fill/*.json.gz (title, abstract as returned by Europe PMC).
- Exclusions from sampling: all 180 calibration sample report_ids (CAL-001..CAL-180 in screening/calibration_sample.csv) and all reports already in the calibration gold. Also exclude any report sharing the same normalized DOI or same normalized title+year with a calibration report (linked versions) to avoid leakage.

## HOLDOUT-A — primary stratified random holdout (600)
- 100 reports per domain (PHY, INT, PSY, MOR, CH, MET) sampled from unique reports whose domains include that domain, without replacement; a report selected for one domain is not selected again; if a record belongs to several domains assign to the rarest domain first (or to the domain with fewest already-selected count) and document.
- Fixed seed: seed = 20261230 (Python random.Random(seed) or numpy default_rng(seed) documented); selection order deterministic; record SHA256 of the selection manifest.
- Domains with fewer than 100 eligible reports: take all and record shortfall; overall metrics weighted by stratum sizes actually sampled.
- Output: screening/holdout/HOLDOUT_A_sample.csv (sample_id, source_id, report_id, domain, title, year, abstract), manifest with SHA256, sampling script; predictions withheld from VERA.

## HOLDOUT-B — stress test (300)
Non-overlapping with HOLDOUT-A and calibration; categories (target counts, from available records meeting rule-based strata; if a category has fewer eligible records, record shortfall):
| category | n | operational selection rule (transparent, deterministic) |
|---|---:|---|
| irrelevant publications with matching terms | 60 | design eligible + >=1 domain term hit but similarity/other-term mismatch... implemented as: eligible design & domain relevance hit but no design-appropriate context (approx. from classifier v0.2.0 candidate_include with low relevance hits) — to be frozen before sampling with VERA |
| protocols, corrections, reviews | 50 | design protocol/corrigendum/narrative/scoping |
| clinical studies | 50 | clinical terms / patient population |
| safety and contraindications | 50 | safety terms present |
| incomplete abstracts / other languages | 40 | abstract length <50 or language != English (language field when present) |
| mixed designs / multiple domains | 50 | multiple designs in title/abstract or multiple domain memberships |
- Stress-test results reported separately from HOLDOUT-A overall accuracy.

## Blinding and roles
- Lev: builds sample, hashes, technical checks; does not see VERA's decisions before submission.
- VERA (assessor): evaluates titles/abstracts without seeing classifier predictions; decisions include/exclude/uncertain + reason_code + evidence locator.
- Owner: confirms and adjudicates disputed cases.
- Independent specialist: preferred external review; without them the sample is independent of rule development but not of assessor systematic error.
- After VERA returns labels: freeze labels manifest (SHA256), then evaluate frozen classifier; report confusion matrix, per-class metrics, ADVANCE sensitivity with 95% CI (Wilson), false exclusions of ADVANCE and critical safety records, per-domain metrics, design/code consistency, timing.

## Outputs (proposed)
screening/holdout/HOLDOUT_A_sample.csv, HOLDOUT_B_sample.csv, sampling_script.py, selection manifest SHA256, HOLDOUT_decisions_template.csv (empty), HOLDOUT_A_evaluation.json/csv after labels.

## HD-17.16D/HD-17.16E amendments (VERA-approved conditions, 2026-12-30)
- HOLDOUT-A (600): 100 per domain. First construct non-overlapping strata (one domain per report by deterministic rule: rarest domain by global count; tie-break alphabetically), then random sample within each stratum with Python random.Random(seed) / numpy default_rng(seed) documented, seed = 20261230. Freeze the domain-assignment algorithm before sampling; do not choose between algorithms at selection time.
- Exclusions from sampling: the 180 calibration reports (calibration_sample.csv) AND the 90 earlier pilot reports (hd17_g4_pilot/records.csv), plus any report linked by same normalized DOI or same normalized title+year to a calibration/pilot report (linked versions); document excluded counts.
- Record stratum sizes, inclusion probabilities, and statistical weights (sampling fraction per domain); overall metrics must be design-aware / weighted, explicitly reporting strata sizes and weights; shortfall if a stratum has <100 eligible reports.
- HOLDOUT-B (300): category 1 is named "потенциально нерелевантные публикации" (irrelevance is established only after assessment), NOT "нерелевантные". Criteria for each category formalized before sampling; missing language must NOT be equated to non-English (language missing -> separate 'unknown' category or excluded from the language criterion).
- HOLDOUT formation was HOLD until P0 remarks are resolved; after VERA review/acceptance of v0.3.0 and owner confirmation, freeze a sampling script that implements the above (seed 20261230), write sample manifests with SHA256, and only then form the samples.
- Labels: VERA evaluates without seeing classifier predictions; predictions withheld; holdout labels never used to tune rules; if rules change after holdout, a new independent sample is required.
- Statistical acceptance: report Wilson 95% CI for ADVANCE sensitivity; check lower bound >=98% on the actual number of ADVANCE records; 0 false exclusions of critical safety records; EXCLUDE precision >=95% only with adequate statistical power (e.g., >=189 proposed exclusions for the lower bound with zero errors); undefined precision if no exclusions proposed.
