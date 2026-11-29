# System Design — GridFlow WMS

## 1. Interpretation of the Brief

GridFlow WMS models an automated 5×5 grid warehouse (`A–E` columns × `1–5` rows):
- **`A1` is the transient transfer point**: pallets arrive at `A1` for loading and return to `A1` upon unloading, leaving warehouse stock immediately without a separate tray-clear step. `A1` can never hold a stored pallet.
- **24 storage locations (`A2–A5`, `B1–E5`)**: each holds at most one active pallet (`IN_STOCK`).
- **Immediate shuttle execution**: Load and Unload operations execute atomically in a single database transaction, logging a movement audit record (`LOAD` / `UNLOAD`) and updating today's capacity snapshot.

---

## 2. Architecture & Data Model

The system is split into two repositories:
- **API (`warehouse-api`)**: Django + Django REST Framework + SimpleJWT + SQLite (local/eval) or PostgreSQL (hosted).
- **UI (`warehouse-ui`)**: React 18 + TypeScript + Vite + Tailwind CSS + Playwright E2E tests.

### Database Entities & Relationships

1. **`accounts.User`** (custom `AbstractUser`):
   - Fields: `username`, `password` (hashed), `role` (`ADMIN` | `AUDITOR` | `TECHNICIAN`), `is_active`.
2. **`warehouse.StorageLocation`** (25 seeded rows `A1`–`E5`):
   - Fields: `code` (unique), `col` (`A`–`E`), `row` (`1`–`5`), `is_transfer_point` (`True` only for `A1`).
3. **`warehouse.Pallet`**:
   - Fields: `pallet_number`, `barcode`, `item_name`, `quantity` (`>= 1`), `status` (`IN_STOCK` | `UNLOADED`), `location` (`OneToOneField` to `StorageLocation`, nullable when unloaded), `loaded_by` / `loaded_by_username`, `loaded_at`, `unloaded_by` / `unloaded_by_username`, `unloaded_at`.
   - Constraint: Partial `UniqueConstraint` on `pallet_number` where `status='IN_STOCK'`, preventing two active pallets from sharing a pallet number while allowing historical pallet numbers to be reused after unloading.
4. **`warehouse.Shuttle`** (1 seeded row `SHUTTLE-01`):
   - Fields: `identifier`, `status` (`IDLE` | `ACTIVE` | `MAINTENANCE` | `OFFLINE`), `battery_pct`, `updated_at`.
5. **`warehouse.MovementLog`**:
   - Immutable audit trail of `LOAD` (`A1 -> slot`) and `UNLOAD` (`slot -> A1`), preserving `performed_by_username` even if an operator account is later removed.
6. **`warehouse.DailyOccupancySnapshot`**:
   - Fields: `date` (unique), `occupied_count`, `free_count`, `is_seeded`.
7. **`warehouse.WarehouseMetadata`**:
   - Tracks `initial_warehouse_seeded=true` so repeated runs of `seed_demo` remain idempotent and never clobber live warehouse stock.

---

## 3. Roles, Permissions & Workflows

| Capability | Admin | Auditor | Technician | Backend Enforcement |
| --- | --- | --- | --- | --- |
| View Warehouse Map & Pallet Details | Yes | Yes | Yes | `IsAuthenticated` |
| View Shuttle Status | Yes | Yes | Yes | `IsAuthenticated` |
| Load & Unload Pallets | Yes | No (`403`) | Yes | `IsTechnicianOrAdmin` |
| Auditor Dashboard & 7-Day Chart | Yes | Yes | No (`403`) | `IsAuditorOrAdmin` |
| User Administration (Create/Role/Reset/Delete) | Yes | No (`403`) | No (`403`) | `IsAdminRole` |

### Key Workflows
- **Load**: Technician/Admin opens Load modal (top button or clicking a `FREE` slot), enters pallet number, barcode, item name, quantity (`>= 1`), and destination (`B1–E5` / `A2–A5`). Backend runs `load_pallet()` inside `transaction.atomic()` with `select_for_update()` on the destination location, creates the `Pallet`, writes a `LOAD` `MovementLog`, and syncs today's snapshot.
- **Unload**: Technician/Admin selects an `OCCUPIED` slot and clicks Unload. Backend locks the slot and active pallet, marks the pallet `UNLOADED` with `location=None`, logs `UNLOAD` (`slot -> A1`), and updates today's snapshot.
- **Cross-session live push (< 1s via WebSocket)**: `useWarehouseMap` (`src/hooks/useWarehouseMap.ts`) fetches the initial snapshot from `GET /api/warehouse/map/` and maintains an authenticated WebSocket connection (`ws(s)://<api>/ws/warehouse/map/?token=<jwt>`) backed by Django Channels + Daphne. Whenever `load_pallet` or `unload_pallet` commits, `transaction.on_commit(broadcast_warehouse_map)` pushes the updated floor state to all connected sessions immediately (with automatic exponential-backoff reconnection and 25s heartbeat pings).

