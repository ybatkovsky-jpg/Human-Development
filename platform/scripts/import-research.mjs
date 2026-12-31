#!/usr/bin/env node
/**
 * Reproducible import of the Human Development research artifacts into a
 * platform seed. This script only reads the research repository; it never
 * modifies the research files or the database.
 */
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'csv-parse/sync';

const here = dirname(fileURLToPath(import.meta.url));
const platformRoot = resolve(here, '..');
const repoRoot = resolve(platformRoot, '..');
const evidenceDir = join(repoRoot, 'evidence');
const outputPath = join(platformRoot, 'data', 'research-seed.json');

const directionByName = {
  'Физическое': 'physical',
  'Интеллектуальное': 'intellectual',
  'Психологическое': 'psychological',
  'Нравственное': 'moral',
};
const metricDirectionByPrefix = {
  P: 'physical',
  I: 'intellectual',
  S: 'psychological',
  M: 'moral',
  X: null,
};

function read(relPath) {
  return readFileSync(join(repoRoot, relPath), 'utf8');
}
function sha256(text) {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}
// --- Exercises -------------------------------------------------------------
const exercisesCsv = read('evidence/EXERCISES_DATABASE.csv');
const exerciseMapCsv = read('evidence/EXERCISE_EVIDENCE_MAP.csv');
const exerciseRows = parse(exercisesCsv, { columns: true, skip_empty_lines: true, bom: true });
const evidenceRows = parse(exerciseMapCsv, { columns: true, skip_empty_lines: true, bom: true });
const evidenceByExercise = new Map(evidenceRows.map((row) => [row.exercise_id, row]));

const exercises = exerciseRows.map((row, index) => {
  const directionId = directionByName[row.domain];
  if (!directionId) {
    throw new Error(`Unknown research domain: ${row.domain}`);
  }
  const evidence = evidenceByExercise.get(row.id) ?? {};
  const sourceUids = String(evidence.source_uids ?? '')
    .split(';')
    .map((value) => value.trim())
    .filter(Boolean);
  return {
    id: row.id,
    directionId,
    secondary: row.secondary ?? null,
    name: row.name,
    protocol: row.protocol,
    durationMin: Number(row.duration_min),
    frequency: row.frequency ?? null,
    difficulty: row.difficulty ?? null,
    evidenceProvisional: row.evidence_provisional ?? null,
    doseEvidence: row.dose_evidence ?? 'D',
    sourceCandidate: row.source_candidate ?? null,
    target: row.target ?? null,
    metric: row.metric ?? null,
    safety: row.safety ?? null,
    sourceUids,
    gradeStatus: row.grade_status ?? 'PROVISIONAL_NOT_ACCEPTED',
    evidenceSupportScope: evidence.support_scope ?? null,
    evidenceLimitation: evidence.limitation ?? null,
    evidenceReviewStatus: evidence.review_status ?? null,
    origin: 'repo:evidence/EXERCISES_DATABASE.csv',
    sortOrder: index,
    snapshot: {
      databaseRow: row,
      evidenceMapRow: evidence,
    },
  };
});

// --- Metrics (30) ----------------------------------------------------------
const metricsText = read('programs/METRICS.md');
const metrics = [];
for (const line of metricsText.split(/\r?\n/)) {
  const match = line.match(/^\|\s*([A-Z])([0-9]{2})\s*\|\s*(.*?)\s*\|\s*(.*?)\s*\|\s*(.*?)\s*\|\s*(.*?)\s*\|$/);
  if (!match) continue;
  const [, prefix, number, name, unit, frequency, protocol] = match;
  metrics.push({
    id: `${prefix}${number}`,
    directionId: metricDirectionByPrefix[prefix] ?? null,
    slug: `${prefix}${number}`.toLowerCase(),
    name,
    unit,
    frequency,
    protocol,
    source: 'repo:programs/METRICS.md',
    evidenceGrade: 'D',
    status: 'PROJECT_PROTOCOL_D_NOT_DIAGNOSTIC',
    origin: 'repo:programs/METRICS.md',
    isValidated: false,
    sortOrder: metrics.length,
  });
}
if (metrics.length !== 30) {
  throw new Error(`Expected 30 metrics, parsed ${metrics.length}`);
}

