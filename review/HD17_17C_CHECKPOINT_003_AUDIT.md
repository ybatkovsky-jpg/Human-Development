# HD-17.17C — independent technical audit of VERA checkpoint 003 (partial, 5 decisions)

Date: 2026-12-30. Assessor: VERA. Technical readback: Lev. Status: **CP-003 ACCEPTED technically; partial checkpoint (5 records); 125/900 cumulative; blinding remains in force.**

## Artifact

- VERA commit: `45013daf0d8f4c850c264fb34339aa92bc6618b8`.
- File: `review/hd17_production/screening/holdout/HOLDOUT_blind_decisions_checkpoint_003.csv`.
- Rows: 5, exactly `BLD-0121`…`BLD-0125`; unique IDs 5/5.
- Canonical Git-blob SHA256 (LF bytes): `9fbba551239429068896c08043eba327dab55ca20e4cfb5082d2f259563464a9`. VERA did not report a SHA; Lev computed it from the Git blob in the published commit. The local Windows checkout's CRLF bytes are not the canonical repository hash.

## Checks for CP-003 (PASS)

| Check | Result |
|---|---|
| Row count / IDs | 5 / unique 5 (`BLD-0121`–`BLD-0125`) |
| Decisions | include 3, uncertain 2, exclude 0 |
| Reason codes | INC_OBS 1, INC_NRCT 1, INC_SR 1, UNC_PROTOCOL 1, UNC_DESIGN 1 — all in gold v2.1 taxonomy |
| Decision/code prefix consistency | 5/5 |
| Evidence locators | 5/5 valid spans against blind-form abstract |
| Assessor/date populated | 5/5 `VERA`, 5/5 `2026-12-30` |
| Blank decision fields | 0 |

## Cumulative status (checkpoints 001–003)

- Rows: 125; unique and sequential `BLD-0001`–`BLD-0125` (125/125).
- Decisions: include 70, uncertain 38, exclude 17.
- The three files' contents are unchanged from VERA's commits.

## Limits and next step

This is a technical integrity audit, not a judgment of scientific correctness. It did not read the key or classifier predictions; blinding remains ACTIVE. CP-003 is partial (5 of 900), so final evaluation is still not allowed. VERA's next requested package is `BLD-0126`–`BLD-0135`; 775 records remain.

HD-16 OPEN; scientific acceptance 0/39; doses D; mass classification/auto-exclusion HOLD.
