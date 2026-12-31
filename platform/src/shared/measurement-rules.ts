// Technical data-quality bounds for the 39 catalog metrics. These are input
// validation rules for scales and units, not medically validated thresholds.
// Text-only metrics have no numeric scale and must not accept a number that
// could later be mistaken for a measured value.
export interface MetricNumericRange {
  min: number;
  max: number;
}

export const METRIC_NUMERIC_RANGES: Record<string, MetricNumericRange> = {
  P01: { min: 0, max: 10000 },
  P02: { min: 0, max: 100000 },
  P03: { min: 0, max: 3600 },
  P04: { min: 0, max: 1000 },
  P05: { min: 1, max: 1000 },
  P06: { min: 1, max: 500 },
  P07: { min: 20, max: 300 },
  P08: { min: 0, max: 10080 },
  I01: { min: 0, max: 100 },
  I02: { min: 0, max: 10080 },
  I03: { min: 0, max: 100 },
  I04: { min: 0, max: 4 },
  I05: { min: 0, max: 1440 },
  I06: { min: 0, max: 100 },
  I08: { min: 0, max: 100 },
  S01: { min: 0, max: 40 },
  S02: { min: 1, max: 5 },
  S03: { min: 0, max: 8760 },
  S04: { min: 0, max: 100 },
  S05: { min: 0, max: 10 },
  M01: { min: 0, max: 100 },
  M02: { min: 0, max: 100 },
  X01: { min: 0, max: 100 },
  X02: { min: 0, max: 1440 },
  'SR-PHY': { min: 0, max: 10 },
  'SR-INT': { min: 0, max: 10 },
  'SR-PSY': { min: 0, max: 10 },
  'SR-MOR': { min: 0, max: 10 },
  'SR-SOC': { min: 0, max: 10 },
  'SR-CRE': { min: 0, max: 10 },
  'SR-PRA': { min: 0, max: 10 },
  'P-SLEEP-HOURS': { min: 0, max: 24 },
  'P-SLEEP-QUALITY': { min: 0, max: 10 },
};

export const TEXT_ONLY_METRICS: ReadonlySet<string> = new Set([
  'I07',
  'M03',
  'M04',
  'M05',
  'X03',
  'X04',
]);

export function metricNumericRange(metricId: string): MetricNumericRange | null {
  return METRIC_NUMERIC_RANGES[metricId] ?? null;
}

export function isTextOnlyMetric(metricId: string): boolean {
  return TEXT_ONLY_METRICS.has(metricId) || !(metricId in METRIC_NUMERIC_RANGES);
}
