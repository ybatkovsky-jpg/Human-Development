import { all, get, type Db } from '../db/client.js';
import { parseJson } from '../utils.js';

export interface DirectionDto {
  id: string;
  slug: string;
  name: string;
  description: string;
  color: string;
  icon: string;
  sortOrder: number;
}

export interface MetricDto {
  id: string;
  directionId: string | null;
  slug: string;
  name: string;
  unit: string;
  frequency: string;
  protocol: string;
  source: string | null;
  evidenceGrade: string | null;
  status: string;
  origin: string;
  isValidated: boolean;
  sortOrder: number;
}

export interface ExerciseDto {
  id: string;
  directionId: string;
  directionSlug: string;
  directionName: string;
  directionColor: string;
  secondary: string | null;
  name: string;
  protocol: string;
  durationMin: number;
  frequency: string | null;
  difficulty: string | null;
  evidenceProvisional: string | null;
  doseEvidence: string;
  sourceCandidate: string | null;
  target: string | null;
  metric: string | null;
  safety: string | null;
  sourceUids: string[];
  gradeStatus: string;
  evidenceSupportScope: string | null;
  evidenceLimitation: string | null;
  origin: string;
  version: number;
  isPlatformPractice: boolean;
  sortOrder: number;
}

export interface ChallengeDto {
  id: string;
  directionId: string;
  directionName: string;
  directionColor: string;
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
  sourceFile: string | null;
  origin: string;
}

interface DirectionRow {
  id: string;
  slug: string;
  name_ru: string;
  description: string;
  color: string;
  icon: string;
  sort_order: number;
}
interface MetricRow {
  id: string;
  direction_id: string | null;
  slug: string;
  name: string;
  unit: string;
  frequency: string;
  protocol: string;
  source: string | null;
  evidence_grade: string | null;
  status: string;
  origin: string;
  is_validated: number;
  sort_order: number;
}
interface ExerciseRow {
  id: string;
  direction_id: string;
  direction_slug: string;
  direction_name: string;
  direction_color: string;
  secondary: string | null;
  name: string;
  protocol: string;
  duration_min: number;
  frequency: string | null;
  difficulty: string | null;
  evidence_provisional: string | null;
  dose_evidence: string;
  source_candidate: string | null;
  target: string | null;
  metric: string | null;
  safety: string | null;
  source_uids_json: string;
  grade_status: string;
  evidence_support_scope: string | null;
  evidence_limitation: string | null;
  origin: string;
  version: number;
  sort_order: number;
}
interface ChallengeRow {
  id: string;
  direction_id: string;
  direction_name: string;
  direction_color: string;
  title: string;
  description: string;
  goal: string;
  level: string;
  conditions: string;
  duration_days: number;
  criteria_json: string;
  restrictions: string;
  verification: string;
  safety: string;
  source_file: string | null;
  origin: string;
}

export function mapDirection(row: DirectionRow): DirectionDto {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name_ru,
    description: row.description,
    color: row.color,
    icon: row.icon,
    sortOrder: row.sort_order,
  };
}

export function listDirections(db: Db): DirectionDto[] {
  return all<DirectionRow>(db, 'SELECT * FROM directions WHERE status = ? ORDER BY sort_order', ['active']).map(mapDirection);
}

export function getDirection(db: Db, idOrSlug: string): DirectionDto | undefined {
  const row = get<DirectionRow>(db, 'SELECT * FROM directions WHERE id = ? OR slug = ?', [idOrSlug, idOrSlug]);
  return row ? mapDirection(row) : undefined;
}

export function mapMetric(row: MetricRow): MetricDto {
  return {
    id: row.id,
    directionId: row.direction_id,
    slug: row.slug,
    name: row.name,
    unit: row.unit,
    frequency: row.frequency,
    protocol: row.protocol,
    source: row.source,
    evidenceGrade: row.evidence_grade,
    status: row.status,
    origin: row.origin,
    isValidated: Boolean(row.is_validated),
    sortOrder: row.sort_order,
  };
}

export function listMetrics(db: Db, directionId?: string): MetricDto[] {
  if (directionId) {
    return all<MetricRow>(db, 'SELECT * FROM metrics WHERE direction_id = ? ORDER BY sort_order, id', [directionId]).map(
      mapMetric,
    );
  }
  return all<MetricRow>(db, 'SELECT * FROM metrics ORDER BY sort_order, id').map(mapMetric);
}

export function getMetric(db: Db, id: string): MetricDto | undefined {
  const row = get<MetricRow>(db, 'SELECT * FROM metrics WHERE id = ?', [id]);
  return row ? mapMetric(row) : undefined;
}

export function mapExercise(row: ExerciseRow): ExerciseDto {
  return {
    id: row.id,
    directionId: row.direction_id,
    directionSlug: row.direction_slug,
    directionName: row.direction_name,
    directionColor: row.direction_color,
    secondary: row.secondary,
    name: row.name,
    protocol: row.protocol,
    durationMin: row.duration_min,
    frequency: row.frequency,
    difficulty: row.difficulty,
    evidenceProvisional: row.evidence_provisional,
    doseEvidence: row.dose_evidence,
    sourceCandidate: row.source_candidate,
    target: row.target,
    metric: row.metric,
    safety: row.safety,
    sourceUids: parseJson<string[]>(row.source_uids_json, []),
    gradeStatus: row.grade_status,
    evidenceSupportScope: row.evidence_support_scope,
    evidenceLimitation: row.evidence_limitation,
    origin: row.origin,
    version: row.version,
    isPlatformPractice: row.origin.startsWith('platform:'),
    sortOrder: row.sort_order,
  };
}

