# HD-17.17C — independent selection audit of the frozen HOLDOUT

Date: 2026-12-30. Author: Lev (technical local audit). Status: **PASS** for the checks below. No VERA decisions or predictions were read.

Script: `screening/audit_holdout_selection.py`. Machine-readable result: `screening/holdout_eval/HOLDOUT_SELECTION_AUDIT.json`.

## Checks

| Check | Result |
|---|---|
| Independent HOLDOUT-A reselection from frame + seed 20261230 | 600 report_ids; exact set match (`A_ids_exact_match: true`) |
| A stratum counts | CH/INT/MET/MOR/PHY/PSY = 100 each |
| A weights vs `N_h / 100` | 0 mismatches |
| B exact RNG reselection (B5 flags from raw, same RNG after A) | 300 report_ids/categories; exact match (`B_exact_reselection: true`) |
| B category rule match against blinded form text + frozen rules | 300/300 |
| B quota counts | B1 60, B2 50, B3 50, B4 50, B5 40, B6 50 |
| B shortfalls | none |
| B key categories vs sample | exact match |
| A/B report overlap | 0 |
| A/exclusion and B/exclusion overlaps | 0 / 0 |
| Key report_ids vs A/B samples | exact match |

Both A and B are separate implementations using the frozen frame, seed, raw metadata and category rules, not calls to `sampling_script.draw_a/draw_b`. B5 flags for the full eligible frame were recomputed from raw abstract/language; the B draw continued the RNG state after A. The selected B rows were additionally checked against their assigned category using the blinded form text.

This is a technical selection audit, not scientific eligibility validation. It does not read or evaluate VERA decisions or predictions and does not change any frozen artifact, rule, threshold or prediction. Blinding remains ACTIVE; mass classification and auto-exclusion remain HOLD; HD-16 OPEN; scientific acceptance 0/39; doses D.
