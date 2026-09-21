# AGY Backend Hardening Report (iter-4.5)

## Overview
Hardening and audit integration for OpenCloser backend (`src-tauri`), preserving SQLite schema v8 (hiring-core) and extending to schema v9.

## Changed Files
- `src-tauri/Cargo.toml` — Added `crates/compliance-core` workspace member and dependencies (`compliance-core`, `hmac`, `sha2`).
- `src-tauri/Cargo.lock` — Updated lockfile with `compliance-core`, `hmac`, `sha2`.
- `src-tauri/crates/compliance-core/Cargo.toml` — Zero-dependency compliance core crate manifest.
- `src-tauri/crates/compliance-core/src/lib.rs` — Pure-logic DNC, opt-out, and recording consent gates with unit tests.
- `src-tauri/src/db/wal.rs` — Idempotent SQLite pragmas helper (`WAL`, `synchronous=NORMAL`, `foreign_keys=ON`, `busy_timeout=5000`).
- `src-tauri/src/db/mod.rs` — Exported `wal` submodule.
- `src-tauri/src/db/compliance.rs` — Re-exports and adapters wrapping `compliance-core` for backwards compatibility with DB command signatures.
- `src-tauri/src/db/schema.rs` — Upgraded schema to v9 (`debrief_json` on `call_logs`, `audit_events`, `budget_spent`), wired WAL pragma helper in `init()`, updated migrations and seed calls.
- `src-tauri/src/db/commands.rs` — Open DB with WAL pragmas, integrated `debrief_json` in call log queries and insertion, instrumented compliance mutations and DNC call blocks with tamper-evident audit logging.
- `src-tauri/src/audit.rs` — Append-only HMAC-SHA256 audit chain implementation and Tauri commands (`audit_append`, `audit_verify_chain`).
- `src-tauri/src/lib.rs` — Managed `AuditState` with a stable OS-keychain HMAC key, registered `audit_append` and `audit_verify_chain` commands.
- `src-tauri/tests/relay_fail_closed.rs` — Fail-closed relay contract test.

## Schema Compatibility Decisions
- Extended schema version to `v9` while strictly preserving `v8` hiring tables (`vacancies`, `candidates`, `candidate_pipeline`, `screening_sessions`, `scorecards`) and `kb_chunks` hiring columns.
- Added `debrief_json TEXT NOT NULL DEFAULT '{}'` column to `call_logs` in `BASE_SCHEMA` and migration `v8 -> v9`.
- Added `audit_events` and `budget_spent` tables with appropriate indexes in both `BASE_SCHEMA` and migration `v8 -> v9`.
- Ensured idempotent migrations via `safe_alter` and `IF NOT EXISTS` DDL statements.

## Verification
- **Status**: Not run (per explicit user instruction: "Do NOT run cargo, tests, builds, watchers, or background tasks").
- Static inspection completed: all imports, type signatures, Tauri command registrations, and SQLite DDL/queries inspected for correctness.
- External verification after integration: `npm run lint` passed; serial Vitest `41 files / 280 tests` passed; `npm run build` passed; core Rust tests passed (`compliance-core 8`, `hiring-core 33`, `kb-core 15`). Full app `cargo check --lib` was blocked by Windows paging-file exhaustion in the host toolchain.

## Blockers / Risks
- Full app `cargo check --lib` remains unverified because the Windows GNU toolchain exhausted the host paging file (OS error 1455); dependency-free core tests pass.
- Live provider E2E and installer/code signing remain out of scope.

AGY_BACKEND_DONE