const EXERCISE_SELECT = `SELECT e.*, d.slug AS direction_slug, d.name_ru AS direction_name, d.color AS direction_color
  FROM exercises e JOIN directions d ON d.id = e.direction_id`;

export function listExercises(
  db: Db,
  filters: { directionId?: string; query?: string; platformOnly?: boolean; importedOnly?: boolean } = {},
): ExerciseDto[] {
  const where = ['e.is_active = 1'];
  const params: Array<string | number> = [];
  if (filters.directionId) {
    where.push('e.direction_id = ?');
    params.push(filters.directionId);
  }
  if (filters.query) {
    where.push('(LOWER(e.name) LIKE ? OR LOWER(e.protocol) LIKE ? OR LOWER(COALESCE(e.target, \'\')) LIKE ?)');
    const query = `%${filters.query.toLowerCase()}%`;
    params.push(query, query, query);
  }
  if (filters.platformOnly) where.push("e.origin LIKE 'platform:%'");
  if (filters.importedOnly) where.push("e.origin LIKE 'repo:%'");
  return all<ExerciseRow>(
    db,
    `${EXERCISE_SELECT} WHERE ${where.join(' AND ')} ORDER BY d.sort_order, e.sort_order, e.name`,
    params,
  ).map(mapExercise);
}

export function getExercise(db: Db, id: string): ExerciseDto | undefined {
  const row = get<ExerciseRow>(db, `${EXERCISE_SELECT} WHERE e.id = ?`, [id]);
  return row ? mapExercise(row) : undefined;
}

export function mapChallenge(row: ChallengeRow): ChallengeDto {
  return {
    id: row.id,
    directionId: row.direction_id,
    directionName: row.direction_name,
    directionColor: row.direction_color,
    title: row.title,
    description: row.description,
    goal: row.goal,
    level: row.level,
    conditions: row.conditions,
    durationDays: row.duration_days,
    criteria: parseJson<string[]>(row.criteria_json, []),
    restrictions: row.restrictions,
    verification: row.verification,
    safety: row.safety,
    sourceFile: row.source_file,
    origin: row.origin,
  };
}

export function listChallenges(db: Db, directionId?: string): ChallengeDto[] {
  const where = directionId ? 'WHERE c.direction_id = ?' : '';
  const params = directionId ? [directionId] : [];
  return all<ChallengeRow>(
    db,
    `SELECT c.*, d.name_ru AS direction_name, d.color AS direction_color
     FROM challenges c JOIN directions d ON d.id = c.direction_id ${where}
     ORDER BY d.sort_order, c.id`,
    params,
  ).map(mapChallenge);
}

export function getChallenge(db: Db, id: string): ChallengeDto | undefined {
  const row = get<ChallengeRow>(
    db,
    `SELECT c.*, d.name_ru AS direction_name, d.color AS direction_color
     FROM challenges c JOIN directions d ON d.id = c.direction_id WHERE c.id = ?`,
    [id],
  );
  return row ? mapChallenge(row) : undefined;
}

export function listResearchSources(db: Db): Array<Record<string, unknown>> {
  return all(db, 'SELECT * FROM research_sources ORDER BY id');
}

export function listResearchHypotheses(db: Db): Array<Record<string, unknown>> {
  return all(db, 'SELECT * FROM research_hypotheses ORDER BY id');
}

export function listSkills(db: Db, directionId?: string) {
  const where = directionId ? 'WHERE s.direction_id = ?' : '';
  const params = directionId ? [directionId] : [];
  return all<{
    id: string;
    direction_id: string;
    name: string;
    description: string | null;
    source: string | null;
    direction_name: string;
    direction_color: string;
    exercise_count: number;
  }>(
    db,
    `SELECT s.id, s.direction_id, s.name, s.description, s.source,
       d.name_ru AS direction_name, d.color AS direction_color, COUNT(e.id) AS exercise_count
     FROM skills s
     JOIN directions d ON d.id = s.direction_id
     LEFT JOIN exercises e ON e.direction_id = s.direction_id AND e.target = s.name AND e.is_active = 1
     ${where}
     GROUP BY s.id
     ORDER BY d.sort_order, s.name`,
    params,
  ).map((row) => ({
    id: row.id,
    directionId: row.direction_id,
    directionName: row.direction_name,
    directionColor: row.direction_color,
    name: row.name,
    description: row.description,
    source: row.source,
    exerciseCount: row.exercise_count,
  }));
}

export function getExerciseVersion(db: Db, exerciseId: string, version = 1): Record<string, unknown> | undefined {
  const row = get<{ snapshot_json: string; source_file: string | null; created_at: string }>(
    db,
    'SELECT snapshot_json, source_file, created_at FROM exercise_versions WHERE exercise_id = ? AND version = ?',
    [exerciseId, version],
  );
  if (!row) return undefined;
  return {
    snapshot: parseJson<Record<string, unknown>>(row.snapshot_json, {}),
    sourceFile: row.source_file,
    createdAt: row.created_at,
  };
}
