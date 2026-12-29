# HD-17 — search strategies v0.2 + amendment INT-A (HD-16.49)
Status: baseline v0.2 frozen and owner-approved 2026-12-29 (commit 4e876ff1672a15a1f2dd198b3ec01d247bd6f510, release hd17-protocol-v0.2). Owner decision via Lev, 2026-12-29: INT variant A approved as a dated amendment to the PubMed-domain query, tested only through Europe PMC REST (SRC:MED). The amended strategy may be applied only after fixation of this amendment in repository history and within separately authorized scope; production search remains NO-GO. Original six Europe PMC baseline queries executed as a limited counts/control pilot; native PubMed, ERIC/PsycINFO/CENTRAL access and platform syntax not validated. Each domain separately from inception to actual search date, no language or age filters; age screened manually. Other platforms' proposed literal free-text strings remain unchanged; validate access, syntax, controlled vocabulary and recall before use; any additional adaptation requires documented approval. No search authorized by this file.

## PHY
PubMed:
```
("physical activity"[tiab] OR "aerobic exercise"[tiab] OR "resistance training"[tiab] OR "strength training"[tiab] OR "walking"[tiab] OR "cycling"[tiab] OR "swimming"[tiab] OR "balance training"[tiab] OR "stretching"[tiab] OR "mobility training"[tiab] OR "loaded carry"[tiab]) AND ("systematic review"[tiab] OR "meta-analysis"[tiab] OR "randomized"[tiab] OR "randomised"[tiab] OR "controlled trial"[tiab] OR "quasi-experimental"[tiab] OR "cohort"[tiab])
```
ERIC (EBSCOhost) and PsycINFO (EBSCOhost), run independently in each database:
```
(TI "physical activity" OR AB "physical activity" OR TI "aerobic exercise" OR AB "aerobic exercise" OR TI "resistance training" OR AB "resistance training" OR TI "strength training" OR AB "strength training" OR TI "walking" OR AB "walking" OR TI "cycling" OR AB "cycling" OR TI "swimming" OR AB "swimming" OR TI "balance training" OR AB "balance training" OR TI "stretching" OR AB "stretching" OR TI "mobility training" OR AB "mobility training" OR TI "loaded carry" OR AB "loaded carry") AND (TI "systematic review" OR AB "systematic review" OR TI "meta-analysis" OR AB "meta-analysis" OR TI "randomized" OR AB "randomized" OR TI "randomised" OR AB "randomised" OR TI "controlled trial" OR AB "controlled trial" OR TI "quasi-experimental" OR AB "quasi-experimental" OR TI "cohort" OR AB "cohort")
```
CENTRAL (Search Manager; trial records, no design filter):
```
("physical activity" OR "aerobic exercise" OR "resistance training" OR "strength training" OR "walking" OR "cycling" OR "swimming" OR "balance training" OR "stretching" OR "mobility training" OR "loaded carry"):ti,ab,kw
```

