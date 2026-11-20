-- Migration 005: executions, history, attachments, comments, defects
CREATE TYPE execution_status AS ENUM ('pending', 'pass', 'fail', 'blocked', 'skipped');
CREATE TYPE defect_severity AS ENUM ('low', 'medium', 'high', 'critical');
CREATE TYPE defect_status AS ENUM ('open', 'in_progress', 'resolved', 'closed', 'reopened');

CREATE TABLE test_executions (
  id BIGSERIAL PRIMARY KEY,
  test_case_id BIGINT NOT NULL REFERENCES test_cases(id) ON DELETE CASCADE,
  project_id BIGINT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  suite_id BIGINT REFERENCES test_suites(id) ON DELETE SET NULL,
  run_id UUID,
  assigned_to BIGINT REFERENCES users(id) ON DELETE SET NULL,
  executed_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
  status execution_status NOT NULL DEFAULT 'pending',
  comment TEXT NOT NULL DEFAULT '',
  executed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX test_executions_case_idx ON test_executions (test_case_id);
CREATE INDEX test_executions_project_status_idx ON test_executions (project_id, status);
CREATE INDEX test_executions_assigned_idx ON test_executions (assigned_to);
CREATE INDEX test_executions_executed_at_idx ON test_executions (executed_at);
CREATE INDEX test_executions_run_idx ON test_executions (run_id);

CREATE TABLE execution_history (
  id BIGSERIAL PRIMARY KEY,
  execution_id BIGINT NOT NULL REFERENCES test_executions(id) ON DELETE CASCADE,
  changed_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
  old_status execution_status,
  new_status execution_status NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX execution_history_execution_idx ON execution_history (execution_id, changed_at DESC);

CREATE TABLE execution_attachments (
  id BIGSERIAL PRIMARY KEY,
  execution_id BIGINT NOT NULL REFERENCES test_executions(id) ON DELETE CASCADE,
  original_name VARCHAR(255) NOT NULL,
  stored_name VARCHAR(255) NOT NULL UNIQUE,
  mime_type VARCHAR(120) NOT NULL,
  size INTEGER NOT NULL,
  uploaded_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX execution_attachments_execution_idx ON execution_attachments (execution_id);

CREATE TABLE execution_comments (
  id BIGSERIAL PRIMARY KEY,
  execution_id BIGINT NOT NULL REFERENCES test_executions(id) ON DELETE CASCADE,
  user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX execution_comments_execution_idx ON execution_comments (execution_id, created_at);

CREATE TABLE defects (
  id BIGSERIAL PRIMARY KEY,
  project_id BIGINT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  execution_id BIGINT REFERENCES test_executions(id) ON DELETE SET NULL,
  test_case_id BIGINT REFERENCES test_cases(id) ON DELETE CASCADE,
  title VARCHAR(240) NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  severity defect_severity NOT NULL DEFAULT 'medium',
  status defect_status NOT NULL DEFAULT 'open',
  reported_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX defects_project_idx ON defects (project_id);
CREATE INDEX defects_test_case_idx ON defects (test_case_id);
CREATE INDEX defects_status_idx ON defects (status, severity);

-- ==== DOWN ====
DROP TABLE IF EXISTS defects;
DROP TABLE IF EXISTS execution_comments;
DROP TABLE IF EXISTS execution_attachments;
DROP TABLE IF EXISTS execution_history;
DROP TABLE IF EXISTS test_executions;
DROP TYPE IF EXISTS defect_status;
DROP TYPE IF EXISTS defect_severity;
DROP TYPE IF EXISTS execution_status;
