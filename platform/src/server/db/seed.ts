import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { all, get, run, transaction, type Db } from './client.js';

interface SeedDirection {
  id: string;
  slug: string;
  nameRu: string;
  description: string;
  color: string;
  icon: string;
  sortOrder: number;
}

interface SeedMetric {
  id: string;
  directionId: string | null;
  slug: string;
  name: string;
  unit: string;
  frequency: string;
  protocol: string;
  source?: string | null;
  evidenceGrade?: string | null;
  status: string;
  origin: string;
  isValidated?: boolean;
  sortOrder?: number;
}

interface SeedExercise {
  id: string;
  directionId: string;
  secondary?: string | null;
  name: string;
  protocol: string;
  durationMin: number;
  frequency?: string | null;
  difficulty?: string | null;
  evidenceProvisional?: string | null;
  doseEvidence?: string | null;
  sourceCandidate?: string | null;
  target?: string | null;
  metric?: string | null;
  safety?: string | null;
  sourceUids?: string[];
  gradeStatus: string;
  evidenceSupportScope?: string | null;
  evidenceLimitation?: string | null;
  evidenceReviewStatus?: string | null;
  origin: string;
  sortOrder?: number;
  snapshot?: unknown;
}

interface PlatformPractice extends SeedExercise {
  evidenceProvisional?: string | null;
}

interface SeedSource {
  id: string;
  title?: string | null;
  authors?: string | null;
  year?: number | null;
  url?: string | null;
  evidenceGrade?: string | null;
  status?: string | null;
  notes?: string | null;
  sourceFile?: string | null;
}

interface SeedHypothesis {
  id: string;
  claim: string;
  grade?: string | null;
  sourceIds?: string | null;
  status?: string | null;
  limitation?: string | null;
  sourceFile?: string | null;
}

interface SeedSkill {
  id: string;
  directionId: string;
  name: string;
  description?: string | null;
  source?: string | null;
}

interface SeedChallenge {
  id: string;
  directionId: string;
  title: string;
  description: string;
  goal: string;
  level: string;
  conditions: string;
  durationDays: number;
  criteria: string[];
  restrictions: string;
  verification: string;
  safety: string;
  sourceFile?: string;
  origin?: string;
}

interface ResearchSeed {
  meta: {
    generatedAt: string;
    repositoryCommit: string | null;
    counts: Record<string, number>;
  };
  exercises: SeedExercise[];
  metrics: SeedMetric[];
  sources: SeedSource[];
  hypotheses: SeedHypothesis[];
  skills: SeedSkill[];
}

interface PlatformContent {
  directions: SeedDirection[];
  selfRatingMetrics: SeedMetric[];
  platformMetrics: SeedMetric[];
  platformExercises: PlatformPractice[];
  challenges: SeedChallenge[];
}

export interface SeedSummary {
  importedExercises: number;
  platformExercises: number;
  importedMetrics: number;
  selfRatingMetrics: number;
  platformMetrics: number;
  directions: number;
  sources: number;
  hypotheses: number;
  challenges: number;
  skills: number;
}

function loadJson<T>(filename: string, baseDir: string): T {
  return JSON.parse(readFileSync(join(baseDir, filename), 'utf8')) as T;
}

