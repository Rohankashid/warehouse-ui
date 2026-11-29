# AI Usage & Engineering Ownership

## 1. Tools Used
- **AI Coding Assistant:** Antigravity (Google DeepMind agentic coding assistant) was used during planning, scaffolding, implementation, test authoring, and documentation drafting.

## 2. Tasks Supported
- **Architecture & Planning:** Designing the two-repository layout (`warehouse-api` and `warehouse-ui`), database models, JWT + RBAC boundaries, and evaluator contract (`evaluation.json`, `seed_demo`).
- **Backend Implementation:** Scaffolding Django REST Framework views, atomic `load_pallet` / `unload_pallet` services, idempotent `seed_demo` management command, and Django `TestCase` tests.
- **Frontend Implementation:** Building the React + TypeScript + Tailwind UI components (responsive 5×5 map with 2.5s polling, Load modal, Shuttle page, Auditor 7-day chart, Admin user management).
- **Testing & Documentation:** Writing Playwright end-to-end tests and drafting `README.md`, `DESIGN.md`, and `AI_USAGE.md`.

## 3. Verification & Concrete Checks Performed
Every AI-generated piece was verified directly against running tools and tests:
1. **Runtime & Dependency Verification:** Checked local Python (`3.11.16` in `.venv`) and Node (`v24.2.0`) versions; added `@types/node` after `tsc -b` flagged `TS2688` on `tsconfig.json`.
2. **Backend Migrations & Test Suite:** Generated real Django migrations (`accounts` and `warehouse`), ran `manage.py migrate --noinput`, and ran `python manage.py test` (7/7 tests passing covering health check, 25-cell grid + `A1` constraints, load/unload conflicts, RBAC across all 3 roles, admin user lifecycle + strong password rejection, `seed_demo` idempotency, and authenticated WebSocket map push).
3. **Frontend Type-Check & Production Build:** Verified `tsc -b && vite build` compiled cleanly with zero TypeScript errors.
4. **End-to-End Playwright Verification:** Executed Playwright Chromium suite against live running Daphne/Django API and Vite UI servers using disposable `EVAL_*` environment variables, verifying full JSON report output (`PLAYWRIGHT_JSON_OUTPUT_FILE`) and zero horizontal overflow on `375×812` mobile viewports.
5. **Clean-Room Evaluator Simulation:** Verified fresh SQLite path (`SQLITE_PATH`), `migrate --noinput`, `seed_demo` idempotency on repeat runs, and non-interactive `npm test` execution.

## 4. Remaining Uncertainties & Limitations
- **Free-Tier Hosting Cold Starts:** Free-tier API instances sleep after inactivity, causing an initial 30–50s cold start on first request after idle periods.
- **Single-Instance WebSocket Channel Layer:** Uses `InMemoryChannelLayer` rather than Redis so no extra cache service is required on free hosting; multi-worker horizontal scaling would require `channels_redis`.
