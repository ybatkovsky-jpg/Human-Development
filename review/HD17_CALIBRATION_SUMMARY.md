# HD-17.15 — calibration screening summary and canonical code taxonomy (2026-12-30, Lev technical; VERA decisions)

Source: review/hd17_production/screening/calibration_sample.csv (180 unique reports, 30 per domain, deterministic stratified) and calibration_decisions.csv (VERA decisions, all 180 rows). CAL-001..CAL-180 complete, unique ids 180.

## Decisions (title/abstract stage, based on titles and returned abstract text/fragments; full text not assessed)

| include | exclude | uncertain |
|---|---|---|
| 117 | 20 | 43 |

## By domain

| domain | include | exclude | uncertain |
|---|---:|---:|---:|
| CH | 23 | 2 | 5 |
| INT | 12 | 8 | 10 |
| MET | 24 | 1 | 5 |
| MOR | 15 | 5 | 10 |
| PHY | 21 | 3 | 6 |
| PSY | 22 | 1 | 7 |

## Canonical taxonomy (raw code -> canonical)

| raw | canonical | track | design | n |
|---|---|---|---|---:|
| I01 | INC_CORE | core | unspecified | 19 |
| I01-SR | INC_SR | core | systematic_review | 21 |
| I01-RCT | INC_RCT | core | rct | 29 |
| I01-NRCT | INC_NRCT | core | nonrandomized_controlled | 6 |
| I01-OBS | INC_OBS | core | observational | 3 |
| I02 | INC_CLIN_SAFETY | clinical_safety | unspecified | 13 |
| I03 | INC_MEAS | measurement | validation_or_psychometric | 26 |
| E01 | EXC_NONHUMAN | excluded |  | 2 |
| E02 | EXC_INTERVENTION | excluded |  | 15 |
| E04 | EXC_NARRATIVE | excluded | narrative_review | 3 |
| U02 | UNC_PROTOCOL | uncertain | protocol_only | 42 |
| U03 | UNC_CORRIGENDUM | uncertain | corrigendum | 1 |

Canonical reason codes are normalization of the raw codes used across batches (design subclass codes were introduced after the PHY batch, hence I01 is design-unspecified in PHY; designs there require reading notes).

## By domain and canonical code

- CH: {"INC_SR":5,"INC_NRCT":2,"INC_CLIN_SAFETY":9,"EXC_NONHUMAN":2,"INC_RCT":5,"UNC_PROTOCOL":4,"UNC_CORRIGENDUM":1,"INC_OBS":1,"INC_MEAS":1}
- INT: {"INC_SR":5,"UNC_PROTOCOL":10,"EXC_NARRATIVE":3,"INC_RCT":2,"INC_NRCT":3,"EXC_INTERVENTION":5,"INC_MEAS":2}
- MET: {"INC_MEAS":20,"UNC_PROTOCOL":5,"INC_SR":2,"EXC_INTERVENTION":1,"INC_CLIN_SAFETY":1,"INC_RCT":1}
- MOR: {"INC_RCT":8,"INC_SR":5,"EXC_INTERVENTION":5,"UNC_PROTOCOL":10,"INC_OBS":1,"INC_MEAS":1}
- PHY: {"INC_CORE":19,"INC_CLIN_SAFETY":1,"EXC_INTERVENTION":3,"UNC_PROTOCOL":6,"INC_MEAS":1}
- PSY: {"INC_SR":4,"INC_CLIN_SAFETY":2,"UNC_PROTOCOL":7,"INC_RCT":13,"INC_NRCT":1,"INC_OBS":1,"INC_MEAS":1,"EXC_INTERVENTION":1}

## Caveats

- Decisions are provisional title/abstract screening decisions by VERA (single AI assessor deviation); owner confirmation required (calibration_owner_confirmation.csv).
- Full text not assessed; design subclassification from abstract text only; some codes were assigned without a design subclass (PHY batch).
- Mass automatic exclusion of the 99,701 unique reports remains HOLD until owner confirmation and a validated classifier procedure.
- No scientific acceptance change: HD-16 OPEN, full acceptance 0/39, doses D.

## Files

- screening/calibration_gold_v1.csv — normalized gold v1 (180 rows, canonical codes + raw codes + metadata).
- screening/calibration_owner_confirmation.csv — owner confirmation form (empty owner_* columns).
- screening/make_gold_v1.mjs — this normalization script.