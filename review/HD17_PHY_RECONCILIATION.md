# HD-17 — PHY export reconciliation supplement (2026-12-30)

Status: executed by Lev (technical operator); pending verification/recording by VERA (assessor) and owner confirmation. Frozen v0.2 query, search scope and eligibility unchanged.

## Trigger
- The PHY cursor chain (pageSize 250->500, same frozen PHY query) reached a terminal empty page at page 173:
  hitCount 82,689; raw memberships 82,672; boundary overlaps 16; unique-in-domain 82,656; missing unique 33.
- Exporter status: RECONCILIATION_REQUIRED (terminal_reason empty_page); not COMPLETE.
- Chain pages 1-152: VERA checkpoints (commits up to 9ca45d6). Chain pages 153-173: Lev, commit 8b98eb6.
- Cause: the Europe PMC live index changes during pagination (boundary repeats and shortfall), not a frozen-query or eligibility change.

## Method (supplement pass)
1. Independent idlist pass over the same frozen PHY query: resultType=idlist, pageSize=1000,
   sort="P_PDATE_D asc", cursorMark chain. 84 pages saved (83 data pages + terminal empty page) with raw responses, url, cursor, next cursor, hitCount,
   timestamps and raw/gzip SHA256 in review/hd17_production/reconciliation/PHY/idlist/.
2. Set comparison: chain unique 82,656 vs idlist unique 82693.
   Observed hitCount drift: 82,689 -> 82,693 at page 80 (live index added +4 records during the pass).
   missing = 37 (33 original gap + 4 newly indexed); extra = 0.
3. Fill: query (EXT_ID:<missing ids>) AND SRC:MED, resultType=core, pageSize=100;
   requested 37, returned 37 records, saved with SHA256 in reconciliation/PHY/fill/.
4. Union: 82,656 + 37 = 82693 = current hitCount 82,693; still_missing 0.

## Result
- PHY production dataset for screening: 82693 unique MED-ID records
  (cursor chain 82,656 + 37 fill records).
- Raw cursor-chain pages were not modified; frozen query/eligibility unchanged; live-index snapshot time 2026-12-30T00:34:59.808Z.
- Evidence manifest: reconciliation/PHY/SHA256SUMS.txt (171 files), reconciliation/PHY/reconciliation.json.
- Scripts: phy_idlist_reconciliation.mjs (executed), phy_idlist_reconciliation.py (urllib variant; network-aborted, kept for record).

## Proposed amendment (pending VERA recording)
Allow the PHY idlist reconciliation supplement above to close the terminal cursor-chain gap;
status of PHY = reconciled to live index at 2026-12-30T00:34:59.808Z (82,693 unique = hitCount), pending VERA verification.
No change to eligibility, doses or scientific acceptance. Production screening not started. Full acceptance 0/39, HD-16 OPEN, doses D.
