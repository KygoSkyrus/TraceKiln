-- Migration 002: projects and membership
CREATE TYPE project_status AS ENUM ('active', 'on_hold', 'archived');

CREATE TABLE projects (
  id BIGSERIAL PRIMARY KEY,
  name VARCHAR(160) NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  version VARCHAR(40) NOT NULL DEFAULT '1.0.0',
  status project_status NOT NULL DEFAULT 'active',
  created_by BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX projects_status_idx ON projects (status);
CREATE INDEX projects_created_by_idx ON projects (created_by);

CREATE TABLE project_members (
  project_id BIGINT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (project_id, user_id)
);

CREATE INDEX project_members_user_idx ON project_members (user_id);

-- ==== DOWN ====
DROP TABLE IF EXISTS project_members;
DROP TABLE IF EXISTS projects;
DROP TYPE IF EXISTS project_status;
