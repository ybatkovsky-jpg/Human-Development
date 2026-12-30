# HD-17 — byte-exact custody of frozen SHA256 artifacts (technical note, 2026-12-30)

## Finding

The repository was checked out with `core.autocrlf=true`, so Git normalized text files to LF in blobs while Windows working-copy files could be CRLF. Independent comparison against Git blobs found that **21 of the 43 entries in the frozen `screening/holdout/SHA256SUMS.txt`** had hashes computed from the Windows CRLF working bytes, while the committed blobs contained LF. The differences were **exclusively line endings**: converting the working bytes CRLF→LF made all 21 hashes equal the Git blob hashes; there were **0 substantive content differences**. No decisions, titles, abstracts, evidence, categories, rules, or counts changed.

The already owner-approved gold v2.1 SHA256 `0c93a014e29f9d9c07a96583bc2ac89be9f6d11f04455b942d54c46800fe9a31` is the SHA256 of the CRLF byte sequence. It was therefore essential to preserve those bytes rather than silently re-approve a different SHA.

Affected 21 manifest entries (all CRLF-only discrepancies):

- calibration artifacts: `calibration_gold_v2.1.csv`, `calibration_gold_v2.1_changes.csv`, `gold_v21_verification.json`;
- classifier v0.3.1 outputs: `predictions_v0_3_1.csv`, `predictions_v0_3_1_run_meta.json`, `confusion_matrix_v0_3_1.csv`, `metrics_v0_3_1.json`, `errors_v0_3_1.csv`;
- HOLDOUT artifacts: `HOLDOUT_A_sample.csv`, `HOLDOUT_B_sample.csv`, `HOLDOUT_blind_form.csv`, `HOLDOUT_blind_key.csv`, `HOLDOUT_decisions_template.csv`, `extraction_coverage_report.json`, `frame_integrity_verification.json`, `linked_exclusion_audit.json`, `linked_exclusion_audit_top20.csv`, `pilot_identity_mapping.csv`, `sampling_exclusions.csv`, `sampling_frame_manifest.json`, `sampling_verification.json`.

The other 22 manifest entries (Python/evaluator/test code, rules, metadata JSON, compressed frame, and review documents) were LF and already matched their Git blobs.

## Remediation

A root `.gitattributes` now marks every file covered by the frozen manifest as `-text`, including the newly added technical note. Git therefore stores and checks out these files byte-for-byte; no EOL conversion is applied. The 21 files above were re-staged with their existing Windows CRLF bytes; their semantic content was not edited. The remaining files remain LF.

`holdout/SHA256SUMS.txt` was rebuilt with 44 entries: the original 43 frozen artifacts plus this note. After staging, each manifest line was compared with the SHA256 of the corresponding staged Git blob, and after commit with `HEAD` blobs. Result: **44/44 match**. `verify_manifest` on the working tree also passes, and `owner_confirmed()` still returns true because the actual gold file now hashes to the owner-confirmed `0c93a014…` in every checkout.

This note is part of the manifest; it is not itself hashed by any other manifest.

### Addendum: classifier input files (same date)

The classifier run-meta and evaluator also record SHA256 for two inputs that were not in the initial manifest:

- `calibration_sample.csv`: working CRLF SHA256 `51cfab197af5c79f01dd9746a1b1389b07f456ee273b952650141595b63254d9`; its committed blob was LF (`9bfc24ee…`) and differed only by EOL;
- `dedup_checkpoint.csv`: SHA256 `a4f97c979f2fe7083f5b69655b5ed39880a67eed17e30462905b3d5d05602a9e`; the blob already matched the working bytes, but the file had no explicit `-text` protection.

Both paths were added to `.gitattributes` (`-text`) and to `holdout/SHA256SUMS.txt`; `calibration_sample.csv` was re-staged with its CRLF bytes. The manifest therefore has **46 entries** (43 original frozen artifacts + this note + these two classifier inputs). Staged-blob verification: **46/46 match**; a fresh worktree checkout reproduces the same 46/46 and keeps the classifier run-meta input hashes valid.

## Consequence for blinding

The field values of `HOLDOUT_blind_form.csv`, key, samples and rules are unchanged. Only the repository byte representation of the affected files is now byte-exact with the hashes in the published manifest and in `sampling_verification.json`. The blinded form hash reported in `HD17_17B2_HOLDOUT_FORMED.md` (`05cde6cd…`) therefore now matches the Git blob; previously GitHub's LF-normalized view differed (`5fc8064d…`) despite identical CSV fields.

VERA's checkpoint 001 file was left untouched. Its published SHA256 `f3218041369276db44e3ccf8af3e9bfa27b275ee6ead69810f2d0bfa5d706f94` matches the LF Git blob. Local Windows checkouts may display the same file with CRLF; that local representation is not the repository hash.

## Verification summary

- Manifest entries compared: 46 (43 original + this note + two classifier inputs).
- EOL-only mismatches before fix: 21; substantive mismatches: 0.
- Entries matching staged Git blobs after fix: 46/46.
- Gold v2.1 preserved: owner-confirmed SHA `0c93a014…`.
- No classifier rules, thresholds, HOLDOUT membership, categories, or VERA decisions changed by this remediation.
