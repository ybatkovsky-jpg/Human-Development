# HD-16.47 — Lev technical pilot report
Owner amendment 2026-12-29 via Lev: GitHub Release + SHA256 protocol fixation accepted, OSF remains open pending owner login; limited PubMed-domain pilot via Europe PMC REST API approved as platform substitution. Production search remains NO-GO.
Reported by Lev, independent technical check, 2026-12-29T10:13:09.898Z. Not independently reproduced by VERA. Translation "X"[tiab] -> (TITLE:"X" OR ABSTRACT:"X"), restricted SRC:MED. Counts only, no screening. Exact executed query strings and raw response files not supplied; reported SHA256 values not independently verified. SRC:MED does not establish full PubMed equivalence.
| Domain | hitCount | Control | Indexed | Retrieved | Reported SHA256 |
|---|---:|---|---:|---:|---|
| PHY | 82689 | Currier 2023 PMID 37414459 | 1 | 1 | ee9d974dc8cfc2a81c0a01dd2478b9ced8b09530e525657095ed512761e6fd2b |
| INT | 1372 | Dunlosky 2013 PMID 26173288 | 1 | 0 | 6c1e4d636c79ee93b47fc69b2b979f86c052b8604098a18a18ea3a240a3287c7 |
| PSY | 10203 | Rozental 2018 DOI 10.3389/fpsyg.2018.01588 | 1 | 1 | 0f030484267e5aa86d535d03073dbc53fc1bac00d7efe05fed6994d27a0780c5 |
| MOR | 3656 | Teding van Berkhout & Malouff 2016 PMID 26191979 | 1 | 1 | a5d0e1e699b7b90b9c77e59defba89973f7e07509927c2f40d84a4822524d292 |
| CH | 428 | Cain 2025 DOI 10.1371/journal.pone.0317615 | 1 | 1 | 8b5dc511e30957d09daf8b3e526adc55ea9aa03667a992fe060ce3843b75d15c |
| MET | 1336 | Smith 2008 PMID 18696313 | 1 | 1 | ac8ff5fa6a10f15f424eef5ad46ea54f1d33d71cb2da6812165bf0ee5f3ad6d1 |
6/6 queries returned counts; 5/6 controls retrieved; INT sensitivity not demonstrated. Control eligibility and overall recall not independently established.
## Proposed INT amendment — NOT APPLIED
A: add to existing design OR block (TITLE:"review" OR ABSTRACT:"review") OR (TITLE:"literature review" OR ABSTRACT:"literature review"), preserving intervention block and SRC:MED. Lev reports 2602 hits and Dunlosky retrieved. B: remove design block, retain intervention and SRC:MED; Lev reports 13234 hits and Dunlosky retrieved. Recommend A for next limited calibration due to smaller screening burden; B if broader recall required. Neither establishes overall sensitivity. Owner chooses; freeze amendment and re-pilot before production. No query changed in approved protocol.
G1 PARTIAL/BLOCKED release not created, SHA256 manifest prepared; OSF OPEN. G2 PARTIAL Europe PMC pilot reported; ERIC/PsycINFO/CENTRAL BLOCKED. G3 OPEN appointment pending. G4 OPEN reproducible raw exports and independent screening pending. Full acceptance 0/39, HD-16 OPEN, doses D.
