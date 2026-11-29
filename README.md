# GridFlow WMS — Warehouse Management System (UI)

React + TypeScript frontend for the 5×5 automated Warehouse Management System, backed by a Django REST Framework API.

- **System Design & Trade-offs:** [DESIGN.md](./DESIGN.md)
- **AI Assistance & Verification:** [AI_USAGE.md](./AI_USAGE.md)
- **API Setup & Conventions:** [warehouse-api README](https://github.com/Rohankashid/warehouse-api/blob/main/README.md)

## Repositories & Hosted Services

- **UI Repository:** https://github.com/Rohankashid/warehouse-ui
- **API Repository:** https://github.com/Rohankashid/warehouse-api
- **Hosted UI URL:** https://warehouse-ui-mu.vercel.app
- **Hosted Login URL:** https://warehouse-ui-mu.vercel.app/login
- **Hosted API URL:** https://warehouse-api-ijk2.onrender.com

## Supported Runtimes

- **Node.js:** 20+ (developed and verified on Node `v24.2.0`, npm `11.3.0`)
- **Backend Python:** 3.11 / 3.12 (see `warehouse-api/README.md`)

## Local Installation & Execution

### 1. Start the API (`warehouse-api`)

```bash
cd ../warehouse-api
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

export SQLITE_PATH=./db.sqlite3
export DJANGO_ALLOWED_HOSTS=127.0.0.1,localhost
export CORS_ALLOWED_ORIGINS=http://127.0.0.1:5173,http://localhost:5173

export EVAL_ADMIN_USERNAME=demo_admin
export EVAL_ADMIN_PASSWORD=<disposable-local-admin-password>
export EVAL_AUDITOR_USERNAME=demo_auditor
export EVAL_AUDITOR_PASSWORD=<disposable-local-auditor-password>
export EVAL_TECHNICIAN_USERNAME=demo_technician
export EVAL_TECHNICIAN_PASSWORD=<disposable-local-tech-password>

python manage.py migrate --noinput
python manage.py seed_demo
python manage.py runserver 127.0.0.1:8000 --noreload
```

### 2. Install & Start the UI (`warehouse-ui`)

```bash
npm install
HOST=127.0.0.1 PORT=5173 VITE_API_BASE_URL=http://127.0.0.1:8000 npm start
```

Production type-check and bundle:

```bash
npm run build
```

## Demo Accounts

Hosted and local demo usernames (passwords are supplied separately via submission form or `EVAL_*_PASSWORD` environment variables and are never committed to source control):

| Role | Username | Responsibilities |
| --- | --- | --- |
| Admin | `demo_admin` | Full access + user creation, role assignment, password reset, removal |
| Auditor | `demo_auditor` | Read-only warehouse map, shuttle status, auditor dashboard & 7-day history |
| Technician | `demo_technician` | Warehouse map, shuttle status, Load and Unload operations |

## Environment Variables

| Variable | Purpose | Default |
| --- | --- | --- |
| `HOST` | Dev server bind host | `127.0.0.1` |
| `PORT` | Dev server port | `5173` |
| `VITE_API_BASE_URL` | API base URL (`API_BASE_URL` and `REACT_APP_API_BASE_URL` also supported) | `http://127.0.0.1:8000` |
| `UI_BASE_URL` | Target UI URL for Playwright tests (`BASE_URL` also supported) | `http://127.0.0.1:5173` |
| `PLAYWRIGHT_JSON_OUTPUT_FILE` | Output path for full Playwright JSON report | `test-results/results.json` |
| `EVAL_ADMIN_USERNAME` / `PASSWORD` | Admin credentials used by Playwright suite | Required password |
| `EVAL_AUDITOR_USERNAME` / `PASSWORD` | Auditor credentials used by Playwright suite | Required password |
| `EVAL_TECHNICIAN_USERNAME` / `PASSWORD` | Technician credentials used by Playwright suite | Required password |

## Playwright End-to-End Tests

Tests run non-interactively in Chromium against already-running local UI and API servers (`webServer` is intentionally omitted so evaluation servers are not shadowed):

```bash
npx playwright install chromium   # one-time browser download
UI_BASE_URL=http://127.0.0.1:5173 \
API_BASE_URL=http://127.0.0.1:8000 \
PLAYWRIGHT_JSON_OUTPUT_FILE=./test-results/results.json \
npm test
```

### Recorded Test Results

- **Playwright E2E (`npm test`):** **6 / 6 passed** (`10.4s`, Chromium) against fresh migrated + seeded SQLite API and Vite dev server:
  1. Role-based login, password eye toggle, auth toast feedback, logout confirmation dialog, & UI/API RBAC enforcement (`ADMIN`, `AUDITOR`, `TECHNICIAN`).
  2. Technician Load → DB persistence across reload → Unload lifecycle.
  3. Transfer point `A1` enforcement & invalid quantity/location rejection.
  4. Cross-session real-time map synchronization across separate browser contexts via authenticated WebSockets (completed within 1.6s total).
  5. Shuttle status, Auditor 7-day occupancy chart, collapsible sidebar navigation, right-side mobile `Sheet` drawer, and strict zero-overflow mobile (`375×812`) layout.
  6. Admin user creation (with strong-password checklist), role reassignment, password reset, and confirmed access removal.
- **Django Backend Suite (`python manage.py test`):** **8 / 8 passed** (`4.379s`, including REST API, field validation, JWT `token_version` revocation, auth flood throttling `429`, and `WarehouseWebSocketTests`).

## Known Limitations

- Real-time map broadcasts use `InMemoryChannelLayer` (single-process ASGI), which is ideal for single-instance free-tier deployment but would need Redis (`channels_redis`) for multi-worker horizontal scaling.
- Free-tier hosted API instances on Render sleep after inactivity and may incur a cold-start delay (~30–50s) on the first request.
- Hosted persistence is backed by Neon PostgreSQL; WebSocket fallback triggers automatic exponential-backoff reconnection and snapshot refresh if the Render instance restarts.
