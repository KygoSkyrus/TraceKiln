# Database schema

The schema is created by five ordered SQL migrations in `backend/migrations/`;

- `001_users.sql` - roles and accounts
- `002_projects.sql` - projects and membership
- `003_test_cases.sql` - test cases and steps
- `004_suites.sql` - suites and suite membership
- `005_executions.sql` - executions, history, attachments, comments, defects

The runner also maintains `schema_migrations (name, applied_at)`.

`pg` type parsers convert `BIGINT`/`BIGSERIAL` (OID 20) and `NUMERIC` (OID 1700) to
JavaScript numbers. IDs and aggregate counts are far below
`Number.MAX_SAFE_INTEGER`.

## Entity relationship diagram

```mermaid
erDiagram
    users ||--o{ projects : "created_by"
    users ||--o{ project_members : "member"
    projects ||--o{ project_members : "has"
    projects ||--o{ test_cases : "contains"
    users ||--o{ test_cases : "created_by"
    test_cases ||--o{ test_steps : "has"
    projects ||--o{ test_suites : "contains"
    users ||--o{ test_suites : "created_by"
    test_suites ||--o{ test_suite_cases : "has"
    test_cases ||--o{ test_suite_cases : "belongs to"
    projects ||--o{ test_executions : "contains"
    test_cases ||--o{ test_executions : "executed as"
    test_suites ||--o{ test_executions : "run from"
    users ||--o{ test_executions : "assigned_to / executed_by"
    test_executions ||--o{ execution_history : "audited by"
    test_executions ||--o{ execution_attachments : "has"
    test_executions ||--o{ execution_comments : "has"
    projects ||--o{ defects : "contains"
    test_cases ||--o{ defects : "reported against"
    test_executions ||--o{ defects : "raised from"
    users ||--o{ defects : "reported_by"
```

## Enumerated types

| Type | Values |
|---|---|
| `user_role` | `admin`, `test-lead`, `tester`, `read-only` |
| `project_status` | `active`, `on_hold`, `archived` |
| `priority` | `low`, `medium`, `high`, `critical` |
| `test_type` | `functional`, `integration`, `regression`, `smoke`, `ui`, `api` |
| `execution_status` | `pending`, `pass`, `fail`, `blocked`, `skipped` |
| `defect_severity` | `low`, `medium`, `high`, `critical` |
| `defect_status` | `open`, `in_progress`, `resolved`, `closed`, `reopened` |

## Tables

### `users`

| Column | Type | Constraints / default |
|---|---|---|
| `id` | `BIGSERIAL` | Primary key |
| `name` | `VARCHAR(120)` | Not null |
| `email` | `VARCHAR(255)` | Not null, unique case-insensitively |
| `password_hash` | `VARCHAR(255)` | Not null, bcrypt cost 10 |
| `role` | `user_role` | Not null, default `tester` |
| `is_active` | `BOOLEAN` | Not null, default `true` |
| `created_at` | `TIMESTAMPTZ` | Not null, default `now()` |

Indexes:

- `users_email_lower_unique` - `UNIQUE (LOWER(email))` prevents duplicate accounts
  regardless of casing.
- `users_role_idx` - supports role filters and admin listings.

Rules: self-registration always inserts `tester`; only admins change roles; the API
refuses to deactivate the last active admin or the caller's own account.

### `projects`

| Column | Type | Constraints / default |
|---|---|---|
| `id` | `BIGSERIAL` | Primary key |
| `name` | `VARCHAR(160)` | Not null |
| `description` | `TEXT` | Not null, default `''` |
| `version` | `VARCHAR(40)` | Not null, default `1.0.0` |
| `status` | `project_status` | Not null, default `active` |
| `created_by` | `BIGINT` | Not null, FK `users(id)` `ON DELETE RESTRICT` |
| `created_at` | `TIMESTAMPTZ` | Not null, default `now()` |
| `updated_at` | `TIMESTAMPTZ` | Not null, default `now()` |

Indexes: `projects_status_idx`, `projects_created_by_idx`.

Rules: the creator is inserted into `project_members` in the same transaction.
Admins see all projects; everyone else sees membership rows only.

### `project_members`

| Column | Type | Constraints / default |
|---|---|---|
| `project_id` | `BIGINT` | FK `projects(id)` `ON DELETE CASCADE` |
| `user_id` | `BIGINT` | FK `users(id)` `ON DELETE CASCADE` |
| `created_at` | `TIMESTAMPTZ` | Not null, default `now()` |

Primary key `(project_id, user_id)`; `project_members_user_idx` accelerates the
"projects for this user" lookup. The final member of a project cannot be removed
through the API.

### `test_cases`

