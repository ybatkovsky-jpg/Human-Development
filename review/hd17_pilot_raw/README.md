# HD-17 limited pilot — raw Europe PMC responses (Lev, 2026-12-29)

Owner-approved platform substitution (see review/HD17_PILOT_RESULTS.md). These are raw REST responses for the six translated PubMed-domain queries (main) plus indexed/retrieved control checks. Counts only; no screening.

Commands/URL template: https://www.ebi.ac.uk/europepmc/webservices/rest/search?format=json&pageSize=1&resultType=idlist&query=<url-encoded query>
Exact queries: review/HD17_SEARCH_STRATEGIES.md (PubMed blocks) translated as "X"[tiab] -> (TITLE:"X" OR ABSTRACT:"X") with AND SRC:MED; see review/HD17_PILOT_RESULTS.md.
Query strings can be read from the raw response nextPageUrl/request.queryString fields.
