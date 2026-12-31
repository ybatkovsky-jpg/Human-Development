// Separate platform self-report metrics. The imported X03 mixes hours and a
// 0–10 quality judgement, so it must not be interpreted as hours.
export const SLEEP_DURATION_METRIC_ID = 'P-SLEEP-HOURS';
export const SLEEP_QUALITY_METRIC_ID = 'P-SLEEP-QUALITY';
export const LEGACY_MIXED_SLEEP_METRIC_ID = 'X03';