| Column | Type | Constraints / default |
|---|---|---|
| `id` | `BIGSERIAL` | Primary key |
| `project_id` | `BIGINT` | Not null, FK `projects(id)` `ON DELETE CASCADE` |
| `title` | `VARCHAR(200)` | Not null |
| `description` | `TEXT` | Not null, default `''` |
| `priority` | `priority` | Not null, default `medium` |
| `type` | `test_type` | Not null, default `functional` |
| `preconditions` | `TEXT` | Not null, default `''` |
| `postconditions` | `TEXT` | Not null, default `''` |
| `tags` | `TEXT[]` | Not null, default `'{}'` |
| `created_by` | `BIGINT` | Not null, FK `users(id)` `ON DELETE RESTRICT` |
| `created_at` | `TIMESTAMPTZ` | Not null, default `now()` |
| `updated_at` | `TIMESTAMPTZ` | Not null, default `now()` |

Indexes:

- `test_cases_project_idx` - the most common scope filter.
- `test_cases_priority_idx`, `test_cases_type_idx` - filter bar queries.
- `test_cases_tags_gin` - GIN on `tags` for `tags @> ARRAY[...]`.
- `test_cases_search_gin` - GIN on `to_tsvector('english', title || ' ' || description)`
  backing `q` full-text search.

Free-text fields are sanitised before insert, tags are normalised (trimmed,
deduplicated, max 20) and steps are replaced transactionally.

### `test_steps`

| Column | Type | Constraints / default |
|---|---|---|
| `id` | `BIGSERIAL` | Primary key |
| `test_case_id` | `BIGINT` | Not null, FK `test_cases(id)` `ON DELETE CASCADE` |
| `step_number` | `INTEGER` | Not null, `CHECK (step_number > 0)` |
| `action` | `TEXT` | Not null |
| `expected_result` | `TEXT` | Not null |

Unique `(test_case_id, step_number)`; `test_steps_case_idx` supports ordered reads.
Steps are always rewritten in one transaction when a case is updated.

### `test_suites`

| Column | Type | Constraints / default |
|---|---|---|
| `id` | `BIGSERIAL` | Primary key |
| `project_id` | `BIGINT` | Not null, FK `projects(id)` `ON DELETE CASCADE` |
| `name` | `VARCHAR(160)` | Not null |
| `description` | `TEXT` | Not null, default `''` |
| `created_by` | `BIGINT` | Not null, FK `users(id)` `ON DELETE RESTRICT` |
| `created_at` | `TIMESTAMPTZ` | Not null, default `now()` |
| `updated_at` | `TIMESTAMPTZ` | Not null, default `now()` |

Index: `test_suites_project_idx`.

### `test_suite_cases`

| Column | Type | Constraints / default |
|---|---|---|
| `suite_id` | `BIGINT` | FK `test_suites(id)` `ON DELETE CASCADE` |
| `test_case_id` | `BIGINT` | FK `test_cases(id)` `ON DELETE CASCADE` |
| `position` | `INTEGER` | Not null, default `0` |

Primary key `(suite_id, test_case_id)` keeps membership unique;
`test_suite_cases_case_idx` supports "which suites contain this case" and
`test_suite_cases_position_idx` supports ordered display. The API rejects adding a
case from a different project.

### `test_executions`

| Column | Type | Constraints / default |
|---|---|---|
| `id` | `BIGSERIAL` | Primary key |
| `test_case_id` | `BIGINT` | Not null, FK `test_cases(id)` `ON DELETE CASCADE` |
| `project_id` | `BIGINT` | Not null, FK `projects(id)` `ON DELETE CASCADE` |
| `suite_id` | `BIGINT` | FK `test_suites(id)` `ON DELETE SET NULL` |
| `run_id` | `UUID` | Groups executions created by one assignment or suite run |
| `assigned_to` | `BIGINT` | FK `users(id)` `ON DELETE SET NULL` |
| `executed_by` | `BIGINT` | FK `users(id)` `ON DELETE SET NULL` |
| `status` | `execution_status` | Not null, default `pending` |
| `comment` | `TEXT` | Not null, default `''` |
| `executed_at` | `TIMESTAMPTZ` | Null until a result is recorded |
| `created_at` | `TIMESTAMPTZ` | Not null, default `now()` |
| `updated_at` | `TIMESTAMPTZ` | Not null, default `now()` |

Indexes:

- `test_executions_case_idx` - per-case history and report lateral joins.
- `test_executions_project_status_idx` - analytics and filtered lists.
- `test_executions_assigned_idx` - "My assignments".
- `test_executions_executed_at_idx` - date-range filters and trends.
- `test_executions_run_idx` - run progress and run detail pages.

Rules: assignment and suite runs insert real `pending` rows so progress is always
`completed / total`. A `run_id` is shared by every row in one run. Testers may only
update executions assigned to them (or unassigned); leads and admins may update
any. Each status change appends a history row.

### `execution_history`

