import type { NotificationPrefs, ThemeValue } from '../../shared/preferences';

export type Theme = ThemeValue;

export interface AppConfigResponse {
  appName: string;
  version: string;
  devAuthEnabled: boolean;
  privacyVersion: string;
  termsVersion: string;
  telegram: {
    botUsername: string | null;
    authConfigured: boolean;
    webhookConfigured: boolean;
  };
  ai: {
    provider: string;
    configured: boolean;
    model: string | null;
    error: string | null;
  };
  schedule: {
    minDailyMinutes: number;
    maxDailyMinutes: number;
    recommendedOptions: number[];
  };
}

export interface Direction {
  id: string;
  slug: string;
  name: string;
  description: string;
  color: string;
  icon: string;
  sortOrder: number;
}

export interface DirectionPersonal extends Direction {
  priority: number;
  selfRating: number | null;
  selfGoal?: string | null;
  activeGoals?: number;
  exerciseCount?: number;
  metricCount?: number;
  recentTaskStats?: TaskStatsByDirection | null;
}

export interface UserProfile {
  displayName: string | null;
  timezone: string;
  dailyMinutes: number;
  theme: Theme;
  onboardingCompletedAt: string | null;
  consents: Record<string, unknown>;
  constraints: Record<string, unknown>;
  interests: string[];
  notificationPrefs: NotificationPrefs;
}

export interface AuthUser {
  id: string;
  displayName: string;
  isDev: boolean;
  telegramUserId?: number | null;
}

export interface MeResponse {
  user: AuthUser;
  profile: UserProfile;
  directions: DirectionPersonal[];
  consents: { privacy: boolean; aiProcessing: boolean };
  onboardingRequired: boolean;
  telegram: { linked: boolean; botUsername: string | null; notificationsEnabled: boolean };
}

export interface AuthResponse {
  token: string;
  user: AuthUser & { telegramLinked?: boolean };
  onboardingRequired: boolean;
}

