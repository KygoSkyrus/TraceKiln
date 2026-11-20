-- Migration 003: test cases and steps
CREATE TYPE priority AS ENUM ('low', 'medium', 'high', 'critical');
CREATE TYPE test_type AS ENUM ('functional', 'integration', 'regression', 'smoke', 'ui', 'api');

CREATE TABLE test_cases (
  id BIGSERIAL PRIMARY KEY,
  project_id BIGINT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  title VARCHAR(200) NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  priority priority NOT NULL DEFAULT 'medium',
  type test_type NOT NULL DEFAULT 'functional',
  preconditions TEXT NOT NULL DEFAULT '',
  postconditions TEXT NOT NULL DEFAULT '',
  tags TEXT[] NOT NULL DEFAULT '{}',
  created_by BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX test_cases_project_idx ON test_cases (project_id);
CREATE INDEX test_cases_priority_idx ON test_cases (priority);
CREATE INDEX test_cases_type_idx ON test_cases (type);
CREATE INDEX test_cases_tags_gin ON test_cases USING GIN (tags);
CREATE INDEX test_cases_search_gin ON test_cases
  USING GIN (to_tsvector('english', title || ' ' || description));

CREATE TABLE test_steps (
  id BIGSERIAL PRIMARY KEY,
  test_case_id BIGINT NOT NULL REFERENCES test_cases(id) ON DELETE CASCADE,
  step_number INTEGER NOT NULL CHECK (step_number > 0),
  action TEXT NOT NULL,
  expected_result TEXT NOT NULL,
  CONSTRAINT test_steps_case_number_unique UNIQUE (test_case_id, step_number)
);

CREATE INDEX test_steps_case_idx ON test_steps (test_case_id);

-- ==== DOWN ====
DROP TABLE IF EXISTS test_steps;
DROP TABLE IF EXISTS test_cases;
DROP TYPE IF EXISTS test_type;
DROP TYPE IF EXISTS priority;
