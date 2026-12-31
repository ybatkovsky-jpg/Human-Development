import { getExerciseRequirements } from './exercise-requirements.js';

export const LIMITATION_CODES = [
  'none',
  'unclear_physical_safety',
  'physical_restriction',
  'acute_pain_or_illness',
  'mental_crisis',
  'no_social_contact',
  'no_public_exposure',
  'no_outdoor_or_equipment',
] as const;

export type LimitationCode = (typeof LIMITATION_CODES)[number];

export const LIMITATION_LABELS: Record<LimitationCode, string> = {
  none: 'Нет известных ограничений для обычных практик',
  unclear_physical_safety: 'Не уверен(а), можно ли мне физическую нагрузку',
  physical_restriction: 'Есть ограничение или запрет на физическую нагрузку',
  acute_pain_or_illness: 'Сейчас боль, острое заболевание или выраженное недомогание',
  mental_crisis: 'Сейчас тяжёлое психическое состояние или кризис',
  no_social_contact: 'Пока не готов(а) к контактам с другими людьми',
  no_public_exposure: 'Исключить публичные выступления и показ работ',
  no_outdoor_or_equipment: 'Нет доступа на улицу или к нужному оборудованию',
};

export const LIMITATION_HINTS: Partial<Record<LimitationCode, string>> = {
  unclear_physical_safety: 'Без ясного ответа практики с физической нагрузкой не назначаются автоматически — в любом направлении.',
  physical_restriction: 'Практики с физической нагрузкой не будут назначены автоматически — в любом направлении.',
  acute_pain_or_illness: 'Сначала восстановление и при необходимости консультация специалиста; практики с физической нагрузкой не назначаются.',
  mental_crisis: 'Психологически чувствительные практики, включая рефлексивные и социальные, не назначаются; приложение не заменяет кризисную помощь.',
  no_social_contact: 'Практики, требующие другого человека или публичности, не будут назначены.',
  no_public_exposure: 'Все практики с публичным выступлением или показом работы не будут назначены.',
  no_outdoor_or_equipment: 'Все практики, требующие улицы или оборудования, не будут назначены.',
};

export interface StoredConstraints {
  constraints?: string;
  opportunities?: string;
  limitations?: LimitationCode[];
  excludedExerciseIds?: string[];
}

const LIMITATION_SET = new Set<string>(LIMITATION_CODES);

export function normalizeLimitations(input: unknown): LimitationCode[] {
  if (!Array.isArray(input)) return [];
  const unique = [...new Set(input.filter((item): item is LimitationCode => typeof item === 'string' && LIMITATION_SET.has(item)))];
  if (unique.includes('none')) return unique.length === 1 ? ['none'] : unique.filter((item) => item !== 'none');
  return unique;
}

export function normalizeExcludedExerciseIds(input: unknown, max = 200): string[] {
  if (!Array.isArray(input)) return [];
  return [...new Set(input.filter((item): item is string => typeof item === 'string' && /^[A-Za-z0-9_-]{2,40}$/.test(item)))].slice(0, max);
}

export function readStoredConstraints(input: unknown): Required<StoredConstraints> {
  const value = input && typeof input === 'object' ? (input as Record<string, unknown>) : {};
  return {
    constraints: typeof value.constraints === 'string' ? value.constraints : '',
    opportunities: typeof value.opportunities === 'string' ? value.opportunities : '',
    limitations: normalizeLimitations(value.limitations),
    excludedExerciseIds: normalizeExcludedExerciseIds(value.excludedExerciseIds),
  };
}

export function limitationsExcludingDirection(limitations: readonly LimitationCode[]): Map<string, string> {
  const blocked = new Map<string, string>();
  if (limitations.some((item) => ['unclear_physical_safety', 'physical_restriction', 'acute_pain_or_illness'].includes(item))) {
    blocked.set('physical', 'Практики с физической нагрузкой не назначены автоматически из-за ограничений или неясного допуска.');
  }
  if (limitations.includes('mental_crisis')) {
    blocked.set('psychological', 'Психологически чувствительные практики приостановлены; это не замена помощи специалиста.');
  }
  if (limitations.includes('no_social_contact')) {
    blocked.set('social', 'Практики, требующие другого человека или публичности, исключены по вашему выбору.');
  }
  return blocked;
}

export function limitationExclusionReason(
  exercise: { id: string },
  limitations: readonly LimitationCode[],
  excludedExerciseIds: readonly string[],
): string | null {
  if (excludedExerciseIds.includes(exercise.id)) return 'Практика исключена вами в предварительном плане.';
  const requirements = getExerciseRequirements(exercise.id);
  if (!requirements) {
    return 'Для практики не заданы проверенные требования безопасности; автоматическое назначение недоступно.';
  }
  if (
    limitations.some((item) => ['unclear_physical_safety', 'physical_restriction', 'acute_pain_or_illness'].includes(item))
    && requirements.physicalLoad
  ) {
    return 'Практика требует физической нагрузки, которая не согласована с вашими ограничениями.';
  }
  if (limitations.includes('mental_crisis') && requirements.psychologicalSensitivity) {
    return 'Психологически чувствительная практика не назначается автоматически при текущем состоянии.';
  }
  if (limitations.includes('no_social_contact') && (requirements.requiresOtherPerson || requirements.publicExposure)) {
    return 'Практика требует контакта с другим человеком или публичности.';
  }
  if (limitations.includes('no_public_exposure') && requirements.publicExposure) {
    return 'Публичное выступление или показ работы исключены по вашему выбору.';
  }
  if (
    limitations.includes('no_outdoor_or_equipment')
    && (requirements.outdoorRequired || requirements.equipmentRequired)
  ) {
    return 'Практика требует улицы или недоступного оборудования.';
  }
  return null;
}

export function hasBlockingLimitations(limitations: readonly LimitationCode[]): boolean {
  return limitations.some((item) => item !== 'none');
}
