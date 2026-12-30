# HD-17.17C — CP-006 (BLD-0136–0140): technical transcription and audit

Date: 2026-12-30. Assessor: VERA. Technical transcription/readback: Lev. Status: **PASS; CP-006 now fixed in GitHub; cumulative 140/900; blinding ACTIVE.**

## Provenance

VERA assessed the five rows pasted into chat (from the 5-row packet `HOLDOUT_blind_form_BLD-0136-0140.csv`) and provided the exact decisions, reason codes, evidence locators, notes, assessor and date in her message. Her GitHub publication was unavailable in that cycle, so Lev transcribed her exact fields into `HOLDOUT_blind_decisions_checkpoint_006.csv` as a technical operation. Commit `489f33c784050deb692e6d08474a610c08e908d9`.

## Transcription checks

- Decisions/codes/notes/assessor/date were copied from VERA's message without changing decisions or wording.
- Decision: 5 include (0 uncertain, 0 exclude). Codes: INC_SR, INC_OBS, INC_OBS, INC_RCT, INC_OBS.
- Every quoted evidence text was found in the cited blind-form abstract. Three of VERA's declared numeric end offsets were off by a small amount and were recalculated from the same quote text (no decisions, codes, notes or quotes changed):
  - BLD-0136: 0:84 → **0:83**
  - BLD-0138: 0:69 → **0:68**
  - BLD-0140: 0:54 → **0:56**
  - BLD-0137 (0:17) and BLD-0139 (0:10) were already exact.
- Audit of the resulting file: 5/5 IDs, all codes in gold v2.1 taxonomy, decision/code 5/5, evidence spans 5/5, required fields complete. Canonical Git-blob SHA256 of CP-006: `d04805708977763d39cee40e91b778bc38a220cc68612aab5849aca3a6c679d0`.
- Cumulative 001–006: 140 unique sequential decisions (BLD-0001–BLD-0140): 80 include / 42 uncertain / 18 exclude.

## Integrity/limits

No key, category, prediction payload or other unblinding material was read. This is a technical transcription/audit, not a change to VERA's scientific judgment. Next package: BLD-0141–0145; 760 remain. Final evaluation still requires all 900 decisions. HD-16 OPEN; scientific acceptance 0/39; doses D; mass classification and auto-exclusion HOLD.