export interface Metric {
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

export interface MeasurementSeriesPoint {
  id: string;
  value: number | null;
  valueText: string | null;
  measuredAt: string;
  note: string | null;
  source: string;
}

export interface MetricDetail extends Metric {
  series?: MeasurementSeriesPoint[];
  latest?: MeasurementSeriesPoint | null;
}

export interface Measurement {
  id: string;
  metricId: string;
  value: number | null;
  valueText: string | null;
  measuredAt: string;
  note: string | null;
  source: string;
  createdAt?: string;
  metricName: string;
  metricUnit: string;
  metricFrequency?: string;
  directionId: string | null;
  metricOrigin?: string;
  metricStatus?: string;
  metricEvidenceGrade?: string | null;
  metricValidated?: boolean;
}

export interface Exercise {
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

export interface ExerciseVersionInfo {
  snapshot: Record<string, unknown>;
  sourceFile: string | null;
  createdAt: string;
}

export type TaskKind = 'daily' | 'periodic' | 'one_off' | 'extra' | 'complex' | 'project';
export type TaskStatus = 'scheduled' | 'completed' | 'partial' | 'skipped' | 'cancelled';

export interface TaskDirection {
  id: string;
  slug: string;
  name: string;
  color: string;
  icon: string;
}

export interface TaskExercise {
  id: string;
  name: string | null;
  protocol: string | null;
  safety: string | null;
  evidenceProvisional: string | null;
  doseEvidence: string | null;
  gradeStatus: string | null;
  evidenceLimitation: string | null;
  origin: string | null;
  target: string | null;
  metric: string | null;
  isPlatformPractice: boolean;
}

export interface TaskResult {
  id: string;
  status: string;
  note: string | null;
  completedMinutes: number | null;
  perceivedEffort: number | null;
  difficulty: number | null;
  checklist: Array<{ text: string; done: boolean }>;
  value: number | null;
  valueText: string | null;
  createdAt: string;
}

export interface Task {
  id: string;
  taskId: string;
  dueDate: string;
  status: TaskStatus;
  progress: number;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
  title: string;
  instructions: string;
  kind: TaskKind;
  durationMin: number;
  programVersionId: string | null;
  weekIndex: number;
  weekday: number | null;
  checklist: string[];
  metadata: Record<string, unknown>;
  direction: TaskDirection;
  exercise: TaskExercise | null;
  results: TaskResult[];
}

export interface TaskStatsByDirection {
  directionId: string;
  name: string;
  color: string;
  total: number;
  completed: number;
  partial: number;
  skipped: number;
  scheduled: number;
  evaluated: number;
  adherence: number;
}

export interface TaskStats {
  total: number;
  scheduled: number;
  completed: number;
  partial: number;
  skipped: number;
  cancelled: number;
  evaluated: number;
  adherence: number;
  plannedMinutes: number;
  completedPlannedMinutes: number;
  byDirection: TaskStatsByDirection[];
  byKind: Array<{ kind: string; total: number; completed: number; partial: number }>;
  weekly: Array<{
    weekStart: string;
    total: number;
    completed: number;
    partial: number;
    skipped: number;
    scheduled: number;
    evaluated: number;
    adherence: number;
  }>;
}

export interface Goal {
  id: string;
  directionId: string | null;
  title: string;
  description: string | null;
  targetValue: number | null;
  unit: string | null;
  targetDate: string | null;
  status: string;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
}

export interface Challenge {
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

export interface ChallengeAttempt {
  id: string;
  challengeId: string;
  status: 'active' | 'completed' | 'partial' | 'abandoned';
  startedAt: string;
  dueDate: string;
  completedAt: string | null;
  reflection: string | null;
  criteria: string[];
  selfCheck: boolean[];
  passed: boolean | null;
  challenge: {
    id: string;
    title: string;
    description: string;
    goal: string;
    level: string;
    conditions: string;
    restrictions: string;
    verification: string;
    safety: string;
  };
  direction: { id: string; name: string; color: string; slug: string };
}

export interface Recommendation {
  id: string;
  type: string;
  title: string;
  body: string;
  explanation: string;
  action: Record<string, unknown>;
  status: string;
  source: string;
  createdAt: string;
  decidedAt: string | null;
}

export interface Notification {
  id: string;
  type: string;
  title: string;
  body: string;
  link: string | null;
  readStatus: string;
  deliveryStatus: string;
  attempts: number;
  sentAt: string | null;
  createdAt: string;
  readAt: string | null;
}

export interface DashboardResponse {
  today: string;
  timezone: string;
  onboardingRequired: boolean;
  program: {
    id: string;
    title: string;
    startDate: string;
    endDate: string;
    version: number;
    effectiveFrom: string;
    budgetMinutes: number;
    priorities: string[];
  } | null;
  tasksToday: Task[];
  todaySummary: {
    total: number;
    scheduled: number;
    completed: number;
    partial: number;
    skipped: number;
    plannedMinutes: number;
  };
  weekly: TaskStats;
  directions: DirectionPersonal[];
  goalsSummary: { total: number; active: number; completed: number; paused: number; archived: number };
  recommendation: Recommendation | null;
  notifications: { unread: number };
  recentMeasurements: Measurement[];
  aiConfigured: boolean;
}

export interface ProgramItem {
  exerciseId: string;
  minutes: number;
  kind: TaskKind;
  reason: 'focus' | 'priority';
  paused?: boolean;
}

export interface ProgramDay {
  weekday: number;
  focusDirectionId: string;
  items: ProgramItem[];
  totalMinutes: number;
  plannedTotalMinutes?: number;
  pausedMinutes?: number;
  date?: string;
  version?: number;
  effectiveVersionId?: string;
}

export interface ProgramResponse {
  program: {
    id: string;
    title: string;
    status: string;
    startDate: string;
    endDate: string;
    today: string;
    viewDate?: string;
    activeVersionId: string;
    version: number;
    effectiveFrom: string;
    changeReason: string | null;
  } | null;
  pendingVersion?: {
    id: string;
    version: number;
    effectiveFrom: string;
    changeReason: string | null;
    createdAt: string;
    budgetMinutes?: number;
  } | null;
  currentWeekIndex?: number;
  currentWeek?: { weekIndex: number; days: ProgramDay[] };
  budgetMinutes?: number;
  plannedBudgetMinutes?: number;
  priorities?: string[];
  notes?: string[];
  limitations?: string[];
  excludedExerciseIds?: string[];
  blockedDirections?: Array<{ directionId: string; reason: string }>;
  versionHistory?: Array<{ version: number; effectiveFrom: string; changeReason: string | null; createdAt: string }>;
}

export interface DirectionDetailResponse {
  direction: Direction;
  directionProfile: { priority: number; selfRating: number | null; selfGoal: string | null; notes: string | null };
  selfRating: SelfRatingItem | null;
  exercises: Exercise[];
  metrics: MetricDetail[];
  goals: Goal[];
  challenges: Challenge[];
  recentTaskStats: TaskStatsByDirection | null;
  researchNote: string;
}

export interface SelfRatingItem {
  directionId: string;
  directionName: string;
  color: string;
  metricId: string | null;
  firstValue: number | null;
  latestValue: number | null;
  absoluteChange: number | null;
  points: Array<{ value: number | null; measuredAt: string }>;
  note: string;
}

export interface AnalyticsOverview {
  days: number;
  from: string;
  to: string;
  timezone: string;
  taskStats: TaskStats;
  selfRatings: SelfRatingItem[];
  sleep: { average: number | null; points: MeasurementSeriesPoint[]; metricId: string; note: string };
  fatigue: { average: number | null; points: MeasurementSeriesPoint[]; metricId: string; note: string };
  latestMeasurements: Measurement[];
  goals: { total: number; active: number; completed: number; paused: number; archived: number };
  challenges: { total: number; active: number; completed: number; partial: number; abandoned: number; passed: number };
  notes: string[];
}

export interface PeriodReport {
  label: string;
  from: string;
  to: string;
  timezone: string;
  generatedAt: string;
  tasks: TaskStats;
  goals: { total: number; active: number; completed: number; paused: number; archived: number };
  challenges: { total: number; active: number; completed: number; partial: number; abandoned: number; passed: number };
  sleep: { average: number | null; points: number };
  fatigue: { average: number | null; points: number };
  adverseEvents: { count: number; note: string };
  notes: string[];
}

export interface AiStatus {
  provider: string;
  configured: boolean;
  model: string | null;
  error: string | null;
  hasConsent: boolean;
  kindOptions: string[];
  connection: {
    state: 'not_configured' | 'unverified' | 'api_available' | 'available' | 'error';
    checkedAt: string | null;
    error: string | null;
    apiReachable: boolean | null;
    modelVerified: boolean | null;
  };
  processingLocation: 'local' | 'external' | null;
  endpointHost: string | null;
  recipientKey: string | null;
  dataCategories: string[];
}

export interface AiChatResponse {
  answer: string;
  provider: string;
  model: string;
  kind: string;
  aiInteractionId: string;
  disclaimer: string;
  canRefuse: boolean;
}

export interface HistoryResponse {
  from: string;
  to: string;
  tasks: Task[];
  note: string;
}

export interface ExerciseDetailResponse {
  exercise: Exercise;
  version: ExerciseVersionInfo | null;
}