export function seedCatalog(db: Db, dataDir = resolve(process.env.SEED_DIR ?? 'data')): SeedSummary {
  const researchPath = join(dataDir, 'research-seed.json');
  const contentPath = join(dataDir, 'platform-content.json');
  if (!existsSync(researchPath) || !existsSync(contentPath)) {
    throw new Error(`Seed files not found in ${dataDir}. Run "npm run seed:research" first.`);
  }
  const research = loadJson<ResearchSeed>('research-seed.json', dataDir);
  const platform = loadJson<PlatformContent>('platform-content.json', dataDir);
  const now = new Date().toISOString();

  return transaction(db, () => {
    for (const direction of platform.directions) {
      run(
        db,
        `INSERT INTO directions (id, slug, name_ru, description, color, icon, sort_order, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'active')
         ON CONFLICT(id) DO UPDATE SET
           slug = excluded.slug, name_ru = excluded.name_ru, description = excluded.description,
           color = excluded.color, icon = excluded.icon, sort_order = excluded.sort_order`,
        [
          direction.id,
          direction.slug,
          direction.nameRu,
          direction.description,
          direction.color,
          direction.icon,
          direction.sortOrder,
        ],
      );
    }

    const allMetrics = [...research.metrics, ...platform.selfRatingMetrics, ...platform.platformMetrics];
    for (const metric of allMetrics) {
      run(
        db,
        `INSERT INTO metrics (id, direction_id, slug, name, unit, frequency, protocol, source, evidence_grade, status, origin, is_validated, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           direction_id = excluded.direction_id, slug = excluded.slug, name = excluded.name,
           unit = excluded.unit, frequency = excluded.frequency, protocol = excluded.protocol,
           source = excluded.source, evidence_grade = excluded.evidence_grade, status = excluded.status,
           origin = excluded.origin, is_validated = excluded.is_validated, sort_order = excluded.sort_order`,
        [
          metric.id,
          metric.directionId,
          metric.slug,
          metric.name,
          metric.unit,
          metric.frequency,
          metric.protocol,
          metric.source ?? null,
          metric.evidenceGrade ?? null,
          metric.status,
          metric.origin,
          metric.isValidated ? 1 : 0,
          metric.sortOrder ?? 0,
        ],
      );
    }

    for (const source of research.sources) {
      run(
        db,
        `INSERT INTO research_sources (id, title, authors, year, url, evidence_grade, status, notes, source_file)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           title = excluded.title, authors = excluded.authors, year = excluded.year, url = excluded.url,
           evidence_grade = excluded.evidence_grade, status = excluded.status, notes = excluded.notes,
           source_file = excluded.source_file`,
        [
          source.id,
          source.title ?? null,
          source.authors ?? null,
          source.year ?? null,
          source.url ?? null,
          source.evidenceGrade ?? null,
          source.status ?? null,
          source.notes ?? null,
          source.sourceFile ?? null,
        ],
      );
    }

    for (const hypothesis of research.hypotheses) {
      run(
        db,
        `INSERT INTO research_hypotheses (id, claim, grade, source_ids, status, limitation, source_file)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           claim = excluded.claim, grade = excluded.grade, source_ids = excluded.source_ids,
           status = excluded.status, limitation = excluded.limitation, source_file = excluded.source_file`,
        [
          hypothesis.id,
          hypothesis.claim,
          hypothesis.grade ?? null,
          hypothesis.sourceIds ?? null,
          hypothesis.status ?? null,
          hypothesis.limitation ?? null,
          hypothesis.sourceFile ?? null,
        ],
      );
    }

    const importedExercises = research.exercises.map((exercise) => ({ ...exercise, _originKind: 'research' as const }));
    const platformExercises = platform.platformExercises.map((exercise) => ({
      ...exercise,
      doseEvidence: exercise.doseEvidence ?? 'D',
      sourceCandidate: exercise.sourceCandidate ?? 'HD2-PRACTICE',
      evidenceProvisional: exercise.evidenceProvisional ?? 'D',
      gradeStatus: exercise.gradeStatus ?? 'PLATFORM_PRACTICE_NOT_IN_EVIDENCE_DATABASE',
      evidenceSupportScope: exercise.evidenceSupportScope ?? 'platform_only',
      origin: exercise.origin ?? 'platform:curated_practice',
      _originKind: 'platform' as const,
    }));
    const exercises = [...importedExercises, ...platformExercises];

    for (const exercise of exercises) {
      const sortOrder = exercise.sortOrder ?? 0;
      const sourceUids = exercise.sourceUids ?? [];
      const isPlatform = exercise._originKind === 'platform';
      const snapshot =
        exercise.snapshot ??
        {
          platformPractice: true,
          fields: {
            id: exercise.id,
            directionId: exercise.directionId,
            name: exercise.name,
            protocol: exercise.protocol,
            durationMin: exercise.durationMin,
            frequency: exercise.frequency ?? null,
            difficulty: exercise.difficulty ?? null,
            target: exercise.target ?? null,
            metric: exercise.metric ?? null,
            safety: exercise.safety ?? null,
          },
          evidenceStatus: 'PLATFORM_PRACTICE_NOT_IN_EVIDENCE_DATABASE',
        };
      run(
        db,
        `INSERT INTO exercises (
           id, direction_id, secondary, name, protocol, duration_min, frequency, difficulty,
           evidence_provisional, dose_evidence, source_candidate, target, metric, safety,
           source_uids_json, grade_status, evidence_support_scope, evidence_limitation, origin,
           version, is_active, sort_order, created_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           direction_id = excluded.direction_id, secondary = excluded.secondary, name = excluded.name,
           protocol = excluded.protocol, duration_min = excluded.duration_min, frequency = excluded.frequency,
           difficulty = excluded.difficulty, evidence_provisional = excluded.evidence_provisional,
           dose_evidence = excluded.dose_evidence, source_candidate = excluded.source_candidate,
           target = excluded.target, metric = excluded.metric, safety = excluded.safety,
           source_uids_json = excluded.source_uids_json, grade_status = excluded.grade_status,
           evidence_support_scope = excluded.evidence_support_scope,
           evidence_limitation = excluded.evidence_limitation, origin = excluded.origin,
           sort_order = excluded.sort_order, is_active = 1`,
        [
          exercise.id,
          exercise.directionId,
          exercise.secondary ?? null,
          exercise.name,
          exercise.protocol,
          exercise.durationMin,
          exercise.frequency ?? null,
          exercise.difficulty ?? null,
          exercise.evidenceProvisional ?? null,
          exercise.doseEvidence ?? 'D',
          exercise.sourceCandidate ?? null,
          exercise.target ?? null,
          exercise.metric ?? null,
          exercise.safety ?? null,
          JSON.stringify(sourceUids),
          exercise.gradeStatus,
          exercise.evidenceSupportScope ?? null,
          exercise.evidenceLimitation ?? (isPlatform ? 'Платформенная практика вне исходной базы 40 упражнений; отдельное доказательство не заявляется.' : null),
          exercise.origin,
          sortOrder,
          now,
        ],
      );

      run(
        db,
        `INSERT INTO exercise_versions (id, exercise_id, version, snapshot_json, source_file, created_at)
         VALUES (?, ?, 1, ?, ?, ?)
         ON CONFLICT(exercise_id, version) DO UPDATE SET
           snapshot_json = excluded.snapshot_json, source_file = excluded.source_file`,
        [
          `EV-${exercise.id}-v1`,
          exercise.id,
          JSON.stringify(snapshot),
          isPlatform ? 'platform:curated_practice' : 'evidence/EXERCISES_DATABASE.csv;evidence/EXERCISE_EVIDENCE_MAP.csv',
          now,
        ],
      );
    }

    const skills = new Map<string, { directionId: string; name: string; description: string | null; source: string | null }>();
    for (const skill of research.skills) {
      skills.set(`${skill.directionId}|${skill.name}`, {
        directionId: skill.directionId,
        name: skill.name,
        description: skill.description ?? null,
        source: skill.source ?? null,
      });
    }
    for (const exercise of platform.platformExercises) {
      if (!exercise.target) continue;
      const key = `${exercise.directionId}|${exercise.target}`;
      if (!skills.has(key)) {
        skills.set(key, {
          directionId: exercise.directionId,
          name: exercise.target,
          description: `Платформенная практика: ${exercise.id}`,
          source: 'platform:curated_practice',
        });
      }
    }
    let platformSkillIndex = 1;
    for (const [key, skill] of skills) {
      const existing = get<{ id: string }>(db, 'SELECT id FROM skills WHERE direction_id = ? AND name = ?', [
        skill.directionId,
        skill.name,
      ]);
      if (existing) continue;
      const id = key.includes('|') && research.skills.some((s) => `${s.directionId}|${s.name}` === key)
        ? research.skills.find((s) => `${s.directionId}|${s.name}` === key)!.id
        : `SKP-${String(platformSkillIndex++).padStart(3, '0')}`;
      run(db, 'INSERT INTO skills (id, direction_id, name, description, source) VALUES (?, ?, ?, ?, ?)', [
        id,
        skill.directionId,
        skill.name,
        skill.description,
        skill.source,
      ]);
    }

    for (const challenge of platform.challenges) {
      run(
        db,
        `INSERT INTO challenges (
           id, direction_id, title, description, goal, level, conditions, duration_days,
           criteria_json, restrictions, verification, safety, source_file, origin, created_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           direction_id = excluded.direction_id, title = excluded.title, description = excluded.description,
           goal = excluded.goal, level = excluded.level, conditions = excluded.conditions,
           duration_days = excluded.duration_days, criteria_json = excluded.criteria_json,
           restrictions = excluded.restrictions, verification = excluded.verification, safety = excluded.safety,
           source_file = excluded.source_file, origin = excluded.origin`,
        [
          challenge.id,
          challenge.directionId,
          challenge.title,
          challenge.description,
          challenge.goal,
          challenge.level,
          challenge.conditions,
          challenge.durationDays,
          JSON.stringify(challenge.criteria),
          challenge.restrictions,
          challenge.verification,
          challenge.safety,
          challenge.sourceFile ?? 'programs/CHALLENGES.md',
          challenge.origin ?? 'repo:programs/CHALLENGES.md (platform elaboration)',
          now,
        ],
      );
    }

    return {
      importedExercises: research.exercises.length,
      platformExercises: platform.platformExercises.length,
      importedMetrics: research.metrics.length,
      selfRatingMetrics: platform.selfRatingMetrics.length,
      platformMetrics: platform.platformMetrics.length,
      directions: platform.directions.length,
      sources: research.sources.length,
      hypotheses: research.hypotheses.length,
      challenges: platform.challenges.length,
      skills: all<{ count: number }>(db, 'SELECT COUNT(*) AS count FROM skills')[0]?.count ?? 0,
    };
  });
}

export function catalogCounts(db: Db): Record<string, number> {
  const tables = ['directions', 'metrics', 'exercises', 'research_sources', 'research_hypotheses', 'challenges', 'skills'];
  const counts: Record<string, number> = {};
  for (const table of tables) {
    counts[table] = all<{ count: number }>(db, `SELECT COUNT(*) AS count FROM ${table}`)[0]?.count ?? 0;
  }
  return counts;
}
