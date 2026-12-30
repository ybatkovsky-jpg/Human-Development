# Checkpoint 014 — PHY reconciliation fill-aware snapshot (2026-12-30, Lev)
Includes the PHY cursor chain (pages 1-173, raw 82,672; boundary overlaps 16; unique 82,656) plus the PHY idlist reconciliation fill (37 unique MED-ID core records) = 82,693 unique = hitCount 82,693 at 2026-12-30T00:34:59Z. Other five domains unchanged, complete.
Verified before snapshot: reconciliation SHA256SUMS 171/171 OK; chain unique 82656 + fill 37 = idlist 82693; chain∩fill=0; replay.py passes (chain-level PHY remains RECONCILIATION_REQUIRED by design; this snapshot records COMPLETE_RECONCILED via fill).
Counts: rows (100934 raw memberships incl. fill) -> same-MED-ID duplicates 1233 (boundary 16 + cross-domain 1217) -> unique MED-ID reports 99701; collision candidate pairs 112 (unadjudicated). Screening 0; no study linkage; no eligibility decisions.
See review/HD17_PHY_RECONCILIATION.md, review/HD17_8_VERA_VERIFICATION.md (VERA conditional acceptance) and review/hd17_production/reconciliation/PHY/.
