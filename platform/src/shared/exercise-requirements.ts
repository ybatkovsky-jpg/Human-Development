// Operational safety metadata for automatic assignment. This is intentionally
// separate from the research catalog classification and evidence grade.
export interface ExerciseRequirements {
  physicalLoad: boolean;
  equipmentRequired: boolean;
  outdoorRequired: boolean;
  requiresOtherPerson: boolean;
  publicExposure: boolean;
  psychologicalSensitivity: boolean;
}

export const EXERCISE_REQUIREMENTS: Readonly<Record<string, ExerciseRequirements>> = {
  'PHY-001': { physicalLoad: true, equipmentRequired: false, outdoorRequired: true, requiresOtherPerson: false, publicExposure: false, psychologicalSensitivity: false },
  'PHY-002': { physicalLoad: true, equipmentRequired: true, outdoorRequired: true, requiresOtherPerson: false, publicExposure: false, psychologicalSensitivity: false },
  'PHY-003': { physicalLoad: true, equipmentRequired: false, outdoorRequired: false, requiresOtherPerson: false, publicExposure: false, psychologicalSensitivity: false },
  'PHY-004': { physicalLoad: true, equipmentRequired: true, outdoorRequired: false, requiresOtherPerson: false, publicExposure: false, psychologicalSensitivity: false },
  'PHY-005': { physicalLoad: true, equipmentRequired: false, outdoorRequired: false, requiresOtherPerson: false, publicExposure: false, psychologicalSensitivity: false },
  'PHY-006': { physicalLoad: true, equipmentRequired: true, outdoorRequired: false, requiresOtherPerson: false, publicExposure: false, psychologicalSensitivity: false },
  'PHY-007': { physicalLoad: true, equipmentRequired: true, outdoorRequired: false, requiresOtherPerson: false, publicExposure: false, psychologicalSensitivity: false },
  'PHY-008': { physicalLoad: true, equipmentRequired: false, outdoorRequired: false, requiresOtherPerson: false, publicExposure: false, psychologicalSensitivity: false },
  'PHY-009': { physicalLoad: true, equipmentRequired: false, outdoorRequired: false, requiresOtherPerson: false, publicExposure: false, psychologicalSensitivity: false },
  'PHY-010': { physicalLoad: true, equipmentRequired: true, outdoorRequired: true, requiresOtherPerson: false, publicExposure: false, psychologicalSensitivity: false },

  'INT-001': { physicalLoad: false, equipmentRequired: false, outdoorRequired: false, requiresOtherPerson: false, publicExposure: false, psychologicalSensitivity: false },
  'INT-002': { physicalLoad: false, equipmentRequired: false, outdoorRequired: false, requiresOtherPerson: false, publicExposure: false, psychologicalSensitivity: false },
  'INT-003': { physicalLoad: false, equipmentRequired: false, outdoorRequired: false, requiresOtherPerson: false, publicExposure: false, psychologicalSensitivity: false },
  'INT-004': { physicalLoad: false, equipmentRequired: false, outdoorRequired: false, requiresOtherPerson: false, publicExposure: false, psychologicalSensitivity: false },
  'INT-005': { physicalLoad: false, equipmentRequired: false, outdoorRequired: false, requiresOtherPerson: false, publicExposure: false, psychologicalSensitivity: false },
  'INT-006': { physicalLoad: false, equipmentRequired: false, outdoorRequired: false, requiresOtherPerson: false, publicExposure: false, psychologicalSensitivity: false },
  'INT-007': { physicalLoad: false, equipmentRequired: false, outdoorRequired: false, requiresOtherPerson: false, publicExposure: false, psychologicalSensitivity: false },
  'INT-008': { physicalLoad: false, equipmentRequired: true, outdoorRequired: false, requiresOtherPerson: false, publicExposure: false, psychologicalSensitivity: false },
  'INT-009': { physicalLoad: false, equipmentRequired: true, outdoorRequired: false, requiresOtherPerson: false, publicExposure: false, psychologicalSensitivity: false },
  'INT-010': { physicalLoad: false, equipmentRequired: true, outdoorRequired: false, requiresOtherPerson: false, publicExposure: false, psychologicalSensitivity: false },

  'PSY-001': { physicalLoad: false, equipmentRequired: false, outdoorRequired: false, requiresOtherPerson: false, publicExposure: false, psychologicalSensitivity: true },
  'PSY-002': { physicalLoad: false, equipmentRequired: false, outdoorRequired: false, requiresOtherPerson: false, publicExposure: false, psychologicalSensitivity: true },
  'PSY-003': { physicalLoad: false, equipmentRequired: false, outdoorRequired: false, requiresOtherPerson: false, publicExposure: false, psychologicalSensitivity: true },
  'PSY-004': { physicalLoad: false, equipmentRequired: false, outdoorRequired: false, requiresOtherPerson: false, publicExposure: false, psychologicalSensitivity: true },
  'PSY-005': { physicalLoad: false, equipmentRequired: false, outdoorRequired: false, requiresOtherPerson: false, publicExposure: false, psychologicalSensitivity: true },
  'PSY-006': { physicalLoad: false, equipmentRequired: false, outdoorRequired: false, requiresOtherPerson: true, publicExposure: true, psychologicalSensitivity: true },
  'PSY-007': { physicalLoad: false, equipmentRequired: true, outdoorRequired: false, requiresOtherPerson: false, publicExposure: false, psychologicalSensitivity: true },
  'PSY-008': { physicalLoad: false, equipmentRequired: false, outdoorRequired: false, requiresOtherPerson: false, publicExposure: false, psychologicalSensitivity: true },
  'PSY-009': { physicalLoad: false, equipmentRequired: false, outdoorRequired: false, requiresOtherPerson: false, publicExposure: false, psychologicalSensitivity: true },
  'PSY-010': { physicalLoad: false, equipmentRequired: false, outdoorRequired: false, requiresOtherPerson: false, publicExposure: false, psychologicalSensitivity: true },

  'MOR-001': { physicalLoad: false, equipmentRequired: false, outdoorRequired: false, requiresOtherPerson: false, publicExposure: false, psychologicalSensitivity: true },
  'MOR-002': { physicalLoad: false, equipmentRequired: false, outdoorRequired: false, requiresOtherPerson: true, publicExposure: false, psychologicalSensitivity: true },
  'MOR-003': { physicalLoad: false, equipmentRequired: false, outdoorRequired: false, requiresOtherPerson: false, publicExposure: false, psychologicalSensitivity: true },
  'MOR-004': { physicalLoad: false, equipmentRequired: false, outdoorRequired: false, requiresOtherPerson: true, publicExposure: false, psychologicalSensitivity: true },
  'MOR-005': { physicalLoad: false, equipmentRequired: false, outdoorRequired: false, requiresOtherPerson: true, publicExposure: false, psychologicalSensitivity: true },
  'MOR-006': { physicalLoad: false, equipmentRequired: false, outdoorRequired: false, requiresOtherPerson: true, publicExposure: false, psychologicalSensitivity: true },
  'MOR-007': { physicalLoad: false, equipmentRequired: false, outdoorRequired: false, requiresOtherPerson: false, publicExposure: false, psychologicalSensitivity: true },
  'MOR-008': { physicalLoad: false, equipmentRequired: false, outdoorRequired: false, requiresOtherPerson: true, publicExposure: false, psychologicalSensitivity: true },
  'MOR-009': { physicalLoad: true, equipmentRequired: false, outdoorRequired: false, requiresOtherPerson: true, publicExposure: false, psychologicalSensitivity: true },
  'MOR-010': { physicalLoad: false, equipmentRequired: false, outdoorRequired: false, requiresOtherPerson: true, publicExposure: false, psychologicalSensitivity: true },

  'SOC-001': { physicalLoad: false, equipmentRequired: false, outdoorRequired: false, requiresOtherPerson: true, publicExposure: false, psychologicalSensitivity: true },
  'SOC-002': { physicalLoad: false, equipmentRequired: false, outdoorRequired: false, requiresOtherPerson: true, publicExposure: false, psychologicalSensitivity: true },
  'SOC-003': { physicalLoad: false, equipmentRequired: false, outdoorRequired: false, requiresOtherPerson: true, publicExposure: false, psychologicalSensitivity: true },
  'SOC-004': { physicalLoad: false, equipmentRequired: false, outdoorRequired: false, requiresOtherPerson: true, publicExposure: false, psychologicalSensitivity: true },
  'SOC-005': { physicalLoad: false, equipmentRequired: false, outdoorRequired: false, requiresOtherPerson: true, publicExposure: false, psychologicalSensitivity: true },
  'SOC-006': { physicalLoad: false, equipmentRequired: false, outdoorRequired: false, requiresOtherPerson: true, publicExposure: true, psychologicalSensitivity: true },

  'CRE-001': { physicalLoad: false, equipmentRequired: false, outdoorRequired: false, requiresOtherPerson: false, publicExposure: false, psychologicalSensitivity: false },
  'CRE-002': { physicalLoad: false, equipmentRequired: true, outdoorRequired: false, requiresOtherPerson: false, publicExposure: false, psychologicalSensitivity: false },
  'CRE-003': { physicalLoad: false, equipmentRequired: false, outdoorRequired: false, requiresOtherPerson: false, publicExposure: false, psychologicalSensitivity: false },
  'CRE-004': { physicalLoad: false, equipmentRequired: false, outdoorRequired: false, requiresOtherPerson: false, publicExposure: false, psychologicalSensitivity: false },
  'CRE-005': { physicalLoad: false, equipmentRequired: false, outdoorRequired: false, requiresOtherPerson: false, publicExposure: false, psychologicalSensitivity: true },
  'CRE-006': { physicalLoad: false, equipmentRequired: false, outdoorRequired: false, requiresOtherPerson: true, publicExposure: true, psychologicalSensitivity: true },

  'PRA-001': { physicalLoad: false, equipmentRequired: false, outdoorRequired: false, requiresOtherPerson: false, publicExposure: false, psychologicalSensitivity: false },
  'PRA-002': { physicalLoad: false, equipmentRequired: false, outdoorRequired: false, requiresOtherPerson: false, publicExposure: false, psychologicalSensitivity: false },
  'PRA-003': { physicalLoad: false, equipmentRequired: false, outdoorRequired: false, requiresOtherPerson: false, publicExposure: false, psychologicalSensitivity: false },
  'PRA-004': { physicalLoad: false, equipmentRequired: false, outdoorRequired: false, requiresOtherPerson: false, publicExposure: false, psychologicalSensitivity: false },
  'PRA-005': { physicalLoad: false, equipmentRequired: false, outdoorRequired: false, requiresOtherPerson: true, publicExposure: false, psychologicalSensitivity: true },
  'PRA-006': { physicalLoad: false, equipmentRequired: true, outdoorRequired: false, requiresOtherPerson: false, publicExposure: false, psychologicalSensitivity: false },
};

export function getExerciseRequirements(exerciseId: string): ExerciseRequirements | null {
  return EXERCISE_REQUIREMENTS[exerciseId] ?? null;
}
