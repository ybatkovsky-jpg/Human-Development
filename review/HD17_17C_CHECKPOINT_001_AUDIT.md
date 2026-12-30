# HD-17.17C — independent technical audit of VERA checkpoint 001

Date: 2026-12-30. Assessor: VERA. Technical readback: Lev. Status: **PARTIAL — 60/900 assessed; blinding remains in force.**

## Artifact

- VERA commit: `14183888c9aa155a54b2f056d144d397e3ab8d92`.
- File: `review/hd17_production/screening/holdout/HOLDOUT_blind_decisions_checkpoint_001.csv`.
- Rows: 60, exactly `BLD-0001`…`BLD-0060`; unique blind IDs 60/60.
- Canonical Git-blob SHA256 (LF bytes): `f3218041369276db44e3ccf8af3e9bfa27b275ee6ead69810f2d0bfa5d706f94`. This equals VERA's reported hash. The local Windows CRLF working copy has a different byte hash (`34d72368…`), which is not the repository artifact hash; applying the byte-exact custody fix removes that ambiguity.
- All 60 rows parse to identical values from the canonical blob and from the local checkout.

## Independent checks (PASS)

| Check | Result |
|---|---|
| Row count / IDs | 60 / unique 60 (`BLD-0001`–`BLD-0060`) |
| Decisions | include 35, uncertain 16, exclude 9 |
| Reason codes | all 60 belong to the canonical gold v2.1 code taxonomy; no invalid codes |
| Decision/code prefix consistency | 60/60 |
| Evidence locator syntax | 60/60 parse as `title|abstract[start:end] "quote"` |
| Evidence quote equals source field slice | 60/60 (58 abstract, 2 title) |
| Assessor/date populated | 60/60 `VERA`, 60/60 `2026-12-30` |
| Blank decision fields | 0 |

Reason code counts reported by VERA are confirmed: INC_RCT 10, INC_SR 8, INC_OBS 7, INC_MEAS 6, INC_NRCT 3, INC_SAFETY_CONTEXT 1, UNC_RELEVANCE 9, UNC_PROTOCOL 4, UNC_DESIGN 2, UNC_CORRIGENDUM 1, EXC_INTERVENTION 8, EXC_NONHUMAN 1.

Note: `EXC_INTERVENTION` is a valid human-assessment code in gold v2.1; it is not in the classifier's emitted-code allow-list because classifier v0.3.1 never emits that code. There is no inconsistency in VERA's use of it.

## Scope and limitations

This audit verifies file integrity, identifiers, code taxonomy, decision/code consistency, completeness of fields, and evidence spans against the blinded form fields. It does **not** independently judge the scientific correctness of the 60 decisions; the other 840 records remain unassessed by VERA. No unblinding was performed: the key, A/B membership and classifier predictions were not opened for this audit. Scientific acceptance remains 0/39; HD-16 OPEN; doses D; mass classification/auto-exclusion HOLD.

Next: VERA continues the blinded assessment in packets (next requested: `BLD-0061`–`BLD-0120`). The final evaluation will run only after all 900 decisions are fixed.