## INT
PubMed:
```
("retrieval practice"[tiab] OR "practice testing"[tiab] OR "spaced learning"[tiab] OR "distributed practice"[tiab] OR "interleaved practice"[tiab] OR "self explanation"[tiab] OR "language learning"[tiab] OR "mathematics learning"[tiab] OR "critical thinking"[tiab] OR "AI tutoring"[tiab] OR "music training"[tiab] OR "project based learning"[tiab]) AND ("systematic review"[tiab] OR "meta-analysis"[tiab] OR "randomized"[tiab] OR "randomised"[tiab] OR "controlled trial"[tiab] OR "quasi-experimental"[tiab] OR "cohort"[tiab] OR "review"[tiab] OR "literature review"[tiab])
```
HD-16.49 / INT-A, owner-approved 2026-12-29: added exactly `"review"[tiab] OR "literature review"[tiab]` to the existing design OR block. Intervention block and other design terms unchanged. For the approved Europe PMC substitution translate each `"X"[tiab]` to `(TITLE:"X" OR ABSTRACT:"X")`, append `AND SRC:MED`; exact executed amended query is in `hd17_pilot_raw/INT_variantA.json` (request.queryString). VERA compared the stored query and control query to this precise change. 2602 hits, Dunlosky control 1; baseline 1372, control 0. No production query executed. Variant B not approved. The frozen v0.2 baseline query remains available at the published commit. EBSCOhost/CENTRAL strings below unchanged; not tested or approved as new platform-specific amendments by this decision.
ERIC (EBSCOhost) and PsycINFO (EBSCOhost), run independently in each database:
```
(TI "retrieval practice" OR AB "retrieval practice" OR TI "practice testing" OR AB "practice testing" OR TI "spaced learning" OR AB "spaced learning" OR TI "distributed practice" OR AB "distributed practice" OR TI "interleaved practice" OR AB "interleaved practice" OR TI "self explanation" OR AB "self explanation" OR TI "language learning" OR AB "language learning" OR TI "mathematics learning" OR AB "mathematics learning" OR TI "critical thinking" OR AB "critical thinking" OR TI "AI tutoring" OR AB "AI tutoring" OR TI "music training" OR AB "music training" OR TI "project based learning" OR AB "project based learning") AND (TI "systematic review" OR AB "systematic review" OR TI "meta-analysis" OR AB "meta-analysis" OR TI "randomized" OR AB "randomized" OR TI "randomised" OR AB "randomised" OR TI "controlled trial" OR AB "controlled trial" OR TI "quasi-experimental" OR AB "quasi-experimental" OR TI "cohort" OR AB "cohort")
```
CENTRAL (Search Manager; trial records, no design filter):
```
("retrieval practice" OR "practice testing" OR "spaced learning" OR "distributed practice" OR "interleaved practice" OR "self explanation" OR "language learning" OR "mathematics learning" OR "critical thinking" OR "AI tutoring" OR "music training" OR "project based learning"):ti,ab,kw
```

## PSY
PubMed:
```
("mindfulness"[tiab] OR "meditation"[tiab] OR "cognitive reappraisal"[tiab] OR "implementation intentions"[tiab] OR "decision journal"[tiab] OR "procrastination"[tiab] OR "public speaking"[tiab] OR "digital detox"[tiab] OR "microbreak"[tiab] OR "debriefing"[tiab] OR "new skill learning"[tiab] OR "resilience training"[tiab] OR "debiasing"[tiab]) AND ("systematic review"[tiab] OR "meta-analysis"[tiab] OR "randomized"[tiab] OR "randomised"[tiab] OR "controlled trial"[tiab] OR "quasi-experimental"[tiab] OR "cohort"[tiab])
```
ERIC (EBSCOhost) and PsycINFO (EBSCOhost), run independently in each database:
```
(TI "mindfulness" OR AB "mindfulness" OR TI "meditation" OR AB "meditation" OR TI "cognitive reappraisal" OR AB "cognitive reappraisal" OR TI "implementation intentions" OR AB "implementation intentions" OR TI "decision journal" OR AB "decision journal" OR TI "procrastination" OR AB "procrastination" OR TI "public speaking" OR AB "public speaking" OR TI "digital detox" OR AB "digital detox" OR TI "microbreak" OR AB "microbreak" OR TI "debriefing" OR AB "debriefing" OR TI "new skill learning" OR AB "new skill learning" OR TI "resilience training" OR AB "resilience training" OR TI "debiasing" OR AB "debiasing") AND (TI "systematic review" OR AB "systematic review" OR TI "meta-analysis" OR AB "meta-analysis" OR TI "randomized" OR AB "randomized" OR TI "randomised" OR AB "randomised" OR TI "controlled trial" OR AB "controlled trial" OR TI "quasi-experimental" OR AB "quasi-experimental" OR TI "cohort" OR AB "cohort")
```
CENTRAL (Search Manager; trial records, no design filter):
```
("mindfulness" OR "meditation" OR "cognitive reappraisal" OR "implementation intentions" OR "decision journal" OR "procrastination" OR "public speaking" OR "digital detox" OR "microbreak" OR "debriefing" OR "new skill learning" OR "resilience training" OR "debiasing"):ti,ab,kw
```

