# HD-16.45 access and pilot attempt log
Date 2026-12-29. No authenticated browser session or database export obtained. Actual web open results returned Internal Error / URL not accessible via this tool. No inference of paywall, CAPTCHA or service outage.
| Platform | Actual URL / attempted query | Result | Count | Export | SHA256 |
|---|---|---|---|---|---|
| OSF | https://osf.io/registries | BLOCKED tool access (turn873690view0) | not_applicable | not_obtained | not_applicable |
| PubMed | https://pubmed.ncbi.nlm.nih.gov/?term=%22retrieval+practice%22%5Btiab%5D+AND+%22systematic+review%22%5Btiab%5D | BLOCKED tool access (turn873690view1); limited query, not full approved strategy | not_recorded | not_obtained | not_recorded |
| ERIC EBSCOhost | https://search.ebscohost.com/ | BLOCKED shared portal access (turn873690view2); database selection not reached | not_recorded | not_obtained | not_recorded |
| PsycINFO EBSCOhost | https://search.ebscohost.com/ | same shared portal attempt; database selection not reached | not_recorded | not_obtained | not_recorded |
| CENTRAL | https://www.cochranelibrary.com/central | BLOCKED tool access (turn873690view3) | not_recorded | not_obtained | not_recorded |
Text confirmation: URL is not accessible via this tool. No screenshots available. Syntax validation and known-study recall not performed. Historical candidates for recall calibration: Currier PMID37414459, Dunlosky PMID26173288, Rozental DOI10.3389/fpsyg.2018.01588; eligibility not independently established; confirm before using as positive controls. No production search, no screening, no second reviewer. Owner needs OSF authenticated submission or approved alternative, working database access/export (EBSCO institutional access if required, not established), and independent reviewer/adjudicator appointment. Do not share passwords in chat. G1 BLOCKED registration; G2 BLOCKED access; G3 OPEN; G4 OPEN dependency. No new scientific claims.

## HD-16.46 — Lev external environment retest, 2026-12-29
Source: Lev's supplied report, different host/environment, not independently reproduced by VERA. No external operations performed in HD-16.46.
| Target | Reported observation |
|---|---|
| eutils.ncbi.nlm.nih.gov; pubmed.ncbi.nlm.nih.gov; www.ncbi.nlm.nih.gov; pmc.ncbi.nlm.nih.gov; api.ncbi.nlm.nih.gov | TLS handshake failed / connection closed directly, via local SOCKS proxy and Chrome; PubMed unavailable from Lev's host |
| osf.io/registries | HTTP 200; redirect to accounts.osf.io/login; no authenticated OSF browser session; registration not completed |
| search.ebscohost.com | HTTP 302; authentication/subscription required according to Lev |
| cochranelibrary.com | HTTP 419; access required according to Lev; exact cause not independently established |
| www.google.com | HTTP 200 |
| www.ebi.ac.uk/europepmc | Europe PMC API HTTP 200; hitCount returned according to Lev; exact queries/counts/exports/hashes not supplied |
Europe PMC is a potential supplementary or substitute route, not automatically equivalent to PubMed or approved as replacement. Any substitution requires documented coverage, query translation, pilot recall and owner approval. G1 BLOCKED owner OSF login/registration; G2 BLOCKED approved database access/export and validation; G3 OPEN; G4 OPEN. No new search results or registration claimed.

## HD-16.48 — owner-approved alternative and repository readback, 2026-12-29
HD-16.47 owner approval accepted GitHub Release + SHA256 and Europe PMC REST (SRC:MED) as the limited PubMed-domain pilot platform substitution. Release published by Lev: https://github.com/ybatkovsky-jpg/Human-Development/releases/tag/hd17-protocol-v0.2, ID 502209421, tag hd17-protocol-v0.2 → frozen commit 4e876ff1672a15a1f2dd198b3ec01d247bd6f510. VERA verified the release/tag and 3/3 frozen hashes. G1 CLOSED (owner-approved alternative); OSF separately OPEN, owner not logged in. Native PubMed access not established; Europe PMC not asserted equivalent to PubMed.
Lev baseline 2026-12-29T10:13:09.898Z, six counts PHY 82689, INT 1372, PSY 10203, MOR 3656, CH 428, MET 1336; 5/6 controls retrieved (INT miss). VERA readback from GitHub main @6c95023bed470937e044de9cbeec7e9c83d332b2 on 2026-12-29: fetched raw bytes (base64 decoded), ran sha256sum -c SHA256SUMS.txt: 21/21 OK (20 JSON + README; manifest excludes itself); 20/20 JSON parsed. All six primary hashes match HD-16.47; all six request.queryString values exactly match the frozen PubMed blocks translated to TITLE/ABSTRACT + SRC:MED, with all six retrieved-control queries matching the primary query AND indexed control query. Counts and control hits agree with the table. Raw manifest includes the two INT variant A responses already uploaded by Lev. No live database requery or screening performed. Counts/sample ID pages only, not full exports. ERIC/PsycINFO/CENTRAL remain BLOCKED; G2 PARTIAL; G3/G4 OPEN. No new external database queries.

## HD-16.49 — INT-A (owner decision 2026-12-29)
Variant A raw files @6c95023 verified: 2602 hits, Dunlosky matching ID 26173288 retrieved 1. Original 1372 / 0 retained. See HD17_PILOT_RESULTS.md and dated amendment to v0.2. No live query, no full export or native platform access newly established; G2 remains PARTIAL. Other three databases BLOCKED. G1 CLOSED owner-approved alternative; OSF separately OPEN; G3/G4 OPEN; production NO-GO.
