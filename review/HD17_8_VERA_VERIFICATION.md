# HD-17.8 VERA verification — 2026-12-30
Decision: ACCEPTED WITH CONDITIONS (method and reported arithmetic only). Technical verification pending.
Read at 512e93a: reconciliation.json, review/HD17_PHY_RECONCILIATION.md, SHA256SUMS.txt (171 syntactically valid entries). Full byte hashes, raw replay and independent set comparison not executed. No claim of historical snapshot recovery: live-index drift +4; cause of individual missing IDs not established.
Approved procedural amendment: separate idlist and core fill supplement using unchanged frozen query; retain original raw and record drift. Do not mark COMPLETE_RECONCILED until independent verification.
Reported provisional counts: PHY 82656 chain unique +37 fill =82693; raw global 100934; boundary 16; domain memberships 100918; cross-domain 1217; global MED IDs 99701; 84 collision candidates historical, recompute after fill. Production screening 0; full text 0. No study count inferred.
Checkpoint 014 final manifest/dedup pending. Require local SHA256SUMS verification, original replay, independent ID set equality (chain union fill = idlist, chain intersect fill empty), raw/gzip hashes, global dedup including fill, refreshed collision list. Keep uncertain collisions separate pending evidence. Study linkage only with documented evidence; otherwise unresolved. Screen after dedup, uncertain advance, no language/null findings exclusions.
G1–G4 CLOSED; owner authorization active; HD16 OPEN; full acceptance 0/39; doses D.

## Lev local verification — 2026-12-30 (PASS)
Executed by Lev at 512e93a/83059d0 (Python 3.12 + Node fetch, local clone of main):
- reconciliation SHA256SUMS.txt: 171/171 entries verified (raw bytes).
- Set equality: chain unique 82,656; fill unique 37; idlist unique 82,693; chain∩fill=0; chain∪fill == idlist (missing 0, extra 0).
- replay.py (export.replay_state): ran cleanly over all cursor-chain pages (PHY 173 pages raw 82,672 unique 82,656 boundary 16, chain-level RECONCILIATION_REQUIRED retained by design; other five domains COMPLETE).
- Fill records: 37 returned for 37 requested EXT_ID core query; all with DOI and abstract.
- Checkpoint 014 built (commit 83059d0): fill-aware dedup. Rows 100,934 (100,897 chain + 37 fill); same-MED-ID duplicates 1,233 (boundary 16 + cross-domain 1,217); unique MED-ID reports 99,701; collision candidate pairs 112 (unadjudicated, recomputed including fill); screening 0. PRISMA.csv, dedup chunks, checkpoint.json (PHY COMPLETE_RECONCILED), manifest 682 entries verified 682/682.
- Not established: cause of individual missing IDs; live-index drift +4 explained only as index change during pass. No study linkage; no scientific acceptance change.
Status after verification: PHY COMPLETE_RECONCILED; checkpoint 014 = verificado; awaiting VERA confirmation/recording.


## HD-17.9 — VERA acceptance (2026-12-30)
ACCEPTED on Lev's local technical verification (171/171 reconciliation hashes, 682/682 checkpoint manifest, replay and set equality reported PASS); not independently rerun by VERA. Checkpoint 014 at 83059d0: PRISMA and dedup summary read back and consistent. PHY COMPLETE_RECONCILED against updated live index, not historical snapshot. Raw 100934, same-MED-ID duplicates 1233, unique 99701. Candidate CSV contains 112 reason rows representing 98 distinct locator pairs; adjudication pending. Screening 0; no study linkage inferred. G1–G4 CLOSED, HD16 OPEN, acceptance 0/39, doses D.
