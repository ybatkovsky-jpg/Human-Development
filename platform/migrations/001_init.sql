CREATE TABLE users (
  id TEXT PRIMARY KEY,
  telegram_user_id INTEGER UNIQUE,
  telegram_chat_id INTEGER,
  dev_auth_key TEXT UNIQUE,
  username TEXT,
  first_name TEXT,
  last_name TEXT,
  language_code TEXT NOT NULL DEFAULT 'ru',
  created_at TEXT NOT NULL,
  last_login_at TEXT
);

CREATE TABLE profiles (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  display_name TEXT,
  timezone TEXT NOT NULL DEFAULT 'UTC',
  daily_minutes INTEGER NOT NULL DEFAULT 60 CHECK (daily_minutes BETWEEN 15 AND 240),
  theme TEXT NOT NULL DEFAULT 'system' CHECK (theme IN ('light', 'dark', 'system')),
  onboarding_completed_at TEXT,
  consents_json TEXT NOT NULL DEFAULT '{}',
  constraints_json TEXT NOT NULL DEFAULT '{}',
  interests_json TEXT NOT NULL DEFAULT '[]',
  notification_prefs_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE directions (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name_ru TEXT NOT NULL,
  description TEXT NOT NULL,
  color TEXT NOT NULL,
  icon TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active'
);

CREATE TABLE direction_profiles (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  direction_id TEXT NOT NULL REFERENCES directions(id) ON DELETE CASCADE,
  priority INTEGER NOT NULL DEFAULT 0 CHECK (priority BETWEEN 0 AND 3),
  self_rating INTEGER CHECK (self_rating IS NULL OR self_rating BETWEEN 0 AND 10),
  self_goal TEXT,
  notes TEXT,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (user_id, direction_id)
);

CREATE TABLE goals (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  direction_id TEXT REFERENCES directions(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  description TEXT,
  target_value REAL,
  unit TEXT,
  target_date TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'paused', 'archived')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  completed_at TEXT
);

CREATE TABLE metrics (
  id TEXT PRIMARY KEY,
  direction_id TEXT REFERENCES directions(id) ON DELETE SET NULL,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  unit TEXT NOT NULL,
  frequency TEXT NOT NULL,
  protocol TEXT NOT NULL,
  source TEXT,
  evidence_grade TEXT,
  status TEXT NOT NULL,
  origin TEXT NOT NULL,
  is_validated INTEGER NOT NULL DEFAULT 0 CHECK (is_validated IN (0, 1)),
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE research_sources (
  id TEXT PRIMARY KEY,
  title TEXT,
  authors TEXT,
  year INTEGER,
  url TEXT,
  evidence_grade TEXT,
  status TEXT,
  notes TEXT,
  source_file TEXT
);

CREATE TABLE research_hypotheses (
  id TEXT PRIMARY KEY,
  claim TEXT NOT NULL,
  grade TEXT,
  source_ids TEXT,
  status TEXT,
  limitation TEXT,
  source_file TEXT
);

CREATE TABLE skills (
  id TEXT PRIMARY KEY,
  direction_id TEXT NOT NULL REFERENCES directions(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  source TEXT,
  UNIQUE(direction_id, name)
);

CREATE TABLE exercises (
  id TEXT PRIMARY KEY,
  direction_id TEXT NOT NULL REFERENCES directions(id) ON DELETE RESTRICT,
  secondary TEXT,
  name TEXT NOT NULL,
  protocol TEXT NOT NULL,
  duration_min INTEGER NOT NULL CHECK (duration_min BETWEEN 1 AND 240),
  frequency TEXT,
  difficulty TEXT,
  evidence_provisional TEXT,
  dose_evidence TEXT NOT NULL DEFAULT 'D',
  source_candidate TEXT,
  target TEXT,
  metric TEXT,
  safety TEXT,
  source_uids_json TEXT NOT NULL DEFAULT '[]',
  grade_status TEXT NOT NULL,
  evidence_support_scope TEXT,
  evidence_limitation TEXT,
  origin TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE exercise_versions (
  id TEXT PRIMARY KEY,
  exercise_id TEXT NOT NULL REFERENCES exercises(id) ON DELETE CASCADE,
  version INTEGER NOT NULL,
  snapshot_json TEXT NOT NULL,
  source_file TEXT,
  created_at TEXT NOT NULL,
  UNIQUE(exercise_id, version)
);

CREATE TABLE measurements (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  metric_id TEXT NOT NULL REFERENCES metrics(id) ON DELETE RESTRICT,
  value REAL,
  value_text TEXT,
  measured_at TEXT NOT NULL,
  note TEXT,
  source TEXT NOT NULL DEFAULT 'manual',
  created_at TEXT NOT NULL,
  CHECK (value IS NOT NULL OR value_text IS NOT NULL)
);

CREATE TABLE programs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'archived')),
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  active_version_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE program_versions (
  id TEXT PRIMARY KEY,
  program_id TEXT NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
  version INTEGER NOT NULL,
  content_json TEXT NOT NULL,
  rationale TEXT,
  created_by TEXT NOT NULL DEFAULT 'system',
  change_reason TEXT,
  effective_from TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE(program_id, version)
);

CREATE TABLE tasks (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  program_version_id TEXT REFERENCES program_versions(id) ON DELETE SET NULL,
  direction_id TEXT NOT NULL REFERENCES directions(id) ON DELETE RESTRICT,
  exercise_id TEXT REFERENCES exercises(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  instructions TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('daily', 'periodic', 'one_off', 'extra', 'complex', 'project')),
  duration_min INTEGER NOT NULL CHECK (duration_min BETWEEN 1 AND 360),
  weekday INTEGER CHECK (weekday IS NULL OR weekday BETWEEN 0 AND 6),
  week_index INTEGER NOT NULL DEFAULT 0 CHECK (week_index BETWEEN 0 AND 120),
  item_key TEXT,
  checklist_json TEXT NOT NULL DEFAULT '[]',
  metadata_json TEXT NOT NULL DEFAULT '{}',
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
  created_at TEXT NOT NULL
);

CREATE TABLE task_instances (
  id TEXT PRIMARY KEY,
  task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  due_date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'completed', 'partial', 'skipped', 'cancelled')),
  progress INTEGER NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
  dedupe_key TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  completed_at TEXT
);

