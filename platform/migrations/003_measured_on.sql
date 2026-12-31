-- Stable calendar-date representation for date-only measurements. The value is
-- a local YYYY-MM-DD date set only for inputs without a time component; timed
-- measurements keep measured_on NULL and are matched by exact measured_at.
-- Existing rows are intentionally not rewritten: they keep NULL and are matched
-- through their stored measured_at timestamps.
ALTER TABLE measurements ADD COLUMN measured_on TEXT;
CREATE INDEX IF NOT EXISTS idx_measurements_user_metric_day
  ON measurements (user_id, metric_id, measured_on);
