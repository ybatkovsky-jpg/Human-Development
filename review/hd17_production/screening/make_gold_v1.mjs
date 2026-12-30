// HD-17.15: normalize calibration reason codes into canonical taxonomy, build gold v1,
// owner confirmation form, calibration summary and classifier specification (Lev, technical).
import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = process.cwd(); // .../review/hd17_production
const SCR = path.join(ROOT, 'screening');
const REPO = path.resolve(ROOT, '..', '..');

function parseCsv(text) {
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
    else if (ch === '"') q = true; else if (ch === ',') { row.push(cur); cur = ''; }
    else if (ch === '\n') { row.push(cur); cur = ''; rows.push(row); row = []; }
    else if (ch !== '\r') cur += ch;
  }
  if (cur.length || row.length) { row.push(cur); rows.push(row); }
  return rows;
}
const toObj = (rows) => { const h = rows[0]; return rows.slice(1).filter(r => r.length > 1 || (r[0] || '').length).map(r => Object.fromEntries(h.map((k, i) => [k, r[i] ?? '']))); };
const esc = (v) => { v = String(v ?? ''); return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
const toCsv = (header, rows) => [header.join(','), ...rows.map(r => header.map(h => esc(r[h])).join(','))].join('\n') + '\n';

const sample = toObj(parseCsv(await fs.readFile(path.join(SCR, 'calibration_sample.csv'), 'utf8')));
const decs = toObj(parseCsv(await fs.readFile(path.join(SCR, 'calibration_decisions.csv'), 'utf8')));
const sById = new Map(sample.map(s => [s.sample_id, s]));

const MAP = {
  'I01': { code: 'INC_CORE', track: 'core', design: 'unspecified' },
  'I01-SR': { code: 'INC_SR', track: 'core', design: 'systematic_review' },
  'I01-RCT': { code: 'INC_RCT', track: 'core', design: 'rct' },
  'I01-NRCT': { code: 'INC_NRCT', track: 'core', design: 'nonrandomized_controlled' },
  'I01-OBS': { code: 'INC_OBS', track: 'core', design: 'observational' },
  'I02': { code: 'INC_CLIN_SAFETY', track: 'clinical_safety', design: 'unspecified' },
  'I03': { code: 'INC_MEAS', track: 'measurement', design: 'validation_or_psychometric' },
  'E01': { code: 'EXC_NONHUMAN', track: 'excluded', design: '' },
  'E02': { code: 'EXC_INTERVENTION', track: 'excluded', design: '' },
  'E04': { code: 'EXC_NARRATIVE', track: 'excluded', design: 'narrative_review' },
  'U02': { code: 'UNC_PROTOCOL', track: 'uncertain', design: 'protocol_only' },
  'U03': { code: 'UNC_CORRIGENDUM', track: 'uncertain', design: 'corrigendum' },
};

const gold = [];
for (const d of decs) {
  const s = sById.get(d.sample_id) || {};
  const m = MAP[d.reason_code] || { code: 'UNMAPPED:' + d.reason_code, track: 'unmapped', design: '' };
  gold.push({
    sample_id: d.sample_id, domain: s.domain || '', pmid: s.pmid || '', doi: s.doi || '', title: s.title || '',
    decision: d.decision, reason_code_canonical: m.code, track: m.track, design: m.design,
    reason_code_raw: d.reason_code, evidence_locator: d.evidence_locator || '', notes: d.notes || '',
    assessor: d.assessor || '', date: d.date || '',
  });
}
gold.sort((a, b) => a.sample_id.localeCompare(b.sample_id));

const goldHeader = ['sample_id', 'domain', 'pmid', 'doi', 'title', 'decision', 'reason_code_canonical', 'track', 'design', 'reason_code_raw', 'evidence_locator', 'notes', 'assessor', 'date'];
await fs.writeFile(path.join(SCR, 'calibration_gold_v1.csv'), toCsv(goldHeader, gold), 'utf8');

const confirm = gold.map(g => ({
  sample_id: g.sample_id, domain: g.domain, decision: g.decision, reason_code_canonical: g.reason_code_canonical,
  evidence_locator: g.evidence_locator, notes: g.notes, assessor: g.assessor, date: g.date,
  owner_confirmation: '', owner_comment: '', owner_date: '',
}));
const confHeader = ['sample_id', 'domain', 'decision', 'reason_code_canonical', 'evidence_locator', 'notes', 'assessor', 'date', 'owner_confirmation', 'owner_comment', 'owner_date'];
await fs.writeFile(path.join(SCR, 'calibration_owner_confirmation.csv'), toCsv(confHeader, confirm), 'utf8');

// summaries
const count = (arr, f) => arr.reduce((a, x) => { const k = f(x); a[k] = (a[k] || 0) + 1; return a; }, {});
const byDec = count(gold, g => g.decision);
const byTrack = count(gold, g => g.track);
const byCode = count(gold, g => g.reason_code_canonical);
const domains = [...new Set(gold.map(g => g.domain))].sort();
const byDomDec = {}; for (const d of domains) byDomDec[d] = count(gold.filter(g => g.domain === d), g => g.decision);
const byDomCode = {}; for (const d of domains) byDomCode[d] = count(gold.filter(g => g.domain === d), g => g.reason_code_canonical);

const table = (obj) => '| ' + Object.keys(obj).join(' | ') + ' |\n|' + Object.keys(obj).map(() => '---').join('|') + '|\n| ' + Object.values(obj).join(' | ') + ' |';
let md = [];
md.push('# HD-17.15 — calibration screening summary and canonical code taxonomy (2026-12-30, Lev technical; VERA decisions)');
md.push('');
md.push('Source: review/hd17_production/screening/calibration_sample.csv (180 unique reports, 30 per domain, deterministic stratified) and calibration_decisions.csv (VERA decisions, all 180 rows). CAL-001..CAL-180 complete, unique ids 180.');
md.push('');
md.push('## Decisions (title/abstract stage, based on titles and returned abstract text/fragments; full text not assessed)');
md.push('');
md.push(table(byDec));
md.push('');
md.push('## By domain');
md.push('');
md.push('| domain | include | exclude | uncertain |');
md.push('|---|---:|---:|---:|');
for (const d of domains) { const x = byDomDec[d]; md.push(`| ${d} | ${x.include || 0} | ${x.exclude || 0} | ${x.uncertain || 0} |`); }
md.push('');
md.push('## Canonical taxonomy (raw code -> canonical)');
md.push('');
md.push('| raw | canonical | track | design | n |');
md.push('|---|---|---|---|---:|');
for (const [raw, m] of Object.entries(MAP)) md.push(`| ${raw} | ${m.code} | ${m.track} | ${m.design} | ${gold.filter(g => g.reason_code_raw === raw).length} |`);
md.push('');
md.push('Canonical reason codes are normalization of the raw codes used across batches (design subclass codes were introduced after the PHY batch, hence I01 is design-unspecified in PHY; designs there require reading notes).');
md.push('');
md.push('## By domain and canonical code');
md.push('');
for (const d of domains) md.push('- ' + d + ': ' + JSON.stringify(byDomCode[d]));
md.push('');
md.push('## Caveats');
md.push('');
md.push('- Decisions are provisional title/abstract screening decisions by VERA (single AI assessor deviation); owner confirmation required (calibration_owner_confirmation.csv).');
md.push('- Full text not assessed; design subclassification from abstract text only; some codes were assigned without a design subclass (PHY batch).');
md.push('- Mass automatic exclusion of the 99,701 unique reports remains HOLD until owner confirmation and a validated classifier procedure.');
md.push('- No scientific acceptance change: HD-16 OPEN, full acceptance 0/39, doses D.');
md.push('');
md.push('## Files');
md.push('');
md.push('- screening/calibration_gold_v1.csv — normalized gold v1 (180 rows, canonical codes + raw codes + metadata).');
md.push('- screening/calibration_owner_confirmation.csv — owner confirmation form (empty owner_* columns).');
md.push('- screening/make_gold_v1.mjs — this normalization script.');
await fs.writeFile(path.join(REPO, 'review', 'HD17_CALIBRATION_SUMMARY.md'), md.join('\n'), 'utf8');

const spec = `# HD-17.15 — technical specification: local screening assistant (title/abstract triage)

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
`;
await fs.writeFile(path.join(REPO, 'review', 'HD17_SCREENING_CLASSIFIER_SPEC.md'), spec, 'utf8');

console.log('gold rows', gold.length, 'decisions', JSON.stringify(byDec), 'tracks', JSON.stringify(byTrack));
console.log('wrote calibration_gold_v1.csv, calibration_owner_confirmation.csv, HD17_CALIBRATION_SUMMARY.md, HD17_SCREENING_CLASSIFIER_SPEC.md');