// --- Sources registry ------------------------------------------------------
const sourcesText = read('evidence/SOURCES.md');
const sources = new Map();
for (const rawLine of sourcesText.split(/\r?\n/)) {
  const line = rawLine.trim().replace(/^[-*]\s*/, '');
  const idMatch = line.match(/^([A-Z]{3}-\d{3})\b/);
  if (!idMatch) continue;
  const id = idMatch[1];
  if (sources.has(id)) continue;
  const rest = line.slice(idMatch[0].length).trim();
  const urlMatch = rest.match(/https?:\/\/[^\s)]+/);
  const url = urlMatch ? urlMatch[0].replace(/[.,;]+$/, '') : null;
  let title = urlMatch ? rest.slice(0, rest.indexOf(urlMatch[0])).trim() : rest;
  title = title.replace(/[—,;:]+$/, '').trim();
  const yearMatch = title.match(/\b(19|20)\d{2}\b/);
  sources.set(id, {
    id,
    title: title || id,
    authors: null,
    year: yearMatch ? Number(yearMatch[0]) : null,
    url,
    evidenceGrade: null,
    status: 'REGISTRY_NOTE_NOT_SYSTEMATIC_REVIEW',
    notes: line,
    sourceFile: 'evidence/SOURCES.md',
  });
}

// --- Hypotheses ------------------------------------------------------------
const hypothesesCsv = read('evidence/EVIDENCE_MATRIX.csv');
const hypotheses = parse(hypothesesCsv, { columns: true, skip_empty_lines: true, bom: true }).map((row) => ({
  id: row.id,
  claim: row.claim,
  grade: row.grade ?? null,
  sourceIds: row.source ?? null,
  status: row.status ?? null,
  limitation: row.limitation ?? null,
  sourceFile: 'evidence/EVIDENCE_MATRIX.csv',
}));

// --- Skills derived from the exercise targets -----------------------------
const skillMap = new Map();
for (const exercise of exercises) {
  if (!exercise.target) continue;
  const key = `${exercise.directionId}|${exercise.target}`;
  if (!skillMap.has(key)) {
    skillMap.set(key, {
      directionId: exercise.directionId,
      name: exercise.target,
      description: null,
      source: [],
      exerciseIds: [],
    });
  }
  const skill = skillMap.get(key);
  skill.exerciseIds.push(exercise.id);
  skill.source = [...new Set([...skill.source, exercise.id])];
}
const skills = [...skillMap.values()].map((skill, index) => ({
  id: `SK-${String(index + 1).padStart(3, '0')}`,
  directionId: skill.directionId,
  name: skill.name,
  description: `Навык, связанный с упражнениями: ${skill.source.join(', ')}`,
  source: 'repo:evidence/EXERCISES_DATABASE.csv (target)',
}));

const payload = {
  meta: {
    generatedAt: new Date().toISOString(),
    repositoryCommit: readFromGitHead(),
    sourceFiles: {
      'evidence/EXERCISES_DATABASE.csv': sha256(exercisesCsv),
      'evidence/EXERCISE_EVIDENCE_MAP.csv': sha256(exerciseMapCsv),
      'programs/METRICS.md': sha256(metricsText),
      'evidence/SOURCES.md': sha256(sourcesText),
      'evidence/EVIDENCE_MATRIX.csv': sha256(hypothesesCsv),
    },
    counts: {
      importedExercises: exercises.length,
      importedMetrics: metrics.length,
      researchSources: sources.size,
      hypotheses: hypotheses.length,
      derivedSkills: skills.length,
    },
    notes: [
      '40 exercises and 30 metrics are imported with source provenance and provisional evidence status.',
      "Dose evidence stays 'D'. Exercise evidence is PROVISIONAL_NOT_ACCEPTED as in the source.",
      'No scientific justification is invented for platform-only additions; they live in platform-content.json.',
    ],
  },
  exercises,
  metrics,
  sources: [...sources.values()],
  hypotheses,
  skills,
};

mkdirSync(dirname(outputPath), { recursive: true });
writeFileSync(outputPath, JSON.stringify(payload, null, 2), 'utf8');
console.log(JSON.stringify({ output: outputPath, ...payload.meta.counts }, null, 2));

function readFromGitHead() {
  try {
    return execFileSync('git', ['-C', repoRoot, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  } catch {
    return null;
  }
}
