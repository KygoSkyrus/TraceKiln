-- Migration 001: enums and users
CREATE TYPE user_role AS ENUM ('admin', 'test-lead', 'tester', 'read-only');

CREATE TABLE users (
  id BIGSERIAL PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(255) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role user_role NOT NULL DEFAULT 'tester',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX users_email_lower_unique ON users (LOWER(email));
CREATE INDEX users_role_idx ON users (role);

-- ==== DOWN ====
DROP TABLE IF EXISTS users;
DROP TYPE IF EXISTS user_role;
