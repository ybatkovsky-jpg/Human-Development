# HD-17.17C — independent selection audit of the frozen HOLDOUT

Date: 2026-12-30. Author: Lev (technical local audit). Status: **PASS** for the checks below. No VERA decisions or predictions were read.

Script: `screening/audit_holdout_selection.py`. Machine-readable result: `screening/holdout_eval/HOLDOUT_SELECTION_AUDIT.json`.

## Checks

| Check | Result |
|---|---|
| Independent HOLDOUT-A reselection from frame + seed 20261230 | 600 report_ids; exact set match (`A_ids_exact_match: true`) |
| A stratum counts | CH/INT/MET/MOR/PHY/PSY = 100 each |
| A weights vs `N_h / 100` | 0 mismatches |
| B category rule match against blinded form text + frozen rules | 300/300 |
| B quota counts | B1 60, B2 50, B3 50, B4 50, B5 40, B6 50 |
| A/B report overlap | 0 |
| A/exclusion and B/exclusion overlaps | 0 / 0 |
| Key report_ids vs A/B samples | exact match |

The A reselection is a separate implementation using the frozen frame, seed and quota order, not a call to `sampling_script.draw_a`. B checks all 300 selected records for membership in their assigned category using the blinded title/abstract/language; exact B RNG reselection was not re-run in this pass (the formation script's deterministic B draw was rerun identically earlier).

Limitation: this is a technical selection audit, not scientific eligibility validation. It does not read or evaluate VERA decisions and does not change any frozen artifact, rule, threshold or prediction. Blinding remains ACTIVE; mass classification and auto-exclusion remain HOLD; HD-16 OPEN; scientific acceptance 0/39; doses D.
