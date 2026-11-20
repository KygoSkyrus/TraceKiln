# TraceKiln - Test Case Management System

A full-stack test case management workspace for planning test coverage, organising
suites, assigning and recording executions, raising defects and reading quality
analytics.

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite, React Router, Axios, Recharts, `@tanstack/react-virtual` |
| Backend | Node.js 18+, Express, Zod, JWT, bcrypt, Multer, Swagger/OpenAPI |
| Data | PostgreSQL 16, Redis 7 |
| Tests | Jest + Supertest (backend), Vitest + Testing Library (frontend) |

## Features

- **Authentication and RBAC** - JWT login, self-registration always creates a
  `tester`, deactivated accounts are rejected immediately, and four global roles
  are enforced by the API and mirrored in the UI.
- **Projects** - membership-scoped project list, create/edit, member management
  and a header project switcher that re-scopes every page.
- **Test cases** - full CRUD with ordered steps, tags, priority, type, filters,
  full-text search, pagination, virtual scrolling, bulk delete / priority update /
  suite assignment and CSV export.
- **Test suites** - CRUD, ordered case membership, one-click runs that create a
  shared `run_id`, progress tracking and a per-suite report.
- **Executions** - assignment to testers, "My assignments", pass/fail/blocked/skipped
  results, append-only history, comments, authenticated attachments (5 MB cap,
  extension + MIME whitelist) and defect creation from failed runs.
- **Analytics** - pass rate, coverage, trends, breakdowns by priority/type,
  tester progress and defect density, visualised with Recharts Pie, Line and Bar
  charts plus extra widgets.
- **Performance** - Redis cache with TTLs and write-through invalidation, four
  rate limits, pagination helpers, lazy-loaded routes and debounced search.
- **Security** - Helmet headers, strict CORS, 1 MB body limit, Zod validation of
  body/query/params, parameterised SQL, server-side sanitisation, random upload
  filenames stored outside the web root and formula-escaped CSV exports.
- **Extras** - dark mode persisted per browser and CSV export honoring filters.

## Quick start

### Prerequisites

- Node.js 22.12 or newer (24 LTS recommended) and npm
- Docker Desktop (or Docker Engine + Compose)

### 1. Start PostgreSQL and Redis

```bash
docker compose up -d
```

This starts `tcm-postgres` on port 5432 and `tcm-redis` on 6379. The application
containers are optional and live behind the `full` Compose profile.

### 2. Configure and start the backend

```bash
cd backend
cp .env.example .env          # Windows: copy .env.example .env
npm install
npm run migrate
npm run seed
npm run dev
```

The API listens on <http://localhost:4000>. Health: <http://localhost:4000/api/health>.
Interactive API docs: <http://localhost:4000/api-docs>.

### 3. Start the frontend

In a second terminal:

```bash
cd frontend
cp .env.example .env          # Windows: copy .env.example .env
npm install
npm run dev
```

Open <http://localhost:5173>. Vite proxies `/api` to the backend, so the default
`VITE_API_URL=/api` needs no changes for local development.

### Seeded accounts

`npm run seed` creates these users plus a demo project ("Commerce Platform"),
22 test cases, 2 suites, executions and defects.

| Role | Email | Password |
|---|---|---|
| Admin | `admin@example.com` | `Admin@12345` |
| Test lead | `lead@example.com` | `Lead@12345` |
| Tester | `tester1@example.com` | `Tester@12345` |
| Tester | `tester2@example.com` | `Tester@12345` |
| Read-only | `readonly@example.com` | `Readonly@12345` |

The admin account is controlled by `ADMIN_EMAIL`, `ADMIN_PASSWORD` and
`ADMIN_NAME`. The seed script is safe to run more than once.

## Roles

| Capability | Admin | Test lead | Tester | Read-only |
|---|---|---|---|---|
| View projects, cases, suites, executions, defects | yes | yes | yes | yes |
| View analytics / dashboard | yes | yes | yes | yes |
| Manage projects and members | yes | yes (member projects) | no | no |
| Manage test cases and suites | yes | yes | no | no |
| Assign test work | yes | yes | no | no |
| Execute tests and comment | yes | yes | yes (own/assigned) | no |
| Create and update defects | yes | yes | yes | no |
| Manage users and roles | yes | no | no | no |

