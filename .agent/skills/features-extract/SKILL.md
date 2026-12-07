---
name: features-extract
description: Extract a feature inventory from any codebase, folder of code, or GitHub repository into a features document with stable feature identifiers, descriptions, dependency lists, implementation files, and mermaid diagrams. Use when the user asks to "extract features", "document the features", "inventory the codebase", or produce a features.md-style catalog of what code exists and how it wires together.
---

# Extract Features Skill

Produce a human-readable feature catalog of a codebase by systematic folder-by-folder analysis. The output is a single Markdown document where every feature has a stable identifier (`F-XXX-NNN` style) that humans and agents can cite in later work (plans, deployment analysis, grooming).

## Artifacts produced

```mermaid
flowchart LR
  A[Phase 0: ID scheme + doc skeleton] --> B[Pass 1: folder-by-folder entries]
  B --> C[Pass 2: dependencies + ID reconciliation]
  C --> D[validated features document]
```

The process produces exactly one artifact: the features document — header with provenance (source root, date, scope, exclusions), the identifier-scheme table, per-section feature entries, and inline mermaid diagrams. It is written incrementally so the file itself is the progress record; at completion it must also be self-consistent (all IDs resolve, counts match, fences balanced).

---

## Inputs

The user describes WHAT to extract. Acceptable input forms:

1. **Whole-codebase sweep** — "analyze the features in this repo": enumerate all source folders and sweep every one.
2. **Folder/file set** — "features in `src/layers` and `server/providers`": sweep only the listed paths.
3. **Call-tree walk** — "features reachable from `src/main.ts`": seed on the root file and follow imports/entrypoints outward.
4. **Path trace** — "features on the path from the flights UI to the OpenSky API": trace one frontend-to-backend execution path and document the features it crosses.

If the input is ambiguous, ask which form applies before proceeding.

The user may also constrain what counts as a feature (e.g. "user-facing only", "include npm-script features", "ignore tests").

---

## Mandatory confirmation gate

Before ANY analysis or file writes:

1. **Explain the process to the user** — briefly state: inputs understood, folders to be swept (or entrypoints to be walked), the ID scheme that will be used, the entry format, that the document is written incrementally (progress visible in the file), and that a second pass fixes cross-feature dependencies.
2. **Confirm the output location and filename** — propose a default (`docs/features/features.md` under the target repo, or `./features.md` for a loose folder); ask for a different path/name if the user prefers something else. Never assume `features.md` is wanted.
3. **Wait for explicit confirmation** ("go ahead", "yes") before running. If the user redirects, adjust scope/location and re-confirm.

---

## Process

### Phase 0 — Setup

1. Enumerate the in-scope directory tree (top two levels), plus manifest files (`package.json`, `Cargo.toml`, `pyproject.toml`, `go.mod`…) for scripts and dependency features.
2. Exclude generated/vendor folders by default: `node_modules`, `dist`, `build`, `out`, `target`, `.git`, `vendor`, docs/pinokio-style meta dirs — unless the user's scope says otherwise.
3. Design the **ID scheme**: a short prefix per top-level feature area, e.g. `F-APP-*` (app shell), `F-LYR-*` (layers), `F-API-*` (backend routes), `F-UI-*` (interface), `F-OPS-*` (scripts/tooling). Record it at the top of the document as a table — `| Prefix | Features | Scope | Domain |` — where Features is the count of `###` entries under the prefix (filled/updated in Pass 2, verified against actual headings) and Scope is the code paths the prefix covers. A prefix documented as a section-only group entry (e.g. a single grouped npm-scripts feature) notes `(group)` for its count.
4. Create the output file immediately with a header containing provenance — source root, date, in-scope paths, exclusions — plus the ID-scheme table, so progress is visible from the start and downstream consumers can judge catalog freshness.

### Phase 1 — Folder-by-folder sweep (Pass 1)

Work one folder/subfolder at a time; never try to hold the whole tree in one pass.

Per folder:

