-- Migration 004: suites and suite membership
CREATE TABLE test_suites (
  id BIGSERIAL PRIMARY KEY,
  project_id BIGINT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  name VARCHAR(160) NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  created_by BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX test_suites_project_idx ON test_suites (project_id);

CREATE TABLE test_suite_cases (
  suite_id BIGINT NOT NULL REFERENCES test_suites(id) ON DELETE CASCADE,
  test_case_id BIGINT NOT NULL REFERENCES test_cases(id) ON DELETE CASCADE,
  position INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (suite_id, test_case_id)
);

CREATE INDEX test_suite_cases_case_idx ON test_suite_cases (test_case_id);
CREATE INDEX test_suite_cases_position_idx ON test_suite_cases (suite_id, position);

-- ==== DOWN ====
DROP TABLE IF EXISTS test_suite_cases;
DROP TABLE IF EXISTS test_suites;