## MOR
PubMed:
```
("service learning"[tiab] OR "social emotional learning"[tiab] OR "prosocial behavior"[tiab] OR "kindness"[tiab] OR "volunteering"[tiab] OR "mentoring"[tiab] OR "empathy training"[tiab] OR "active listening"[tiab] OR "moral dilemma"[tiab] OR "moral reasoning"[tiab] OR "fairness"[tiab] OR "conflict resolution"[tiab] OR "apology"[tiab] OR "trust repair"[tiab] OR "feedback intervention"[tiab] OR "diversity training"[tiab]) AND ("systematic review"[tiab] OR "meta-analysis"[tiab] OR "randomized"[tiab] OR "randomised"[tiab] OR "controlled trial"[tiab] OR "quasi-experimental"[tiab] OR "cohort"[tiab])
```
ERIC (EBSCOhost) and PsycINFO (EBSCOhost), run independently in each database:
```
(TI "service learning" OR AB "service learning" OR TI "social emotional learning" OR AB "social emotional learning" OR TI "prosocial behavior" OR AB "prosocial behavior" OR TI "kindness" OR AB "kindness" OR TI "volunteering" OR AB "volunteering" OR TI "mentoring" OR AB "mentoring" OR TI "empathy training" OR AB "empathy training" OR TI "active listening" OR AB "active listening" OR TI "moral dilemma" OR AB "moral dilemma" OR TI "moral reasoning" OR AB "moral reasoning" OR TI "fairness" OR AB "fairness" OR TI "conflict resolution" OR AB "conflict resolution" OR TI "apology" OR AB "apology" OR TI "trust repair" OR AB "trust repair" OR TI "feedback intervention" OR AB "feedback intervention" OR TI "diversity training" OR AB "diversity training") AND (TI "systematic review" OR AB "systematic review" OR TI "meta-analysis" OR AB "meta-analysis" OR TI "randomized" OR AB "randomized" OR TI "randomised" OR AB "randomised" OR TI "controlled trial" OR AB "controlled trial" OR TI "quasi-experimental" OR AB "quasi-experimental" OR TI "cohort" OR AB "cohort")
```
CENTRAL (Search Manager; trial records, no design filter):
```
("service learning" OR "social emotional learning" OR "prosocial behavior" OR "kindness" OR "volunteering" OR "mentoring" OR "empathy training" OR "active listening" OR "moral dilemma" OR "moral reasoning" OR "fairness" OR "conflict resolution" OR "apology" OR "trust repair" OR "feedback intervention" OR "diversity training"):ti,ab,kw
```

## CH
PubMed:
```
("stress inoculation"[tiab] OR "graded challenge"[tiab] OR "stress management training"[tiab] OR "cold water immersion"[tiab] OR "voluntary discomfort"[tiab] OR "challenge based learning"[tiab]) AND ("systematic review"[tiab] OR "meta-analysis"[tiab] OR "randomized"[tiab] OR "randomised"[tiab] OR "controlled trial"[tiab] OR "quasi-experimental"[tiab] OR "cohort"[tiab])
```
ERIC (EBSCOhost) and PsycINFO (EBSCOhost), run independently in each database:
```
(TI "stress inoculation" OR AB "stress inoculation" OR TI "graded challenge" OR AB "graded challenge" OR TI "stress management training" OR AB "stress management training" OR TI "cold water immersion" OR AB "cold water immersion" OR TI "voluntary discomfort" OR AB "voluntary discomfort" OR TI "challenge based learning" OR AB "challenge based learning") AND (TI "systematic review" OR AB "systematic review" OR TI "meta-analysis" OR AB "meta-analysis" OR TI "randomized" OR AB "randomized" OR TI "randomised" OR AB "randomised" OR TI "controlled trial" OR AB "controlled trial" OR TI "quasi-experimental" OR AB "quasi-experimental" OR TI "cohort" OR AB "cohort")
```
CENTRAL (Search Manager; trial records, no design filter):
```
("stress inoculation" OR "graded challenge" OR "stress management training" OR "cold water immersion" OR "voluntary discomfort" OR "challenge based learning"):ti,ab,kw
```