1. **Inspect real files before documenting.** Read entrypoints (`index.*`, `main.*`, package exports), skim file headers/doc-comments, list the folder contents. Document only verified behavior — never invent capabilities from a filename.
2. **Decide feature granularity.** A feature is a cohesive capability with an owner boundary (a layer, a service, a route group, a UI surface, a pipeline). When a folder is one capability, one entry; when it is a family (e.g. 24 sibling layers), give each member an entry but share the description pattern.
3. **Append entries to the document in small chunks** (≤ ~150 lines per write). After every append, `tail` the file: heredocs and large writes can truncate mid-entry. If truncated, cut back to the last complete entry and re-append.
4. **Write dependencies as you discover them** — cite other feature IDs or file paths even if the referenced feature is not yet defined; Pass 2 reconciles them.

### Phase 2 — Cross-feature pass (Pass 2)

1. Trace execution flows end-to-end for the major features (user action → UI → client service → API route → upstream → render), refining each entry's usage/dependency list.
2. **Reconcile identifiers**: extract every `F-*` token referenced and every ID defined; any referenced-but-undefined ID must be remapped to an existing ID or get a new (possibly small) entry. See `scripts/check_feature_refs.sh` for an automated check.
3. Verify document health: balanced code fences, no duplicate headings, no truncated trailing entry, IDs consistent with the declared scheme, and the ID-table Features column matching actual `###` heading counts (run `scripts/feature_stats.sh <file>` to recount).
4. Spot-check implementation paths: a sample of cited files per section must exist on disk — entries cite real paths, not reconstructed ones.

---

## Feature entry format

Every feature uses this exact shape:

````markdown
### F-AREA-NAME — Human-readable name

**Description.** What the feature does, in 2–4 sentences. Accurate and concrete — what it does, not what the folder happens to contain.

**Usage / dependencies.** Who uses it (feature IDs, UI entry points, user actions) and what it depends on (feature IDs, routes, services, files) — written so a reader can draw the dependency graph by hand.

**Implementation.** `path/to/file.js`, `path/to/dir/*` — real paths only.

```mermaid
flowchart LR
  U[user/entry point] --> F[feature]
  F --> D[dependency]
  F --> O[output surface]
```
````

Mermaid diagrams: include for major/orchestrating features; optional for small leaf features. Keep them ≤ 6 nodes — readability over completeness.

Feature headings use `###` under `## F-AREA — Section name` section headers, so IDs can be grepped and cross-referenced.

---

## Writing discipline (learned failure modes)

- **Write incrementally, verify every append.** A single giant write WILL truncate mid-entry on large sweeps; small chunks + `tail` checks prevent silent loss.
- **Keep entries compact.** 8–15 lines of prose per feature; the document is a catalog, not a code walkthrough.
- **Cite paths, not guesses.** Every claim ties to a file that was opened.
- **Group families.** Identical-structure siblings (per-layer entries, per-route providers) share a description template but keep separate IDs.
- **Local-only features still count** (dev endpoints, hardware-bound features) — mark them; they matter for deployment/portability analysis.
- Note test files and npm scripts as evidence/support, not standalone features (unless a script IS a user-facing feature, e.g. `npm run mcp`).
- **Resume protocol**: on re-entering an interrupted extraction, treat the document as the source of truth — `tail` to find the last complete entry, continue the sweep from the folder after it, and do not re-derive coverage from chat memory.

---

## Completion checklist

- [ ] Every in-scope folder has at least one feature entry or an explicit "no feature" note.
- [ ] All `F-*` references resolve to definitions (run `scripts/check_feature_refs.sh <file>` or the equivalent inline grep).
- [ ] Code fences balanced (`grep -c '^```'` is even).
- [ ] File ends on a complete entry (last lines are a finished section).
- [ ] ID scheme table present (Prefix | Features | Scope | Domain) with counts verified against headings.
- [ ] Provenance header present (source root, date, scope, exclusions).
- [ ] Sampled implementation paths exist on disk.
- [ ] Report to the user: line count, feature count per section, and any scope exclusions.
