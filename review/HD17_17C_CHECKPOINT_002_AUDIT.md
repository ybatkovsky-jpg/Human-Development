# HD-17.17C — independent technical audit of VERA checkpoint 002

Date: 2026-12-30. Assessor: VERA. Technical readback: Lev. Status: **PARTIAL — 120/900 assessed; blinding remains in force.**

## Artifact

- VERA commit: `11da01608c92` (exact commit follows checkpoint 001 and before the byte-custody extension `a3a0da8`).
- File: `review/hd17_production/screening/holdout/HOLDOUT_blind_decisions_checkpoint_002.csv`.
- Rows: 60, exactly `BLD-0061`…`BLD-0120`; unique blind IDs 60/60.
- Canonical Git-blob SHA256 (LF bytes): `da0699bec3e1206ff000a59a69515f1c3969defe30796360edd2e96c9b1dcf54`. This equals VERA's published hash.

## Independent checks for checkpoint 002 (PASS)

| Check | Result |
|---|---|
| Row count / IDs | 60 / unique 60 (`BLD-0061`–`BLD-0120`) |
| Decisions | include 32, uncertain 20, exclude 8 |
| Reason codes | all 60 belong to the canonical gold v2.1 taxonomy; no invalid codes |
| Decision/code prefix consistency | 60/60 |
| Evidence locator syntax | 60/60 parse as `title|abstract[start:end] "quote"` |
| Evidence quote equals source field slice | 60/60 (58 abstract, 2 title) |
| Assessor/date populated | 60/60 `VERA`, 60/60 `2026-12-30` |
| Blank decision fields | 0 |

## Combined checkpoints 001–002

- Rows: 120; unique IDs 120/120, exactly `BLD-0001`–`BLD-0120`.
- Decisions: include 67, uncertain 36, exclude 17.
- Codes used: EXC_INTERVENTION 13, EXC_NONHUMAN 4, INC_MEAS 13, INC_NRCT 3, INC_OBS 11, INC_RCT 20, INC_SAFETY_CONTEXT 3, INC_SR 17, UNC_CORRIGENDUM 2, UNC_DESIGN 7, UNC_PROTOCOL 10, UNC_RELEVANCE 17.
- All codes are within the human gold v2.1 taxonomy. `EXC_INTERVENTION` is valid for human assessment; it is absent from the classifier's emitted-code allow-list only because the frozen classifier never emits it.

## Scope and limitations

This audit verifies file integrity, identifiers, code taxonomy, decision/code consistency, completeness, and evidence spans against the blinded form fields. It does not independently judge the scientific correctness of the decisions. No unblinding was performed: for this audit, the key, A/B membership, and classifier predictions were not opened. Scientific acceptance remains 0/39; HD-16 OPEN; doses D; mass classification/auto-exclusion HOLD.

Next: VERA continues with `BLD-0121`–`BLD-0180`; 780 records remain. Final evaluation will run only after all 900 decisions are fixed.
