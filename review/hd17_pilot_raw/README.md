# HD-17 limited pilot — raw Europe PMC responses (Lev, 2026-12-29)

Owner-approved platform substitution (see review/HD17_PILOT_RESULTS.md). These are raw REST responses for the six translated PubMed-domain queries (main) plus indexed/retrieved control checks. Counts only; no screening.

Commands/URL template: https://www.ebi.ac.uk/europepmc/webservices/rest/search?format=json&pageSize=1&resultType=idlist&query=<url-encoded query>
Exact queries: review/HD17_SEARCH_STRATEGIES.md (PubMed blocks) translated as "X"[tiab] -> (TITLE:"X" OR ABSTRACT:"X") with AND SRC:MED; see review/HD17_PILOT_RESULTS.md.
Query strings can be read from the raw response nextPageUrl/request.queryString fields.

## INT variant A (owner-approved 2026-12-29)
Query: INT translated query with design OR block extended by (TITLE:"review" OR ABSTRACT:"review") OR (TITLE:"literature review" OR ABSTRACT:"literature review"), AND SRC:MED. Raw responses: INT_variantA.json and control_INT_variantA_retrieved.json. Reported hitCount 2602; Dunlosky control retrieved 1. Amendment chosen by owner; see review/HD17_PILOT_RESULTS.md.
