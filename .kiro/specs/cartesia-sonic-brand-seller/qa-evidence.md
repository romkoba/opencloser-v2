# QA Evidence — Cartesia Sonic brand seller

## Source state

- Working branch: `feat/sales-p0-workbench`
- Local Cartesia implementation: `1d8f138` (`feat(voice): Cartesia Sonic provider + realtime model bumps + relay/warroom updates`)
- Private source checked: `romkoba/opencloser-v2-private`, default branch `docs/p1-hiring-handoff`, latest `495669f` (2026-09-19)
- Private audit-fix was applied selectively because merging the whole branch would remove the local Cartesia and sales-workbench commits.
- Safety boundary: no Cartesia credentials were read or printed; no live outbound call was made.

## Verified implementation

- Frontend provider registry includes Cartesia Sonic, the non-secret Managed Agent ID, and `cartesia_api_key` through the OS-keychain gateway.
- `CartesiaCallerEngine` uses the authenticated loopback relay, sends per-call context/language, streams PCM16, handles transcripts, interruption, errors, and human handoff.
- Rust relay covers the Cartesia Managed Agent URL/version, `session_create`, PCM framing, `audio_output`, `turn_ended`, `audio_output_clear`, fatal errors, and `request_human_handoff` translation.
- `docs/CARTESIA_INNIE_AGENT.md` contains the innie.pro disclosure, qualification, opt-out, truthful-claims, handoff policy, dynamic variables, and sandbox acceptance steps.
- The private audit-fix also landed: repository/legacy KB seed resolution, honest transcript acceptance behavior, real simulation fabricated-stat detection, and AGY worker cancellation UI.

## Commands and observed results

- `npm run lint` — PASS (`tsc --noEmit`, 0 errors).
- `npx vitest run src/test/sim-violations.test.ts src/test/cartesia-adapter.test.ts src/test/providers.test.ts src/test/warroom-logic.test.ts --run` — PASS: 4 files, 27 tests.
- `npm test -- --run` — PASS after the selective private audit-fix: 28 files, 193 tests.
- `npm run build` — PASS after the selective private audit-fix: Vite build, 1,755 modules transformed.
- `cargo +stable-x86_64-pc-windows-gnu test -p kb-core -p hiring-core` after the selective audit-fix — PASS: hiring-core 33, kb-core 14, acceptance 1; 48 tests total.
- `git diff --check` — PASS.

## Not run by design

- No live Cartesia WebSocket/API E2E: a published agent, API key, audio loop, consent, and jurisdiction approval are required.
- No customer outbound dialing, autonomous campaign loop, MSVC installation, installer build, or code-signing claim.
- App-crate relay unit tests are present in `src-tauri/src/relay/mod.rs`. Attempted `cargo +stable-x86_64-pc-windows-gnu test --lib` but it was blocked before project compilation by a rustc 1.98.1 internal compiler error in dependency `toml_parser` (`could not resolve trait item being implemented`); no relay-test result is claimed.

## Graph evidence

- `graphify update .` — PASS: AST-only rebuild, 125/125 uncached code files extracted, 1,350 nodes, 2,598 edges, 95 communities; `graphify-out/graph.json`, `graph.html`, and `GRAPH_REPORT.md` updated.

The implementation is still sandbox-only until live provider and Windows release gates are separately approved.
