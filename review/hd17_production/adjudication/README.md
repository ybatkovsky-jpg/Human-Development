# HD-17.10A — collision adjudication evidence (2026-12-30, Lev, technical)
Source: checkpoint 014 dedup_candidates.csv (112 reason rows -> 98 distinct pairs). No decisions made here.
collisions_evidence.csv: two rows per pair (raw_id and other_report), with domain, source_id, pmid, doi, title, year, authors, journal, firstPublicationDate, pubType, abstract_len, abstract_head, europepmc_url.
Adjudication options per pair (VERA assessor): merge (same study/report version) / keep_separate / uncertain, with reason and evidence (DOI, title/year/authors, abstract). Do not merge on assumption; uncertain stays separate pending evidence.