| Column | Type | Constraints / default |
|---|---|---|
| `id` | `BIGSERIAL` | Primary key |
| `execution_id` | `BIGINT` | Not null, FK `test_executions(id)` `ON DELETE CASCADE` |
| `changed_by` | `BIGINT` | FK `users(id)` `ON DELETE SET NULL` |
| `old_status` | `execution_status` | Null for the initial row |
| `new_status` | `execution_status` | Not null |
| `note` | `TEXT` | Not null, default `''` |
| `changed_at` | `TIMESTAMPTZ` | Not null, default `now()` |

Index `(execution_id, changed_at DESC)` serves the lazy-loaded history panel. The
table is append-only: there are no update or delete endpoints.

### `execution_attachments`

| Column | Type | Constraints / default |
|---|---|---|
| `id` | `BIGSERIAL` | Primary key |
| `execution_id` | `BIGINT` | Not null, FK `test_executions(id)` `ON DELETE CASCADE` |
| `original_name` | `VARCHAR(255)` | Not null |
| `stored_name` | `VARCHAR(255)` | Not null, unique random filename |
| `mime_type` | `VARCHAR(120)` | Not null |
| `size` | `INTEGER` | Not null, bytes (max 5 MB) |
| `uploaded_by` | `BIGINT` | FK `users(id)` `ON DELETE SET NULL` |
| `created_at` | `TIMESTAMPTZ` | Not null, default `now()` |

Index: `execution_attachments_execution_idx`. Bytes live in `UPLOAD_DIR`, outside
the web root; downloads always go through the authenticated API route.

### `execution_comments`

| Column | Type | Constraints / default |
|---|---|---|
| `id` | `BIGSERIAL` | Primary key |
| `execution_id` | `BIGINT` | Not null, FK `test_executions(id)` `ON DELETE CASCADE` |
| `user_id` | `BIGINT` | FK `users(id)` `ON DELETE SET NULL` |
| `body` | `TEXT` | Not null, sanitised |
| `created_at` | `TIMESTAMPTZ` | Not null, default `now()` |

Index: `(execution_id, created_at)` for chronological threads. Posting requires the
`executeTests` permission; read-only users cannot comment.

### `defects`

| Column | Type | Constraints / default |
|---|---|---|
| `id` | `BIGSERIAL` | Primary key |
| `project_id` | `BIGINT` | Not null, FK `projects(id)` `ON DELETE CASCADE` |
| `execution_id` | `BIGINT` | FK `test_executions(id)` `ON DELETE SET NULL` |
| `test_case_id` | `BIGINT` | FK `test_cases(id)` `ON DELETE CASCADE` |
| `title` | `VARCHAR(240)` | Not null |
| `description` | `TEXT` | Not null, default `''` |
| `severity` | `defect_severity` | Not null, default `medium` |
| `status` | `defect_status` | Not null, default `open` |
| `reported_by` | `BIGINT` | FK `users(id)` `ON DELETE SET NULL` |
| `created_at` | `TIMESTAMPTZ` | Not null, default `now()` |
| `updated_at` | `TIMESTAMPTZ` | Not null, default `now()` |

Indexes: `defects_project_idx`, `defects_test_case_idx`, `defects_status_idx`
(`status, severity`).

Rules: a defect may only be created from an execution whose status is `fail`; the
API copies `test_case_id` from that execution. Defect density is computed as
`defects / test cases` and `defects per 100 executions`.

## Referential behaviour summary

| Relationship | On delete |
|---|---|
| User -> projects/test cases/suites they created | `RESTRICT` (history stays attributable) |
| User -> membership, assignments, history/audit authors | `CASCADE` or `SET NULL` |
| Project -> members, cases, suites, executions, defects | `CASCADE` |
| Test case -> steps, suite membership, executions, defects | `CASCADE` |
| Suite -> membership and executions | `CASCADE` / `SET NULL` on `suite_id` |
| Execution -> history, attachments, comments, defects | `CASCADE` / `SET NULL` on `defects.execution_id` |

Deleting a test case therefore removes its executions and defects while leaving the
project and its users intact.

## Index rationale

| Index | Why it exists |
|---|---|
| `users_email_lower_unique` | Case-insensitive login and duplicate prevention |
| `test_cases_search_gin` | Full-text search over title and description |
| `test_cases_tags_gin` | Array containment filtering by tag |
| `test_executions_project_status_idx` | Dashboard/analytics aggregate scans |
| `test_executions_run_idx` | Run detail and progress queries |
| `execution_history_execution_idx` | Newest-first paginated history |
| `test_suite_cases_position_idx` | Stable ordered suite case lists |
| `defects_status_idx` | Severity/status breakdown widgets |

All list endpoints are paginated (`page` default 1, `limit` default 20, maximum 100)
and sort columns are whitelisted before being interpolated, so user input never
reaches SQL as syntax.
