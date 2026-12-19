# GraphCreator spec

**Status:** spec agreed 2026-11-08; v1 implemented (waves 1–5, phases 1–9 done). The "Calm teal" redesign (5.7), agreed on 2026-11-08, is implemented (waves 6–8, phases 10–16 done). The light/dark toggle (wave 9, phase 17) is implemented. The top bar rework and double-click renaming (wave 10, phase 18) are implemented, as are the own theme store that replaced `next-themes` and Save opening the GraphCreator dialog (wave 11, phases 19–20). Undo/redo, image export and share links (wave 12, phases 21–23, agreed 2026-11-08; 4.10–4.12) are implemented. Causal analysis (4.13–4.14, 5.8; waves 13–15, phases 24–30) was agreed on 2026-11-09; it is implemented (waves 13–15, phases 24–30: contracts, the four analyses, canvas marking, the Analysis tab, integration and end-to-end tests). Import and export (dagitty details in 4.2, PDF, legend and dark theme in 4.11, the exchange formats in 4.15, the dialogs in 5.4; waves 16–18, phases 31–40) was agreed on 2026-11-09; waves 16–17 (phases 31–39: contracts, the six formats, dagitty details, the image scene with legend and theme, the PDF writer and the dialogs) are done, and so is wave 18 (phase 40: the real-tool reference and end-to-end tests); import and export is implemented. Lessons (the engine additions in 4.8 and 5.7.10, the Help menu and Lessons dialog in 5.7.11, the canvas pointer in 5.7.12, and the 14 lessons in [LESSONS.md](LESSONS.md); waves 19–21, phases 41–48) were agreed on 2026-11-09; they are implemented (waves 19–21, phases 41–48: the engine, the panel additions, the canvas pointer, the Help menu and Lessons dialog, the 13 lessons, and the end-to-end tests). Simulation details (4.16 and 5.9: level shares, functional form, edge sign and strength in the YAML file, read directly by synthetic-data tools, with the reader doc [FORMAT.md](FORMAT.md); waves 22–24, phases 49–56) were agreed on 2026-11-11 and are implemented (waves 22–24, phases 49–56: contracts, YAML, validation, the node and edge editors, canvas badges, image signs and FORMAT.md, and the end-to-end tests). Equal circles, the live name preview and the graph lock (4.17, 5.3, 5.7.6 and 5.10, for GitHub issues #3–#5; waves 25–27, phases 57–62) were agreed on 2026-11-13 and are implemented (waves 25–27, phases 57–62: the contracts, the canvas, the editors, the rail toggle, the images, and the end-to-end tests). Per-level edge signs on a nominal cause (4.16 and 5.9: every level of a cause carries its own sign, read against the average over its levels, with no reference level; waves 28–30, phases 63–66) were agreed on 2026-11-17 and are implemented (the model and the validator, the editor, the reader doc and the end-to-end tests). Display options (4.18 and 5.11: signs, sign colours, strength widths, form and type marks and dashed latent nodes, switched in a Display section of the Edit tab and shown on the canvas and in exported images; waves 31–33, phases 67–71) were agreed on 2026-11-17 and are implemented (waves 31–33, phases 67–71: contracts, the Display section and Export dialog, the canvas, the images, and the end-to-end tests). The "technical" restyle (5.7.3–5.7.4: Hanken Grotesk and JetBrains Mono, 2 px corners, uppercase mono labels, underline tabs; wave 34, phase 72) was agreed on 2026-12-18 and is implemented. The sidebar layout (5.1: a labelled sidebar in place of the top bar and tool rail, a header above the canvas, floating canvas controls and a side panel of cards, with draggable panel borders; wave 35, phases 73 and 74) was agreed on 2026-12-18 and is implemented. Sections 4.5–5.3 and 5.7 describe the app as it is now; 5.6 records the v1 look. This document is the brief for the implementation sessions: phases are grouped into waves (section 8); a wave can be built by parallel sub agents, one commit per phase. Medical codes (LOINC and other code books on nodes, UCUM units, lookup and checks through the US National Library of Medicine; waves 36–38, phases 80–88) were agreed on 2026-12-19 and are designed in [CODES_SPEC.md](CODES_SPEC.md); they are implemented. Deferred features are in [IDEAS.md](IDEAS.md). [research.md](research.md) is background reading only; where it disagrees with this spec, this spec wins.

## 1. Purpose

Epidemiologists draw causal DAGs (directed acyclic graphs) to reason about confounding and to report their assumptions. DAGitty is the standard tool, but it treats a DAG as a picture: nodes carry roles and positions, nothing more. GraphCreator is its own browser-based DAG editor in which the DAG is a **documented model**. Every variable can carry a type (quantitative, ordinal, nominal; a quantitative one also a subtype, continuous or discrete), ordered levels, a description and a unit, and every edge can carry evidence and a note. Its native format is a versioned YAML file. It is compatible with DAGitty through import and export of the dagitty text format, but it is not a DAGitty clone.

v1 delivers: drawing, typed variables and metadata, the YAML format, dagitty import/export and auto-layout. Causal analysis follows in waves 13–15 (4.13–4.14, 5.8). Simulation details that synthetic-data tools read from the YAML file follow in waves 22–24 (4.16, 5.9). Simulation-code export and everything else listed in [IDEAS.md](IDEAS.md) come later.

Constraints that hold for the whole project:

- **Licence: MIT.** No GPL code is bundled. In particular, DAGitty's `jslib` is not used; any algorithm is written here.
- **No backend.** The app is static files. Graphs live in the browser (localStorage) and in files the user downloads and opens. A graph's structure, descriptions, notes and evidence never leave the browser. To find and check codes, the browser asks the US National Library of Medicine directly: it sends codes, units, typed search words and the names of nodes opened in the editor, and nothing else. To learn how a LOINC code is measured, when NLM does not say, it sends the code, and nothing else, to HL7's terminology server tx.fhir.org ([CODES_SPEC.md](CODES_SPEC.md)).
- **Graph logic is pure TypeScript.** Everything under `src/model/` has no React, Zustand or DOM imports and is unit-tested with Vitest.

## 2. Overview

```
src/
  model/                 pure TS, no React
    schema.ts            Zod schema of the YAML file + constants (single source of truth for the file format)
    graph.ts             in-memory Graph types and pure operations (add/rename/update/remove, edge checks)
    cycle.ts             findCycle, reachability
    validate.ts          whole-graph validation: errors and warnings
    yaml.ts              parseYaml / toYaml
    dagitty.ts           parseDagitty / toDagitty / toDagittyIds
    layout.ts            autoLayout (dagre)
    nodeSize.ts          NODE_DIAMETER_PX and nodeLabel: one circle size, the label's wrapping and font size (5.7.6; phase 10, reworked in phase 57)
    result.ts            Result / Issue types
    analysis/            causal analysis: d-separation, adjustment sets, paths, independencies, instruments (4.13, phases 24–28)
    __fixtures__/        .dag.yaml and .dagitty.txt fixture files for tests; analysis/ holds the analysis gallery and reference.json (phase 24)
  store/
    graphStore.ts        Zustand store wrapping the model operations (4.6), with undo history (4.10, phase 21)
    uiStore.ts           canvas tool, connect source, welcome dialog, autosave status (4.7, phase 10)
    lessonStore.ts       active lesson and the set-aside user graph (4.8, phase 10); picks and progress (phase 41)
    lessonEvents.ts      app events recorded while a lesson runs (4.8, phase 41)
    autosave.ts          localStorage autosave (5.5)
  lessons/               lesson types, helpers, the tour and the 13 other lessons (5.7.10, LESSONS.md; phases 10, 41–47)
    lessonTestKit.ts     test-only helpers shared by the lesson tests: LESSONS.md parsing, scripted runs, analysis by name (phase 48)
  components/
    Canvas.tsx, SidePanel.tsx, NodeEditor.tsx, EdgeEditor.tsx, ListEditor.tsx,
    OpenDialog.tsx, CodeDialog.tsx, IssuesDialog.tsx                     (phase 18; were DagittyImportDialog/DagittyExportDialog)
    TopBar.tsx, ToolRail.tsx, useToolShortcuts.ts, SavedIndicator.tsx    (phase 12)
    InfoTip.tsx, RolePicker.tsx                                          (phase 13)
    WelcomeDialog.tsx                                                     (phase 14)
    LessonPanel.tsx                                                       (phase 15)
    canvas/CircleNode.tsx, canvas/FloatingEdge.tsx, canvas/canvas.css     (phase 11)
    ExportDialog.tsx                                                      (phase 22)
    SharedGraphDialog.tsx                                                 (phase 23)
    AnalysisPanel.tsx, useAnalysis.ts                                     (phases 24, 29)
    LessonsDialog.tsx                                                     (phase 44)
    (Toolbar.tsx, DagNode.tsx: v1 parts, deleted in phase 16)
    ui/                  shadcn/ui generated components
  lib/download.ts        downloadText / downloadBlob helpers for Save and Export
  lib/imageExport.ts     SVG, PNG and TikZ from the graph (4.11, phase 22)
  lib/shareLink.ts       share links: the graph compressed into the URL fragment (4.12, phase 23)
  lib/copy.ts            tooltip and role texts (5.7.8, phase 10)
  lib/geometry.ts        edge end points between circles (phase 11)
  lib/welcome.ts         first-visit flag for the welcome slides (phase 14)
  lib/lessonProgress.ts  finished lessons in localStorage (5.7.11, phase 41)
  App.tsx                layout: top bar; tool rail, optional lesson panel, canvas, side panel (5.1)
e2e/                     Playwright tests
scripts/dagitty-reference.R   dev-time only: writes the analysis reference answers with dagitty-R (phase 24)
```

Data flow: the UI calls store actions; store actions call pure functions in `src/model/` and replace `graph` with the returned value. React Flow's node and edge arrays are derived from `graph` on render; React Flow never owns the graph.

Stack: Vite 8, React 19, TypeScript (versions from the scaffold), `@xyflow/react` 12 (canvas), `zustand` 5 (state), `zod` 4 (schema), `yaml` (YAML 1.2 parse/stringify), `@dagrejs/dagre` (layout), Tailwind CSS v4 with shadcn/ui (components, `sonner` for toasts), Vitest (unit tests), Playwright (end-to-end tests), Prettier (formatting), oxlint (lint, from the scaffold).

## 3. Data model

The node types and the file format version were changed by [CODES_SPEC.md](CODES_SPEC.md) 3.8 (wave 42): the four types `categorical`, `ordinal`, `continuous` and `discrete` (key `var_type`, format `graphcreator/0.1`) became the three types `quantitative`, `ordinal` and `nominal` (key `type`) with an optional `subtype` (`continuous` or `discrete`) on quantitative nodes, in format `graphcreator/0.2`. This document describes the new types throughout; its decision table (section 7) keeps the old ones as history.

### 3.1 Constants (`src/model/schema.ts`)

```ts
export const SCHEMA_ID = 'graphcreator/0.2'
export const KNOWN_SCHEMAS = ['graphcreator/0.1', 'graphcreator/0.2'] as const   // 0.1 is upgraded on open (4.1)
export const ROLES = ['exposure', 'outcome', 'latent', 'adjusted', 'selected', 'other'] as const
export const NODE_TYPES = ['quantitative', 'ordinal', 'nominal'] as const
export const LEVELED_TYPES = ['ordinal', 'nominal'] as const   // may have levels
export const SUBTYPES = ['continuous', 'discrete'] as const    // only on quantitative nodes
export type Role = (typeof ROLES)[number]
export type NodeType = (typeof NODE_TYPES)[number]
export type Subtype = (typeof SUBTYPES)[number]
export function isLeveledType(t: NodeType | undefined): boolean   // ordinal or nominal
export function isQuantitative(t: NodeType | undefined): boolean  // may have a unit and a subtype
export function fromVarType(value: unknown): { type: NodeType; subtype?: Subtype } | null   // a 0.1 var_type value, by the table of 4.1
```

Phase 49 adds `SIGNS`, `STRENGTHS`, `FORMS`, their types and `EdgeSign` (4.16).

### 3.2 In-memory graph (`src/model/graph.ts`)

The in-memory model gives every node and edge an internal `id` (stable across renames, never written to files). Files refer to nodes by name.

```ts
export interface GNode {
  id: string              // internal, e.g. 'n1'; created by newId()
  name: string            // any text; trimmed, non-empty, unique (case-sensitive)
  role: Role              // default 'other'
  type?: NodeType         // undefined = untyped (allowed, warned)
  subtype?: Subtype       // only when type is quantitative
  levels?: string[]       // only when type is ordinal/nominal; order is meaningful
  description?: string
  unit?: string           // only when type is quantitative
  pos: { x: number; y: number }   // canvas px, top-left of the node box (React Flow convention)
}
export interface GEdge {
  id: string              // internal, e.g. 'e1'
  source: string          // GNode.id
  target: string          // GNode.id
  evidence: string[]      // free text, e.g. 'PMID:123', 'doi:10.1/x'; may be empty
  note?: string
}
export interface Graph {
  name?: string           // graph title
  nodes: GNode[]          // order is preserved and used by exports
  edges: GEdge[]
}
```

Rules:

- **Names** are compared after `trim()` and are case-sensitive (`Age` and `age` are different nodes). Empty names are invalid.
- **Edges** are directed only. A self-edge (`source === target`), a duplicate edge (same source and target) and any edge that closes a directed cycle are invalid.
- **Roles:** exactly one per node. Any number of nodes may be exposure or outcome; no warning.
- **Types** are optional. `levels` may exist only for ordinal/nominal; `unit` and `subtype` only for quantitative.
- Optional string fields are stored as `undefined`, never as `''` (editors convert an emptied field to `undefined`).
- **Simulation details** (phase 49): `GNode.shares` and `form`, and `GEdge.sign` and `strength`, with their rules in 4.16.
- **Graph lock** (phase 57): `Graph.locked?: boolean`, stored as `true` or absent, never `false`. A locked graph is read-only; the rules are in 4.17.

### 3.3 Results and issues (`src/model/result.ts`)

```ts
export interface Issue { message: string; line?: number; path?: string; nodeId?: string }  // nodeId: added in phase 3
export type Result<T> =
  | { ok: true; value: T; warnings: Issue[] }
  | { ok: false; errors: Issue[] }
```

Every parser and every operation that can fail returns a `Result`. `nodeId` is set on issues about one node (the `validateGraph` warnings), so the UI can select that node. Messages are complete sentences shown to the user verbatim (e.g. `Node name "Age" is used more than once.`).

## 4. Formats and interfaces

### 4.1 YAML file (native format)

Saved as `<slug>.dag.yaml`, where `<slug>` is the graph name lower-cased with runs of characters outside `[a-z0-9]` replaced by `-` and leading/trailing `-` trimmed (empty → `graph`). Open accepts `.yaml` and `.yml`.

```yaml
schema: graphcreator/0.2
name: Smoking and birth weight
nodes:
  - name: Maternal smoking
    role: exposure
    type: nominal
    levels: [never, former, current]
    description: Self-reported during pregnancy
    pos: [0, 0]
  - name: Birth weight
    role: outcome
    type: quantitative
    subtype: continuous
    unit: g
    pos: [300, 0]
  - name: SES
    type: ordinal
    levels: [low, mid, high]
    pos: [150, -120]
  - name: Genetic factors
    role: latent
    pos: [150, 120]
edges:
  - from: SES
    to: Maternal smoking
    evidence: ["PMID:123", "doi:10.1000/xyz"]
    note: Well established
  - from: Maternal smoking
    to: Birth weight
  - from: SES
    to: Birth weight
  - from: Genetic factors
    to: Birth weight
```

| Field | Type | Required | Rules |
|---|---|---|---|
| `schema` | string | yes | Must be in `KNOWN_SCHEMAS`. Missing → error `This file has no "schema" line, so it is not a GraphCreator file.` Unknown → error `This file uses format "<value>", which this version of GraphCreator cannot read.` |
| `name` | string | no | Graph title. |
| `nodes` | list | no (default `[]`) | |
| `nodes[].name` | string | yes | Trimmed; non-empty; unique. |
| `nodes[].role` | enum `ROLES` | no (default `other`) | Not written when `other`. |
| `nodes[].type` | enum `NODE_TYPES` | no | Not written when untyped. |
| `nodes[].subtype` | enum `SUBTYPES` | no | Only for quantitative, else error. |
| `nodes[].levels` | list of strings | no | Only for ordinal/nominal, else error. Written in flow style. |
| `nodes[].description` | string | no | |
| `nodes[].unit` | string | no | Only for quantitative, else error. |
| `nodes[].pos` | `[x, y]` numbers | no | Written in flow style, rounded to integers. |
| `edges` | list | no (default `[]`) | |
| `edges[].from`, `edges[].to` | string | yes | Must name existing nodes (after trim). |
| `edges[].evidence` | list of strings | no | Not written when empty. Flow style. |
| `edges[].note` | string | no | |

Unknown keys at any level are errors (Zod `.strict()`), so typos are caught: `Unknown field "nodse" at top level.`

Phase 50 adds `nodes[].shares`, `nodes[].form`, `edges[].sign` and `edges[].strength`, as well as YAML 1.1-safe quoting of text (4.16 "File").

Phase 57 adds the top-level `locked` key: a boolean, written as `locked: true` after `name` only when the graph is locked (4.17 "File").

`src/model/schema.ts` exports `GraphFileSchema` (Zod) and `type GraphFile = z.infer<typeof GraphFileSchema>`. No hand-written type duplicates the file shape.

#### `parseYaml(text: string): Result<Graph>` (`src/model/yaml.ts`)

1. Parse with `yaml`'s `parseDocument`. Syntax errors → issues with `line` (1-based); stop.
2. Upgrade a 0.1 file with `upgradeFile` (below), then check `schema` (rules above); stop on failure.
3. Validate with `GraphFileSchema.safeParse`. Map each Zod issue to an `Issue` whose `path` is the dotted path (`nodes.2.type`) and whose message names the node where possible (`Node "SES": type must be one of quantitative, ordinal, nominal.`); stop on failure.
4. Semantic checks, **all collected, not stopping at the first**: empty or duplicate names; `from`/`to` naming no node; self-edges; duplicate edges; `levels` on a non-leveled type or untyped node; `unit` or `subtype` on a node that is not quantitative; a directed cycle (message lists the path, see 5.3).
5. If any errors: return `{ ok: false, errors }`; nothing is loaded.
6. Build the `Graph` with fresh internal ids. If any node lacks `pos`, run `autoLayout` on the whole graph and add the warning `Some nodes had no position, so the graph was laid out automatically.`
7. Add `validateGraph` warnings (4.4) and return.

Details fixed in phase 4:
- Step 4's semantic errors come from `validateGraph` (4.4 wording and order). The exception is an edge naming a missing node, which gets `The edge from "Age" to "Smokng" refers to "Smokng", but there is no node with that name.` with `path` (`edges.0.to`) and `line`, placed before the cycle error.
- Syntax errors: `The file is not valid YAML: <parser message>.` with `line`; duplicate keys count as syntax errors. An empty file or a file that is not a map gets the missing-schema error.
- Zod messages start with `Node "SES": ` (or `Node 2: ` when the name is unknown) or `Edge from "A" to "B": `; e.g. `Unknown field "nodse" at top level.`, `Node "SES": unknown field "colour".`, `Node 2: name is missing.`, `Node "A": item 2 of levels must be text.`, `pos must be a list of two numbers, like [0, 0].` Each has a dotted `path` and, when found, a `line`.
- Empty or whitespace-only `description`, `unit`, `note` and graph `name` are read as absent (rule 3.2) before the levels/unit checks.

Upgrade of 0.1 files (wave 42, [CODES_SPEC.md](CODES_SPEC.md) 3.8): `upgradeFile(data: unknown): unknown` (exported from `yaml.ts`) returns a map whose `schema` is `graphcreator/0.1` as a copy with `schema: graphcreator/0.2`, and in every node map that has `var_type` replaces that key, in its place, by `type` and `subtype` through `fromVarType`:

| 0.1 `var_type` | 0.2 `type` | 0.2 `subtype` |
|---|---|---|
| `categorical` | `nominal` | |
| `ordinal` | `ordinal` | |
| `continuous` | `quantitative` | `continuous` |
| `discrete` | `quantitative` | `discrete` |

Any other value is left as `var_type`, so the file fails with the unknown-key error. A 0.1 file with a `type` or `subtype` key fails the same way (`Node "A": unknown field "type".`), and so does a 0.2 file with `var_type`. There is no warning or notice; `toYaml` writes 0.2, so saving finishes the upgrade. Autosave and share links are YAML read by `parseYaml`, so they upgrade the same way.

#### `toYaml(graph: Graph): string`

Writes keys in the order of the table (`schema`, `name`, `nodes`, `edges`; node keys `name, role, type, subtype, levels, description, unit, pos`; edge keys `from, to, evidence, note`), omits undefined, default and empty fields as stated, uses flow style for `levels`, `pos` and `evidence`, and ends with a newline. For a canonical file, `toYaml(parseYaml(text).value) === text`. Evidence items are always double-quoted (as in the example); `levels` use plain style. `nodes:` and `edges:` are always written (`[]` when empty); `levels` are written whenever defined. Edges with missing endpoints are skipped, `-0` is written as `0`, long lines are not folded. Fixtures in `src/model/__fixtures__` are excluded from Prettier (`.prettierignore`), which would otherwise rewrite their quoting.

### 4.2 dagitty text format (exchange format)

#### `parseDagitty(text: string): Result<Graph>` (`src/model/dagitty.ts`)

An own, MIT-licensed tokenizer and recursive-descent parser for this subset:

```
file      := [ graphType [ name ] '{' ] stmt* [ '}' ]      // header optional, as in dagitty
graphType := 'dag'                                         // anything else is rejected
stmt      := ( vertexStmt | edgeStmt | graphAttr ) [ ';' ]  // newlines also separate statements
vertexStmt:= id [ '[' attrs ']' ]
edgeStmt  := operand ( edgeOp operand )+ [ '[' attrs ']' ]
operand   := id | '{' id* '}'
edgeOp    := '->' | '<-'
graphAttr := 'bb' '=' string                               // ignored silently
attrs     := attr ( ',' attr )*
attr      := key [ '=' value ]
id        := bareword [0-9A-Za-z_.]+ | quoted string "..." with \" escapes
```

Semantics:

- A node is created the first time its id appears (in a vertex or edge statement). Repeated vertex statements merge their attributes.
- Role attributes: `exposure`, `outcome`, `latent`, `adjusted`, `selected`. No role → `other`. **More than one role on a node is an error**: `Node "x" has more than one role (exposure, adjusted); GraphCreator allows one role per node.`
- `pos="x,y"` → `pos = { x: x * 100, y: y * 100 }` (`DAGITTY_PX_PER_UNIT = 100`), rounded to 0.001 px. dagitty's y grows downward like screen coordinates (confirmed in phase 5 from dagitty's GUI coordinate mapping and its example models), so there is no flip.
- `label="..."` → the node's name; without a label the name is the id.
- Any other vertex attribute, and any edge attribute, is ignored with one warning per key: `Ignored DAGitty attribute "beta" (not used by GraphCreator).`
- `a -> b -> c` adds `a→b` and `b→c`. `a <- b` adds `b→a`. `{a b} -> c` adds `a→c` and `b→c`; groups work on either side.
- Duplicate edges are merged silently (dagitty does the same). Self-edges and cycles are errors.
- **Rejected with an error naming the line**: `<->`, `--`, `@-`/`-@`/`o-` style edges, graph types `pdag`, `mag`, `pag`, `graph`, `digraph`, and any token the grammar does not allow. Example: `Line 3: bidirected edges (<->) are not supported yet. GraphCreator v1 supports directed edges only.`
- If any node lacks `pos`, `autoLayout` the whole graph and add the same warning as for YAML.
- If every node has a `pos` but two circles overlap (their centres are closer than one node diameter), every position is multiplied by one factor so the closest pair ends up two diameters apart, with the warning `The nodes were close together, so their positions were spread out.` If two nodes share a position, or the factor would be above 20, the graph is laid out with `autoLayout` and the warning `Some nodes overlapped, so the graph was laid out automatically.`
- Imported nodes have no type, so `validateGraph` warnings for untyped nodes follow.
- On name collisions after applying labels (two ids with the same label), error: `Two DAGitty nodes have the label "Age".`

Details fixed in phase 5:
- Further messages, following the `<->` template: `Line N: undirected edges (--) are not supported yet. GraphCreator v1 supports directed edges only.`; `Line N: edges with circle marks (@->) are not supported yet. GraphCreator v1 supports directed edges only.` (the operator as written); `Line N: graph type "pdag" is not supported. GraphCreator v1 supports dag graphs only.`; `Line N: "%" is not valid DAGitty syntax.`; `Line N: "x" is not valid here.`; `Line N: the text ends too early.`; `Line N: a quoted name or value is not closed (missing ").`; `Line N: a group { … } must be part of an edge, as in { a b } -> c.`; `Line N: pos="…" is not a valid position; DAGitty positions look like pos="1.5,-0.3".`; `Line N: label needs a value, as in label="Age".`
- Syntax errors stop at the first one; meaning-level errors (two roles, label collisions, self-edges, cycles, empty names) are all collected. Self-edge, cycle and empty-name messages come from `validateGraph`; its duplicate-name message is replaced by the label-collision error. The two-roles error and ignored-attribute warnings carry `line`.
- The parser unescapes `\"` and `\\` and keeps other backslashes; `toDagitty` escapes `\` as well as `"`.
- The graph name in `dag Name {` is ignored. A graph-type word is a header only when `{` (or a name and `{`) follows, so `dag -> graph` is an edge. A newline or `;` separates statements; one statement may span lines. Negative attribute values and an empty `[]` are accepted. Without spaces, `o->b` is read as a circle-mark edge (so a node named `o` needs spaces, which `toDagitty` writes anyway).

#### `toDagitty(graph: Graph, opts?: { details?: boolean }): string`

Plain dagitty; no GraphCreator metadata (types, levels, description, unit, evidence, note are not written). From phase 32, `details: true` adds them as `gc.*` attributes ("GraphCreator details in dagitty" below); the default (`false`) gives exactly the output described here.

```
dag {
Maternal_smoking [exposure,label="Maternal smoking",pos="0.000,0.000"]
Birth_weight [outcome,label="Birth weight",pos="3.000,0.000"]
SES [pos="1.500,-1.200"]
Genetic_factors [latent,label="Genetic factors",pos="1.500,1.200"]
SES -> Maternal_smoking
Maternal_smoking -> Birth_weight
SES -> Birth_weight
Genetic_factors -> Birth_weight
}
```

- One vertex line per node in `graph.nodes` order: `id [attrs]`, attrs in the order role (omitted for `other`), `label="..."` (only when the name differs from the id; `"` escaped as `\"`), `pos="x,y"` (px ÷ 100, 3 decimals).
- One edge line per edge in `graph.edges` order (edges with missing endpoints are skipped). The output ends with a newline and never writes `-0.000`.
- The graph name is not written.

#### `toDagittyIds(nodes: GNode[]): Map<string, string>`

Maps node id → dagitty id: replace whitespace runs with `_`, then every character outside `[0-9A-Za-z_.]` with `_`; empty result → `node`. Assign in node order; on collision append `_2`, `_3`, … (the first keeps the plain id). Each Unicode code point becomes one `_`. Exported ids always match dagitty's bareword pattern, so no quoting is needed on export. `graph` and `node` count as taken from the start (so they become `graph_2` and `node_2`, and an empty name `node_2`), because dagitty refuses them as variable names; phase 40 found this with dagitty-R. The exchange formats (4.15) use the same ids.

Round trip: `parseDagitty(toDagitty(g))` gives the same names (via `label`), roles, edges and positions (within 0.1 px) as `g`; metadata is lost by design. With `details: true` the metadata survives too: `toYaml(parseDagitty(toDagitty(g, { details: true })).value)` equals `toYaml(g)` without its name (dagitty files do not carry the graph name), up to positions within 0.1 px.

#### GraphCreator details in dagitty (phase 32)

dagitty allows any `key=value` attribute on nodes and edges, and dagitty-R (0.3.4, checked on 2026-11-09) keeps unknown ones and writes them back unchanged, so the GraphCreator metadata can travel inside a dagitty file. The attribute names carry the prefix `gc.` (a valid dagitty bareword), so they cannot clash with dagitty's own attributes.

```
dag {
Maternal_smoking [exposure,label="Maternal smoking",pos="0.000,0.000",gc.type="nominal",gc.levels="never;former;current",gc.description="Self-reported during pregnancy"]
Birth_weight [outcome,label="Birth weight",pos="3.000,0.000",gc.type="quantitative",gc.subtype="continuous",gc.unit="g"]
SES [pos="1.500,-1.200",gc.type="ordinal",gc.levels="low;mid;high"]
Genetic_factors [latent,label="Genetic factors",pos="1.500,1.200"]
SES -> Maternal_smoking [gc.evidence="PMID:123;doi:10.1000/xyz",gc.note="Well established"]
Maternal_smoking -> Birth_weight
SES -> Birth_weight
Genetic_factors -> Birth_weight
}
```

- **Node attributes**, after role, `label` and `pos`, in this order and only when set: `gc.type`, `gc.subtype`, `gc.levels`, `gc.description`, `gc.unit`. **Edge attributes**, in `[…]` after the edge, only when set: `gc.evidence`, `gc.note`. An edge without either has no `[…]`.
- **Lists** (`levels`, `evidence`) are one string with the items separated by `;`. Inside an item, `\` is written `\\` and `;` is written `\;` (`encodeList`, 4.15). The result is then escaped as any dagitty string (`\` → `\\`, `"` → `\"`). An empty list is not written.
- **Reading:** `parseDagitty` always reads the seven `gc.*` keys, with or without the option, and gives no warning for them. `gc.type` must be one of `NODE_TYPES` (else the error `Line N: gc.type must be one of quantitative, ordinal, nominal.`) and `gc.subtype` one of `SUBTYPES` (else `Line N: gc.subtype must be one of continuous, discrete.`). The old key `gc.var_type` of files exported before wave 42 is read too, through `fromVarType` (4.1); a value it does not know gives the `gc.type` error, and `gc.type` wins when both are present. `levels` and `unit` follow the rules of 3.2, checked by `validateGraph` as for YAML. An empty `gc.*` value counts as absent. Any other `gc.*` key gets the usual ignored-attribute warning. `gc.evidence` and `gc.note` on an edge written as a chain or group (`a -> b -> c [gc.note="x"]`) apply to every edge of the statement.
- The plain `toDagitty` example above stays the default output (phase 39 adds the checkbox, 5.4).

Details fixed in phase 32:
- An invalid `gc.type`, `gc.subtype` or `gc.var_type` is a syntax-level error: it stops at the first one, like an invalid `pos`, and carries `line`.
- A detail key without a value (`[gc.type]`), an empty value and a list that decodes to no items all count as absent. An empty value never clears a value set earlier.
- Repeated vertex statements and merged duplicate edges merge their `gc.*` attributes; a later non-empty value wins.
- Node detail keys on an edge, and edge detail keys on a node, get the usual ignored-attribute warning.
- Unquoted values (`gc.type=quantitative`) are accepted. A description or note containing a newline is written inside its quoted string, which the parser accepts across lines.

#### `detectFormat(text, fileName?)` and `parseGraphText(text, fileName?)` (`src/model/fileFormat.ts`, phase 18)

Open (5.4) takes either format. `detectFormat` returns `'yaml'` when the file name ends in `.yaml`/`.yml`, or when a line starts with one of the file's top-level keys (`schema:`, `name:`, `nodes:`, `edges:`); otherwise `'dagitty'` (dagitty's `dag { … }` header is optional, so it cannot be required). `parseGraphText` calls `parseYaml` or `parseDagitty` accordingly and returns its `Result<Graph>` unchanged. Phase 31 adds GML, DOT and networkx JSON (4.15 "Detection").

### 4.3 Graph operations (`src/model/graph.ts`, `src/model/cycle.ts`)

All pure; they return new objects and never mutate their input.

```ts
export function newId(prefix: 'n' | 'e', existing: Iterable<string>): string  // smallest unused 'n1', 'n2', …
export function emptyGraph(): Graph
export function defaultNodeName(graph: Graph): string                          // smallest unused 'Node 1', 'Node 2', …
export function addNode(graph: Graph, init: { pos: { x: number; y: number }; name?: string }): { graph: Graph; node: GNode }
export function renameNode(graph: Graph, nodeId: string, newName: string): Result<Graph>
export function updateNode(graph: Graph, nodeId: string, patch: Partial<Omit<GNode, 'id' | 'name'>>): Graph
export function removeNodes(graph: Graph, nodeIds: string[]): Graph           // also removes incident edges
export function moveNode(graph: Graph, nodeId: string, pos: { x: number; y: number }): Graph
export type EdgeCheck =
  | { ok: true }
  | { ok: false; reason: 'self' | 'duplicate' | 'cycle'; message: string; cycle?: string[] }
export function canAddEdge(graph: Graph, source: string, target: string): EdgeCheck
export function addEdge(graph: Graph, source: string, target: string): Result<Graph>
export function updateEdge(graph: Graph, edgeId: string, patch: Partial<Pick<GEdge, 'evidence' | 'note'>>): Graph
export function removeEdges(graph: Graph, edgeIds: string[]): Graph
export function findCycle(graph: Graph): string[] | null   // node ids, first id repeated at the end; null if acyclic
export function findPath(graph: Graph, from: string, to: string): string[] | null  // directed path of node ids
```

- `renameNode` trims; errors `A node needs a name.` and `There is already a node called "Age".` Renaming to the same name is ok. Edges reference ids, so they follow automatically.
- `updateNode` clears fields not allowed for the node's resulting type: quantitative or untyped drops `levels`; ordinal, nominal or untyped drops `unit` and `subtype`. Pass `type: undefined` to make a node untyped. Empty or whitespace-only `description` and `unit` become `undefined`; `updateEdge` does the same for `note`.
- `addNode` trims a given name; a missing or blank name gets `defaultNodeName`. It does not check uniqueness (callers pass fresh names).
- `canAddEdge` throws an `Error` on unknown node ids (a programming error, not a user error).
- `canAddEdge(s, t)` messages: self `A node cannot point to itself.`; duplicate `This edge already exists.`; cycle when `findPath(t, s)` exists: `A → B → C → A would form a cycle.` (names of s, then the path from t back to s, then s again).

### 4.4 Validation (`src/model/validate.ts`)

```ts
export function validateGraph(graph: Graph): { errors: Issue[]; warnings: Issue[] }
```

- Errors: everything listed in `parseYaml` step 4, applied to an in-memory graph (used by tests and by autosave loading). All are collected, in this order:
  - `A node has no name.` (per empty name)
  - `Node name "Age" is used more than once.` (once per duplicated name)
  - `Node "SES" has levels, but only ordinal and nominal variables can have levels.`
  - `Node "SES" has a unit, but only quantitative variables can have a unit.`
  - `Node "SES" has a subtype, but only quantitative variables can have a subtype.` (wave 42)
  - `Node "A" points to itself.` (per self-edge)
  - `The edge from "A" to "B" appears more than once.` (per repeat)
  - `An edge refers to a node that does not exist.` (once, for any dangling in-memory edge; `parseYaml` reports missing names more specifically)
  - `The graph has a cycle: A → B → C → A.` (one cycle, ignoring self-edges)
- Warnings (non-blocking, shown in the UI):
  - `Node "SES" has no variable type.` (one per untyped node)
  - `Node "SES" is nominal but has fewer than two levels.` (ordinal/nominal with 0–1 levels; says `ordinal` for ordinal nodes)
  - `Node "SES" has duplicate levels ("low").` (all duplicated levels, comma-separated)
- Phase 51 adds the simulation-detail errors and warnings of 4.16 "Validation".

### 4.5 Layout (`src/model/layout.ts`)

```ts
export function autoLayout(graph: Graph): Graph
```

v1 (until phase 16): uses `@dagrejs/dagre` with `rankdir: 'LR'`, `nodesep: 50`, `ranksep: 100`, every node `NODE_WIDTH × NODE_HEIGHT`. dagre returns centres; convert to top-left (`x - NODE_WIDTH / 2`, `y - NODE_HEIGHT / 2`) and round to integers. Deterministic for the same input.

**Redesign (phase 10):** nodes become circles whose size depends on the name (5.7.6). `autoLayout` gives each node a `d × d` box with `d = nodeDiameter(node.name)` and converts dagre's centre to the top-left of that box (`x - d / 2`, `y - d / 2`), rounded. `GNode.pos` keeps meaning "top-left of the node's box", so files and dagitty positions are unchanged. `NODE_WIDTH` and `NODE_HEIGHT` were removed in phase 16 together with their last users.

**Equal circles (phase 57):** every box is `NODE_DIAMETER_PX × NODE_DIAMETER_PX` (5.7.6), and the top-left is `x - NODE_DIAMETER_PX / 2`, `y - NODE_DIAMETER_PX / 2`, rounded.

### 4.6 Store API (`src/store/graphStore.ts`, phase 3)

```ts
export interface GraphState {
  graph: Graph
  selection: { kind: 'node' | 'edge'; id: string } | null
  focusNameOf: string | null                 // node whose name field should be focused next
  addNodeAt(pos: Position): string            // adds a node with defaultNodeName, selects it, sets focusNameOf; returns its id
  renameNode(nodeId: string, name: string): Result<Graph>  // applies on success, returns the model result
  updateNode(nodeId: string, patch: Partial<Omit<GNode, 'id' | 'name'>>): void
  moveNode(nodeId: string, pos: Position): void
  connect(source: string, target: string): EdgeCheck      // adds the edge when ok
  updateEdge(edgeId: string, patch: Partial<Pick<GEdge, 'evidence' | 'note'>>): void
  removeSelection(nodeIds: string[], edgeIds: string[]): void  // clears selection if it was removed
  select(selection: GraphState['selection']): void
  focusName(nodeId: string): void            // selects the node and sets focusNameOf (phase 18: double-click to rename)
  clearFocusName(): void
  replaceGraph(graph: Graph): void            // also clears selection and focusNameOf
  setGraphName(name: string): void            // blank → undefined
  layout(): void                              // graph = autoLayout(graph)
}
export const useGraphStore: UseBoundStore<StoreApi<GraphState>>  // zustand `create<GraphState>()(…)`
```

Initial state: `emptyGraph()`, no selection. Every action delegates to the pure functions of section 4 and replaces `graph`; none mutates. Autosave is not part of the store; phase 9 subscribes to it.

Details fixed in phase 3: `setGraphName` with a blank name removes the `name` key; any other name is stored as given (not trimmed). `removeSelection` clears `selection` when the selected node or edge no longer exists afterwards (including an edge removed with its node) and leaves `focusNameOf` alone. `connect` leaves `graph` unchanged when the check fails. `autoLayout` ignores edges whose endpoints don't exist.

**Redesign (phase 10):** `renameNode` keeps the circle's centre in place. On success it shifts `pos` by `(nodeDiameter(oldName) - nodeDiameter(newName)) / 2` on both axes, rounded, so a circle that grows does so around its centre. All other actions are unchanged. Phase 57 removes this shift, because every circle has the same size (5.7.6).

**Simulation details (phase 49):** `setLevels(nodeId, levels, origin)`, and `sign`/`strength` in `updateEdge`'s patch (4.16 "Store").

**Graph lock (phase 57):** `setLocked(on)`, and the rule that a locked graph changes through no action but `setLocked` and `replaceGraph` (4.17 "Store").

### 4.7 UI store (`src/store/uiStore.ts`, phase 10)

State that belongs to the editor, not to the graph. Never autosaved.

```ts
export type Tool = 'select' | 'add' | 'connect'
export type AutosaveStatus = 'on' | 'blocked' | 'paused'   // paused: a lesson is running
export interface UiState {
  tool: Tool                      // default 'select'
  connectFrom: string | null      // node id picked first in connect mode; null otherwise
  welcomeOpen: boolean            // WelcomeDialog visibility; default false
  welcomeSlide: number            // 0..3; default 0
  autosave: AutosaveStatus        // default 'on'; set by autosave.ts (phase 16)
  setTool(tool: Tool): void       // also clears connectFrom
  pickConnectSource(nodeId: string | null): void
  openWelcome(): void             // welcomeOpen = true, welcomeSlide = 0
  closeWelcome(): void
  setWelcomeSlide(index: number): void   // clamped to 0..3
  setAutosave(status: AutosaveStatus): void
}
export const useUiStore: UseBoundStore<StoreApi<UiState>>
```

Phase 49 adds `simulationOpen` (4.16 "UI store"). Phase 57 adds `namePreview` (4.17 "UI store"). Phase 67 adds `display` (4.18 "UI store").

### 4.8 Lesson store (`src/store/lessonStore.ts`, phase 10)

```ts
export interface LessonState {
  active: { lessonId: string; step: number } | null
  start(lessonId: string): void   // sets active first, then sets the user's graph aside and loads lesson.sample() via replaceGraph; step 0
  next(): void                    // step + 1 when the current step is done (isStepDone) and not the last
  back(): void                    // step - 1, at least 0
  exit(): void                    // restores the set-aside graph via replaceGraph, then active = null
}
export const useLessonStore: UseBoundStore<StoreApi<LessonState>>
export function isStepDone(): boolean   // current step's isDone(useGraphStore.getState().graph); true when no lesson  (phase 41: stepDone on lessonContext(), below)
```

The set-aside graph is held in module scope next to the store (not in the store's state), so autosave never sees it. `start` while a lesson is active first exits the old one. `start` with an unknown id throws `Unknown lesson "<id>".` before anything changes, so a running lesson keeps running. `next` on the last step calls `exit`, but like every step only once `isStepDone()` is true. Lessons are looked up in `LESSONS` (5.7.10).

#### Lesson engine additions (phase 41)

Steps can now check more than the graph, ask the user to pick a node, and point at nodes (5.7.10). The store and a small event log provide what they need.

```ts
// src/store/lessonEvents.ts (phase 41): no imports from the other stores, so any module can record events
export type LessonEventKind =
  | 'code-opened' | 'code-copied' | 'code-downloaded'   // CodeDialog; format: the ExportFormat ('yaml', 'dagitty', 'gml', …)
  | 'export-copied' | 'export-downloaded'               // ExportDialog; format: 'svg' | 'png' | 'pdf' | 'tikz'
  | 'link-copied'                                       // Share, after the clipboard write succeeded
  | 'undo'                                              // graphStore.undo, when it changed the graph
  | 'edge-refused'                                      // Canvas refused a connection; format: the EdgeCheck reason ('self' | 'duplicate' | 'cycle')
export interface LessonEvent { kind: LessonEventKind; format?: string }
export const useLessonEvents: UseBoundStore<StoreApi<{ recording: boolean; events: LessonEvent[] }>>
export function lessonEvent(event: LessonEvent): void      // appends while recording; a no-op otherwise
export function startRecording(): void                      // recording = true, events = []
export function clearEvents(): void                         // events = []
export function stopRecording(): void                       // recording = false, events = []

// src/lessons/types.ts: the context a step's check sees (type-only imports)
export interface LessonContext {
  graph: Graph
  selection: Selection                       // graphStore (4.6)
  sidePanelTab: SidePanelTab                 // uiStore (4.14)
  analysisOn: Record<AnalysisKey, boolean>   // uiStore (4.14)
  events: readonly LessonEvent[]             // recorded since the current step began
}

// src/store/lessonStore.ts additions
export interface LessonState {
  // … active, start, next, back, exit as above
  wrongPicks: string[]      // names of the wrongly picked nodes in the current step, oldest first
  revealed: boolean         // Show answer was used in the current step
  done: ReadonlySet<string> // ids of finished lessons; initial value readLessonsDone(safeLocalStorage())
  revealAnswer(): void      // selects the node named pick.answers[0] with graphStore.select, sets revealed
}
export function lessonContext(): LessonContext   // built from the stores at call time
export function isStepDone(): boolean            // stepDone(current step, lessonContext()); true when no lesson
```

- `start` calls `startRecording()`; `next` and `back` call `clearEvents()` after changing the step; `exit` calls `stopRecording()`. `start`, `next` and `back` also reset `wrongPicks` to `[]` and `revealed` to false.
- **Picks.** While a lesson runs, the store subscribes to `useGraphStore`'s `selection`. When the current step has a `pick`, the selection changes to a node, and that node's name is not in `pick.answers`, the name is appended to `wrongPicks`. Selecting an edge or nothing is ignored, and so is any selection once the step is done. Picking the same wrong node twice in a row counts once, because the selection does not change.
- **Progress.** `next` on the last step, when it is done, adds the lesson's id to `done`, writes it with `writeLessonsDone(safeLocalStorage(), done)`, and then exits. Closing a lesson (`exit`) does not mark it done. The tour counts like any other lesson.

```ts
// src/lib/lessonProgress.ts (phase 41)
export const LESSONS_DONE_KEY = 'graphcreator:lessons-done'
export function readLessonsDone(storage: Pick<Storage, 'getItem'> | null): Set<string>   // a JSON array of ids; null, throwing storage, bad JSON or a non-array give an empty set; non-string items are skipped
export function writeLessonsDone(storage: Pick<Storage, 'setItem'> | null, done: ReadonlySet<string>): void   // the ids sorted, as a JSON array; null or throwing storage is ignored
```

Additions to `UiState` (4.7): `lessonsOpen: boolean` (default false), `openLessons()` and `closeLessons()` for the Lessons dialog (5.7.11).

### 4.9 Theme store (`src/store/themeStore.ts`, phase 19)

```ts
type Theme = 'light' | 'dark'
const THEME_KEY = 'graphcreator:theme'
readTheme(storage: Pick<Storage, 'getItem'> | null): Theme   // 'dark' only when stored as 'dark'; null or throwing storage → 'light'
writeTheme(storage: Pick<Storage, 'setItem'> | null, theme: Theme): void   // ignores null or throwing storage
applyTheme(theme: Theme, instant = false): void   // toggles the `dark` class and sets `color-scheme` on <html>; `instant` pauses CSS transitions for one frame; no-op without a DOM
useThemeStore: { theme: Theme; setTheme(theme: Theme): void }   // initial theme from readTheme(safeLocalStorage()); setTheme writes, applies (instant) and sets
```

`index.html` has a small inline script that adds the `dark` class and `color-scheme: dark` when `localStorage['graphcreator:theme']` is `'dark'`, so a dark choice shows before the app's JavaScript runs. Values written by `next-themes` (`'light'`/`'dark'` under the same key) keep working.

### 4.10 Undo history (`src/store/graphStore.ts`, phase 21)

Additions to `GraphState` (4.6):

```ts
past: Graph[]                 // older graphs, most recent last; at most HISTORY_LIMIT
future: Graph[]               // graphs undone, most recent last; at most HISTORY_LIMIT
revision: number              // starts at 0; +1 on every undo and redo
moveNodes(moves: { id: string; pos: Position }[]): void   // one history step for any number of moves
undo(): void                  // no-op when past is empty
redo(): void                  // no-op when future is empty
export const HISTORY_LIMIT = 100
```

- **Recording:** every action that changes `graph` (`addNodeAt`, a successful `renameNode`, `updateNode`, `moveNode`, `moveNodes`, a valid `connect`, `updateEdge`, `removeSelection`, `setGraphName`, `layout`) pushes the previous graph onto `past` and clears `future`. When `past` would exceed `HISTORY_LIMIT` the oldest entry is dropped. An action that leaves the graph as it was pushes nothing and does not replace `graph`: a failed rename or connect, `updateNode`/`updateEdge` whose patch equals the current values (arrays compared item by item), `moveNode(s)` to the same positions, `removeSelection` of nothing, `setGraphName` with the current name. Snapshots are the immutable graph objects themselves; nothing is copied.
- **`replaceGraph`** clears `past` and `future` (and leaves `revision` alone). New, Open, the autosave restore, lesson start and exit, and opening a share link all go through it, so none of them can be undone and the history never crosses into or out of a lesson's practice graph.
- **`undo`** moves the current graph onto `future` and the last of `past` into `graph`; **`redo`** does the reverse. Both keep `selection` only when the selected node or edge exists in the new graph (otherwise `null`), set `focusNameOf` to `null` and increment `revision`.
- **Side panel:** `SidePanel` keys `NodeEditor` and `EdgeEditor` with `` `${id}:${revision}` `` so that their local field state (read on mount, 5.3) shows the restored values after an undo or redo.
- **Canvas drag stop** commits all dragged nodes with one `moveNodes` call, so a multi-node drag is one undo step. `moveNode` stays for single moves.
- History is editor state: it is not autosaved, not part of the file, and a reload starts with an empty history.

Details fixed in phase 21: no-op detection compares the new graph with the current one structurally (arrays item by item, a missing key equal to `undefined`), so patches the model normalises away, a rename to the same name (which returns `ok: true` with the unchanged graph), `moveNodes([])`, unknown ids and a layout that moves nothing all record nothing. `future` is capped at `HISTORY_LIMIT` too. A kept selection keeps its object. The shortcut handler checks text fields and open dialogs before modifier keys; ⌘+Y is not a redo key and Alt with any of these keys is ignored. A disabled rail button shows no tooltip.

### 4.11 Image export (`src/lib/imageExport.ts`, phase 22)

```ts
export type ImageFormat = 'svg' | 'png' | 'tikz'
export const EXPORT_PALETTE: { background: string; edge: string; roles: Record<Role, { fill: string; line: string; text: string }> }
export const EXPORT_MARGIN_PX = 24
export function toSvg(graph: Graph, opts?: { fontDataUrl?: string }): string
export function svgSize(graph: Graph): { width: number; height: number }   // bounds + 2 × margin, rounded up; 2 × margin square for an empty graph
export function svgToPng(svg: string, scale: 1 | 2 | 3): Promise<Blob>    // the only function that uses the DOM
export function toTikz(graph: Graph): string
export function imageFileName(graphName: string | undefined, format: ImageFormat): string   // `${fileSlug(name)}.svg|.png|.tex`
```

The picture is built from the graph data with the canvas geometry, not by capturing the DOM, so no dependency is needed and the result does not depend on zoom, selection or theme.

- **Palette:** always the light theme. `EXPORT_PALETTE` holds the `:root` values of `--role-<role>-fill|line|text` and `--edge` from `src/index.css` as hex literals; `background` is `#ffffff`. A unit test checks the literals against `index.css` with the same parsing as `theme.test.ts`.
- **Geometry:** a node is a circle of diameter `d = NODE_DIAMETER_PX` centred on `pos + d/2`. Its 2 px outline is drawn inside the circle (radius `d/2 − 1`) so the outer size matches the canvas. The name is `nodeLabel(name).lines`, centred, at `nodeLabel(name).fontSizePx` px, weight 500, with a line pitch of 1.25 × the font size, in the role's text colour. (Until phase 61: diameter `nodeDiameter(name)`, `wrapLabel(name).lines`, 13 px, 16 px pitch.) An edge runs from `edgeEndpoints(source, target, 2)` with a 1.5 px stroke in the edge colour and a closed 9 × 9 arrowhead whose tip is the end point (as `FloatingEdge`). Edges are drawn before nodes. Nothing else: no selection, untyped dot, evidence chip or shadow. The drawing's top-left is the nodes' bounding box minus `EXPORT_MARGIN_PX`.
- **SVG:** a standalone document with `xmlns`, `width`, `height` and `viewBox` from `svgSize`, a `<title>` with the graph name (or `Graph`), a white background `<rect>`, then the edges and nodes. Text uses `font-family: 'Hanken Grotesk', system-ui, sans-serif`. With `fontDataUrl`, a `<style>` adds an `@font-face` for Hanken Grotesk 500 from that data URL. `ExportDialog` passes the `?inline` import of `@fontsource/hanken-grotesk/files/hanken-grotesk-latin-500-normal.woff2`, so downloaded SVGs and PNGs look like the canvas on machines without the font. Names are XML-escaped.
- **PNG:** `svgToPng` loads the SVG (with the embedded font) into an `Image` from a Blob URL, draws it on a canvas of `width × scale` by `height × scale`, and resolves `canvas.toBlob(…, 'image/png')`. It rejects with `Could not create the PNG image.` when loading or encoding fails.
- **TikZ:** a `tikzpicture` fragment for a LaTeX document. It starts with the comment lines `% GraphCreator export: <name>` and `% Needs \usepackage{tikz} and \usetikzlibrary{arrows.meta}`. The picture uses `x=0.75pt, y=-0.75pt`, so canvas pixels (96 per inch) are used directly and y grows downward as on the canvas. Each role in use gets `\definecolor{gc<Role>Fill|Line|Text}{HTML}{…}` from the palette, and the edge colour `gcEdge`. Each node is `\node[circle, draw=…, fill=…, text=…, line width=1.5pt, minimum size=<0.75·d>pt, inner sep=0pt, align=center, font=\sffamily\small] (v<i>) at (<cx>,<cy>) {<lines joined by \\>};` with `v1, v2, …` in graph order. Each edge is `\draw[-{Stealth[length=6.75pt,width=6.75pt]}, line width=1.125pt, draw=gcEdge, shorten >=1.5pt] (v<i>) -- (v<j>);`, so TikZ finds the rims itself. Names are LaTeX-escaped (`\ { } $ & # ^ _ ~ %`).
- **`src/lib/download.ts`** gains `downloadBlob(filename: string, blob: Blob): void`; `downloadText` uses it.

Details fixed in phase 22: each wrapped line is its own `<text>` inside one `<g>` carrying the font attributes, with its baseline 0.34 em below the middle of its line (half of Hanken Grotesk's ascent 0.99 minus its descent 0.31; it was 0.375 em for IBM Plex Sans until phase 72, matching the CSS layout; no `dominant-baseline`). Numbers have at most two decimals; an edge between coincident centres is skipped. In TikZ the `\definecolor` lines come before `\begin{tikzpicture}`, colours are upper-case hex, `\`, `^` and `~` become `\textbackslash{}`, `\textasciicircum{}` and `\textasciitilde{}`, and a wrapped line starting with `[` or `*` gets a leading `{}` so `\\` does not read it as an argument. TikZ centres the 1.5 pt stroke on the circle, so circles are about 0.75 pt wider than on the canvas. SVG Copy copies the downloaded text, embedded font included (about 32 kB). Format and Scale keep their choice while the page is open. Format and Scale also have visible labels. Failed SVG and TikZ downloads toast `Could not download the file: …` as `CodeDialog` does.

Phase 55 adds the `signs` option and `Scene.badges` (4.16 "Images").

#### PDF, legend and dark theme (phases 31, 37, 38)

Changes to the interface above (phase 31 fixes the signatures; the old calls keep working because every option is optional):

```ts
// src/lib/imageExport.ts
export type ImageFormat = 'svg' | 'png' | 'pdf' | 'tikz'
export type ImageTheme = 'light' | 'dark'
export interface ImageOptions { theme?: ImageTheme; legend?: boolean }      // defaults: 'light', false
export function toSvg(graph: Graph, opts?: ImageOptions & { fontDataUrl?: string }): string
export function svgSize(graph: Graph, opts?: ImageOptions): { width: number; height: number }
export function toTikz(graph: Graph, opts?: { legend?: boolean }): string   // always the light palette
export function imageFileName(graphName: string | undefined, format: ImageFormat): string   // adds `.pdf`

// src/model/palette.ts (moved here from imageExport.ts, so src/model writers can use it)
export interface ExportPalette {
  background: string; foreground: string; border: string; edge: string
  roles: Record<Role, { fill: string; line: string; text: string }>
}
export const EXPORT_PALETTES: Record<ImageTheme, ExportPalette>   // ImageTheme is defined here and re-exported by imageExport.ts

// src/lib/imageScene.ts
export const LEGEND_PX = { width: 96, padding: 8, row: 20, swatch: 10, gap: 8, beside: 16, font: 12 } as const
export type LegendCorner = 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left' | 'beside'
export interface SceneCircle { cx: number; cy: number; r: number; fill: string; stroke: string; strokeWidth: number }
export interface SceneText { x: number; y: number; text: string; size: number; weight: 400 | 500; color: string; anchor: 'middle' | 'start' }   // y is the baseline
export interface SceneEdge { x1: number; y1: number; x2: number; y2: number; color: string; width: number; head: [[number, number], [number, number], [number, number]] }
export interface SceneLegend { x: number; y: number; width: number; height: number; corner: LegendCorner; background: string; border: string; items: { role: Role; label: string; swatch: SceneCircle; text: SceneText }[] }
export interface Scene {
  title: string; width: number; height: number; background: string
  edges: SceneEdge[]; circles: SceneCircle[]; texts: SceneText[]   // in drawing order; texts are the wrapped name lines
  nodeIds: string[]                // circles[i] belongs to graph node nodeIds[i]
  legend: SceneLegend | null
}
export function imageScene(graph: Graph, opts?: ImageOptions): Scene

// src/lib/pdfExport.ts
export function sceneToPdf(scene: Scene): Uint8Array
export function toPdf(graph: Graph, opts?: ImageOptions): Uint8Array   // sceneToPdf(imageScene(graph, opts))
```

- **One scene for every format.** `imageScene` holds everything 4.11 "Geometry" describes, in image coordinates (the top-left of the image is 0,0; y grows downward): the circles, the edges with their three-point arrowheads, the wrapped name lines with their baselines, the legend and the size. `toSvg` and `sceneToPdf` only draw a scene; PNG goes through the SVG as before; `toTikz` uses the scene's node centres, its colours and its legend box. Phase 37 rewrites `toSvg` on top of the scene; the SVG for `{ theme: 'light', legend: false }` stays identical to the phase 22 output (the existing tests keep passing).
- **Palettes.** `EXPORT_PALETTES.light` is the `:root` values of `--background`, `--foreground`, `--border`, `--edge` and the role tokens from `src/index.css`; `EXPORT_PALETTES.dark` is the same tokens from `.dark`. The light background stays `#ffffff` (equal to `:root --background`); the dark one is `#0e1513`. `src/model/palette.test.ts` checks every literal against `index.css` (moved from `imageExport.test.ts`, with the same parsing as `theme.test.ts`). The DOT and Mermaid writers (4.15) use `EXPORT_PALETTES.light`.
- **Theme.** `theme: 'dark'` swaps the palette: background, edge colour and role colours. Nothing else changes (sizes, fonts, positions). TikZ has no theme: LaTeX documents are printed on white.
- **Legend** (`legend: true`). A box listing only the roles in use, in `ROLES` order, one row each: a swatch circle (diameter `LEGEND_PX.swatch`, the role's fill and a 1.5 px line in the role's line colour) and the `ROLE_LABELS` text (`LEGEND_PX.font` px, weight 400, `foreground` colour, anchor start, `LEGEND_PX.gap` px right of the swatch). The box is `LEGEND_PX.width` wide and `2 × padding + n × row` tall, with a 1 px `border`-coloured outline, 4 px corner radius and the `background` fill. There is no title.
  - **Placement, best free corner.** The box is tried in the top-right, top-left, bottom-right and bottom-left corner of the drawing area (the nodes' bounding box, so the box sits inside the margin like the nodes). A corner is free when the box grown by 8 px on every side overlaps no circle (as its bounding square) and crosses no edge segment. The first free corner wins.
  - **Beside.** When no corner is free, the image grows to the right: the box sits `LEGEND_PX.beside` px right of the nodes' bounding box, top-aligned with it, and the width grows by `LEGEND_PX.beside + LEGEND_PX.width`. The `corner` is `'beside'`.
  - Because the corners lie inside the nodes' bounding box, a graph whose box is narrower or shorter than the legend (a one-node graph, for example) always puts it beside. Beside, the height also grows when the legend is taller than the drawing: `height = max(height, ceil(legend height + 2 × EXPORT_MARGIN_PX))`. `svgSize` includes the legend. A graph without nodes has no legend.
  - **TikZ legend:** at the scene's legend position (light palette), a `\draw[gcBorder, fill=white, rounded corners=3pt]` rectangle, one `\node[circle, draw=gc<Role>Line, fill=gc<Role>Fill, line width=1.125pt, minimum size=7.5pt, inner sep=0pt]` swatch and one `\node[anchor=west, font=\sffamily\footnotesize]` label per row; `gcBorder` and `gcText` join the `\definecolor` lines. Without `legend` the TikZ output is unchanged.
- **Details fixed in phase 37:**
  - A circle blocks a corner by its full canvas square; boxes that only touch do not overlap. An edge blocks a corner when the segment from its start to the arrowhead tip touches, crosses or lies inside the grown box (Liang–Barsky clipping).
  - Row `i`'s middle is `y + padding + (i + 0.5) × row`. The swatch is centred at `x + padding + swatch / 2` with radius `swatch / 2 − 0.75`, so its 1.5 px line stays inside. The label starts at `x + padding + swatch + gap` with its baseline at `middle + 0.375 × font` (the node text's rule).
  - SVG: the legend comes after the nodes in its own `<g>` (12 px, weight 400): a `<rect … rx="4">` with a 1 px centred border, then a `<circle>` and a `<text>` per row. The light SVG without a legend is byte-identical to phase 22's, checked against stored snapshots in `src/lib/__snapshots__/imageExport/`.
  - TikZ: `gcBorder` and `gcText` follow `gcEdge`; the legend comes after the edges; each label is `\node[anchor=west, inner sep=0pt, text=gcText, font=\sffamily\footnotesize]` at the row middle.
  - `EXPORT_MARGIN_PX` now lives in `imageScene.ts` and is re-exported by `imageExport.ts`. Scene numbers are unrounded; the writers round.
- **PDF** (`sceneToPdf`): a hand-written PDF 1.4 file, no dependency. It is built as text with byte offsets counted for the `xref` table (the content is ASCII plus WinAnsi bytes, one byte per character).
  - Objects: catalog, pages, one page, the font, the content stream, and an `/Info` dictionary with `/Title (<graph name or Graph>)` and `/Producer (GraphCreator)`. The content stream is not compressed.
  - The page's `/MediaBox` is `[0 0 <width × 0.75> <height × 0.75>]` (CSS pixels to points, 96 to 72 per inch). The stream starts with `0.75 0 0 -0.75 0 <height × 0.75> cm`, so scene coordinates are used directly.
  - Background: a filled rectangle. Edges: a stroked line (`w` = edge width) and a filled arrowhead triangle. Circles: four Bézier curves (κ = 0.5523), filled and stroked (`B`). The legend box: a rounded rectangle with Bézier corners.
  - Text: the standard font Helvetica (`/Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding`; no font is embedded). Each line is drawn with `BT /F1 <size> Tf 1 0 0 -1 <x> <y> Tm (<text>) Tj ET` (the `-1` undoes the page flip). Weight 500 also uses Helvetica. A centred line starts at `x − width / 2`, its width summed from Helvetica's AFM character widths (a 224-entry table for WinAnsi codes 32–255, taken from Adobe's core-font metrics, which may be redistributed) times `size / 1000`. Characters outside WinAnsi are written as `?`. `(`, `)` and `\` are escaped.
  - Colours are set with `rg`/`RG` from the scene's hex values.
- **Details fixed in phase 38:**
  - The widths come from Adobe's 1997 `Helvetica.afm` (Core 14 AFM files), mapped to WinAnsi codes as in the PDF reference, appendix D. Codes 128–159 are mapped from their Unicode characters (€, –, curly quotes); control characters also become `?`.
  - A `/Title` with characters outside printable ASCII is written as a UTF-16BE hex string (`<FEFF…>`), so names such as "Größe β" keep their characters in the metadata. A blank title becomes `Graph`.
  - Layout: a binary comment line after the header; objects 1 catalog, 2 pages, 3 page, 4 font, 5 content, 6 info; the trailer `/Size 7 /Root 1 0 R /Info 6 0 R`.
  - Drawing order: background, edges, circles, texts, then the legend. Circle and legend paths are closed with `h`; a circle with `strokeWidth` 0 is only filled. The legend's corner radius is 4 px (at most half the box).
  - Coordinates have at most two decimals and never `-0`; colour components three decimals; hex colours may be `#rgb` or `#rrggbb`.
  - Checked with `pdfinfo`, `pdftotext`, `pdftoppm` and Ghostscript (`qpdf` and `mutool` are not installed).
- **`toPdf` is pure** (no DOM), so the Export dialog downloads `new Blob([toPdf(…)], { type: 'application/pdf' })`.

### 4.12 Share links (`src/lib/shareLink.ts`, phase 23)

```ts
export const SHARE_PREFIX = '#g='
export const SHARE_LONG_CHARS = 8000           // characters; longer links get a warning
export function encodeShare(graph: Graph): Promise<string>          // base64url(deflate-raw(UTF-8 toYaml(graph))), no padding
export function shareUrl(graph: Graph, base?: string): Promise<string>   // base defaults to location.origin + location.pathname; returns base + SHARE_PREFIX + payload
export function decodeShare(hash: string): Promise<Result<Graph> | null>  // null when hash does not start with SHARE_PREFIX
```

- Compression uses the browser's `CompressionStream('deflate-raw')` and `DecompressionStream`, so there is no dependency. The payload is the canonical `toYaml` text, so a link carries everything a `.dag.yaml` file does.
- `decodeShare` decompresses and parses with `parseYaml`. A payload that is not valid base64url or does not decompress gives the error `This share link is damaged or incomplete.`; a payload that decompresses but does not parse gives `parseYaml`'s own errors.
- The fragment is never sent to a server: browsers do not send the part after `#`, and the app has no backend. This keeps the "No backend" constraint (section 1).

Details fixed in phase 23: `shareLink.ts` also exports the message texts and `copyShareLink(graph)`, the Share action itself (clipboard and toasts), so `TopBar` only adds the button; any Share failure, encoding included, shows the clipboard error toast. Base64url uses `btoa`/`atob`; an empty payload, `=` padding, a length of 1 modulo 4, invalid UTF-8 and trailing bytes all count as damaged. "Stored graph empty" means no nodes (as `confirmReplace`), so a named graph without nodes is replaced without asking. A `#g=` fragment skips the automatic welcome even when the link is damaged, without marking the visitor as welcomed. The "with N warnings" toast has no Show button (the warnings badge lists them). The shared-graph dialog keeps the close (X) button, which counts as Keep my graph. The fit uses 300 ms, or 0 with reduced motion (5.7.5). `SharedGraphDialog.tsx` exports a function next to the component, with an `oxlint-disable-next-line react/only-export-components` comment.

### 4.13 Causal analysis (`src/model/analysis/`, phases 24–28)

Pure TypeScript like the rest of `src/model/`: no React, Zustand or DOM. Every algorithm is written here from the cited papers; no DAGitty code (GPL) is read or copied. dagitty-R is used only at development time, as an outside oracle that produces the expected answers in `src/model/__fixtures__/analysis/reference.json` (phase 24).

**Roles in the analysis.** All functions take node **ids** and return node ids; sets are `string[]` sorted in graph order (the order of `graph.nodes`).

| Role | Meaning in the analysis |
|---|---|
| exposure | in X, the exposure set |
| outcome | in Y, the outcome set |
| latent | not observed: never part of an adjustment set, a separating set, an instrument or its conditioning set |
| selected | S: the data exist only for S = 1. Always conditioned on, never listed inside a set; sets are judged by the selection criterion below (as dagitty-R does) |
| adjusted | Z, the user's own adjustment set; checked, never changed by the analysis (except by "Use this set", 4.14) |
| other | an ordinary observed variable |

Only the **total effect** of X on Y is analysed, with X and Y as sets (the joint effect of all exposures on all outcomes, as in DAGitty). Direct effects are in IDEAS.md.

```ts
// src/model/analysis/types.ts
export type NodeSet = string[]                 // node ids, graph order, no duplicates
export interface Roles { x: NodeSet; y: NodeSet; s: NodeSet; z: NodeSet; latent: NodeSet; observed: NodeSet }
export function rolesOf(graph: Graph): Roles   // observed = every non-latent node; all in graph order

export interface AdjustmentResult {
  sets: NodeSet[]          // minimal sufficient adjustment sets, S excluded; [] = none exists; [[]] = the empty set suffices
  truncated: boolean       // true when more than MAX_SETS exist; sets holds the first MAX_SETS
  zSufficient: boolean     // Z satisfies the adjustment criterion (with S: the selection criterion)
  zForbidden: NodeSet      // members of Z that lie on or after a proper causal path (Forb(X, Y)), for the report
  selectionBias: boolean   // S is not empty and condition (c) or (d) of the selection criterion fails: no set can work
}
export type PathKind = 'causal' | 'biasing'
export interface PathInfo { nodes: string[]; kind: PathKind; open: boolean }   // nodes from an exposure to an outcome
export interface PathsResult {
  paths: PathInfo[]        // sorted: causal before biasing, then by length, then by the names along the path
  truncated: boolean       // more than PATH_LIMIT paths exist; paths is then empty and nothing is highlighted
  causalEdges: string[]    // edge ids on at least one open causal path (and on no open biasing path)
  biasingEdges: string[]   // edge ids on at least one open biasing path
}
export interface Independence { a: string; b: string; given: NodeSet }   // a before b in graph order
export interface Instrument { instrument: string; given: NodeSet }
export type AnalysisStatus = 'ok' | 'no-exposure-or-outcome'
export interface Analysis {
  status: AnalysisStatus   // 'no-exposure-or-outcome' when X or Y is empty; then only roles and independencies are filled
  roles: Roles
  adjustment: AdjustmentResult | null
  paths: PathsResult | null
  independencies: Independence[]                 // does not need X or Y
  instruments: Instrument[] | 'needs-single'     // 'needs-single' unless |X| = |Y| = 1
}
export const MAX_SETS = 100
export const PATH_LIMIT = 500
```

```ts
// src/model/analysis/dsep.ts (phase 24)
export function parents(graph: Graph, id: string): NodeSet
export function children(graph: Graph, id: string): NodeSet
export function ancestors(graph: Graph, ids: Iterable<string>): Set<string>     // includes ids themselves
export function descendants(graph: Graph, ids: Iterable<string>): Set<string>   // includes ids themselves
export function reachable(graph: Graph, from: Iterable<string>, given: Iterable<string>): Set<string>
export function dConnected(graph: Graph, xs: Iterable<string>, ys: Iterable<string>, given: Iterable<string>): boolean
export function withoutEdges(graph: Graph, pred: (e: GEdge) => boolean): Graph   // helper for the derived graphs below
// src/model/analysis/adjustment.ts (phase 25)
export function properCausalNodes(graph: Graph, xs: NodeSet, ys: NodeSet): Set<string>   // PCP(X, Y)
export function forbidden(graph: Graph, xs: NodeSet, ys: NodeSet): Set<string>           // Forb(X, Y)
export function properBackdoorGraph(graph: Graph, xs: NodeSet, ys: NodeSet): Graph
export function isAdjustmentSet(graph: Graph, xs: NodeSet, ys: NodeSet, zs: NodeSet, s?: NodeSet): boolean   // s defaults to []: the selection criterion when not empty
export function minimalAdjustmentSets(graph: Graph, roles: Roles): { sets: NodeSet[]; truncated: boolean }
export function adjustment(graph: Graph, roles: Roles): AdjustmentResult
// src/model/analysis/paths.ts (phase 26)
export function classifyPaths(graph: Graph, roles: Roles): PathsResult
// src/model/analysis/independencies.ts (phase 27)
export function impliedIndependencies(graph: Graph, roles: Roles): Independence[]
// src/model/analysis/instruments.ts (phase 28)
export function instrumentalVariables(graph: Graph, roles: Roles): Instrument[] | 'needs-single'
// src/model/analysis/index.ts (phase 24)
export function analyze(graph: Graph): Analysis
```

Phase 24 writes `types.ts`, `dsep.ts` and `index.ts` for real and the four other modules as **stubs** with the final signatures that return empty results (`adjustment` → `{ sets: [], truncated: false, zSufficient: false, zForbidden: [], selectionBias: false }`, `classifyPaths` → no paths, `impliedIndependencies` → `[]`, `instrumentalVariables` → `[]` or `'needs-single'`; the helpers in `adjustment.ts` throw `Error('Not implemented')`), so the app works and the wave 14 phases can be built side by side.

**Algorithms.**

- **d-separation (`reachable`, `dConnected`):** Bayes-Ball reachability (Shachter 1998; Koller & Friedman 2009, Algorithm 3.1). Let `A = ancestors(given)`. Search over pairs (node, direction), starting with (x, up) for every x in `from`. From (v, up) with v ∉ given: visit every parent as (p, up) and every child as (c, down). From (v, down): if v ∉ given, visit every child as (c, down); if v ∈ A, visit every parent as (p, up). `reachable` returns every visited node not in `given`, including the start nodes that are not in `given`. `dConnected` is true when the sets overlap outside `given`, or some y ∈ ys is in `reachable(xs, given)`. Linear in the size of the graph.
- **Proper causal paths:** `G_{X̄}` is the graph with every edge into X removed and `G_{X̲}` the graph with every edge out of X removed. `PCP(X, Y) = (descendants_{G_{X̄}}(X) \ X) ∩ ancestors_{G_{X̲}}(Y)`. `Forb(X, Y) = descendants_G(PCP(X, Y)) ∪ X`. The proper back-door graph `G^pbd` removes every edge `x → w` with x ∈ X and w ∈ PCP(X, Y) (van der Zander, Liśkiewicz & Textor 2014).
- **Adjustment criterion (`isAdjustmentSet(graph, xs, ys, zs, s = [])`):** without selected nodes, Z is an adjustment set for (X, Y) when Z ∩ Forb(X, Y) = ∅ and X and Y are d-separated by Z in `G^pbd` (Shpitser, VanderWeele & Robins 2010; Perković et al. 2018).
- **Selection criterion (S not empty):** the data are a sample with S = 1 only, and the adjustment formula is `Σ_z P(y | x, z, S = 1) P(z | S = 1)`. Z is sufficient when all four hold (Correa, Tian & Bareinboim 2018, generalized adjustment without external data): (a) Z ∩ Forb(X, Y) = ∅; (b) X and Y are d-separated by Z ∪ S in `G^pbd`; (c) Y and S are d-separated by X in `G_{X̄}`; (d) every x ∈ X that is an ancestor of S is d-separated from Y (given nothing) in `G_{X̲}`. With S empty, (c) and (d) hold trivially and this is the criterion above. (c) and (d) do not depend on Z: when either fails, `selectionBias` is true and no set is sufficient. This matches dagitty-R 0.3.4's `isAdjustmentSet` with a `[selected]` node on 2,752 cases (300 seeded random DAGs with 5–8 nodes, every Z of up to two nodes), checked on 2026-11-09.
- **Minimal sets (`minimalAdjustmentSets`):** the minimal sets W ⊆ R = observed \ (Forb(X, Y) ∪ Y ∪ S) that are sufficient (with S: by the selection criterion, so W ∪ S must separate in (b)). When `selectionBias` is true there are none. "Minimal" means no proper subset of W works. Implementation: van der Zander, Liśkiewicz & Textor (2019), algorithms FindMinSep and ListMinSep (polynomial delay), run on `G^pbd` with I = S and R as above, written from the paper; S is removed from each result. Stop after `MAX_SETS` sets and set `truncated`. Sort the sets by size, then by graph order of their members. A test checks the result against brute force (every subset of R, for graphs with at most 12 nodes in R) and against `reference.json`.
- **Paths (`classifyPaths`):** every simple path in the skeleton (directions ignored) from some x ∈ X to some y ∈ Y whose inner nodes are in neither X nor Y. A path is **causal** when every edge points from the exposure end towards the outcome end, otherwise **biasing**. Given C = Z ∪ S, a path is **open** when every inner collider (→ v ←) is in `ancestors(C)` and no inner non-collider is in C; otherwise **closed**. Enumeration is a depth-first search that stops at `PATH_LIMIT + 1` paths: then `truncated: true` and `paths`, `causalEdges` and `biasingEdges` are empty. An edge on both an open causal and an open biasing path counts as biasing only.
- **Implied independencies (`impliedIndependencies`):** for every unordered pair a, b of observed nodes that are not in S and not adjacent, in graph order (a's index, then b's), one minimal separating set: FindMinSep (as above) on `G` with I = S and R = observed \ ({a, b} ∪ S), and `given` is the set it returns (S is always conditioned on and is not listed). A pair with no separating set inside R is left out (its independence is not testable from the observed variables). If several minimal sets exist, any one that FindMinSep returns is fine; tests check validity and minimality, not the exact set.
- **Instruments (`instrumentalVariables`):** only when |X| = |Y| = 1 (otherwise `'needs-single'`). Following van der Zander, Textor & Liśkiewicz (2015, "Efficiently finding conditional instruments for causal inference"): an observed node i ∉ {x, y} ∪ S is a conditional instrument given a set W of observed nodes when W contains no node of `descendants_G(PCP({x}, {y}) ∪ {y})` (no descendant of a causal-path node and no descendant of the outcome; these nodes count as unmeasured while the nearest separator is searched), i is d-connected to x given W ∪ S in G, and i is d-separated from y given W ∪ S in `G^pbd`. For each candidate i, W is the "nearest separator" of i and y in `G^pbd` relative to x as in the paper; if it yields a valid instrument, i is listed with that W (W = [] for an unconditional instrument). Sorted by graph order of i.
- **`analyze`:** `rolesOf`, then `status`; with `'ok'` all four results, otherwise `adjustment`, `paths` and `instruments` are `null`, `null` and `'needs-single'`.

Details fixed in phase 25: `findMinSep(graph, xs, ys, include, restrict)` returns the separator **including** `include` (as in the paper), in graph order, or null; callers that do not list S remove it themselves. Its candidates start from R ∩ An(X ∪ Y ∪ I), not the paper's R ∩ An(X ∪ Y): with X → W → I ← Y and I always included, {W, I} is the only separator and W is no ancestor of X or Y (confirmed by the brute-force tests with selected nodes). ListMinSep follows the paper's reduction and lists minimal separators by backtracking in the style of Takata (2010). When `truncated`, `sets` holds the first `MAX_SETS` sets the search finds, sorted; not necessarily the smallest ones.

Details fixed in phase 26: the path search only steps into a node from which an outcome can still be reached without revisiting the path or touching an exposure, so its work is bounded by the number of paths. "By the names along the path" compares names one by one in plain code-unit order (not `localeCompare`), so the order does not depend on the locale. `data-path` is set on the edge's line and on its arrowhead path; `Canvas` keeps `connectFrom`, the path marks and `hoverNodeIds` in one memoised overlay.

Details fixed in phase 28: written from the paper's NEAREST-SEPARATOR and ANCESTRAL-INSTRUMENT algorithms. The separator search runs in the moral graph of the ancestors of {y, i} ∪ S with S removed, walks from y through unmeasured nodes (latent and forbidden nodes) to the first measured ones, and keeps those that reach i without passing another, so W is minimal and independent of search order. Tests compare with a brute force over every allowed W among the ancestors (the paper's Theorem 4.3) on 300 random DAGs.

Details fixed in phase 30: `independencies.ts` imports `findMinSep` and `instruments.ts` imports `properCausalNodes` from `adjustment.ts`; their private copies are gone. NEAREST-SEPARATOR stays private to `instruments.ts`, because it is a different search (the separator nearest to y, not a minimal one). The gallery gained `selection-on-exposure`, which checks selection condition (d) against dagitty-R.

**Reference fixtures (phase 24).** `src/model/__fixtures__/analysis/` holds a gallery of dagitty files with roles: `confounding.dagitty.txt` (copied from the existing fixture), `m-bias.dagitty.txt` (copied), `mediation`, `collider`, `butterfly`, `confounding-by-indication`, `selection-bias` (with a `selected` node, written as dagitty's `[selected]`), `latent-confounder`, `two-exposures-two-outcomes`, `instrument` (Z → X → Y, U → X, U → Y, U latent) and `no-adjustment-possible`. The gallery also has `selection-confounder` (E → D, A → E, A → S, C → S, C → D, S selected; no set, `selectionBias`) and `selection-recoverable` (E → D, A → E, A → S, C → E, C → D, S selected; dagitty-R gives `{C}`). Phase 30 added `selection-on-exposure` (E → D, E → S, C → E, C → D, S selected): {C} meets conditions (a)–(c), but E is an ancestor of S and E ← C → D connects E and D in `G_X̲`, so (d) fails and dagitty-R gives no set. `scripts/dagitty-reference.R` reads each file with `dagitty::dagitty()` and writes `reference.json`: per file, `adjustmentSets(g0, type = "minimal", effect = "total")` where `g0` is `g` with the adjusted roles cleared (dagitty-R otherwise lists only sets containing every adjusted node, while GraphCreator lists them regardless of Z), `isAdjustmentSet(g, adjustedNodes(g))`, `impliedConditionalIndependencies(g, type = "missing.edge")` as pairs and sets (duplicates kept as dagitty gives them), `instrumentalVariables(g)` when there is one exposure and one outcome, and `paths(g, Z = c(adjustedNodes(g), selected nodes))` per (exposure, outcome) pair with open flags, keeping only paths whose inner nodes are neither exposures nor outcomes. A `random` section adds 100 seeded random DAGs (5–8 nodes, one exposure, one outcome, one selected node) with their minimal sets from `adjustmentSets`, for the selection criterion. Names, not ids, are written; tests map them through `parseDagitty`. The JSON is committed; CI never runs R. Install once with `Rscript -e 'install.packages("dagitty", lib = Sys.getenv("R_LIBS_USER"))'`; on a machine without libv8 or libnode, set `DOWNLOAD_STATIC_LIBV8=1` (V8's own suggestion), and the R package `curl` needs the `libcurl4-openssl-dev` headers.

**Where GraphCreator differs from dagitty-R on purpose:** adjustment sets are listed regardless of the Adjusted nodes (above); implied independencies leave S out of the pairs and always condition on S, because all data have S = 1, whereas dagitty-R treats S as an ordinary node. So for gallery files with a selected node, the independency tests check validity and minimality themselves instead of comparing with `reference.json`. Instruments also condition on S (dagitty-R 0.3.4 does not): `selection-confounder` gives `A | C` where `reference.json` has `A`. And an instrument's W may not contain descendants of mediators, where dagitty-R allows them (stricter on 14 of 4,500 random graphs compared during phase 28).

### 4.14 Analysis state (`uiStore`, `graphStore`, `useAnalysis`; phase 24)

Additions to `UiState` (4.7):

```ts
export type AnalysisKey = 'report' | 'adjustment' | 'paths' | 'instruments' | 'independencies'   // also the section order
export const ANALYSIS_KEYS: readonly AnalysisKey[]
export const ANALYSIS_KEY = 'graphcreator:analysis'
export const ANALYSIS_DEFAULTS: Record<AnalysisKey, boolean>   // report and adjustment true, the rest false
sidePanelTab: 'edit' | 'analysis'          // default 'edit'
analysisOn: Record<AnalysisKey, boolean>   // initial value from readAnalysisOn(safeLocalStorage())
hoverNodeIds: string[]                     // nodes a hovered or focused Analysis item points at; default []
setSidePanelTab(tab: 'edit' | 'analysis'): void
setAnalysisOn(key: AnalysisKey, on: boolean): void   // also writes all toggles with writeAnalysisOn
setHoverNodeIds(ids: string[]): void
export function readAnalysisOn(storage: Pick<Storage, 'getItem'> | null): Record<AnalysisKey, boolean>
export function writeAnalysisOn(storage: Pick<Storage, 'setItem'> | null, on: Record<AnalysisKey, boolean>): void
```

`readAnalysisOn` parses the JSON object under `ANALYSIS_KEY` and takes each key's boolean when present, else the default; null storage, a throwing storage or bad JSON give `ANALYSIS_DEFAULTS`. `writeAnalysisOn` ignores null or throwing storage (as `themeStore`, 4.9). The toggles are a viewer preference: not part of the graph, the file or the undo history.

Addition to `GraphState` (4.6, 4.10):

```ts
setAdjustedSet(nodeIds: string[]): void
```

Every node in `nodeIds` whose role is `other` or `adjusted` gets role `adjusted`; every other node with role `adjusted` gets role `other`. Exposure, outcome, latent and selected nodes are never changed. One undo step; a call that changes nothing records nothing (4.10 rules).

`src/components/useAnalysis.ts`:

```ts
export function useAnalysis(): Analysis   // analyze(graph), memoised on the graph object (graphs are immutable)
```

`CircleNodeData` and `FloatingEdgeData` (`src/components/canvas/types.ts`) gain optional fields, so the phase 24 Canvas still typechecks:

```ts
CircleNodeData.highlighted?: boolean        // in uiStore.hoverNodeIds: shows the hover rim (5.7.7)
FloatingEdgeData.path?: 'causal' | 'biasing'   // only while analysisOn.paths and the paths are not truncated
```

### 4.15 Exchange formats (`src/model/`, phases 31–36)

Six more text formats, so a graph can go to the tools epidemiologists and data scientists use. Each lives in its own pure module in `src/model/`. GraphCreator opens GML, DOT and networkx JSON, as well as writing them. bnlearn, Tetrad and Mermaid are export only.

| Format | Module | Writes | Opens | Used by | Carries |
|---|---|---|---|---|---|
| GML | `gml.ts` | `toGml` | `parseGml` | DoWhy (its recommended input), networkx, yEd, Gephi | everything |
| DOT | `dot.ts` | `toDot` | `parseDot` | Graphviz, DoWhy, pydot | everything, plus role colours |
| networkx JSON | `networkx.ts` | `toNetworkx` | `parseNetworkx` | networkx (`node_link_graph`), Python generally | everything |
| bnlearn | `bnlearn.ts` | `toBnlearn` | — | R `bnlearn::model2network` | structure only |
| Tetrad | `tetrad.ts` | `toTetrad` | — | Tetrad, causal-learn (`txt2generalgraph`) | structure only |
| Mermaid | `mermaid.ts` | `toMermaid` | — | Markdown, GitHub, Notion | names, edges, role colours |

**Node ids.** Every format except Mermaid names nodes by the same safe ids as dagitty export (`toDagittyIds`, 4.2: `Maternal smoking` → `Maternal_smoking`). They are valid R and Python names, so they can match the column names of a data set: DoWhy, bnlearn and networkx look nodes up by these names. Where a format can carry more, the full name is kept as well (GML and JSON `name`, DOT `label`). Mermaid uses `v1, v2, …` in graph order, because some words (`end`, `graph`) are reserved there.

**Numbers** are written with at most two decimals and never as `-0`, as in 4.11. Every writer ends its output with a newline and skips edges whose endpoints are missing, as `toYaml` does.

#### Shared parts (`src/model/exchange.ts`, phase 31)

```ts
/** A node read from GML, DOT or networkx JSON, before checking. Fields are as written in the file. */
export interface ExchangeNode {
  key: string                       // the format's own node id (GML id, DOT id, JSON id), as text
  name: string                      // name ?? label ?? key, trimmed
  role?: unknown; type?: unknown; subtype?: unknown; levels?: unknown; description?: unknown; unit?: unknown
  varType?: unknown                 // the old key (var_type, gc_var_type) of files exported before wave 42
  centre?: { x: number; y: number } // canvas px, y down, the centre of the circle
  line?: number
}
export interface ExchangeEdge { source: string; target: string; evidence?: unknown; note?: unknown; line?: number }   // source/target are node keys
export function buildGraph(
  input: { name?: string; nodes: ExchangeNode[]; edges: ExchangeEdge[] },
  warnings: Issue[],               // the parser's own warnings (ignored attributes), kept first
): Result<Graph>
export function encodeList(items: string[]): string    // ';'-joined; '\' → '\\', ';' → '\;' inside items
export function decodeList(text: string): string[]     // the reverse; empty items are dropped; a lone trailing '\' is kept
export function ignoredAttribute(format: string, key: string, line?: number): Issue
// message: Ignored <format> attribute "<key>" (not used by GraphCreator).
```

`buildGraph` turns the parsed nodes and edges into a `Graph`, so the three parsers share one set of checks and messages:

1. **Field types.** A node's `role` must be one of `ROLES` (`Node "SES": role must be one of exposure, outcome, latent, adjusted, selected, other.`). `type` must be one of `NODE_TYPES` (`Node "SES": type must be one of quantitative, ordinal, nominal.`) and `subtype` one of `SUBTYPES` (`Node "SES": subtype must be one of continuous, discrete.`). Without `type`, the old `varType` is read through `fromVarType` (4.1), and a value it does not know gives the `type` message; with both, `type` wins. A `subtype` given in the file wins over the one `fromVarType` gives. `levels` and `evidence` must be lists of text, or one text, which counts as a one-item list (`Node "SES": levels must be a list of text.`). `description`, `unit` and `note` must be text. Numbers are accepted where text is expected and turned into text. Empty or whitespace-only text counts as absent (3.2).
2. **Edges.** An edge must name existing node keys: `The edge from "A" to "B" refers to "B", but there is no node with that id.`, with `line` when known. A duplicate edge is merged silently, keeping the first edge's evidence and note (dagitty does the same).
3. **Graph.** Nodes and edges get fresh internal ids, in file order. A node's `pos` is `centre − NODE_DIAMETER_PX / 2` (the top-left of its square, 3.2; `nodeDiameter(name)` until phase 57). If any node lacks `centre`, `autoLayout` runs on the whole graph and adds the YAML warning `Some nodes had no position, so the graph was laid out automatically.`
4. **Checks.** `validateGraph` (4.4) supplies the errors: empty and duplicate names, `levels` or `unit` on the wrong type, self-edges and cycles. If there are any, the result is `{ ok: false, errors }` with every problem from steps 1–4, and nothing is loaded. Otherwise the warnings are the parser's own, then `validateGraph`'s.

Details fixed in phase 31:
- `buildGraph` also rejects two nodes with the same key (`Two nodes have the id "A".`, with `line`), which GML and JSON files can contain.
- Each error carries the node's or edge's `line` when the parser knows it.
- An edge with a missing endpoint is left out before `validateGraph` runs, so it gives only its own message.
- The layout warning is added only when the graph has nodes.

#### Formats and files (`src/model/fileFormat.ts`, phase 31)

```ts
export type GraphFormat = 'yaml' | 'dagitty' | 'gml' | 'dot' | 'networkx'   // what Open reads
export type ExportFormat = GraphFormat | 'bnlearn' | 'tetrad' | 'mermaid'    // what Save as… writes
export const EXPORT_FORMATS: readonly ExportFormat[]   // the menu order: yaml, dagitty, gml, dot, networkx, bnlearn, tetrad, mermaid
export const EXPORT_FILES: Record<ExportFormat, { label: string; extension: string; mime: string }>
export function exportText(graph: Graph, format: ExportFormat, opts?: { details?: boolean }): string   // details: dagitty only
export function exportFileName(graphName: string | undefined, format: ExportFormat): string           // `${fileSlug(name)}${extension}`
```

| Format | `label` | `extension` | `mime` |
|---|---|---|---|
| `yaml` | GraphCreator | `.dag.yaml` | `application/yaml` |
| `dagitty` | dagitty | `.dagitty.txt` | `text/plain` |
| `gml` | GML | `.gml` | `text/plain` |
| `dot` | DOT | `.dot` | `text/vnd.graphviz` |
| `networkx` | networkx JSON | `.json` | `application/json` |
| `bnlearn` | bnlearn | `.bnlearn.txt` | `text/plain` |
| `tetrad` | Tetrad | `.tetrad.txt` | `text/plain` |
| `mermaid` | Mermaid | `.mmd` | `text/plain` |

**Detection.** `detectFormat` (phase 31) decides in this order:

1. **File name:**
   - `.yaml`/`.yml` → `yaml`;
   - `.gml` → `gml`;
   - `.dot`/`.gv` → `dot`;
   - `.json` → `networkx`.
2. **Text that starts with `{`,** after leading whitespace, and that `JSON.parse` reads as an object with a `nodes` array → `networkx`. Text that starts with `{` but is not such JSON goes on to the next rules: a headerless dagitty file may start with a group, `{a b} -> c`.
3. **The first token is `graph` followed by `[`,** after any leading `#` comment lines → `gml`.
4. **The first word is `digraph` or `strict digraph`,** after any leading `//`, `/* */` or `#` comments → `dot`. dagitty's own `graph {` header still goes to dagitty, which rejects it with its own message.
5. **Otherwise,** the phase 18 rules: YAML keys → `yaml`, else `dagitty`.

`parseGraphText` dispatches to the matching parser. Up to phase 18, `digraph` text went to `parseDagitty` and got its "graph type" error; now it is read as DOT.

#### GML (`gml.ts`, phase 33)

```ts
export function toGml(graph: Graph): string
export function parseGml(text: string): Result<Graph>
```

The 4.1 example graph becomes the following. The rest of the nodes and edges follow the same pattern.

```
graph [
  directed 1
  name "Smoking and birth weight"
  node [
    id 0
    label "Maternal_smoking"
    name "Maternal smoking"
    role "exposure"
    type "nominal"
    levels "never"
    levels "former"
    levels "current"
    description "Self-reported during pregnancy"
    graphics [
      x 48
      y 48
    ]
  ]
  node [
    id 2
    label "SES"
    name "SES"
    type "ordinal"
    levels "low"
    levels "mid"
    levels "high"
    graphics [
      x 198
      y -72
    ]
  ]
  edge [
    source 2
    target 0
    evidence "PMID:123"
    evidence "doi:10.1000/xyz"
    note "Well established"
  ]
]
```

- **Writing.**
  - `directed 1` comes first, then `name` when the graph has one.
  - One `node [ … ]` per node, in graph order. `id` is the 0-based index. `label` is the safe id: networkx's `parse_gml`, which DoWhy uses, names nodes by `label`. `name` is the full name and is always written.
  - Then `role` (not written when `other`), `type`, `subtype`, one `levels` line per level, `description` and `unit`, each only when set.
  - Then `graphics [ x y ]` with the circle's centre in canvas pixels, y down (as yEd and Gephi read it).
  - One `edge [ … ]` per edge with `source` and `target` (node ids), one `evidence` line per item, and `note`.
  - Two-space indentation.
  - Strings are in double quotes. `"` and `&` are written `&#34;` and `&#38;`, and characters beyond ASCII as `&#<decimal>;`, exactly as networkx's `write_gml` does.
- **Reading.**
  - The grammar is GML's: `key value` pairs, where a value is an integer, a real, a quoted string or a list `[ … ]`, and `#` starts a comment to the end of the line.
  - The text must contain one top-level `graph [ … ]`. A missing graph gives `This text is not a GML graph (graph [ … ] is missing).`
  - `directed` must be `1`. Otherwise: `This GML graph is not directed. GraphCreator reads directed graphs (directed 1) only.`
  - `multigraph 1` gives `GML multigraphs are not supported.`
  - The graph's `name`, or else its `label`, becomes the graph name.
  - Nodes: `id` is required and its text is the node key. The name is `name`, else `label`, else the id. The other keys are as written above, and repeated keys form a list. The old key `var_type` of files exported before wave 42 is read too (`buildGraph` step 1). The centre comes from `graphics`' `x` and `y`. Other keys inside `graphics` are ignored silently.
  - Edges: `source`, `target`, `evidence`, `note`. `id`, `label` and `graphics` are ignored silently.
  - Character references (`&#34;`, `&#x22;`, `&quot;`, `&amp;`, `&lt;`, `&gt;`, `&apos;`) are decoded.
  - Any other key gives `ignoredAttribute('GML', key, line)`, once per key.
  - Syntax errors stop at the first one, with `Line N:` messages in the dagitty style (4.2 "Details fixed in phase 5").
- **Round trip:** `toYaml(parseGml(toGml(g)).value)` equals `toYaml(g)` up to positions within 0.1 px.

Details fixed in phase 33:
- Escaping turns every character outside printable ASCII into `&#<code point>;` (tabs, newlines and emoji too). An unknown named reference is left as written.
- Tokens: a key is `[A-Za-z_][0-9A-Za-z_]*`; strings have no escapes and may span lines; `#` starts a comment anywhere outside strings. A number used as text or as a node key is `String(Number(text))`, so `1.0` and `1` are the same id.
- Further messages, each with `line`: `Line N: "%" is not valid GML syntax.`, `Line N: a list [ … ] is not closed (missing ]).`, `Line N: this text has more than one GML graph; GraphCreator reads one.`, `Line N: a node has no id.`, `Line N: an edge has no source.` / `… no target.`, `Line N: <key> must be one number or text.`, `Line N: graphics x and y must be numbers.`, `Line N: node must be a list, as in node [ id 0 ].` and `Line N: edge must be a list, as in edge [ source 0 target 1 ].`
- The missing-graph, second-graph, `directed` and `multigraph` checks each stop at once, in that order; a missing `directed` counts as not directed. Other GML errors are collected and come before `buildGraph`'s.
- Only the first `graphics` block and its first `x` and `y` are used; a node with only one of them has no centre. Keys outside `graph [ … ]` (yEd's `Creator`, `Version`) are ignored silently.
- A defined but empty `levels` list cannot be written as repeated keys, so it comes back absent (also in DOT and JSON, through `buildGraph`).

#### DOT (`dot.ts`, phase 34)

```ts
export function toDot(graph: Graph): string
export function parseDot(text: string): Result<Graph>
```

```
digraph "Smoking and birth weight" {
  node [shape=circle, style=filled, fontname="Helvetica"]
  edge [color="#64748b"]
  Maternal_smoking [label="Maternal smoking", gc_role="exposure", gc_type="nominal", gc_levels="never;former;current", gc_description="Self-reported during pregnancy", pos="36,-36!", fillcolor="#e3f1e8", color="#4a946a", fontcolor="#24563a"]
  Birth_weight [label="Birth weight", gc_role="outcome", gc_type="quantitative", gc_subtype="continuous", gc_unit="g", pos="261,-36!", fillcolor="#e2eaf8", color="#5b83cf", fontcolor="#23407a"]
  SES [gc_type="ordinal", gc_levels="low;mid;high", pos="148.5,54!", fillcolor="#ffffff", color="#7d8a9c", fontcolor="#0f172a"]
  Genetic_factors [label="Genetic factors", gc_role="latent", pos="148.5,-126!", fillcolor="#f3f4f6", color="#80868f", fontcolor="#374151"]
  SES -> Maternal_smoking [gc_evidence="PMID:123;doi:10.1000/xyz", gc_note="Well established"]
  Maternal_smoking -> Birth_weight
  SES -> Birth_weight
  Genetic_factors -> Birth_weight
}
```

- **Writing.**
  - The header is `digraph "<name>" {`, or `digraph {` without a name.
  - Then the `node` and `edge` default lines shown above. The edge colour is `EXPORT_PALETTES.light.edge`.
  - One node line per node, in graph order: the safe id, then in this order `label` (only when the name differs from the id), `gc_role` (not written when `other`), `gc_type`, `gc_subtype`, `gc_levels` (`encodeList`), `gc_description`, `gc_unit`, `pos`, and the role's `fillcolor`, `color` and `fontcolor` from `EXPORT_PALETTES.light`.
  - `pos` is the circle's centre in points with y up, as Graphviz uses it: `x × 0.75, −y × 0.75`, with `!` so `neato -n` keeps it.
  - One edge line per edge, with `[gc_evidence=…, gc_note=…]` only when set.
  - The attribute names use `_` rather than dagitty's `.`, because a DOT name with a dot would need quotes.
  - Every value is quoted, with `\` and `"` escaped by a backslash.
- **Reading.** A subset of the Graphviz grammar:
  - Header: `[strict] digraph [id] {`. `graph {` and `--` are errors with the dagitty wording: `Line N: undirected edges (--) are not supported yet. GraphCreator v1 supports directed edges only.` and `Line N: undirected graphs (graph { … }) are not supported. GraphCreator reads directed graphs (digraph) only.`
  - Node statements: `id [attrs]`.
  - Edge statements: `operand (-> operand)+ [attrs]`, where an operand is an id or a group `{ … }` / `subgraph [id] { … }`. Groups expand as in dagitty (4.2), and nodes inside a subgraph are created as usual.
  - Attribute statements (`graph|node|edge [attrs]`) and `id = id` graph attributes are read and ignored silently, except the graph's `label`, which becomes the graph name when the header has no id.
  - Ids: bare words (`[A-Za-z_\u0080-￿][A-Za-z0-9_\u0080-￿]*`), numerals, and double-quoted strings with `\"` and `\\` escapes. `"a" + "b"` concatenation is supported.
  - Comments: `//`, `/* */`, and lines starting with `#`.
  - HTML strings (`<…>`) and ports (`a:n`) are errors: `Line N: HTML labels (<…>) are not supported.` and `Line N: ports (a:n) are not supported.`
  - A node is created when its id first appears. The name is `label`, else the id; a `label` of `\N` means the id.
  - The `gc_*` keys are read as metadata, with `gc_levels` and `gc_evidence` passed through `decodeList`. The old key `gc_var_type` of files exported before wave 42 is read too (`buildGraph` step 1).
  - `pos="x,y"` or `"x,y!"` gives the centre `(x / 0.75, −y / 0.75)`.
  - These styling keys are ignored silently: `shape`, `style`, `color`, `fillcolor`, `fontcolor`, `fontname`, `fontsize`, `width`, `height`, `fixedsize`, `penwidth`, `arrowhead`, `arrowsize`, `xlabel`, and `pos` on edges.
  - Any other key gives `ignoredAttribute('DOT', key, line)`.
- **Round trip:** as for GML.

Details fixed in phase 34:
- **Quoting on export:** a safe id is written bare only when it matches `[A-Za-z_][A-Za-z0-9_]*` and is not a DOT keyword (`strict`, `graph`, `digraph`, `subgraph`, `node`, `edge`, in any case); otherwise it is quoted (`"1st_visit"`, `"a.b"`, `"node"`), because `toDagittyIds` can produce ids with `.` or a leading digit.
- **Reading:** keywords are recognised in any case, and `"A"` and `A` are the same node. `\N` is checked on the label as written, so `label="\\N"` is a node named `\N`; an empty label means the id. Quoted strings unescape only `\"` and `\\` (Graphviz label escapes such as `\n` stay literal), and backslash-newline continues a string.
- Attributes need `=`; `,` or `;` separate them and several `[…]` lists are joined. A `#` line is skipped only when `#` is its first non-blank character. All keys in `graph`/`node`/`edge` default statements are silent; the graph `label` is read only at the top level.
- A subgraph used in an edge stands for every node named inside it (`{A -> B} -> C` gives A→B, A→C and B→C). `gc_evidence` and `gc_note` on a chain apply to every edge of it; on edges, `label` and other `gc_*` keys warn.
- Further messages: `Line N: pos="<value>" is not a valid position; DOT positions look like pos="31.5,-27!".`, `Line N: a comment /* … */ is not closed (missing */).`, `Line N: "<c>" is not valid DOT syntax.` and the dagitty-style `not valid here`, `ends too early` and unclosed-quote messages. Syntax errors stop at the first one in source order, so `graph { a -- b }` reports the undirected-graph error.

#### networkx JSON (`networkx.ts`, phase 35)

```ts
export function toNetworkx(graph: Graph): string
export function parseNetworkx(text: string): Result<Graph>
```

```json
{
  "directed": true,
  "multigraph": false,
  "graph": {
    "name": "Smoking and birth weight"
  },
  "nodes": [
    {
      "id": "Maternal_smoking",
      "name": "Maternal smoking",
      "role": "exposure",
      "type": "nominal",
      "levels": ["never", "former", "current"],
      "description": "Self-reported during pregnancy",
      "pos": [48, 48]
    }
  ],
  "edges": [
    {
      "source": "SES",
      "target": "Maternal_smoking",
      "evidence": ["PMID:123", "doi:10.1000/xyz"],
      "note": "Well established"
    }
  ]
}
```

- **Writing.**
  - The node-link format of networkx's `node_link_data`.
  - `edges` is used as the key, which is networkx 3.7's default. Python reads it with `nx.node_link_graph(data, edges="edges")`, which works from networkx 3.4.
  - Node keys, in this order: `id` (the safe id), `name` (always), `role` (not written when `other`), `type`, `subtype`, `levels`, `description`, `unit`, `pos`. `pos` is the circle's centre in canvas pixels, y down. Edge keys: `source`, `target`, `evidence` (only when not empty), `note`.
  - `graph` is `{}` without a name.
  - Written with `JSON.stringify(data, null, 2)` and a newline. Short arrays of strings and numbers (`levels`, `evidence`, `pos`) are put back on one line, as above. This is a post-processing step that joins an array whose items are all strings or numbers.
- **Reading.**
  - The text must parse as JSON (else `The file is not valid JSON: <parser message>.`) and be an object with a `nodes` array (else `This JSON is not a networkx graph (it has no "nodes" list).`).
  - `"directed"` must be `true` (else `This networkx graph is not directed. GraphCreator reads directed graphs only.`).
  - `"multigraph": true` gives `networkx multigraphs are not supported.`
  - Edges are read from `edges`, or else `links` (the key before networkx 3.4). Neither present means no edges.
  - `graph.name` becomes the graph name.
  - Nodes: `id` (a string or number, used as text) is required. The name is `name`, else `label`, else the id. The metadata keys are as written above; the old key `var_type` of files exported before wave 42 is read too (`buildGraph` step 1). `pos` must be two numbers.
  - Other keys on nodes, on edges or in `graph` give `ignoredAttribute('networkx', key)`, once per key.
- **Round trip:** as for GML.

Details fixed in phase 35:
- The checks stop at the first failure in the order: invalid JSON, no `nodes`, not directed, multigraph. A missing `"directed"` counts as not directed (networkx's default).
- `edges` is read whenever that key exists, even next to `links`. A chosen key that is not a list gives `This JSON is not a networkx graph ("edges" is not a list).` (or `"links"`).
- Malformed items are collected, 1-based: `Node N in the "nodes" list is not an object.`, `Node N in the "nodes" list needs an "id" (text or a number).`, `Edge N in the "edges" list is not an object.`, `Edge N in the "edges" list needs a "source" and a "target" (text or a number).` Then the field errors `Node "X": pos must be a list of two numbers, like [42, 42].`, `Node "X": name must be text.` and `The graph name must be text.`, before `buildGraph`'s. A numeric `name`, `label` or graph name is read as text.
- An unknown key warns once in the whole file, in order of first appearance with `graph` first; unknown top-level keys and a `graph` that is not an object are ignored silently.
- The one-line arrays come from a regex on the `JSON.stringify` output that joins only arrays whose every line is one JSON string or number.

#### bnlearn (`bnlearn.ts`, phase 36)

```ts
export function toBnlearn(graph: Graph): string
```

The model string of `bnlearn::modelstring`: one `[node]` or `[node|parent1:parent2]` per node, in graph order, with the parents in graph order and safe ids throughout, all on one line. For the 4.1 graph:

```
[Maternal_smoking|SES][Birth_weight|Maternal_smoking:SES:Genetic_factors][SES][Genetic_factors]
```

It is read in R with `bnlearn::model2network("…")`. Roles, types and positions are lost; the dialog note says so. Safe ids never contain `[`, `]`, `|` or `:`.

#### Tetrad (`tetrad.ts`, phase 36)

```ts
export function toTetrad(graph: Graph): string
```

Tetrad's saved graph text, which causal-learn's `txt2generalgraph` also reads:

```
Graph Nodes:
Maternal_smoking;Birth_weight;SES;Genetic_factors

Graph Edges:
1. SES --> Maternal_smoking
2. Maternal_smoking --> Birth_weight
3. SES --> Birth_weight
4. Genetic_factors --> Birth_weight
```

The nodes are in graph order and the edges in graph order, numbered from 1. A graph without edges ends after `Graph Edges:`. Roles, latent included, types and positions are lost. Tetrad's manual also describes a form with latent nodes in parentheses, but tools do not read it, so it is not used (section 7).

#### Mermaid (`mermaid.ts`, phase 36)

```ts
export function toMermaid(graph: Graph): string
```

```
%% Smoking and birth weight
flowchart TB
  v1(("Maternal smoking"))
  v2(("Birth weight"))
  v3(("SES"))
  v4(("Genetic factors"))
  v3 --> v1
  v1 --> v2
  v3 --> v2
  v4 --> v2
  classDef exposure fill:#e3f1e8,stroke:#4a946a,color:#24563a
  classDef outcome fill:#e2eaf8,stroke:#5b83cf,color:#23407a
  classDef latent fill:#f3f4f6,stroke:#80868f,color:#374151
  classDef other fill:#ffffff,stroke:#7d8a9c,color:#0f172a
  class v1 exposure
  class v2 outcome
  class v4 latent
  class v3 other
```

- **Lines in order.**
  - A comment line with the graph name (only when it has one), then `flowchart TB`.
  - One circle node per node (`v<i>((" … "))`, in graph order) and one `-->` per edge.
  - Then, for each role in use in `ROLES` order, a `classDef` line with the role's colours from `EXPORT_PALETTES.light`.
  - Then, for each role in use in `ROLES` order, one `class <ids> <role>` line, with the ids comma-separated in graph order.
- **Escaping.** In names, `#` first becomes `#35;`, then `"` becomes `#quot;`, `<` becomes `#lt;` and `>` becomes `#gt;` (Mermaid's entity codes).
- **What is lost.** Mermaid lays the graph out itself, so positions are not kept. Types, levels and evidence are not written.

Details fixed in phase 36:
- Empty graph: bnlearn gives `''` (the one writer without a final newline), Tetrad `Graph Nodes:\n\n\nGraph Edges:\n` (an empty node line, as Tetrad writes it), Mermaid `flowchart TB\n`.
- Tetrad numbers only the edges it writes, so skipped edges leave no gaps. bnlearn lists each parent once.
- Line breaks in the graph name become one space in Mermaid's `%%` comment. `class` lines join ids with `,` and no spaces (`class v1,v4 selected`).

### 4.16 Simulation details (`src/model/simulation.ts`, phases 49–56)

Optional facts that let a simulator generate synthetic data from a GraphCreator file:

- how common each level of a variable is (**shares**);
- how a variable's causes combine (**form**);
- whether an arrow raises or lowers its effect (**sign**);
- how strong the effect is (**strength**).

GraphCreator defines this representation, and simulators read the `.dag.yaml` file directly. A synthetic-data project that turns DAGs into tabular data sets is the first reader. [FORMAT.md](FORMAT.md) (phase 55) describes the format for such readers.

Every field is optional. A graph without them behaves as before, and its file is byte-identical to before. `schema` stayed `graphcreator/0.1`, and the fields were added to it; the version moved to `graphcreator/0.2` only with the node types of [CODES_SPEC.md](CODES_SPEC.md) 3.8. Only the YAML file carries the fields; share links and autosave get them for free, because both use `toYaml`. The exchange formats (4.2 details, 4.15) leave them out, and their notes say so (5.9 "Dialog notes").

#### Constants and types (`src/model/schema.ts`, `src/model/graph.ts`)

```ts
export const SIGNS = ['positive', 'negative'] as const
export const STRENGTHS = ['small', 'medium', 'large'] as const
export const FORMS = ['linear', 'smooth', 'threshold'] as const
export type Sign = (typeof SIGNS)[number]
export type Strength = (typeof STRENGTHS)[number]
export type Form = (typeof FORMS)[number]
/** One sign for the edge, or one per level of the end whose levels carry signs (keys are level names). */
export type EdgeSign = Sign | Record<string, Sign>

// additions to GNode (3.2)
shares?: number[]       // only with levels; same length and order as levels; each finite and >= 0
form?: Form
// additions to GEdge (3.2)
sign?: EdgeSign         // a map is never empty (an empty map is stored as undefined)
strength?: Strength
```

**Levels in signs.** The two ends of an edge use different thresholds, because they ask different questions:

- A node is *nominal with more than two levels* (`hasThreeOrMoreClasses`) when its `type` is `nominal` and it has three or more levels. An ordinal node never is: its levels are ordered, so one sign has a meaning. The **effect** side and the `none` rule use this; below, "nominal" in the sign shapes means this. An effect's levels are alternatives whose chances add up to 1, so a binary effect needs only one sign: if "yes" becomes more likely, "no" becomes less likely.
- A node *has levels for signs* when its `type` is `nominal` and it has two or more levels (`hasClasses`). The **cause** side uses this. A cause's levels are not alternatives in one sum, so every level, the first included, has its own answer to "does being in this level raise or lower the effect?" — a two-level cause as much as a three-level one.

#### Meaning

- **Shares** are the proportions of an ordinal or nominal variable's levels in the population, in level order: `levels: [no, yes]` with `shares: [0.88, 0.12]` means 12 % "yes". On a node with causes, they are the overall proportions the simulator should aim for (by choosing intercepts or thresholds), for example "SSI occurs in 8 %". Shares should add up to 1. When they do not, GraphCreator warns, and readers treat them as weights and normalise.
- **Form** says how a node's causes combine:
  - `linear`: effects add up in straight lines.
  - `smooth`: effects curve. They can grow, level off or bend. A neural-network mechanism fits here.
  - `threshold`: effects switch at cut-offs. A tree mechanism fits here.
  - Noise is left to the simulator. A form on a node without causes means nothing (warning).
- **Strength** is the size of the effect, whatever its sign. The bands are named. As guidance on a standardised scale (a standardised coefficient or comparable), small is about 0.1–0.3, medium 0.3–0.6 and large 0.6–1.0. A reader may use other numbers, but these are the shared default. With per-level signs, the strength applies to each signed level.
- **Sign**, by the shape of the edge (`signShape` below):
  - `single`, when the child is not nominal with three or more levels and the parent has no levels for signs: one word. `positive` means a higher cause gives a higher effect, and `negative` a lower one. For an ordinal cause a later level counts as higher; for a binary child, `positive` means its later level ("yes") becomes more likely.
  - `child-levels`, when the child is nominal with three or more levels: a map from child levels to signs. `positive` means the cause makes that level more likely, `negative` less likely. Levels left out are unspecified. The child wins over the parent, so an edge from a two-level cause into a nominal child is `child-levels`.
  - `parent-levels`, when the child is not nominal with three or more levels and the parent has levels for signs: a map from **all** the parent's levels to signs. `B: positive` means that being in level B gives a higher child than the average over the parent's levels, and `negative` a lower one. There is no reference level: every level can be signed, and levels left out are unspecified. Any combination is allowed, every level positive included, because the graph may describe a sample that is not a representative population sample; GraphCreator neither restricts nor warns about the combination, and a reader whose model needs the level effects to cancel out centres them itself.
    - **A single word** on a `parent-levels` edge is accepted when the parent has exactly two levels, and means a sign on the second level, the first unspecified ("yes raises it"). This is how a file written before per-level signs reads, and such a file keeps its meaning, its badge and its text. With three or more levels a word does not fit (warning below).
  - `none`, when both ends are nominal with three or more levels: no sign is allowed (a level × level table is too detailed to edit). A sign gives a warning; strength is still allowed.
- `sign` and `strength` are independent; either can be set alone.

#### Helpers (`src/model/simulation.ts`, pure, phases 49 and 63)

```ts
export type SignShape = 'single' | 'child-levels' | 'parent-levels' | 'none'
export function hasThreeOrMoreClasses(node: GNode): boolean                      // type nominal with three or more levels
export function hasClasses(node: GNode): boolean                     // type nominal with two or more levels
export function signShape(graph: Graph, edge: GEdge): SignShape     // missing endpoints count as neither
/** The node whose levels key a sign map: the child for 'child-levels', the parent for 'parent-levels', else undefined. */
export function signLevelsNode(graph: Graph, edge: GEdge): GNode | undefined
/** The edge's sign as a map over the levels of `signLevelsNode`, or undefined when it has none or does not fit. */
export function signLevelMap(graph: Graph, edge: GEdge): Record<string, Sign> | undefined
export function signFits(graph: Graph, edge: GEdge): boolean         // whether the stored sign fits the shape
export function signBadge(sign: EdgeSign | undefined): 'positive' | 'negative' | 'mixed' | undefined
export function equalShares(n: number): number[]                     // n >= 1; each 1/n rounded to 4 decimals, the last takes the remainder
export function sharesTotal(shares: number[]): number
export function setLevels(graph: Graph, nodeId: string, levels: string[], origin: (number | null)[]): Graph
export function hasSimulationDetails(item: GNode | GEdge): boolean   // subtype (wave 42), shares, form, sign or strength set
```

- `signBadge`: a word gives itself. A map whose values are all the same gives that value, and a map with both values gives `'mixed'`. `undefined` and an empty map give `undefined`. A `parent-levels` map usually holds both values, so such an edge usually badges as `±`.
- `signLevelMap`: on a `child-levels` or `parent-levels` edge, a stored map gives itself, and a word gives `{<second level>: word}` on a `parent-levels` edge whose parent has exactly two levels (the shorthand above). Everything else gives `undefined`: no sign, another shape, or a sign that does not fit. Keys that name no level are kept, so the editor and the validator see them.
- `signFits`: `undefined` always fits; `single` wants a word; `child-levels` and `parent-levels` want `signLevelMap` to be defined; nothing fits `none`. The editor (5.9) and `validateGraph` (4.4) both use it, so they cannot drift apart.
- `equalShares(3)` is `[0.3333, 0.3333, 0.3334]`; `equalShares(2)` is `[0.5, 0.5]`. The remainder is rounded to 4 decimals as well.
- `setLevels` replaces the node's levels. `origin[i]` is the index in the old `levels` that new item `i` came from, or `null` for a new item, and `origin` has the same length as `levels`.
  - **Shares:** when the node has them, new item `i` gets the old share at `origin[i]`, or 0 for a new item.
  - **Sign maps:** for each incident edge whose `signLevelsNode` (computed on the old graph) is this node, a key that named old level `origin[i]` is renamed to `levels[i]`, and keys of removed levels are dropped. A map left empty becomes `undefined`. Other edges are untouched.
  - The levels themselves go through the same normalisation as `updateNode` (3.2), so `setLevels` on a node without a leveled type drops them.
- `updateNode` (3.2 addition): `shares` is dropped whenever `levels` is (a type without levels). A patch that sets `levels` without `shares` also drops `shares`: callers that want shares to follow their levels use `setLevels`. `form: undefined` in a patch removes the form.
- `updateEdge` (3.2 addition): the patch type becomes `Partial<Pick<GEdge, 'evidence' | 'note' | 'sign' | 'strength'>>`. `sign: undefined` and `strength: undefined` remove the key, and an empty sign map counts as `undefined`.
- Neither `updateNode`/`updateEdge` nor `setLevels` rounds or clamps numbers. The editors do that (5.9).

#### File (4.1 additions, phase 50)

```yaml
schema: graphcreator/0.2
name: Surgical site infection
nodes:
  - name: Diabetes
    type: nominal
    levels: ["no", "yes"]
    shares: [0.88, 0.12]
    pos: [0, 0]
  - name: Wound class
    type: nominal
    levels: [clean, clean-contaminated, contaminated]
    shares: [0.6, 0.3, 0.1]
    form: threshold
    pos: [0, 160]
  - name: SSI
    role: outcome
    type: nominal
    levels: ["no", "yes"]
    shares: [0.92, 0.08]
    form: linear
    pos: [300, 80]
edges:
  - from: Diabetes
    to: SSI
    sign: positive
    strength: medium
  - from: Diabetes
    to: Wound class
    sign: {clean: negative, contaminated: positive}
    strength: small
  - from: Wound class
    to: SSI
    sign: {clean: negative, clean-contaminated: positive, contaminated: positive}
    strength: large
```

| Field | Type | Required | Rules |
|---|---|---|---|
| `nodes[].shares` | list of numbers | no | Only with `levels`; one per level, in level order; each ≥ 0. Flow style. |
| `nodes[].form` | enum `FORMS` | no | |
| `edges[].sign` | `positive` or `negative`, or a map from level names to `positive`/`negative` | no | A map is written in flow style, with its keys in the level order of `signLevelsNode` and any other keys after them in their original order. An empty map `{}` is read as absent. A word on a `parent-levels` edge is only written when it was read that way; the editors write maps. |
| `edges[].strength` | enum `STRENGTHS` | no | |

- **Key order** when writing: node `name, role, type, subtype, levels, shares, description, codes, unit, unit_label, form, pos` (`codes` and `unit_label`: [CODES_SPEC.md](CODES_SPEC.md) 3.1); edge `from, to, sign, strength, evidence, note`.
- **Numbers** in `shares` are written as JavaScript writes them (`0.12`, `1`), never as `-0`.
- **Zod** (`GraphFileSchema`): `shares: z.array(z.number())`, `form: z.enum(FORMS)`, `sign: z.union([z.enum(SIGNS), z.record(z.string(), z.enum(SIGNS))])`, `strength: z.enum(STRENGTHS)`, all optional. Messages follow 4.1:
  - `Node "SES": shares must be a list of numbers.`
  - `Node "SES": form must be one of linear, smooth, threshold.`
  - `Edge from "A" to "B": sign must be positive or negative, or a map from levels to positive or negative.`
  - `Edge from "A" to "B": strength must be one of small, medium, large.`
- **YAML 1.1 safety** (applies to every file `toYaml` writes, not only those with simulation details). Python's PyYAML reads YAML 1.1, where `yes`, `no`, `on`, `off`, `y`, `n`, `true`, `false`, `null` and `~` (in any of their spellings: lower case, Capitalised, UPPER), numbers in 1.1 forms (`1_000`, `0x1F`, `0o17`, `1:30`, `.inf`, `.nan`) and dates (`2024-01-31`) are not text. `toYaml` writes any string scalar that YAML 1.1 would read as one of these in double quotes: names, `from`/`to`, levels, sign-map keys and every other text field. Strings that YAML 1.2 already quotes stay as they are. The canonical round trip (4.1) still holds.

#### Validation (4.4 additions, phase 51)

`validateGraph` adds these issues. `parseYaml` reports the errors as it reports other semantic errors (step 4) and the warnings with the others (step 7).

Errors, after the unit error and in node order. The editors never produce them, so they come only from files:
- `Node "SES" has shares, but only ordinal and nominal variables with levels can have shares.`
- `Node "SES" has 2 shares for 3 levels.`
- `Node "SES" has a negative share.` (also for a share that is not a finite number).

Warnings, after the existing ones: node warnings in node order, then edge warnings in edge order. Node warnings carry `nodeId` and edge warnings carry `edgeId` (3.3 addition below).
- Shares that do not add up to 1 within 0.001: `The shares of "SES" add up to 90%, not 100%.` The percentage is rounded to one decimal, without trailing zeros (`99.5%`, `90%`).
- `Node "SES" has a functional form but no causes.`
- A sign on a `none` edge (a word or a map): `The edge from "A" to "B" has a sign, but "A" and "B" are both nominal with more than two levels, so a sign has no clear meaning.`
- A word where `signLevelMap` gives `undefined`, that is on a `child-levels` edge or on a `parent-levels` edge whose parent has three or more levels: `The edge from "A" to "B" has one sign, but "B" is nominal with more than two levels. Give a sign per level instead.` (the name is that of the node whose levels key the map). A word on a `parent-levels` edge whose parent has exactly two levels is the shorthand above and gives no warning.
- A map on a `single` edge: `The edge from "A" to "B" has a sign per level, but neither "A" nor "B" is nominal with more than two levels. Give one sign instead.`
- A map key that is not a level of the end whose levels carry signs: `The edge from "A" to "B" has a sign for level "X", but "B" has no such level.` (one warning per key).
- A `child-levels` map that covers every child level with the same sign: `The edge from "A" to "B" makes every level of "B" more likely, but their chances add up to 100%, so at least one must become less likely.` For `negative`, the warning reads `less likely` … `more likely`. There is deliberately **no** matching warning for a `parent-levels` map whose levels all share a sign: a cause's levels are not one sum, and the graph may describe a sample that is not representative.

**3.3 addition (phase 49):** `Issue` gains `edgeId?: string`, set on issues about one edge. `IssueList` and `IssuesDialog` show such issues as buttons that select the edge (5.9).

#### Store (4.6 and 4.10 additions, phase 49)

```ts
setLevels(nodeId: string, levels: string[], origin: (number | null)[]): void   // delegates to simulation.setLevels
```

- `updateNode` takes `shares` and `form` in its patch as it is, and `updateEdge` takes `sign` and `strength` (3.2 additions above).
- `setLevels` is recorded in the undo history like `updateNode` (4.10): one step, nothing recorded when the graph does not change.

#### UI store (4.7 addition, phase 49)

The pattern of `dagittyDetails` (5.4):
```ts
export const SIMULATION_OPEN_KEY = 'graphcreator:simulation-open'
simulationOpen: boolean                 // initial value from readSimulationOpen(safeLocalStorage())
setSimulationOpen(open: boolean): void  // also writes
export function readSimulationOpen(storage: Pick<Storage, 'getItem'> | null): boolean   // true only for the stored text '1'
export function writeSimulationOpen(storage: Pick<Storage, 'setItem'> | null, open: boolean): void   // '1' or '0'; ignores null or throwing storage
```

#### Images (4.11 addition, phase 55)

- `ImageOptions` gains `signs?: boolean` (default false).
- With `signs`, every edge whose `signBadge` is defined gets a badge at the midpoint between its two drawn end points: a circle of radius 8, filled with the palette's background, with a 1 px stroke in the edge colour, and the character `+`, `−` (U+2212) or `±` at 12 px, weight 500, in the edge colour, centred.
- `Scene` gains `badges: { circle: SceneCircle; text: SceneText }[]`, drawn after the edges and before the circles. The `circles[i]`/`nodeIds[i]` pairing is unchanged.
- `toSvg` and `sceneToPdf` draw the badges.
- `toTikz(graph, { legend, signs })` adds one `\node[circle, draw=gcEdge, fill=white, line width=0.75pt, minimum size=12pt, inner sep=0pt, font=\sffamily\scriptsize, text=gcEdge] at (<x>,<y>) {$+$};` per badge (`$-$`, `$\pm$`), after the edges.
- The legend does not explain the badges. (Phase 70 changes this: with Legend on, the legend lists the display options that are on, 4.18 "Images".)
- From phase 68 the `signs` option comes from the Display section (5.11), not an Export dialog checkbox, and is off by default; phase 70 colours the badges with Sign colors on.

### 4.17 Equal circles, name preview and graph lock (phases 57–62)

These are three changes from GitHub issues, agreed on 2026-11-13:

- **#5:** every circle has the same size, and long names get a smaller font (5.7.6). This replaces circles sized by their names. It is the only style; there is no switch.
- **#3:** the circle shows the name as it is being typed in the editor (5.3).
- **#4:** a graph can be locked, for example after the variables were imported from study metadata. A locked graph is read-only: nothing about it can be changed, positions included (5.10).

#### Size (`src/model/nodeSize.ts`, phase 57)

The contract is in 5.7.6.
- `nodeDiameter`, `wrapLabel`, `NODE_MIN_DIAMETER`, `NODE_MAX_DIAMETER` and `LABEL_MAX_CHARS` are removed. Every caller uses `NODE_DIAMETER_PX` for sizes and centres, and `nodeLabel` for the text: the canvas, `layout.ts`, `graphStore.ts`, the image scene and TikZ, and the exchange formats that convert between centres and top-left positions (`exchange.ts`, `gml.ts`, `dot.ts`, `networkx.ts`).
- `pos` keeps meaning "top-left of the node's box" (3.2). Files are unchanged. A circle in a file saved before phase 57 is drawn up to 20 px off its old centre (the old diameters were 64–136 px). There is no migration.
- `renameNode` no longer shifts `pos` (4.6), since a rename keeps the size.

#### File (4.1 addition, phase 57)

- `GraphFileSchema` gains the optional top-level key `locked: boolean`.
- `parseYaml` reads `locked: true` as `Graph.locked = true`, and `locked: false` as absent.
- `toYaml` writes `locked: true` after `name` when the graph is locked, and nothing otherwise. A graph that is not locked therefore saves byte-identically to before, and every existing fixture still round-trips.
- The schema version does not change for the lock, as for the simulation fields (it was `graphcreator/0.1` then; it is `graphcreator/0.2` since [CODES_SPEC.md](CODES_SPEC.md) 3.8).
- The lock lives only in the GraphCreator file. Autosave and share links carry it, because they use `toYaml` and `parseYaml`. The exchange formats (dagitty, GML, DOT, networkx JSON, bnlearn, Tetrad, Mermaid) neither write nor read it, so a graph opened from one of them starts unlocked.
- FORMAT.md documents the key as an editor setting that readers can ignore.

#### Store (4.6 and 4.10 additions, phase 57)

```ts
setLocked(on: boolean): void            // sets or removes graph.locked; recorded in the history
export const GRAPH_LOCKED_MESSAGE = 'This graph is locked.'
```

**The rule:** while `graph.locked` is true, every action that would change `graph` does nothing, with two exceptions, `setLocked` (so the graph can be unlocked) and `replaceGraph` (so New, Open, a share link and a lesson still work).

- **Do nothing:** `addNodeAt` (returns `''`), `updateNode`, `setLevels`, `setAdjustedSet`, `removeSelection`, `moveNode`, `moveNodes`, `layout`, `connect` (returns `{ ok: false, reason: 'locked', message: GRAPH_LOCKED_MESSAGE }`; `EdgeCheck.reason` (4.3) gains `'locked'`, which only the store produces, never the pure `canAddEdge`), `updateEdge` and `setGraphName`. None of them records history.
- **`renameNode`:** returns `{ ok: false, errors: [{ message: GRAPH_LOCKED_MESSAGE, nodeId }] }` and changes nothing.
- **Still work:** `select`, `focusName` and `clearFocusName` (they do not change the graph), `undo`, `redo`, `setLocked` and `replaceGraph`.
- **Backstop:** the internal `commit` ignores a new graph when the current graph is locked and the new one is locked too. Unlocking passes, because its new graph is not locked, and `replaceGraph` does not go through `commit`. So an action that forgets its own guard still cannot change a locked graph.
- `setLocked` with the current state records nothing (4.10). The first undo after locking therefore unlocks the graph, and further undos work on it as usual. This is how a lock applied by mistake is taken back.
- Lessons are not affected. A lesson's `replaceGraph` swaps in its own practice graph, which is never locked, and puts the user's graph back afterwards with its lock.

#### UI store (4.7 addition, phase 57)

```ts
namePreview: { id: string; name: string } | null   // default null; never persisted
setNamePreview(preview: { id: string; name: string } | null): void
```

`NodeEditor` sets the preview and `Canvas` reads it (5.3). `replaceGraph`, `undo` and `redo` do not touch it. The editor clears it when it unmounts, because it is keyed by `id:revision`.

#### Copy (5.7.8 addition, phase 57)

| Key | Text |
|---|---|
| `GRAPH_LOCK.label` | "Lock graph" |
| `GRAPH_LOCK.tip` | "Lock graph: nothing in the graph can be changed. Variables, edges and their positions stay as they are." |
| `GRAPH_LOCK.note` | "This graph is locked. Unlock it in the tool rail to make changes." |
| `GRAPH_LOCK.reason` | "Not available while the graph is locked." |

### 4.18 Display options (`src/lib/display.ts`, phases 67–71)

Feedback asked to show the annotations of arrows visually. Agreed on 2026-11-17 in three design rounds:

- Six **display options** decide what the canvas and every exported image show besides names, roles and arrows: **Signs**, **Sign colors**, **Strength**, **Forms**, **Variable types** and **Dashed latent**.
- They are switched in a **Display** section of the Edit tab when nothing is selected (5.11), not in the Export dialog, so a picture is styled on the canvas and exported as it looks. The Export dialog keeps only Legend (5.11 "Export dialog").
- Every option is **off by default**, Signs included: from phase 69 the canvas no longer shows a sign badge until Signs is on.
- They are a **viewer preference** kept in this browser (like the Analysis switches, 4.14), not part of the graph, the file, share links or the undo history. They can be switched on a locked graph and during a lesson.

What each option shows (on the canvas and in images):

| Option | Shows |
|---|---|
| Signs | The `+`/`−`/`±` badge at the edge's midpoint (4.16 "Images", 5.9 "Canvas"), for edges with a `signBadge`. |
| Sign colors | Every edge's line and arrowhead in its **tone**: green for a positive sign, red for a negative one, the foreground colour (black in light, near-white in dark) for a mixed sign or none. With Signs on as well, the badge's border and glyph take the tone too. |
| Strength | The line width by strength: small 1.5 px (the default width), medium 3 px, large 4.5 px; an edge without strength stays 1.5 px. The arrowhead grows with the width (`arrowSizePx`). |
| Forms | A 20 px **mark** on the circle's rim at the top right (45°) for a node with a `form`: a circle with a glyph, a diagonal line for linear, an S-curve for smooth, a step for threshold. |
| Variable types | A 20 px mark on the rim at the top left for a node with a `type`, with the letter Q (quantitative), O (ordinal) or N (nominal). |
| Dashed latent | The outline of every latent node dashed (`5 3`). |

Red and green alone are hard to tell apart for colour-blind readers; Signs adds the `+`/`−` glyphs, so the two can be switched on together. The 5.7.2 rule "red appears only for errors" has this one exception, chosen by the user.

#### Contracts (`src/lib/display.ts`, pure, no DOM; phase 67)

```ts
export type DisplayKey = 'signs' | 'signColors' | 'strength' | 'forms' | 'types' | 'dashedLatent'
export const DISPLAY_KEYS: readonly DisplayKey[]          // in this order, also the switch order
export type DisplayOptions = Record<DisplayKey, boolean>
export const DISPLAY_DEFAULTS: DisplayOptions             // every key false

export type Tone = 'positive' | 'negative' | 'neutral'
export function signTone(sign: EdgeSign | undefined): Tone   // signBadge: positive → positive, negative → negative, mixed or undefined → neutral

export const EDGE_WIDTH_PX = 1.5                              // px, the default edge width (5.7.7)
export const STRENGTH_WIDTHS_PX: Record<Strength, number>    // small 1.5, medium 3, large 4.5
export function edgeWidthPx(strength: Strength | undefined): number   // STRENGTH_WIDTHS_PX[strength], else EDGE_WIDTH_PX
export function arrowSizePx(width: number): number          // 6 + 2 × width: 9 at 1.5 px (today's head), 12 at 3, 15 at 4.5; length and width of the closed head

export const TYPE_LETTERS: Record<NodeType, string>       // quantitative 'Q', ordinal 'O', nominal 'N'

export type GlyphSegment =
  | ['M', number, number] | ['L', number, number]
  | ['C', number, number, number, number, number, number]
export const GLYPH_BOX = 12                               // glyph coordinates lie in a 12 × 12 box, y down
export const FORM_GLYPHS: Record<Form, GlyphSegment[]>
//   linear:    M 1 11 L 11 1
//   smooth:    M 1 11 C 6 11 6 1 11 1
//   threshold: M 1 10 L 6 10 L 6 2 L 11 2
export function placeGlyph(segments: GlyphSegment[], cx: number, cy: number, size: number): GlyphSegment[]   // scaled to a size × size square centred on cx, cy
export function glyphPathData(segments: GlyphSegment[]): string   // SVG `d`, numbers with at most two decimals

export const MARK_DIAMETER_PX = 20                               // px, the rim marks' diameter (as the untyped dot, 5.7.7)
export const MARK_GLYPH_PX = 10                              // px, the glyph's square inside a mark
export type MarkCorner = 'top-left' | 'top-right'
export function markCentre(cx: number, cy: number, r: number, corner: MarkCorner): { x: number; y: number }   // on the circle of radius r at 45°: (cx ± r/√2, cy − r/√2)
```

`signTone`, `edgeWidthPx` and `arrowSizePx` are what both the canvas and the image scene use, so the two cannot drift.

#### Colours (5.7.2 and 4.11 additions, phase 67)

- `src/index.css` gains `--sign-positive` (light `#15803D`, dark `#4ADE80`) and `--sign-negative` (light `#B91C1C`, dark `#F87171`). The neutral tone is `--foreground`. `theme.test.ts` checks both against `--canvas` at 3:1 or more, as for edges.
- `ExportPalette` (`src/model/palette.ts`) gains `positive` and `negative`, the same literals, checked by `palette.test.ts`. The neutral tone is the palette's `foreground`.

#### UI store (4.7 addition, phase 67)

```ts
export const DISPLAY_STORAGE_KEY = 'graphcreator:display'
display: DisplayOptions                                   // initial value from readDisplay(safeLocalStorage())
setDisplay(key: DisplayKey, on: boolean): void            // also writes all options with writeDisplay
export function readDisplay(storage: Pick<Storage, 'getItem'> | null): DisplayOptions
export function writeDisplay(storage: Pick<Storage, 'setItem'> | null, display: DisplayOptions): void
```

`readDisplay` and `writeDisplay` behave as `readAnalysisOn` and `writeAnalysisOn` (4.14): each key's stored boolean, else its default; null or throwing storage and bad JSON give the defaults; writes to null or throwing storage are ignored.

#### Canvas data (phase 67)

`src/components/canvas/types.ts` gains optional fields, filled by `Canvas` only for options that are on:

```ts
CircleNodeData.form?: Form              // Forms on and the node has a form
CircleNodeData.typeLetter?: string      // Variable types on and the node has a type: TYPE_LETTERS[type]
CircleNodeData.dashed?: boolean         // Dashed latent on and the node is latent
FloatingEdgeData.tone?: Tone            // Sign colors on: signTone(edge.sign)
FloatingEdgeData.widthPx?: number         // Strength on: edgeWidthPx(edge.strength)
```

`FloatingEdgeData.sign` (5.9) is filled only while Signs is on.

#### Images (4.11 and 4.16 "Images" additions, phases 67 and 70)

- `ImageOptions` becomes `{ theme?: ImageTheme; legend?: boolean } & Partial<DisplayOptions>`; `signs` keeps its meaning and every other key defaults to false. `toTikz(graph, opts?: { legend?: boolean } & Partial<DisplayOptions>)`. With every display key false, every writer's output is byte-identical to before (the stored snapshots keep passing).
- `Scene` additions:

```ts
export interface SceneCircle { …; dash?: [number, number] }          // dashed outline (Dashed latent)
export interface ScenePath { segments: GlyphSegment[]; color: string; width: number }   // absolute image coordinates, stroked, not filled
export interface SceneMark { circle: SceneCircle; path?: ScenePath; text?: SceneText }   // a rim mark: a glyph (Forms) or a letter (Variable types)
Scene.marks: SceneMark[]                // drawn after the circles and names, before the legend
```

- **Edges:** the colour is the palette's `positive`, `negative` or `foreground` by `signTone` when `signColors` is on, else `edge`. The width is `edgeWidthPx(strength)` when `strength` is on, else 1.5. The arrowhead is `arrowSizePx(width)` long and wide (the line runs `arrowSizePx − 1` px into it, as now).
- **Sign badges:** with `signColors` on, the badge's stroke and glyph take the edge's colour.
- **Marks:** a circle of radius `MARK_DIAMETER_PX / 2 − 0.5` centred on `markCentre(node centre, NODE_DIAMETER_PX / 2, corner)`, filled with the palette's background and stroked 1 px in `edge`. A form mark holds `placeGlyph(FORM_GLYPHS[form], centre, MARK_GLYPH_PX)` stroked 1.5 px in `edge`; a type mark holds the letter at 11 px, weight 500, in `edge`, centred with the node text's baseline rule. Marks come in node order, the type mark before the form mark.
- **Dashed latent:** a latent node's circle gets `dash: [5, 3]`.
- **Legend:** with `legend` on, the box lists the roles as now and then, for each display option that is on and shows something in this graph, one row per look in use, in this order:
  - **Signs and Sign colors** (one group): a row per sign value in use among the drawn edges: positive, negative, mixed, and (only with Sign colors) no sign. Labels: `Positive effect`, `Negative effect`, `Mixed effects`, `No sign`. The swatch is a 24 px horizontal line sample with a small arrowhead, in the tone's colour with Sign colors on, else `edge`; with Signs on, the value's badge sits on the line's middle (no badge for no sign). Without Sign colors only signed edges have a row.
  - **Strength:** a row per width in use (edges without strength count as 1.5 px), the line sample at that width in `edge`. Labels: `Small effect`, `Medium effect`, `Large effect`, `No strength`. Only when at least one edge has a strength.
  - **Forms:** a row per form in use, the swatch the form mark at 16 px. Labels: `FORM_LABELS`.
  - **Variable types:** a row per type in use, the swatch the type mark at 16 px. Labels: `TYPE_LABELS`.
  - **Dashed latent:** no row; the Latent role's swatch is dashed (`2 1.5`).
  - Rows whose swatches would look the same are merged into one row, their labels joined with ` or ` in the order above (for example `Small effect or No strength`, or with Sign colors but not Signs, `Mixed effects or No sign`).
  - With any such row the swatch column is 24 px wide instead of `LEGEND_PX.swatch`, and every swatch (role circles included) is centred in it. The box is `max(LEGEND_PX.width, padding + column + gap + label width + padding)` wide, the label width estimated as `0.6 × LEGEND_PX.font` per character. Without such rows the legend is unchanged. The placement rules of 4.11 apply to the bigger box.
- **SVG:** a dashed circle gets `stroke-dasharray="5 3"`. Marks follow the names: per mark a `<circle>`, then a `<path d=… fill="none" stroke-linecap="round" stroke-linejoin="round">` or the letter in a `<g>` with its font attributes.
- **PDF:** a dashed circle is stroked after `[5 3] 0 d` and followed by `[] 0 d`. A mark's path is `m`/`l`/`c` with `S`, round caps and joins (`1 J 1 j`, reset after). Letters are Helvetica, as all text.
- **TikZ:** colours `gcPositive`, `gcNegative` and `gcNeutral` (the light `foreground`) are defined only when used. An edge's `\draw` gets `draw=gc<Tone>` and `line width=<0.75 × width>pt` and a `Stealth[length=<0.75 × arrowSizePx>pt,width=<0.75 × arrowSizePx>pt]` head. A badge uses its edge's colour. A dashed latent node adds `dashed`. A mark is `\node[circle, draw=gcEdge, fill=white, line width=0.75pt, minimum size=15pt, inner sep=0pt] at (…) {};` followed by a `\draw[gcEdge, line width=1.125pt, line cap=round, line join=round]` path (`--` and `.. controls … and … ..`) or, for a letter, `font=\sffamily\scriptsize, text=gcEdge` and the letter in the node. Legend rows are drawn the same way at the scene's positions.
- **Details fixed in phase 70:**
  - `SceneLegend` gains `rows: SceneLegendRow[]` (`{ label; line?: SceneEdge; badge?: SceneBadge; mark?: SceneMark; text: SceneText }`) after the role `items`, empty without display rows. `imageScene.ts` drops its own `EDGE_WIDTH_PX` and arrowhead constants and uses `EDGE_WIDTH_PX` and `arrowSizePx` from `display.ts`.
  - "In use" counts the drawn edges (an edge between coincident centres is skipped). The Signs and Sign colors group, like Strength, needs at least one drawn edge with a `signBadge`, so Sign colors on an unsigned graph adds no row.
  - Merging compares the swatch's look (line colour, width and badge glyph, or the mark's glyph or letter); a merged row takes its first member's place.
  - Line sample: from the column's left edge to its right edge (24 px) at the row's middle, for sign and strength rows alike, with a closed head two thirds of `arrowSizePx(width)` (6, 8 and 10 px), the line running 1 px into it.
  - Legend badge and marks are scaled by 16/20 (computed as `v × 16 / 20`, so numbers stay short), keeping their 1 px circle line: the badge has radius 5.9 and a 9.6 px glyph and sits on the line's middle before the head (9 px from the column's left edge); a mark has radius 7.5, an 8 px glyph square stroked 1.2 px, or an 8.8 px letter, centred in the column.
  - The label width counts characters by code point, role labels included. Box widths are not rounded; a legend beside the graph widens the image to `ceil(width + LEGEND_PX.beside + box width)`.
  - SVG: a mark's `<path>` also carries `stroke` and `stroke-width`; each badge and mark letter in the legend sits in its own font `<g>` inside the legend's `<g>`.
  - PDF: `[5 3] 0 d` follows the circle's colour line and `[] 0 d` follows its `h B`; a mark's path is `<RG> <w> w 1 J 1 j`, the path and `S`, then `0 J 0 j`.
  - TikZ: lengths in pt have up to three decimals (`1.125pt`). The tone colours follow `gcEdge` in the order positive, negative, neutral; `gcEdge` is also defined when only marks or legend rows use it. `dashed` follows the node's `line width=1.5pt`; a dashed Latent swatch has `dash pattern=on 1.5pt off 1.125pt`. A legend line sample is `\draw[-{Stealth[…]}, line width=…, draw=…] (start) -- (tip);` without `shorten`; legend badges and letters keep `\scriptsize`, with `minimum size` and line widths from the scene (glyph lines `0.75 ×` the scene width). Order: nodes, edges, badges, marks, legend.

#### Copy (5.7.8 addition, phase 67)

| Key | Text |
|---|---|
| `DISPLAY_TITLE` | "Display" |
| `DISPLAY_LABELS` | signs "Signs", signColors "Sign colors", strength "Strength", forms "Forms", types "Variable types", dashedLatent "Dashed latent" |
| `DISPLAY_TIPS.title` | "Display: what the canvas and exported images show besides names, roles and edges. These settings are kept in this browser, not in the graph." |
| `DISPLAY_TIPS.signs` | "Signs: a +, − or ± badge in the middle of each edge with a sign." |
| `DISPLAY_TIPS.signColors` | "Sign colors: edges with a positive sign turn green, negative ones red, and mixed or unsigned ones black." |
| `DISPLAY_TIPS.strength` | "Strength: edges with a medium or large effect are drawn thicker." |
| `DISPLAY_TIPS.forms` | "Forms: a small badge on each variable with a functional form: a line for linear, a curve for smooth, a step for threshold." |
| `DISPLAY_TIPS.types` | "Variable types: a small letter on each typed variable: Q quantitative, O ordinal, N nominal." |
| `DISPLAY_TIPS.dashedLatent` | "Dashed latent: latent variables get a dashed outline, a common way to mark unmeasured variables." |
| `LEGEND_LABELS` | the legend labels of 4.18 "Images": `Positive effect`, `Negative effect`, `Mixed effects`, `No sign`, `Small effect`, `Medium effect`, `Large effect`, `No strength` |
| `EXPORT_DESCRIPTION` | "The image shows the graph as on the canvas, with the Display options of the Edit panel, and an optional legend." |
| `MARK_LABELS` | form `Functional form: <Form label>`, type `Variable type: <Type label>` (accessible names and titles of the canvas marks) |

## 5. Behaviour

### 5.1 Screen layout
**Since phase 73** the screen has this layout. The top bar and the tool rail of phases 1–72, described in the bullets below and referred to elsewhere in this spec, no longer exist as such: their controls keep their names, icons, shortcuts, states and behaviour, and live in the places listed here.

```
+--------------------+--------------------------------------------+---------------+
| (o->o) GraphCreator|                           [Share] [Export…]| EDIT ANALYSIS |
| TOOLS              | Smoking and birth weight                   | +-----------+ |
|  ▶ Select        V | 3 nodes · 3 edges   [⚠ 1 warning]          | | NODE      | |
|  ⊕ Add node      N | +----------------------------------------+ | | Name [__] | |
|  ⇢ Connect       C | |          ( SES )                       | | | Role  [▾] | |
| VIEW               | |          /     \                       | | | Type  [▾] | |
|  ⋔ Auto-layout   L | | (Maternal ) ---> ( Birth  )            | | +-----------+ |
|  ⤢ Fit view      F | | ( smoking )      ( weight )            | |               |
| GRAPH              | |                                        | |               |
|  New / Open… /     | | [↶ ↷ | − +]        [● SAVED IN BROWSER]| |               |
|  Save ▾ / Lock     | +----------------------------------------+ |               |
|                    |                                            |               |
| Getting started    |                                            |               |
| Lessons            |                                            |               |
| Dark mode          |                                            |               |
+--------------------+--------------------------------------------+---------------+
 sidebar 208 px (drag: 56, 176 and up)   header + canvas sheet               side panel 320 px (drag: 28, 280 and up)
```

- **Sidebar** (`Sidebar.tsx`, `<nav aria-label="Sidebar">`, 208 px): the logo and the name GraphCreator; three groups with a `gc-label` heading, each `role="group"` with the heading as its name: **Tools** (Select, Add node, Connect), **View** (Auto-layout, Fit view) and **Graph** (New, Open…, Save with its Save as… menu, Lock graph). Each item is a 32 px row with icon, name and, where it has one, its key in mono on the right. The active tool and an engaged lock have the `--accent` tint and a 2 px teal bar. At the bottom: **Getting started** (`Sparkles` icon; starts the tour, phase 75), **Lessons** (`BookOpen` icon; opens the Lessons dialog) Dark mode, and below it **GitHub**: a link (not a button; `aria-label` "GitHub", the GitHub mark, and a small `ExternalLink` icon on the right) to `https://github.com/BartvanderWoude/GraphCreator`, opening in a new tab with `rel="noopener noreferrer"`. There is no Help button (5.7.11).
- **Icons-only sidebar:** 56 px, icons only, each with the tooltip "Name  Key" to its right; group headings become dividers and Save as… is its own icon button (`FileOutput`). A lesson starts with the sidebar icons only, so the lesson panel does not squeeze the canvas. Its border can still be dragged during the lesson (phase 76); that size holds for that lesson only and is not stored, and the user's own width returns when the lesson ends.
- **Resizing (phases 74, 77 and 78; `ResizeHandle.tsx`, `src/lib/panelSize.ts`):** there is no collapse button. The right border of the sidebar, the right border of the lesson panel and the left border of the side panel can be dragged. Each is an 8 px wide `role="separator"` (`aria-orientation="vertical"`, `aria-label` "Resize sidebar" / "Resize lesson panel" / "Resize side panel", `aria-valuenow/min/max` in px) with a `col-resize` cursor, showing a 2 px teal line on hover, focus and while dragged.
  - **Smallest:** sidebar 176 px (default 208), lesson panel 240 px (default 300), side panel 280 px (default 320).
  - **Widest (phase 78):** no fixed maximum. A panel can grow until the column with the header and the canvas (`[data-centre]`) is 240 px wide; the other panels keep their widths. When the window gets narrower than the stored widths need, the panels shrink together, down to their smallest widths.
  - **Sidebar snap:** when the pointer comes closer than 120 px to the left edge the sidebar snaps to icons only, and it opens again at 176 px when the pointer passes 120 px.
  - **Side panel snap (phase 78):** when the pointer comes closer than 140 px to the right edge the side panel snaps shut: a 28 px strip in `--accent` with a border on its left, which is one full-height button (`aria-label` and `title` "Show side panel"). Its `ChevronLeft` arrow sits on a 28 × 56 px tab (`--accent`, 1 px `--border`) centred on the strip's left border at half height, so half of the tab sticks out into the margin beside the canvas; on hover the tab turns solid teal. The button opens the panel at the width it had; dragging the strip's border out past 140 px opens it at 280 px. While shut the panel's content is not rendered. Nothing opens it automatically, selecting a node included.
  - **Keyboard:** the arrow keys change a width by 16 px, Home goes to the smallest state and End to the widest; a key that widens the icons-only sidebar or the shut side panel opens it at its smallest width.
  - **Stored** in `localStorage`: `graphcreator:sidebar-collapsed`, `graphcreator:sidebar-width`, `graphcreator:lesson-panel-width`, `graphcreator:side-panel-collapsed`, `graphcreator:side-panel-width` (`uiStore.sidebarCollapsed`, `sidebarWidth`, `lessonPanelWidth`, `sidePanelCollapsed`, `sidePanelWidth`).
- **Header** (`GraphHeader.tsx`, `<header aria-label="Graph">`, above the canvas): the graph name input (`aria-label="Graph name"`) in the display size (28 px, light), borderless until hovered or focused; a mono line `N nodes · N edges` followed by the warnings button when there are warnings; on the right **Share** (outline) and **Export…** (the one solid teal button of the screen).
- **Canvas sheet:** the canvas has a 1 px `--border` outline and 20 px of space to its left, right and bottom. **Canvas controls** (`CanvasControls.tsx`, `role="toolbar"`, `aria-label="Canvas controls"`) float in its bottom-left corner: Undo, Redo, a divider, Zoom out, Zoom in, as 32 px icon buttons in one bordered group, with the tooltips and `aria-keyshortcuts` the rail had. The **saved indicator** (`role="status"`: a 6 px dot and the text of 5.5 as a `gc-label`, in a bordered box) floats in the bottom-right corner; it does not take clicks.
- **Side panel:** the ground is `--canvas`; its content sits in cards (`--background`, 1 px `--border`, 12 px padding, 12 px apart): the node or edge editor is one card; with nothing selected the Display section and the cheat sheet are a card each; each Analysis section is a card.
- **Dialogs and file actions:** `FileActions.tsx` holds the state of the New confirmation and the Open, Save, Export and Warnings dialogs and offers the actions to the sidebar and the header through `useFileActions()` (`fileActionsContext.ts`).

The layout of phases 1–72, for reference:

```
+--------------------------------------------------------------------------------+
| (o->o) [Graph name____] | New Open… Save|▾ Export… Share |  [⚠ 1 warning] [Help] [☾] |  top bar, 48 px
+----+---------------+-------------------------------------------+---------------+
| ▶  | Lesson panel  |                                           | NODE          |
| ⊕  | (only during  |        ( SES )                            | Name [______] |
| ⇢  |  a lesson,    |        /     \                            | Role ◍[Adj. ▾]|
| -- |  300 px)      | (Maternal ) ---> ( Birth  )               | Type [Ord.  ▾]|
| ⋔  |               | ( smoking )      ( weight )               | Levels ...    |
| ⤢  |               |                       [✓ Saved in browser]| Description   |
+----+---------------+-------------------------------------------+---------------+
 rail 56 px                   canvas (teal tint)                    side panel 320 px
```

- **Top bar** (`TopBar`, `role="toolbar"`, `aria-label="Toolbar"`): logo; graph name input (`aria-label="Graph name"`); New; Open…; Save as a split button: **Save**, a 1 px vertical divider (16 px tall) and a narrow icon-only ▾ button, grouped with no gap between them, (`aria-label="Save as…"`) whose menu has **GraphCreator…** and **DAGitty…** (5.4); **Export…** (`ImageDown` icon, phase 22) and **Share** (`Link` icon, phase 23), both ghost buttons with icon and word (5.4); on the right the warnings badge (`N warning(s)`, hidden when 0; opens IssuesDialog, clicking a warning selects its node), **Help** (`CircleHelp` icon; opens the welcome slides, 5.7.9; from phase 44 a menu with Welcome and Lessons…, 5.7.11) and an icon-only **Dark mode** toggle (moon in light mode, sun in dark mode; `aria-pressed` gives the state; tooltip "Dark mode"). File buttons are ghost buttons with icon and word. There is no separate dagitty menu (phase 18).
- **Tool rail** (`ToolRail`, `role="toolbar"`, `aria-label="Canvas tools"`, `aria-orientation="vertical"`, 56 px wide): icon-only buttons, each with an accessible name, `aria-keyshortcuts` and a tooltip "Name  Key": Select (V), Add node (N), Connect (C), a divider, Auto-layout (L), Fit view (F), Zoom in (+), Zoom out (−), a divider, Undo (`Undo2` icon, Ctrl+Z) and Redo (`Redo2` icon, Ctrl+Shift+Z) (phase 21). The active tool is solid teal. Undo and Redo are disabled when `past` or `future` is empty. Their tooltips read "Undo  Ctrl+Z" and "Redo  Ctrl+Shift+Z", with ⌘ in place of Ctrl on a Mac (`/Mac|iPhone|iPad/` in `navigator.userAgent`); their `aria-keyshortcuts` are `Control+Z Meta+Z` and `Control+Shift+Z Meta+Shift+Z Control+Y`.
- **Lesson panel:** only while a lesson runs (5.7.10); 300 px, between the rail and the canvas.
- **Canvas:** React Flow, fills the remaining space, teal-tinted background (`--canvas`), no dot grid, no minimap, no React Flow attribution, no React Flow `<Controls>` (the rail has zoom and fit). The saved indicator sits in the bottom-right corner (5.2).
- **Side panel:** fixed width (320 px). Shows NodeEditor or EdgeEditor for the single selected item. With nothing selected it shows a cheat sheet (exact text in 5.7.8): add a node, connect, delete, select several, undo. From phase 29 the panel has two tabs at the top, **Edit** (all of the above) and **Analysis** (5.8).

### 5.2 Canvas interactions

- **Add node:** double-click empty canvas (React Flow zoom-on-double-click is disabled), or the Add node tool (N): with it active, the next click on empty canvas adds a node there and the tool returns to Select. The rail's Add node button with the tool already active adds a node at the viewport centre. The new node is centred on the click point (its box is `NODE_DIAMETER_PX` wide), gets `defaultNodeName`, becomes selected, and the side panel's name field is focused with its text selected. While the graph is locked, nothing adds a node (5.10).
- **Connect by dragging:** hovering a circle shows a teal rim (5.7.7). Dragging from the rim starts a connection; dragging the middle of the circle moves it. While a connection is in progress, a dashed teal line follows the pointer, and any circle under the pointer is a drop target: a valid one gets a solid teal ring, an invalid one a red ring. Validity comes from `canAddEdge` through React Flow's `isValidConnection`. Releasing over an invalid target shows a toast with the `EdgeCheck` message and adds nothing. Implementation: React Flow's "easy connect" pattern. Each node has a ring-shaped source handle on its rim and a target handle covering the whole circle that takes pointer events only while `useConnection().inProgress` is true. While the graph is locked, no connection can be started (5.10).
- **Connect mode (C):** with the Connect tool active, clicking a circle picks it as the source (`pickConnectSource`, shown with the hover rim kept on), and clicking a second circle calls `connect`; an invalid pair shows the same toast. The tool stays active for the next edge. Escape, or clicking empty canvas, clears the picked source. While the graph is locked, the Connect tool is disabled (5.10).
- **Shortcuts:** V, N, C set the tool; L runs auto-layout and fits the view; F fits the view; + and − zoom; Escape returns to Select and clears the picked source. Ctrl+Z or ⌘+Z undoes; Ctrl+Shift+Z, ⌘+Shift+Z and Ctrl+Y redo (4.10, phase 21); they call `preventDefault`. Shortcuts are ignored while focus is in a text field, select or textarea, and while a dialog is open, so Ctrl+Z inside a field is the browser's own text undo.
- **Rename by double-click:** double-clicking a circle while the Select tool is active calls `focusName`: the node is selected and the side panel's name field is focused with its text selected, as after adding a node. It never adds a node (the pane double-click handler only reacts to the pane itself).
- **Select:** click a node or edge. Multi-select with Shift-click or box-select is React Flow default and is only used for deletion and moving.
- **Delete:** Delete or Backspace removes the selected nodes and edges via `removeNodes` / `removeEdges`, only while focus is on the canvas or on nothing (the page body): not in a text field, and not on a button, select or other control of the panels, bars and dialogs. `useToolShortcuts` handles the keys; `<ReactFlow>` always gets `deleteKeyCode={null}`. While the graph is locked, it removes nothing (5.10).
- **Move:** dragging updates positions; the store commits on drag stop, with one `moveNodes` call for all dragged nodes (one undo step; `moveNode` per node until phase 21). While the graph is locked, circles cannot be dragged (5.10).
- **Node look (`canvas/CircleNode.tsx`):** a circle of diameter `NODE_DIAMETER_PX` with the wrapped name centred inside, at the label's own font size (`nodeLabel`, 5.7.6; full name in `title` when truncated). While the node's name is being edited, the circle shows the draft (5.3). The fill, outline and text colours come from the role (5.7.2); colour is the only role cue on the canvas, by the user's choice. The node's accessible name is `<name>, <Role label>` (for example `SES, Adjusted`) and the element keeps `data-role`. An untyped node shows a small yellow warning dot on its rim, top right, with `title="No variable type"` and the same `aria-label`. States are in 5.7.7.
- **Edges (`canvas/FloatingEdge.tsx`):** straight lines. An edge starts on the source circle's rim, where the line between the two centres crosses it, and its closed arrowhead ends 2 px before the target's rim (`edgeEndpoints`, phase 11). Moving a circle re-aims its edges. An edge with evidence shows a chip at its midpoint: a bookmark icon and the number of evidence items (`aria-label="2 evidence items"`). Clicking the chip selects the edge.
- **Saved indicator (`SavedIndicator.tsx`):** a chip in the canvas's bottom-right corner, driven by `useUiStore().autosave`: `on` → teal check and "Saved in this browser"; `blocked` → warning style, "Not saved: browser storage is blocked"; `paused` → muted, "Practice graph: not saved".

### 5.3 Editors

- **NodeEditor:** Name (commit on Enter or blur; on error show the message under the field and keep the field red until fixed; Escape reverts), Role (`RolePicker`: a select whose trigger shows the role's colour swatch and label, and whose options show swatch, label and the role's one-line description from 5.7.8), Type (select: `—` untyped plus `NODE_TYPES`, shown with labels such as "Quantitative"), Levels (ListEditor, only for ordinal/nominal; ordinal shows the hint "Order matters: lowest first."), Unit (only for quantitative; `UnitField`, [CODES_SPEC.md](CODES_SPEC.md) 4.6), Description (textarea). A quantitative node's Subtype is a select in the Simulation section (5.9). A Codes block sits between Role and Type ([CODES_SPEC.md](CODES_SPEC.md) 4.3). A Delete node button.
- **Labels:** options show labels ("Exposure", "Nominal") and the store keeps the keys (`exposure`, `nominal`). Labels come from `ROLE_LABELS`, `TYPE_LABELS` and `SUBTYPE_LABELS` in `src/lib/copy.ts`.
- **Info tooltips (`InfoTip.tsx`):** Role, Variable type, Levels, Unit, Evidence and Note have a teal info icon after their label: a button with `aria-label="About <field, lower case>"`. It opens a tooltip with the text from 5.7.8 on hover or keyboard focus.
- **EdgeEditor:** heading `From → To` (names), Evidence (ListEditor of strings), Note (textarea), Delete edge button.
- **ListEditor:** one text input per item, with add, remove, move up and move down buttons; Enter in the last input adds a new item. Empty items are dropped on commit.
- Text fields commit on blur (and Enter for single-line fields), not per keystroke.
- **Name preview (phase 59, GitHub #3):** while the Name field holds a draft that differs from the stored name, the editor sets `uiStore.namePreview` to `{ id, name: draft }`, and the circle on the canvas shows the draft, wrapped and sized by `nodeLabel` (5.7.6). A draft that is empty after trimming shows the stored name. The store, the history and autosave change only on commit, as before, so a rename is one undo step. The preview is cleared when the draft equals the stored name again, on a successful commit, on Escape, when the editor unmounts, and on a failed commit (an empty or duplicate name): the rename did not happen, so the circle goes back to the stored name while the draft and the error message stay in the field. Leaving the preview up would show two circles with the same name while the error says that name is taken. Only the circle follows the draft; edge headings, the Analysis tab and the warnings use the stored name.
- **Locked graph (phase 59):** every field of both editors is read-only; see 5.10.
- **Simulation section** (phases 52–53): at the bottom of both editors, closed by default (5.9).

### 5.4 Files and dialogs

- **New:** if the graph has nodes, confirm `Start a new graph? Unsaved changes to the current graph will be lost.` Then `emptyGraph()`.
- **Open… (`OpenDialog`, phase 18):** a dialog titled "Open a graph" with the description "Paste GraphCreator or DAGitty code, or open a file. Opening replaces the current graph.", a textarea (`aria-label="Graph code"`) and the buttons **Open file…** (any text file), Cancel and **Open** (disabled while the textarea is blank). Both paths use `parseGraphText` (4.2), so the format is recognised automatically; a file's name helps (`.yaml`/`.yml`). Open file… parses the chosen file at once. Errors are listed inside the dialog under `Could not open <file>:` (file) or `Could not open:` (pasted text), with line numbers when known, and nothing changes. On success the graph is replaced, after the same confirmation as New if the graph has nodes (its button reads "Open"); then the dialog closes, the view fits and warnings show as one toast (`Opened with 3 warnings`, its Show button opens IssuesDialog).
- **Save:** opens the "Save as GraphCreator" dialog below, the same as Save as… → GraphCreator…; its Download button saves `toYaml(graph)` as `<slug>.dag.yaml` (4.1). No server involved. (Until phase 20, Save downloaded the file directly.)
- **Save as… menu (`CodeDialog`, phase 18):** **GraphCreator…** opens "Save as GraphCreator": a read-only textarea (`aria-label="GraphCreator code"`) with `toYaml(graph)`, the note "The GraphCreator file keeps everything: roles, variable types, levels, descriptions, units, evidence and positions.", Copy and Download (`<slug>.dag.yaml`). **DAGitty…** opens "Save as DAGitty": textarea `DAGitty code` with `toDagitty(graph)`, the note "Variable types, levels, descriptions, units and evidence are not included in DAGitty files. Save as GraphCreator to keep them.", Copy and Download (`<slug>.dagitty.txt`). Copy toasts `Copied <GraphCreator|dagitty> code to the clipboard.`
- **Export… (`ExportDialog`, phase 22):** a dialog titled "Export image" with the description "The image shows names, roles (by color) and arrows. Types, levels and evidence are not included." It has a **Format** select (`aria-label="Format"`: SVG, PNG, TikZ; SVG by default; the choice is not remembered between visits). For SVG and PNG it shows a preview: an `<img alt="Preview of the image">` of `toSvg(graph)` on a white, bordered area at most 384 px tall, scaled to fit. PNG adds a **Scale** select (`aria-label="Scale"`: 1×, 2×, 3×; 2× by default) and the line `<width> × <height> pixels`. For TikZ it shows a read-only mono textarea (`aria-label="TikZ code"`) with `toTikz(graph)`, like `CodeDialog`. Buttons: **Copy** for SVG (the SVG text) and TikZ (toasts `Copied SVG code to the clipboard.` / `Copied TikZ code to the clipboard.`; the same error toast as `CodeDialog`), none for PNG; **Download**, which saves `imageFileName(name, format)` (`image/svg+xml`, `image/png`, `text/x-tex`). With no nodes the dialog shows "There is nothing to export yet. Add a node first." in place of the preview and both buttons are disabled. A failed PNG shows the error as a toast. The texts are computed when the dialog opens.
- **Import and export additions (phases 31 and 39):**
  - **Open…** reads GML, DOT and networkx JSON as well (4.15 "Detection"). Its description becomes "Paste GraphCreator, DAGitty, GML, DOT or networkx JSON code, or open a file. Opening replaces the current graph." Everything else is unchanged: the errors, the confirmation and the warnings toast.
  - **Save as… menu.** The items are, in order: **GraphCreator…**, **DAGitty…**, a separator, **GML…**, **DOT…**, **networkx JSON…**, **bnlearn…**, **Tetrad…** and **Mermaid…**. Each opens `CodeDialog` for its `ExportFormat`. The dialog's title is `Save as <label>` and its read-only textarea is labelled `<label> code` (with `EXPORT_FILES` labels, 4.15). It shows a note, then Copy and Download. Download saves `exportFileName(name, format)` with the format's MIME type. Copy toasts `Copied <label> code to the clipboard.` `CodeDialog` computes the text itself, with `exportText`, from the store's graph when it opens. The notes:
    - **GraphCreator** and **dagitty:** as above.
    - **GML:** "The GML file keeps roles, variable types, levels, descriptions, units, evidence and positions. Node labels are names safe for R and Python, such as Maternal_smoking; DoWhy and networkx use them as variable names."
    - **DOT:** "The DOT file keeps roles, variable types, levels, descriptions, units, evidence and positions as attributes, and the role colors for Graphviz. Node ids are names safe for R and Python, such as Maternal_smoking."
    - **networkx JSON:** "The networkx JSON keeps everything. Read it in Python with networkx.node_link_graph(data, edges=\"edges\"). Node ids are names safe for R and Python, such as Maternal_smoking."
    - **bnlearn:** "The bnlearn model string keeps the structure only: no roles, types or positions. Read it in R with bnlearn::model2network()."
    - **Tetrad:** "The Tetrad text keeps the structure only: roles (latent included), types and positions are not included."
    - **Mermaid:** "Mermaid code draws the graph with its role colors in Markdown, GitHub and Notion. Mermaid lays the graph out itself, so positions are not kept, and types and evidence are not included."
  - **dagitty details.** The Save as DAGitty dialog gets a checkbox, **Include GraphCreator details**, under the textarea. It is off by default and kept across visits in `uiStore.dagittyDetails` (`graphcreator:dagitty-details`, 4.7 addition below). Switching it recomputes the text (`exportText(graph, 'dagitty', { details })`). While it is on, the note reads "Variable types, levels, descriptions, units and evidence are added as gc.* attributes. DAGitty keeps them but does not use them."
  - **Export….** Format offers SVG, PNG, PDF and TikZ. The TikZ option is labelled **LaTeX (TikZ)**, because many users do not know that TikZ is LaTeX; the code box and the toast still say TikZ.
    - A **Theme** select (`aria-label="Theme"`: Light, Dark; Light by default) shows for SVG, PNG and PDF.
    - A **Legend** checkbox (label "Legend"; off by default) shows for every format.
    - Both are kept while the page is open, like Format and Scale. The preview, the pixel size and the TikZ text follow them.
    - **PDF:** shows the SVG preview and the line `<width × 0.75> × <height × 0.75> points` (rounded). It has no Copy button. Download saves `<slug>.pdf` (`application/pdf`) from `toPdf(graph, { theme, legend })`.
    - The preview area keeps its border. A dark image brings its own dark background.
    - The description becomes "The image shows names, roles (by color) and arrows, with an optional legend. Types, levels and evidence are not included."
- **Details fixed in phase 39:**
  - `CodeDialog` takes only `open`, `onOpenChange` and `format`; it reads the graph once each time it opens. `TopBar` keeps the last format apart from the open state, so the title does not change while the dialog closes.
  - If a writer throws, `CodeDialog` shows `Could not export the graph: …` (`role="alert"`) and disables Copy and Download, replacing `TopBar`'s old toast.
  - The details checkbox sits directly under the textarea, labelled "Include GraphCreator details".
  - The Export controls are in the order Format, Theme, Scale (PNG), Legend, then the pixel or points line. The preview area takes the theme's background colour and keeps its border. A failed PDF toasts `Could not download the file: …`, as SVG and TikZ do.
  - `e2e/export.spec.ts` was updated in this phase for the new description.
- **4.7 addition (phase 31):** `uiStore` gains `DAGITTY_DETAILS_KEY = 'graphcreator:dagitty-details'`, `dagittyDetails: boolean` (initial value from `readDagittyDetails(safeLocalStorage())`), `setDagittyDetails(on: boolean)` (which also writes), `readDagittyDetails(storage)` (true only for the stored text `'1'`; null or throwing storage gives false) and `writeDagittyDetails(storage, on)` (writes `'1'` or `'0'`, and ignores null or throwing storage). These follow the pattern of `readAnalysisOn` (4.14).
- **Share (phase 23):** builds `shareUrl(graph)` and writes it with `navigator.clipboard.writeText`. On success it toasts `Link copied. The graph is stored in the link itself, not on a server.`; when the link is longer than `SHARE_LONG_CHARS` the toast's description adds `The link is long and may not work in every app. Save as GraphCreator to share a file instead.` When the clipboard fails it shows the error toast `Could not copy the link to the clipboard.` There is no dialog.
- **Share link in an open tab:** the same check runs on `hashchange`, so a share link pasted into a tab that already shows GraphCreator is offered too. During a lesson the link is not opened; a toast says `Exit the lesson first, then open the share link again.`
- **Opening a share link (phase 23):** `main.tsx` checks `location.hash` after the autosave restore and before the first render. With `#g=…` it removes the fragment at once with `history.replaceState` (so a reload or the autosaved page never applies the link again), does not open the welcome slides automatically on this load, and passes the decoded result to `offerSharedGraph` (exported by `SharedGraphDialog.tsx`, which `App` mounts inside the `ReactFlowProvider`):
  - **Damaged link:** the error toast `Could not open the shared graph.` with the first error message as its description; the stored graph stays.
  - **Stored graph empty, or its `toYaml` equal to the shared one's:** `replaceGraph(shared)`, fit the view, toast `Opened the shared graph.` (or `Opened the shared graph with N warning(s).`).
  - **Otherwise:** a dialog titled "Open the shared graph?" with the description "This replaces the graph saved in this browser. Save it first if you want to keep it." and the buttons **Keep my graph** (outline; closes, nothing changes) and **Open shared graph** (primary; replaces, fits the view, the same toast). Escape counts as Keep my graph.
  - The shared graph is then autosaved like any other change.
- **Auto-layout:** `autoLayout(graph)`, then fit the view.
- **During a lesson** (5.7.10): New and Open… are disabled, with the tooltip "Not available during a lesson." Save, the Save as… menu, Export… and Share work on the practice graph.

### 5.5 Autosave

`src/store/autosave.ts` persists the store's current graph to `localStorage` key `graphcreator:current` as the `toYaml` text, written at most every 500 ms after a change. On start-up the text is read and parsed with `parseYaml`; if it fails (corrupt or old), the app starts with `emptyGraph()` and shows the toast `Could not restore the previous graph.` All storage access is wrapped in try/catch so a blocked localStorage only disables autosave. When the restored graph has nodes, the canvas fits it into view once on start-up (React Flow's `fitView` prop, `maxZoom: 1`, no animation); an empty graph keeps the default view.

Details fixed in phase 9: writes are a trailing debounce (each graph change restarts the 500 ms timer), so a burst of changes is written once, 500 ms after the last one. Only changes to `graph` trigger a write; selection changes and the restore itself do not. After a failed restore the bad text stays in storage until the next change overwrites it. `main.tsx` starts autosave before the first render; the restore toast still shows because sonner replays toasts raised before `<Toaster />` mounts.

A pending write is made at once when the page is hidden or unloaded (`pagehide`, `visibilitychange` to hidden), so a change made just before closing the tab is kept. When another tab writes a different graph to the same key (`storage` event), a toast says `This graph was changed in another tab. Your next change here will overwrite it.`; the graph in this tab is not replaced.

### 5.6 UI details fixed in wave 4

This is the record of the v1 look. Where it conflicts with 5.1–5.3 or 5.7 (colours, node boxes, handles, badges, bezier edges, `<Background />` and `<Controls />`, raw option values, toolbar order), the newer sections win from phase 16 on. Behaviour not mentioned there (selection sync, drag commit, dialogs, toasts, accessible names of list inputs) still holds.

- **Canvas (phase 6):** React Flow nodes/edges live in local state, rebuilt from the store's `graph` and `selection` when they change, keeping in-drag positions and `measured` sizes; `onNodeDragStop` commits `moveNode`. `onSelectionChange` sets the store selection to the single selected item, or `null` for zero or several. A double-clicked node is centred on the pointer. Shift, Meta or Control multi-select. The invalid-drop toast comes from `onConnectEnd`. Default bezier edges with a closed arrowhead (grey `#737373`; selected blue `#2563eb`, 3 px); valid hovered handle green, invalid red. `<Background />` and `<Controls />`, no minimap. Role colours: exposure `#15803d`, outcome `#1d4ed8`, latent `#4b5563`, adjusted `#b45309`, selected `#7e22ce`, other `#64748b` (each ≥ 4.5:1 with the white badge letter); the box has a role-colour border and a 12 % tint background. `Canvas` fills its parent (`h-full flex-1`).
- **Side panel (phase 7):** `SidePanel` renders its own `<aside aria-label="Side panel">` (320 px). The untyped option uses the internal select value `untyped`. Empty list items are dropped from what is saved; Enter in the last list input adds an item only when it is not empty; remove/move commit immediately. A draft unit is discarded when the type changes. Role/type options show the raw values. Accessible names: list inputs "Level N" / "Evidence N", buttons "Move level N up", "Remove level N", etc. (end-to-end tests match them with `exact: true`).
- **Toolbar (phase 8):** the warnings toast after Open/Import has a "Show" action that opens IssuesDialog. The confirmation dialog has title "Start a new graph?" for New and "Open this graph?" for Open, description "Unsaved changes to the current graph will be lost." and a confirm button "New graph" or "Import"; Open does not confirm (per 5.4). After a successful dagitty parse the Toolbar confirms if needed, replaces the graph, closes and resets the dialog, fits the view and toasts warnings; cancelling the confirmation keeps the dialog open. IssueList prefixes "Line N: " only when `line` is set and the message doesn't already start with it. `fitView()` runs in `requestAnimationFrame`. Export text is computed when the dialog opens. MIME types: `application/yaml` and `text/plain`. The dagitty dropdown uses `modal={false}`. Add node centres the node box on the viewport centre. Toolbar order: name, New, Open, Save, dagitty ▾, Add node, Auto-layout, badge on the right.

### 5.7 Visual design ("Calm teal")

Agreed with the user on 2026-11-08 through rounds of visual options. The full set of boards is on the design canvas https://claude.ai/artifact/FYydF6w6m49LZajMSCVaeL, but this section is binding and complete on its own. Where the canvas differs from this section (for example the outline of "Other"), this section wins.

#### 5.7.1 Principles

- **The graph is the document.** The canvas gets the space; tools sit in a slim rail, a slim top bar and a fixed panel, never on top of the graph.
- **Two kinds of colour.** Teal means "you can act here": primary buttons, the active tool, selection, focus, connecting. Pastels mean "this is a role". UI chrome never uses role colours, and roles never use teal.
- **Explain, do not block.** Warn about gaps (an untyped variable); stop only what would be invalid (a cycle).
- **Nothing is lost.** Autosave; anything that discards work asks first and names the action on its button.
- **Local and private.** Say so on the welcome slides and in the saved indicator.
- **Learn while drawing.** Short info tooltips; lessons on the real canvas.

#### 5.7.2 Colour tokens

All colours are CSS variables in `src/index.css`. Light values sit in `:root`, dark values in `.dark` (set by the theme store, 4.9, when the user switches to dark with the top bar's Dark mode toggle). The app starts light, whatever the system setting; the choice is kept in `localStorage` under `graphcreator:theme`. Components use only these variables, never raw hex. Contrast ratios are checked by `src/lib/theme.test.ts` (phase 10): text pairs ≥ 4.5:1; circle outlines, edges and the selection border ≥ 3:1 against `--canvas`.

**Core (shadcn variables, replacing the neutral preset):**

| Variable | Light | Dark | Use |
|---|---|---|---|
| `--background` | `#FFFFFF` | `#0E1513` | page, top bar, rail, panel |
| `--foreground` | `#0F172A` | `#E6EEEC` | text |
| `--card`, `--popover` | `#FFFFFF` | `#15201E` | dialogs, menus (their `-foreground` = `--foreground`) |
| `--primary` | `#0F766E` | `#2DD4BF` | primary button, active tool, selection, focus |
| `--primary-foreground` | `#FFFFFF` | `#0E1513` | text on primary (5.5:1 / 9.9:1) |
| `--secondary`, `--muted` | `#F1F5F9` | `#1C2A27` | hover fills, chips |
| `--secondary-foreground` | `#0F172A` | `#E6EEEC` | |
| `--muted-foreground` | `#5A6779` | `#9FB2AD` | hints, captions (5.4:1 on canvas / 8.0:1) |
| `--accent` | `#E6F6F3` | `#123B36` | teal tint: Help button, active list row |
| `--accent-foreground` | `#115E59` | `#99E2D6` | text on accent (6.8:1 / 8.3:1) |
| `--destructive` | `#B42318` | `#F97066` | errors, destructive buttons |
| `--border` | `#E2E8F0` | `#24332F` | hairlines |
| `--input` | `#CBD5E1` | `#33433F` | field borders |
| `--ring` | `#0F766E` | `#2DD4BF` | focus ring |
| `--radius` | `0.5rem` | | see 5.7.4 |

**Extra:**

| Variable | Light | Dark | Use |
|---|---|---|---|
| `--canvas` | `#F3F8F7` | `#111A18` | canvas background |
| `--edge` | `#64748B` | `#8A9AAE` | edges, arrowheads (4.4:1 / 6.2:1 on canvas) |
| `--edge-hover` | `#334155` | `#C2CEDA` | hovered edge |
| `--primary-hover` | `#115E59` | `#5EEAD4` | primary button hover |
| `--rim` | `rgb(15 118 110 / 0.25)` | `rgb(45 212 191 / 0.30)` | hover rim around circles |
| `--warning-bg`, `--warning-fg`, `--warning-border` | `#FEF9C3`, `#854D0E`, `#F3E08A` | `#3A2E0A`, `#FDE68A`, `#5C4A12` | warnings badge, untyped dot, warning toasts |
| `--error-bg`, `--error-fg`, `--error-border` | `#FEF3F2`, `#B42318`, `#F8C9C4` | `#3B1512`, `#FDA29B`, `#6B241E` | error toasts and callouts |
| `--sign-positive`, `--sign-negative` (phase 67) | `#15803D`, `#B91C1C` | `#4ADE80`, `#F87171` | edge and badge tones with the Sign colors display option (4.18); the one exception to "red only for errors" |

**Roles** (`--role-<role>-fill`, `--role-<role>-line`, `--role-<role>-text`; replacing v1's single `--role-<role>`):

| Role | Light fill / line / text | Dark fill / line / text |
|---|---|---|
| exposure | `#E3F1E8` / `#4A946A` / `#24563A` | `#1B3326` / `#6FCF97` / `#D7F5E3` |
| outcome | `#E2EAF8` / `#5B83CF` / `#23407A` | `#1C2740` / `#8AAEF0` / `#DCE6FB` |
| latent | `#F3F4F6` / `#80868F` / `#374151` | `#1F2429` / `#9CA3AF` / `#E5E7EB` |
| adjusted | `#F8EEDD` / `#AD7A2C` / `#6B4510` | `#33281A` / `#E0B061` / `#F8E7C8` |
| selected | `#EFE7F7` / `#9375C4` / `#4C2F75` | `#2A2140` / `#B9A0E3` / `#ECE3FA` |
| other | `#FFFFFF` / `#7D8A9C` / `#0F172A` | `#15201E` / `#8A9AAE` / `#E6EEEC` |

Light text-on-fill ratios are 7.3 or more; outlines are 3.3–3.5 against `--canvas`. Dark text-on-fill is 11.6 or more; dark outlines 6.2 or more. Warnings are yellow, never the amber of Adjusted. Red appears only for errors; no role is red. Success (saved, copied, imported) uses teal: `--accent` background, `--accent-foreground` text and a check icon.

#### 5.7.3 Typography

- **Fonts (since phase 72):** Hanken Grotesk for the interface, the circles and exported images, and JetBrains Mono for labels and for anything that lives in a file (YAML, DAGitty code, file names, evidence identifiers, keyboard keys). Packages `@fontsource/hanken-grotesk` (weights 300, 400, 500, 600) and `@fontsource/jetbrains-mono` (400, 500) replace the IBM Plex packages of phases 10–71. `--font-sans: 'Hanken Grotesk', system-ui, sans-serif`; `--font-heading: var(--font-sans)`; `--font-mono: 'JetBrains Mono', ui-monospace, monospace`.
- **Scale:**

| Name | Size / weight / line height | Use |
|---|---|---|
| display | 28 / 300 / 1.15, letter-spacing −0.02em | welcome slide titles |
| title | 20 / 400 / 1.25, letter-spacing −0.015em | dialog titles, lesson step titles, edge heading `From → To` (utility `gc-title`) |
| heading | the label style below | panel sections |
| body | 14 / 400 / 1.5 | default text, fields |
| node | 13 / 500 / 1.25 | names inside circles; from phase 57 the size shrinks to 9 for long names (5.7.6) |
| hint | 13 / 400 / 1.4 | hints, captions (`--muted-foreground`) |
| label | JetBrains Mono 11 / 500, uppercase, letter-spacing 0.06em | buttons, tabs, field labels, section headings, the panel header "NODE" / "EDGE", the saved indicator, the warnings button (utility `gc-label`) |

- Weights: 300 for the display size, 400 text, 500 for node names and labels. No italics in the interface. Uppercase is set in CSS only; the strings in the code and the accessible names stay in sentence case. Labels beside a switch or a checkbox stay in sentence case sans.

#### 5.7.4 Shape, space and elevation

- **Radius (since phase 72):** `--radius: 0.125rem`, and every step of the radius scale (`rounded-sm` … `rounded-4xl`) resolves to it, so every control, chip, menu, tooltip, toast and dialog has 2 px corners. Nodes, canvas marks and the role swatch are true circles.
- **Space:** a 4 px grid. Comfortable density: text 14 px, controls 32 px high, rail buttons 40 × 40 px. Top bar 48 px high, rail 56 px wide, side panel 320 px wide with 16 px padding, 16 px between fields, 8 px from label to control, lesson panel 300 px.
- **Elevation:** flat; hairline borders separate areas. Circles keep `0 1px 2px rgb(15 23 42 / 0.08)`. Floating layers (menus, tooltips, dialogs) have a 1 px `--border` border and one shadow, `--float-shadow` (`0 6px 20px rgb(15 23 42 / 0.08)`, `rgb(0 0 0 / 0.4)` in dark; class `shadow-float`). The dialog overlay is `black / 30%` without blur.
- **Controls (since phase 72):** buttons are rectangles with a `gc-label` text; the primary one is solid teal, `outline` has a hairline border, `ghost` is text only. Focus is a 2 px `--ring` ring (1 px on fields), not a glow. Tabs are underlined: a hairline under the list and a 2 px teal line under the active tab, left aligned. A switch is a 32 × 18 px hairline box with a 12 px square thumb, filled teal when on. The active rail tool has the `--accent` tint and a 2 px teal bar on its left. The saved indicator is a hairline box with `gc-label` text. Teal is kept for the primary action, the active state and focus.

#### 5.7.5 Icons and motion

- **Icons:** Lucide (`lucide-react`), stroke 1.75: 20 px in the rail, 16 px in buttons and fields, 15 px for info icons. Rail: `MousePointer2` Select, `CirclePlus` Add node, `Spline` Connect, `Network` Auto-layout, `Maximize` Fit view, `Plus` / `Minus` zoom. Top bar: `FilePlus` New, `FolderOpen` Open, `Download` Save, `ChevronDown` dagitty, `TriangleAlert` warnings, `BookOpen` Lessons. Others: `Info` info tips, `Bookmark` evidence chip, `Check` saved. Never emoji (this replaces v1's `⚠` text).
- **Motion:** 120 ms for hover and press, and for the rim fading in; 180 ms ease-out for menus, tooltips, toasts and panel content; 240 ms for slide and lesson-step transitions; 300 ms for fit view and auto-layout (`fitView({ duration: 300 })`). Everything is 0 ms when `prefers-reduced-motion: reduce` is set.

#### 5.7.6 Node size (`src/model/nodeSize.ts`)

**Since phase 57 (GitHub #5):** every circle has the same diameter, and a long name gets a smaller font so it fits. This gives the graph a calmer, more even look than circles sized by their names. Phases 10–56 used name-sized circles (64–136 px, 13 px text); that design is replaced and not kept as an option.

```ts
export const NODE_DIAMETER_PX = 96          // px, every circle
export const LABEL_FONT_MAX_PX = 14         // px, Hanken Grotesk 500
export const LABEL_FONT_MIN_PX = 9          // px
export const LABEL_MAX_LINES = 5
export interface NodeLabel { lines: string[]; fontSizePx: number; truncated: boolean }
export function nodeLabel(name: string): NodeLabel
```

Pure and deterministic (no DOM), so `autoLayout`, the store and the image export can use it. These are the values tuned in phase 61: exported SVGs of the fixtures and of long names were measured in Chromium against the real IBM Plex Sans 500, and they were checked again for Hanken Grotesk 500 in phase 72: its names average 0.49 em per character and the widest real name, `Mammography`, 0.61 em, so the estimate below stays and that name now stays about 5.3 px inside the outline. `NODE_DIAMETER_PX` and the 6 px inset keep every real name clear of the outline (the closest, `Mammography` on one line at 12.5 px, stays about 6.7 px inside it); `LABEL_FONT_MAX_PX` went from 13 to 14 px so a short name does not look lost in the 96 px circle. A name of only wide letters (`WWWWWWWW`, `Mmmmmmmmmm`) still overflows, because the character width is one estimate for every character; that limit is the open issue "Text measurement".

- **Text metrics at font size `s`:** character width `7.5 / 13 · s`, line height `1.25 · s` (rounded to 0.25 px in the CSS). These scale the estimate the old formula used for 13 px Plex Sans 500; Hanken Grotesk is narrower on average, so the estimate is on the safe side.
- **Fit test:** the lines are stacked and centred vertically. A line fits when its estimated width is at most the circle's chord at the line's edge farthest from the centre, inside an inset of 6 px: with `R = NODE_DIAMETER_PX / 2 − 6` and `y` that distance, the line's width must be at most `2 · √(R² − y²)` (and `y < R`). A label fits when every line fits. Testing per line, rather than the label's bounding box, lets a tapered three- or four-line label keep a larger font.
- **`nodeLabel(name)`:**
  1. Trim the name and split it into words on whitespace.
  2. For `s` from `LABEL_FONT_MAX_PX` down to `LABEL_FONT_MIN_PX` in steps of 0.5: for k = 1 … `LABEL_MAX_LINES`, greedily fill lines with the smallest character limit (starting at the longest word) that gives at most k lines that fit. The first `s` with a fitting wrapping wins; among its wrappings, the one with the fewest lines wins.
  3. If nothing fits at `LABEL_FONT_MIN_PX` with the words kept whole: fill a block of 1 … `LABEL_MAX_LINES` lines at that size, each line up to its own chord, breaking a word that is too wide for the line it starts. The fewest lines that hold the whole name win, and `truncated` stays false: a broken long word still shows in full.
  4. If even `LABEL_MAX_LINES` lines do not hold it, cut the last line and add "…", and set `truncated: true`. The full name then goes in the circle's `title`.
- **Examples** (unit-tested):

| Name | Font | Lines |
|---|---|---|
| `Age` | 14 px | `Age` |
| `Birth weight` | 14 px | `Birth` / `weight` |
| `Socioeconomic status` | 10.5 px | `Socioeconomic` / `status` |
| `Maternal smoking during pregnancy` | 11.5 px | `Maternal` / `smoking` / `during` / `pregnancy` |
| `Pre-existing cardiovascular disease` | 10 px | `Pre-existing` / `cardiovascular` / `disease` |

#### 5.7.7 Node and edge states

| Element | State | Look |
|---|---|---|
| Circle | default | role fill, 2 px role line, role text, elevation 1 |
| Circle | hover | plus a 7 px `--rim` ring outside the outline (`box-shadow: 0 0 0 7px var(--rim)`); the ring is the drag-to-connect area |
| Circle | selected | outline replaced by a 3.5 px `--primary` border; the role still shows in the side panel |
| Circle | keyboard focus | `0 0 0 2px var(--canvas), 0 0 0 4px var(--ring)` |
| Circle | connect source (connect mode) | hover rim stays on |
| Circle | drop target while connecting | 4 px solid `--primary` ring if valid, 4 px `--destructive` ring if not |
| Circle | untyped | 20 px dot on the rim at top right: `--warning-bg` fill, 1.5 px `--background` border, `TriangleAlert` 12 px in `--warning-fg` |
| Edge | default | 1.5 px `--edge`, closed arrowhead 9 px |
| Edge | hover | 2 px `--edge-hover`; interaction width 12 px |
| Edge | selected | 2.5 px `--primary`, arrowhead in `--primary` |
| Edge | on an open causal path (phase 26) | 3 px solid `--edge-hover`, arrowhead in `--edge-hover`; `data-path="causal"` |
| Edge | on an open biasing path (phase 26) | 2 px `--edge-hover`, dashed `5 3`, arrowhead in `--edge-hover`; `data-path="biasing"` |
| Edge | selected and on a path | the selected colour with the path's width and dash |
| Circle | highlighted from the Analysis tab (phase 26) | the hover rim, as in the hover row |
| Connection line | while dragging | 1.75 px `--primary`, dashed `6 4` |
| Evidence chip | edge has evidence | 20 px high, `--background`, 1 px `--input` border, `rounded-sm`, `Bookmark` 10 px and the count in JetBrains Mono 11 px |
| Sign badge (phase 54) | edge has a sign | 16 px circle, `--background`, 1 px `--edge` border, `+`/`−`/`±` in Hanken Grotesk 12 px weight 500 in `--edge`; `--primary` border and glyph when the edge is selected (5.9) |
| Edge | Sign colors on (phase 69) | line and arrowhead in `--sign-positive`, `--sign-negative` or `--foreground` by `signTone`; path marking, selection and hover win (5.11) |
| Edge | Strength on (phase 69) | 1.5 / 3 / 4.5 px by strength, arrowhead `arrowSizePx(width)`; selected and hover use the larger of their width and this one |
| Rim mark (phase 69) | Forms or Variable types on | 20 px circle on the rim at 45°, `--background`, 1 px `--edge` border; form glyph top right, type letter top left; the untyped dot moves to the top left when a form mark is shown |
| Circle | latent, Dashed latent on (phase 69) | outline `2px dashed` in the role line colour |

#### 5.7.8 Voice and copy

**DAGitty.** Text shown to the user writes the tool's name as **DAGitty** (menu item, dialog title, notes, error messages, lessons). The format id `dagitty`, the file extension `.dagitty.txt`, storage keys and the R package name stay lowercase. Older sections of this spec may still write dagitty in running text.

**Edges, not arrows (phase 79).** The interface, the help text and the lessons say **edge** for the line between two variables. The tour (step 3) and the first step of *DAG basics* say that edges have a direction and are drawn as arrows; after that the text uses edge, and arrow only where it is clearly easier to follow. Exceptions kept on purpose: the two welcome slides that describe the picture ("every variable and every arrow", "Circles are variables, arrows are causes"), which come before any explanation. The lesson id `arrows` is unchanged, so finished lessons stay finished. Older sections of this spec still say arrow; they mean the same thing.

GraphCreator speaks like a careful colleague reviewing your DAG: precise, neutral and calm, and modest about what a diagram can prove.

- American English in all interface text (color, behavior). No contractions ("cannot", "does not"). Sentence case everywhere. No exclamation marks, no "Oops", no blame, no emoji.
- **Messages:** where (line, node, field), then what (exact names in straight double quotes), then why or the fix if it is not obvious. Messages end with a period; titles and buttons do not.
- **Buttons** are verbs ("Save", "Import", "Delete edge"). "…" marks a button that opens a picker or dialog. A confirm button repeats the action ("New graph"), never "OK" or "Yes".
- **Modest about causes:** say "implied by this DAG", never "the correct adjustment set" (for later analysis features).
- The v1 messages in 4.1–4.4 and 5.4 already follow these rules and stay unchanged; their e2e tests rely on them.
- **Tooltips** start with the term, then define it in epidemiology terms, in one or two sentences of at most 30 words.

`src/lib/copy.ts` exports these texts (`ROLE_LABELS`, `ROLE_DESCRIPTIONS`, `TYPE_LABELS`, `SUBTYPE_LABELS`, `FIELD_TIPS`, `PANEL_HELP`), exactly:

| Key | Text |
|---|---|
| `ROLE_LABELS` | exposure "Exposure", outcome "Outcome", latent "Latent", adjusted "Adjusted", selected "Selected", other "Other" |
| `ROLE_DESCRIPTIONS.exposure` | "The cause whose effect you want to estimate." |
| `ROLE_DESCRIPTIONS.outcome` | "The effect you want to estimate." |
| `ROLE_DESCRIPTIONS.latent` | "A variable you did not or cannot measure." |
| `ROLE_DESCRIPTIONS.adjusted` | "A variable you control for in the analysis, by stratifying or adding it to the model." |
| `ROLE_DESCRIPTIONS.selected` | "A variable the study population was selected on, such as hospital admission." |
| `ROLE_DESCRIPTIONS.other` | "Any other variable in the model." |
| `TYPE_LABELS` | quantitative "Quantitative", ordinal "Ordinal", nominal "Nominal" |
| `SUBTYPE_LABELS` | continuous "Continuous", discrete "Discrete" |
| `FIELD_TIPS.role` | "Role: the part this variable plays in your causal question. The circle's color shows the role on the canvas." |
| `FIELD_TIPS.type` | "Type: how the variable is measured, as LOINC describes it. Ordinal and nominal variables have levels; quantitative variables can have a unit." |
| `FIELD_TIPS.subtype` | "Subtype: whether a quantitative variable takes any value (continuous) or whole numbers, such as a count (discrete). Optional." |
| `FIELD_TIPS.levels` | "Levels: the values an ordinal or nominal variable can take. For ordinal variables, list them from lowest to highest." |
| `FIELD_TIPS.unit` | "Unit: the unit a quantitative variable is measured in, written the standard way (UCUM), such as g, a for years or mg/dL. The label is your own wording." |
| `FIELD_TIPS.evidence` | "Evidence: references that support this edge, such as PMID:123 or doi:10.1000/xyz. One reference per line." |
| `FIELD_TIPS.note` | "Note: why you drew this edge, or what is uncertain about it." |
| `PANEL_HELP` | typed `{ title: string; rows: readonly { action: string; how: string }[] }`: the title "Nothing selected." (kept from v1; `e2e/smoke.spec.ts` and `e2e/canvas.spec.ts` check it) followed by four rows: "Add a node" / "Double-click the canvas or press N"; "Connect" / "Drag from the rim of a circle, or press C"; "Delete" / "Select, then press Delete"; "Select several" / "Shift-click"; from phase 21 a fifth row "Undo" / "Press Ctrl+Z" |

Phase 49 adds the simulation texts of 5.9 "Copy".

#### 5.7.9 Welcome slides (`WelcomeDialog.tsx`)

A centred dialog, 480 px wide, 2 px corners, the floating shadow, over a dimmed page. It is open while `useUiStore().welcomeOpen` is true and shows slide `welcomeSlide`.

- **When it opens:** on the first visit (`hasBeenWelcomed()` from `src/lib/welcome.ts` returns false; `main.tsx` then calls `openWelcome()`), and, until phase 75, from the **Help** button in the top bar (always at slide 1; called Lessons until phase 18). Since phase 75 only the first visit opens them.
- **Closing:** any way of closing (Escape, Skip, "Get started", "Take the tour") calls `markWelcomed()`. That writes `localStorage['graphcreator:welcomed'] = '1'`; all storage access is in try/catch, and a blocked storage means the slides show again on the next visit.
- **Navigation:** a row of four 2 px bars (the current one is 16 px wide and teal) and "Skip" at the bottom of slides 1–3. Arrow keys and "Next" move between slides.

| Slide | Picture | Title (display) | Body |
|---|---|---|---|
| 1 | two circles joined by a teal arrow | Welcome to GraphCreator | "Draw causal DAGs and document every variable and every arrow." |
| 2 | four role-coloured circles | Circles are variables, arrows are causes | "A circle's color shows its role: exposure, outcome, adjusted, latent." |
| 3 | `Lock` icon | Your graph stays here | "Nothing is uploaded. Your work is kept in this browser, and Save downloads a file." |
| 4 | `BookOpen` icon | How would you like to start? | two full-width buttons: **Take the tour** (primary: closes the slides and calls `useLessonStore.start('tour')`) and **Get started** (outline: closes the slides) |

#### 5.7.10 Lessons (`src/lessons/`, `LessonPanel.tsx`)

Phase 10 built the engine and the tour. Phase 41 extends the engine; phases 45–47 write the 13 other lessons from [LESSONS.md](LESSONS.md), which is binding for their practice graphs, texts, checks, pointers, picks and test claims.

```ts
// src/lessons/types.ts (phase 41; phase 10 had isDone(graph) in place of check)
export type LessonTrack = 'app' | 'causal'           // shown as "Using GraphCreator" and "Causal thinking"
export interface LessonPointer { node: string; label: string }   // a node by name; label of at most three words
export interface LessonPick {
  answers: string[]                  // node names; selecting any of them answers the pick
  hints: Record<string, string>      // node name → the text shown after picking that node wrongly
  reveal: string                     // the explanation shown once the pick is answered
}
export interface LessonStep {
  title: string
  body?: string                      // at most three short sentences
  keyIdea?: string                   // one sentence, in the Key idea box
  task?: string                      // shown as "Try it: <task>"
  pointer?: LessonPointer[]          // canvas labels while the step shows (5.7.12)
  pick?: LessonPick
  check?(ctx: LessonContext): boolean
}
export interface Lesson {
  id: string
  title: string
  summary: string                    // one line in the Lessons dialog
  track: LessonTrack
  sample(): Graph                    // the practice graph loaded when the lesson starts
  steps: LessonStep[]
}
// src/lessons/index.ts
export const LESSONS: Lesson[]       // the 14 lessons in the order of LESSONS.md
export function findLesson(id: string): Lesson | undefined
// src/lessons/helpers.ts (phase 41): the notation of LESSONS.md "Notation for checks"
export function practiceGraph(yaml: string): Graph              // parseYaml; throws Error(`Practice graph does not parse: <first message>`) on failure
export function nodeNamed(graph: Graph, name: string): GNode | undefined
export function edgeNamed(graph: Graph, from: string, to: string): GEdge | undefined
export function roleIs(ctx: LessonContext, name: string, role: Role): boolean
export function adjustedIs(ctx: LessonContext, names: string[]): boolean   // exactly these nodes are adjusted
export function hasEvent(ctx: LessonContext, kind: LessonEventKind, formats?: string[]): boolean
export function selectedNodeName(ctx: LessonContext): string | undefined
export function selectedEdgeIs(ctx: LessonContext, from: string, to: string): boolean
export function stepDone(step: LessonStep, ctx: LessonContext): boolean   // (no pick, or the selected node's name is in pick.answers) and (no check, or check(ctx))
```

- A step with neither `pick` nor `check` is a reading step: Next is enabled at once.
- Steps name nodes by their names in the practice graph. A node the user renamed no longer matches: its pointer is not drawn and checks that name it stay false. Lessons never ask the user to rename a practice node (the tour's rename step looks for any non-default name).
- Each lesson lives in `src/lessons/<id>.ts` (`tour.ts`, `variables.ts`, `arrows.ts`, `files.ts`, `dag-basics.ts`, `confounding.ts`, `mediators.ts`, `colliders.ts`, `selection.ts`, `latent.ts`, `adjustment.ts`, `testing.ts`, `instruments.ts`, `reporting.ts`) and exports `<camelCaseId>Lesson`. Practice graphs are YAML text in the file, copied from LESSONS.md and read with `practiceGraph`; lesson 4 imports `src/model/__fixtures__/smoking.dag.yaml?raw`.

**Tour lesson** (`src/lessons/tour.ts`, id `tour`, title "Drawing your first DAG", `sample()` returns `emptyGraph()`):

| # | Title | Body | Task | `check(ctx)`, on `ctx.graph` |
|---|---|---|---|---|
| 1 | Add a variable | "Each circle is a variable." | "Double-click the canvas, or press N and click." | `graph.nodes.length >= 1` |
| 2 | Name it | "Give the variable a name in the panel on the right." | "Rename the node to Smoking." | some node's name is not `defaultNodeName`-style (`/^Node \d+$/` does not match) |
| 3 | Draw a cause | "An edge joins two variables. Edges have a direction and are drawn as arrows: this variable affects that one." | "Add a second node, then drag from the rim of one circle to the other." | `graph.edges.length >= 1` |
| 4 | Give it a role | "A role says what the variable is in your question. The color shows it." | "Set the role of one node to Exposure." | some node has role `exposure` |
| 5 | Done | "That is all you need to start. Your own graph comes back when you finish." | none | always true |

**Lesson panel:** 300 px by default (resizable since phase 77, 5.1), `--background`, border on the right, 20 px padding. From top to bottom:
- a header with the label "LESSON · STEP n OF m" (label style) and a close button (`aria-label="Close lesson"`, calls `exit()`);
- the step title (title style) and the body, when there is one;
- from phase 42, the **Key idea** box when the step has `keyIdea`: `rounded-lg`, 1 px `--border`, 12 px padding; a first line with a `Lightbulb` icon (16 px, `--primary`) and the label "Key idea" (label style), then the sentence;
- a teal callout (`--accent`, `--accent-foreground`, `CircleCheck` icon) with "Try it: <task>", which turns into "Done." with a check once the step is done (`stepDone`);
- from phase 42, the **pick feedback** under the callout (`role="status"`, body text), for a step with `pick`:
  - not done and `wrongPicks` empty: nothing;
  - not done after a wrong pick: `pick.hints[<last wrong name>]`, or `Not quite. Try again.` when the pick has no hint for that node;
  - not done and at least two wrong picks: also a link-style button **Show answer** (`variant="link"`), which calls `revealAnswer()`;
  - done: `pick.reveal`, whether the user found the answer or used Show answer;
- a row of segmented progress bars (`--primary` for steps up to the current one, `--border` for the rest);
- Back (ghost) and Next (primary; disabled until done; reads "Finish" on the last step).

On a Mac (`/Mac|iPhone|iPad/` in `navigator.userAgent`, as `ToolRail`) the panel shows `⌘` for every `Ctrl` in a body or task.

**Running a lesson** (4.8): the user's graph is set aside and the practice graph loaded with `replaceGraph`. Autosave pauses (`autosave` status `paused`, phase 16). Leaving the lesson by Finish or close restores the user's graph; the practice graph is discarded. Finish also marks the lesson as done (4.8 "Progress"). From phase 48, starting a lesson fits the practice graph into view (at most 100 %), and leaving it puts the user's earlier view back. The Analysis switches a lesson asks the user to turn on stay on afterwards; they are a viewer preference (4.14).

#### 5.7.11 Help menu and Lessons dialog (phase 44)

- **Since phase 75** there is no Help button or menu. The sidebar has two buttons in its place (5.1): **Getting started** (`Sparkles` icon) calls `lessonStore.start('tour')` directly, and **Lessons** (`BookOpen` icon) calls `openLessons()`. The welcome slides open only on the first visit (5.7.9); nothing reopens them. Both buttons stay enabled during a lesson: starting a lesson ends the running one first.
- **Help menu (phases 44–74).** The top bar's Help button (same look and position, `CircleHelp` icon and the word Help) opens a dropdown menu with **Welcome** (`Sparkles` icon; calls `openWelcome()`, slide 1 as before) and **Lessons…** (`BookOpen` icon; calls `openLessons()`).
- **Lessons dialog** (`LessonsDialog.tsx`, mounted by `App`; open while `uiStore.lessonsOpen`): 560 px wide, at most 80 vh tall with the list scrolling. Title "Lessons". Description "Short interactive lessons on a practice graph. Your own graph is set aside and comes back when you finish."
  - Two groups, each a `<section>` with a heading (label style) and a `<ul>` with `aria-label` = the heading: "Using GraphCreator" (`track: 'app'`) and "Causal thinking" (`track: 'causal'`), lessons in `LESSONS` order.
  - Each row: the lesson's number in the course (1–14, JetBrains Mono, muted), the title (500 weight) with the summary below it (muted, 13 px), and on the right a `CircleCheck` icon in `--primary` with the accessible name "Finished" when the id is in `done`, then a small outline button **Start** (`aria-label="Start <title>"`).
  - Start closes the dialog and calls `useLessonStore.getState().start(id)`. Starting while a lesson runs exits that lesson first (4.8).
  - Below the groups a muted line: `<n> of 14 finished.` (`0 of 14 finished.` at first).
  - Close button and Escape close the dialog (`closeLessons()`).
- The welcome slides stay as they are: slide 4's **Take the tour** still starts the tour.

#### 5.7.12 Canvas pointer (phase 43)

While a lesson step has `pointer`, each entry whose node exists in the graph shows a label on the canvas.

- `CircleNodeData` gains `pointer?: string`. `Canvas` sets it from the current step's `pointer` (names mapped to ids) while a lesson runs; otherwise it is undefined.
- `CircleNode` draws the label centred above the circle with a 10 px gap: a 2 px-cornered label in `--primary` with `--primary-foreground` text in `gc-label` style, 2 px × 8 px padding, no wrapping, with a 6 px triangle pointing down at the circle. It has `data-lesson-pointer`, `pointer-events: none` and `aria-hidden="true"` (the lesson panel names the same variable in words).
- It pulses gently: the keyframes `gc-pointer-pulse` in `canvas.css` move it up 3 px and back and fade a 6 px `--primary` ring out around it, 1.6 s, `ease-in-out`, repeating. Under `prefers-reduced-motion: reduce` it does not move.
- The label is part of the node, so it pans, zooms and is clipped with it; it is not part of image exports.
- Phase 43 also records `lessonEvent({ kind: 'edge-refused', format: check.reason })` in `Canvas` wherever a connection is refused (the two places that toast `check.message`).

### 5.8 Analysis tab (`AnalysisPanel.tsx`, phases 26 and 29)

**Tabs.** The side panel starts with a tab list (shadcn `tabs`, `aria-label="Side panel view"`) holding **Edit** and **Analysis**, bound to `uiStore.sidePanelTab`. Edit shows today's content (5.1, 5.3). Whenever the store's `selection` changes to a node or edge, the tab switches to Edit (`SidePanel` watches `selection`; this covers canvas clicks, new nodes, double-click rename and IssuesDialog). Clicking empty canvas leaves the tab as it is. The tab is not remembered across reloads.

**Layout.** The Analysis tab is a column of five sections in the order of `ANALYSIS_KEYS`: Report, Adjustment sets, Paths, Instruments, Independencies. Each section header has the title (15 px, semibold, as the editor headings), an optional count in JetBrains Mono 13 px muted (`(3)`), and on the right a shadcn `switch` with `aria-label="Show <title, lower case>"` bound to `analysisOn`. A switched-off section shows only its header. Sections are separated by a 1 px `--border` line and 16 px of space.

**Empty state.** With no exposure or no outcome (`status: 'no-exposure-or-outcome'`), a muted line at the top reads `Mark at least one exposure and one outcome to see the analysis.` Report, Adjustment sets, Paths and Instruments then show only their headers; Independencies still works.

**Names.** Sets are written as names joined by `, ` (graph order); the empty set is written `(empty set)`. Lists of names in sentences use "A", "A and B", "A, B and C".

**Report** (Tennant et al. 2021; in the app only, not exported):
- `Total effect of <X names> on <Y names>.`
- One adjustment line, by case:
  - Z empty and `zSufficient`: `No adjustment is needed, as implied by this DAG.`
  - Z not empty and `zSufficient`: `Your adjusted set (<Z names>) is sufficient, as implied by this DAG.`
  - not `zSufficient`: `Your adjusted set (<Z names, or "empty">) is not sufficient, as implied by this DAG.`; then, when `zForbidden` is not empty, `<names> lie on or after a causal path from the exposure; adjusting for them can block or bias the effect.`; then, when `selectionBias` is true, `Selecting on <S names> biases the effect, and no adjustment set can remove that bias.`; otherwise, when `sets` is `[]`, `No set of observed variables is sufficient.`
- When S is not empty: `Always conditioned on (selected): <S names>.`
- `Latent: <names>.` or `Latent: none.`, followed by `Are there unmeasured common causes you should add?`

**Adjustment sets:** count = number of sets. Intro line `Minimal sufficient adjustment sets, as implied by this DAG:`. One row per set: the names, and on the right a small ghost button **Use this set** (calls `setAdjustedSet`); a set equal to the current Z shows the muted label `In use` instead. With `sets` `[]`: `No set of observed variables is sufficient.` With `truncated`: a muted line `Showing the first 100 sets.`

**Paths:** count = number of paths. One row per path: the names joined by ` → ` or ` ← ` following the edge directions (e.g. `Maternal smoking ← SES → Birth weight`), and a muted tag `causal · open`, `biasing · open`, `causal · closed` or `biasing · closed`. With the switch on, the canvas marks edges on open paths (5.7.7); with it off, nothing is marked. With `truncated`: `There are more than 500 paths, too many to list or highlight.` With no paths: `No paths connect the exposure and the outcome.`

**Instruments:** count = number of instruments. One row per instrument: `<name>` or `<name> | <given names>`. With `'needs-single'`: `Instruments need exactly one exposure and one outcome.` With none: `No instruments, as implied by this DAG.`

**Independencies:** count = number of independencies. One row per item in JetBrains Mono: `A ⫫ B` or `A ⫫ B | C, D` (U+2AEB). Intro line `Independencies implied by this DAG, which you can test in your data:`. With none: `This DAG implies no testable independencies.`

**Long lists.** Paths, Instruments and Independencies show the first 20 rows, then a link button `Show all <n>` that expands the list (local component state, reset when the tab is left).

**Hover.** Pointing at a row or focusing it (each row is focusable, `tabIndex=0`) calls `setHoverNodeIds` with the row's nodes (the set, the path, or the instrument with its conditioning set); leaving or blurring calls `setHoverNodeIds([])`, as does leaving the tab. Those circles show the hover rim (5.7.7).

**Accessibility.** Rows are a `<ul>` per section with `aria-label` = the section title. The canvas path marking is not colour-only: width and dashes carry it.

**During a lesson** the tab analyses the practice graph like any other graph.

Details fixed in phase 29: a count shows `(0)` for an empty list and is left out when the list cannot be computed (truncated paths, `'needs-single'`, sections hidden by the empty state). Hovering an independence row highlights a, b and the conditioning set; an adjustment row's hover area includes its button. Intro lines use body text; only `Showing the first 100 sets.` is muted. Every Report sentence is its own `<p>`. `SidePanel` switches to Edit through a `useGraphStore.subscribe` on `selection`, so clicking a node that is already selected does not switch (the selection does not change); a selection from IssuesDialog always does. "Show all" resets when the tab is left, because the tab content unmounts.

### 5.9 Simulation details in the editor (phases 49–56)

The fields of 4.16 are edited in a **Simulation** section at the bottom of both editors. It is closed by default, so people who only draw see the calm editor of 5.3.

**Section (`SimulationSection.tsx`, phase 49).**
- `SimulationSection({ marked, children })` is built on the shadcn `collapsible` (added in phase 49 with `npx shadcn@latest add collapsible`; it uses the installed `radix-ui`).
- It sits under the editor's last field, above the Delete button, after a 1 px `--border` line.
- Its trigger is a full-width ghost button reading "Simulation", in the editor heading style (15 px, semibold), with a `ChevronRight` icon that turns 90° when open and `aria-expanded`. It carries the info tip `FIELD_TIPS.simulation`.
- The open state is `uiStore.simulationOpen`, shared by both editors and kept across visits.
- When the section is closed and `marked` is true (the editor passes `hasSimulationDetails(item)`), the trigger shows the muted text `set` in JetBrains Mono 13 px after the title, so hidden details are not forgotten.

**Node editor (phase 52).** The section holds these fields, in this order:
- **Subtype** ([CODES_SPEC.md](CODES_SPEC.md) 4.10, phase 96), shown for a quantitative node: a select with Not set, Continuous and Discrete (`SUBTYPE_LABELS`), with the info tip `FIELD_TIPS.subtype`.
- **Shares**, shown for an ordinal or nominal node with at least two levels.
  - **Without shares:** the muted line `No shares yet.` and an outline button **Add shares**, which sets `equalShares(levels.length)`.
  - **With shares** (`SharesEditor.tsx`): one row per level, with the level name (truncated, full name in `title`) and a number input of 64 px. The input's `aria-label` is `Share of <level>`, it has a `%` suffix, `min 0`, `max 100` and `step 0.1`, and it shows `share × 100` rounded to two decimals.
  - **Committing a share** (blur or Enter; Escape reverts) clamps the value to 0–100 and stores `round(value / 100, 4 decimals)`. Empty or non-numeric text reverts.
  - **Bar and total:** below the rows sits a stacked bar, 12 px high and full width, with one segment per level. Its widths are proportional to the shares (normalised when the total is not 100 %), its colours step through `--primary` at 35 %, 55 %, 75 % and 95 % strength (repeating), and segments are split by 1 px gaps. The bar is `aria-hidden`. Next to it is the text `Total 100%`, using the 4.16 rounding. When the total is off by more than 0.1 %, the text is in `--warning-fg` and reads `Total 90%: shares should add up to 100%.`.
  - A ghost button **Remove shares** removes them.
  - Shares follow their levels when levels are added, removed, renamed or moved, because NodeEditor's Levels list commits through `setLevels` (`ListEditor` addition below).
- **Form**, shown when the node has at least one incoming edge or already has a form. It is a select (`aria-label="Functional form"`) with `—` (none), Linear, Smooth and Threshold. Each option shows its label and `FORM_DESCRIPTIONS` line, as in `RolePicker`.
- When no field applies (an untyped root node), the section body is the muted line `Add causes or levels to describe how to simulate this variable.`

**Edge editor (phase 53).** The section holds these fields, in this order:
- **Sign** (`SignEditor.tsx`). Its control is a segmented group (`role="radiogroup"`) of three toggle buttons, `—`, `Positive` (with a `+` glyph) and `Negative` (with a `−` glyph), labelled by its row. What it shows depends on `signShape`:
  - **`single`:** one control, labelled "Sign".
  - **`child-levels`:** the intro line `Effect on each level of <child>:`, then one row per child level with that control, labelled `Sign for <level>`.
  - **`parent-levels`:** the intro line `Each level of <parent> compared with the average:`, then one row per parent level, the first included. A stored word (the two-level shorthand of 4.16) shows as the second level's row; the first edit writes a map, so the shown signs are kept.
  - **`none`:** the muted line `A sign is not available, because both variables are nominal with more than two levels.`
  - **Stored sign that does not fit the shape** (`signFits` is false: a map on `single` or `none`, or a word on a level shape that is not the two-level shorthand): the muted line `This sign does not fit the variable types any more.` and a ghost button **Clear sign**, in place of the controls.
  - **Committing:** a click on a map row updates that key of `signLevelMap` (`—` removes it); a map left empty is stored as no sign.
- **Strength:** a select (`aria-label="Strength"`) with `—`, Small, Medium and Large, each with its `STRENGTH_DESCRIPTIONS` line.

**`ListEditor` addition (phase 52).** `onCommit(items, origin)` gains a second argument: `origin[i]` is the index in the `items` prop of the row that became item `i`, or `null` for a row added since mount. Rows keep their origin through moves and edits. Existing callers ignore the argument.

**Canvas (phase 54).** From phase 69 the badge shows only while the Signs display option is on (4.18, 5.11).
- Each edge with a `signBadge` shows a badge at its midpoint: a 16 px circle with a `--background` fill and a 1 px `--edge` border, and the glyph `+`, `−` or `±` in Hanken Grotesk 12 px, weight 500, `--edge`. It has `role="img"` and `aria-label` `Positive effect`, `Negative effect` or `Mixed effects per level`, and the `title` `Sign: positive` and so on.
- When the edge also has an evidence chip, the badge and the chip sit side by side with a 4 px gap, centred together on the midpoint (badge first).
- A click on the badge selects the edge, like the chip. A selected edge's badge has a `--primary` border and glyph.
- `FloatingEdgeData` gains `sign?: 'positive' | 'negative' | 'mixed'` (phase 49), filled by `Canvas` from `signBadge(edge.sign)`.
- 5.7.7 gains the row: Sign badge, edge has a sign: 16 px circle, `--background`, 1 px `--edge` border, the glyph in `--edge`; `--primary` when the edge is selected.

**Issues (phase 53).** `IssueList` renders issues with an `edgeId` as buttons, like node issues, calling a new optional `onSelectEdge(edgeId)`. `IssuesDialog` selects the edge (`select({ kind: 'edge', id })`) and closes itself, as it does for nodes (phase 56; phase 53 wired this in `TopBar`).

**Export dialog (phase 55; removed in phase 68, 5.11).** A **Signs** checkbox (label "Signs") comes after Legend for every format. It is shown only when at least one edge has a `signBadge`, is on by default and is kept while the page is open, like Legend. It passes `signs` to `toSvg`, `svgSize`, `toPdf` and `toTikz`. The preview and sizes follow it.

**Dialog notes (5.4 addition, phase 49).** `CodeDialog`'s `COPY` notes change only by the added words:
- **GraphCreator:** "The GraphCreator file keeps everything: roles, variable types, levels, descriptions, units, evidence, positions and simulation details."
- **dagitty:** "Variable types, levels, descriptions, units and evidence are not included in DAGitty files. Simulation details are not included either. Save as GraphCreator to keep them."
- **dagitty details note:** "Variable types, levels, descriptions, units and evidence are added as gc.* attributes. DAGitty keeps them but does not use them. Simulation details are not included."
- **GML:** "The GML file keeps roles, variable types, levels, descriptions, units, evidence and positions, but not simulation details. Node labels are names safe for R and Python, such as Maternal_smoking; DoWhy and networkx use them as variable names."
- **DOT:** "The DOT file keeps roles, variable types, levels, descriptions, units, evidence and positions as attributes, and the role colors for Graphviz, but not simulation details. Node ids are names safe for R and Python, such as Maternal_smoking."
- **networkx JSON:** "The networkx JSON keeps everything except simulation details. Read it in Python with networkx.node_link_graph(data, edges=\"edges\"). Node ids are names safe for R and Python, such as Maternal_smoking."
- bnlearn, Tetrad and Mermaid are unchanged.

**Copy (5.7.8 addition, phase 49).** `src/lib/copy.ts` adds these texts:

| Key | Text |
|---|---|
| `SIGN_LABELS` | positive "Positive", negative "Negative" |
| `STRENGTH_LABELS` | small "Small", medium "Medium", large "Large" |
| `STRENGTH_DESCRIPTIONS` | small "A weak effect, about 0.1 to 0.3 on a standardized scale.", medium "A moderate effect, about 0.3 to 0.6.", large "A strong effect, about 0.6 to 1." |
| `FORM_LABELS` | linear "Linear", smooth "Smooth", threshold "Threshold" |
| `FORM_DESCRIPTIONS` | linear "Effects add up in straight lines.", smooth "Effects curve: they can grow, level off or bend.", threshold "Effects switch at cut-offs, such as a risk that jumps above an age." |
| `FIELD_TIPS.simulation` | "Simulation: optional details for generating synthetic data from this DAG. Other tools read them from the GraphCreator file." |
| `FIELD_TIPS.shares` | "Shares: how common each level is in the population, such as 12% with diabetes. For a variable with causes, the overall shares you expect." |
| `FIELD_TIPS.form` | "Functional form: how this variable's causes combine. Linear effects add up, smooth effects curve, threshold effects switch at cut-offs." |
| `FIELD_TIPS.sign` | "Sign: whether the cause raises (positive) or lowers (negative) the effect. A nominal cause gets one sign per level, compared with the average over its levels." |
| `FIELD_TIPS.strength` | "Strength: how large the effect is, from small to large. A simulator turns these bands into effect sizes." |

Shares, Form, Sign and Strength carry info tips (`About shares`, `About functional form`, `About sign`, `About strength`) as in 5.3.

### 5.10 Graph lock (phases 58–62, GitHub #4)

A graph whose variables came from study metadata should be safe from accidental edits. A locked graph is **read-only**: no variable, arrow, simulation detail, position or graph name can change, and auto-layout does not run. The lock is part of the graph (4.17), so it travels with the file, autosave and share links.

Everything that only looks at the graph still works: selecting, hovering, panning, zooming, Fit view, the Analysis tab, Save, Export, Share, New, Open, lessons and the theme.

**Rail toggle (phase 60).**
- After Redo, a divider and an icon-only toggle button: accessible name and tooltip "Lock graph", with `aria-pressed` giving the state. It has no shortcut.
- The icon is `LockOpen` when unlocked and `Lock` when locked. Locked, the button uses the active-tool look (solid teal).
- A click calls `setLocked(!locked)`.
- During a lesson the button is disabled, with `LESSON_LOCK` ("Not available during a lesson.") in its tooltip, using the `LessonLock` pattern of `TopBar.tsx`. A lesson's practice graph is never locked.

**While locked:**
- **Rail and shortcuts (phase 60):** Add node, Connect and Auto-layout are disabled, with `GRAPH_LOCK.reason` in their tooltips, and the N, C and L shortcuts do nothing. Select, Fit view, the zoom buttons and V, F, + and − are unchanged. Undo and Redo stay enabled, because the first undo after locking unlocks the graph (4.17). Switching the lock on while the Add or Connect tool is active sets the tool to Select and clears any picked connect source.
- **Canvas (phase 58):** `<ReactFlow>` gets `nodesDraggable={false}`, `nodesConnectable={false}` and `deleteKeyCode={null}`, so circles cannot be dragged, no connection can be started from a rim, and Delete and Backspace remove nothing. Double-clicking the pane adds nothing, and a click with the Add tool adds nothing. Double-clicking a circle still selects it and focuses its read-only name field. Selection, the hover rim, the analysis marking and the lesson pointer are unchanged.
- **Node and edge editors (phase 59):**
  - A muted line with a `Lock` icon (16 px) and `GRAPH_LOCK.note` sits under the "NODE" or "EDGE" header.
  - Every field is disabled: in `NodeEditor` the Name, Role, Type, Levels, Unit and Description, and in `EdgeEditor` the Evidence and Note. Text fields are `readOnly` rather than `disabled`, so their text can still be selected and copied.
  - The Simulation section still opens and shows its values, and its controls (shares, form, sign, strength) are disabled too.
  - The Delete node and Delete edge buttons are disabled, with `GRAPH_LOCK.reason` in their tooltips.
  - `RolePicker`, `ListEditor`, `SharesEditor`, `SignEditor` and `SimulationSection`'s fields gain a `disabled` prop for this.
- **Top bar (phase 60):** the graph name input is `readOnly`, with `GRAPH_LOCK.reason` as its `title`. New, Open…, Save, Export… and Share are unchanged, so a locked graph can still be saved and shared.
- **Analysis tab (phase 59):** the controls that set the adjusted set are disabled, with `GRAPH_LOCK.reason` in their tooltip. The analyses themselves still run and show.
- **Lessons:** while a lesson runs, the practice graph is unlocked and fully editable, and the user's locked graph comes back locked when the lesson ends (4.17 "Store").

### 5.11 Display section (phases 68–71)

The display options of 4.18 are switched in the side panel, so the canvas shows what an export will show.

**Display section (`DisplaySection.tsx`, phase 68).**
- The Edit tab with nothing selected shows the Display section **above** the cheat sheet (`PanelHelp`), separated from it by a 1 px `--border` line with 16 px space on each side.
- Its heading is `DISPLAY_TITLE` in the editor heading style (15 px, semibold), with the info tip `DISPLAY_TIPS.title`.
- Below it, one row per `DISPLAY_KEYS` entry, **always all six**, whatever the graph holds: the `DISPLAY_LABELS` text (14 px) with a `<Label>` tied to its switch, the info tip `DISPLAY_TIPS[key]`, and a shadcn `Switch` at the right end of the row (`id="display-<key>"`). Rows are 32 px high.
- A switch shows `uiStore.display[key]` and calls `setDisplay(key, on)`. The switches stay enabled on a locked graph and during a lesson.
- With a node or an edge selected, the editors show as before and the section is not shown.

**Export dialog (phase 68).**
- The Signs checkbox is removed; Legend stays (for every format).
- When the dialog opens it reads `uiStore.display` with the graph, and passes both, with Theme and Legend, to `svgSize`, `toSvg`, `toPdf` and `toTikz`. The preview and the sizes follow them.
- Its description becomes `EXPORT_DESCRIPTION`.

**Canvas (phase 69).**
- `Canvas` fills the 4.18 "Canvas data" fields from `uiStore.display`, and `FloatingEdgeData.sign` only while Signs is on.
- **Edges** (`FloatingEdge.tsx`, `canvas.css`): the line and arrowhead carry `data-tone` when `tone` is set, coloured `--sign-positive`, `--sign-negative` or `--foreground`. A `width` sets the line's stroke width, and the arrowhead marker is `arrowSizePx(width)` long and wide (9 without a width). Precedence, from strongest:
  - on an open causal or biasing path (5.7.7): the path's colour, width and dash, as now, whatever the tone and width;
  - selected: `--primary`, width `max(2.5, width)`;
  - hover: `--edge-hover`, width `max(2, width)`;
  - otherwise the tone (or `--edge`) and the width (or 1.5).
- **Sign badge:** with a tone, its border and glyph take the tone's colour (selected still `--primary`).
- **Marks** (`CircleNode.tsx`): a form mark at the top right and a type mark at the top left, each a 20 px circle with a `--background` fill and a 1 px `--edge` border, centred on the rim at 45° like the untyped dot. The form mark holds an inline SVG of `FORM_GLYPHS[form]` in a 10 px square, stroked 1.5 px in `--edge`, round caps and joins; the type mark holds the letter in Hanken Grotesk 11 px, weight 500, `--edge`. Each has `role="img"` with `MARK_LABELS` as `aria-label` and `title`. They are decorative to pointer events (`pointer-events: none`), so a click lands on the circle.
- **Untyped dot:** when a form mark is shown on an untyped node, the dot moves to the top left (an untyped node has no type mark), so the two never overlap.
- **Dashed latent:** the circle carries `data-dashed`, and its outline becomes `2px dashed` in the role line colour; selected and drop-target looks are unchanged.
- 5.7.7 gains the rows of 4.18 (tone colours, strength widths, the marks and the dashed outline).

**Lessons and the welcome slides** do not mention the display options; a lesson leaves them as they are, like the Analysis switches (section 10).

## 6. Project setup and conventions


- Scripts in `package.json`: `dev`, `build` (`tsc -b && vite build`), `preview`, `lint` (`oxlint`), `typecheck` (`tsc -b`; the tsconfigs set `noEmit`), `test` (`vitest run`), `test:watch` (`vitest`), `test:e2e` (`playwright test`), `format` (`prettier --write .`).
- Unit tests live next to the code as `src/**/*.test.ts`; fixtures in `src/model/__fixtures__/`. Vitest config is the `test` block in `vite.config.ts` (`environment: 'node'`, `include: ['src/**/*.test.ts']`).
- Playwright: `playwright.config.ts`, tests in `e2e/`, Chromium only, `webServer` runs `npm run build && npm run preview -- --port 4173 --strictPort`, `baseURL: 'http://localhost:4173'`.
- Node version pinned in `.nvmrc` (`26`).
- CI: `.github/workflows/ci.yml`, on push to `develop` or `production` and on pull requests: checkout, setup-node from `.nvmrc` with npm cache, `npm ci`, `npm run typecheck`, `npm run lint`, `npm test`, `npx playwright install --with-deps chromium`, `npm run test:e2e`. Work is committed freely to `develop`; a release is a pull request from `develop` into `production`, merged with "Squash and merge". A `sync-develop` job then runs on pushes to `production`: it checks that `production`'s file tree equals some commit on `develop` (so `production` holds nothing `develop` lacks; otherwise it fails and asks for a manual merge) and records the release on `develop` with `git merge -s ours origin/production` ("Record production release on develop", pushed with the workflow token, so it does not start CI). Without it the next pull request would show conflicts with already-released work. The pull request's Files changed tab then shows only new work; its Commits tab still lists every `develop` commit since the first release, because squashing never makes them part of `production`. A `deploy` job runs after `check` on pushes to `production` only: it builds with `BASE_PATH=/<repository name>/` and publishes `dist/` to GitHub Pages (`configure-pages`, `upload-pages-artifact`, `deploy-pages`, environment `github-pages`, concurrency group `pages`). The repository's Pages source must be set to "GitHub Actions".
- `vite.config.ts` sets `base: process.env.BASE_PATH ?? '/'`, so local dev, `preview` and the end-to-end tests serve from the root and only the Pages build uses the sub-path.
- Claude Code: `.claude/settings.json` has a Stop hook `npm run typecheck 1>&2 || exit 2`. CLAUDE.md lists the scripts and the rules: `docs/SPEC.md` is the source of truth; `src/model` has no React imports; no backend; MIT, no GPL code.
- Path alias `@/` → `src/` (required by shadcn/ui), set in `tsconfig.json`, `tsconfig.app.json` and `vite.config.ts`. `paths` only, without `baseUrl` (TypeScript 7 deprecates `baseUrl`).
- shadcn/ui is initialised with the Radix base and the `radix-nova` preset (`npx shadcn@latest init -t vite -b radix -p nova`). This adds `radix-ui`, `lucide-react`, `class-variance-authority`, `cn` (shadcn's own clsx + tailwind-merge replacement), `tw-animate-css`, `@fontsource-variable/geist`, `next-themes` (used by the `sonner` wrapper; removed in phase 19 in favour of the theme store, 4.9) and `shadcn` (for `shadcn/tailwind.css`). Generated files in `src/components/ui/` are exempt from oxlint's `react/only-export-components` (override in `.oxlintrc.json`).
- `tsconfig.node.json` also includes `playwright.config.ts` and `e2e/`, so `npm run typecheck` covers the end-to-end tests.
- `.prettierignore` also lists `docs`: Prettier would rewrite the hand-aligned code blocks and tables in this spec.
- `LICENSE`: MIT, `Copyright (c) 2026 Bart van der Woude`.

## 7. Decisions and alternatives considered

| Topic | Chosen | Alternatives considered | Why |
|---|---|---|---|
| v1 scope | Drawing + dagitty round-trip + typed variables + YAML | Also causal analysis; also simulation code export | User's choice; analysis and simulation go to IDEAS.md. |
| Licence | MIT, own algorithms | GPL with DAGitty's jslib; decide later | Permissive reuse, JOSS-compatible. |
| Backend | None | Accounts and cloud saving (e.g. Supabase) | Free static hosting, no GDPR exposure, unpublished study designs stay local. |
| Hosting | GitHub Pages, at `https://bartvanderwoude.github.io/GraphCreator/` | Cloudflare; EU host | User's choice as a start; free static hosting deployed from CI. May move later. |
| Variable types | categorical / ordinal / continuous / discrete | cat/ord/numerical; explicit binary | User's choice: numerical split, the count type is called "discrete". Binary is categorical with two levels. (changed by CODES_SPEC.md 3.8) |
| Edge kinds | Directed only | Directed + bidirected | User's choice: it is a DAG creator; bidirected/undirected go to IDEAS.md. |
| Roles | One role per node | Combinable flags | Simple UI, no contradictions like latent + adjusted. |
| v1 metadata | Node description + unit; edge evidence + note | Estimand field; omitted-arc justifications | User's choice; the other two go to IDEAS.md. |
| Unsupported dagitty input | Reject with a clear error | Convert `<->` to a latent node; drop with warning | Nothing is silently changed. |
| Type required? | Optional, warn if missing | Required with a default | dagitty imports have no types; no silent wrong defaults. |
| Type fields | Levels for categorical/ordinal only | Also min/max; distribution hint | User's choice: minimal until simulation needs more. (changed by CODES_SPEC.md 3.8) |
| Node naming | Single name, any text | id + display label | User's choice. |
| Names in dagitty | Converted to safe ids (spaces → `_`) with the original kept as `label="..."` | Quote names on export; safe id without label | User's choice: dagitty-friendly ids, and re-import restores the original names. |
| dagitty metadata | Plain dagitty only | Embed as attributes; toggle | YAML is GraphCreator's own format and the source of truth. |
| v1 editor extras | Auto-layout (dagre) | Undo/redo; share link; list view | User's choice; others go to IDEAS.md. Undo/redo and share links follow in wave 12. |
| Storage | One autosaved graph + YAML files | Local library of named graphs | Simple; files are the durable store. |
| Image export | None in v1; SVG, PNG and TikZ from wave 12 (4.11) | SVG only; SVG and PNG | User's choice (2026-11-08): TikZ added for LaTeX papers. |
| Stack | React Flow, Zustand, Zod, `yaml`, dagre, shadcn/ui + Tailwind v4 | Same with plain CSS | Most documentation and examples. |
| Tests / CI | Vitest + Playwright in GitHub Actions | Vitest only | Logic and UI regressions both caught. |
| YAML identity | `schema: graphcreator/0.1`, `.dag.yaml` | Plain `.yaml`, optional version | The format can evolve safely. (changed by CODES_SPEC.md 3.8) |
| Screen layout | Toolbar + canvas + side panel | Canvas + floating popovers | Room for levels lists and descriptions. |
| Invalid edges | Blocked while dragging + toast naming the reason | Blocked silently | Users understand why. |
| Role visuals (v1; replaced by "Role cue on the canvas" below) | Colour + text badge, latent dashed | DAGitty-like colours only | Not colour-only; accessible. |
| Multiple exposures/outcomes | Allowed, no warning | Warn; at most one | Matches imported files; later analysis can require one. |
| Adding nodes/edges | Double-click + drag handles + toolbar button | Toolbar modes | Fewer clicks. |
| Name uniqueness | Unique after trim, case-sensitive | Case-insensitive | Predictable. |
| Document location | `docs/SPEC.md`, `docs/IDEAS.md`, research moved to `docs/research.md` | Root files; delete research | User's choice. |
| Product stance | GraphCreator is its own tool; dagitty is an exchange format | DAGitty clone | User's direction. |
| shadcn base and preset (phase 1) | Radix base, `radix-nova` preset | Base UI or React Aria base; other presets | Radix is the base most shadcn docs and examples use; Nova is the CLI's default preset. Settled during phase 1, not in the interview. |
| Implementation order (2026-11-08) | Task graph with waves: contracts (phase 3), five parallel phases (wave 4), integration (phase 9) | Formats first, then UI in narrower waves without stubs | User's choice when the /design skill gained waves. Only the cut into phases changed; the design did not. |
| `Issue.nodeId` (phase 3) | Optional `nodeId` on `Issue`, set on node warnings | Match warnings to nodes by parsing the message | Needed for 5.1 "clicking a warning selects its node"; fixed in the contracts phase so wave 4 can rely on it. |
| Store API location | Section 4.6, implemented in phase 3; autosave in its own module (phase 9) | Store and autosave together with the canvas | Wave 4's UI phases all code against the store, so it is a contract. |
| Wave 4 implementation details | As recorded in 4.1, 4.2 and 5.6 ("Details fixed in phase …") | — | Not specified before; chosen by the wave 4 implementations and accepted when the wave landed. |
| dagitty y axis | Grows downward; ×100, no flip | Flip y on import/export | Confirmed in phase 5; closes the former open issue. |
| dagitty-derived fixtures | `confounding.dagitty.txt` and `bidirected.dagitty.txt` are dagitty example models used verbatim as test data | Hand-written equivalents | The spec allowed dagitty examples as data; they are model text, not code. Flagged to the user when wave 4 landed. |
| Autosave timing (phase 9) | Trailing debounce: write 500 ms after the last change | Throttle: write at most every 500 ms during a burst | Both fit "at most every 500 ms"; the debounce writes less often and was accepted when wave 5 landed. |
| Store details (phase 3) | As listed under 4.6 ("Details fixed in phase 3") | — | Not specified before; chosen by the phase 3 implementation and accepted when the wave landed. |
| Validation error messages (phase 2) | Exact texts listed in 4.4 | — | The spec named only some messages; the rest were fixed during phase 2 so later phases and tests can rely on them. |
| Prettier scope (phase 1) | `docs` added to `.prettierignore` | Format docs too | Formatting docs rewrote the spec's aligned code blocks; docs stay hand-formatted. |
| Overall look (redesign, 2026-11-08) | Friendly modern, light by default | Neutral "ink" look; warm lab notebook; dark blueprint | User's choice in the design rounds; wants a coherent UI palette, with the graph coloured by function. |
| Brand colour | Teal `#0F766E`, medium amount (tinted canvas, logo, panel header, active tool, primary buttons) | Indigo; berry; navy and coral; subtle or bold amounts | User's choice. Teal stays clear of the role hues, so selection does not look like a role. |
| Role colours | Soft pastels in the familiar hues (fill, line, text per role) | DAGitty-strength colours; colour only exposure and outcome | User's choice. The "Other" outline was darkened from the canvas's `#8996A8` to `#7D8A9C` to reach 3:1 against `--canvas`. |
| Role cue on the canvas | Colour only; the side panel names the role | Letter badges (v1); ring styles; a legend; ring styles + legend | User's choice, made after the colour-blindness trade-off was raised. Replaces the v1 row "Role visuals". |
| Fonts | Hanken Grotesk + JetBrains Mono via `@fontsource` (phase 72) | IBM Plex Sans + Mono (phases 10–71); Geist (v1, and the closest match to the reference, but the default of many generated apps); Host Grotesk + DM Mono; Inter | User's choice, from specimens. |
| Screen layout (phase 73) | Labelled, collapsible sidebar; header with the graph name above a bordered canvas sheet; undo, redo and zoom floating on the canvas; side panel of cards | Top bar plus icon rail (phases 1–72); header and cards with the rail kept; sidebar only; undo, redo and zoom in the sidebar | The top bar, icon rail and tabbed inspector are the skeleton most generated editors share. Costs about 150 px of canvas width with the sidebar open, which is why it collapses. |
| Interface style (phase 72) | "Technical": 2 px corners, hairlines, uppercase mono labels, underline tabs, light large headings; reference [DataPilot](https://dribbble.com/shots/27984494-AI-Data-Engineering-Web-App-Design-DataPilot) | The stock shadcn look of phases 10–71 (rounded controls, segmented tabs, pill switches, shadows) | Feedback that the app looked generated and like many other apps. Palette and behaviour unchanged. |
| Density and corners | Comfortable (14 px text, 32 px controls); soft corners (`--radius: 0.5rem`) | Compact; roomy; crisp or round corners | User's choice. |
| Node shape | Circle with the name inside; the circle grows with the name | Box with badge (v1); pill; two-line card; ellipse; name below a fixed circle | User's choice. |
| Edge drawing | Straight, from rim to rim along the line between centres | Bezier (v1); right angles; open arrowheads | User's choice ("from the point closest to the node they connect to"). |
| Connecting | Drag from a teal hover rim (React Flow easy-connect pattern); plus connect mode (C) | Plus-dot handle; connect tool only; left/right handles (v1) | User's choice; connect mode added as the keyboard alternative. |
| Selection look | 3.5 px teal border on the node | Teal ring with gap; soft halo | User's choice. The border hides the role colour while selected; the side panel shows the role. |
| Screen layout | Left tool rail, slim top bar, fixed right panel | Top bar only (v1); menus and icons; floating toolbar; popover panel; tabbed panel | User's choice. |
| Buttons | Solid teal primary, outline secondary, plain cancel | Soft tinted; ink primary with teal links | User's choice. |
| Voice | Careful colleague: precise, neutral, no contractions, American spelling | Friendly guide; terse; teacher; British spelling | User's choice. The v1 messages already fit and stay unchanged. |
| Explanations | Short info-icon tooltips with exact texts in 5.7.8 | None; tooltips plus help pages; dotted underlines | User's choice; written into the spec so they can be edited before building. |
| First run | Welcome slides on the first visit; the Help button (Lessons until phase 18) reopens them; the last slide starts the tour | Start card; guided tour only; example graph | User's choice. |
| Lessons | Docked panel on the real canvas; engine plus one tour lesson now; the six real lessons in IDEAS.md | Separate lesson window; full lesson copy now | User's choice ("empty, very simple lessons now"). |
| Spec placement | Rewrite 5.1–5.3 in place, new 5.7, v1 look kept in 5.6 | A separate section 11 overriding section 5 | User's choice. |
| Rollout | New parts built unmounted in wave 7, switched on in phase 16; CI green on every commit | Edit live parts and accept red e2e until the end | User's choice. |
| Circle size | Pure estimate in `src/model/nodeSize.ts` | Measuring text in the browser | User's choice: deterministic and usable by `autoLayout` without the DOM. |
| Extras | Tool shortcuts and connect mode, evidence chip, saved indicator, dark theme following the system | Leave each for later | User's choice (all four). No theme toggle at first; added in phase 17 (see "Theme toggle"). |
| Dark theme mechanism | Own Zustand theme store (`src/store/themeStore.ts`, 4.9) since phase 19: the `dark` class and `color-scheme` on `<html>`, a stored dark theme applied by a script in `index.html`; React Flow `colorMode` and the sonner wrapper read the store | `next-themes` (phases 10–18: `attribute="class"`, `defaultTheme="system"`, then `"light"` from phase 17); CSS media query only | User's choice in phase 19: `next-themes` renders an inline `<script>` meant for server rendering, which never runs in this browser-only app and makes React 19 warn "Encountered a script tag" in development. With a fixed light default the library adds nothing. |
| Theme toggle (2026-11-08, phase 17) | Two-state Dark mode button at the right end of the top bar; light by default even when the system is dark; stored in `graphcreator:theme` | Follow the system only; three-way light/dark/system switch | User's choice. Closes the former open issue. |
| Help button (phase 18) | The top bar's Lessons button is called Help | Keep "Lessons" | User's choice. It still opens the welcome slides. |
| Open (phase 18) | One Open dialog: paste GraphCreator or DAGitty code, or Open file…; the format is recognised by `detectFormat` | Separate YAML Open and dagitty Import… | User's choice; removes the dagitty menu. Errors stay inside the dialog instead of a separate IssuesDialog. |
| Confirm before Open (phase 18) | Open asks before replacing a graph that has nodes, like New and the old dagitty import | Replace without asking (v1 YAML Open) | One rule for every way of replacing the graph now that Open and import are one action. |
| Save (phase 18) | Split button: Save downloads `.dag.yaml` as before (until phase 20); the ▾ menu offers GraphCreator… and DAGitty…, each a code dialog with Copy and Download | dagitty menu; a direct dagitty download | User's choice. The YAML code dialog is new and mirrors the dagitty one. |
| Save opens the dialog (phase 20) | The Save button opens the "Save as GraphCreator" code dialog; the file is downloaded from there | Direct download (phases 1–19) | User's choice: one place to copy or download the GraphCreator text. |
| Rename by double-click (phase 18) | Double-clicking a circle focuses the side panel's name field (`focusName`) | Inline text box on the canvas | User's choice; the same path as after adding a node. |
| Contrast check | `src/lib/theme.test.ts` parses `src/index.css` and checks the token pairs | Manual check | Keeps both themes accessible as tokens change. Phase 10: every 5.7.2 value passed unchanged. The test loads `node:fs` with a dynamic `import()` and types `readFileSync` by hand, because `tsconfig.app.json` has no Node types and Vite's `?raw` returns an empty string for CSS in Vitest. |
| Welcome closing | Escape, Skip, "Get started", "Take the tour" and a click on the dimmed overlay all close the slides and set the welcomed flag; no close (X) button; dots on all four slides | An X button; overlay clicks ignored | Phase 14 judgement call; the spec lists no X button. |
| Lesson panel details | Header text "LESSON · STEP n OF m" written literally; no callout on a step without a task; Back disabled on step 1; the callout is `role="status"`; the lesson's own title is not shown | Lesson title in the header | Phase 15 judgement calls within 5.7.10. |
| Role menu placement | The role picker opens below its field at the field's width (`position="popper"`); the type menu keeps the default | Default Radix placement | The default scrolled and was wider than the panel (phase 13). |
| Connect mode clicks | Every second click ends the pick, valid or not; clicking the picked circle again puts it down without the self-loop toast | Keep the source picked after a failed edge | Phase 16 judgement call: each edge is exactly two clicks. |
| Handle click-to-connect | `connectOnClick={false}` | React Flow's default (on) | It would compete with the rim drag and with connect mode (phase 16). |
| React Flow attribution | Hidden (`proOptions={{ hideAttribution: true }}`, phase 18) | Bottom left, transparent background (phases 16–17); bottom right (default) | User's choice. React Flow is MIT-licensed, so hiding the link is allowed. |
| Autosave status | `paused` while a lesson runs; otherwise `blocked` when storage is missing or the last write threw, back to `on` after a successful write; the user's graph is rewritten by the normal 500 ms debounce after a lesson ends | Re-check storage on a timer | Phase 16 judgement call within 4.7 and 5.5. |
| e2e fixture | `e2e/fixtures.ts` sets `graphcreator:welcomed` via `addInitScript`; its fixture callback is named `provide` (oxlint mistakes `use` for the React hook); `welcome.spec.ts` uses the plain Playwright `test` | Clicking through the slides in every spec | Keeps the existing specs independent of the welcome flow (phase 16). |
| Rail Add node | Pressing Add node while the add tool is active places a node at the view centre and returns to Select, like an add-tool click on the canvas | Stay in the add tool | Phase 12 judgement call, consistent with 5.2. |
| Tooltip look | Phase 10 restyles the generated shadcn `tooltip.tsx` to `rounded-lg`, elevation 2 and 180 ms ease-out (5.7.4, 5.7.5), keeping the foreground-coloured background | Leave the generated `rounded-md` look | Only phase 10 owns `tooltip.tsx`, so wave 7 cannot fix it. |
| `renameNode` keeps the centre | The store shifts `pos` when the diameter changes | Grow from the top-left corner | Circles stay where the user put them; `pos` keeps its file meaning. |
| Undo history (wave 12) | Snapshot stacks of immutable graphs in `graphStore` (4.10), 100 steps; `replaceGraph` clears them; not autosaved | A library such as zundo; command objects; undoing New and Open | Graphs are immutable, so snapshots are cheap and need no dependency. New and Open already ask first. |
| Undo controls (wave 12) | Ctrl/⌘+Z, Ctrl/⌘+Shift+Z, Ctrl+Y and two buttons in the tool rail | Top bar buttons; shortcuts only | User's choice. |
| Image export source (wave 12) | Drawn from the graph data with the canvas geometry, light palette, embedded Hanken Grotesk | Capturing the DOM (e.g. `html-to-image`); following the current theme | No dependency; the image is independent of zoom, selection and theme. |
| Export dialog look (wave 12) | Built in the Calm teal style of the existing dialogs, no design rounds | Design rounds first | User's choice. |
| Share behaviour (wave 12) | Share copies the link at once and toasts; no dialog | A dialog with the link and a Copy button | User's choice. |
| Share link format (wave 12) | `#g=` + base64url of deflate-raw `toYaml` text, via the browser's `CompressionStream` | `lz-string`; uncompressed base64; a query parameter | No dependency; the fragment is never sent to a server. |
| Opening a share link (wave 12) | Replace at once when the stored graph is empty or the same; otherwise ask ("Keep my graph" / "Open shared graph"); the fragment is removed after reading | Always replace; always ask; keep the fragment | The same rule as New and Open: never lose a graph without asking. |
| Wave 12 file sharing | Phases 22 and 23 both add one button to `TopBar.tsx`, at fixed places; the conflict is resolved when phase 23 lands | A fourth integration phase; one phase owning both buttons | Two small additions do not justify an extra phase. The single exception to disjoint file ownership. |
| Analysis scope (2026-11-09) | Adjustment sets, path highlighting, implied independencies, instruments and an in-app Tennant report | A subset first | User's choice. |
| Tennant report | Shown in the Analysis tab only | Exportable summary; stored estimand and alternative sets with rationale | User's choice ("not exportable yet"); the rest needs file-format changes and stays in IDEAS.md. |
| Analysis placement | Edit and Analysis tabs in the side panel; each section has its own switch | A separate dialog; design rounds | User's choice. |
| Several exposures or outcomes | Treated as sets (joint total effect), as in DAGitty; instruments need exactly one of each | Require exactly one of each | User's choice; matches imported files and the "multiple exposures allowed" decision. |
| Effect type | Total effect only | Also direct effects | Keeps the first round small; direct effects go to IDEAS.md. |
| Reference answers | dagitty-R as a dev-time oracle writing committed `reference.json`, plus brute-force checks | Hand-worked examples only | User's choice. No GPL code enters the app; CI does not need R. |
| Path look on the canvas | Line style only: causal 3 px solid, biasing 2 px dashed, both in `--edge-hover` | DAGitty green/red; teal and coral; green and magenta | User's choice. Red is reserved for errors and teal for selection; no new colour tokens. |
| Section switches | A switch in each section header; off collapses to the header | A checklist on top; an accordion with one highlight switch | User's choice. |
| Tab on selection | Selecting a node or edge switches to Edit | Stay on Analysis | User's choice. |
| Closed biasing paths | Drawn as normal edges | Thin dotted | User's choice: adjusting visibly removes the dashes. |
| Default switches | Report and Adjustment sets on, the rest off; remembered in `graphcreator:analysis` | All on; all off | User's choice. |
| Section order | Report, Adjustment sets, Paths, Instruments, Independencies | Sets first, report last | User's choice. |
| Paths in the panel | A list with kind and state, 20 rows then "Show all" | Counts only | User's choice. |
| Independence notation | `A ⫫ B \| C, D` | Words | User's choice. |
| Use this set | A button per minimal set that sets the Adjusted roles, one undo step | Read-only panel | User's choice. |
| Hover highlighting | Hovering or focusing a row puts the hover rim on its nodes | None | User's choice. |
| Analysis spec location | SPEC.md 4.13–4.14, 5.8, waves 13–15; gallery in `src/model/__fixtures__/analysis/`; `scripts/dagitty-reference.R` | A separate `docs/ANALYSIS_SPEC.md` | User's choice. |
| Adjusted nodes and the listed sets (phase 24) | Minimal sets are listed regardless of the Adjusted nodes; the reference clears adjusted roles before asking dagitty-R | dagitty-R's behaviour: only sets containing every Adjusted node | User's choice; fits "Use this set" and the separate sufficiency line. |
| Selected nodes (phase 24) | The selection criterion of Correa, Tian & Bareinboim (2018), which matches dagitty-R exactly | "Z ∪ S is an adjustment set" (the first version of 4.13) | User's choice. With only S = 1 data the covariate distribution is also biased, so the first version was too optimistic (it called {C} sufficient in `selection-bias`). |
| Independencies with selected nodes (phase 24) | Always condition on S and leave S out of the pairs | dagitty-R: S as an ordinary node | User's choice: only S = 1 data can be tested. Tests for those gallery files check validity instead of comparing with dagitty-R. |
| Instruments with selected nodes (phase 28) | Condition on S, as the rest of the analysis | dagitty-R 0.3.4, which ignores S here | User's choice; consistent with paths and independencies. |
| Instrument conditioning set (phase 28) | W contains no descendant of a causal-path node and no descendant of the outcome | Descendants of causal-path nodes only (first version); dagitty-R's "mediators or descendants of the outcome" | User's choice. The first version allowed descendants of the outcome when the exposure does not cause it; conditioning on a mediator's descendants can bias an IV estimate, so GraphCreator stays stricter than dagitty-R. |
| Section 6 heading | Restored as "## 6. Project setup and conventions" | — | It was dropped by accident in 910cfc7; other sections refer to "section 6". |
| New formats, direction (2026-11-09) | Export GML, DOT, networkx JSON, bnlearn, Tetrad and Mermaid; Open also reads GML, DOT and networkx JSON | Export only; export and open all six | Recommended option. These three come back from DoWhy and Python tools; parsing Mermaid, bnlearn and Tetrad adds little. |
| New formats in the UI | One Save as… item per format, each opening `CodeDialog` | One "Other formats…" dialog with a Format select (recommended); inside the Export dialog | User's choice. |
| Node names in exchange formats | Safe ids (`toDagittyIds`) as node names; the full name kept as `name`/`label` where possible | Names as typed | Recommended option. DoWhy, bnlearn and networkx look nodes up by name, and the names must match data columns. In GML the safe id is the `label`, because networkx's `parse_gml` (used by DoWhy) names nodes by `label`. |
| Metadata in GML, DOT and JSON | Always everything (roles, types, levels, description, unit, positions, evidence, note); round trip like YAML | Structure and roles only | Recommended option. These formats are meant for data, so no checkbox. |
| DOT and Mermaid look | Role colours from the light palette (DOT `fillcolor`/`color`/`fontcolor`, Mermaid `classDef`) | DOT plain; neither | Recommended option. |
| bnlearn output | The model string only | A ready-to-run R line | Recommended option. |
| Tetrad variant | Tetrad's saved-file form (`Graph Nodes:` / `Graph Edges:`), read by causal-learn | The manual's `# Nodes` form with latent nodes in parentheses | Recommended option; tools read the saved-file form. Roles are lost. |
| networkx edge key | Write `edges`, accept `links` on import | Write `links` | networkx 3.7 defaults to `edges`; `links` was the key before 3.4. |
| PDF | Own vector PDF writer with Helvetica (`pdfExport.ts`) | jsPDF + svg2pdf.js loaded lazily; a PNG inside a PDF page | Recommended option. No dependency and vector output; the font differs slightly from the canvas. |
| Legend layout | Box in a corner listing the roles in use (option B) | A row below (A); a column on the right (C); a row below with all six roles (D) | User's choice, picked from four drawn options. |
| Legend placement | Best free corner (top right, top left, bottom right, bottom left), else beside the graph | Top right, growing when it would overlap (recommended); bottom right | User's choice. |
| Legend and theme controls | A Legend checkbox (off) and a Theme select (Light) in the Export dialog, kept while the page is open | The theme follows the app | Recommended option. |
| TikZ options | The legend, but no dark theme | Both; neither | Recommended option. LaTeX documents are printed on white. |
| dagitty details names | `gc.` prefix (`gc.var_type`, `gc.levels`, …) | The YAML key names without a prefix | Recommended option. It cannot clash with dagitty's own attributes, and dagitty-R keeps such attributes (checked). (changed by CODES_SPEC.md 3.8) |
| dagitty details lists | `;`-separated, with `\;` and `\\` escapes | JSON array text | Recommended option; readable in dagitty.net. |
| dagitty details checkbox | Off by default, remembered across visits | On by default; remembered only per page | Recommended option. Plain dagitty stays the default. |
| Exchange-format oracle | A dev-time script (`scripts/check-formats.py` with networkx, pydot and causal-learn, plus bnlearn and dagitty in R) that reads committed sample exports and records what each tool saw | Unit tests only | Recommended option. It proves the files work in the real tools; it does not run in CI. |
| Lesson home | Interactive lessons in the app, on the lesson engine | Lessons plus a written guide; a guide only; reading pages without tasks | Recommended option (2026-11-09). |
| Lesson scope | A full course of 14 lessons in two tracks (using GraphCreator; causal thinking) | The six lessons in IDEAS.md; a core of five; causal concepts only | Recommended option. |
| Lesson audience | Researchers new to DAGs: plain words, one idea per step, the formal term named once understood, no formulas | Complete beginners; methods students with notation; plain text plus "More detail" | Recommended option. |
| Practice graphs | The smoking and birth weight story, extended per lesson, plus classic shapes (M-bias, selection, instrument) with names from the same story | One running example only; one textbook graph per concept; the user's own graph | Recommended option. |
| Step checks | `check(ctx)` on the graph, the UI state (tab, Analysis switches, selection) and a log of app events | Graph and UI state only; graph only; graph only plus "Show me" | Recommended option. The Analysis and file lessons need the UI state and events. |
| Step text | At most three short sentences, an optional Key idea box, and canvas pointers | Longer text; more steps; drawn diagrams in the panel | Recommended option. |
| Understanding checks | Picks answered on the canvas by selecting a node, checked against the analysis engine | Multiple choice in the panel; both; none | Recommended option. |
| Lesson text | Written in full during design, in `docs/LESSONS.md`, binding for the lesson files | Outlines only, text by the phase agents; text reviewed lesson by lesson | Recommended option; LESSONS.md keeps SPEC.md readable. |
| Lesson accuracy | Every causal claim in a lesson is a unit test against `src/model/analysis/` | Only the pick answers; no tests | Recommended option. |
| Getting started (phase 75) | Two sidebar buttons, Getting started (starts the tour) and Lessons, replace the Help menu; the welcome slides show on the first visit only | Keep the Help menu; Getting started reopens the slides | User's choice: one click to the tour, one to the list. |
| Lessons list | Help becomes a menu (Welcome, Lessons…); Lessons… opens a dialog with the two tracks | The last welcome slide; a Lessons button in the top bar; a book icon in the tool rail | Recommended option, picked from four drawn options. |
| Key idea and pointer look | A Key idea box in the panel and a pulsing teal label on the canvas above the named nodes | The hover rim only; a bold lead sentence; dimming the rest of the canvas | User's choice, picked from four drawn options. |
| Wrong picks | The node's own explanation, and a Show answer link after two wrong picks | Explanation only; a generic "Try again"; silent | User's choice. |
| Lesson progress | Finished lessons get a checkmark, kept in this browser; no resuming mid-lesson | Checkmarks and resuming; nothing kept | Recommended option. |
| Simulation details: where | Optional fields in the native `.dag.yaml`, read directly by simulators | A separate simulation-template export; both | Recommended option (2026-11-11). GraphCreator defines the representation and simulators adapt to it. One file, positions included, no sidecar. |
| Simulation details: which | Level shares, node form, edge sign, edge strength | Also noise families, numeric coefficients, a "keep this node" flag | User's choice. Noise and sampler policy belong to the simulator. |
| Simulation details: editor | A collapsible Simulation section in both editors, closed by default and remembered | Always visible; an app-wide switch | Recommended option. It keeps the editor calm for people who only draw. |
| Effect strength | Named bands `small`/`medium`/`large`, with standardised ranges as guidance in FORMAT.md | A numeric `[low, high]` range; band or range | Recommended option; easier for clinicians to fill in. |
| File shape | Flat keys (`shares`, `form`, `sign`, `strength`) | A nested `sim:` block | Recommended option; it matches the existing flat style. |
| Shares | Proportions summing to 1, in a list parallel to `levels` | Percentages; levels as objects | Recommended option; readers use them as probabilities, and the levels format is unchanged. |
| Shares not adding up to 1 | A warning; readers normalise | An error in the file | Recommended option; a half-edited graph can still be saved and reopened. |
| Shares on nodes with causes | Allowed, meaning the target overall proportions | Root nodes only | Recommended option; outcome prevalence is useful. |
| Sign words | `positive` / `negative` | Quoted `"+"` / `"-"` | Recommended option. A bare `-` starts a YAML list. |
| Functional form values | `linear` / `smooth` / `threshold` | `linear` / `nonlinear`; the other project's `linear` / `mlp` / `tree` | Recommended option. Clinician-friendly, and it maps one-to-one onto common mechanism families. |
| Signs on nominal variables | A sign per level: per child level ("raises or lowers the chance of this level"), or per parent level (phases 49–56: compared with the first level; phases 63–66: compared with the average) | A warning; disabling the sign | User's choice: a cause can raise one level and lower another. |
| Signs on a categorical cause (2026-11-17) | One sign per level, each compared with the average over the cause's levels | The first level as a reference, the others compared with it (phases 49–56); each level against all the others combined; an explicit, chosen reference level | User's choice. A reference level hides one level's answer and makes the others depend on it, while the question being recorded ("does this level raise or lower the effect?") is asked of every level on its own. (changed by CODES_SPEC.md 3.8) |
| Signs on a two-level cause | A sign per level, like any categorical cause | One sign, per-level from three levels on | User's choice: one way of editing every categorical cause. The redundancy (the second level is usually the opposite of the first) is accepted, and a word in an older file is read as a sign on the second level so those files keep working. (changed by CODES_SPEC.md 3.8) |
| All levels of a cause with the same sign | Allowed, no warning | A warning, as for a nominal effect | User's choice: the graph may describe a sample that is not a representative population sample, so people keep the freedom to sign every level alike. |
| Both ends nominal | No sign (warning); strength allowed | A nested level × level map | Recommended option; too detailed to edit. |
| Schema version | Stays `graphcreator/0.1`; the new fields are added to it | `0.2` only when needed; always `0.2` | User's choice. Versioning is decided after the first version is final. (changed by CODES_SPEC.md 3.8) |
| Simulation details in other formats | YAML only; the notes of the other formats say so | Also networkx JSON; all rich formats | Recommended option. |
| Reader documentation | `docs/FORMAT.md` | Also a JSON Schema; also a Python reference test | Recommended option (user's selection). |
| Form on root nodes | Editable only with causes; a leftover form gives a warning | Always editable | Recommended option. |
| Sign on the canvas | A small `+`/`−`/`±` badge at the edge's midpoint | Editor only; badge plus width by strength; a text label | User's choice, picked from four drawn options. |
| Shares input | Percent fields with a stacked-bar preview and a total | Percent fields only; a draggable stacked bar | User's choice, picked from three drawn options. |
| Signs in images | A Signs checkbox in the Export dialog (phases 55–67; replaced by the Signs display option in phase 68) | Always when set; not now | User's choice. |
| YAML 1.1 safety | `toYaml` quotes text that YAML 1.1 (PyYAML) would read as a boolean, null, number or date | Leave it to readers | Python readers get the names as text, such as a level called `yes`. |
| Circle size (GitHub #5) | One size for every circle; long names get a smaller font | Circles sized by their names (phases 10–56); a switch between the two | User's choice (2026-11-13): equal circles look more even, and they are the only style. |
| Name while typing (GitHub #3) | The circle previews the draft; the rename is still committed on Enter or blur | Rename on every keystroke; no change | Recommended option. One undo step per rename, and no invalid intermediate names in the graph. |
| Graph lock: where (GitHub #4) | In the graph file (`locked: true`) | A preference in this browser | Recommended option. A graph built from metadata stays locked for whoever opens it. |
| Graph lock: what | The whole graph is read-only: variables, arrows, simulation details, positions and the graph name | Only adding and deleting nodes; nodes and their positions, with arrows still editable | User's choice (2026-11-13), after a first round that kept arrows and positions editable. A lock that leaves gaps is not a lock. |
| Graph lock: undo | The first undo after locking unlocks the graph | Clearing the history on locking; a confirmation dialog | Recommended option. It takes back a lock applied by mistake without a dialog. |
| Graph lock: switch | A toggle at the bottom of the tool rail | A top bar switch; an Edit menu | Recommended option. It sits with the other canvas controls. |
| Showing annotations (2026-11-17) | Six display options, each off by default: Signs, Sign colors, Strength, Forms, Variable types, Dashed latent | Only in the Export dialog; always on | User's choice, from feedback asking to show arrow annotations visually without clutter. |
| Where the options live | A Display section in the Edit tab when nothing is selected; they change the canvas and the images | Checkboxes in the Export dialog (the first design round) | User's choice: the graph is styled on the canvas and exported as it looks. The Export dialog keeps only Legend. |
| Where they are stored | A preference in this browser (`graphcreator:display`) | In the graph file | User's choice (recommended option): no format change, and it works on locked graphs. Per-graph settings are in IDEAS.md. |
| Sign badges on the canvas | Off by default, shown with the Signs option | Always shown when an edge has a sign (phases 54–66) | User's choice: every option starts plain. |
| Sign colours | Green positive, red negative, the foreground colour for mixed or no sign | Blue and orange (colour-blind safe) | User's choice. Signs adds `+`/`−`, which colour-blind readers can use alongside. |
| Strength widths | 1.5, 3 and 4.5 px; no strength as small | No strength thinnest; no strength dashed | User's choice, picked from three drawn options. |
| Form and type marks | Rim marks: form top right, type top left | Bottom rim; inside the circle under or above the name | User's choice, picked from three drawn options. The untyped dot moves to the top left when a form mark needs its place. |
| Display switches | All six always shown | Only those whose data the graph has | User's choice. |
| Legend for the options | The legend gains rows for the options that are on, values in use only | The legend lists roles only | User's choice. |
| Sign rows in the legend (phase 70) | The Signs and Sign colors group appears only when a drawn edge has a sign, so Sign colors on an unsigned graph adds no row | A `No sign` row whenever Sign colors is on | Every edge of an unsigned graph has the foreground colour, so a lone `No sign` row explains nothing; it follows the Strength group, which also needs a set value. |

## 8. Implementation phases

Phases form a dependency graph and are grouped into waves. Every phase in a wave depends only on phases in earlier waves and owns a disjoint set of files, so a wave can run in parallel (one sub agent per phase, "run wave N") or phase by phase. A wave is one commit and leaves the full test suite passing; phases are not committed one by one. Status: `[ ]` to do, `[x]` done (with the commit hash; several older phases carry their own hash from when phases were committed separately).

General rules for every phase:

- Read the whole spec first; sections 3–7 and the decisions table are binding.
- Only create or change the files the phase owns. All other files are read-only for it. Code against the contracts of earlier phases; don't change them.
- Use only the shadcn/ui components already in `src/components/ui/` (phase 1 added `button`, `input`, `select`, `textarea`, `dialog`, `dropdown-menu`, `sonner`; phase 3 adds `label` and `badge`; phase 10 adds `tooltip`; phase 24 adds `tabs` and `switch`; phase 31 adds `checkbox`; phase 49 adds `collapsible`). If another is needed, stop and report it.
- Don't add npm dependencies; everything needed is installed (section 6). The only exception is phase 10, which swaps the font packages (5.7.3).
- "All checks" means `npm run typecheck`, `npm run lint`, `npm test` and `npm run test:e2e`.

### Task graph

| Phase | Title | Depends on | Wave | Owns files |
|---|---|---|---|---|
| 1 | Tooling, CI and app shell | none | 1 | project config, CI, `src/App.tsx`, `src/index.css`, `src/model/result.ts`, `e2e/smoke.spec.ts` (see the phase) |
| 2 | Model core | 1 | 2 | `src/model/{schema,graph,cycle,validate}.ts` and their tests |
| 3 | Layout, store and contracts | 2 | 3 | `src/model/layout.ts`, `layout.test.ts`, `yaml.ts` (stub), `dagitty.ts` (stub), `result.ts`, `validate.ts`, `validate.test.ts`, `src/store/graphStore.ts`, `graphStore.test.ts`, `src/components/ui/{label,badge}.tsx` |
| 4 | YAML format | 3 | 4 | `src/model/schema.ts`, `yaml.ts`, `yaml.test.ts`, `src/model/__fixtures__/*.dag.yaml` |
| 5 | dagitty import and export | 3 | 4 | `src/model/dagitty.ts`, `dagitty.test.ts`, `src/model/__fixtures__/*.dagitty.txt` |
| 6 | Canvas and node look | 3 | 4 | `src/components/Canvas.tsx`, `DagNode.tsx`, `src/index.css` |
| 7 | Side panel editors | 3 | 4 | `src/components/SidePanel.tsx`, `NodeEditor.tsx`, `EdgeEditor.tsx`, `ListEditor.tsx` |
| 8 | Toolbar and dialogs | 3 | 4 | `src/components/Toolbar.tsx`, `IssuesDialog.tsx`, `DagittyImportDialog.tsx`, `DagittyExportDialog.tsx`, `src/lib/download.ts` |
| 9 | Integration, autosave and end-to-end tests | 4, 5, 6, 7, 8 | 5 | `src/App.tsx`, `src/main.tsx`, `src/store/autosave.ts`, `autosave.test.ts`, `e2e/*.spec.ts`, this spec's Status line |
| 10 | Design groundwork and contracts | 9 | 6 | `package.json`, `package-lock.json`, `src/index.css`, `src/lib/theme.test.ts`, `src/lib/copy.ts`, `src/model/nodeSize.ts` (+ test), `src/model/layout.ts` (+ test), `src/store/graphStore.ts` (+ test), `src/store/uiStore.ts` (+ test), `src/store/lessonStore.ts` (+ test), `src/lessons/*`, `src/components/ui/tooltip.tsx` |
| 11 | Circle nodes and floating edges | 10 | 7 | `src/components/canvas/*`, `src/lib/geometry.ts`, `geometry.test.ts` |
| 12 | Top bar, tool rail and shortcuts | 10 | 7 | `src/components/TopBar.tsx`, `ToolRail.tsx`, `useToolShortcuts.ts`, `SavedIndicator.tsx` |
| 13 | Side panel restyle and tooltips | 10 | 7 | `src/components/SidePanel.tsx`, `NodeEditor.tsx`, `EdgeEditor.tsx`, `ListEditor.tsx`, `InfoTip.tsx`, `RolePicker.tsx`, `e2e/editing.spec.ts` |
| 14 | Welcome slides | 10 | 7 | `src/components/WelcomeDialog.tsx`, `src/lib/welcome.ts`, `welcome.test.ts` |
| 15 | Lesson panel | 10 | 7 | `src/components/LessonPanel.tsx` |
| 16 | Redesign integration and end-to-end tests | 11, 12, 13, 14, 15 | 8 | `src/App.tsx`, `src/main.tsx`, `src/components/Canvas.tsx`, deletes `DagNode.tsx` and `Toolbar.tsx`, `src/model/layout.ts` (+ test), `src/index.css`, `src/store/autosave.ts` (+ test), `e2e/*`, this spec's Status line and Open issues |
| 17 | Light/dark toggle | 16 | 9 | `src/main.tsx`, `src/components/TopBar.tsx`, `e2e/smoke.spec.ts` |
| 18 | Top bar rework and double-click rename | 17 | 10 | `src/model/fileFormat.ts` (+ test), `src/store/graphStore.ts` (+ test), `src/components/TopBar.tsx`, `OpenDialog.tsx`, `CodeDialog.tsx` (replace the two dagitty dialogs), `Canvas.tsx`, `src/index.css`, `IssuesDialog.tsx` (comment), `e2e/*.spec.ts` |
| 19 | Own theme store instead of next-themes | 18 | 11 | `src/store/themeStore.ts` (+ test), `index.html`, `src/main.tsx`, `src/components/TopBar.tsx`, `Canvas.tsx`, `src/components/ui/sonner.tsx`, `package.json`, `package-lock.json` |
| 20 | Save opens the GraphCreator dialog | 19 | 11 | `src/components/TopBar.tsx`, `e2e/files.spec.ts` |
| 21 | Undo and redo | 20 | 12 | `src/store/graphStore.ts` (+ test), `src/components/Canvas.tsx`, `SidePanel.tsx`, `ToolRail.tsx`, `useToolShortcuts.ts`, `src/lib/copy.ts`, `e2e/undo.spec.ts` |
| 22 | Image export | 20 | 12 | `src/lib/imageExport.ts` (+ test), `src/lib/download.ts`, `src/components/ExportDialog.tsx`, `TopBar.tsx` (the Export… button and dialog only), `e2e/export.spec.ts` |
| 23 | Share links | 20 | 12 | `src/lib/shareLink.ts` (+ test), `src/components/SharedGraphDialog.tsx`, `src/main.tsx`, `src/App.tsx`, `TopBar.tsx` (the Share button only), `e2e/share.spec.ts` |
| 24 | Analysis contracts and core | 23 | 13 | `src/model/analysis/*` (types, dsep and index real, the other four as stubs; tests for the real ones), `src/model/__fixtures__/analysis/*`, `scripts/dagitty-reference.R`, `src/store/uiStore.ts` (+ test), `src/store/graphStore.ts` (+ test), `src/components/useAnalysis.ts`, `src/components/canvas/types.ts`, `src/lib/copy.ts` (+ `copy.test.ts`), `src/components/ui/{tabs,switch}.tsx` |
| 25 | Adjustment sets | 24 | 14 | `src/model/analysis/adjustment.ts`, `adjustment.test.ts` |
| 26 | Paths and canvas marking | 24 | 14 | `src/model/analysis/paths.ts`, `paths.test.ts`, `src/components/Canvas.tsx`, `canvas/FloatingEdge.tsx`, `canvas/CircleNode.tsx`, `canvas/canvas.css` |
| 27 | Implied independencies | 24 | 14 | `src/model/analysis/independencies.ts`, `independencies.test.ts` |
| 28 | Instrumental variables | 24 | 14 | `src/model/analysis/instruments.ts`, `instruments.test.ts` |
| 29 | Analysis tab | 24 | 14 | `src/components/SidePanel.tsx`, `src/components/AnalysisPanel.tsx` |
| 30 | Analysis integration and end-to-end tests | 25, 26, 27, 28, 29 | 15 | `e2e/analysis.spec.ts`, fixes in any file of phases 24–29, this spec's Status line and Open issues, `docs/IDEAS.md` |
| 31 | Export contracts | 30 | 16 | `src/model/exchange.ts` (+ test), `src/model/palette.ts` (+ test), `src/model/fileFormat.ts` (+ test), stubs `src/model/{gml,dot,networkx,bnlearn,tetrad,mermaid}.ts`, `src/model/dagitty.ts` (the `opts` parameter only), `src/lib/imageExport.ts` (+ test; signatures and the palette move only), `src/lib/imageScene.ts` (types, `LEGEND_PX`, stub), `src/lib/pdfExport.ts` (`toPdf` real, `sceneToPdf` stub), `src/store/uiStore.ts` (+ test), `src/components/CodeDialog.tsx` (the `COPY` table only), `src/components/ui/checkbox.tsx` |
| 32 | dagitty details | 31 | 17 | `src/model/dagitty.ts`, `dagitty.test.ts` |
| 33 | GML | 31 | 17 | `src/model/gml.ts`, `gml.test.ts` |
| 34 | DOT | 31 | 17 | `src/model/dot.ts`, `dot.test.ts` |
| 35 | networkx JSON | 31 | 17 | `src/model/networkx.ts`, `networkx.test.ts` |
| 36 | bnlearn, Tetrad and Mermaid | 31 | 17 | `src/model/{bnlearn,tetrad,mermaid}.ts` and their tests |
| 37 | Image scene, legend and theme | 31 | 17 | `src/lib/imageScene.ts`, `imageScene.test.ts`, `src/lib/imageExport.ts`, `imageExport.test.ts` |
| 38 | PDF writer | 31 | 17 | `src/lib/pdfExport.ts`, `pdfExport.test.ts` |
| 39 | Export and format dialogs | 31 | 17 | `src/components/TopBar.tsx`, `CodeDialog.tsx`, `ExportDialog.tsx`, `OpenDialog.tsx` |
| 40 | Format integration, real-tool reference and end-to-end tests | 32, 33, 34, 35, 36, 37, 38, 39 | 18 | `scripts/check-formats.py`, `scripts/check-formats.R`, `src/model/__fixtures__/formats/*`, `src/model/formats.reference.test.ts`, `e2e/formats.spec.ts`, `e2e/export.spec.ts`, `e2e/files.spec.ts`, fixes in any file of phases 31–39, this spec's Status line and Open issues, `docs/IDEAS.md` |
| 41 | Lesson engine contracts | 40 | 19 | `src/lessons/types.ts`, `index.ts`, `helpers.ts` (+ test), `tour.ts` (+ test), stubs `src/lessons/{variables,arrows,files,dag-basics,confounding,mediators,colliders,selection,latent,adjustment,testing,instruments,reporting}.ts`, `src/store/lessonEvents.ts` (+ test), `src/store/lessonStore.ts` (+ test), `src/lib/lessonProgress.ts` (+ test), `src/store/uiStore.ts` (+ test), `src/store/graphStore.ts` (+ test; the undo event only), `src/components/LessonPanel.tsx` (the switch to `stepDone` only) |
| 42 | Lesson panel additions | 41 | 20 | `src/components/LessonPanel.tsx` |
| 43 | Canvas pointer | 41 | 20 | `src/components/Canvas.tsx`, `canvas/CircleNode.tsx`, `canvas/types.ts`, `canvas/canvas.css` |
| 44 | Help menu, Lessons dialog and events | 41 | 20 | `src/components/TopBar.tsx`, `LessonsDialog.tsx`, `CodeDialog.tsx`, `ExportDialog.tsx`, `src/App.tsx`, `e2e/welcome.spec.ts`, `e2e/lesson.spec.ts`, `e2e/share.spec.ts`, `e2e/smoke.spec.ts` |
| 45 | App-track lessons | 41 | 20 | `src/lessons/{variables,arrows,files}.ts` and their tests |
| 46 | Causal lessons 5–9 | 41 | 20 | `src/lessons/{dag-basics,confounding,mediators,colliders,selection}.ts` and their tests |
| 47 | Causal lessons 10–14 | 41 | 20 | `src/lessons/{latent,adjustment,testing,instruments,reporting}.ts` and their tests |
| 48 | Lessons integration and end-to-end tests | 42, 43, 44, 45, 46, 47 | 21 | `e2e/lessons.spec.ts`, fixes in any file of phases 41–47, this spec's Status line and Open issues, `docs/LESSONS.md` (corrections only), `docs/IDEAS.md` |
| 49 | Simulation contracts | 48 | 22 | `src/model/schema.ts`, `graph.ts` (+ test), `result.ts`, `simulation.ts` (+ test), `src/store/graphStore.ts` (+ test), `src/store/uiStore.ts` (+ test), `src/lib/copy.ts` (+ `copy.test.ts`), `src/components/canvas/types.ts`, `src/components/SimulationSection.tsx`, `src/components/ui/collapsible.tsx`, `src/components/CodeDialog.tsx` (the notes only), `e2e/*.spec.ts` (note texts only, if a test checks a changed note) |
| 50 | YAML read and write | 49 | 23 | `src/model/yaml.ts`, `yaml.test.ts`, `src/model/schema.ts` (`GraphFileSchema` only), `src/model/__fixtures__/{simulation,yaml11-names}.dag.yaml` |
| 51 | Validation | 49 | 23 | `src/model/validate.ts`, `validate.test.ts` |
| 52 | Node simulation editor | 49 | 23 | `src/components/NodeEditor.tsx`, `SharesEditor.tsx`, `ListEditor.tsx` |
| 53 | Edge simulation editor | 49 | 23 | `src/components/EdgeEditor.tsx`, `SignEditor.tsx`, `IssuesDialog.tsx`, `TopBar.tsx` (the `onSelectEdge` wiring only) |
| 54 | Canvas sign badge | 49 | 23 | `src/components/Canvas.tsx`, `canvas/FloatingEdge.tsx`, `canvas/canvas.css` |
| 55 | Image signs and reader doc | 49 | 23 | `src/lib/imageScene.ts` (+ test), `src/lib/imageExport.ts` (+ test), `src/lib/pdfExport.ts` (+ test), `src/components/ExportDialog.tsx`, `docs/FORMAT.md` |
| 56 | Simulation integration and end-to-end tests | 50, 51, 52, 53, 54, 55 | 24 | `e2e/simulation.spec.ts`, `e2e/export.spec.ts`, `e2e/files.spec.ts`, fixes in any file of phases 49–55, this spec's Status line and Open issues, `docs/IDEAS.md` |
| 57 | Equal circles, preview and lock contracts | 56 | 25 | `src/model/{nodeSize,graph,schema,yaml,layout,exchange,gml,dot,networkx}.ts` and their tests, `src/model/__fixtures__/locked.dag.yaml`, `src/store/{graphStore,uiStore}.ts` and their tests, `src/lib/copy.ts` (+ test), `docs/FORMAT.md`; mechanical `nodeDiameter`/`wrapLabel` replacements in `Canvas.tsx`, `canvas/CircleNode.tsx`, `useToolShortcuts.ts`, `src/lib/{imageScene,imageExport}.ts` and the image snapshots, only as far as the build and tests need |
| 58 | Canvas: equal circles, preview and lock | 57 | 26 | `src/components/Canvas.tsx`, `canvas/CircleNode.tsx`, `canvas/types.ts`, `canvas/canvas.css` |
| 59 | Editors: preview and lock | 57 | 26 | `src/components/NodeEditor.tsx`, `EdgeEditor.tsx`, `RolePicker.tsx`, `ListEditor.tsx`, `SharesEditor.tsx`, `SignEditor.tsx`, `SimulationSection.tsx`, `AnalysisPanel.tsx` |
| 60 | Rail lock toggle and locked top bar | 57 | 26 | `src/components/ToolRail.tsx`, `useToolShortcuts.ts`, `TopBar.tsx` |
| 61 | Images with equal circles | 57 | 26 | `src/lib/imageScene.ts` (+ test), `src/lib/imageExport.ts` (+ test), `src/lib/pdfExport.ts` (+ test), `src/lib/__snapshots__/imageExport/*`, `src/model/nodeSize.ts` and its test (tuned constants only), section 5.7.6 of this spec |
| 62 | Equal circles, preview and lock: integration and end-to-end tests | 58, 59, 60, 61 | 27 | `e2e/graph-lock.spec.ts` (new), additions to `e2e/canvas.spec.ts` and `e2e/files.spec.ts`, fixes in any file of phases 57–61 and in e2e specs that depend on circle sizes, this spec's Status line and Open issues |
| 63 | Per-level sign contracts | 62 | 28 | `src/model/simulation.ts` (+ test), `src/model/validate.ts` (+ test), `src/lib/copy.ts` (+ `copy.test.ts`), `src/model/__fixtures__/simulation.dag.yaml`, `src/model/yaml.test.ts` |
| 64 | Sign editor per level | 63 | 29 | `src/components/SignEditor.tsx` |
| 65 | Per-level signs in the reader doc | 63 | 29 | `docs/FORMAT.md` |
| 66 | Per-level signs: integration and end-to-end tests | 64, 65 | 30 | `e2e/simulation.spec.ts`, `e2e/export.spec.ts` (the badge counts), fixes in any file of phases 63–65, this spec's Status line and Open issues |
| 67 | Display contracts | 66 | 31 | `src/lib/display.ts` (new, + test), `src/index.css`, `src/lib/theme.test.ts`, `src/model/palette.ts` (+ test), `src/store/uiStore.ts` (+ test), `src/components/canvas/types.ts`, `src/lib/copy.ts` (+ test), type-only changes to `src/lib/imageScene.ts` and `src/lib/imageExport.ts` |
| 68 | Display section and Export dialog | 67 | 32 | `src/components/DisplaySection.tsx` (new), `src/components/SidePanel.tsx`, `src/components/ExportDialog.tsx`, `e2e/export.spec.ts` |
| 69 | Canvas display | 67 | 32 | `src/components/Canvas.tsx`, `canvas/FloatingEdge.tsx`, `canvas/CircleNode.tsx`, `canvas/canvas.css`, `e2e/simulation.spec.ts` |
| 70 | Images with display options | 67 | 32 | `src/lib/imageScene.ts` (+ test), `src/lib/imageExport.ts` (+ test), `src/lib/pdfExport.ts` (+ test), `src/lib/__snapshots__/imageExport/*` |
| 71 | Display integration and end-to-end tests | 68, 69, 70 | 33 | `e2e/display.spec.ts` (new), fixes in any file of phases 67–70, this spec's Status line and Open issues, `docs/IDEAS.md` |
| 72 | Technical restyle | 71 | 34 | `src/index.css`, `src/components/ui/*`, `src/components/*.tsx`, `src/components/canvas/canvas.css`, `src/lib/imageScene.ts` (+ test), `src/lib/imageExport.ts` (+ test), `src/lib/__snapshots__/imageExport/*`, `package.json`, this spec, `docs/IDEAS.md` |
| 73 | Sidebar layout | 72 | 35 | `src/App.tsx`, `src/components/Sidebar.tsx`, `GraphHeader.tsx`, `CanvasControls.tsx`, `FileActions.tsx`, `fileActionsContext.ts` (all new), `SavedIndicator.tsx`, `SidePanel.tsx`, `AnalysisPanel.tsx`, `src/store/uiStore.ts`, `src/lib/copy.ts`, `src/lessons/files.ts`, `docs/LESSONS.md`, `e2e/fixtures.ts`, `e2e/smoke.spec.ts`, `e2e/lesson.spec.ts`; `TopBar.tsx` and `ToolRail.tsx` are deleted |
| 75 | Getting started and Lessons buttons | 74 | 35 | `src/components/Sidebar.tsx`, `e2e/lesson.spec.ts`, `lessons.spec.ts`, `share.spec.ts`, `smoke.spec.ts`, `welcome.spec.ts` |
| 79 | Edges, not arrows | 78 | 35 | `src/components/GraphHeader.tsx`, `src/lib/copy.ts`, `src/lessons/*.ts`, `docs/LESSONS.md`, `e2e/editing.spec.ts`, `e2e/lessons.spec.ts` |
| 78 | Free panel widths, side panel snaps shut | 77 | 35 | `src/components/ResizeHandle.tsx`, `SidePanel.tsx`, `Sidebar.tsx`, `LessonPanel.tsx`, `src/App.tsx`, `src/lib/panelSize.ts`, `panelSize.test.ts`, `src/store/uiStore.ts`, `e2e/smoke.spec.ts`, `e2e/lesson.spec.ts` |
| 77 | Resizable lesson panel | 76 | 35 | `src/components/LessonPanel.tsx`, `src/lib/panelSize.ts`, `src/store/uiStore.ts`, `e2e/lesson.spec.ts` |
| 76 | Sidebar resizing during a lesson | 75 | 35 | `src/components/Sidebar.tsx`, `e2e/lesson.spec.ts` |
| 74 | Resizable panels | 73 | 35 | `src/components/ResizeHandle.tsx`, `src/lib/panelSize.ts`, `src/lib/panelSize.test.ts` (all new), `Sidebar.tsx`, `SidePanel.tsx`, `SavedIndicator.tsx`, `GraphHeader.tsx`, `src/App.tsx`, `src/store/uiStore.ts`, `e2e/smoke.spec.ts`, `e2e/lesson.spec.ts` |

Wave 12 has one exception to disjoint ownership: phases 22 and 23 each add one button to `TopBar.tsx`. Phase 22 places Export… directly after the Save split button and phase 23 places Share directly after Export… (or after the Save split button when Export… is not there yet); neither changes anything else in the file. The small conflict is resolved when the second of them lands.

**Lesson contracts (fixed in phase 41, used by phases 42–48).** Wave 20 builds six parts in parallel against: the types and helpers in 5.7.10, the event log, context, picks and progress in 4.8, the `uiStore` additions, and `LESSONS.md`. Phase 41 leaves the app working as before: `LESSONS` holds all 14 lessons, the 13 new ones as stubs with their final `id`, `title`, `summary` and `track`, `sample` returning `emptyGraph()` and one reading step titled "Coming soon". No UI reaches them before phase 44, and phases 45–47 replace them. Phase 41 is the only phase that changes `types.ts`, `index.ts` and `helpers.ts`; a lesson phase that needs a helper writes it in its own lesson file.

**Import and export contracts (fixed in phase 31, used by phases 32–40).** Wave 17 builds eight parts in parallel against these:
- the signatures in 4.11 "PDF, legend and dark theme";
- 4.15 (`exchange.ts`, `fileFormat.ts` and the writer and parser signatures);
- the `uiStore` addition in 5.4;
- the `CodeDialog` `COPY` table.

Phase 31 leaves the app working as before. The stubs for `toGml`, `toDot`, `toNetworkx`, `toBnlearn`, `toTetrad` and `toMermaid` return `''`. `parseGml`, `parseDot` and `parseNetworkx` return the error `<label> files cannot be opened yet.`. `imageScene` and `sceneToPdf` throw `Error('not implemented')`. `toSvg` and `toTikz` accept and ignore the new options. None of these is reachable from the UI until phase 39, and phase 39 lands after the parts it shows. `dagitty.ts`, `imageExport.ts` and `CodeDialog.tsx` are touched by phase 31 and again in wave 17; phase 31 changes only what its row names.

Wave 4 is the wide one: its five phases share no files, and each codes against the contracts fixed in phase 3 (the store API in 4.6, the `yaml.ts`/`dagitty.ts` signatures in 4.1–4.2, the component contracts below). The UI phases 6–8 cannot be seen in the app until phase 9 mounts them, so their behaviour is tested end to end in phase 9.

**Component contracts (fixed here, used by phases 6–9).** Each component is a named export with no props that reads and writes the store through `useGraphStore`:

- `Canvas()` in `src/components/Canvas.tsx`, `SidePanel()` in `SidePanel.tsx`, `Toolbar()` in `Toolbar.tsx`.
- `App` (phase 9) renders, inside one `<ReactFlowProvider>` from `@xyflow/react`: `<Toolbar />` on top, then `<Canvas />` and `<SidePanel />` side by side, plus `<Toaster />` from `@/components/ui/sonner`. Because of the shared provider, `Toolbar` may call `useReactFlow()` (for `screenToFlowPosition` and `fitView`), and `Canvas` keeps the `ReactFlow` element itself.
- Toasts are raised with `toast()` from `sonner`.
- Selecting from outside the canvas (e.g. IssuesDialog) goes through the store's `select` action; `Canvas` reflects `selection` in React Flow's `selected` flags.
- Fitting the view after Open, Import and Auto-layout is done by `Toolbar` with `fitView()`.

**Redesign contracts (fixed here, used by phases 10–16).** Waves 6–8 rebuild the look in the same way as waves 3–5. Phase 10 fixes the tokens, stores, texts and lesson types. Wave 7 builds the new parts in parallel, and all but phase 13 build them as new files the app does not mount yet, so the existing e2e tests keep passing on every commit. Phase 16 switches everything on and updates the e2e tests.

- New components are named exports with no props that read and write the stores: `TopBar()`, `ToolRail()`, `SavedIndicator()`, `WelcomeDialog()`, `LessonPanel()`, plus the hook `useToolShortcuts(): void`. `CircleNode` and `FloatingEdge` are React Flow node and edge components; `src/components/canvas/types.ts` exports `nodeTypes = { circle: CircleNode }`, `edgeTypes = { floating: FloatingEdge }`, `CircleConnectionLine`, and the data types `CircleNodeData = { name: string; role: Role; untyped: boolean; connectSource: boolean }` and `FloatingEdgeData = { evidenceCount: number }`.
- `App` (phase 16) renders, inside `<ReactFlowProvider>`: `<TopBar />` on top; below it, side by side, `<ToolRail />`, `<LessonPanel />` (renders nothing without a lesson), `<main aria-label="Canvas"><Canvas /><SavedIndicator /></main>` and `<SidePanel />`; plus `<WelcomeDialog />` and `<Toaster />`. `App` calls `useToolShortcuts()`. `main.tsx` calls `applyTheme(useThemeStore.getState().theme)` before the first render, and `index.html` applies a stored dark theme before the page paints (4.9, phase 19; phase 17 used `next-themes`' `ThemeProvider`).
- Fitting the view after Open, Import, Auto-layout and the L and F shortcuts is done by the top bar and the rail with `fitView({ duration: 300 })` in `requestAnimationFrame`.
- **As built in wave 7 (binding for phase 16):**
  - `useToolShortcuts()` uses no React Flow hooks, because `App`'s own body sits outside `<ReactFlowProvider>`. `useToolShortcuts.ts` also exports `useCanvasActions()` (fit view, zoom in and out, auto-layout, add a node at the view centre), which must be called inside the provider. `TopBar` and `ToolRail` call it and register their actions in module scope; the L, F, + and − shortcuts run the registered actions, so they work once `TopBar` or `ToolRail` is mounted. V, N, C and Escape work regardless.
  - `SavedIndicator` is positioned `absolute right-3 bottom-3`, so `<main aria-label="Canvas">` must be `relative`.
  - `Canvas.tsx` imports `src/components/canvas/canvas.css` and gives each node `width = height = nodeDiameter(name)`; floating edges need measured nodes. `connectionMode` stays at React Flow's default (strict). `types.ts` also exports `CircleFlowNode` and `FloatingFlowEdge` for typing `<ReactFlow>`.
  - A circle's accessible name `"<name>, <Role label>"` and its `data-role` sit on the inner circle element (`role="img"`), not on the React Flow node wrapper; the untyped dot is its own `role="img"` named "No variable type". The evidence chip selects its edge through the store's `select`.
  - The top bar's open button is labelled "Open…" (v1: "Open"); the hidden file input keeps `aria-label="Open file"`.
  - `TopBar`, `ToolRail` and `InfoTip` each bring their own `TooltipProvider`. A tooltip opened by keyboard focus stays open until focus moves away; e2e tests close it (blur, or move the pointer away in steps) before going on.

### Wave 1: Tooling [x]

Phases: 1. Parallel: single phase. Integration check after the wave: all checks.

#### Phase 1: Tooling, CI and app shell [x] (e46eb88)

- **Goal:** all dependencies, scripts, tests and CI are in place, and the Vite demo is replaced by an empty GraphCreator shell (toolbar, canvas area, side panel placeholders).
- **Depends on:** none.
- **Owns files:**
  - `package.json`, `package-lock.json`: dependencies `@xyflow/react`, `zustand`, `zod`, `yaml`, `@dagrejs/dagre`, `tailwindcss`, `@tailwindcss/vite`, plus whatever `shadcn init` adds; dev dependencies `vitest`, `@playwright/test`, `prettier`; scripts from section 6.
  - `vite.config.ts`: Tailwind plugin, `@` alias, Vitest `test` block.
  - `tsconfig.json`, `tsconfig.app.json`: `@/*` path alias.
  - `components.json`, `src/lib/utils.ts`, `src/components/ui/*`: from `npx shadcn@latest init` (Vite path), plus `button`, `input`, `select`, `textarea`, `dialog`, `dropdown-menu`, `sonner`.
  - `src/index.css`: Tailwind import and shadcn tokens; role colour variables (placeholders are fine, finalised in phase 6).
  - `src/App.tsx`: layout skeleton per 5.1 with placeholder text; delete `src/App.css`, `src/assets/*`, `public/icons.svg`.
  - `src/model/result.ts`: the `Issue` and `Result` types (3.3) and a trivial `src/model/result.test.ts`, so Vitest has a test.
  - `playwright.config.ts`, `e2e/smoke.spec.ts`.
  - `.github/workflows/ci.yml`, `.nvmrc`, `.prettierrc` (`{ "singleQuote": true, "semi": false }`, matching the scaffold), `.prettierignore` (`dist`, `node_modules`, `package-lock.json`).
  - `.claude/settings.json`: Stop hook (section 6).
  - `LICENSE`, `README.md` (short: what it is, `npm install`, `npm run dev`, link to docs/SPEC.md), `CLAUDE.md` (Commands section with every script).
- **Contracts used:** none.
- **Work:** follow section 6. Install Tailwind v4 and shadcn/ui per the shadcn Vite guide; look up current docs (shadcn, Tailwind v4, React Flow 12, Zod 4) rather than relying on memory, since their APIs changed recently.
- **Tests:** `e2e/smoke.spec.ts` (page title is `GraphCreator`, toolbar and side panel render, no console errors); `src/model/result.test.ts`.
- **Done when:** all checks and `npm run build` pass locally; CI is green on the pushed commit; the app shows the empty shell.
- **Out of scope:** any model logic, canvas behaviour, deployment.

### Wave 2: Model core [x]

Phases: 2. Parallel: single phase. Integration check after the wave: all checks.

#### Phase 2: Model core [x] (3b115a1)

- **Goal:** the in-memory graph, its operations, cycle detection and validation exist as pure, tested TypeScript.
- **Depends on:** phase 1.
- **Owns files:** `src/model/schema.ts` (constants from 3.1 only; the Zod schema comes in phase 4), `src/model/graph.ts`, `src/model/cycle.ts`, `src/model/validate.ts`, with `graph.test.ts`, `cycle.test.ts`, `validate.test.ts`.
- **Contracts used:** `Issue`, `Result` (3.3).
- **Work:** implement 3.1, 3.2, 4.3 and 4.4 exactly as specified, including the user-facing messages.
- **Tests:** see section 9.
- **Done when:** `npm test` passes; `src/model` has no imports from `react`, `zustand` or `@xyflow/react` (`grep -rE "from '(react|zustand|@xyflow)" src/model` is empty).
- **Out of scope:** file formats, layout, UI.

### Wave 3: Layout, store and contracts [x]

Phases: 3. Parallel: single phase. Integration check after the wave: all checks.

#### Phase 3: Layout, store and contracts [x] (8f92ec0)

- **Goal:** auto-layout works, the Zustand store with all actions exists, and every interface wave 4 codes against is fixed: the final `yaml.ts` and `dagitty.ts` signatures as stubs, `Issue.nodeId`, and the extra shadcn components.
- **Depends on:** phase 2.
- **Owns files:** `src/model/layout.ts`, `src/model/layout.test.ts`, `src/model/yaml.ts` (stub), `src/model/dagitty.ts` (stub), `src/model/result.ts`, `src/model/validate.ts`, `src/model/validate.test.ts`, `src/store/graphStore.ts`, `src/store/graphStore.test.ts`, `src/components/ui/label.tsx`, `src/components/ui/badge.tsx` (via `npx shadcn@latest add label badge`).
- **Contracts used:** sections 3.1–3.3, 4.3, 4.4 (phase 2).
- **Work:**
  - `layout.ts`: implement 4.5 fully.
  - `yaml.ts`: export `parseYaml(text: string): Result<Graph>`, `toYaml(graph: Graph): string` and `fileSlug(name?: string): string` with JSDoc from 4.1; bodies `throw new Error('Not implemented yet (spec phase 4).')`.
  - `dagitty.ts`: export `DAGITTY_PX_PER_UNIT = 100`, `parseDagitty(text: string): Result<Graph>`, `toDagitty(graph: Graph): string`, `toDagittyIds(nodes: GNode[]): Map<string, string>` with JSDoc from 4.2; bodies throw `Not implemented yet (spec phase 5).`
  - `result.ts`: add `nodeId?: string` to `Issue` (3.3). `validate.ts`: set `nodeId` on every node-specific warning (no type, too few levels, duplicate levels); extend `validate.test.ts` to check it.
  - `graphStore.ts`: implement 4.6.
- **Tests:** `layout.test.ts` and `graphStore.test.ts` (section 9); the `nodeId` checks in `validate.test.ts`.
- **Done when:** all checks pass; `src/model` still has no React/Zustand/React Flow imports; importing `yaml.ts` and `dagitty.ts` works and their functions throw the stated message.
- **Out of scope:** YAML and dagitty logic (phases 4, 5), UI components (6–8), autosave and App wiring (9).

### Wave 4: Formats and UI parts [x]

Phases: 4, 5, 6, 7, 8. Parallel: yes (five sub agents; no shared files). Integration check after the wave: all checks (the app still shows the phase 1 shell; nothing is mounted until phase 9).

#### Phase 4: YAML format [x] (9e8e9e5)

- **Goal:** GraphCreator files can be read and written with full validation.
- **Depends on:** phase 3.
- **Owns files:** `src/model/schema.ts` (add `GraphFileSchema`, `GraphFile`), `src/model/yaml.ts` (replace the stub), `src/model/yaml.test.ts`, fixtures `src/model/__fixtures__/smoking.dag.yaml` (the example in 4.1), `minimal.dag.yaml`, and invalid fixtures `bad-schema.dag.yaml`, `cycle.dag.yaml`, `bad-refs.dag.yaml`, `unknown-key.dag.yaml`, `levels-on-continuous.dag.yaml`.
- **Contracts used:** `Graph`, graph operations (4.3), `validateGraph` (4.4), `autoLayout` (4.5), the `yaml.ts` signatures from phase 3.
- **Work:** implement 4.1 (`parseYaml`, `toYaml`, `fileSlug`) with the signatures fixed in phase 3.
- **Tests:** `yaml.test.ts` (section 9).
- **Done when:** all checks pass, including the canonical round trip `toYaml(parseYaml(smoking)) === smoking`.
- **Out of scope:** dagitty, UI, autosave.

#### Phase 5: dagitty import and export [x] (057be80)

- **Goal:** dagitty text can be imported and exported per 4.2.
- **Depends on:** phase 3.
- **Owns files:** `src/model/dagitty.ts` (replace the stub), `src/model/dagitty.test.ts`, fixtures `src/model/__fixtures__/*.dagitty.txt`: `confounding.dagitty.txt`, `m-bias.dagitty.txt`, `quoted-names.dagitty.txt` (quoted ids and `label`), `groups-and-chains.dagitty.txt`, `no-positions.dagitty.txt`, `bidirected.dagitty.txt` (must be rejected), `pdag.dagitty.txt` (rejected), `two-roles.dagitty.txt` (rejected).
- **Contracts used:** `Graph`, graph operations (4.3), `findCycle`, `validateGraph`, `autoLayout`, the `dagitty.ts` signatures from phase 3.
- **Work:** implement the tokenizer, parser, `toDagitty` and `toDagittyIds` from 4.2. Fixtures should be real dagitty output where possible (copy from dagitty.net examples, which are freely usable as data). Check the direction of dagitty's y axis against one of them and report it (the spec's Open issues entry is updated when the wave lands).
- **Tests:** `dagitty.test.ts` (section 9).
- **Done when:** all checks pass; every rejected construct produces the specified line-numbered message.
- **Out of scope:** UI dialogs (phase 8), bidirected support.

#### Phase 6: Canvas and node look [x] (07d2207)

- **Goal:** the `Canvas` component shows the store's graph with React Flow and supports adding, connecting, selecting, moving and deleting nodes and edges, with invalid connections refused and explained.
- **Depends on:** phase 3.
- **Owns files:** `src/components/Canvas.tsx`, `src/components/DagNode.tsx`, `src/index.css` (final role colour variables).
- **Contracts used:** the store API (4.6), `canAddEdge` (4.3), `NODE_WIDTH`/`NODE_HEIGHT` (4.5), the component contracts above.
- **Work:** implement 5.2: derive React Flow nodes and edges from `graph` and `selection`; register `DagNode` as the node type; double-click on the pane calls `addNodeAt` with `screenToFlowPosition` (zoom-on-double-click off); `isValidConnection` uses `canAddEdge`; on connect call `connect`; when a drag is released over an invalid target, `toast()` the `EdgeCheck` message; Delete/Backspace (outside text fields) calls `removeSelection`; drag stop calls `moveNode`; selection changes call `select`. Role colours as CSS variables with AA contrast, badge letters, dashed latent border, `⚠` for untyped nodes.
- **Tests:** none of its own (no component test setup); covered by `e2e/canvas.spec.ts` in phase 9.
- **Done when:** all checks pass; `Canvas` and `DagNode` follow the component contracts.
- **Out of scope:** mounting in `App` (phase 9), side panel, toolbar.

#### Phase 7: Side panel editors [x] (028e972)

- **Goal:** the `SidePanel` component edits the selected node or edge per 5.3.
- **Depends on:** phase 3.
- **Owns files:** `src/components/SidePanel.tsx`, `NodeEditor.tsx`, `EdgeEditor.tsx`, `ListEditor.tsx`.
- **Contracts used:** the store API (4.6), `renameNode` errors (4.3), `ROLES`, `NODE_TYPES`, `isLeveledType`, `isQuantitative` (3.1), the component contracts above.
- **Work:** implement 5.3 and the side-panel part of 5.1 (help text when nothing is selected). NodeEditor focuses and selects its name field when the store's `focusNameOf` equals the node's id, then calls `clearFocusName()`. Rename errors from `renameNode` are shown under the field.
- **Tests:** none of its own; covered by `e2e/editing.spec.ts` in phase 9.
- **Done when:** all checks pass; `SidePanel` follows the component contracts.
- **Out of scope:** mounting in `App`, canvas, toolbar.

#### Phase 8: Toolbar and dialogs [x] (5bcd8dd)

- **Goal:** the `Toolbar` component with graph name, New, Open, Save, the dagitty menu, Add node, Auto-layout and the warning badge, plus its dialogs.
- **Depends on:** phase 3.
- **Owns files:** `src/components/Toolbar.tsx`, `IssuesDialog.tsx`, `DagittyImportDialog.tsx`, `DagittyExportDialog.tsx`, `src/lib/download.ts` (`downloadText(filename: string, text: string, mime: string): void`).
- **Contracts used:** the store API (4.6), `parseYaml`, `toYaml`, `fileSlug` (4.1), `parseDagitty`, `toDagitty` (4.2), `validateGraph` and `Issue.nodeId` (3.3, 4.4), the component contracts above. Until wave 4 lands, the yaml/dagitty functions are stubs: code against their signatures only.
- **Work:** implement the toolbar part of 5.1 and all of 5.4. The warning badge counts `validateGraph(graph).warnings`; clicking a warning in IssuesDialog calls `select({ kind: 'node', id: issue.nodeId })` when `nodeId` is set. Add node places the node at the viewport centre via `screenToFlowPosition`. Open, Import and Auto-layout end with `fitView()`.
- **Tests:** none of its own; covered by `e2e/files.spec.ts` and `e2e/editing.spec.ts` in phase 9.
- **Done when:** all checks pass; `Toolbar` follows the component contracts.
- **Out of scope:** mounting in `App`, canvas, side panel.

### Wave 5: Integration [x]

Phases: 9. Parallel: single phase. Integration check after the wave: all checks and a manual run-through of every 5.x behaviour in the browser.

#### Phase 9: Integration, autosave and end-to-end tests [x] (8daf610)

- **Goal:** v1 is feature-complete: the parts from wave 4 are mounted, the graph autosaves, and the end-to-end tests cover the main flows.
- **Depends on:** phases 4, 5, 6, 7, 8.
- **Owns files:** `src/App.tsx`, `src/main.tsx`, `src/store/autosave.ts`, `src/store/autosave.test.ts`, `e2e/smoke.spec.ts`, `e2e/canvas.spec.ts`, `e2e/editing.spec.ts`, `e2e/files.spec.ts`, the Status line and Open issues of this spec.
- **Contracts used:** everything above.
- **Work:**
  - `App.tsx`: replace the shell with the layout of the component contracts.
  - `autosave.ts`: `startAutosave(storage: Pick<Storage, 'getItem' | 'setItem'> | null): () => void` implements 5.5 (restore on start, debounced 500 ms writes via a store subscription, try/catch everywhere, the restore-failure toast); returns an unsubscribe function. `main.tsx` calls it with `window.localStorage` (guarded by try/catch, `null` if unavailable).
  - Fix integration breakages between the wave 4 parts here.
- **Tests:** `autosave.test.ts` and the e2e specs (section 9).
- **Done when:** all checks pass and CI is green; a manual run-through of every 5.x behaviour in the browser works; the Status line says v1 is implemented.
- **Out of scope:** everything in IDEAS.md.

### Wave 6: Design groundwork [x]

Phases: 10. Parallel: single phase. Integration check after the wave: all checks. The app still shows the v1 layout, now in IBM Plex and the teal tokens.

#### Phase 10: Design groundwork and contracts [x] (d44403a)

- **Goal:** the Calm teal tokens, fonts, texts, node sizing, UI store, lesson store and tour lesson exist, together with the shadcn tooltip, so that wave 7 can build every new part in parallel against them.
- **Depends on:** phase 9.
- **Owns files:** `package.json`, `package-lock.json`, `src/index.css`, `src/lib/theme.test.ts`, `src/lib/copy.ts`, `src/model/nodeSize.ts`, `nodeSize.test.ts`, `src/model/layout.ts`, `layout.test.ts`, `src/store/graphStore.ts`, `graphStore.test.ts`, `src/store/uiStore.ts`, `uiStore.test.ts`, `src/store/lessonStore.ts`, `lessonStore.test.ts`, `src/lessons/types.ts`, `tour.ts`, `index.ts`, `tour.test.ts`, `src/components/ui/tooltip.tsx`.
- **Contracts used:** 3.1–3.3, 4.3, 4.5, 4.6; `defaultNodeName`, `emptyGraph`.
- **Work:**
  - **Fonts:** `npm install @fontsource/ibm-plex-sans @fontsource/ibm-plex-mono` and `npm uninstall @fontsource-variable/geist`.
  - **`index.css`:**
    - import Plex Sans 400/500/600 and Plex Mono 400/500;
    - set `--font-sans`, `--font-heading` and `--font-mono` in `@theme inline`, and map the new variables there too (`--color-canvas`, `--color-edge`, the warning and error colours, the role colours);
    - replace the neutral `:root` and `.dark` values with 5.7.2, and add the extra, status and role variables in both blocks.
    - Keep v1's `--role-<role>` variables and the React Flow rules until phase 16, because the live v1 `DagNode` still uses them.
    - Add `@media (prefers-reduced-motion: reduce)` that sets transition and animation durations to 0.
  - **`theme.test.ts`:** read `src/index.css` with `node:fs`, parse the `:root` and `.dark` custom properties (hex values only; skip `rgb()` and `var()`), and assert the ratios for every pair named in 5.7.2: text on background, surface and canvas; primary-foreground on primary; accent-foreground on accent; warning and error foreground on their backgrounds; role text on role fill; role line, `--edge` and `--primary` against `--canvas`. If a dark value fails, change it and record the new value in 5.7.2.
  - **`copy.ts`:** the exports and exact texts of 5.7.8.
  - **`nodeSize.ts`:** 5.7.6. **`layout.ts`:** the redesign paragraph of 4.5. **`graphStore.ts`:** `renameNode` keeps the centre (4.6).
  - **`uiStore.ts`:** 4.7. **`lessonStore.ts`:** 4.8.
  - **`src/lessons/`:** the types, `tourLesson`, `LESSONS` and `findLesson` from 5.7.10.
  - **Tooltip:** `npx shadcn@latest add tooltip`.
- **Tests:** `theme.test.ts`, `nodeSize.test.ts`, `uiStore.test.ts`, `lessonStore.test.ts`, `tour.test.ts`, plus the additions to `layout.test.ts` and `graphStore.test.ts` (section 9).
- **Done when:** all checks pass, including the existing e2e suite (the v1 UI is unchanged apart from fonts and colours); `src/model` still has no React, Zustand or React Flow imports.
- **Out of scope:** any new component (wave 7), mounting anything, `Canvas.tsx`, removing `NODE_WIDTH`/`NODE_HEIGHT` (phase 16).

### Wave 7: New parts [x]

Phases: 11, 12, 13, 14, 15. Parallel: yes (five sub agents; no shared files). Integration check after the wave: all checks. Phases 11, 12, 14 and 15 add unmounted files; phase 13 restyles the live side panel and keeps the e2e suite green.

#### Phase 11: Circle nodes and floating edges [x] (f1b8af2)

- **Goal:** the circle node, the floating edge and the connection line exist as React Flow components, ready for `Canvas` to register.
- **Depends on:** phase 10.
- **Owns files:** `src/components/canvas/CircleNode.tsx`, `FloatingEdge.tsx`, `types.ts`, `canvas.css`, `src/lib/geometry.ts`, `src/lib/geometry.test.ts`.
- **Contracts used:** `wrapLabel` and `nodeDiameter` (5.7.6), `ROLE_LABELS` (5.7.8), the tokens (5.7.2), `useUiStore` (4.7), the redesign contracts above.
- **Work:**
  - **`geometry.ts`:** `export interface Circle { cx: number; cy: number; r: number }` and `export function edgeEndpoints(source: Circle, target: Circle, gap = 2): { sx: number; sy: number; tx: number; ty: number } | null`. With `u` the unit vector from the source centre to the target centre, the start is `source centre + r_s·u` and the end is `target centre − (r_t + gap)·u`. Return `null` when the centres coincide.
  - **`CircleNode`:** renders 5.2 "Node look" and the circle rows of 5.7.7. It has two handles in the React Flow "easy connect" pattern:
    - a source handle styled as a ring that covers the rim, from 0 to 7 px outside the outline;
    - a target handle covering the whole circle with `isConnectableStart={false}`, which takes pointer events only while `useConnection().inProgress` is true.
    - Valid and invalid drop rings come from React Flow's `connectingto` and `valid` handle classes, styled in `canvas.css`.
    - `data.connectSource` keeps the hover rim visible.
  - **`FloatingEdge`:** reads both nodes with `useInternalNode` and gets centres and radii from `internals.positionAbsolute` and `measured`. It draws a straight `BaseEdge` from `edgeEndpoints` with a closed arrow marker coloured by state, plus the evidence chip (5.2, 5.7.7) through `EdgeLabelRenderer` when `data.evidenceCount > 0`.
  - **`CircleConnectionLine`:** the dashed teal line from 5.7.7.
  - **`types.ts`:** the exports listed in the redesign contracts.
- **Tests:** `geometry.test.ts` (section 9). The components are covered by e2e in phase 16.
- **Done when:** all checks pass; the components type-check against `@xyflow/react` 12 and nothing mounts them yet.
- **Out of scope:** `Canvas.tsx` (phase 16), tools and shortcuts (phase 12).

#### Phase 12: Top bar, tool rail and shortcuts [x] (286409e)

- **Goal:** `TopBar`, `ToolRail`, `useToolShortcuts` and `SavedIndicator` exist per 5.1, 5.2 and 5.4, unmounted.
- **Depends on:** phase 10.
- **Owns files:** `src/components/TopBar.tsx`, `ToolRail.tsx`, `useToolShortcuts.ts`, `SavedIndicator.tsx`.
- **Contracts used:** the store APIs (4.6–4.8), `parseYaml`, `toYaml`, `fileSlug`, `parseDagitty`, `toDagitty`, `validateGraph`, `defaultNodeName`, `nodeDiameter`, the existing dialogs (`IssuesDialog`, `DagittyImportDialog`, `DagittyExportDialog`) and `downloadText`, the tooltip component, the redesign contracts above.
- **Work:**
  - **`TopBar`:** port the file behaviour of `Toolbar.tsx`, which stays read-only and is deleted in phase 16: New, Open…, Save, the dagitty menu, the issues badge, and the toasts and confirmations of 5.4 and 5.6. Use the new look (5.1, 5.7.4), add Lessons (`openWelcome()`), and disable New, Open… and Import… during a lesson (5.4).
  - **`ToolRail`:** 5.1 and 5.2. Add node with the add tool already active places a node centred on the viewport centre. Auto-layout calls `layout()` and then fits the view.
  - **`useToolShortcuts`:** one `keydown` listener on `window` implementing 5.2 "Shortcuts". It ignores events with Ctrl, Meta or Alt, events whose target is an input, textarea, select or contenteditable, and events while a `[role="dialog"]` is open.
  - **`SavedIndicator`:** 5.2.
- **Tests:** none of their own; covered by e2e in phase 16.
- **Done when:** all checks pass; nothing mounts the new components yet.
- **Out of scope:** `Canvas.tsx` click handling for the add and connect tools (phase 16), deleting `Toolbar.tsx`.

#### Phase 13: Side panel restyle and tooltips [x] (215285e)

- **Goal:** the live side panel has the new look, the role picker, labels instead of raw values, info tooltips and the cheat sheet.
- **Depends on:** phase 10.
- **Owns files:** `src/components/SidePanel.tsx`, `NodeEditor.tsx`, `EdgeEditor.tsx`, `ListEditor.tsx`, `InfoTip.tsx`, `RolePicker.tsx`, `e2e/editing.spec.ts`.
- **Contracts used:** the store API (4.6), `src/lib/copy.ts` (5.7.8), the tokens, the tooltip component.
- **Work:**
  - Implement 5.3 and the side-panel part of 5.1.
  - Header label "NODE" or "EDGE" (5.7.3 label style); `PANEL_HELP` when nothing is selected; `RolePicker` with swatches (`--role-<role>-fill` and `-line`) and descriptions.
  - `InfoTip({ label, text })` renders the info button and tooltip. It must work without an app-level `TooltipProvider`.
  - Keep every existing accessible name ("Name", "Level N", "Move level N up", "Add level", "Delete node", …) and the text "Nothing selected.", which e2e files this phase does not own check.
  - Give each role and type option an accessible name equal to its label alone, with the description `aria-describedby`, so that `getByRole('option', { name: 'Exposure', exact: true })` matches.
  - Update `e2e/editing.spec.ts` for the new option labels ("Exposure", "Ordinal", "Quantitative") and the help text. Leave its checks on the v1 node badges alone: `DagNode` is still live until phase 16.
- **Tests:** the updated `e2e/editing.spec.ts`.
- **Done when:** all checks pass, including the whole e2e suite.
- **Out of scope:** canvas, top bar, other e2e files.

#### Phase 14: Welcome slides [x] (67588bb)

- **Goal:** `WelcomeDialog` and the first-visit flag exist per 5.7.9, unmounted.
- **Depends on:** phase 10.
- **Owns files:** `src/components/WelcomeDialog.tsx`, `src/lib/welcome.ts`, `src/lib/welcome.test.ts`.
- **Contracts used:** `useUiStore` (4.7), `useLessonStore` (4.8), the `dialog` component, the tokens.
- **Work:**
  - **`welcome.ts`:**
    - `export const WELCOMED_KEY = 'graphcreator:welcomed'`;
    - `export function safeLocalStorage(): Storage | null`;
    - `export function hasBeenWelcomed(storage: Pick<Storage, 'getItem'> | null): boolean`: false when storage is null or throws;
    - `export function markWelcomed(storage: Pick<Storage, 'setItem'> | null): void`: ignores errors.
  - **`WelcomeDialog`:** 5.7.9. Every way of closing calls `markWelcomed(safeLocalStorage())` and `closeWelcome()`. "Take the tour" also calls `useLessonStore.getState().start('tour')`.
- **Tests:** `welcome.test.ts` (section 9).
- **Done when:** all checks pass; nothing mounts the dialog yet.
- **Out of scope:** opening the dialog on start-up (phase 16).

#### Phase 15: Lesson panel [x] (a9865c8)

- **Goal:** `LessonPanel` exists per 5.7.10, unmounted.
- **Depends on:** phase 10.
- **Owns files:** `src/components/LessonPanel.tsx`.
- **Contracts used:** `useLessonStore`, `findLesson` (4.8, 5.7.10), `useGraphStore` (4.6), the tokens.
- **Work:** render nothing when `active` is null. Otherwise render the panel from 5.7.10. Read `graph` from the store so that "done" updates as the user edits, and call `next`, `back` and `exit`. The panel is `<aside aria-label="Lesson">`.
- **Tests:** none of its own; covered by `e2e/lesson.spec.ts` in phase 16.
- **Done when:** all checks pass; nothing mounts the panel yet.
- **Out of scope:** pausing autosave (phase 16).

### Wave 8: Redesign integration [x]

Phases: 16. Parallel: single phase. Integration check after the wave: all checks, plus a manual run-through in the browser of 5.1–5.4 and 5.7 in both light and dark.

#### Phase 16: Redesign integration and end-to-end tests [x] (7ce75fe)

- **Goal:** the app runs the Calm teal design: the new layout, circles and floating edges, tools, welcome slides, lessons and dark theme. The v1 parts are gone and the e2e suite covers the new flows.
- **Depends on:** phases 11, 12, 13, 14, 15.
- **Owns files:** `src/App.tsx`, `src/main.tsx`, `src/components/Canvas.tsx`, `src/components/DagNode.tsx` (delete), `src/components/Toolbar.tsx` (delete), `src/model/layout.ts`, `layout.test.ts`, `src/index.css`, `src/store/autosave.ts`, `autosave.test.ts`, everything in `e2e/`, this spec's Status line and Open issues.
- **Contracts used:** everything above.
- **Work:**
  - **`App.tsx`, `main.tsx`:** the layout and providers in the redesign contracts. `main.tsx` calls `openWelcome()` before the first render when `hasBeenWelcomed(safeLocalStorage())` is false.
  - **`Canvas.tsx`:**
    - node type `circle` with `CircleNodeData` and `width = height = nodeDiameter(name)`; edge type `floating` with `evidenceCount`; `connectionLineComponent={CircleConnectionLine}`;
    - double-click and the add tool centre the new node on the pointer;
    - in connect mode, node clicks call `pickConnectSource`, then `connect` (with the toast on failure), and a pane click clears the picked source;
    - `colorMode` from `useTheme().resolvedTheme`; the canvas background is `var(--canvas)`; remove `<Background />` and `<Controls />`; edge colours come from the tokens.
  - **Cleanup:** delete `DagNode.tsx` and `Toolbar.tsx`. Remove `NODE_WIDTH`/`NODE_HEIGHT` from `layout.ts` (and its test if it uses them). Remove v1's `--role-<role>` variables and React Flow handle rules from `index.css`.
  - **`autosave.ts`:**
    - set `useUiStore`'s `autosave` status: `blocked` when storage is null or a write throws, `paused` while `useLessonStore` has an active lesson, otherwise `on`;
    - the debounced write checks for an active lesson when it fires and skips the write if there is one;
    - when a lesson starts, write any pending user graph at once, before the practice graph is loaded (`lessonStore.start` sets `active` before `replaceGraph`).
  - **e2e:**
    - add `e2e/fixtures.ts` with a `test` that sets `graphcreator:welcomed` through `page.addInitScript` and make every existing spec import it;
    - update the selectors: rim drag for connecting, Add node and Auto-layout in the "Canvas tools" toolbar, role through `data-role`;
    - add `e2e/welcome.spec.ts` and `e2e/lesson.spec.ts`, and extend `canvas.spec.ts` and `smoke.spec.ts` (section 9).
  - **Spec:** update the Status line and Open issues.
- **Tests:** `autosave.test.ts` additions and the e2e specs (section 9).
- **Done when:** all checks pass and CI is green; the manual run-through works in light and dark; `DagNode.tsx`, `Toolbar.tsx`, `NODE_WIDTH` and `NODE_HEIGHT` no longer exist; the Status line says the redesign is implemented.
- **Out of scope:** the six real lessons and the other lesson features in IDEAS.md, a theme toggle, rewording the raw-exception messages (Open issues).

### Wave 9: Theme toggle [x]

Phases: 17. Parallel: single phase. Check after the wave: all checks, and a manual run in the browser with the system set to dark (the app starts light, the toggle switches and the choice survives a reload).

#### Phase 17: Light/dark toggle [x] (8643c84)

- **Goal:** the user switches between the light and dark theme from the top bar; light is the default.
- **Depends on:** phase 16.
- **Owns files:** `src/main.tsx`, `src/components/TopBar.tsx`, `e2e/smoke.spec.ts`, this spec.
- **Work:**
  - **`main.tsx`:** the `ThemeProvider` props in the component contracts (`defaultTheme="light"`, `enableSystem={false}`, `storageKey="graphcreator:theme"`, `disableTransitionOnChange`).
  - **`TopBar.tsx`:** a `ThemeToggle` after Lessons as described in 5.1: ghost icon button, `useTheme()`, `setTheme(isDark ? 'light' : 'dark')`.
  - **`smoke.spec.ts`:** replace the "follows the system setting" test (section 9).
- **Tests:** `e2e/smoke.spec.ts` (section 9).
- **Done when:** all checks pass; with the system set to dark the app starts light; the toggle switches the canvas, panels, dialogs and toasts; the choice survives a reload.
- **Out of scope:** a "follow the system" option.

### Wave 10: Top bar and renaming [x]

Phases: 18. Parallel: single phase. Check after the wave: all checks, and a manual run in the browser of Help, Open (paste and file, both formats, an error), Save and both Save as… dialogs, and double-click renaming.

#### Phase 18: Top bar rework and double-click rename [x] (294c057)

- **Goal:** Lessons is called Help; the dagitty menu is gone: Open… takes pasted text or a file in either format, and Save gets a Save as… menu with GraphCreator and DAGitty code dialogs; double-clicking a node opens its name for renaming.
- **Depends on:** phase 17.
- **Owns files:** see the task graph row.
- **Work:**
  - **`fileFormat.ts`:** `detectFormat` and `parseGraphText` (4.2).
  - **`graphStore.ts`:** `focusName` (4.6).
  - **`OpenDialog.tsx`, `CodeDialog.tsx`:** replace `DagittyImportDialog.tsx` and `DagittyExportDialog.tsx` (renamed with git), as in 5.4.
  - **`TopBar.tsx`:** 5.1 and 5.4: the Open dialog with `confirmReplace('Open', …)`, the Save split button, Help; remove the dagitty menu and the hidden file input.
  - **`Canvas.tsx`:** `onNodeDoubleClick` → `focusName` when the tool is Select (5.2); hide the React Flow attribution (decisions table). `index.css`: drop the attribution styles.
  - **e2e:** update selectors (Help, Save as…, Open dialog) and add the tests in section 9.
- **Tests:** `fileFormat.test.ts`, the `graphStore.test.ts` addition and the e2e changes (section 9).
- **Done when:** all checks pass; the manual run above works.
- **Out of scope:** drag-and-drop of files onto the canvas; remembering the last Save format.

### Wave 11: Theme store and Save dialog [x]

Phases: 19, 20 (done one after the other; both touch `TopBar.tsx`). Check after the wave: all checks; in the browser the theme toggle, reload and the console (no "Encountered a script tag" warning), and Save opening the GraphCreator dialog.

#### Phase 19: Own theme store instead of next-themes [x] (0f6a0b9)

- **Goal:** the light/dark switch works exactly as in phase 17 without `next-themes`, so React 19 no longer warns about its inline script.
- **Depends on:** phase 18.
- **Owns files:** see the task graph row.
- **Work:**
  - **`themeStore.ts`:** as in 4.9.
  - **`index.html`:** the early dark-theme script (4.9).
  - **`main.tsx`:** drop `ThemeProvider`; call `applyTheme` before the first render.
  - **`TopBar.tsx`, `Canvas.tsx`, `ui/sonner.tsx`:** read and set the theme through `useThemeStore` instead of `useTheme()`.
  - **`package.json`:** `npm uninstall next-themes`.
- **Tests:** `themeStore.test.ts` (section 9); the phase 17 e2e theme test keeps passing unchanged.
- **Done when:** all checks pass; `next-themes` appears nowhere in `src`, `index.html` or `package.json`; the toggle, the reload and a dark first paint work in the browser.
- **Out of scope:** a "follow the system" option.

#### Phase 20: Save opens the GraphCreator dialog [x] (0f6a0b9)

- **Goal:** the Save button opens the "Save as GraphCreator" dialog (5.4) instead of downloading at once.
- **Depends on:** phase 19.
- **Owns files:** see the task graph row.
- **Work:** in `TopBar.tsx`, Save calls `openCode('yaml')`; remove the direct-download `save()`. In `e2e/files.spec.ts`, a `saveFile` helper clicks Save, then Download in the dialog.
- **Tests:** `e2e/files.spec.ts` (section 9).
- **Done when:** all checks pass; Save shows the GraphCreator text and its Download gives `<slug>.dag.yaml`.
- **Out of scope:** a keyboard shortcut for Save.

### Wave 12: Undo, image export and share links [x]

Phases: 21, 22, 23. Parallel: all three (one sub agent each, in its own worktree); they share only `TopBar.tsx`, as described under the task graph. Land them in the order 21, 22, 23. Check after the wave: all checks; in the browser undo and redo by keys and rail buttons (including a multi-node drag and an undo while the node stays selected), the Export dialog's three formats and downloads, and a share link copied, opened in a new tab over a different stored graph, and opened again over an empty one. Parallel e2e runs need `CI=1` and a lock, because the worktrees share port 4173: `CI=1 flock <one shared lock file> npm run test:e2e`.

#### Phase 21: Undo and redo [x] (778e269)

- **Goal:** every edit can be undone and redone with Ctrl/⌘+Z, Ctrl/⌘+Shift+Z, Ctrl+Y and two rail buttons.
- **Depends on:** phase 20.
- **Owns files:** see the task graph row.
- **Work:**
  - **`graphStore.ts`:** `past`, `future`, `revision`, `HISTORY_LIMIT`, `moveNodes`, `undo`, `redo` and the recording rules of 4.10; `replaceGraph` clears the stacks.
  - **`Canvas.tsx`:** `onNodeDragStop` commits all dragged nodes with one `moveNodes` call.
  - **`SidePanel.tsx`:** editor keys `` `${id}:${revision}` ``.
  - **`useToolShortcuts.ts`:** the undo and redo keys (5.2), handled before the guard that ignores modifier keys, with the same text-field and dialog guards.
  - **`ToolRail.tsx`:** the divider, Undo and Redo (5.1), disabled from the store.
  - **`copy.ts`:** the `PANEL_HELP` row "Undo" / "Press Ctrl+Z" (5.7.8).
- **Tests:** the `graphStore.test.ts` additions and `e2e/undo.spec.ts` (section 9). The `beforeEach` reset in `graphStore.test.ts` also resets `past`, `future` and `revision`.
- **Done when:** all checks pass; the browser checks for undo in the wave line work.
- **Out of scope:** undoing New, Open or a lesson; a history panel; keeping history across reloads; coalescing several edits into one step (each committed edit is one step).

#### Phase 22: Image export [x] (c5bc9de)

- **Goal:** Export… in the top bar opens a dialog that exports the graph as SVG, PNG or TikZ.
- **Depends on:** phase 20.
- **Owns files:** see the task graph row.
- **Work:**
  - **`imageExport.ts`:** as in 4.11.
  - **`download.ts`:** `downloadBlob`, with `downloadText` built on it.
  - **`ExportDialog.tsx`:** as in 5.4; props `{ open: boolean; onOpenChange(open: boolean): void }`; reads the graph from the store when it opens.
  - **`TopBar.tsx`:** the Export… button directly after the Save split button, and the dialog's open state. Nothing else.
- **Tests:** `imageExport.test.ts` and `e2e/export.spec.ts` (section 9).
- **Done when:** all checks pass; the three downloads open correctly in a browser (SVG, PNG) and the TikZ text compiles in a LaTeX document with `tikz` and `arrows.meta` (checked by hand when LaTeX is available; otherwise say so).
- **Out of scope:** a legend; a dark-theme export; exporting only the selection; PDF; remembering the format.

#### Phase 23: Share links [x] (ff89d72)

- **Goal:** Share copies a link that recreates the graph when opened, without any server.
- **Depends on:** phase 20.
- **Owns files:** see the task graph row.
- **Work:**
  - **`shareLink.ts`:** as in 4.12.
  - **`SharedGraphDialog.tsx`:** `export function SharedGraphDialog()` (no props) and `export function offerSharedGraph(result: Result<Graph>): void`, with the dialog state in a small module-level Zustand store in the same file; the three cases of 5.4 "Opening a share link". Fitting the view uses `useReactFlow().fitView({ duration: 300 })` in `requestAnimationFrame`.
  - **`main.tsx`:** after `startAutosave`, read and clear the fragment, skip the automatic welcome when a share link was present, and call `offerSharedGraph` when `decodeShare` resolves.
  - **`App.tsx`:** mount `<SharedGraphDialog />` inside the `ReactFlowProvider`.
  - **`TopBar.tsx`:** the Share button (5.4) directly after Export… (or after the Save split button if Export… is not there). Nothing else.
- **Tests:** `shareLink.test.ts` and `e2e/share.spec.ts` (section 9).
- **Done when:** all checks pass; the browser checks for share links in the wave line work.
- **Out of scope:** short links or any server; a QR code; read-only shared views; sharing several graphs.

### Wave 13: Analysis contracts [x]

Phases: 24. Parallel: single phase. Check after the wave: all checks; the app runs unchanged (no tab yet; the stubs return empty results).

#### Phase 24: Analysis contracts and core [x] (8720fd2)

- **Goal:** the analysis types, d-separation, the reference answers, the store additions and the UI contracts exist, so wave 14 can build the four algorithms, the canvas marking and the tab in parallel.
- **Depends on:** phase 23.
- **Owns files:** see the task graph row.
- **Contracts used:** `Graph`, `GNode`, `GEdge` (3.2), `parseDagitty` (4.2), the store rules of 4.6 and 4.10, `themeStore`'s storage helpers as the pattern for `readAnalysisOn` (4.9).
- **Work:**
  - **`src/model/analysis/types.ts`, `dsep.ts`, `index.ts`:** as in 4.13, for real. **`adjustment.ts`, `paths.ts`, `independencies.ts`, `instruments.ts`:** the 4.13 signatures as stubs.
  - **Reference:** install dagitty-R as in 4.13, write the gallery and `scripts/dagitty-reference.R`, run it and commit `reference.json`. Record the dagitty-R version in the JSON (`"dagitty": "<version>"`). Generate it exactly as 4.13 "Reference fixtures" says (adjusted roles cleared for `adjustmentSets`, selected nodes conditioned on in `paths`, the `random` section).
  - **`uiStore.ts`:** the 4.14 additions. **`graphStore.ts`:** `setAdjustedSet` (4.14).
  - **`useAnalysis.ts`:** as in 4.14. **`canvas/types.ts`:** the optional `highlighted` and `path` fields.
  - **`copy.ts`:** `ANALYSIS_TITLES: Record<AnalysisKey, string>` ("Report", "Adjustment sets", "Paths", "Instruments", "Independencies") and `ANALYSIS_TEXT`, an object with every fixed sentence of 5.8 (templates as functions taking names, e.g. `totalEffect(xs: string[], ys: string[])`), and `joinNames(names: string[])` ("A", "A and B", "A, B and C").
  - **shadcn:** `npx shadcn@latest add tabs switch` (both use the installed `radix-ui` package; no new dependency). Restyle nothing beyond the Calm teal tokens: the switch is `--primary` when on.
- **Tests:** `src/model/analysis/dsep.test.ts`, `index.test.ts`, the `uiStore.test.ts` and `graphStore.test.ts` additions, `copy.ts` `joinNames` cases in `src/lib/copy.test.ts` (section 9).
- **Done when:** all checks pass; `reference.json` covers every gallery file; `dsep.test.ts` agrees with the reference's d-separation facts (each implied independence is d-separated, each adjacent pair is not).
- **Out of scope:** the four algorithms, the tab, the canvas marking.

### Wave 14: Analysis parts [x]

Phases: 25, 26, 27, 28, 29. Parallel: all five (one sub agent each, in its own worktree); their files are disjoint. Land them in the order 25, 26, 27, 28, 29. Check after the wave: all checks; in the browser, `smoking.dag.yaml` shows the Analysis tab with real results. Parallel e2e runs need `CI=1` and a lock, as in wave 12: `CI=1 flock <one shared lock file> npm run test:e2e`.

#### Phase 25: Adjustment sets [x] (43b8bc6)

- **Goal:** `adjustment.ts` computes the adjustment criterion, the minimal sufficient sets and the report fields.
- **Depends on:** phase 24.
- **Owns files:** see the task graph row.
- **Contracts used:** `types.ts`, `dsep.ts` (4.13), `reference.json`.
- **Work:** `properCausalNodes`, `forbidden`, `properBackdoorGraph`, `isAdjustmentSet`, `minimalAdjustmentSets` (FindMinSep and ListMinSep from van der Zander, Liśkiewicz & Textor 2019) and `adjustment`, as in 4.13. FindMinSep is exported too (`findMinSep(graph, xs, ys, include, restrict): NodeSet | null`), because phases 27 and 28 need it: they may copy it into their own module until phase 30 makes them import it from here.
- **Tests:** `adjustment.test.ts` (section 9).
- **Done when:** all checks pass; every gallery file and every `random` entry matches `reference.json`; the brute-force comparison passes on all gallery files and on 200 random DAGs (seeded, 4–10 nodes).
- **Out of scope:** direct effects; sets that are not minimal (DAGitty's "all" and "canonical" sets).

#### Phase 26: Paths and canvas marking [x] (34da2c1)

- **Goal:** `classifyPaths` lists and classifies the paths, and the canvas marks edges on open paths and circles hovered from the panel.
- **Depends on:** phase 24.
- **Owns files:** see the task graph row.
- **Contracts used:** 4.13, 4.14 (`useAnalysis`, `analysisOn.paths`, `hoverNodeIds`, the optional data fields), 5.7.7.
- **Work:**
  - **`paths.ts`:** as in 4.13.
  - **`Canvas.tsx`:** fills `data.path` from `useAnalysis().paths` while `analysisOn.paths` is on and the result is not truncated, and `data.highlighted` from `hoverNodeIds`. The comparison that keeps unchanged React Flow objects also compares the new fields.
  - **`FloatingEdge.tsx`, `canvas.css`:** the two path looks of 5.7.7 and `data-path` on the edge's path element. **`CircleNode.tsx`:** `highlighted` shows the hover rim.
- **Tests:** `paths.test.ts` (section 9).
- **Done when:** all checks pass; in the browser, setting `analysisOn.paths` from the devtools marks the smoking graph's edges (the tab does not exist yet in this branch).
- **Out of scope:** the panel list (phase 29); image export of the marking.

#### Phase 27: Implied independencies [x] (8f9d659)

- **Goal:** `impliedIndependencies` lists the testable independencies.
- **Depends on:** phase 24.
- **Owns files:** see the task graph row.
- **Contracts used:** 4.13, `dsep.ts`.
- **Work:** as in 4.13. Until phase 25 lands, keep a private FindMinSep in this module (phase 30 replaces it with the import).
- **Tests:** `independencies.test.ts` (section 9).
- **Done when:** all checks pass; the pairs match `reference.json` (without duplicates) on every gallery file without a selected node; on files with one, validity and minimality hold.
- **Out of scope:** the "basis set" form of DAGitty; tests against data.

#### Phase 28: Instrumental variables [x] (0050117)

- **Goal:** `instrumentalVariables` finds unconditional and conditional instruments.
- **Depends on:** phase 24.
- **Owns files:** see the task graph row.
- **Contracts used:** 4.13, `dsep.ts`.
- **Work:** as in 4.13 (van der Zander, Textor & Liśkiewicz 2015). A private FindMinSep or nearest-separator helper may live here until phase 30.
- **Tests:** `instruments.test.ts` (section 9).
- **Done when:** all checks pass; the instruments match `reference.json` on every gallery file with one exposure and one outcome.
- **Out of scope:** instruments for several exposures or outcomes.

#### Phase 29: Analysis tab [x] (52350ad)

- **Goal:** the side panel has Edit and Analysis tabs, and the Analysis tab shows the five sections of 5.8 with their switches, rows, Use this set, Show all and hover.
- **Depends on:** phase 24.
- **Owns files:** see the task graph row.
- **Contracts used:** 4.14 (`uiStore`, `setAdjustedSet`, `useAnalysis`), `copy.ts` texts, the shadcn `tabs` and `switch`.
- **Work:** `SidePanel.tsx` gets the tabs and the switch-to-Edit rule; `AnalysisPanel.tsx` (`export function AnalysisPanel()`, no props) renders 5.8. It is coded against the stubs: with them, every section shows its "none" text. To check the real look before wave 14 lands, a local, uncommitted change may make the stubs return sample data.
- **Tests:** none of its own (components have no unit tests); `e2e/analysis.spec.ts` follows in phase 30. The existing e2e tests must still pass (the Edit tab is the default, so the editor and cheat sheet are where they were).
- **Done when:** all checks pass; in the browser the tabs switch, the switches persist across a reload, and selecting a node returns to Edit.
- **Out of scope:** the algorithms; the canvas marking (phase 26).

### Wave 15: Analysis integration [x]

Phases: 30. Parallel: single phase. Check after the wave: all checks; the browser checks in phase 30.

#### Phase 30: Analysis integration and end-to-end tests [x] (dcc2056)

- **Goal:** the analysis works end to end and the spec, IDEAS.md and memory reflect it.
- **Depends on:** phases 25–29.
- **Owns files:** see the task graph row.
- **Work:** replace the private FindMinSep copies in phases 27 and 28 with the import from `adjustment.ts`; fix integration problems; write `e2e/analysis.spec.ts`; update the Status line, the Open issues and `docs/IDEAS.md` (remove the built items; keep the exportable summary, alternative sets with rationale, direct effects and the estimand field).
- **Tests:** `e2e/analysis.spec.ts` (section 9).
- **Done when:** all checks pass; in the browser (both themes) an M-bias graph shows `(empty set)` as sufficient and adjusting the collider Z makes the path through Z dashed and the report say "not sufficient"; Use this set and undo work.
- **Out of scope:** an exportable report; analysis in exported images.

### Wave 16: Export contracts [x]

Phases: 31. Parallel: single phase. Check after the wave: all checks. The app runs unchanged, except that the Open dialog now routes `digraph` text to the DOT stub.

#### Phase 31: Export contracts [x] (18367c4)

- **Goal:** the shared parts and signatures of 4.11 "PDF, legend and dark theme", 4.15 and 5.4 exist, so wave 17 can build the formats, the image changes and the dialogs in parallel.
- **Depends on:** phase 30.
- **Owns files:** see the task graph row.
- **Contracts used:** `Graph`, `Result`, `Issue` (3.2–3.3), `validateGraph` (4.4), `autoLayout` (4.5), `nodeDiameter` (5.7.6), `toDagittyIds`, `fileSlug`, `readAnalysisOn` as the storage pattern (4.14), `safeLocalStorage` (`src/lib/welcome.ts`).
- **Work:**
  - **`exchange.ts`:** `ExchangeNode`, `ExchangeEdge`, `buildGraph`, `encodeList`, `decodeList` and `ignoredAttribute`, for real (4.15 "Shared parts").
  - **`palette.ts`:** `ImageTheme`, `ExportPalette` and `EXPORT_PALETTES` with both themes (4.11).
  - **`imageExport.ts`:** imports the palette from `palette.ts`, re-exports `EXPORT_PALETTES` and `ImageTheme`, and drops `EXPORT_PALETTE`; its users use `EXPORT_PALETTES.light`. Add `ImageOptions`, `'pdf'` in `ImageFormat` and `.pdf` in `imageFileName`. The new options are accepted and ignored. The palette test moves to `palette.test.ts`.
  - **`imageScene.ts`:** the types and `LEGEND_PX` of 4.11, with `imageScene` as a stub.
  - **`pdfExport.ts`:** `toPdf` for real (`sceneToPdf(imageScene(graph, opts))`), with `sceneToPdf` as a stub.
  - **`fileFormat.ts`:** `GraphFormat`, `ExportFormat`, `EXPORT_FORMATS`, `EXPORT_FILES`, `exportText`, `exportFileName`, the new detection order and dispatch (4.15).
  - **Format modules:** the six format modules as stubs with their 4.15 signatures.
  - **`dagitty.ts`:** `toDagitty(graph, opts?)`, with the option ignored for now.
  - **`uiStore.ts`:** the `dagittyDetails` addition (5.4).
  - **`CodeDialog.tsx`:** `COPY` becomes `Record<ExportFormat, { title; code; note }>` with all eight entries and their notes (5.4), plus `detailsNote` for dagitty. The MIME type comes from `EXPORT_FILES`. Its `format` prop becomes `ExportFormat`. Nothing else changes.
  - **`ui/checkbox.tsx`:** `npx shadcn@latest add checkbox`. It uses the installed `radix-ui`, so no new dependency, and is styled with the Calm teal tokens: `--primary` when checked.
- **Tests:**
  - `exchange.test.ts`;
  - `palette.test.ts`;
  - the `fileFormat.test.ts` additions;
  - the `uiStore.test.ts` additions;
  - the existing `imageExport.test.ts`, updated for the palette move (section 9).
- **Done when:** all checks pass; detection sends the GML, DOT and JSON samples of section 9 to the right parser, and every existing YAML and dagitty fixture still goes where it went.
- **Out of scope:** the writers, the parsers, the scene and PDF drawing, the dialogs.

### Wave 17: Export parts [x]

Phases: 32, 33, 34, 35, 36, 37, 38, 39. Parallel: all eight, one sub agent each in its own worktree; their files are disjoint. Land them in the order 32, 33, 34, 35, 36, 37, 38, 39.

Check after the wave: all checks, then in the browser:
- each Save as… item shows its text and downloads its file;
- the dagitty checkbox adds the `gc.*` attributes and is still set after a reload;
- a pasted GML, DOT and JSON export of the smoking graph opens with its types and evidence;
- Export gives a dark PNG with a legend, and a PDF that opens in the browser's PDF viewer.

Parallel e2e runs need `CI=1` and a lock, as in wave 12: `CI=1 flock <one shared lock file> npm run test:e2e`.

#### Phase 32: dagitty details [x] (0a83773)

- **Goal:** DAGitty code can carry the GraphCreator metadata as `gc.*` attributes, and Open always reads them back.
- **Depends on:** phase 31.
- **Owns files:** see the task graph row.
- **Contracts used:** 4.2, `encodeList` and `decodeList` (4.15).
- **Work:** `toDagitty` with `details` and `parseDagitty` reading the `gc.*` keys, as in 4.2 "GraphCreator details in dagitty". Edge attribute lists on chains and groups apply to every edge.
- **Tests:** the `dagitty.test.ts` additions (section 9).
- **Done when:** all checks pass; the example in 4.2 is reproduced exactly for the 4.1 graph; the round trip with details equals `toYaml(g)`.
- **Out of scope:** the checkbox (phase 39); the dagitty-R check (phase 40).

#### Phase 33: GML [x] (20d0822)

- **Goal:** `toGml` and `parseGml` as in 4.15.
- **Depends on:** phase 31.
- **Owns files:** see the task graph row.
- **Contracts used:** 4.15 (`buildGraph`, `ignoredAttribute`, `toDagittyIds`, the number rules).
- **Work:** the writer, a GML tokenizer and parser, and the reading rules of 4.15.
- **Tests:** `gml.test.ts` (section 9).
- **Done when:** all checks pass; the 4.15 example is reproduced exactly for the 4.1 graph (the parts shown); the round trip holds on every valid fixture.
- **Out of scope:** yEd's GraphML (XML), and other GML extensions.

#### Phase 34: DOT [x] (19f2a07)

- **Goal:** `toDot` and `parseDot` as in 4.15.
- **Depends on:** phase 31.
- **Owns files:** see the task graph row.
- **Contracts used:** 4.15, `EXPORT_PALETTES.light`.
- **Work:** the writer, a tokenizer and recursive-descent parser for the DOT subset in 4.15, and the error messages listed there.
- **Tests:** `dot.test.ts` (section 9).
- **Done when:** all checks pass; the 4.15 example is reproduced exactly; the round trip holds on every valid fixture; a typical DoWhy string (`digraph { A -> B; B -> C; A -> C }`) opens with layout.
- **Out of scope:** undirected graphs, HTML labels, ports, edge splines.

#### Phase 35: networkx JSON [x] (b722c17)

- **Goal:** `toNetworkx` and `parseNetworkx` as in 4.15.
- **Depends on:** phase 31.
- **Owns files:** see the task graph row.
- **Contracts used:** 4.15.
- **Work:** the writer with its one-line short arrays, and the reader with `edges`/`links`.
- **Tests:** `networkx.test.ts` (section 9).
- **Done when:** all checks pass; the 4.15 example shape is reproduced for the 4.1 graph; the round trip holds on every valid fixture.
- **Out of scope:** networkx's adjacency and tree formats; multigraphs.

#### Phase 36: bnlearn, Tetrad and Mermaid [x] (dbae502)

- **Goal:** `toBnlearn`, `toTetrad` and `toMermaid` as in 4.15.
- **Depends on:** phase 31.
- **Owns files:** see the task graph row.
- **Contracts used:** 4.15, `EXPORT_PALETTES.light`.
- **Work:** the three writers.
- **Tests:** `bnlearn.test.ts`, `tetrad.test.ts` and `mermaid.test.ts` (section 9).
- **Done when:** all checks pass; the three 4.15 examples are reproduced exactly for the 4.1 graph.
- **Out of scope:** reading these formats.

#### Phase 37: Image scene, legend and theme [x] (5d9657a)

- **Goal:** `imageScene` computes the picture with the legend and both themes, and SVG and TikZ are drawn from it.
- **Depends on:** phase 31.
- **Owns files:** see the task graph row.
- **Contracts used:** 4.11 (both parts), `EXPORT_PALETTES`, `ROLE_LABELS`, `nodeDiameter`, `wrapLabel`, `edgeEndpoints`.
- **Work:** `imageScene` with the legend placement of 4.11; `toSvg` and `svgSize` rewritten on top of the scene; the theme and the legend in SVG; the TikZ legend.
- **Tests:** `imageScene.test.ts` and the `imageExport.test.ts` additions (section 9).
- **Done when:** all checks pass; the light SVG without a legend is identical to before this phase for every valid fixture; a dark SVG with a legend looks right in the browser.
- **Out of scope:** PDF drawing (phase 38); the dialog (phase 39); the analysis marking in images.

#### Phase 38: PDF writer [x] (645c91a)

- **Goal:** `sceneToPdf` writes a valid vector PDF of a scene.
- **Depends on:** phase 31.
- **Owns files:** see the task graph row.
- **Contracts used:** the `Scene` types (4.11).
- **Work:** the PDF objects, the content stream, the Helvetica width table, and the escaping and WinAnsi mapping of 4.11. It is tested on hand-built scenes, because `imageScene` is a stub in this branch.
- **Tests:** `pdfExport.test.ts` (section 9).
- **Done when:** all checks pass; a PDF of a hand-built scene opens in the browser's PDF viewer and in `pdftotext` or `qpdf --check` when available (otherwise say so).
- **Out of scope:** embedded fonts; compression; several pages.

#### Phase 39: Export and format dialogs [x] (f627465)

- **Goal:** the Save as… menu, `CodeDialog`, the Export dialog and the Open dialog work as in 5.4 "Import and export additions".
- **Depends on:** phase 31.
- **Owns files:** see the task graph row.
- **Contracts used:** `EXPORT_FORMATS`, `EXPORT_FILES`, `exportText`, `exportFileName` (4.15), `uiStore.dagittyDetails`, `ImageOptions`, `toPdf`, the `checkbox` component.
- **Work:**
  - **`TopBar.tsx`:** the menu items and the separator. `openCode(format)` passes only the format.
  - **`CodeDialog.tsx`:** computes its text and file name, and adds the details checkbox for dagitty.
  - **`ExportDialog.tsx`:** PDF, Theme, Legend, and the points line.
  - **`OpenDialog.tsx`:** the new description.

  This phase is coded against the stubs, so the new formats show empty text until wave 17 lands. The existing e2e tests must still pass.
- **Tests:** none of its own (components have no unit tests). `e2e` follows in phase 40.
- **Done when:** all checks pass; in the browser every menu item opens its dialog, the checkbox survives a reload, and Theme and Legend change the preview once phase 37 has landed. When this phase runs before it lands, check that the controls update their state.
- **Out of scope:** the formats themselves.

### Wave 18: Format integration [x]

Phases: 40. Parallel: single phase. Check after the wave: all checks; the browser checks in phase 40.

#### Phase 40: Format integration, real-tool reference and end-to-end tests [x] (6527f15)

- **Goal:** the new formats are checked against the real tools, the whole feature works end to end, and the spec, IDEAS.md and memory reflect it.
- **Depends on:** phases 32–39.
- **Owns files:** see the task graph row.
- **Work:**
  - **Samples.** `src/model/__fixtures__/formats/` holds the exports of the sample graphs: `smoking.dag.yaml`, `quoted-names.dagitty.txt`, and the analysis gallery's dagitty files, read with their GraphCreator metadata where they have it. For each sample there is one file per writer (`<graph>.gml`, `.dot`, `.json`, `.bnlearn.txt`, `.tetrad.txt`, `.mmd`) and the dagitty file with details (`<graph>.details.dagitty.txt`). `formats.reference.test.ts` checks that the writers still produce these files exactly, and rewrites them when the environment variable `UPDATE_FORMAT_SAMPLES=1` is set.
  - **Real-tool reference.** `scripts/check-formats.py` and `scripts/check-formats.R` read the sample files and write `src/model/__fixtures__/formats/reference.json`: for each sample and tool, the node names, the edges and the node attributes the tool saw, plus the tool versions. The tools are:
    - Python: networkx `parse_gml` (with `label="label"`, as DoWhy uses it) and `node_link_graph(edges="edges")`; pydot `graph_from_dot_data`; causal-learn `txt2generalgraph`.
    - R: bnlearn `model2network`; dagitty, which must parse the details file and give the same `exposures`, `outcomes`, `latents` and edges as the plain export, and keep every `gc.*` attribute when printed.
  - **Running the reference.** Each script's header says how to install its tools: `python3 -m venv <dir>` then `<dir>/bin/pip install networkx pydot causal-learn`; `install.packages(c("bnlearn", "dagitty"))`. The scripts do not run in CI.
  - **Tests.** `formats.reference.test.ts` compares `reference.json` with the sample graphs. Then write the e2e tests, fix integration problems, and update the Status line, the Open issues and `docs/IDEAS.md`. Remove the built "Import and export" items there; keep the JSON Schema item.
- **Tests:** `formats.reference.test.ts`, `e2e/formats.spec.ts` and the `e2e/export.spec.ts` and `e2e/files.spec.ts` additions (section 9).
- **Done when:** all checks pass; `reference.json` covers every sample and tool; in the browser (both app themes):
  - the smoking graph's GML, DOT and JSON exports pasted into Open recreate it with types and evidence;
  - the Mermaid code renders with role colours in a Mermaid viewer;
  - the PDF with a legend opens in the browser;
  - a dark PNG with a legend downloads.
- **Out of scope:** opening bnlearn, Tetrad or Mermaid; the JSON Schema; analysis marking in images.
- **Details fixed in phase 40:**
  - The writers' outputs live in `src/model/__fixtures__/formats/samples/` as `<sample>.gml`, `.dot`, `.json`, `.bnlearn.txt`, `.tetrad.txt`, `.mmd`, `.plain.dagitty.txt` and `.details.dagitty.txt`. Besides the planned samples there is `formats/escapes.dag.yaml`, a graph with non-ASCII names, `;` and `\` in levels and evidence, quotes, `&`, `<`, and nodes named `node`, `1st visit` and `a.b`.
  - `scripts/check-formats.py` runs `scripts/check-formats.R` (which prints its JSON on stdout) and writes the whole `reference.json`, sorted, so one command refreshes it. Per sample it records `networkx_gml`, `networkx_json`, `pydot` (quotes and escapes removed), `causallearn` (directed edges as `[tail, head]`), `bnlearn` and `dagitty` (roles, edges, `same_as_plain`, `keeps_details` and the number of `gc.*` attributes). The first reference was made with Python 3.12.3, networkx 3.7, pydot 4.0.1, causal-learn 0.1.4.8, R 4.3.3, bnlearn 4.9.4 (archived: bnlearn 5 needs R 4.4) and dagitty 0.3.4.
  - dagitty-R refused the escapes sample's node `node`, which led to the `toDagittyIds` change in 4.2. Every other sample was read exactly as written by every tool.
  - The SVG snapshot test in `imageExport.test.ts` now reads only the top-level and `analysis/` fixtures, so the format samples do not need image snapshots.

### Wave 19: Lesson contracts [x]

Phases: 41. Parallel: single phase. Check after the wave: all checks.

#### Phase 41: Lesson engine contracts [x] (9a10808)

- **Goal:** the extended lesson engine exists (types, helpers, events, context, picks, progress), the tour runs on it unchanged for the user, and the 13 new lessons exist as stubs.
- **Depends on:** phase 40.
- **Owns files:** see the task graph row.
- **Contracts used:** 4.6, 4.7, 4.8, 4.14, 5.7.10; `parseYaml` (4.1).
- **Work:**
  - `types.ts`, `index.ts` and `helpers.ts` as in 5.7.10. `tour.ts`: each `isDone(graph)` becomes `check: (ctx) => …` on `ctx.graph`, and the lesson gets `summary` and `track` from LESSONS.md.
  - The 13 stubs (contracts above), in `LESSONS` in the order of LESSONS.md.
  - `lessonEvents.ts`, the `lessonStore` additions and `lessonProgress.ts` as in 4.8. `isStepDone` uses `stepDone`.
  - `graphStore.undo` records `lessonEvent({ kind: 'undo' })` when it changed the graph.
  - `uiStore`: `lessonsOpen`, `openLessons`, `closeLessons`.
  - `LessonPanel.tsx`: replace `step.isDone(graph)` by `stepDone(step, lessonContext())`, re-rendering when the graph, the selection, the side panel tab, the Analysis switches or the events change. Nothing else in the panel changes in this phase.
- **Tests:** `helpers.test.ts`, `lessonEvents.test.ts`, `lessonProgress.test.ts`, the `lessonStore.test.ts`, `uiStore.test.ts`, `graphStore.test.ts` and `tour.test.ts` updates (section 9).
- **Done when:** all checks pass; the tour works as before in the browser.
- **Out of scope:** the panel's new parts, the pointer, the dialog, the lesson texts.
- **Details fixed in phase 41:**
  - `LessonContext.selection` is typed `GraphState['selection']`.
  - Picks: "once the step is done" is judged on the state just before the selection change, so after the answer is selected, clicking a wrong node is not recorded (the step then shows as not done again). Selection changes are compared by kind and id: A, empty canvas, A records A twice; A clicked again with no change in between counts once. Adding a node during a pick step selects it and counts as a wrong pick. `start` subscribes to the graph store and `exit` unsubscribes.
  - `next` and `back` reset `wrongPicks`, `revealed` and the events only when the step changes; `back` on step 0 keeps them. `exit` also resets `wrongPicks` and `revealed`.
  - `start` sets `active`, `wrongPicks` and `revealed`, then starts recording, then sets the user's graph aside and loads the practice graph.
  - `revealAnswer` does nothing without a pick; when the answer node no longer exists it selects nothing but still sets `revealed`.
  - `undo` records `{ kind: 'undo' }` only when `past` was not empty; `redo` records nothing.
  - `adjustedIs` compares as sets (`adjustedIs(ctx, [])` is true when nothing is adjusted). `hasEvent` with formats never matches an event without a format.
  - `tour.test.ts` also checks that `LESSONS` holds the 14 ids, titles, summaries and tracks of LESSONS.md in order; it does not check the stubs' steps.

### Wave 20: Lesson parts [x]

Phases: 42–47. Parallel: yes. Check after the wave: all checks.

#### Phase 42: Lesson panel additions [x] (dab3c6e)

- **Goal:** the panel shows the Key idea box, pick feedback and Show answer, and an optional body (5.7.10 "Lesson panel").
- **Depends on:** phase 41.
- **Owns files:** `src/components/LessonPanel.tsx`.
- **Contracts used:** 4.8 (`wrongPicks`, `revealed`, `revealAnswer`, `lessonContext`), 5.7.10 (`stepDone`, `LessonStep`).
- **Work:** 5.7.10 "Lesson panel", including `⌘` on a Mac. Until phases 45–47 land only the tour and the stubs exist, so check the new parts with a lesson built in the test or by starting a stub in the browser.
- **Tests:** covered end to end in phase 48; keep the existing e2e tests passing.
- **Done when:** all checks pass.
- **Out of scope:** the canvas pointer, the dialog.
- **Details fixed in phase 42:**
  - The feedback `role="status"` element stays mounted (empty) for the whole pick step, so a pick step has two status regions (callout and feedback); tests narrow `getByRole('status')`. An empty feedback block takes no space.
  - Show answer sits after the status text, outside the live region, left-aligned.
  - "Key idea" is written in sentence case and shown uppercase by CSS. Ctrl→⌘ applies to body and task only.
  - A wrong click after the step is done is not recorded (phase 41), so the panel then shows "Try it" with no feedback.

#### Phase 43: Canvas pointer [x] (17ea1b0)

- **Goal:** the pulsing labels of 5.7.12, and the `edge-refused` event.
- **Depends on:** phase 41.
- **Owns files:** see the task graph row.
- **Contracts used:** 4.8, 5.7.10 (`LessonPointer`, `nodeNamed`), 5.7.12.
- **Work:** 5.7.12. Do not change the node's size, its accessible name or any existing state in 5.7.7.
- **Tests:** covered end to end in phase 48.
- **Done when:** all checks pass; with a pointer set, the label shows above the circle, moves with it, and stays still with reduced motion.
- **Out of scope:** pointers on edges or paths.
- **Details fixed in phase 43:**
  - The 10 px gap runs from the triangle's tip to the circle's top, clear of the 7 px hover rim; the triangle is 6 px tall and 12 px wide and moves with the label. The label is centred over the node and overflows evenly when wider; `z-index: 4` inside the node.
  - Pulse: `translateY` 0 → −3 px → 0 and a ring from 45% `--primary` (`color-mix`) to 6 px transparent. Reduced motion: `animation: none`.
  - Two pointer entries for one node: the first wins. Outside a lesson the `pointer` key is left out of node data.
  - `Canvas` shows refusals through one helper that toasts and records `edge-refused`, used by connect mode, `onConnect` and `onConnectEnd`.

#### Phase 44: Help menu, Lessons dialog and events [x] (291b119)

- **Goal:** the Help menu and the Lessons dialog of 5.7.11, and the app events of 4.8.
- **Depends on:** phase 41.
- **Owns files:** see the task graph row.
- **Contracts used:** 4.7 (`openWelcome`, `lessonsOpen`), 4.8 (`lessonEvent`, `done`, `start`), 5.7.10 (`LESSONS`).
- **Work:** 5.7.11. Record the events: `CodeDialog` records `code-opened` when it opens and `code-copied` or `code-downloaded` after a successful copy or download, with its `format`; `ExportDialog` records `export-copied` and `export-downloaded` with the format; `TopBar` records `link-copied` after a successful share. Update the e2e tests that click Help to choose Help → Welcome.
- **Tests:** the updated e2e tests; the dialog itself is tested end to end in phase 48.
- **Done when:** all checks pass.
- **Out of scope:** the lesson texts; any change to the welcome slides.
- **Details fixed in phase 44:**
  - The Help menu uses `modal={false}` and `align="end"`; its items are menu items "Welcome" and "Lessons…" in a portal. `e2e/smoke.spec.ts` needed no change.
  - Lessons dialog: group headings are `<h3>`; rows have dividers; the finished count sits below the scrolling list and counts only ids in `LESSONS`; the Finished icon has `role="img"`. Focus starts on the first Start button.
  - `code-opened` is recorded once per opening (an effect on open and format), even when the writer throws. Copy and download events are recorded only after success (PNG after the conversion resolves).
  - `copyShareLink` returns nothing and swallows errors, so `TopBar` repeats its steps with `shareUrl` and records `link-copied` after a successful write; `copyShareLink` is unused until phase 48 makes it report success.

#### Phase 45: App-track lessons [x] (e018b4c)

- **Goal:** lessons 2–4 (`variables`, `arrows`, `files`) exactly as in LESSONS.md.
- **Depends on:** phase 41.
- **Owns files:** `src/lessons/{variables,arrows,files}.ts` and `{variables,arrows,files}.test.ts`.
- **Contracts used:** 5.7.10, `helpers.ts`, LESSONS.md.
- **Work:** copy the practice graphs and texts character for character; write each check with the helpers.
- **Tests:** per lesson, the lesson tests in section 9.
- **Done when:** all checks pass.
- **Out of scope:** changing the texts. If a text or claim in LESSONS.md is wrong, stop and report it.
- **Details fixed in phase 45:**
  - Checks missing from `helpers.ts` are private to the lesson files (`typeIs`, `unitIs`, `levelsAre`, `hasDescription`, `hasEvidence`, `hasNote`). Units and levels compare trimmed and ignoring case; description, note and evidence need a non-blank value.
  - `sample()` parses on every call. Lesson tests parse their section of `docs/LESSONS.md?raw` and compare every text, so a correction to LESSONS.md fails the test until the lesson file follows.

#### Phase 46: Causal lessons 5–9 [x] (9185cf0)

- **Goal:** lessons 5–9 (`dag-basics`, `confounding`, `mediators`, `colliders`, `selection`) exactly as in LESSONS.md.
- **Depends on:** phase 41.
- **Owns files:** `src/lessons/{dag-basics,confounding,mediators,colliders,selection}.ts` and their tests.
- **Contracts used:** as phase 45, plus `analyze` and `dsep.ts` (4.13) in the tests.
- **Work and tests:** as phase 45; every item under a lesson's "Claims" is asserted with the analysis engine.
- **Done when:** all checks pass.
- **Out of scope:** as phase 45.
- **Details fixed in phase 46:**
  - `no edge(A, B)` is `noEdge` in `selection.ts` and needs both nodes to exist. Tab and switch checks are written inline.
  - The scripted test runs model that selecting a node switches the side panel to Edit, so steps asking for the Analysis tab after a role change start not done.

#### Phase 47: Causal lessons 10–14 [x] (7bb6e7f)

- **Goal:** lessons 10–14 (`latent`, `adjustment`, `testing`, `instruments`, `reporting`) exactly as in LESSONS.md.
- **Depends on:** phase 41.
- **Owns files:** `src/lessons/{latent,adjustment,testing,instruments,reporting}.ts` and their tests. Lessons 12 and 14 build on lesson 11's graph; write that YAML in `adjustment.ts` and export it from there.
- **Contracts used, work and tests:** as phase 46.
- **Done when:** all checks pass.
- **Out of scope:** as phase 45.
- **Details fixed in phase 47:**
  - Lesson 11's graph is exported from `adjustment.ts` as `EXTENDED_EXAMPLE_YAML` and `extendedExample()` (lessons 11 and 12). Lesson 14's graph is built in code by `reportingGraph()` from it (Genetic factors gets the next id and is the last node and edge); a test checks it field by field and through a save and reload.
  - Reading steps at the end of a lesson have no check (the tour keeps `check: () => true`).
  - Sentence counting treats "et al." as not ending a sentence. In LESSONS.md tables, `\\|` reads as `|`.
  - Because Report is on by default, lesson 14 step 2 is done as soon as the Analysis tab opens; a user whose stored switches already have Instruments or Independencies on finds lessons 13 step 3 and 12 step 2 done at once.
  - Lesson 12's collider claim is checked by giving SES and Maternal age the exposure and outcome roles and listing the paths between them.

### Wave 21: Lessons integration [x]

Phases: 48. Parallel: single phase. Check after the wave: all checks; the browser checks below.

#### Phase 48: Lessons integration and end-to-end tests [x]

- **Goal:** the whole course works end to end, and the spec, IDEAS.md and memory reflect it.
- **Depends on:** phases 42–47.
- **Owns files:** see the task graph row.
- **Work:** write `e2e/lessons.spec.ts` (section 9); fix integration problems in any file of phases 41–47; update the Status line, the Open issues and `docs/IDEAS.md`. Correct LESSONS.md only where the built app shows a text to be wrong, and record each correction under "Details fixed in phase 48".
- **Done when:** all checks pass; in the browser (both app themes) the Lessons dialog lists 14 lessons, a pointer pulses above its circle, a wrong pick shows its hint and Show answer appears after two, and a finished lesson keeps its checkmark after a reload.
- **Out of scope:** new lessons; resuming mid-lesson.
- **Details fixed in phase 48:**
  - `next` and `back` clear the selection when the step being left or the step entered has a pick, so a node picked in one step is not still selected in the next (clicking it would neither switch the side panel to Edit nor count as a pick). Other steps keep the selection, so lesson 3's selected arrow stays selected for its evidence and note steps.
  - **Lesson viewport.** A lesson starting with a fresh view (`translate(0, 0) scale(1)`) left the practice graph's upper nodes, and lesson 6's SES pointer, above the canvas, because practice graphs reach negative y. `LessonPanel` now fits the view to the practice graph when a lesson starts, with `maxZoom: 1` and the 300 ms fit (none with reduced motion), and puts the user's earlier viewport back when the lesson ends. The fit waits two animation frames, so React Flow has measured the canvas after the panel took its 300 px. An empty practice graph (the tour) is not fitted. This replaces the "Lesson viewport" open issue.
  - `copyShareLink` returns `Promise<boolean>`: true after a successful clipboard write, false after any failure (the error toast shows as before). `TopBar`'s Share calls it and records `link-copied` only when it returns true; the steps copied in phase 44 are gone.
  - The helpers repeated in the 13 lesson tests live in `src/lessons/lessonTestKit.ts` (test-only; nothing in the app imports it, so it is not in the bundle). It parses LESSONS.md (`\\|` reads as `|`), counts sentences ("et al." ends none), builds contexts, scripts tasks and runs, and gives analysis results by name. One parser and one sentence counter now serve every lesson, so the step comparison also checks the Check column for lessons 2–4 and the whole step object for lessons 10–14, picks in lessons 10–13 are also tried with an edge and with nothing selected, and every scripted run clears the events at each step. No assertion was dropped; the lesson test count is unchanged (151).
  - `e2e/lessons.spec.ts` waits for the view to stop moving after a lesson starts or ends, because of the fit above. The pick feedback is the second `role="status"` in the panel (phase 42).
  - Browser walk-through (both themes): every lesson's steps 1–n were completed with the UI, including lesson 4's "Move a circle, then press Ctrl+Z" (the practice graph starts with an empty undo history, and the move is one undo step). No text in LESSONS.md needed a correction; only its Status line changed (implemented).

### Wave 22: Simulation contracts [x]

Phases: 49. Parallel: single phase. Check after the wave: all checks. The app runs unchanged, except for the wording of the Save as… notes.

#### Phase 49: Simulation contracts [x] (5413c84)

- **Goal:** the types, helpers, store actions, UI state, texts and the section shell of 4.16 and 5.9 exist, so wave 23 can build the file format, the checks, the editors, the canvas and the images in parallel.
- **Depends on:** phase 48.
- **Owns files:** see the task graph row.
- **Contracts used:** `Graph`, `GNode`, `GEdge`, `Issue` (3.2–3.3), `updateNode` and `updateEdge` (3.2), the undo recording (4.10), `readDagittyDetails` as the storage pattern (5.4), `safeLocalStorage` (`src/lib/welcome.ts`), `InfoTip`.
- **Work:**
  - **`schema.ts`:** `SIGNS`, `STRENGTHS`, `FORMS` and their types, and `EdgeSign` (4.16). `GraphFileSchema` stays as it is; phase 50 adds the fields.
  - **`graph.ts`:** the `GNode` and `GEdge` additions, and the `updateNode` and `updateEdge` rules (4.16 "Helpers").
  - **`result.ts`:** `Issue.edgeId`.
  - **`simulation.ts`:** every helper of 4.16, for real.
  - **`graphStore.ts`:** `setLevels`, recorded in the history.
  - **`uiStore.ts`:** the `simulationOpen` addition.
  - **`copy.ts`:** the 5.9 texts.
  - **`canvas/types.ts`:** `FloatingEdgeData.sign`.
  - **`SimulationSection.tsx`** and **`ui/collapsible.tsx`:** for real (5.9). No editor mounts it yet.
  - **`CodeDialog.tsx`:** the note texts only.
- **Tests:**
  - `simulation.test.ts`;
  - the `graph.test.ts`, `graphStore.test.ts`, `uiStore.test.ts` and `copy.test.ts` additions (section 9).
- **Done when:** all checks pass. A graph without simulation details saves byte-identically to before, and every existing YAML fixture still round-trips.
- **Out of scope:** reading and writing the fields, the checks, the editors, the canvas and the images.
- **Details fixed in phase 49:**
  - `updateNode` drops `shares` whenever the resulting node has no `levels`: a type without levels, a patch with `levels: undefined`, or a node that never had levels. A patch that sets `levels` without `shares` drops `shares` even when the levels are unchanged. Shares are never rounded or clamped.
  - `updateEdge` stores a sign map as a copy. `sign: undefined` and `{}` remove the key, and `strength: undefined` removes the strength.
  - `equalShares(n)` returns `[]` for `n < 1`. The remainder is `round4(1 − share × (n − 1))`, so `equalShares(6)` is `[0.1667 ×5, 0.1665]`. `sharesTotal` is the plain sum; the UI and the validation round it themselves.
  - **`setLevels`:**
    - It throws an `Error` when `origin` and `levels` differ in length, which is a programming error. An unknown node id returns the graph unchanged.
    - An empty new level list drops the shares (never `shares: []`). A share whose old index is out of range counts as 0.
    - Sign-map keys that named no old level (stray keys from a file) are kept after the renamed level keys, in their original order, unless a renamed level key of the same name exists; then the level's value wins. Renamed keys come in the new level order.
    - Maps are rebuilt with `Map` and `Object.fromEntries`, so level names such as `constructor` and `__proto__` are ordinary keys.
    - Only edges incident to the node are rebuilt; other edges keep their objects.
  - `signShape` treats an edge whose endpoints are both missing as `single`.
  - **`SimulationSection` layout:**
    - The trigger is a ghost button with `flex-1`, with the `InfoTip` beside it at the right end of the row, so no button sits inside another.
    - The button has `-ml-2 px-2`, so its text lines up with the fields. Open, it keeps a transparent background.
    - The chevron turns in 120 ms (none with reduced motion).
    - The `set` marker is inside the button, so a marked, closed trigger's accessible name is "Simulation set". Tests that find it by name use a non-exact match or an unmarked section.
    - The content is a `flex-col gap-4` column, and the root has `border-t border-border pt-4`.
  - `copy.test.ts` checks the tooltip rules for every `FIELD_TIPS` entry: it starts with its term and a colon, has at most 30 words, and ends with a period.
  - Until phase 52 switches NodeEditor to `setLevels`, a levels commit through `updateNode` drops the shares.

### Wave 23: Simulation parts [x]

Phases: 50, 51, 52, 53, 54, 55. Parallel: all six, one sub agent each in its own worktree; their files are disjoint. Land them in the order 50, 51, 52, 53, 54, 55. Parallel e2e runs need `CI=1` and a lock, as in wave 12: `CI=1 flock <one shared lock file> npm run test:e2e`.

Check after the wave: all checks, then in the browser:
- open `simulation.dag.yaml`, change the shares and signs in both editors, and save. The file contains the edits, and reopening it restores them;
- the canvas shows the badges;
- the Export dialog's Signs checkbox adds the badges to a PNG and a PDF.

#### Phase 50: YAML read and write [x] (e2d4ed1)

- **Goal:** `.dag.yaml` files carry the simulation details, and every file `toYaml` writes is safe for YAML 1.1 readers.
- **Depends on:** phase 49.
- **Owns files:** see the task graph row.
- **Contracts used:** 4.16 (types, "File"), `validateGraph` (4.4; phase 51 adds the new checks in parallel).
- **Work:**
  - add the four fields to `FileNodeSchema` and `FileEdgeSchema`, with the Zod messages of 4.16;
  - read them into `GNode` and `GEdge`, an empty sign map being absent;
  - write them in the key order and styles of 4.16, ordering map keys with `signLevelsNode`;
  - add the YAML 1.1 quoting to `toYaml`;
  - add `src/model/__fixtures__/simulation.dag.yaml` (the 4.16 example, canonical) and `yaml11-names.dag.yaml` (names and levels `yes`, `No`, `on`, `1_000`, `2024-01-31`, `~`).
- **Tests:** the `yaml.test.ts` additions (section 9).
- **Done when:** all checks pass; both fixtures round-trip canonically; `smoking.dag.yaml` and every other existing fixture are written unchanged.
- **Out of scope:** the semantic checks (phase 51), the UI.
- **Details fixed in phase 50:**
  - `simulation.dag.yaml` is the 4.16 example as `toYaml` writes it, so `levels: ["no", "yes"]` is double-quoted (the 4.16 example was corrected to match).
  - `yaml11-names.dag.yaml` has no simulation details, only names and levels that need quoting, so the DOT, GML and networkx round-trip loops can use it; sign-map key quoting is covered by unit tests. Those loops skip `simulation.dag.yaml`, because the exchange formats leave simulation details out by design, and the new fixtures got SVG snapshots (landed with this phase).
  - Any Zod problem inside `shares`, `form`, `sign` or `strength` gives one message for that field, with its path (`nodes.0.shares`) and line; repeats with the same path and message are merged. `.inf` and `.nan` in `shares` give the "list of numbers" error (Zod 4 rejects non-finite numbers), so the "not a finite number" case of 4.16 applies only to in-memory graphs.
  - A sign map is read as a copy in file order; `{}` is read as no sign. On `single` and `none` edges a map is written in its stored order (there are no levels to sort by).
  - `-0` in shares is written as `0`; other numbers as `yaml` writes them. A share below 1e-6 would be written in exponent form, which PyYAML reads as text; the editors round shares to 4 decimals, so this does not happen in practice.
  - **Quoting:** after the document is built, every plain string scalar (keys included) that matches a YAML 1.1 non-string pattern is double-quoted. The patterns are PyYAML's bool, null, int, float and timestamp patterns, plus `y`/`Y`/`n`/`N`, `0o…` octals, a signed exponent, and `<<` and `=`. So a node named `Y` is written `"Y"` (PyYAML itself reads `Y` as text, but the YAML 1.1 type rules and other readers do not). Text that `yaml` already quotes keeps its own style. The helper is not exported and is tested through `toYaml`.
  - `escapes.dag.yaml` was never canonical (`toYaml` writes its list items unquoted), so the "existing fixtures unchanged" test covers the top-level fixtures without `minimal.dag.yaml`.

#### Phase 51: Validation [x] (aee3e3a)

- **Goal:** `validateGraph` gives the errors and warnings of 4.16 "Validation".
- **Depends on:** phase 49.
- **Owns files:** see the task graph row.
- **Contracts used:** `signShape`, `signLevelsNode`, `hasThreeOrMoreClasses` and `sharesTotal` (4.16), `Issue.edgeId`.
- **Work:** add the checks in the stated order, with the exact messages, `nodeId` on node issues and `edgeId` on edge issues.
- **Tests:** the `validate.test.ts` additions (section 9).
- **Done when:** all checks pass.
- **Out of scope:** the parser's Zod messages (phase 50).
- **Details fixed in phase 51:**
  - **Order:**
    - share errors come per node, straight after that node's unit error;
    - the simulation node warnings come in a second pass after all existing warnings, per node, shares first, then form;
    - the sign warnings follow in edge order;
    - on one edge, the unknown-key warnings come first (in map key order), then the reference-level warning, then the "every level" warning.
  - **Share errors:**
    - "with levels" means `levels` is present and not empty, so `levels: []` with shares gets the type error;
    - the count error is checked only when the type error does not apply, and uses singular forms (`1 share for 2 levels`, `2 shares for 1 level`);
    - the negative-share error is checked on its own (once per node), with `-0` not negative and NaN and ±Infinity counting as negative.
  - **Shares total:** no total warning when a share is not finite. The percentage is `Math.round(total * 1000) / 10`, so `-0` prints as `0`. An empty `shares` list warns `0%` (on top of its count error).
  - **Form:** "causes" are incoming edges from another existing node; self-edges and dangling edges do not count.
  - **Signs:**
    - edges with a missing endpoint and self-edges get no sign warnings, because both are errors already;
    - on a `single` or `none` edge with a map, the keys are not checked further;
    - the "every level" warning ignores keys that are not levels (they get their own warning);
    - a `parent-levels` map that gives every compared level the same sign gets no warning.
  - Node messages use the trimmed name and edge messages use `node.name`, as the existing messages do.

#### Phase 52: Node simulation editor [x] (66c8a4f)

- **Goal:** the node editor's Simulation section edits shares and form, and levels keep their shares.
- **Depends on:** phase 49.
- **Owns files:** see the task graph row.
- **Contracts used:** `SimulationSection`, `equalShares`, `sharesTotal`, `hasSimulationDetails`, the store's `updateNode` and `setLevels`, the copy texts (5.9).
- **Work:**
  - the Node editor part of 5.9, with `SharesEditor.tsx` as its own component;
  - the `ListEditor` `origin` argument;
  - NodeEditor's Levels list commits through `setLevels`.
- **Tests:** `src/components` has no unit tests; phase 56 tests the editor end to end. Check it in the browser: add shares, change one, add, rename, move and remove a level, and undo.
- **Done when:** all checks pass and the browser check works in both themes.
- **Out of scope:** the edge editor, the canvas.
- **Details fixed in phase 52:**
  - `ListEditor` origins count from the list as last committed, not the list at mount. After each commit every kept row's origin becomes its new index, and rows dropped as empty become `null`, so origins always index the current `items`, as `setLevels` expects. A commit whose values match the last one but whose origins are out of order (two equal levels swapped) still calls `onCommit`.
  - Shares show for an ordinal or nominal node with at least two levels, or with one level when the node already has shares, so shares kept after removing levels down to one stay visible and removable.
  - A share input shows the stored value except while being typed in, so it follows level moves without a remount. Native number spinners are hidden so 64 px fits two decimals; a `%` in `--muted-foreground` follows the input. Each row shows the level name truncated (`flex-1`) with the input at the right.
  - The total line sits under the full-width bar (the 320 px panel has no room beside it). It is `--muted-foreground` when fine and `--warning-fg` when off by more than 0.001, with `aria-live="polite"`.
  - Bar segments for shares of 0 are left out, so there are no doubled gaps; with a total of 0 the bar is an empty `--muted` track. Segment colours are `bg-primary/35`, `/55`, `/75` and `/95`, with `rounded-sm` corners.
  - The Form field's visible label is "Form", with the info tip "About functional form" (the Type / "Variable type" pattern); the trigger's `aria-label` is "Functional form". The "none" option's internal value is `'none'`.
  - Shares is a `role="group"` labelled "Shares" with the "About shares" tip, as Levels is. The rows are a `<ul aria-label="Share list">`. Remove shares is a small ghost button aligned with the fields (`-ml-2 px-2`).

#### Phase 53: Edge simulation editor [x] (edf6c26)

- **Goal:** the edge editor's Simulation section edits sign and strength, and edge issues select their edge.
- **Depends on:** phase 49.
- **Owns files:** see the task graph row.
- **Contracts used:** `SimulationSection`, `signShape`, `signLevelsNode`, `hasSimulationDetails`, the store's `updateEdge` and `select`, the copy texts, `Issue.edgeId`.
- **Work:**
  - the Edge editor part of 5.9, with `SignEditor.tsx` as its own component;
  - the Issues part of 5.9 (`IssueList`, `IssuesDialog`, and in `TopBar.tsx` only the wiring of `onSelectEdge`).
- **Tests:** none at unit level; check in the browser:
  - a single sign;
  - per child level and per parent level, on a graph with a three-level nominal node;
  - the `none` case, and Clear sign after changing a type;
  - strength;
  - undo.
- **Done when:** all checks pass and the browser check works in both themes.
- **Out of scope:** the node editor, the canvas badge.
- **Details fixed in phase 53:**
  - `SignEditor({ edge })` reads `signShape` and `signLevelsNode` from the live graph, so a type or level change on an end, or an undo, shows at once.
  - **Sign control:** `role="radiogroup"` with three `role="radio"` buttons and `aria-checked`. Only the chosen button is in the tab order. Arrow keys move and choose, wrapping around, and clicking the chosen button does nothing. The `—` button is named "No sign", the others "Positive" and "Negative" (glyph `aria-hidden`). The single control is labelled by the visible "Sign" label.
  - **Sign styling:** a chosen Positive or Negative has a `--primary` fill and `--primary-foreground` text; a chosen `—` has a `--muted` fill and `--foreground` text, so unset rows stay quiet. Segments are 28 px high inside a 32 px `--input`-bordered group.
  - **Per-level rows:** each row has the level name (truncated, full name in `title`, `aria-hidden`) above its control, 12 px apart. The intro line uses the hint style, and the field is a `role="group"` named "Sign".
  - **Map edits:** a row reads its value from own keys only (`Object.hasOwn`). A commit rebuilds the map with `Map` and `Object.fromEntries`; other keys keep their order, stray non-level keys included, which the editor neither shows nor drops.
  - **Does not fit:** any stored sign on a `none` edge (a word or a map) counts as not fitting, so it gets the line and Clear sign; otherwise a word there could not be removed. Clear sign is a ghost button aligned with the fields (`-ml-2 px-2`).
  - **Strength:** the select's `—` value is the sentinel `none`; the trigger shows only the label, and each option's description is attached with `aria-describedby`, as in `RolePicker`.
  - **Issues:** the dialog hint reads "Click an item to select its node.", "…its edge." or "…its node or edge.", depending on what is clickable. An issue with both a `nodeId` and an `edgeId` selects the node. Edge issues are plain text unless `onSelectEdge` is passed, so `OpenDialog` is unchanged. Node select-and-close stayed inside `IssuesDialog` and the edge wiring was in `TopBar`, until phase 56 moved both into `IssuesDialog`.

#### Phase 54: Canvas sign badge [x] (4d4a014)

- **Goal:** signed edges show their badge on the canvas.
- **Depends on:** phase 49.
- **Owns files:** see the task graph row.
- **Contracts used:** `signBadge`, `FloatingEdgeData.sign`, the store's `select`.
- **Work:**
  - the Canvas part of 5.9;
  - `Canvas` passes `sign` in the edge data and includes it in its "data unchanged" comparison;
  - `FloatingEdge` draws the badge, alone or next to the evidence chip.
- **Tests:** none at unit level; phase 56 adds e2e checks. Check in the browser: a positive, a negative and a mixed edge, with and without evidence, selected and not, in both themes.
- **Done when:** all checks pass.
- **Out of scope:** images (phase 55).
- **Details fixed in phase 54:**
  - The badge and the evidence chip sit in one row (`.gc-edge-labels`, `flex items-center gap-1`), placed with `translate(-50%, -50%)` at the midpoint, so they are centred together whether one or both show. The row has `pointer-events: none`; only the badge and chip take the pointer, so the gap between them leaves the edge clickable.
  - The badge is a `<span role="img">` with `nodrag nopan`, `cursor: pointer` and `data-sign`. It is not in the tab order; the edge itself stays the keyboard target.
  - The `--primary` look follows React Flow's `selected` prop (`data-selected` on the badge). Keyboard focus on the edge does not turn the badge teal, because the badge is rendered outside the edge's SVG group.
  - On hover the badge fill becomes `--muted`, as the chip's does. Its colours change in 120 ms (0 ms with reduced motion, through the global rule in `index.css`).
  - The badge ignores path marking: it stays `--edge` on a causal or biasing path unless the edge is selected.

#### Phase 55: Image signs and reader doc [x] (d66670e)

- **Goal:** exported pictures can show sign badges, and readers have [FORMAT.md](FORMAT.md).
- **Depends on:** phase 49.
- **Owns files:** see the task graph row.
- **Contracts used:** `signBadge`, `ImageOptions`, `Scene` (4.11), 4.16 "Images", and all of 4.1 and 4.16 for the doc.
- **Work:**
  - **Images:** the `signs` option and `Scene.badges` in `imageScene.ts`; drawing them in `toSvg`, `toTikz` (`imageExport.ts`) and `sceneToPdf` (`pdfExport.ts`); the Signs checkbox in `ExportDialog.tsx` (5.9).
  - **`docs/FORMAT.md`:** the reader-facing description of the whole `.dag.yaml` format. It has:
    - a full example (the 4.16 example);
    - the field tables of 4.1 and 4.16 in reader terms;
    - the meanings of roles, types, levels, shares, form, sign and strength;
    - the reader rules: level order defines the class index and what counts as higher; the first level is the reference for `parent-levels` signs; normalise shares; ignore sign-map keys that are not levels; sort the nodes topologically yourself (file order is not topological); names are any text, so use them as given (`Kidney disease`); map roles to your own concepts (for example `outcome` → target, `latent` → hidden); `exposure`, `adjusted`, `selected` and `other` carry no simulation meaning;
    - a short Python reading example with PyYAML's `safe_load`.
- **Tests:** the `imageScene.test.ts` and `imageExport.test.ts` additions, and a `pdfExport.test.ts` case (section 9).
- **Done when:** all checks pass; FORMAT.md's example parses with `parseYaml` (checked by hand or by a test reading the fixture it quotes).
- **Out of scope:** the canvas badge (phase 54).
- **Details fixed in phase 55:**
  - The badge circle is drawn with `r` 7.5 and a 1 px line, so its outer radius is 8 (the canvas's 16 px badge, outline inside as for nodes). It sits halfway between the edge's start and its arrowhead's tip; the glyph's baseline is 4.5 px below the centre (0.375 × 12, the node text rule).
  - `Scene.badges` is `SceneBadge[]` (`{ circle, text }`), always present (`[]` without badges). Badges do not affect the legend corner choice; edges already keep the legend 8 px away.
  - SVG: the badges get their own `<g>` (12 px, weight 500, `text-anchor="middle"`) right after the edges, written only when there are badges, so existing output is byte-identical.
  - PDF: Helvetica's WinAnsi set has no minus sign (U+2212), so badges draw `−` as the en dash (WinAnsi 150). `−` in node names still becomes `?`.
  - TikZ: badge nodes come after the edges and before the legend.
  - Export dialog: Signs follows Legend (`id="export-signs"`) and is passed to `svgSize`, `toSvg`, `toTikz` and `toPdf`.
  - FORMAT.md adds these reader rules:
    - a sign that does not fit the edge's shape (any sign between two nominal nodes included) counts as missing;
    - a key for the reference level is ignored;
    - shares whose sum is 0 count as missing, and shares are read with `float()`;
    - `discrete` (now a subtype) means whole numbers, such as a count.
  - FORMAT.md's example is the file as GraphCreator writes it, so `levels: ["no", "yes"]` is quoted (YAML 1.1 safety); the 4.16 example was corrected to match. `docs/` is in `.prettierignore`, which keeps the example's flow maps byte-identical to `simulation.dag.yaml`.

### Wave 24: Simulation integration [x]

Phases: 56. Parallel: single phase. Check after the wave: all checks; the browser checks below.

#### Phase 56: Simulation integration and end-to-end tests [x]

- **Goal:** simulation details work end to end, and the spec, IDEAS.md and memory reflect it.
- **Depends on:** phases 50–55.
- **Owns files:** see the task graph row.
- **Work:**
  - write `e2e/simulation.spec.ts` and the `export.spec.ts` and `files.spec.ts` additions (section 9);
  - fix integration problems in any file of phases 49–55;
  - update the Status line, the Open issues and `docs/IDEAS.md`.
- **Done when:** all checks pass. In the browser (both app themes): the section opens and stays open after a reload; shares, form, sign and strength save to the file and come back from a share link; and the Issues dialog selects an edge from a sign warning.
- **Out of scope:** simulation code generation and sampling (IDEAS.md).
- **Details fixed in phase 56:**
  - `IssuesDialog` selects an edge and closes itself, as it does for nodes; its `onSelectEdge` prop is gone and `TopBar` no longer wires it. `IssueList` keeps its optional `onSelectEdge`, so `OpenDialog`'s error list is unchanged.
  - The e2e specs wait for Open's animated fit (the viewport transform equal in two reads 100 ms apart) before clicking measured canvas points.
  - `e2e/simulation.spec.ts` has 9 tests covering section 9's list; it also checks that sign-map keys follow level edits and that the edge editor shares the section's open state. `export.spec.ts` checks the Signs checkbox (absent without signs; on by default; two `+` and one `±` badge in the SVG for `simulation.dag.yaml`; TikZ follows it; kept when the dialog reopens). `files.spec.ts` checks the changed Save as… notes.
  - No other integration fixes were needed in phases 49–55.

### Wave 25: Equal circles, preview and lock contracts [x]

Phases: 57. Parallel: single phase. Check after the wave: all checks. In the app, every circle has the same size and a long name has a smaller font on the canvas (images follow in phase 61). Nothing else is visible yet.

#### Phase 57: Equal circles, preview and lock contracts [x] (7de608f)

- **Goal:** the size contract of 5.7.6, the `locked` file key, the store guards, `namePreview` and the texts of 4.17 exist, so wave 26 can build the canvas, the editors, the rail and the images in parallel.
- **Depends on:** phase 56.
- **Owns files:** see the task graph row.
- **Contracts used:** `Graph` (3.2), the YAML rules (4.1), the store and history (4.6, 4.10), the UI store pattern (4.7), `replaceGraph` and the lesson store (4.8).
- **Work:**
  - **`nodeSize.ts`:** 5.7.6 for real, with the starting values. Remove the old exports.
  - **Callers:** replace `nodeDiameter(…)` with `NODE_DIAMETER_PX` and `wrapLabel` with `nodeLabel` everywhere (4.17 "Size"). In the UI and image files this is mechanical, with one exception: `CircleNode` already sets the label's `font-size` and `line-height` (1.25 × size) inline from `nodeLabel`, so the canvas never overflows. Image text keeps its fixed 13 px until phase 61. Regenerate the image snapshots (`npx vitest -u`) and look at a few to check the circles.
  - **`graphStore.ts`:** remove the rename shift; add `setLocked` and the guards (4.17 "Store").
  - **`graph.ts`, `schema.ts`, `yaml.ts`:** `Graph.locked` and the file key (4.17 "File"). Add the fixture `locked.dag.yaml`.
  - **`uiStore.ts`:** `namePreview`.
  - **`copy.ts`:** `GRAPH_LOCK`.
  - **`docs/FORMAT.md`:** a `locked` row in the top-level table: "An editor setting: GraphCreator does not let people add, delete or edit the variables. It has no causal or simulation meaning; readers can ignore it."
- **Tests:** the `nodeSize.test.ts` rewrite, and the additions to `layout.test.ts`, `yaml.test.ts`, `graphStore.test.ts`, `uiStore.test.ts` and `copy.test.ts` (section 9). Adjust the exchange-format tests whose expected centres change.
- **Done when:** all checks pass. Existing e2e tests that click measured points may need new coordinates; fix them here only as far as the build needs, and leave new e2e tests to phase 62.
- **Out of scope:** the font size in images, the preview, the toggle and the locked editor.
- **Details fixed in phase 57:**
  - `nodeLabel` keeps words whole while it looks for a font size, and breaks one only in the fallback (5.7.6 step 3). A broken word is not truncation: `truncated` is true only when text is dropped for an ellipsis, which takes a name of about 70 characters.
  - `lineHeightPx(fontSize)` is exported for the canvas and the images. `CircleNode` sets only `font-size` inline, because `canvas.css` gives `.gc-circle` a unitless `line-height: 1.25`.
  - The store guards `addNodeAt`, `renameNode`, `connect` and `removeSelection`, which do not go through `commit` or need their own answer; the other actions are stopped by the `commit` backstop.
  - `setLocked` bypasses `commit` (which would refuse it) and records through `record` directly.
  - `EdgeCheck.reason` gained `'locked'` (4.17), so `connect` can report it.
  - The exchange-format round-trip tests skip `locked.dag.yaml`, as they already skip `simulation.dag.yaml`.
  - The `pos` of every node is now the top-left of a 96 px square, so the centres in the GML, DOT and networkx examples of 4.15 changed; the examples in this spec and in the tests were updated with them. `src/model/__fixtures__/formats/reference.json` was regenerated with `scripts/check-formats.py` on the same tool versions it already recorded, and only coordinates changed.
  - The image snapshots were regenerated. Image text still uses a fixed 13 px, so a long name overflows its circle in an exported image until phase 61.
  - Existing e2e tests that assert circle sizes, export sizes or the old rename shift were updated; `canvas.spec.ts`'s rename test now checks that the circle keeps its size and gets an 11.5 px font.

### Wave 26: Equal circles, preview and lock parts [x]

Phases: 58, 59, 60, 61. Parallel: all four, one sub agent each in its own worktree; their files are disjoint. Land them in the order 58, 59, 60, 61. Parallel e2e runs need `CI=1` and a lock, as in wave 12: `CI=1 flock <one shared lock file> npm run test:e2e`. Check after the wave: all checks.

#### Phase 58: Canvas: equal circles, preview and lock [x] (eedb9e6)

- **Goal:** circles show their label at its own font size, follow the name being typed, and the canvas respects the lock (5.2, 5.3, 5.10).
- **Depends on:** phase 57.
- **Owns files:** see the task graph row.
- **Work:**
  - `syncFlow` takes `namePreview` in its overlay. A node's data carries the shown name (the preview's trimmed draft when it is non-empty, otherwise the stored name). The reuse check compares the shown name.
  - Nodes are `NODE_DIAMETER_PX` wide and high. `measured` is kept across renames, since the size no longer changes.
  - `CircleNode` renders `nodeLabel` of the shown name (phase 57 set up the inline font size), with `title` when truncated. The accessible name uses the shown name.
  - **Lock:** with `graph.locked`, `<ReactFlow>` gets `nodesDraggable={false}`, `nodesConnectable={false}` and `deleteKeyCode={null}`, and `onDoubleClick`, the Add-tool `onPaneClick` and `onDelete` return early (5.10). The store guards stay the backstop.
- **Tests:** the Canvas unit tests (if any) and existing e2e tests keep passing; the new end-to-end coverage is phase 62's.
- **Done when:** all checks pass. In the browser, typing in the Name field changes the circle at once, Escape restores it, and a locked graph adds no node on double-click, cannot be dragged and starts no connection.

#### Phase 59: Editors: preview and lock [x] (647120e)

- **Goal:** the Name field drives the preview (5.3), and a locked graph shows read-only editors and disables the adjusted-set controls (5.10).
- **Depends on:** phase 57.
- **Owns files:** see the task graph row.
- **Work:**
  - `NodeEditor`: the Name `onChange` sets or clears `namePreview`. `commitName` and `revertName` clear it as 5.3 says, and an unmount effect clears it.
  - Both editors under a lock: the note under the header, every field disabled (text fields `readOnly`), the Simulation section's controls disabled, and the Delete node and Delete edge buttons disabled with their tooltips (5.10).
  - `RolePicker`, `ListEditor`, `SharesEditor` and `SignEditor` gain `disabled?: boolean`. `ListEditor` makes its inputs read-only and disables all of its buttons.
  - `AnalysisPanel`: the adjusted-set controls are disabled, with `GRAPH_LOCK.reason`.
- **Tests:** component behaviour is covered end to end in phase 62; keep the existing tests passing.
- **Done when:** all checks pass. In the browser, a locked graph's node and edge editors show the note and change nothing, and their text can still be selected.

#### Phase 60: Rail lock toggle and locked top bar [x] (f113ab5)

- **Goal:** the lock toggle, the disabled rail buttons and the read-only graph name of 5.10.
- **Depends on:** phase 57.
- **Owns files:** see the task graph row.
- **Work:**
  - `ToolRail`: the divider and the toggle after Redo; Add node, Connect and Auto-layout disabled with their tooltips; the toggle disabled during a lesson. Switching the lock on with the Add or Connect tool active sets the tool to Select and clears the picked connect source.
  - `useToolShortcuts`: N, C and L do nothing while locked, and `addNodeAtCentre` and the auto-layout action return early.
  - `TopBar`: the graph name input is `readOnly` with `GRAPH_LOCK.reason` as its `title`.
- **Done when:** all checks pass. In the browser, the toggle shows its state, survives a reload, and Add node, Connect, Auto-layout, their shortcuts and the graph name do nothing while locked.

#### Phase 61: Images with equal circles [x] (e689d99)

- **Goal:** SVG, PNG, PDF and TikZ draw equal circles with each label at its own font size, and the 5.7.6 constants are tuned.
- **Depends on:** phase 57.
- **Owns files:** see the task graph row.
- **Work:**
  - `imageScene`: each node's text takes `nodeLabel(name).fontSizePx`, with a line pitch of 1.25 × the size and the baseline rule of 4.11 scaled from 13 px.
  - `toSvg` and `sceneToPdf` write the per-node size. In TikZ, each node gets `font=\sffamily\fontsize{<0.75·s>}{<0.75·1.25·s>}\selectfont`.
  - Tune `NODE_DIAMETER_PX`, `LABEL_FONT_MIN_PX`, `LABEL_FONT_MAX_PX` and the inset by looking at exported SVGs (with the embedded Plex font) of the fixtures and of long names such as `Antihypertensive medication use`. Text must not touch the outline at any size, and the circles should not look empty for short names. Update the constants, the 5.7.6 example table and its unit tests together.
  - Regenerate the snapshots and review them.
- **Done when:** all checks pass, and the exported SVG of `smoking.dag.yaml` matches the canvas.

### Wave 27: Equal circles, preview and lock integration [x]

Phases: 62. Parallel: single phase. Check after the wave: all checks; the browser checks below.

#### Phase 62: Equal circles, preview and lock: integration and end-to-end tests [x]

- **Goal:** the three changes work end to end, and the spec reflects them.
- **Depends on:** phases 58–61.
- **Owns files:** see the task graph row.
- **Work:**
  - write `e2e/graph-lock.spec.ts` and the `canvas.spec.ts` and `files.spec.ts` additions (section 9);
  - fix integration problems in any file of phases 57–61;
  - update the Status line and the Open issues ("Text measurement", "Circle positions in older files").
- **Done when:** all checks pass. In the browser (both app themes):
  - all circles are equal, and long names fit or are truncated with a tooltip;
  - typing a name updates the circle at once, and Escape and undo behave as 5.3 says;
  - a locked graph refuses every change of 5.10 (nodes, arrows, simulation details, dragging, auto-layout and the graph name), and the lock survives Save → Open, a reload and a share link;
  - a lesson started from a locked graph works, and the graph comes back locked;
  - exported SVG, PDF and TikZ match the canvas.
- **Out of scope:** showing edge annotations on the canvas (GitHub #6) and an alternative visual style (#7).
- **Details fixed in phase 62:**
  - **The one integration problem:** phases 58 and 59 together left the preview up after a refused rename, so the canvas showed two circles with the same name while the error said that name was taken. `NodeEditor` now clears the preview on a failed commit, and 5.3 says so.
  - `LockNote` and `LockTip` are exported from `NodeEditor.tsx` and used by `EdgeEditor.tsx` and `AnalysisPanel.tsx`, because phase 59 could only touch the files it owned. They would sit better in a file of their own.
  - `e2e/graph-lock.spec.ts` seeds `locked.dag.yaml` through the autosave key for the tests that start locked. Dragging a locked circle pans the canvas, so the test reads the stored positions instead of the circle's place on screen, and a read-only field takes `page.keyboard.type`, not `fill`.
  - `e2e/simulation.spec.ts`'s sign-badge test failed twice under a full parallel run and passed every time on its own and on retry; it is flaky, not broken.

### Wave 28: Per-level sign contracts [x]

Phases: 63. Parallel: single phase. Check after the wave: all checks. In the app the editor still hides the parent's first level (phase 64 fixes that), but a sign on it no longer warns.

#### Phase 63: Per-level sign contracts [x] (7114841)

- **Goal:** the sign meaning of 4.16 ("Levels in signs", `parent-levels`) for real in the model, the validator and the texts, so the editor and the reader doc can follow in parallel.
- **Depends on:** phase 62.
- **Owns files:** see the task graph row.
- **Contracts used:** `GNode`/`GEdge` and `updateEdge` (3.2), `Issue` (3.3), the sign helpers (4.16 "Helpers"), the warnings of 4.4 and 4.16, the tooltip rules (5.3, 5.7.8).
- **Work:**
  - **`simulation.ts`:** add `hasClasses`; `signShape` uses it for the parent and keeps `hasThreeOrMoreClasses` for the child and for `none`, with the child's precedence unchanged; add `signLevelMap` and `signFits` (4.16 "Helpers"). `hasThreeOrMoreClasses`, `signLevelsNode`, `signBadge`, `equalShares`, `sharesTotal`, `setLevels` and `hasSimulationDetails` keep their behaviour.
  - **`validate.ts`:** in `signWarnings`, drop the reference-level warning, and warn about a word on a level shape only when `signLevelMap` is `undefined`. The `none`, map-on-`single`, unknown-key and `child-levels` all-same warnings stay as they are, and the first level is now a valid key.
  - **`copy.ts`:** the new `FIELD_TIPS.sign` (5.9 "Copy").
  - **`simulation.dag.yaml`:** sign all three wound classes, as the 4.16 example now does. `yaml.ts` needs no change: `writeSign` already orders keys by `signLevelsNode`'s levels.
- **Tests:** the phase 63 additions to `simulation.test.ts`, `validate.test.ts`, `yaml.test.ts` and `copy.test.ts` (section 9).
- **Done when:** all checks pass. Existing e2e sign tests may need the new shapes; fix them here only as far as the suite needs, and leave new e2e tests to phase 66.
- **Out of scope:** the editor rows, `docs/FORMAT.md`, and any change to the badge, the images or the exchange formats.

### Wave 29: Per-level sign parts [x]

Phases: 64, 65. Parallel: both, one sub agent each; their files are disjoint. Land them in the order 64, 65. Check after the wave: all checks.

#### Phase 64: Sign editor per level [x] (7114841)

- **Goal:** the edge editor asks for a sign on every level of a nominal cause (5.9 "Edge editor").
- **Depends on:** phase 63.
- **Owns files:** see the task graph row.
- **Contracts used:** `signShape`, `signLevelsNode`, `signLevelMap`, `signFits` (4.16), the editor rules of 5.9 and the lock (5.10).
- **Work:** replace the component's local `signFits` and map reading with the model's `signFits` and `signLevelMap`, read from the live store as `shape` and `levelsNode` already are; show one row per level for `parent-levels` (no more `slice(1)`) under the new intro line; commit each row against `signLevelMap`, so a shorthand word is kept when the first row is set. `SignControl`, the info tip, the `none` line, the mismatch branch and the `disabled` wiring are unchanged.
- **Tests:** none of its own; covered by phase 66.
- **Done when:** all checks pass, and in the app a three-level cause shows three rows and a two-level cause two.
- **Out of scope:** the Strength field, `NodeEditor` and the canvas.
- **Details fixed in phase 64:** the component reads `s.graph` once and calls the helpers in render, instead of one store selector per helper. `signLevelMap` builds a fresh object for the two-level shorthand, which a Zustand selector compares by identity and so sees as a new value on every render, which loops the editor.

#### Phase 65: Per-level signs in the reader doc [x] (7114841)

- **Goal:** [FORMAT.md](FORMAT.md) describes the new sign meaning, so simulators read it correctly.
- **Depends on:** phase 63.
- **Owns files:** see the task graph row.
- **Contracts used:** 4.16 in full.
- **Work:** in "Types and levels" replace the reference-level rule with the two thresholds of 4.16; in "Sign" rewrite the shape table's `parent-levels` row and the `Wound class → SSI` walk-through, document the two-level word shorthand, and say that any combination of signs is allowed and that a reader needing the level effects to cancel out centres them itself; in "Reading rules" replace "The first level is the reference" with the new reading, noting that a map written before this change may lack the first level, which simply counts as unspecified; update the Python example's `sign()` (the two-or-more-levels test, all the cause's levels, and the shorthand).
- **Tests:** none; prose only.
- **Done when:** the doc matches 4.16, and the example script runs on `simulation.dag.yaml`.
- **Out of scope:** code, and a JSON Schema (section 10).

### Wave 30: Per-level signs integration [x]

Phases: 66. Parallel: single phase. Check after the wave: all checks.

#### Phase 66: Per-level signs: integration and end-to-end tests [x] (7114841)

- **Goal:** the whole change works in the browser and is covered end to end.
- **Depends on:** phases 64 and 65.
- **Owns files:** see the task graph row.
- **Work:** the `e2e/simulation.spec.ts` tests of section 9, the badge counts in `e2e/export.spec.ts` (the fixture's `Wound class → SSI` edge is mixed now that its first level is signed), fixes anywhere in phases 63–65, and this spec's Status line and Open issues.
- **Tests:** section 9's phase 66 bullet, and the whole suite.
- **Done when:** all checks pass and the walk-through of 4.16 can be reproduced in the app: a three-level cause signed on every level, saved and reopened unchanged.

### Wave 31: Display contracts [x]

Phases: 67. Parallel: single phase. Check after the wave: all checks. The app looks and works as before: nothing reads the new state yet.

#### Phase 67: Display contracts [x] (bc64f88)

- **Goal:** the types, helpers, colours, store state and texts of 4.18, so the panel, the canvas and the images can be built in parallel.
- **Depends on:** phase 66.
- **Owns files:** see the task graph row.
- **Contracts used:** 4.7, 4.11, 4.14 (the stored-switch pattern), 4.16, 5.7.2, 5.7.8.
- **Work:**
  - **`src/lib/display.ts`** (new, + `display.test.ts`): everything in 4.18 "Contracts".
  - **Colours:** `--sign-positive` and `--sign-negative` in `src/index.css` (`:root` and `.dark`, plus their `--color-…` theme entries), checked in `theme.test.ts`; `positive` and `negative` in `EXPORT_PALETTES`, checked in `palette.test.ts`.
  - **`uiStore.ts`:** `display`, `setDisplay`, `readDisplay`, `writeDisplay`, `DISPLAY_STORAGE_KEY` (4.18 "UI store").
  - **`canvas/types.ts`:** the optional fields of 4.18 "Canvas data".
  - **`imageScene.ts`, `imageExport.ts`:** the `ImageOptions`, `toTikz` options and `Scene` additions of 4.18 "Images" as types only: `marks` is always `[]` and no circle gets `dash`. The writers accept and ignore the new options.
  - **`copy.ts`:** the texts of 4.18 "Copy".
- **Tests:** section 9's phase 67 bullets.
- **Done when:** all checks pass and every image snapshot is unchanged.
- **Out of scope:** drawing anything new, the panel and the dialog.

### Wave 32: Display parts [x]

Phases: 68, 69, 70. Parallel: all three, one sub agent each; their files are disjoint. Land them in the order 70, 69, 68 (the dialog last, so it shows what the images can draw). Check after the wave: all checks; in the browser the six switches change the canvas, and an export matches it.

#### Phase 68: Display section and Export dialog [x] (d06189d)

- **Goal:** the Display section and the slimmer Export dialog of 5.11.
- **Depends on:** phase 67.
- **Owns files:** see the task graph row.
- **Contracts used:** 4.18 "UI store" and "Copy", 5.11 "Display section" and "Export dialog", `InfoTip` (5.3).
- **Work:** the new `DisplaySection.tsx`, mounted by `SidePanel.tsx` above `PanelHelp`; `ExportDialog.tsx` without Signs, passing `uiStore.display`. In `e2e/export.spec.ts`, replace the Signs checkbox test with one that sets Signs through the Display section (or the stored preference) and checks the badges in the SVG and TikZ.
- **Tests:** the e2e change above; the rest in phase 71.
- **Done when:** all checks pass.
- **Out of scope:** the canvas, the scene and the writers.

#### Phase 69: Canvas display [x] (ae4b0e4)

- **Goal:** the canvas shows the display options (5.11 "Canvas").
- **Depends on:** phase 67.
- **Owns files:** see the task graph row.
- **Contracts used:** 4.18 "Contracts", "Colours" and "Canvas data", 5.7.7, 5.11 "Canvas".
- **Work:** `Canvas.tsx` fills the data; `FloatingEdge.tsx` tone, width and marker size; `CircleNode.tsx` marks, the moving untyped dot and `data-dashed`; `canvas.css`. The canvas sign badge now needs Signs on, so the badge tests in `e2e/simulation.spec.ts` switch Signs on first (through the stored preference `graphcreator:display` before the page loads, or the Display section once phase 68 has landed).
- **Tests:** the e2e change above; the rest in phase 71.
- **Done when:** all checks pass, and in the browser each option changes the canvas in both themes while path marking, hover and selection still win.
- **Out of scope:** the side panel, the Export dialog and the images.

#### Phase 70: Images with display options [x] (f56f2ac)

- **Goal:** SVG, PNG, PDF and TikZ draw the display options and the legend rows (4.18 "Images").
- **Depends on:** phase 67.
- **Owns files:** see the task graph row.
- **Contracts used:** 4.11, 4.16 "Images", 4.18 "Contracts", "Colours" and "Images".
- **Work:** `imageScene.ts` (tones, widths, heads, badge colours, marks, dashed latent, the legend rows and their merging, the wider legend), `toSvg` and `toTikz` in `imageExport.ts`, `pdfExport.ts`; new snapshots for a graph with every option on, with and without the legend, in both themes.
- **Tests:** section 9's phase 70 bullets.
- **Done when:** all checks pass, the existing snapshots are unchanged, and the new SVG, PDF (checked with `pdftoppm`) and TikZ look like the canvas.
- **Out of scope:** the dialog and the canvas.

### Wave 33: Display integration [x]

Phases: 71. Parallel: single phase. Check after the wave: all checks.

#### Phase 71: Display integration and end-to-end tests [x]

- **Goal:** the whole change works in the browser and is covered end to end.
- **Depends on:** phases 68, 69 and 70.
- **Owns files:** see the task graph row.
- **Work:** `e2e/display.spec.ts` (section 9), fixes anywhere in phases 67–70, this spec's Status line and Open issues, and an IDEAS.md entry for display settings stored in the graph file.
- **Tests:** section 9's phase 71 bullet, and the whole suite.
- **Done when:** all checks pass, and `simulation.dag.yaml` with every option on looks the same on the canvas and in an exported SVG, PNG and PDF, in light and dark.

### Wave 34: Technical restyle [x]

Phases: 72. Parallel: single phase. Check after the wave: all checks.

#### Phase 72: Technical restyle [x]

- **Goal:** the interface no longer has the stock shadcn look; it follows 5.7.3 and 5.7.4. Palette, layout and behaviour do not change.
- **Depends on:** phase 71.
- **Owns files:** see the task graph row.
- **Work:**
  - `npm install @fontsource/hanken-grotesk @fontsource/jetbrains-mono` and uninstall the two IBM Plex packages; fonts, the collapsed radius scale, `--float-shadow` and the utilities `gc-label` and `gc-title` in `src/index.css`; the unused `--sidebar-*` and `--chart-*` variables are removed.
  - The primitives in `src/components/ui/` restyled in place (5.7.4 Controls); `tabs.tsx` loses its variants.
  - Top bar, rail, side panel, dialogs, lesson panel and saved indicator use the new type roles. Uppercase comes from CSS only.
  - `BASELINE` 0.34 and the legend's `CHAR_WIDTH` 0.55 in `imageScene.ts`; the font family and embedded font in `imageExport.ts` and `ExportDialog.tsx`; `nodeSize.ts` is unchanged (5.7.6).
- **Tests:** updated metric expectations in `imageScene.test.ts` and `imageExport.test.ts`, and the image snapshots.
- **Done when:** all checks pass, and the app in light and dark shows 2 px corners, underline tabs and mono labels, with circles and exports as before apart from the font.

### Wave 35: Sidebar layout [x]

Phases: 73, 74, 75, 76, 77, 78, 79. Parallel: no, each follows the one before. Check after the wave: all checks.

#### Phase 73: Sidebar layout [x]

- **Goal:** the screen follows 5.1 as it reads since phase 73. No control is added or removed, and none changes its name, shortcut or behaviour.
- **Depends on:** phase 72.
- **Owns files:** see the task graph row.
- **Work:** the components of 5.1; `uiStore.sidebarCollapsed` with its `localStorage` key; the lock note and the Undo lesson step name the new places; the end-to-end fixtures `topBar` and `rail` both become the whole shell (`[data-shell]`, which leaves out dialogs and menus), and the saved indicator is looked up in the sidebar.
- **Tests:** the existing suites, with the fixture changes above.
- **Done when:** all checks pass, in light and dark, expanded and collapsed, and during a lesson.

#### Phase 74: Resizable panels [x]

- **Goal:** the panel borders are dragged instead of a collapse button being clicked (5.1, Resizing); the header has no label above the graph name; the saved indicator floats on the canvas.
- **Depends on:** phase 73.
- **Owns files:** see the task graph row.
- **Tests:** `panelSize.test.ts` (clamp, snap, stored widths); `smoke.spec.ts` drags both borders, checks the snap to 56 px, that it survives a reload, and that a key opens it again.
- **Done when:** all checks pass.

#### Phase 75: Getting started and Lessons buttons [x]

- **Goal:** 5.7.11 as it reads since phase 75.
- **Depends on:** phase 74.
- **Owns files:** see the task graph row.
- **Tests:** `welcome.spec.ts`: Getting started opens the lesson panel and no slides; the other suites start the tour and open the Lessons dialog with the new buttons.
- **Done when:** all checks pass.

#### Phase 76: Sidebar resizing during a lesson [x]

- **Goal:** the sidebar border can be dragged during a lesson (5.1, Icons-only sidebar). Fixes the handle being left out while a lesson ran.
- **Depends on:** phase 75.
- **Owns files:** see the task graph row.
- **Tests:** `lesson.spec.ts`: the tour starts at 56 px, a drag widens the sidebar, a drag to the edge snaps it back, a key opens it, and closing the lesson restores 208 px.
- **Done when:** all checks pass.

#### Phase 77: Resizable lesson panel [x]

- **Goal:** the lesson panel's border can be dragged (5.1, Resizing).
- **Depends on:** phase 76.
- **Owns files:** see the task graph row.
- **Tests:** `lesson.spec.ts`: a drag widens the panel, it stops at 240 px (and, until phase 78, at 480 px), an arrow key adds 16 px, and the width is kept for the next lesson.
- **Done when:** all checks pass.

#### Phase 78: Free panel widths, side panel snaps shut [x]

- **Goal:** 5.1, Resizing: "Widest" and "Side panel snap".
- **Depends on:** phase 77.
- **Owns files:** see the task graph row.
- **Tests:** `panelSize.test.ts` (`snapSidePanel`, `widestPx`); `smoke.spec.ts`: the side panel and the sidebar each widen until the centre column is 240 px, the side panel snaps to the 28 px strip, stays shut after a reload, and the button opens it; `lesson.spec.ts`: the lesson panel widens until the centre column is 240 px.
- **Done when:** all checks pass.

#### Phase 79: Edges, not arrows [x]

- **Goal:** the wording rule of 5.7.8, "Edges, not arrows", in the header count, the tips of `copy.ts` and every lesson.
- **Depends on:** phase 78.
- **Owns files:** see the task graph row.
- **Tests:** the lesson text tests against `docs/LESSONS.md`, and the end-to-end tests that quote the tips and lesson titles.
- **Done when:** all checks pass.

## 9. Tests

- `src/model/graph.test.ts`: `newId` and `defaultNodeName` pick the smallest unused value; `addNode` returns a new graph and leaves the input unchanged; `renameNode` trims, refuses empty and duplicate names (case-sensitive: `Age` vs `age` allowed) and keeps edges; `updateNode` clears `levels`/`unit` when the type changes; `removeNodes` removes incident edges; `canAddEdge` returns `self`, `duplicate` and `cycle` with the exact messages, including the cycle path text; `addEdge` creates an edge with `evidence: []`.
- `src/model/cycle.test.ts`: `findCycle` returns null for acyclic graphs (including diamonds and disconnected parts) and a correct closed path otherwise; `findPath` finds directed paths only.
- `src/model/validate.test.ts`: each error and warning in 4.4 is produced with its exact message; a clean graph gives none.
- `src/model/yaml.test.ts`: canonical round trip of `smoking.dag.yaml`; defaults (missing role → `other`, missing nodes/edges → empty); each invalid fixture gives the expected messages and **all** problems are listed at once; YAML syntax errors carry a line number; unknown schema and missing schema messages; missing positions trigger layout and the warning; `fileSlug` cases (`"Smoking & BW"` → `smoking-bw`, empty → `graph`).
- `src/model/layout.test.ts`: every node gets integer positions; parents are left of children; same input gives the same output.
- `src/model/dagitty.test.ts`: each fixture parses to the expected names, roles, edges and positions; quoted ids and `label` become names; chains, `<-` and groups expand correctly; rejected fixtures give the specified line-numbered errors; unknown attributes give warnings; `toDagittyIds` handles spaces, punctuation, non-ASCII, empty names and collisions (`a b`, `a_b` → `a_b`, `a_b_2`); `toDagitty` output for the 4.1 graph equals the example in 4.2; round trip `parseDagitty(toDagitty(g))` preserves names, roles, edges and positions within 0.1 px.
- `src/model/validate.test.ts` (phase 3 addition): node-specific warnings carry the node's `nodeId`.
- `src/store/graphStore.test.ts`: every action in 4.6 delegates to the model and replaces `graph` without mutating it; `addNodeAt` selects the new node and sets `focusNameOf`; `connect` returns the `EdgeCheck` and only adds valid edges; `removeSelection` clears a removed selection; `replaceGraph` clears selection and `focusNameOf`; `setGraphName('  ')` clears the name.
- `src/store/autosave.test.ts` (with a fake storage): changes are written as `toYaml` text at most every 500 ms; a stored graph is restored on start; corrupt text falls back to an empty graph; a storage that throws only disables autosave.
- `e2e/smoke.spec.ts`: the app loads with title `GraphCreator` and no console errors.
- `e2e/canvas.spec.ts`: double-click adds "Node 1"; connecting two nodes adds an edge; closing a cycle shows the cycle toast; Delete removes a node and its edges; reload restores the graph.
- `e2e/editing.spec.ts`: rename refuses a duplicate name; setting type to ordinal shows the levels editor and the hint; switching to quantitative hides levels and shows unit; the warning badge count drops when a node gets a type; edge evidence can be added.
- `e2e/files.spec.ts`: Save (from phase 20: Save, then Download in its dialog) downloads a `.dag.yaml` whose text parses back to the same graph; Open of `cycle.dag.yaml` shows the error dialog and leaves the graph unchanged; dagitty import of `confounding.dagitty.txt` creates its nodes and edges; importing `bidirected.dagitty.txt` shows the error; dagitty export text matches `toDagitty`.

Redesign (phases 10–16):

- `src/lib/theme.test.ts` (phase 10): every token pair in 5.7.2 meets its ratio in both `:root` and `.dark`.
- `src/model/nodeSize.test.ts` (phase 10; rewritten in phase 57): the examples in 5.7.6; a short name gets `LABEL_FONT_MAX_PX`; the font size never goes below `LABEL_FONT_MIN_PX` and moves in 0.5 px steps; every line of every result fits its chord (the fit test of 5.7.6, checked independently in the test); at equal font size, fewer lines win; a single word too wide at the minimum size is hard-split; a name that cannot fit is truncated with "…" and `truncated: true`; leading and trailing spaces are ignored.
- `src/model/layout.test.ts` (phase 10 addition; phase 57): node boxes are `NODE_DIAMETER_PX` square and positions are the top-left of the square.
- `src/store/graphStore.test.ts` (phase 10 addition): renaming `Age` to `Maternal smoking during pregnancy` keeps the circle's centre (pos shifts by −34 on both axes); a failed rename leaves `pos` unchanged.
- `src/store/uiStore.test.ts` (phase 10): `setTool` clears `connectFrom`; `openWelcome` resets the slide to 0; `setWelcomeSlide` clamps to 0..3.
- `src/store/lessonStore.test.ts` (phase 10): `start('tour')` sets the user's graph aside and loads an empty graph; `next` does nothing until the step is done; `back` stops at 0; `exit` and finishing restore the user's graph exactly; starting an unknown lesson throws; starting while a lesson runs exits the old one first.
- `src/lessons/tour.test.ts` (phase 10): each step's `isDone` is false on the graph before the action and true after it (an added node, a rename to `Smoking`, an edge, an exposure role).
- `src/lib/geometry.test.ts` (phase 11): horizontal and diagonal endpoints with the 2 px gap; swapping source and target mirrors them; coincident centres return null.
- `src/lib/welcome.test.ts` (phase 14): unwelcomed by default; `markWelcomed` then `hasBeenWelcomed` is true; storage that is null or throws gives false and no exception.
- `src/store/autosave.test.ts` (phase 16 addition): no writes while a lesson is active; a pending write is flushed when a lesson starts; the user's graph is written again after exit; the status is `blocked` without storage and `paused` during a lesson.
- `e2e/editing.spec.ts` (phase 13 update, phase 16 update): option labels, the help text, info tooltips open on focus; from phase 16, the role is checked through `data-role`.
- `e2e/canvas.spec.ts` (phase 16 update): double-click adds a circle; dragging from the rim connects; connect mode (C, then two clicks) adds an edge; the add tool (N, then a click) adds a node; renaming to a long name makes the circle bigger; an edge with evidence shows the chip with its count.
- `e2e/welcome.spec.ts` (phase 16): a first visit shows slide 1; "Get started" closes the slides and they stay closed after a reload; Lessons reopens them at slide 1; "Take the tour" opens the lesson panel.
- `e2e/lesson.spec.ts` (phase 16): the tour's Next button enables only after each action; Finish restores the user's earlier graph; the practice graph is never written to `graphcreator:current`; New and Open are disabled during the lesson.
- `e2e/smoke.spec.ts` (phase 16 update): the top bar and the "Canvas tools" rail render; with `colorScheme: 'dark'` emulated, `<html>` has the class `dark` and there are no console errors.
- `e2e/smoke.spec.ts` (phase 17 update, replaces the dark test above): with `colorScheme: 'dark'` emulated the app starts light; the Dark mode button (`aria-pressed`) adds `dark` to `<html>` and React Flow and gives the canvas the dark `--canvas` colour; the choice survives a reload; clicking again returns to light; no console errors.
- `src/model/fileFormat.test.ts` (phase 18): every YAML and dagitty fixture is recognised from its text alone; headerless dagitty is dagitty; `.yaml`/`.yml` names force YAML; YAML keys are found after comments; `parseGraphText` returns the right parser's result and errors.
- `src/store/graphStore.test.ts` (phase 18 addition): `focusName` selects the node and sets `focusNameOf` without changing `graph`.
- `src/store/themeStore.test.ts` (phase 19): `readTheme` is light by default, with null storage, for unknown values and for a throwing storage, and dark only for `'dark'`; `writeTheme` stores under `graphcreator:theme` and ignores null or throwing storage; the store starts light without a DOM and `setTheme` switches it.
- e2e (phase 18): the top bar shows New, Open…, Save, Save as…, Help and Dark mode (`smoke`); Help reopens the slides (`welcome`, `lesson`); during a lesson New and Open… are disabled and both Save as… items work (`lesson`); `files`: Open file… with `smoking.dag.yaml` (warning toast) and with `confounding.dagitty.txt` (5 nodes, 7 edges, roles, `Opened with 5 warnings`), a cycle file lists its error in the dialog and keeps the graph, pasted YAML opens, pasted dagitty over a graph asks first, pasted bidirected dagitty shows the line-numbered error, both Save as… dialogs show the exact text and download the right file; `canvas`: double-clicking a circle focuses its name with the text selected, adds no node, and typing plus Enter renames it.

Wave 12 (phases 21–23):

- `src/store/graphStore.test.ts` (phase 21 addition): each recording action pushes exactly one entry and clears `future`; no-op actions (failed rename and connect, equal patches, same positions, removing nothing, the same name) push nothing and keep the same `graph` object; `undo` then `redo` returns the identical graph objects; `past` stops at `HISTORY_LIMIT` and drops the oldest; `replaceGraph` empties both stacks; `moveNodes` with three moves is one step; `undo` keeps a selection that still exists, clears one that does not, clears `focusNameOf` and increments `revision`; `undo` and `redo` on empty stacks change nothing.
- `e2e/undo.spec.ts` (phase 21): add a node, Ctrl+Z removes it, Ctrl+Shift+Z and Ctrl+Y bring it back; the rail's Undo and Redo do the same and are disabled at the ends; renaming a node and undoing while it stays selected shows the old name in the side panel; a box-selected two-node drag is undone in one step; Ctrl+Z while typing in the name field does not change the graph; after a reload Undo is disabled; the undone state is what autosave stores.
- `src/lib/imageExport.test.ts` (phase 22): `EXPORT_PALETTE` equals the `:root` tokens in `index.css`; for `smoking.dag.yaml`, `toSvg` has one `<circle>` per node, one `<text>` (or `<tspan>`) per wrapped line, one line and one arrowhead per edge, the size from `svgSize`, the `<title>`, and the `@font-face` only with `fontDataUrl`; names with `<`, `&` and quotes are escaped; an empty graph gives a valid empty SVG; `toTikz` has the header comments, one `\node` per node and one `\draw` per edge, only the colours in use, LaTeX-escaped names (`R&D_1 %`, which `wrapLabel` split into two lines, gave `R\&D\_1\\\%`; phase 57 updates this case, since `nodeLabel` keeps it on one line) and wrapped lines joined by `\\`; `imageFileName` gives `smoking-and-birth-weight.svg|.png|.tex` and `graph.svg` without a name.
- `e2e/export.spec.ts` (phase 22): with no nodes the dialog shows the empty message and Download is disabled; with `smoking.dag.yaml` open, SVG shows the preview and downloads `<slug>.svg` starting with `<svg`; PNG with Scale 2× shows the pixel size and downloads a file starting with the PNG signature (`89 50 4E 47`); TikZ shows the code, Copy toasts, and Download gives `<slug>.tex` equal to the textarea text.
- `src/lib/shareLink.test.ts` (phase 23): `decodeShare(SHARE_PREFIX + await encodeShare(g))` returns a graph whose `toYaml` equals `g`'s for `smoking.dag.yaml` and the empty graph; the payload uses only `A–Z a–z 0–9 - _`; `shareUrl` uses the given base; a hash without the prefix gives null; a damaged or truncated payload gives the exact damaged-link message; a valid payload of invalid YAML gives `parseYaml`'s errors.
- `e2e/share.spec.ts` (phase 23, with clipboard permissions granted): Share copies a URL starting with the page URL and `#g=` and toasts; opening that URL in a fresh context (empty storage) shows the graph, the toast, no welcome slides and no fragment in the address bar; opening it over a different stored graph shows the dialog, Keep my graph keeps the stored graph and Open shared graph replaces it; a damaged link shows the error toast and keeps the stored graph; a reload after opening does not ask again.

Causal analysis (phases 24–30):

- `src/model/analysis/dsep.test.ts` (phase 24): `ancestors` and `descendants` include the start nodes; chain, fork and collider cases of `dConnected` with and without conditioning, including conditioning on a collider's descendant; `reachable` from several start nodes; agreement with the gallery's reference independencies (each listed pair is d-separated by its set) and adjacency (adjacent pairs are always d-connected).
- `src/model/analysis/index.test.ts` (phase 24): `rolesOf` sorts by graph order and leaves latent nodes out of `observed`; `analyze` gives `'no-exposure-or-outcome'` with null results when X or Y is empty and `'needs-single'` with two exposures; an empty graph does not throw.
- `src/store/uiStore.test.ts` (phase 24 addition): defaults; `setAnalysisOn` writes `graphcreator:analysis`; `readAnalysisOn` with null, throwing or malformed storage gives the defaults and keeps known keys from partial JSON; `setSidePanelTab` and `setHoverNodeIds`.
- `src/store/graphStore.test.ts` (phase 24 addition): `setAdjustedSet` marks the given nodes, returns other adjusted nodes to `other`, never changes exposure, outcome, latent or selected nodes, is one undo step and records nothing when nothing changes.
- `src/lib/copy.test.ts` (phase 24): `joinNames` for zero, one, two and three names; the 5.8 templates fill in names.
- `src/model/analysis/adjustment.test.ts` (phase 25): `properCausalNodes`, `forbidden` and `properBackdoorGraph` on mediation; `isAdjustmentSet` on the textbook cases (confounder needed, mediator forbidden, collider opens M-bias); minimal sets equal `reference.json` for every gallery file (as sets of names, order-free); brute force over subsets equals `minimalAdjustmentSets` on the gallery and 200 seeded random DAGs; selected nodes are never listed; `selection-bias`, `selection-confounder` and `selection-on-exposure` give no set with `selectionBias` true, and `selection-recoverable` gives `C`; `isAdjustmentSet` and the minimal sets match the `random` section; `truncated` at `MAX_SETS` on a generated graph with many sets.
- `src/model/analysis/paths.test.ts` (phase 26): the smoking graph gives one open causal and one open biasing path; adjusting SES closes the biasing path; M-bias's path is closed until Z is adjusted; an adjusted mediator closes the causal path; the edge lists follow "biasing wins"; inner exposure or outcome nodes end a path; a generated graph with more than `PATH_LIMIT` paths gives `truncated` and empty lists; open flags equal `reference.json`.
- `src/model/analysis/independencies.test.ts` (phase 27): pairs equal `reference.json`; every `given` d-separates its pair and no proper subset does; latent and selected nodes never appear; adjacent pairs never appear.
- `src/model/analysis/instruments.test.ts` (phase 28): the `instrument` gallery file gives Z unconditionally; a conditional instrument case gives the right `given`; the results equal `reference.json`; `'needs-single'` with two exposures.
- `e2e/analysis.spec.ts` (phase 30): with `smoking.dag.yaml` open, the Analysis tab shows `Total effect of Maternal smoking on Birth weight.`, the set `SES` and "not sufficient"; Use this set marks SES as Adjusted (its circle's `data-role`), the report turns "sufficient", and Ctrl+Z undoes it; switching Paths on gives `data-path="causal"` and `data-path="biasing"` edges, and adjusting SES removes the biasing one; hovering the SES row shows the rim on the SES circle; switching Report off hides its text, and the switch states survive a reload; clicking a node switches to Edit; a pasted dagitty graph with two exposures shows the instruments message; with no exposure the empty-state line shows.


Import and export (phases 31–40):

- `src/model/exchange.test.ts` (phase 31): `encodeList`/`decodeList` round-trip items containing `;`, `\` and spaces, and drop empty items. `buildGraph`:
  - gives the role, type and list errors with their exact messages, all at once;
  - turns a number into text and a single text into a one-item list;
  - merges duplicate edges keeping the first's evidence;
  - gives the missing-node edge error;
  - converts centres to top-left positions with `NODE_DIAMETER_PX` (`nodeDiameter` until phase 57);
  - lays out and warns when a centre is missing;
  - passes cycles, self-edges and `levels` on a quantitative node through `validateGraph`;
  - keeps the parser's warnings first.
- `src/model/palette.test.ts` (phase 31): both palettes equal the `:root` and `.dark` tokens in `index.css`, and the light background is `#ffffff`.
- `src/model/fileFormat.test.ts` (phase 31 additions):
  - the extensions `.gml`, `.dot`, `.gv` and `.json` force their format;
  - `graph [` after `#` comments is GML;
  - `digraph`, `strict digraph` and `digraph G {` after comments are DOT;
  - JSON with a `nodes` array is networkx;
  - `{a b} -> c` and `{ "x": 1 }` without `nodes` are dagitty;
  - every phase 18 case is unchanged;
  - `exportFileName` gives `smoking-and-birth-weight.gml` etc. and `graph.mmd` without a name;
  - `exportText` dispatches to each writer and passes `details` to dagitty only.
- `src/store/uiStore.test.ts` (phase 31 addition): `dagittyDetails` is false by default and with null, throwing or unknown storage; `setDagittyDetails` writes `'1'` and `'0'`.
- `src/model/dagitty.test.ts` (phase 32 additions):
  - `toDagitty(g, { details: true })` for the 4.1 graph equals the 4.2 example;
  - without the option the output is unchanged;
  - items with `;`, `\` and `"` survive a round trip;
  - an edge chain with `[gc.note="x"]` gives the note to both edges;
  - an unknown `gc.foo` warns;
  - a bad `gc.type` gives its line-numbered error;
  - `gc.levels` on a quantitative node gives `validateGraph`'s error;
  - the full round trip with details equals `toYaml(g)` without the graph name.
- `src/model/gml.test.ts` (phase 33):
  - the 4.15 example;
  - the round trip on every valid YAML and dagitty fixture;
  - `&#34;`, `&amp;` and non-ASCII names survive;
  - `label` is the safe id and `name` the full name;
  - a networkx-written GML without `name` keys opens with the labels as names;
  - `directed 0`, `multigraph 1`, a missing `graph [`, an unclosed list and an edge to an unknown id give their messages;
  - yEd's `graphics [ x y w h type ]` keys are silent;
  - an unknown key warns once.
- `src/model/dot.test.ts` (phase 34):
  - the 4.15 example;
  - the round trip;
  - `digraph { A -> B; B -> C; A -> C }` opens with three nodes and a layout warning;
  - `A -> {B C}`, `subgraph cluster_x { … }`, `a -> b -> c`, `"a b" -> c`, `"x" + "y"` concatenation and comments work;
  - `pos` converts from points with y up;
  - `graph {`, `--`, `<html>` labels and ports give their messages;
  - styling keys are silent and `weight` warns;
  - `label="\N"` means the id.
- `src/model/networkx.test.ts` (phase 35):
  - the 4.15 example shape (pretty-printed, short arrays on one line);
  - the round trip;
  - `links` instead of `edges` is accepted;
  - numeric ids become text;
  - invalid JSON, a missing `nodes`, `"directed": false` and `"multigraph": true` give their messages;
  - an unknown node key warns once;
  - `pos` must be two numbers.
- `src/model/bnlearn.test.ts`, `tetrad.test.ts`, `mermaid.test.ts` (phase 36):
  - the three 4.15 examples;
  - an empty graph (`''` for bnlearn; the two headers for Tetrad; only `flowchart TB` for Mermaid);
  - safe ids in bnlearn and Tetrad;
  - Mermaid escapes `"`, `<`, `>` and `#`, and has a `classDef` only for the roles in use.
- `src/lib/imageScene.test.ts` (phase 37):
  - one circle and one set of text lines per node, one edge per edge;
  - the size equals `svgSize`;
  - the legend lists only the roles in use in `ROLES` order;
  - each corner is chosen when the earlier ones are blocked (four hand-built graphs);
  - `'beside'` widens the image by 112 px;
  - the dark theme swaps only colours;
  - no legend without the option.
- `src/lib/imageExport.test.ts` (phase 37 additions):
  - for every valid fixture, the light SVG without a legend equals the output before phase 37 (a stored snapshot made at the start of the phase);
  - the dark SVG uses the dark background and role colours;
  - the legend's `<rect>`, swatches and labels appear;
  - `toTikz` with `legend` adds the box, the swatches, the labels and `gcBorder`/`gcText`, and without it is unchanged.
- `src/lib/pdfExport.test.ts` (phase 38):
  - for a hand-built scene, the file starts with `%PDF-1.4` and ends with `%%EOF`;
  - every `xref` offset points at its `n 0 obj`;
  - the `/MediaBox` is the scene size × 0.75;
  - the stream has the flip `cm`, one `B` per circle and one `Tj` per text line;
  - a centred line starts at the AFM-measured offset;
  - `(`, `)` and `\` are escaped;
  - `é` maps to its WinAnsi byte and `β` to `?`;
  - the `/Title` holds the graph name.
- `src/model/formats.reference.test.ts` (phase 40):
  - every sample file equals its writer's current output;
  - for every sample and tool in `reference.json`, the nodes are the safe ids and the edges are the graph's edges;
  - networkx sees the same `name`, `role`, `type`, `subtype`, `levels`, `description`, `unit` and `evidence`;
  - pydot sees the `gc_*` attributes;
  - causal-learn sees the directed edges;
  - bnlearn sees the arcs;
  - dagitty-R keeps the `gc.*` attributes.
- `e2e/formats.spec.ts` (phase 40):
  - each Save as… item opens its dialog with `exportText`'s text, and Download gives its file name;
  - the dagitty checkbox adds `gc.type` and survives a reload;
  - pasting the smoking graph's GML, DOT and JSON exports into Open recreates it (4 nodes, 4 edges, SES with type ordinal);
  - a pasted `digraph { A -> B }` opens;
  - a `graph [ directed 0 ]` paste shows the error and keeps the graph.
- `e2e/export.spec.ts` (phase 40 additions):
  - PDF shows the preview and the points line, and downloads a file starting with `%PDF-`;
  - Theme Dark changes the preview's background and is hidden for TikZ;
  - Legend adds the legend to the downloaded SVG and the TikZ text;
  - Theme and Legend keep their values when the dialog is reopened.
- `e2e/files.spec.ts` (phase 40 update): the Open dialog's new description.

- `src/lessons/helpers.test.ts` (phase 41):
  - `practiceGraph` reads a YAML text and throws `Practice graph does not parse: …` on a bad one;
  - every predicate helper is true and false on hand-built contexts;
  - `stepDone` combines the pick and the check, and a step with neither is done.
- `src/store/lessonEvents.test.ts` (phase 41):
  - nothing is recorded before `startRecording` or after `stopRecording`;
  - `clearEvents` empties the log but keeps recording.
- `src/lib/lessonProgress.test.ts` (phase 41):
  - a round trip keeps the ids, sorted;
  - null storage, a throwing storage, bad JSON and a non-array give an empty set, and non-string items are skipped.
- `src/store/lessonStore.test.ts` (phase 41 additions):
  - events are cleared by `start`, `next` and `back`, and recording stops on `exit`;
  - a wrong node selection in a pick step is recorded once, and selecting an edge, nothing or the answer is not;
  - `revealAnswer` selects the first answer and sets `revealed`;
  - finishing adds the id to `done` and writes it, and closing does not.
- `src/store/uiStore.test.ts` and `graphStore.test.ts` (phase 41 additions):
  - `openLessons` and `closeLessons` set `lessonsOpen`;
  - `undo` records an `undo` event during a lesson only when it changed the graph.
- `src/lessons/tour.test.ts` (phase 41 update): the same cases through `check(ctx)`.
- `src/lessons/<id>.test.ts` (phases 45–47), for every lesson:
  - the practice graph parses, and its nodes, roles and edges are those of the YAML in LESSONS.md;
  - each step's texts equal LESSONS.md, and bodies have at most three sentences;
  - every name in a pointer, a pick's answers or a pick's hints exists in the practice graph, and every hint key is a node that is not an answer;
  - each step with a check is not done on the graph as it is when the step starts (the practice graph with every earlier step's task applied) and done after its scripted task;
  - each pick is answered by selecting an answer node and not by any other node;
  - every item under the lesson's "Claims" holds, computed with `analyze`, `ancestors`, `descendants`, `dConnected` or `canAddEdge`.
- `e2e/lessons.spec.ts` (phase 48):
  - Help → Lessons… lists the two groups with 4 and 10 lessons, and `0 of 14 finished.`;
  - lesson 6 (Confounding) start to finish:
    - the pointer label "Common cause" shows above SES;
    - picking Birth weight shows its hint, and picking Maternal smoking as well shows Show answer;
    - Show answer selects SES and shows the explanation;
    - setting SES to Adjusted and opening the Analysis tab completes the steps;
    - Finish restores the user's graph;
  - after a reload, lesson 6 shows the Finished check, and the count reads `1 of 14 finished.`;
  - lesson 3 step 5: drawing Birth weight → SES is refused, and the step is done;
  - lesson 4: Save → Download, Save as… → DAGitty… → Copy, Export as PDF, Share and Ctrl+Z each complete their step;
  - every lesson can be started from the dialog and closed again, leaving the user's graph unchanged.

- `src/model/simulation.test.ts` (phase 49):
  - `hasThreeOrMoreClasses` and `signShape` for every combination of nominal (2 and 3 levels), ordinal (3 levels), quantitative and untyped ends, and a missing endpoint;
  - `signLevelsNode` per shape;
  - `signBadge` for a word, a uniform map, a mixed map, an empty map and `undefined`;
  - `equalShares(1..4)` (sums to 1 exactly after rounding) and `sharesTotal`;
  - `setLevels`: shares follow an added, removed, renamed and moved level; sign-map keys on `child-levels` and `parent-levels` edges are renamed and dropped, and a map left empty is removed; edges where the node is not the levels node are untouched; a node without a leveled type drops the levels.
- `src/model/graph.test.ts` (phase 49 additions): `updateNode` drops `shares` with `levels` and when a patch sets `levels` alone, and removes `form: undefined`; `updateEdge` sets and removes `sign` and `strength`, and an empty map removes `sign`.
- `src/store/graphStore.test.ts` (phase 49 additions): `setLevels` delegates, is one undo step, and records nothing when nothing changes.
- `src/store/uiStore.test.ts` (phase 49 additions): `readSimulationOpen` and `writeSimulationOpen` as the `dagittyDetails` cases.
- `src/lib/copy.test.ts` (phase 49 additions): the new tips follow the tooltip rules (start with the term, at most 30 words).
- `src/model/yaml.test.ts` (phase 50 additions):
  - `simulation.dag.yaml` and `yaml11-names.dag.yaml` round-trip canonically;
  - a sign map is written in level order whatever its order in memory;
  - every Zod message of 4.16;
  - `{}` as a sign is read as absent;
  - PyYAML-unsafe text (`yes`, `No`, `ON`, `~`, `null`, `1_000`, `0x1F`, `1:30`, `.inf`, `2024-01-31`) is double-quoted in names, levels, sign keys and descriptions, and safe text is not;
  - every existing fixture is written unchanged.
- `src/model/validate.test.ts` (phase 51 additions): each error and warning of 4.16 with its exact message, `nodeId` or `edgeId`, and order; a fully specified valid graph (the 4.16 example) gives none.
- `src/lib/imageScene.test.ts` and `imageExport.test.ts` (phase 55 additions): `signs` off gives no badges; on, one badge per signed edge at the midpoint with the right glyph, in both themes; `toSvg` draws them after the edges; `toTikz` writes the badge nodes; a graph without signs is unchanged with the option on.
- `src/lib/pdfExport.test.ts` (phase 55 addition): a scene with a badge writes its circle and glyph.
- `e2e/simulation.spec.ts` (phase 56):
  - the Simulation section is closed by default, opens, and is still open after a reload; the `set` marker shows on a closed section of a node with shares;
  - Add shares gives equal shares; editing one updates the total and its warning; the saved file has the shares;
  - adding, moving and removing a level keeps the other shares on their levels;
  - Form shows only for a node with causes;
  - a single sign shows a `+` badge on the canvas; per-level signs on an edge into a three-level nominal node show `±`; the `none` case shows its line;
  - changing the child to ordinal shows Clear sign, and the sign warning in the Issues dialog selects the edge;
  - opening `simulation.dag.yaml` and saving it gives the same text;
  - a share link keeps the simulation details;
  - undo reverts a share edit and a sign edit.
- `e2e/export.spec.ts` (phase 56 additions): the Signs checkbox shows only when an edge has a sign, and toggling it changes the SVG text.
- `e2e/files.spec.ts` (phase 56 additions): the changed Save as… notes.
- `src/model/yaml.test.ts` (phase 57 additions): `locked.dag.yaml` round-trips canonically with `locked: true` after `name`; `locked: false` is read as unlocked and not written back; a non-boolean `locked` gives a Zod error; every existing fixture is written unchanged.
- `src/store/graphStore.test.ts` (phase 57 additions):
  - `setLocked` sets and clears `graph.locked`, is one undo step, and records nothing when unchanged;
  - while locked, each of `addNodeAt`, `updateNode`, `setLevels`, `setAdjustedSet`, `removeSelection`, `moveNode`, `moveNodes`, `layout`, `connect`, `updateEdge` and `setGraphName` leaves the graph and the history untouched, and `renameNode` returns `GRAPH_LOCKED_MESSAGE`;
  - a locked graph is unlocked by `setLocked(false)` and by one undo, and `replaceGraph` still replaces it;
  - `renameNode` no longer moves the node.
- `src/store/uiStore.test.ts` (phase 57 additions): `namePreview` starts as `null` and `setNamePreview` sets and clears it.
- `src/lib/copy.test.ts` (phase 57 additions): `GRAPH_LOCK.tip` follows the tooltip rules.
- `src/lib/imageScene.test.ts`, `imageExport.test.ts` and `pdfExport.test.ts` (phase 61 additions): every circle has diameter `NODE_DIAMETER_PX`; a long name's text has its `nodeLabel` font size and line pitch; TikZ writes the per-node `\fontsize`.
- `e2e/graph-lock.spec.ts` (phase 62), six tests:
  - the rail toggle is off for a new graph, toggles `aria-pressed` and reaches the autosaved file;
  - while locked: Add node, Connect and Auto-layout are disabled, and N, a pane click with the Add tool and a double-click add nothing; Delete removes neither a selected node nor a selected edge;
  - while locked: dragging a circle leaves the stored positions, a drag from a rim adds no edge, and L lays nothing out;
  - while locked: both editors show the note, the name field is read-only and takes no typing, Delete node and Delete edge are disabled, and the graph name is read-only;
  - unlocking makes the graph editable again, and one undo after locking unlocks it;
  - the lock survives a reload.
  The editors' disabled fields, the Analysis tab's disabled "Use this set", the lesson round trip and the Save → Open round trip were checked in the browser (phase 62's "Done when") and by `e2e/files.spec.ts` below.
- `e2e/canvas.spec.ts` (phase 62 additions): typing in the Name field changes the circle's text and font size before Enter while the autosaved file keeps the old name; Escape restores it; after Enter, one undo restores the old name; a refused rename leaves the circle on its stored name with the error in the field. The equal size of a short and a long name's circles is checked in the rename test above.
- `e2e/files.spec.ts` (phase 62 addition): opening `locked.dag.yaml` locks the graph and disables Add node, saving writes the file back unchanged, and saving after unlocking drops the key.
- `src/model/simulation.test.ts` (phase 63 additions): `hasClasses` for a nominal node with one, two and three levels, and for ordinal, quantitative and untyped nodes; `signShape` for a two-level nominal cause (now `parent-levels`), and the unchanged `none`, `child-levels` (a two-level cause into a nominal child included) and `single` cases; `signLevelMap` for a stored map, the two-level word shorthand, a word on a three-level cause, a word on a `child-levels` edge, an empty map and `undefined`; `signFits` per shape.
- `src/model/validate.test.ts` (phase 63 additions): a sign on the parent's first level gives no warning; a word on a two-level cause gives none; a word on a three-level cause still gives the "Give a sign per level instead" warning; a `parent-levels` map whose levels all share a sign gives no warning, while the `child-levels` one still does.
- `src/model/yaml.test.ts` (phase 63 addition): the amended `simulation.dag.yaml` round-trips canonically, with the parent's first level written first in the map.
- `e2e/simulation.spec.ts` (phase 66): every level of a three-level cause can be signed, the first included, and the saved file holds all three keys; the same signs on every level raise no issue; a two-level cause shows one row per level, not a single control; opening `simulation.dag.yaml` shows `yes` signed on the `Diabetes → SSI` edge with a `+` badge and saves the file back unchanged. The earlier sign tests are adjusted to the new shapes: the `Clear sign` case needs an end that gives a real mismatch, such as a quantitative cause.

- `src/lib/display.test.ts` (phase 67): `signTone` for each sign, a mixed map, an all-negative map and `undefined`; `edgeWidthPx` for each strength and none; `arrowSizePx(1.5)` is 9; `TYPE_LETTERS` and `FORM_GLYPHS` cover every type and form, and every glyph point lies in the 12 × 12 box; `placeGlyph` maps the box onto the square; `glyphPathData` rounds to two decimals; `markCentre` for both corners.
- `src/store/uiStore.test.ts` (phase 67 additions): `display` starts as `DISPLAY_DEFAULTS`; `setDisplay` changes one key and writes all six; `readDisplay` takes stored booleans, ignores other values and falls back on null storage, a throwing storage and bad JSON.
- `src/model/palette.test.ts` and `src/lib/theme.test.ts` (phase 67 additions): `positive` and `negative` match `--sign-positive` and `--sign-negative`; both have 3:1 or more against `--canvas` in both themes.
- `src/lib/copy.test.ts` (phase 67 additions): every `DISPLAY_TIPS` text follows the tooltip rules.
- `src/lib/imageScene.test.ts`, `imageExport.test.ts` and `pdfExport.test.ts` (phase 70 additions): with every display key false the scene and the outputs are unchanged; tones give the palette colours and Sign colors without Signs leaves `badges` empty; strength widths and head sizes; badges in the edge colour; a form and a type mark at the right rim points, in node order; dashed latent circles and their SVG, PDF and TikZ dash; legend rows in order, merged when their swatches match, the wider box and its placement; TikZ defines only the tone colours in use; new snapshots for a graph with every option on (light and dark, with and without legend).
- `e2e/export.spec.ts` (phase 68): there is no Signs checkbox; with Signs on in the Display section, the SVG holds one `+` and two `±` badges for `simulation.dag.yaml` and TikZ follows; switching it off removes them.
- `e2e/display.spec.ts` (phase 71):
  - with nothing selected the Edit tab shows the six switches, all off; selecting a node hides them;
  - each switch changes the canvas: Signs shows the badges, Sign colors sets `data-tone` on the edges, Strength widens a large edge and its arrowhead, Forms and Variable types add the marks with their accessible names, Dashed latent sets `data-dashed`;
  - an untyped node with a form shows its warning dot at the top left;
  - the switches survive a reload, and work on a locked graph;
  - an exported SVG follows the switches, and with Legend on lists the rows for the options that are on.

## 10. Open issues

- **Hosting and deployment:** the app is on GitHub Pages for now (6, CI). Open: whether to move to an EU host (GitHub logs visitors' IP addresses in the US) and whether to use a custom domain. A custom domain means building with `BASE_PATH=/`, and share links made on the `github.io` address stop working after a move.
- **Raw exception text in messages:** `Could not read <file>: …`, `Could not export the graph: …` and `Could not download the file: …` append the exception's own message, which the voice rules (5.7.8) say to translate. Rewrite them case by case when the failure modes are known.
- **Lessons:** the course in [LESSONS.md](LESSONS.md) is built (waves 19–21). Left for later: resuming a lesson mid-way, translations of the lesson texts, "Lesson: …" links at the end of info tooltips, and lessons on bidirected edges and direct effects once the app supports them.
- **Analysis switches after a lesson:** a lesson that asks the user to switch on Paths, Instruments or Independencies leaves the switch on afterwards, because the switches are a stored viewer preference (4.14).
- **Text measurement:** label font sizes come from an estimate (5.7.6): one width for every character. Every real name measured in phase 61 stays inside its circle, but a name of only wide letters (`WWWWWWWW`) overflows, on the canvas and in images. If that turns up in practice, tune the character width, line height and inset against the rendered font rather than switching to DOM measurement.
- **Circle positions in older files:** files saved before phase 57 store the top-left of name-sized circles, so their circles are drawn up to 20 px off their old centres. No migration is planned; Auto-layout tidies such a graph.
- **Hidden evidence chips:** edge labels render below nodes, so the evidence chip of an edge whose line runs under a third circle is hidden by that circle.
- **Bundle size:** the production build is one JavaScript chunk over 500 kB, and Vite warns about it. Code splitting (for example loading the dialogs lazily) can come later if load time matters.
- **Share links and hosting:** a link names the address it was made on, so links made on a local or preview build only open there. Links made on the GitHub Pages address only open there, so a later move of host or domain breaks them.
- **Analysis reference:** `reference.json` was made with one dagitty-R version (recorded in the file). If a later dagitty-R gives different answers, decide case by case which is right before regenerating it.
- **Analysis on large graphs:** the analysis runs on every change in the main thread. If large graphs feel slow, compute it lazily per switched-on section or in a Web Worker.
- **PDF text:** the PDF uses the standard Helvetica font without embedding it, so characters outside WinAnsi (Greek letters, for example) appear as `?`, and the text looks slightly different from the canvas's IBM Plex Sans. Embedding a TrueType subset of IBM Plex Sans would fix both, at the cost of a font file in the bundle.
- **Legend label weight:** the legend asks for weight 400, but only Hanken Grotesk 500 is embedded, so with the embedded font the labels render at 500. Embedding the 400 face (about 30 kB more) would fix it.
- **Formats without positions or roles:** Mermaid lays the graph out itself, and bnlearn and Tetrad keep only the structure, Tetrad dropping the latent role as well. The dialog notes say so.
- **Real-tool reference:** `src/model/__fixtures__/formats/reference.json` was made with the tool versions recorded in it. If a later networkx, pydot, causal-learn, bnlearn or dagitty reads the samples differently, decide case by case before regenerating.
- **Simulation details (4.16):**
  - the schema version: the format became `graphcreator/0.2` with the node types of [CODES_SPEC.md](CODES_SPEC.md) 3.8, and 0.1 files are upgraded on open (4.1); the change below was not versioned;
  - using signs in the analysis, such as the expected direction of bias;
  - simulation details in the exchange formats (networkx JSON first);
  - per-level signs on a nominal cause (phases 63–66) changed what a sign map on such an edge means: it is now read against the average over the cause's levels, not against its first level. A file written before them is reinterpreted, not migrated: its keys stay as they are and its first level simply counts as unspecified, and a single word on a two-level cause keeps its meaning. If the format is versioned later, this is the change that version marks;
  - a JSON Schema for readers;
  - a lesson on simulation details;
  - simulation code generation and "Sample N datasets" stay in IDEAS.md.
- **View after a reload:** the autosaved graph is not fitted to the view after a reload; it sits at its stored coordinates and can be partly hidden under the tool rail.
- **Rim marks over arrowheads:** a rim mark can cover the tip of an arrow that arrives exactly where the mark sits on the rim (marks are drawn after edges).
- **Display options after a lesson:** a lesson leaves the display switches as they are, like the Analysis switches, so a practice graph can show the user's chosen display.
- **Medical codes:** designed in [CODES_SPEC.md](CODES_SPEC.md) and built; its own Open issues list what is left. The "No backend" rule of section 1 was reworded for it (phase 80), because code lookup sends codes, units, search words and node names to the US National Library of Medicine.
- Everything in [IDEAS.md](IDEAS.md).