## MET
PubMed:
```
("Brief Resilience Scale"[tiab] OR "Perceived Stress Scale"[tiab] OR "PSS-10"[tiab] OR "six minute walk test"[tiab] OR "chair stand test"[tiab]) AND ("validation"[tiab] OR "psychometric"[tiab] OR "reliability"[tiab] OR "validity"[tiab] OR "systematic review"[tiab])
```
ERIC (EBSCOhost) and PsycINFO (EBSCOhost), run independently in each database:
```
(TI "Brief Resilience Scale" OR AB "Brief Resilience Scale" OR TI "Perceived Stress Scale" OR AB "Perceived Stress Scale" OR TI "PSS-10" OR AB "PSS-10" OR TI "six minute walk test" OR AB "six minute walk test" OR TI "chair stand test" OR AB "chair stand test") AND (TI "validation" OR AB "validation" OR TI "psychometric" OR AB "psychometric" OR TI "reliability" OR AB "reliability" OR TI "validity" OR AB "validity" OR TI "systematic review" OR AB "systematic review")
```
CENTRAL (Search Manager; trial records, no design filter):
```
("Brief Resilience Scale" OR "Perceived Stress Scale" OR "PSS-10" OR "six minute walk test" OR "chair stand test"):ti,ab,kw
```

## Supplementary searches
Backward and forward citation checks of included reviews and trials, correction/retraction checks by DOI/PMID; separate safety search using each domain intervention block AND (adverse event OR harm OR injury OR deterioration OR dropout OR safety), translated to the same platform fields. Clinical exposure CH-002 searched only as separate contextual candidate, not core. Log exact executed queries, including supplementary queries, dates, counts, exports and SHA256; preserve raw exports. No retrospective fabrication. MET validation searches separate from efficacy. CENTRAL MET search optional if justified in log; nontrial validation studies sought in other databases.

## HD-16.50 — binding owner decision (supersedes prior conflicting requirements)
2026-12-29, owner decisions relayed by Lev (HD-16.50): restrict HD-17 database search to Europe PMC REST API with SRC:MED, six existing domain queries (INT-A). Native PubMed is not equivalent or searched; ERIC/PsycINFO via EBSCOhost and Cochrane CENTRAL unavailable and excluded from execution, not assumed searched or zero results. This is a narrowed-scope review with incomplete coverage, database/indexing/publication and language-related bias risk; especially educational and psychological literature and trial registers may be missed. Do not claim comprehensive multi-database coverage. G2 CLOSED by owner-approved narrowed scope, not by success on excluded databases. VERA appointed as sole AI scientific assessor; owner confirms/checks decisions and adjudicates. G3 CLOSED administratively by owner appointment, not scientific independence certification. SINGLE-ASSESSOR DEVIATION: VERA participated in preparation, cannot be independent of prior work or a credentialed human reviewer; no second independent assessor, no blinded dual screening, no independent adjudicator, no inter-rater agreement claim. Owner is interested party, not independent scientific referee; qualifications/conflicts not independently verified. Preserve original AI decisions, reasons and evidence; record owner confirmation/change separately with date and rationale. Until confirmed, decisions provisional; uncertain records remain pending/advance for full text, never auto-exclude on missing metadata. Owner verification required for final eligibility, extraction and risk-of-bias judgments; external qualified human review recommended before scientific acceptance or deployment. Owner conditionally authorizes production search only after all G1–G4 closed; this supersedes prior separate authorization requirement, not a present GO. G1 CLOSED alternative (OSF separately OPEN), G2 CLOSED narrowed scope, G3 CLOSED role appointment, G4 OPEN pending reproducible pilot and owner confirmation. Full acceptance 0/39, HD-16 OPEN, doses D. No clinical clearance.
Pilot plan: review/HD17_G4_PILOT_PLAN.md. Frozen v0.2 release and earlier audit history unchanged.
