# HD-17.15 — technical specification: local screening assistant (title/abstract triage)

Status: DRAFT for VERA (assessor) review and owner approval. Not an authorization. Mass automatic exclusion remains HOLD.

## Goal
Assist VERA in screening 99,701 unique MED-ID reports (checkpoint 014; 112 reason rows = 98 collision pairs pending linkage; calibration gold v1 = 180 VERA decisions) by producing per-report candidate decisions, canonical reason codes and evidence spans. The assistant does not make final eligibility decisions and must not auto-exclude.

## Inputs
- review/hd17_production/dedup_checkpoint.csv (rows: raw_id, domain, report_id, source_id, pmid, doi, title, year, decision, reason)
- Raw Europe PMC records: raw/<domain>/*.json.gz + reconciliation/PHY/fill/*.json.gz (title, abstractText, authorString, journalTitle, pubYear, pubType, language/subset fields as returned)
- Calibration gold v1: review/hd17_production/screening/calibration_gold_v1.csv (180 labelled reports)
- Protocol v0.2 + amendments (scope MED-only, single AI assessor, owner confirmation).

## Output per report (CSV, batched)
report_id, source_id (MED ID), domain(s), title, year,
suggested_decision in {candidate_include, candidate_uncertain, candidate_exclude},
canonical reason code from calibration taxonomy (INC_SR, INC_RCT, INC_NRCT, INC_OBS, INC_CORE, INC_CLIN_SAFETY, INC_MEAS, EXC_NONHUMAN, EXC_INTERVENTION, EXC_NARRATIVE, UNC_PROTOCOL, UNC_CORRIGENDUM),
matched evidence spans (field=title|abstract, offsets or quoted phrase),
rule_id(s) and score/priority, needs_human_review flag.

## Rules (v0 draft; must be reviewed against gold v1)
1. Design features: patterns for systematic review/meta-analysis; randomised/randomized controlled trial; quasi-experimental/non-randomised controlled; cohort/cross-sectional/case-control (observational); validation/reliability/psychometric; protocol-only (no results); corrigendum/erratum.
2. Population: exclude clearly nonhuman (animal/plant/microbiology) only on explicit evidence; uncertain otherwise (code EXC_NONHUMAN).
3. Intervention/domain: domain-specific keyword families (from approved strategies: physical activity/exercise; learning/reasoning/AI tutoring; mindfulness/resilience/implementation intentions/procrastination; prosocial/service learning/empathy/conflict; stress/cold; BRS/PSS/validation). Match in title/abstract.
4. Outcome: relevance to protocol outcome hierarchy (objective skills/health/stress/behaviour/harms/time); absence of outcome info tends to uncertain, not exclude.
5. A report may match several codes; keep all, pick primary by priority: design/SR/RCT/NRCT/OBS > clinical safety > measurement > protocol > corrigendum > narrative review exclusion > nonhuman > intervention.
6. Never auto-exclude: candidate_exclude must be reviewed by VERA (and later owner confirmation); no exclusion for null findings or language.
7. Unclear/missing abstract, protocol-only, corrigendum, ambiguous design => candidate_uncertain and advance pending full text.
8. Output must be reproducible: fixed rule version, SHA256 of inputs/outputs, timestamps, raw matches with offsets.

## Evaluation on calibration gold v1 (180)
- Confusion tables per class (candidate_include / exclude / uncertain vs gold decisions), sensitivity/specificity/PPV for candidate_exclude, agreement overall.
- Error review by VERA; iterate rules; freeze version before any use.
- Success criterion is not accuracy alone: no missed clearly eligible design without uncertain flag; exclude suggestions must be conservative.
- Report results alongside the 180 gold decisions; mass use only after owner approval.

## Process
1. Lev implements rules and generates suggestions locally (no auto-exclusion).
2. VERA reviews suggestions vs gold, adjudicates disagreements, approves rule set.
3. Owner approves procedure; then batched screening runs with checkpoints, PRISMA counts, audit logs.
4. All decisions remain provisional until owner confirmation; full text and extraction follow separately.

## Non-goals / limits
No change to frozen queries/eligibility/scope; no production classification by language; no scientific acceptance; single AI assessor deviation persists; MED-only coverage bias persists.
