# HD-17.17B.2 — owner confirmation and HOLDOUT formation

Date: 2026-12-30. Status: **HOLDOUT FORMED; ready for HD-17.17C blinded assessment by VERA.**

This is a technical formation record, not scientific acceptance. HD-16 remains OPEN; full scientific acceptance remains 0/39; doses remain D.

## 1. Owner confirmation gate

The owner confirmed calibration gold v2.1 on 2026-12-30 after being shown all 180 decisions in [HD17_GOLD_V21_OWNER_REVIEW.md](HD17_GOLD_V21_OWNER_REVIEW.md).

| Field | Value |
|---|---|
| `gold_v21_confirmed` | `true` |
| `confirmed_by` | `owner` (confirmed directly in the working session) |
| `confirmed_at_utc` | `2026-12-30T03:58:21.210Z` |
| `gold_sha256` | `0c93a014e29f9d9c07a96583bc2ac89be9f6d11f04455b942d54c46800fe9a31` |
| `confirmed_records` | `180` |
| `decision_changes` | `0` |

The SHA256 above equals both the approved baseline value in `sampling_rules.json` and the actual `calibration_gold_v2.1.csv`. Gold decisions: 117 include / 20 exclude / 43 uncertain. `OWNER_CONFIRMATION.json` SHA256: `5e976168506e7c447fd135292988a57d9a4e21487a3f87238cf4e9a2665add10`.

## 2. Frozen frame and exclusions

- Canonical frame: 99,701 unique MED-ID reports (checkpoint 014).
- Distinct exclusions: **263** = 180 calibration + 83 pilot-matched canonical reports. All 90 pilot records matched by PMID; 7 overlap calibration; 0 additional linked versions beyond the calibration/pilot set.
- Eligible frame: **99,438** = 99,701 − 263 = sum of six strata.
- Stratum sizes: CH 384, INT 2,557, MET 1,291, MOR 3,593, PHY 81,713, PSY 9,900.
- Frame SHA256: `eb89d3383eebc66f7096a294db621599d299ff3d44dbe27bf5f44232d8543f7d`.
- Seed: `20261230`; strata formed before draw; rarest-domain first with alphabetical tie-break; pools sorted by `report_id`; A then B from the same deterministic RNG sequence.
- Frame integrity (`holdout/frame_integrity_verification.json`): passed.

## 3. Formed samples

### HOLDOUT-A — 600

| Stratum | n | Population N_h | Inclusion probability | Weight |
|---|---:|---:|---:|---:|
| CH | 100 | 384 | 0.26041667 | 3.84 |
| INT | 100 | 2,557 | 0.03910833 | 25.57 |
| MET | 100 | 1,291 | 0.07745933 | 12.91 |
| MOR | 100 | 3,593 | 0.0278319 | 35.93 |
| PHY | 100 | 81,713 | 0.0012238 | 817.13 |
| PSY | 100 | 9,900 | 0.01010101 | 99.0 |

### HOLDOUT-B — 300

| Category | n |
|---|---:|
| B1 potentially_irrelevant_publications | 60 |
| B2 protocols_corrections_reviews | 50 |
| B3 clinical_studies | 50 |
| B4 safety_and_contraindications | 50 |
| B5 incomplete_abstracts_or_other_languages | 40 |
| B6 mixed_designs_or_multiple_domains | 50 |

Formation checks: 600/300 rows; unique `sample_id` and `report_id` within each set; A/B overlap 0; sample/pre-frozen-exclusion overlap 0; no shortfalls in A or B; all B records rechecked against their category rule; 900/900 selected records had abstract and language metadata extracted (0 missing). Three A records and 20 B records have empty abstracts; 3 A and 21 B records have abstracts shorter than 50 characters. Empty/short abstracts are retained and flagged through the B5 design, not silently refilled.

Overall A results must use the pre-specified stratified/weighted method; B is reported separately and not pooled with A.

## 4. Blinded evaluation form

`holdout/HOLDOUT_blind_form.csv` has 900 rows in one random order across A and B (independent deterministic shuffle, seed+1), with columns:

`blind_id, title, abstract, language, decision, reason_code, evidence_locator, notes, assessor, date`

All decision fields are blank. The form contains no `set`, `stratum`, `category`, `category_id`, `report_id`, domain, weight, inclusion probability, classifier prediction or predicted decision. The mapping is in the separate `holdout/HOLDOUT_blind_key.csv` (900 rows; one-to-one with the form; A 600 / B 300; B category counts 60/50/50/50/40/50). Text in each blind form row matches the keyed sample row (0 mismatches).

This is procedural blinding, not cryptographic concealment: the key is published in the repository for audit and reproducibility. VERA must not open the key until her decisions are completed and sealed. The form and key are separate files; only the form is the evaluation sheet.

## 5. Verification evidence

`holdout/sampling_verification.json` (written after re-reading the outputs):

- `errors`: `[]`
- `written_csv_errors`: `[]`
- `blind_form_errors`: `[]`
- `a_n`: 600; `b_n`: 300; `overlap`: 0; `exclusions_overlap`: 0
- `shortfalls`: `{"a": [], "b": []}`
- `extraction_coverage`: selected 900, extracted 900, missing 0
- `seed`: 20261230

Deterministic rerun: the sample and blind-form SHA256 values below were identical across two independent runs after the code patch.

Unit/regression suite: **56/56 OK** (evaluator, v2, v3, classifier v0.3, sampling, holdout_stats; includes the new blind-form bijection/blank/no-leak test). The sampling test count is 14.

### Output SHA256

| File | SHA256 |
|---|---|
| `HOLDOUT_A_sample.csv` | `048e3c991e60ab8d2181dec4cd785f7e251497f8070cfc4689efe9c55dfacb84` |
| `HOLDOUT_B_sample.csv` | `34cd235efab965f1a3ddd4724c636b5a1bfa4acf40881b0486f7f436f456ca58` |
| `HOLDOUT_decisions_template.csv` | `b24e2928b389925a287fb13d50b5f9462f0654e4d4b1296b6f5991ddc6331527` |
| `HOLDOUT_blind_form.csv` | `05cde6cd3b1d115a9b91af676b973ceb3df1805b94c0f3f72eb67c917dd840b2` |
| `HOLDOUT_blind_key.csv` | `e29fcd526c93913770e1c88c6342f131c509b9ebc51f510c1f7bb2a869153602` |

`HOLDOUT_decisions_template.csv` is intentionally header-only (internal template). The actual evaluation sheet is `HOLDOUT_blind_form.csv`.

A full SHA256 manifest is `holdout/SHA256SUMS.txt`; it is rebuilt after the documentation update.

## 6. What is frozen and what is not

- Classification rules v0.3.0 / technical patch v0.3.1 are unchanged and FROZEN. No rule tuning was performed.
- Admission thresholds remain as pre-specified: ADVANCE sensitivity lower 95% bound >= 98%; EXCLUDE precision lower 95% bound >= 95% with adequacy, otherwise `INSUFFICIENT_EVIDENCE`; threshold changes after seeing labels are prohibited.
- HOLDOUT labels do not exist yet. Next stage: VERA's blinded title/abstract decisions (HD-17.17C), then prespecified evaluation against frozen classifier predictions.
- Mass classification of 99,701 records and automatic exclusion remain **HOLD**. Scientific acceptance remains 0/39; HD-16 OPEN; doses D.
- Limitation: VERA is the sole AI assessor and also produced the calibration gold. Without an independent qualified human reviewer, the holdout is independent of rule development but not of assessor systematic error; title/abstract decisions are not full-text eligibility judgments.
