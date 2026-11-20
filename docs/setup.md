# Setup guide

The application is split into two independent npm projects (`backend/` and `frontend/`) backed by
PostgreSQL and Redis.

## 1. Prerequisites

| Tool | Version | Notes |
|---|---|---|
| Node.js | 22.12+ (24 LTS recommended) | `node --version`; required by the frontend test runner |
| npm | 9+ | Ships with Node |
| Docker + Compose | Recent | Only needed for the databases (or the full stack) |
| Git | Any | Optional; the project is a plain directory |

No global npm packages are required.

## 2. Start the databases

From the repository root:

```bash
docker compose up -d
```

Check that both containers are healthy:

```bash
docker ps
```

Expected containers:

- `tcm-postgres` - PostgreSQL 16, published on `localhost:5432`
- `tcm-redis` - Redis 7, published on `localhost:6379`

Both use named volumes (`tcm-postgres-data`, `tcm-redis-data`) so data survives a
restart. To wipe everything and start over:

```bash
docker compose down -v
docker compose up -d
```

`docker compose up` without a profile starts only the databases. The `backend` and
`frontend` services are in the optional `full` profile (see section 9).

## 3. Configure the backend

```bash
cd backend
cp .env.example .env      # Windows PowerShell: Copy-Item .env.example .env
npm install
```

The defaults work with the Compose databases. Environment variables are validated
by Zod at boot; an invalid value prints a readable error and exits.

### Environment reference

| Variable | Default | Purpose |
|---|---|---|
| `NODE_ENV` | `development` | `development`, `test` or `production` |
| `PORT` | `4000` | HTTP port |
| `DATABASE_URL` | `postgresql://tcm:tcm@localhost:5432/tcm` | PostgreSQL connection string |
| `REDIS_URL` | `redis://localhost:6379` | Redis connection string |
| `RATE_LIMIT_ENABLED` | `true` | Set `false` for load testing or demos |
| `CACHE_ENABLED` | `true` | Set `false` to always read from PostgreSQL |
| `JWT_SECRET` | dev placeholder | Must be at least 16 chars; production refuses the dev value |
| `JWT_EXPIRES_IN` | `1h` | Token lifetime |
| `CLIENT_URL` | `http://localhost:5173` | Allowed CORS origin(s), comma-separated |
| `UPLOAD_DIR` | `./uploads` | Attachment directory, resolved from `backend/` |
| `MAX_FILE_SIZE` | `5242880` | Upload limit in bytes (5 MB) |
| `ADMIN_EMAIL` | `admin@example.com` | Seed admin email |
| `ADMIN_PASSWORD` | `Admin@12345` | Seed admin password |
| `ADMIN_NAME` | `System Admin` | Seed admin display name |

Optional rate-limit overrides are read as
`RATE_LIMIT_<PREFIX>_MAX` (`AUTH`, `TESTCASES`, `EXECUTIONS`, `ANALYTICS`), which is
handy for demonstrating a `429` response.

## 4. Migrate and seed

```bash
npm run migrate
npm run seed
```

What happens:

- `migrate` creates `schema_migrations` if needed and applies every pending file in
  `migrations/` in filename order, each inside a transaction. `npm run migrate:down`
  runs the down section of the most recently applied migration.
- `seed` upserts the five demo users (bcrypt cost 10) and, only if the demo project
  does not exist yet, inserts the sample project, members, 22 test cases with
  steps, 2 suites, four rounds of executions, history rows, comments and defects.

Seeded sign-ins:

| Role | Email | Password |
|---|---|---|
| Admin | `admin@example.com` | `Admin@12345` |
| Test lead | `lead@example.com` | `Lead@12345` |
| Tester | `tester1@example.com` | `Tester@12345` |
| Tester | `tester2@example.com` | `Tester@12345` |
| Read-only | `readonly@example.com` | `Readonly@12345` |

