# HD-17 prospective forms (draft v0.2)
Separate from historical CSVs; create empty operational tables after owner approval. Required fields, use explicit not_reported/not_retrieved/not_applicable rather than invented values.

- SEARCH: search_id, database, platform, coverage, exact_query, timestamp_timezone, filters, result_count, export_path, sha256, reviewer, status, limitations.
- DEDUP: report_id, raw_record_id, DOI, PMID, title, year, study_id, duplicate_of, decision, reason, reviewer, date.
- SCREEN: report_id, study_id, stage, reviewer_id, decision, reason_code, notes, date, adjudication_id. Decisions include/exclude/uncertain; full-text reason codes population/intervention/outcome/design/retracted/duplicate_report/unavailable/other; preserve linked reports.
- EXTRACTION: record_id, study_id, report_id, source_version, DOI, locator, reviewer_id, verification_reviewer, date, population, sample_size, age, design, intervention, dose, comparator, outcome, outcome_direction, timepoint, analysis_population, effect_measure, estimate, interval_type, interval_level, lower, upper, SE, missingness, harm_ascertainment, harm_count, severity, withdrawals, funding, conflicts, bias_tool, bias_judgment, extraction_status.
- OVERLAP: review_id, study_id, outcome_id, time_window, inclusion_status, locator.
- SYNTHESIS: question_id, outcome_id, eligible_study_ids, effect_measure, model, heterogeneity, sensitivity, overlap_decision, certainty, limitations, reviewer.
- AMENDMENT: version, date, change, reason, owner_approval, impact_on_prior_records.
No personal data. Two reviewers required for final decisions; retain separate records and adjudication. Forms are specifications, not populated evidence.
