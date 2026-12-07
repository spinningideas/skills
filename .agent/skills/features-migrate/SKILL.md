---
name: features-migrate
description: Migrate features cataloged in a features.md document (produced by the features-extract skill) into a target application, typically a React + Tailwind + shadcn/ui frontend with an Express/Node backend. Produces a tracked migration plan with task identifiers and statuses per feature, then executes the migration task by task while keeping the plan updated. Use when the user asks to "migrate features", "port features to React/Express", or "create a migration plan from features.md".
---

# Features Migrate Skill

Turn a feature catalog (`features.md`, produced by the `features-extract` skill) into an executed migration: classify each feature for portability, generate a task-tracked migration plan in the `feature-groom` task format, then implement tasks in dependency order inside the target app, updating task statuses in the plan document as work proceeds.

The plan document IS the tracker: every task has an identifier traceable to a feature ID and a status field updated in place — never tracked only in chat.

## Artifacts produced

```mermaid
flowchart LR
  A[Phase A: conventions audit] --> B[Phase B: classification + feature contracts]
  B --> C[Phase C: migration plan]
  C --> R[review checkpoint]
  R --> D[Phase D: executed tasks in target app]
  D --> E[Phase E: coverage matrix + report]
```

Every run produces, in order: a **target conventions section** (with canonical example snippets), a **feature classification table** (disposition + mapping per feature), an **API contract section** (endpoint/DTO surface FE and BE agree on), the **tracked task list** (the plan's core), the **migrated code** in the target app, and a **coverage matrix** (feature → tasks → files → verification status).

---

## Inputs

1. **Feature catalog** — path to the `features.md` to migrate (required; ask if missing). Optionally a subset: feature IDs or section prefixes to include/exclude.
2. **Source codebase** — root of the repo the catalog describes (for reading the real implementation files each entry cites).
3. **Target application** — root of the React + Tailwind + shadcn/ui + Express/Node app to migrate into. May be an existing app with established conventions (the common case) or a scaffold to be created.
4. **Target stack confirmation** — default is React + Tailwind + shadcn/ui frontend and Express/Node services backend. If the target differs (Next.js, Fastify, no shadcn), capture the actual stack from its manifests instead of assuming.
5. **Output location** — the migration plan path. Default proposal: `docs/migration/migration-plan.md` inside the target app; confirm name/location with the user.

---

## Mandatory confirmation gate

Before ANY analysis or file writes:

1. **Explain the pipeline** — state the inputs understood, that Phase A audits the target app's conventions, Phase B classifies each catalog feature for portability, Phase C writes the task plan, and Phase D executes tasks marking statuses live in the plan file.
2. **Confirm**: features.md path, source repo path, target app path, plan output path/name, feature scope (all vs subset), and whether to stop after the plan (plan-only mode) or proceed into implementation.
3. **Wait for explicit confirmation** before running.

---

## Process

### Phase A — Target-app convention audit

Before planning, learn how the target app actually builds things — the plan must emit tasks that follow THESE conventions, not generic ones. Record findings in a "Target conventions" section of the plan:

- Frontend: component layout (feature folders vs type folders), routing solution, state management (context/zustand/redux/none), data fetching pattern (fetch wrapper, react-query, hooks per service), how shadcn/ui components are organized (`components/ui/*` vs custom), Tailwind config and theme tokens, path aliases.
- Backend: Express structure (routers per domain? controllers/services split?), middleware conventions, error handling shape, config/env pattern, CORS, how `/api` routes are mounted.
- Shared: TypeScript vs JS, module system, how FE talks to BE (proxy, env base URL), whether a shared types location already exists (`types/`, `packages/types`, `shared/`), test setup, package.json scripts.

Also capture 1–2 canonical example snippets — a representative React component and a representative Express router/service, copied verbatim into the plan — so every task has a concrete style target to follow, not just prose descriptions.

If the target app is empty/scaffold-only, note that and propose conventions (React + Vite + Tailwind + shadcn/ui, Express with per-domain routers, shared types package or folder) — confirm with the user before planning.

### Phase B — Feature classification & mapping

First, a **catalog freshness check**: features.md may predate the source repo — spot-check that cited implementation files still exist and entries aren't stale before trusting them; flag discrepancies in the plan's Notes.

Then read the ID table and every feature entry. For each feature, decide a **disposition** and a **target mapping**:

| Disposition | Meaning |
|---|---|
| `PORT` | Re-implement in the target stack |
| `ADAPT` | Port with changes (e.g. Cesium-specific rendering replaced by standard UI, WebSocket→polling) |
| `SPLIT` | One source feature becomes several target tasks |
| `DEFER` | Not portable now — record the reason (hardware-bound, dev-only tooling, upstream contract) |
| `SKIP` | Out of scope per user |

For each PORT/ADAPT/SPLIT feature, extract a **feature contract** before mapping — the behavioral specification the target artifact must satisfy: API surface (method, path, request/response shapes), UI surface (what renders, states, empty/error/loading), data model/entities, upstream dependencies, and behavioral quirks worth preserving — and its **done evidence**: the concrete, demonstrable artifact that proves the feature works in the target app (a rendered screen, a responding endpoint exercised with curl, a passing test, a CLI output). This contract goes in the classification table's Notes or the task body and is what acceptance criteria are written against. Record **parity notes** — intended behavioral deltas vs the source (simplifications, dropped capabilities) — so reviewers know what "migrated" means when it isn't identical.

Map each ported feature onto target elements: React components/hooks/pages, Express routers/services, shared types, assets. Use the features.md dependency lists to build the ordering: foundations (shared services, types, API client) before consumers (UI features). Run `scripts/features_to_tasks.mjs <features.md>` to emit the initial classification table + task skeleton, then fill in mapping and dispositions from actual source-file inspection — never map a feature you haven't opened at least one implementation file for.

### Phase C — Migration plan document

Write the plan using the `feature-groom` task format (see `.agents/skills/feature-groom/SKILL.md` for the full format and frontend/backend consideration checklists). Required sections:

```markdown
# <App> Feature Migration Plan

Source: <features.md path> (<source repo>)
Target: <target app> — <stack as audited>
Status legend: TODO | IN PROGRESS | DONE | BLOCKED | DEFERRED | SKIPPED

## Target conventions
<findings from Phase A>

## Feature classification
| Feature ID | Name | Disposition | Target mapping | Notes |

## API contract
<endpoint table: method, path, request shape, response shape, feature IDs — the agreed FE/BE surface>

The API contract is realized as code: a shared `types/` folder (or `packages/types` / existing shared location found in Phase A) containing per-feature DTO, request, and response types that BOTH frontend and backend import — e.g. `types/flights.ts` exports `FlightsResponse`, the Express route returns it typed, the React fetch hook consumes it. If the target has no shared types location, Phase 1 includes a `T-CONTRACT-TYPES` foundations task that creates it.

## Phase 1: Foundations
### Task T-<FEATUREID>-<n>: <name>
**Status: TODO**
<what to build>
**Feature:** F-XXX-YYY   **Depends on:** T-*, "none", or external
**Source refs:** <files in source repo being ported>
**Acceptance criteria / done evidence:** <verifiable checks AND the artifact that proves it: `curl /api/x` returns shape T, screen renders state Y, `npm test z` passes>
**Implementation Details:** <code shapes, conventions to follow>
**Files Affected:** <paths in target app>

## Phase 2: Backend services & routes ...
## Phase 3: Frontend components ...
## Phase 4: Integration & wiring ...
## Phase 5: Verification ...

## Implementation order
<ordered checkbox list of all task IDs>

## Questions
<ambiguities needing user decision>

## Files summary
<to create / to modify tables>
```

**Cross-cutting foundations**: every plan must explicitly answer — as an audited convention (Phase A) or a Phase 1 task — the horizontal concerns features assume silently: auth/session handling, API error response shape, env/base-URL config, loading + empty + error UI pattern, CORS. No feature task may assume one of these without it being resolved.

**Task ID scheme**: `T-` + feature ID + optional suffix for multi-task features — `T-LYR-FLIGHTS` (single task) or `T-VOICE-REALTIME-1`, `T-VOICE-REALTIME-2` (split). This keeps every task traceable to `features.md` and lets statuses aggregate back to feature coverage.

**Task granularity**: one task ≈ one coherent change (a service + route, a component + hook, a shared type block). Split a feature when FE and BE halves are independently implementable.

**Ordering rules**: shared types/services first; backend before the frontend that calls it; a feature's dependencies (from its features.md entry) must be DONE or in-flight before its tasks start; DEFERRED features get one line in the classification table, no tasks.

**Slicing**: after Phase 1 foundations, prefer vertical slices — implement a feature's route + service + component + integration as adjacent tasks so each feature is demonstrable end-to-end early — over purely horizontal phases (all backend, then all frontend). Keep the phase headings, but order tasks within them so whole features complete together.

### Plan review checkpoint

After Phase C writes the plan, pause and present it to the user for review: point at the file, summarize dispositions (port/adapt/defer counts) and phase structure, and ask for approval or edits before implementing. Even if the user approved plan-and-implement at the gate, they get this review moment; in plan-only mode, Phase C + this checkpoint is the entire deliverable.

### Phase D — Execution

If the user approved implementation after review (or at the gate):

1. **Slice zero first**: before bulk execution, pick one small, low-risk, low-dependency feature and run it end-to-end (types → route → component → done evidence). Its purpose is validating the plan itself — audited conventions, types folder, task granularity. If slice zero reveals plan defects, fix the plan before continuing; do not proceed task-by-task on a broken plan.
2. Work tasks in implementation order. Mark a task `IN PROGRESS` in the plan when starting and `DONE` only when its acceptance criteria are verified (route exercised, component rendered, test passing) — record the evidence briefly beside the status or in a task note (the curl output, the test name, the screen). Statuses update in the plan file, one task at a time.
2. Follow the audited target conventions exactly (component shape, fetch pattern, route mounting, import aliases). Do not copy source-repo code blindly — re-express the feature's behavior in the target stack; cite the source files each task was ported from in a code comment or the plan's notes column when non-obvious.
3. Never modify the source repo or the features.md during migration — they are read-only inputs.
4. If a task turns out to need an unplanned dependency or a user decision, mark it `BLOCKED`, add/update the Questions section, and continue with unblocked tasks — report blockers to the user, don't silently drop tasks.
5. DEFERRED features stay out of the build; if a ported feature degrades (e.g. no WebGL → simplified visual), say so in the task's notes.
6. **Decisions log**: when the user answers a Question, record the decision in the plan (a Decisions section) so resolved choices are never re-asked or contradicted later.
7. **Commit cadence** (if the target is a git repo): commit per completed feature or phase — task-level commits produce noise, uncommitted bulk work loses the status tracking value.
8. **Resume protocol**: on re-entering an in-progress migration (new session or after interruption), read the plan, spot-verify that DONE statuses still hold (files exist, app builds), resume at the first non-terminal task — never trust chat memory over the plan file.

### Phase E — Verification & completion

- Verify per-task as you go (build/typecheck/tests/lint per the target app's scripts); the migration is not DONE if the app doesn't build.
- Final pass: every task has a terminal status; classification table matches task statuses; a **coverage matrix** is appended to the plan — one row per feature: disposition, task IDs, files created, done evidence (what was shown to prove it works), parity notes — giving an auditable feature→artifact map.
- Report to the user: tasks completed per phase, blockers, deferred features with reasons, and how to run the migrated app.

---

## Writing discipline

- **Inspect before mapping.** A disposition or file mapping made without opening source files will be wrong; features.md tells you WHERE to look, not what the code does.
- **The plan is the tracker.** Status lives in the markdown, updated in place; keep exactly one task IN PROGRESS at a time.
- **Traceability is sacred.** Every task names its feature ID; every feature has a disposition. No orphan tasks, no unplanned features.
- **Conventions over cleverness.** When the source pattern doesn't exist in the target (middleware providers, Vite plugins), translate the *capability* into the target idiom (Express router, React hook) rather than recreating the source architecture.
- **Chunked writes.** Same rule as features-extract: append the plan in ≤150-line chunks and `tail` after each write.

---

## Completion checklist

- [ ] Plan document exists at the confirmed path with all required sections.
- [ ] Every catalog feature has a disposition in the classification table.
- [ ] Every PORT/ADAPT/SPLIT feature has ≥1 task; every task names a feature ID.
- [ ] Task statuses are current; at most one IN PROGRESS.
- [ ] Every task has acceptance criteria / done evidence and source refs.
- [ ] Every feature contract names its done evidence; the coverage matrix confirms it.
- [ ] Shared `types/` DTO folder exists (or reuse audited location) and FE/BE both import it.
- [ ] API contract section exists and FE/BE tasks are consistent with it.
- [ ] Implementation order respects feature dependencies; cross-cutting concerns resolved (convention or task).
- [ ] Slice zero planned as first executed task; resume/decisions/commit conventions stated.
- [ ] Target app builds/tests green after executed tasks (if implementation ran).
- [ ] Coverage summary and Questions section present.