Admins see every project. Other roles only see projects they are members of.

## Repository layout

```
.
├── backend/
│   ├── migrations/            SQL migrations 001-005
│   ├── scripts/               migrate.js, seed.js
│   ├── src/
│   │   ├── config/            env, db, redis, jwt, swagger
│   │   ├── controllers/       HTTP layer
│   │   ├── middleware/        auth, rbac, validate, upload, errors, rate limits
│   │   ├── repositories/      parameterised SQL
│   │   ├── routes/            Express routers
│   │   ├── services/          business rules + cache invalidation
│   │   ├── utils/             ApiError, permissions, pagination, csv, sanitize
│   │   └── validators/        Zod schemas
│   └── tests/                 Jest integration and unit tests
├── frontend/
│   └── src/
│       ├── api/               Axios modules
│       ├── components/        common, layout, charts, test cases, suites, execution
│       ├── contexts/          Auth, Project, Theme, Toast
│       ├── hooks/             useApi, useDebounce, usePermissions
│       ├── pages/             lazy-loaded route pages
│       ├── routes/            ProtectedRoute, RoleRoute
│       ├── styles/            CSS variables + dark theme
│       └── tests/             Vitest suites
├── docs/                      setup, schema and user guide
└── docker-compose.yml
```

## Scripts

| Location | Command | Purpose |
|---|---|---|
| backend | `npm run dev` | Nodemon development server |
| backend | `npm start` | Production server |
| backend | `npm run migrate` | Apply pending migrations |
| backend | `npm run migrate:down` | Roll back the latest migration |
| backend | `npm run seed` | Seed admin + demo data (idempotent) |
| backend | `npm test` | Jest unit + integration suites |
| backend | `npm run lint` | ESLint |
| frontend | `npm run dev` | Vite dev server |
| frontend | `npm run build` | Production build |
| frontend | `npm test` | Vitest suites |
| frontend | `npm run lint` | ESLint |

## Testing

Backend tests create a disposable `tcm_test` database, run the real migrations and
seed deterministic fixtures. PostgreSQL must be running first:

```bash
docker compose up -d postgres redis
cd backend
npm test
```

The suite covers auth, the full RBAC matrix, project/suite CRUD, test case CRUD and
bulk actions, CSV export, assignment and execution flow, history, comments,
attachments, defects, analytics numbers, plus unit tests for CSV escaping,
sanitisation, pagination, permissions and JWT helpers.

Frontend tests cover permission mapping, formatters, the badge component and route
guards (`ProtectedRoute` / `RoleRoute`):

```bash
cd frontend
npm test
```

## Caching and rate limits

| Item | TTL / limit | Invalidated by |
|---|---|---|
| Project detail cache | 1 hour | project update, membership change |
| Suite list cache | 30 minutes | suite/case membership changes |
| Analytics cache | 15 minutes | any execution, case, suite or defect write |
| Auth endpoints | 5 requests / 15 min / IP | - |
| Test case writes/bulk | 100 / hour / user | - |
| Executions and suite runs | 200 / hour / user | - |
| Analytics | 50 / hour / user | - |

When Redis is unavailable the API logs a warning, falls back to in-memory rate
limiting and bypasses the cache (`X-Cache: BYPASS`) rather than failing requests.
Set `RATE_LIMIT_ENABLED=false` or `CACHE_ENABLED=false` to disable either locally.

## API documentation

Swagger UI is served at `/api-docs` and documents every endpoint with request and
response schemas, the `bearerAuth` security scheme and error responses. A JSON
health probe is available at `GET /api/health`.

## Documentation

- [Setup guide](docs/setup.md) - prerequisites, environment reference, migrations,
  testing and troubleshooting.
- [Database schema](docs/database-schema.md) - ERD, tables, columns, constraints,
  indexes and enum values.
- [User guide](docs/user-guide.md) - role walkthroughs and step-by-step tasks.

## Production notes

- Set a strong `JWT_SECRET` (the server refuses to start in production otherwise).
- Restrict `CLIENT_URL` to the deployed frontend origin.
- Keep `UPLOAD_DIR` outside the web root and persist it as a volume.
- Run behind TLS so the `Authorization` header is never sent in clear text.
- `docker compose --profile full up --build` builds and runs both apps, running
  migrations and the seed before starting the API.