---

## 4. Historical Chart Definition

The Auditor Dashboard renders a 7-day stacked bar chart (Occupied vs. Free out of 24 storage slots, excluding transfer point `A1`):
- **Days `T-6` through `T-1`**: Reproducible seeded sample snapshots (`[5, 7, 6, 9, 10, 8]` occupied out of 24) stored in `DailyOccupancySnapshot`.
- **Day `T` (Today)**: Live occupancy synchronized automatically on every `seed_demo`, `Load`, and `Unload` operation (`occupied_count + free_count = 24`).
- If calendar days elapse between initial seeding and inspection without operations on an intermediate day, `get_seven_day_history()` carries forward the last known snapshot so the trailing 7-day series remains continuous and accurate.

---

## 5. Validation, Failure Handling & Security Decisions

- **JWT Authentication & Instant Revocation (`Authorization: Bearer <token>`)**: Chosen over cookie sessions to avoid cross-origin third-party cookie / `SameSite` issues when the UI and API are hosted on separate free-tier domains, and stored in `sessionStorage` so separate browser tabs can hold independent sessions cleanly. `accounts.User.token_version` (`tv` claim) is validated on every REST request, refresh call, and WebSocket handshake so password resets, role changes, or account deactivation immediately invalidate all prior tokens. WebSocket connections also validate browser `Origin` against `CORS_ALLOWED_ORIGINS` in production.
- **Production Surface & Security Headers**: Django Admin (`/admin/`) is disabled unless `DJANGO_DEBUG=true` or `ENABLE_DJANGO_ADMIN=true`, request payloads are capped at 256 KB (`DATA_UPLOAD_MAX_MEMORY_SIZE`), and Vercel serves strict `Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Permissions-Policy` headers.
- **API & WebSocket Flood Protection**: DRF throttling limits anonymous (`120/min`), authenticated (`600/min`), auth login/refresh (`30/min`), and mutating operations (`120/min`), returning HTTP `429` (surfaced cleanly in the UI). WebSocket connections enforce a 4 KB frame limit and close flooded sockets (`> 20` inbound frames per 5 seconds, close code `4008`).
- **Frontend & Backend Validation Parity**: Every user-entered field validates identically in React and DRF serializers:
  - `pallet_number`: `2–64` chars (`A–Z`, `a–z`, `0–9`, `.`, `_`, `-`).
  - `barcode`: `2–64` chars (`A–Z`, `a–z`, `0–9`, `-`).
  - `item_name`: `2–128` chars, non-control characters.
  - `quantity`: whole integer `1–1,000,000`.
  - `destination` / `location`: valid `A1–E5` coordinate (`A1` rejected for Load and Unload).
  - `username`: `3–50` chars (`A–Z`, `a–z`, `0–9`, `.`, `_`, `-`), case-insensitively unique.
  - `password`: `8–128` chars, no spaces, requiring uppercase, lowercase, digit, and special character (`StrongPasswordValidator` + live `PasswordChecklist`).
- **Self-lockout protection**: Admins cannot delete or demote/deactivate their own active account (`400 Bad Request` on backend + disabled controls in UI).
- **Concurrency & State Invariants**:
  - `A1` rejected for both Load and Unload (`400 Bad Request`).
  - Double-booking a storage slot or unloading an empty slot returns `409 Conflict`.
  - Duplicate active pallet numbers return `409 Conflict`.
  - Invalid quantities (`<= 0`) rejected at both UI form validation and DRF serializer levels (`400 Bad Request`).

---

## 6. Trade-offs & Deferred Work

- **In-memory Channel Layer vs. Redis**: Django Channels uses `InMemoryChannelLayer` so real-time WebSocket push works zero-config on single-instance free-tier hosting and local SQLite evaluation without requiring a separate Redis server. Scaling horizontally across multiple ASGI workers/instances would simply swap `CHANNEL_LAYERS` to `channels_redis`.
- **Single-shuttle model**: Database schema supports multiple `Shuttle` rows, while UI and services scope to `SHUTTLE-01` as specified by the brief.
- **Deferred work**: CSV/PDF export on the Auditor Dashboard, pagination on `MovementLog` beyond the latest 20 entries, and automated end-of-day cron snapshot rollover (currently reconciled dynamically on read/write).