CREATE TABLE task_results (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  task_instance_id TEXT NOT NULL REFERENCES task_instances(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('completed', 'partial', 'skipped')),
  note TEXT,
  completed_minutes INTEGER,
  perceived_effort INTEGER CHECK (perceived_effort IS NULL OR perceived_effort BETWEEN 0 AND 10),
  difficulty INTEGER CHECK (difficulty IS NULL OR difficulty BETWEEN 0 AND 10),
  checklist_json TEXT NOT NULL DEFAULT '[]',
  value REAL,
  value_text TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE challenges (
  id TEXT PRIMARY KEY,
  direction_id TEXT NOT NULL REFERENCES directions(id) ON DELETE RESTRICT,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  goal TEXT NOT NULL,
  level TEXT NOT NULL,
  conditions TEXT NOT NULL,
  duration_days INTEGER NOT NULL CHECK (duration_days BETWEEN 1 AND 365),
  criteria_json TEXT NOT NULL,
  restrictions TEXT NOT NULL,
  verification TEXT NOT NULL,
  safety TEXT NOT NULL,
  source_file TEXT,
  origin TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE challenge_attempts (
  id TEXT PRIMARY KEY,
  challenge_id TEXT NOT NULL REFERENCES challenges(id) ON DELETE RESTRICT,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'partial', 'abandoned')),
  started_at TEXT NOT NULL,
  due_date TEXT NOT NULL,
  completed_at TEXT,
  reflection TEXT,
  criteria_json TEXT NOT NULL,
  self_check_json TEXT NOT NULL DEFAULT '[]',
  passed INTEGER CHECK (passed IS NULL OR passed IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE recommendations (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  explanation TEXT NOT NULL,
  action_json TEXT NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'dismissed', 'expired')),
  source TEXT NOT NULL DEFAULT 'adaptation',
  dedupe_key TEXT NOT NULL,
  created_at TEXT NOT NULL,
  decided_at TEXT,
  UNIQUE(user_id, dedupe_key)
);

CREATE TABLE notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  link TEXT,
  dedupe_key TEXT NOT NULL,
  read_status TEXT NOT NULL DEFAULT 'unread' CHECK (read_status IN ('unread', 'read')),
  delivery_status TEXT NOT NULL DEFAULT 'pending' CHECK (delivery_status IN ('pending', 'sending', 'sent', 'failed', 'skipped')),
  attempts INTEGER NOT NULL DEFAULT 0,
  telegram_message_id INTEGER,
  sent_at TEXT,
  last_error TEXT,
  created_at TEXT NOT NULL,
  read_at TEXT,
  UNIQUE(user_id, dedupe_key)
);

CREATE TABLE ai_interactions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider TEXT NOT NULL,
  model TEXT NOT NULL,
  kind TEXT NOT NULL,
  prompt_excerpt TEXT,
  response_excerpt TEXT,
  duration_ms INTEGER,
  status TEXT NOT NULL,
  error TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE audit_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  resource_type TEXT,
  resource_id TEXT,
  metadata_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL
);

CREATE TABLE telegram_updates (
  update_id INTEGER PRIMARY KEY,
  processed_at TEXT NOT NULL,
  result TEXT
);

CREATE INDEX idx_users_telegram ON users(telegram_user_id);
CREATE INDEX idx_measurements_user_metric_date ON measurements(user_id, metric_id, measured_at);
CREATE INDEX idx_measurements_user_date ON measurements(user_id, measured_at);
CREATE INDEX idx_goals_user_status ON goals(user_id, status);
CREATE INDEX idx_tasks_version_weekday ON tasks(program_version_id, weekday, active);
CREATE INDEX idx_tasks_version_week ON tasks(program_version_id, week_index, weekday, active);
CREATE INDEX idx_instances_user_date_status ON task_instances(user_id, due_date, status);
CREATE INDEX idx_instances_task_date ON task_instances(task_id, due_date);
CREATE INDEX idx_results_instance ON task_results(task_instance_id, created_at);
CREATE INDEX idx_attempts_user_status ON challenge_attempts(user_id, status);
CREATE INDEX idx_recommendations_user_status ON recommendations(user_id, status);
CREATE INDEX idx_notifications_user_read ON notifications(user_id, read_status);
CREATE INDEX idx_notifications_delivery ON notifications(delivery_status, created_at);
CREATE INDEX idx_ai_user_date ON ai_interactions(user_id, created_at);
CREATE INDEX idx_audit_user_date ON audit_logs(user_id, created_at);
CREATE UNIQUE INDEX idx_one_active_program_per_user ON programs(user_id) WHERE status = 'active';