New registrations through the UI are always created with the `tester` role; only an
admin can change roles.

## 5. Run the API

```bash
npm run dev
```

Expected output:

```
PostgreSQL connected
Redis connected
TCM API listening on http://localhost:4000
API docs: http://localhost:4000/api-docs
```

Verify:

```bash
curl http://localhost:4000/api/health
```

```json
{ "status": "ok", "database": "up", "redis": "up", "timestamp": "..." }
```

If PostgreSQL is unreachable the process exits with a hint. If only Redis is down,
the API continues: the cache is bypassed and in-memory rate limiting is used.

## 6. Configure and run the frontend

In a second terminal:

```bash
cd frontend
cp .env.example .env      # Windows PowerShell: Copy-Item .env.example .env
npm install
npm run dev
```

Open <http://localhost:5173>. The default `VITE_API_URL=/api` plus the Vite proxy in
`vite.config.js` forwards `/api` to `http://localhost:4000`, so no CORS or URL
configuration is needed during development.

For a deployment where the API lives on another host, set:

```
VITE_API_URL=https://api.example.com/api
```

and add the frontend origin to the backend's `CLIENT_URL`.

## 7. Run the tests

### Backend

PostgreSQL must be running (Redis is not required, because tests disable caching
and rate limiting).

```bash
cd backend
npm test
```

The Jest global setup connects to the maintenance database, drops and recreates
`tcm_test`, and applies the real migrations. Each test file seeds deterministic
fixtures and closes the connection pool. Defaults can be overridden with
`TEST_DATABASE_URL` and `TEST_DB_NAME`. The test user must be allowed to create
databases (the Compose `tcm` superuser is).

### Frontend

```bash
cd frontend
npm test        # single run
npm run test:watch
```

### Lint and build

```bash
cd backend  && npm run lint
cd frontend && npm run lint && npm run build
```

## 8. Optional: use the full Docker stack

```bash
docker compose --profile full up --build
```

This builds both images, waits for healthy databases, runs migrations and the seed,
then starts the API on port 4000 and serves the built frontend through nginx on
port 5173. Uploads are stored in the `tcm-uploads` volume.

Use the local npm workflow (sections 3-6) for day-to-day development; the full
profile is intended for a self-contained demo.

## 9. Troubleshooting

| Symptom | Cause and fix |
|---|---|
| `Could not connect to PostgreSQL` | Containers are stopped. Run `docker compose up -d` and confirm port 5432 is free. |
| `ECONNREFUSED 127.0.0.1:5432` during tests | Start PostgreSQL first; tests create their own database but not the server. |
| `database "tcm_test" does not exist` | The global setup did not run. Run `npm test`, not an individual Jest invocation without global setup. |
| Login returns `429` | Auth is limited to 5 attempts per 15 minutes per IP. Wait, or set `RATE_LIMIT_ENABLED=false` and restart. |
| Browser request blocked with `403` / CORS | The `Origin` is not in `CLIENT_URL`. Add it (comma-separated) and restart the API. |
| Uploads return `400` | Only `.png`, `.jpg`, `.jpeg`, `.pdf`, `.txt`, `.log`, `.csv` with matching MIME types are accepted, up to `MAX_FILE_SIZE`. |
| Charts show no data | Select a seeded project in the header; "All projects" analytics are admin-wide while other roles see membership-only data. |
| Migrations fail halfway | Each migration is transactional. Fix the reported SQL, then rerun `npm run migrate`. The failing migration was not recorded in `schema_migrations`. |
| Redis warnings in the log | Non-fatal. Start `tcm-redis` to enable caching and distributed rate limits. |
| Port 5173 or 4000 already in use | Stop the conflicting process or change `PORT` (backend) / the Vite `server.port`. |

## 10. Resetting the demo

```bash
docker compose down -v
docker compose up -d
cd backend
npm run migrate
npm run seed
```

This is the fastest way to return to a known-good demo data set.
