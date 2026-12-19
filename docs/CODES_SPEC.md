# Medical codes design

**Status:** design agreed 2026-12-19; waves 36–38 (phases 80–88) are implemented: the contracts, the parts, and the wiring into the editor with end-to-end tests. Better code suggestions (sections 3.7 and 4.9, agreed 2026-12-19) are implemented too (waves 39–41, phases 89–93). This document is the brief for the implementation sessions. It extends [SPEC.md](SPEC.md), whose sections 3–7 stay binding; where this document changes a rule of SPEC.md, it says so. Phases and waves are numbered on from SPEC.md (phase 80, wave 36). Find status with `grep -n "^### Wave\|^#### Phase" docs/CODES_SPEC.md`.

## 1. Purpose

A GraphCreator DAG documents its variables: a name, a type, levels, a unit, a description. All of that is free text. When a colleague at another hospital opens the file, they have to guess which column of their own data a node called "HbA1c" or "Diabetes" stands for, and whether "years" and "a" are the same unit.

Medicine has standard code books for exactly this:

| Code book | What it names | Example |
|---|---|---|
| LOINC | Measurements, scores and questionnaire items | `4548-4` Hemoglobin A1c/Hemoglobin.total in Blood |
| SNOMED CT | Findings, diagnoses, procedures | `44054006` Diabetes mellitus type 2 |
| ICD-10-GM, ICD-10 | Diagnoses, as used for billing and statistics | `E11` |
| ATC | Drugs and drug classes | `A10BA02` Metformin |
| UCUM | Units of measure | `mg/dL`, `a` (year) |

This design lets a node carry codes from these books and a unit in UCUM, stores them in the YAML file, and makes the editor find codes and check them while the user works. The aim is that a DAG drawn in one organisation can be applied to another organisation's data by code, not by guesswork.

The target user is a doctor who may never have heard of LOINC. The editor therefore suggests codes from the node's name; nobody has to know which code book to look in.

Background and the wider list of standards are in the research report summarised in [IDEAS.md](IDEAS.md) under "Medical codes".

## 2. Overview

- **Stored:** each node may have a list `codes` (code book, code, official label, optional version). A numeric node's `unit` is a UCUM code, with an optional human wording in `unit_label`. Both are in the GraphCreator YAML file and therefore in share links. The other export formats do not carry them.
- **Checked offline:** the shape of every code (check digits, patterns). Pure functions in `src/model/codes.ts`, reported through `validateGraph` like every other warning.
- **Checked online:** LOINC codes and units are looked up at the US National Library of Medicine (NLM) automatically. The answers are cached for the session in `src/store/lookupStore.ts` and shown as further warnings.
- **Found:** the node editor shows up to three LOINC codes that match the node's name, and a "Find a code" dialog with one search box. SNOMED CT, ICD and ATC codes are typed by hand, because no free search service exists for them.
- **Sent to NLM:** codes, units, typed search words and the names of nodes opened in the editor. Nothing else. There is still no backend; the browser calls NLM directly.

```
NodeEditor ── CodesSection ── FindCodeDialog
     │             │                │
     │             └──── lookupStore (session cache, statuses)
     │                         │
  UnitField ───────────────────┤
                               └── src/lib/terminology.ts ── fetch ── NLM
graphStore ── validateGraph ── src/model/codes.ts (offline format checks)
```

## 3. Formats and interfaces

### 3.1 YAML file

```yaml
schema: graphcreator/0.1
name: Metformin and HbA1c
nodes:
  - name: Age
    var_type: continuous
    unit: a
    unit_label: years
    pos: [0, 0]
  - name: Type 2 diabetes
    var_type: categorical
    levels: ["no", "yes"]
    codes:
      - {system: snomed, code: "44054006", display: Diabetes mellitus type 2}
      - {system: icd-10-gm, code: E11}
    pos: [0, 160]
  - name: Metformin use
    role: exposure
    var_type: categorical
    levels: ["no", "yes"]
    codes:
      - {system: atc, code: A10BA02, display: Metformin}
    pos: [300, 0]
  - name: HbA1c
    role: outcome
    var_type: continuous
    codes:
      - {system: loinc, code: 4548-4, display: Hemoglobin A1c/Hemoglobin.total in Blood}
    unit: "%"
    pos: [300, 160]
edges:
  - from: Type 2 diabetes
    to: Metformin use
  - from: Metformin use
    to: HbA1c
  - from: Age
    to: HbA1c
```

The schema stays `graphcreator/0.1`. The new keys are optional, so every older file is still valid and nothing is migrated.

Node keys, in writing order (new ones in bold):

`name`, `role`, `var_type`, `levels`, `shares`, `description`, **`codes`**, `unit`, **`unit_label`**, `form`, `pos`

| Key | Type | Required | Meaning |
|---|---|---|---|
| `codes` | list of codes | no | The standard concepts the variable stands for. The first entry is the primary one. Missing means none; an empty list is not written. |
| `unit` | text | no | The unit of a continuous or discrete variable as a UCUM code, such as `g`, `a` or `mg/dL`. Only with those two types. (Changed meaning: it was free text.) |
| `unit_label` | text | no | The unit in everyday words, such as `years`. Only together with `unit`. |

One code is a map with these keys, in this order, written in flow style on one line:

| Key | Type | Required | Meaning |
|---|---|---|---|
| `system` | text | yes | The code book: a short name from 3.2, or a full URI starting with `http://` or `https://`. |
| `code` | text | yes | The code, exactly as the code book writes it. Always text: `"44054006"` is quoted by the YAML 1.1 rule of [FORMAT.md](FORMAT.md). |
| `display` | text | no | The code book's official label for the code. Stored so the file can be read without looking the code up. |
| `version` | text | no | The release of the code book the label was taken from, such as `"2.83"`. |

### 3.2 Systems

| Short name | Label in the app | FHIR system URI | Search | Format check |
|---|---|---|---|---|
| `loinc` | LOINC | `http://loinc.org` | yes (NLM) | `^[0-9]{1,7}-[0-9]$` and the Mod 10 (Luhn) check digit |
| `snomed` | SNOMED CT | `http://snomed.info/sct` | no | 6 to 18 digits, no leading zero, Verhoeff check digit |
| `icd-10-gm` | ICD-10-GM | `http://fhir.de/CodeSystem/bfarm/icd-10-gm` | no | `^[A-Z][0-9]{2}(\.[0-9]{1,2})?[!*+]?$` |
| `icd-10` | ICD-10 | `http://hl7.org/fhir/sid/icd-10` | no | same pattern as `icd-10-gm` |
| `atc` | ATC | `http://www.whocc.no/atc` | no | `^[A-Z]([0-9]{2}([A-Z]([A-Z]([0-9]{2})?)?)?)?$` |
| `atc-de` | ATC-DE | `http://fhir.de/CodeSystem/bfarm/atc` | no | same pattern as `atc` |

A `system` that is a URI is kept as written and gets no format check. A reader converts a short name to its URI with this table; the result is a FHIR `Coding` (`system`, `code`, `display`, `version`). The URIs were checked on 2026-12-19: LOINC, SNOMED CT and WHO ATC against the code system table of the FHIR specification (`hl7.org/fhir/R4/terminologies-systems.html`), WHO ICD-10 against its ICD page (`hl7.org/fhir/R4/icd.html`), and the two German editions against BfArM's terminology pages, where each URI is the "Identifizierende URL". `atc` is the WHO code book and the default; `atc-de` is the German edition with defined daily doses, which has its own yearly release.

UCUM is not a system in this table: a unit is not a code on the node, it has its own key (`unit`, FHIR system `http://unitsofmeasure.org`).

### 3.3 In-memory graph (`src/model/graph.ts`, `src/model/schema.ts`)

```ts
export const CODE_SYSTEMS = ['loinc', 'snomed', 'icd-10-gm', 'icd-10', 'atc', 'atc-de'] as const
export type CodeSystem = (typeof CODE_SYSTEMS)[number]

export interface NodeCode {
  system: string
  code: string
  display?: string
  version?: string
}
```

`GNode` gains `codes?: NodeCode[]` and `unitLabel?: string`.

`FileNodeSchema` gains:

```ts
codes: z.array(z.strictObject({
  system: z.string(),
  code: z.string(),
  display: z.string().optional(),
  version: z.string().optional(),
})).optional(),
unit_label: z.string().optional(),
```

`updateNode(graph, nodeId, patch)` keeps its signature and gains these clean-up rules, after the existing ones:

- `unitLabel` goes through `optionalText` like `unit`.
- If the type is not numeric, `unit` and `unitLabel` are both removed.
- If `unit` is missing after the patch, `unitLabel` is removed.
- Each code's `system` and `code` are trimmed; `display` and `version` go through `optionalText`. An empty `codes` list is removed.
- `codes` and `unitLabel` join the list of keys deleted when `undefined`.

Because `updateNode` takes one patch, a patch such as `{ codes, varType, unit }` is one undo step.

### 3.4 Codes module (`src/model/codes.ts`, pure)

```ts
export const SYSTEM_URIS: Record<CodeSystem, string>
export const SYSTEM_LABELS: Record<CodeSystem, string>

export function isKnownSystem(system: string): system is CodeSystem
export function isSystemUri(system: string): boolean
export function systemLabel(system: string): string
export function codeKey(code: Pick<NodeCode, 'system' | 'code'>): string

export function checkCodeFormat(code: NodeCode): string | null
export function loincCheckDigitOk(code: string): boolean
export function snomedCheckDigitOk(code: string): boolean

export function suggestUcum(text: string): string | null

export type LoincKind = 'numeric' | 'coded' | 'other'
export function loincKind(datatype: string | null): LoincKind
export function kindFitsType(kind: LoincKind, varType: VarType | undefined): boolean
export function typeForKind(kind: LoincKind): VarType | undefined
```

- `isSystemUri`: true when the text starts with `http://` or `https://` and has at least one character after it.
- `systemLabel`: the label of 3.2 for a known system, the text itself for a URI.
- `codeKey`: `` `${system}\u0000${code}` ``, used for duplicates and as the cache key.
- `checkCodeFormat`: `null` when the code fits its system's format or the system is a URI, otherwise the reason as a sentence fragment, one of: `has a wrong check digit`, `does not look like a LOINC code (digits, a dash and one digit, such as 4548-4)`, `does not look like a SNOMED CT code (6 to 18 digits)`, `does not look like an ICD-10 code (such as E11 or E11.9)`, `does not look like an ATC code (such as A10BA02)`.
- `suggestUcum(text)`: the UCUM code for a common everyday wording, or `null`. Matching trims, ignores case and a trailing `s`. The table:

| Wording | UCUM | | Wording | UCUM |
|---|---|---|---|---|
| year, yr | `a` | | percent | `%` |
| month | `mo` | | kg/m², kg/m^2 | `kg/m2` |
| week | `wk` | | mmHg | `mm[Hg]` |
| day | `d` | | bpm, beats/min | `/min` |
| hour, hr | `h` | | µg, mcg | `ug` |
| minute | `min` | | µmol/L | `umol/L` |
| second, sec | `s` | | °C, celsius | `Cel` |
| gram | `g` | | litre, liter | `L` |
| kilogram | `kg` | | cm, mm, m | themselves |

- `loincKind`: `REAL` gives `numeric`; `CNE` and `CWE` give `coded`; anything else, `null` included, gives `other`.
- `kindFitsType`: false only for `numeric` with a categorical or ordinal type, and for `coded` with a continuous or discrete type. An untyped node and kind `other` always fit.
- `typeForKind`: `numeric` gives `continuous`, `coded` gives `categorical`, `other` gives `undefined`.

### 3.5 NLM client (`src/lib/terminology.ts`)

No React, no store. Every function takes an optional `fetchFn` (default `globalThis.fetch`) and an optional `AbortSignal`, so tests pass a fake.

```ts
export interface LoincItem {
  code: string
  display: string
  datatype: string | null
  units: string[]
}
export interface UcumItem { code: string; name: string }

export type Lookup<T> = { ok: true; value: T } | { ok: false }

export function searchLoinc(terms: string, opts?: ClientOpts & { max?: number }): Promise<Lookup<LoincItem[]>>
export function lookupLoinc(code: string, opts?: ClientOpts): Promise<Lookup<LoincItem | null>>
export function isValidUcum(unit: string, opts?: ClientOpts): Promise<Lookup<boolean>>
export function searchUcum(terms: string, opts?: ClientOpts & { max?: number }): Promise<Lookup<UcumItem[]>>

export interface ClientOpts { fetchFn?: typeof fetch; signal?: AbortSignal }
export interface TerminologyClient { searchLoinc; lookupLoinc; isValidUcum; searchUcum }

export const LOINC_SEARCH_URL = 'https://clinicaltables.nlm.nih.gov/api/loinc_items/v3/search'
export const LOINC_SEARCH_MAX = 500
export const UCUM_SEARCH_URL = 'https://clinicaltables.nlm.nih.gov/api/ucum/v3/search'
export const UCUM_VALID_URL = 'https://ucum.nlm.nih.gov/ucum-service/v1/isValidUCUM/'
export const LOOKUP_TIMEOUT_MS = 8000
```

`TerminologyClient` has the four functions below with the same signatures.

`{ ok: false }` means NLM could not be asked (network error, a status other than 200, a body that is not the expected shape, or a timeout of 8 seconds). It never throws, except for an aborted signal, which rejects as `fetch` does.

| Function | Request | Answer |
|---|---|---|
| `searchLoinc` | `GET https://clinicaltables.nlm.nih.gov/api/loinc_items/v3/search?terms=<terms>&type=question&maxList=<max, default 7, at most 500>&df=LOINC_NUM,LONG_COMMON_NAME&ef=datatype,units` | `[total, [codes], {datatype: [...], units: [[{unit}]...]}, [[code, name]...]]` |
| `lookupLoinc` | the same with `sf=LOINC_NUM&maxList=5`; the item whose code equals the asked code exactly, or `null` | as above |
| `isValidUcum` | `GET https://ucum.nlm.nih.gov/ucum-service/v1/isValidUCUM/<encodeURIComponent(unit)>` | the text `true` or `false` |
| `searchUcum` | `GET https://clinicaltables.nlm.nih.gov/api/ucum/v3/search?terms=<terms>&maxList=<max, default 7>&df=cs_code,name` | `[total, [codes], null, [[code, name]...]]` |

`units` in the LOINC answer is `null` or a list of `{unit: "%"}`; the client flattens it to `string[]`. Verified on 2026-12-19: both hosts answer with `Access-Control-Allow-Origin: *`; `4548-4` returns datatype `REAL` and unit `%`; `72166-2` (Tobacco smoking status) returns `CNE`; an unknown code returns `[0, [], null, []]`; `isValidUCUM` returns `true` for `mg/dL` and `kg/m2` and `false` for `years` and `mmHg`.

NLM's conditions that the client and the app respect: no key or registration; an advised maximum of 25 requests per second (the store sends at most 4 at a time); no availability promise; NLM logs the caller's IP address and the request; no patient data in requests.

### 3.6 Lookup store (`src/store/lookupStore.ts`)

A Zustand store without persistence: the cache lasts for the browser session.

```ts
export type LookupStatus = 'pending' | 'ok' | 'unknown' | 'unchecked'

export interface LookupState {
  loinc: Record<string, { status: LookupStatus; item?: LoincItem }>
  ucum: Record<string, { status: LookupStatus }>
  suggestions: Record<string, { status: LookupStatus; items: LoincItem[] }>

  checkGraph(graph: Graph): void
  suggestFor(name: string): void
  retryUnchecked(): void
}

export function lookupWarnings(graph: Graph, state: Pick<LookupState, 'loinc' | 'ucum'>): Issue[]
export function codeStatus(node: GNode, code: NodeCode, state: Pick<LookupState, 'loinc'>): CodeStatus
export type CodeStatus = 'ok' | 'warning' | 'pending' | 'unchecked' | 'format-only'

export function setTerminologyClient(client: TerminologyClient): void
export function terminologyClient(): TerminologyClient
export const MAX_LOOKUPS_AT_ONCE = 4
```

- Keys: `loinc` by code, `ucum` by unit, `suggestions` by the trimmed node name.
- `ok`: NLM answered and knows the code or unit. `unknown`: NLM answered and does not. `unchecked`: NLM could not be asked. `pending`: a request is out.
- `checkGraph` starts a lookup for every LOINC code (system `loinc`) that passes `checkCodeFormat` and every `unit` that has no entry yet. An `unchecked` entry is not asked again on every edit, only after `retryUnchecked`. At most 4 requests run at once, suggestions included; the rest wait in a queue.
- `suggestFor(name)` runs `rankedSearch(name)` (4.9) once per name and keeps the first 12 ranked results.
- `retryUnchecked` removes `unchecked` entries (codes, units and suggestions) so the next `checkGraph` asks again. It is called on the browser's `online` event.
- `setTerminologyClient` replaces the four client functions, for unit tests; `terminologyClient()` returns the current ones. The store always calls NLM through it.
- `lookupWarnings` and `codeStatus` are pure; 4.2 gives the rules.

### 3.7 Common codes (`src/data/commonLoinc.json`, `src/lib/commonLoinc.ts`, `src/model/commonCodes.ts`)

NLM's search does not put the usual code first and does not expose LOINC's ranks (4.9). The app therefore ships LOINC's own list of common lab tests, the "Top 2000+ Lab Observations", in both editions: SI (molar units such as `mmol/L`) and US (mass units such as `mg/dL`). Nobody edits this list by hand.

**The data file** `src/data/commonLoinc.json` is generated and committed. It is an array, sorted by best rank, of:

```json
{ "code": "14682-9", "display": "Creatinine [Moles/volume] in Serum or Plasma", "datatype": "REAL", "unit": "umol/L", "si": 1 }
```

| Key | Type | Meaning |
|---|---|---|
| `code` | string | LOINC code. |
| `display` | string | LOINC long common name, as NLM returns it. |
| `datatype` | string or null | NLM's `datatype` (3.5). |
| `unit` | string or null | The first of NLM's example units. |
| `si` | number, optional | Rank in the SI edition, 1 is the most common. |
| `us` | number, optional | Rank in the US edition. |

A code in both editions has both ranks. The file built on 2026-12-19 has 2,360 entries: 2,174 with an SI rank, 2,110 with a US rank, 1,924 with both. In the US edition LOINC gave the rank 3000 to codes it added after the first count, so 159 entries share it.

**The build script** `scripts/build-common-loinc.mjs` (Node, no npm dependencies; it calls the system tool `pdftotext`) writes the file:

1. US edition: download `https://lhncbc.nlm.nih.gov/assets/files/LOINC_1.6_Top2000CommonLabResultsUS3.pdf` (NLM's "LOINC Mapper's Guide to Top 2000++ US Lab Tests"), turn it into text with `pdftotext -layout`, and read the columns `LOINC #` and `Rank` of every table row. A row starts with the LOINC code, with or without the sheet's row number before it; the rank is the whole number nearest to the `Rank` heading of that page.
2. SI edition: download `https://fhir.ch/ig/ch-lab-order/ValueSet-top-2000-lab-observations-si.json` (the Swiss lab-order guide's copy of LOINC's value set) and read `compose.include[].concept[].code`. The rank is the position in that list, starting at 1.
3. For every code ask NLM's lookup (`sf=LOINC_NUM`, the request of 3.5) for `display`, `datatype` and `units`, at most 10 requests at a time. A code NLM does not know, or whose name starts with `Deprecated`, is dropped.
4. Write the array sorted by `min(si, us)`, then by code, and print how many entries each edition gave and how many were dropped.

It is run by hand (`node scripts/build-common-loinc.mjs`) when LOINC publishes new lists. `scripts/README.md` gets a paragraph on it.

**The loader** `src/lib/commonLoinc.ts`:

```ts
export function loadCommonCodes(): Promise<CommonCode[]>
export function setCommonCodes(list: CommonCode[] | null): void
```

`loadCommonCodes` loads the file once with a dynamic `import('@/data/commonLoinc.json')`, so the start-up bundle does not grow, and answers `[]` if loading fails. `setCommonCodes` replaces the list for tests (`null` goes back to the file).

**The ranking module** `src/model/commonCodes.ts` (pure):

```ts
export interface CommonCode {
  code: string
  display: string
  datatype: string | null
  unit: string | null
  si?: number
  us?: number
}
export interface CodeCandidate {
  code: string
  display: string
  datatype: string | null
  units: string[]
}
export const SUGGESTION_POOL = 12
export const SHOWN_SUGGESTIONS = 4
export const PLAIN_NAME = 0.5

export function searchWords(text: string): string[]
export function matchCommon(terms: string, common: CommonCode[]): CodeCandidate[]
export function isNoise(item: CodeCandidate): boolean
export function closeness(display: string, words: string[]): number
export function rankCandidates(
  terms: string,
  found: CodeCandidate[],
  common: CommonCode[],
  opts?: { keepNoise?: boolean },
): CodeCandidate[]
export function unitFamily(display: string): 'molar' | 'mass' | null
export function orderForUnit(items: CodeCandidate[], unit: string | undefined): CodeCandidate[]
```

`CodeCandidate` has the shape of `LoincItem` (3.5), so a `LoincItem[]` can be passed as it is. The rules are in 4.9.

## 4. Behaviour

### 4.1 Validation (`validateGraph`, offline)

Errors (the file does not open and is never saved in this state), in the wording style of the existing ones:

| Condition | Message |
|---|---|
| `system` is neither a known short name nor a URI | `Node "N" has a code with system "X", which is not a known code system or a URI.` |
| `code` is empty after trimming | `Node "N" has a code without a code.` |
| the same system and code twice on one node | `Node "N" has the code X C more than once.` (X is the system label) |
| `unit_label` without `unit` | `Node "N" has a unit label but no unit.` |
| `unit_label` on a node that is not continuous or discrete | covered by the existing unit error, which now reads `Node "N" has a unit, but only continuous and discrete variables can have a unit.` for either key |

Warnings (`nodeId` set, shown in the issues list and as the node's warning dot):

| Condition | Message |
|---|---|
| `checkCodeFormat` gives a reason | `The X code "C" of "N" <reason>.` |

The editor cannot produce the errors: the Codes block refuses an empty code and a duplicate, and offers only known systems plus a URI field that checks `isSystemUri`.

### 4.2 Lookup checks (online)

`lookupWarnings(graph, state)` returns, for every node:

| Condition | Message |
|---|---|
| LOINC code with status `unknown` | `LOINC does not know the code "C" of "N".` |
| LOINC code `ok`, the official name starts with `Deprecated` | `The LOINC code "C" of "N" is deprecated.` |
| LOINC code `ok`, `display` present and different from the official name | `The label of LOINC code "C" on "N" differs from the official one ("<official>").` |
| LOINC code `ok`, `kindFitsType` false, kind `numeric` | `LOINC code "C" is a number, but "N" is <categorical/ordinal>.` |
| LOINC code `ok`, `kindFitsType` false, kind `coded` | `LOINC code "C" is a choice from a list, but "N" is <continuous/discrete>.` |
| `unit` with status `unknown` | `The unit "U" of "N" is not a UCUM unit.` followed by ` Did you mean "<suggestUcum(U)>"?` when there is a suggestion |
| LOINC code `ok` with example units, the node's `unit` is `ok` but not among them | `The unit "U" of "N" is not one LOINC lists for code "C" (<units, comma separated>).` |

A label is compared after trimming, exactly. `pending` and `unchecked` entries give no warning.

`codeStatus` is the mark the Codes block shows next to a code: `format-only` for every system except LOINC when the format is fine; `warning` when the code has a format or lookup warning; otherwise the LOINC entry's status (`ok`, `pending`, `unchecked`).

Lifecycle:

- `checkGraph(graph)` runs whenever the graph in `graphStore` changes (a subscription set up once in the app), so it covers opening a file, a share link, the autosaved graph after a reload, undo and every edit. It only asks for what the cache does not have.
- Nothing is looked up while a lesson is active (`useLessonStore.getState().active !== null`).
- A locked graph is still checked, because checking changes nothing; only suggestions are off (4.3).
- The issues list is `validateGraph(graph).warnings` followed by `lookupWarnings(graph, lookupState)`. The warning count in the graph header counts both.
- Saving never waits for a lookup and never fails because of one.

### 4.3 Codes block (`CodesSection.tsx`, in the node editor)

Placed between Role and Type, for every node whatever its type or role. Adding a code fills an empty type and unit (4.5), so the codes come before the fields they fill.

```
CODES                                              (i)
✓ LOINC      4548-4    Hemoglobin A1c/Hemoglobin.total in Blood   ✕
· ICD-10-GM  E11                                                  ✕

Suggested for "HbA1c"
  Hemoglobin A1c/Hemoglobin.total in Blood          4548-4   Add
  Hemoglobin A1c/Hemoglobin.total in Blood by HPLC  17856-6  Add
  More…

Names and search words are sent to the US National Library of
Medicine to find codes. Do not enter patient data.
```

- **List:** one row per code: status mark, system label, code, display (cut off with the full text in a tooltip), a remove button. The first row is the primary code; a row can be moved to the top with a "Make primary" entry in its tooltip menu. Marks: `✓` ok, `!` warning (the warning text in the tooltip), `…` pending, `?` not checked (tooltip: `Could not reach the code service, so this code is not checked.`), `·` format-only (tooltip: `Checked for its form only; this code system cannot be looked up.`).
- **Suggestions:** shown when the node has no LOINC code, the graph is not locked and no lesson is active. `suggestFor(node.name)` is called when the editor shows the node and after a rename is committed (the existing `renameNode` call), not while typing. Up to four results, ranked and shown as in 4.9; while pending nothing is shown; with no results or NLM unreachable only the button `Find a code` is shown.
- **Add:** appends `{ system: 'loinc', code, display }` and applies the autofill of 4.5 in the same patch.
- **More… / Find a code:** opens the dialog of 4.4.
- **Locked graph:** the list is read-only, with no suggestions and no buttons, like the other fields.

### 4.4 Find a code dialog (`FindCodeDialog.tsx`)

```
Find a code for "HbA1c"

A code says which standard measurement this variable is,
so others can match it to their own data.

┌──────────────────────────────────────────────────────┐
│ HbA1c                                                │
└──────────────────────────────────────────────────────┘
MEASUREMENTS
  Hemoglobin A1c/Hemoglobin.total in Blood
      number · %                              LOINC 4548-4
  Hemoglobin A1c/Hemoglobin.total in Blood by HPLC
      number · %                              LOINC 17856-6

Know the code already?  Enter a code by hand

Search words are sent to the US National Library of Medicine.
Do not enter patient data.
<LOINC and UCUM notices>
```

- One search box, filled with the node's name, searched at once on opening and 300 ms after the last keystroke (`searchLoinc`, `max: 7`). An earlier request is aborted when a new one starts.
- Each result shows the official name, a plain-words line from `loincKind` (`number`, `choice from a list`, nothing for `other`) and the first example unit, and the tag `LOINC <code>`.
- Choosing a result adds the code as in 4.3 and closes the dialog.
- No results: `No measurements found for "<terms>". Try other words, or enter a code by hand.` NLM unreachable: `Could not reach the code service. Check your connection and try again.`
- **Enter a code by hand** swaps the result list for three fields: System (a select with the five labels of 3.2 and `Other (URI)`, which shows a URI field), Code, Label (optional). `Add code` is disabled while the code is empty, the URI is not a URI, or the node already has that code. A format problem is shown under the Code field as `This <reason>.` and does not block adding.
- Diagnoses, drugs and procedures have no search in this version; the by-hand form is how they are added.

### 4.5 Autofill when a LOINC code is added

When a code is added from a suggestion or a search result, with `item` the chosen `LoincItem`:

1. If the node has no variable type and `typeForKind(loincKind(item.datatype))` gives one, set it.
2. If the node is then continuous or discrete, has no unit and `item.units` is not empty, set `unit` to `item.units[0]`.
3. Codes, type and unit go into one `updateNode` patch, so one undo removes all three.
4. A type or unit the node already has is never overwritten. A disagreement shows through the warnings of 4.2.
5. A toast names what was filled in: `Added LOINC 4548-4. Set the type to Continuous and the unit to %.` or `Added LOINC 4548-4.`

Adding a code by hand fills nothing in; the automatic lookup then checks it.

### 4.6 Unit field (`UnitField.tsx`)

The unit field moves out of `NodeEditor.tsx` into its own component and becomes two fields, shown for continuous and discrete nodes:

```
UNIT                                               (i)
┌───────────────────────┐  ┌───────────────────────┐
│ a                   ✓ │  │ years                 │
└───────────────────────┘  └───────────────────────┘
  UCUM code                  Label (optional)
```

- **Unit** commits on blur and Enter as today. 300 ms after the last keystroke `searchUcum(draft)` fills a list under the field (`mg/dL  milligram per deciliter`); choosing an entry commits its code. Placeholder: `e.g. g, a, mg/dL`.
- **Mark** in the field from the `ucum` entry: `✓` ok, `!` unknown, `…` pending, `?` not checked.
- **Fix:** when the unit is `unknown` and `suggestUcum(unit)` gives a code, a button under the field reads `Use "a" and keep "years" as the label`. One click commits `{ unit: 'a', unitLabel: 'years' }` in one patch; an existing label is kept. Without a suggestion the line reads `Not a UCUM unit. Type a name, such as milligram, to find one.`
- **Label** is free text, commits on blur and Enter, and is disabled while the unit is empty.
- `FIELD_TIPS.unit` becomes: `Unit: the unit a continuous or discrete variable is measured in, written the standard way (UCUM), such as g, a for years or mg/dL. The label is your own wording.`

The unit is not drawn on the canvas or in images today, so the label appears in the editor and the file only.

### 4.7 Export formats

`toYaml` writes `codes` and `unit_label`; share links carry the YAML and so carry them too. dagitty (with details), GML, DOT and networkx JSON keep writing `unit` exactly as now and do not write codes or the label; reading them is unchanged. The format notes in `CodeDialog.tsx` for those four gain the sentence `Codes and unit labels are not included.`

### 4.8 The no-backend rule

SPEC.md section 1 and CLAUDE.md say that nothing about a graph is ever sent to a server. The rule becomes:

> **No backend.** The app is static files. Graphs live in the browser (localStorage) and in files the user downloads and opens. A graph's structure, descriptions, notes and evidence never leave the browser. To find and check codes, the browser asks the US National Library of Medicine directly: it sends codes, units, typed search words and the names of nodes opened in the editor, and nothing else ([CODES_SPEC.md](CODES_SPEC.md)).

### 4.9 Suggestion ranking

The same ranking serves the suggestions in the Codes block (4.3) and the result list of the dialog (4.4).

**Search.** `searchLoinc` asks NLM for measurements only (`type=question`, which leaves out panels and forms) and for up to 500 results (`LOINC_SEARCH_MAX`), about 40 kB.

**Candidates.** The pool is NLM's results plus `matchCommon(terms, common)`: the entries of the common list in whose `display` every search word is the start of a word. Entries are joined by code; NLM's fields win, and an NLM entry without units gets the common entry's `unit`. `searchWords` lower-cases the text and splits it on everything that is not a letter or digit.

**Noise.** `isNoise` is true when `loincKind(datatype)` (3.4) is neither numeric nor coded, or when `display` matches, whatever the case: `deprecated`, `panel`, `value set`, `device`, `goal`, `narrative`, `[PhenX]`, or ends in `note`. Suggestions drop noise. The dialog passes `keepNoise: true`, which keeps those entries and sorts them after all others.

**Order.** `rankCandidates` sorts by, in this order:

1. codes in the common list before all others;
2. among common codes, the lower `min(si, us)` first;
3. the higher `closeness`: the share of the words of `display` that start with one of the search words;
4. the shorter `display`;
5. NLM's own order.

Rule 3 is what finds measurements that are not lab tests, without any list: LOINC names them in plain words, so "Systolic blood pressure", "Body weight" or "Heart rate" is the closest name for the same search words.

**Unit versions.** Two codes are a pair when their `display` is the same after `[Moles/` and `[Mass/` are both read as one token, for example "Creatinine [Moles/volume] in Serum or Plasma" and "Creatinine [Mass/volume] in Serum or Plasma". `unitFamily` says `molar`, `mass` or `null` from that bracket. After sorting, the partner of each entry is moved directly behind it (or in front of it when the partner is the molar one), so a pair is always adjacent with the molar code first. `orderForUnit(items, unit)` swaps a pair when `unit` equals the first unit of its second entry; it is applied where the node is known.

**A seat for a plain name.** When none of the first `SHOWN_SUGGESTIONS` (4) entries has a closeness of at least `PLAIN_NAME` (0.5), and a later entry has, the closest such entry is moved to the third place. Without this a word that is also a lab test hides the plain variable: "alcohol" finds four ethanol tests from the common list before "Alcohol use".

**Where it runs.**

- `rankedSearch(terms, opts?)` in the lookup store loads the common list, searches NLM with `max: LOINC_SEARCH_MAX`, and ranks; `opts` are `signal` and `keepNoise`. It answers `{ ok: false }` only when NLM cannot be reached and the common list has no match.
- `suggestFor(name)` calls `rankedSearch` and keeps the first `SUGGESTION_POOL` (12) entries under the name. When NLM cannot be reached and `matchCommon` finds entries, those are stored with status `ok`; with none the status is `unchecked` as before.
- `CodesSection` applies `orderForUnit` with the node's unit and shows the first four entries. A row has two lines: the name (cut off after two lines, the full text in a tooltip), and below it the code and the entry's first unit in muted text.
- `FindCodeDialog` ranks its results with `keepNoise: true` and shows the first 25. A row whose NLM search failed shows the `matchCommon` entries when there are any, and the "could not reach" line otherwise.

**Acceptance.** The rule is judged by this table, run in `commonCodes.test.ts` against NLM answers recorded in phase 89. "First" means position 1 after `rankCandidates`; a pair is given as molar, then mass.

| Node name | Expected |
|---|---|
| HbA1c | `4548-4` first |
| creatinine | `14682-9`, then `2160-0` |
| glucose | `14749-6`, then `2345-7` |
| cholesterol | `14647-2`, then `2093-3` |
| sodium | `2951-2` first |
| potassium | `2823-3` first |
| hemoglobin | `59260-0`, then `718-7` |
| CRP | `1988-5` in the first four |
| systolic blood pressure | `8480-6` first |
| heart rate | `8867-4` first |
| body weight | `29463-7` first |
| body height | `8302-2` first |
| body temperature | `8310-5` first |
| BMI | `39156-5` in the first four |
| smoking | `72166-2` in the first four |
| alcohol | `111840-5` in the first four |

A row the rule cannot meet is reported, not hidden by a special case for that name.

## 5. Changes to existing modules

| File | Change |
|---|---|
| `src/model/schema.ts` | `CODE_SYSTEMS`, `CodeSystem`; `codes` and `unit_label` in `FileNodeSchema` (3.3). |
| `src/model/graph.ts` | `NodeCode`; `codes` and `unitLabel` on `GNode`; `updateNode` clean-up (3.3). |
| `src/model/codes.ts` | New (3.4). |
| `src/model/yaml.ts` | `parseYaml` copies `codes` (trimmed, empty optional texts dropped) and `unit_label`; `toYaml` writes them in the key order of 3.1, each code as a flow map. Messages for a malformed `codes` entry follow the existing zod wording (`Node "N": codes.0.code is missing.`). |
| `src/model/validate.ts` | The errors and the format warning of 4.1. |
| `src/lib/terminology.ts` | New (3.5). |
| `src/store/lookupStore.ts` | New (3.6). |
| `src/lib/copy.ts` | `FIELD_TIPS.unit` reworded, `FIELD_TIPS.codes` added (`Codes: the standard medical codes this variable stands for, such as a LOINC code for a lab value. Others use them to match the variable to their own data.`), a `CODES` object with every text of 4.3–4.6 and the two notices. |
| `src/components/CodesSection.tsx`, `FindCodeDialog.tsx`, `UnitField.tsx` | New (4.3, 4.4, 4.6). |
| `src/components/NodeEditor.tsx` | Uses `UnitField` and `CodesSection`; its own `UnitField` function is removed. |
| `src/components/FileActions.tsx` | `warnings` is `validateGraph(graph).warnings` plus `lookupWarnings`. |
| `src/components/CodeDialog.tsx` | The sentence of 4.7 in four format notes. |
| `src/App.tsx` | The `graphStore` subscription that calls `checkGraph`, and the `online` listener. |
| `docs/FORMAT.md` | `codes`, `unit`, `unit_label`, the systems table, the guarantees and warnings, the notices; the example gains one coded node. |
| `README.md` | One sentence on codes and the two notices. |
| `docs/SPEC.md`, `CLAUDE.md` | The rule of 4.8. |

No new npm dependency and no new shadcn/ui component: the dialog uses `dialog`, `input`, `select`, `button`, `label` and `tooltip`, which exist.

## 6. Licences and notices

- **LOINC** is free to use; an app that shows LOINC content must show LOINC's copyright notice. The exact wording is to be copied from <https://loinc.org/kb/license/> (the page could not be read while this design was written; GitHub issue #14). Until then the placeholder is: `This material contains content from LOINC (http://loinc.org). LOINC is copyright © Regenstrief Institute, Inc. and the LOINC Committee and is available at no cost under the license at http://loinc.org/license.`
- **UCUM:** `UCUM codes: Copyright © Regenstrief Institute, Inc. All rights reserved. Licensed under the UCUM License (https://ucum.org/license).` The app does not ship or change the UCUM tables; it only talks to a service that has them, which the UCUM licence allows.
- **NLM:** the service is free and needs no registration. The app does not use NLM's name to promote itself; it names NLM only to say where requests go.
- **SNOMED CT, ICD-10-GM, ATC:** the app ships none of their content. A user who types a SNOMED CT label needs their own SNOMED CT licence (free in Germany through BfArM, per country elsewhere); see Open issues.

The notices appear at the foot of the Find a code dialog, in README.md and in FORMAT.md.

## 7. Decisions and alternatives considered

| Topic | Chosen | Alternatives considered | Why |
|---|---|---|---|
| How lookup works | Live calls to NLM from the browser, always on | Opt-in switch (recommended); offline format checks only; code lists bundled in the app | User's choice. GraphCreator is a browser tool and online by default; a switch is one more thing to explain. |
| Code books | LOINC searchable; SNOMED CT, ICD-10-GM, ICD-10 and ATC typed and format-checked | LOINC and UCUM only; also HPO, MONDO, Orphanet through EBI OLS4 | Covers the report's first set without a server or a SNOMED licence. The rest is in IDEAS.md. |
| YAML shape | `codes` list with short system names | FHIR-literal `concept.coding` with URIs; compact list with URIs | Reads like the rest of the file; the systems table converts to FHIR mechanically. |
| What carries codes | Nodes and units | Also levels; nodes only | Coded levels touch levels, shares and per-level signs; deferred. |
| Unit | `unit` is the UCUM code, `unit_label` the everyday wording | Keep `unit` free and add `unit_code` (recommended); one field checked softly | User's choice: one unit that is the standard one, with an optional alias. |
| Name of the alias | `unit_label` | `unit_alias`, `unit_text` | Says which of the two people read. |
| Fields of a code | `system`, `code`, `display`, optional `version`; first entry is primary | No version; an explicit `primary` flag | The label keeps the file readable offline; list order needs no extra rule. |
| Other systems | Known short name or a full URI | Known names only; any text | Open for OMOP, HPO or local lists without a format change, while typos such as `lonic` are caught. |
| Format version | Stay on `graphcreator/0.1` | Write `0.2` when codes are used (recommended); always write `0.2` | User's choice: there is one hosted copy of the app, which always reads older files. |
| Old units | Warning with a one-click fix | Convert on open; warning only | The app does not rewrite files on its own. |
| How units are checked | NLM's UCUM service | Own offline checker (recommended); both | User's choice: always up to date, no unit table to ship. Offline the unit shows as not checked. |
| When codes are checked | Format always; lookup automatic | Lookup on a button (recommended); format only | User's choice. NLM supports it: one small request per code, cached for the session. |
| Type check | LOINC data type against the node type, at pick and in the automatic check; nothing stored | Store the scale in the file; no check | NLM gives `datatype`, not LOINC's scale, so only number against choice can be told. |
| Privacy rule | Reworded (4.8), with a note in the app | Also an off switch; reword without a note | People should see what is sent where they type it. |
| Where the search lives | Suggestions in the node editor without asking, a dialog behind "More…" | Dialog only (recommended); a search box in the editor | User's choice: a doctor who does not know LOINC still gets a code offered. It means node names go to NLM, which 4.8 states. |
| What the search covers | LOINC measurements | With a "Show diagnoses" button on NLM's ICD-10-CM (recommended); both at once | User's choice. ICD-10-CM is the US edition; diagnosis search is in IDEAS.md. |
| Autofill | Fill an empty type and unit, warn on conflict | Offer only; warn only | Saves a step and never overwrites. |
| Export formats | YAML and share links only | Also networkx and GML; every format that carries `unit` | The native file is the one meant for sharing between hospitals. |
| Where the design lives | `docs/CODES_SPEC.md` | New sections in SPEC.md | SPEC.md is over 4,000 lines; IDEAS.md allows a `docs/<TOPIC>_SPEC.md`. |
| Lessons and locked graphs | No lookups or suggestions in a lesson; a locked graph is checked but gets no suggestions | Same behaviour everywhere | Keeps lessons free of network calls; a locked graph cannot take a new code anyway. Made while writing; open to change. |
| When suggestions are asked | Once per committed node name | On every keystroke | Fewer requests, and half-typed names are not sent. Made while writing; open to change. |
| Retrying failed lookups | Only after the browser comes back online (`retryUnchecked`) | On every graph change | Decided while building phase 84: retrying on each edit would hammer a service that is down. |
| Find a code during a lesson | Hidden, together with the suggestions and the note | Open the dialog on the by-hand form | Decided while building phase 85: the dialog searches on opening, and nothing is looked up in a lesson. |
| Make primary | Clicking a row after the first opens a menu with "Make primary" | A separate menu button per row | Decided while building phase 85; open to change. |
| Status marks | Lucide icons with a `data-status` attribute | The text glyphs of the sketches | SPEC.md 5.7.5 asks for Lucide icons. |
| Unit list | An inline list under the unit and label boxes | A popover | Decided while building phase 86: no new component, and choosing an entry is one commit. |
| Unit drafts | Reset when the node's unit or label changes from outside | Keep the draft | Decided while building phase 86: otherwise a later blur overwrites an autofilled unit. |
| Unknown-key message inside a code | `Node "N": unknown field "X" in item 1 of codes.` | The generic `Unknown field "X" in nodes.0.codes.0.` | Decided while building phase 81, so the message names the node. |
| A unit label alone on a node without a numeric type | Both errors: the unit error and the unit-label error | One error | Decided while building phase 82: each row of 4.1 is its own condition. |
| `version` | Stored when given, not filled in automatically | Always filled | NLM's search does not report the LOINC release per answer. |
| Licence notices and URIs | Placeholders now, tracked as GitHub issues #14–#16 | Settle them before building | User's choice: first make the feature work and be useful, then sort out the legal wording and credits. |
| NLM in the end-to-end tests | Every test gets a quiet mock by default (no results, every unit valid); `mockNlm(page, answers)` in `e2e/fixtures.ts` sets real answers or `down: true` | Abort every NLM request by default | Decided while building phase 88: aborted requests log console errors, which two smoke tests count. |
| Order of suggestions | Ship LOINC's common-test list and rank in the browser (4.9) | Re-sort NLM's results only; search tx.fhir.org instead; LOINC's own search | Researched 2026-12-19: LOINC's answer to poor search order is its common-test ranks, which NLM's free search does not expose. Re-sorting alone cannot reach codes NLM puts beyond its first results. tx.fhir.org orders better but is a community test server without an uptime promise. LOINC's own search needs a login. |
| Editions of the common list | SI and US, merged | SI only; US only; a setting | User's choice: the tool is for everyone, so the molar and the mass version of a measurement both come first and people pick by the unit shown. |
| What the common list holds | Code, name, data type, unit, ranks | Codes and ranks only | User's choice. Names let the app match a node name itself, also when NLM is down. Fetching 500 results and filtering by code missed common codes in a live test. LOINC allows shipping names with its notice (GitHub issue #14). |
| Who keeps the common list | A script builds it from the two published lists | A list written by hand | User's choice: no list is maintained by hand. |
| Vital signs and lifestyle | No list; the name-closeness rule of 4.9 | A hand-made list of about 40 codes | User's choice. Tested live: the rule puts the plain-named codes first for blood pressure, heart rate, weight, height, smoking and alcohol. |
| Which unit version comes first | Molar, unless the node's unit matches the mass version | Mass first; by browser language | User's choice. Molar units are the standard in most countries. |
| Number of suggestions | Four, each with its unit | Three; one row per measurement with a unit choice inside | User's choice: two measurements with both unit versions fit. |
| Sources of the common list | Public copies: NLM's PDF (US), the Swiss lab-order guide's value set (SI) | LOINC's own downloads | They need no LOINC login, so the script runs unattended. |
| Reading the US PDF | Rows are found by the LOINC code at the start of a line, the rank by its place under the `Rank` heading | Only rows that start with the sheet's row number | Found while building phase 89: half of the rows have their row number on another line. The two editions agree on the first ranks (creatinine, hemoglobin, potassium), which also confirms that the SI list is in rank order. |
| A plain name among the first four | The closest plain-named code takes the third place when the first four are all lab tests | Leave "Alcohol use" below the ethanol tests; a rule for the word "alcohol" | Found while building phase 90: the acceptance row for alcohol failed. The rule is general and serves the wish that lifestyle variables are found. |
| The hemoglobin row of the acceptance table | The molar code `59260-0`, then `718-7` | `718-7` first, as first written | The row was written before the molar-first rule was applied to it; hemoglobin has both unit versions. |
| Layout of a suggestion | Two lines: the name, then code and unit | One line with the name cut off | Found while trying phase 93 in the browser: with the unit added, one line left room for about ten letters of the name. |
| A mark for common codes | None; the order is the signal | A "common" badge | Keeps the rows quiet. |
| ATC editions | `atc` is the WHO code book; `atc-de` is the German edition | One short name for the German edition only; WHO only | User's choice on 2026-12-19: the tool is universal, so WHO is the standard, with the German edition as an extra, like `icd-10` and `icd-10-gm`. |
| Place of the Codes block | Between Role and Type | Below Description, as first built | User's choice on 2026-12-19 after trying it: a code sets the type and the unit, so it is the logical thing to choose first; what it sets can be changed afterwards. |
| The unit tip in `e2e/editing.spec.ts` | Phase 80 also updates the test's own copy of the tip | Leave it to phase 88 | Deviation found while building: the test hard-codes the text, so the suite failed without it. The tip was also shortened to fit the 30-word limit that `copy.test.ts` checks. |

## 8. Implementation phases

Phases form a dependency graph and are grouped into waves. Every phase in a wave depends only on phases in earlier waves and owns a disjoint set of files, so a wave can run in parallel (one sub agent per phase, "run wave N") or phase by phase. A wave is one commit and leaves the full test suite passing. Status: `[ ]` to do, `[x]` done (with the wave's commit hash).

The general rules of SPEC.md section 8 apply to every phase: read both documents first; change only the files the phase owns; no new shadcn/ui components and no new npm dependencies; "all checks" means `npm run typecheck`, `npm run lint`, `npm test` and `npm run test:e2e`. Code and YAML carry no comments (the lint fails on them). No unit or end-to-end test calls NLM: unit tests pass a fake `fetchFn` or use `setTerminologyClient`, and Playwright tests answer the two NLM hosts with `page.route`.

### Task graph

| Phase | Title | Depends on | Wave | Owns files |
|---|---|---|---|---|
| 80 | Code contracts | none | 36 | `src/model/schema.ts`, `src/model/graph.ts` (+ test), `src/model/codes.ts`, `src/lib/terminology.ts`, `src/store/lookupStore.ts`, `src/lib/copy.ts` (+ test), `e2e/editing.spec.ts` (its copy of the unit tip), `docs/SPEC.md`, `CLAUDE.md` |
| 81 | YAML read and write | 80 | 37 | `src/model/yaml.ts`, `src/model/yaml.test.ts` |
| 82 | Format checks and validation | 80 | 37 | `src/model/codes.ts`, `src/model/codes.test.ts`, `src/model/validate.ts`, `src/model/validate.test.ts` |
| 83 | NLM client | 80 | 37 | `src/lib/terminology.ts`, `src/lib/terminology.test.ts` |
| 84 | Lookup store | 80 | 37 | `src/store/lookupStore.ts`, `src/store/lookupStore.test.ts` |
| 85 | Codes block and Find a code dialog | 80 | 37 | `src/components/CodesSection.tsx`, `src/components/FindCodeDialog.tsx`, `src/components/addLoincCode.ts` |
| 86 | Unit field | 80 | 37 | `src/components/UnitField.tsx` |
| 87 | Reader doc and notices | 80 | 37 | `docs/FORMAT.md`, `README.md`, `docs/IDEAS.md` |
| 88 | Integration and end-to-end tests | 81–87 | 38 | `src/components/NodeEditor.tsx`, `src/components/FileActions.tsx`, `src/components/CodeDialog.tsx`, `src/App.tsx`, `src/lib/copy.ts` (+ test), `src/components/CodesSection.tsx`, `FindCodeDialog.tsx` and `UnitField.tsx` (the missing texts only), `e2e/codes.spec.ts`, `e2e/fixtures.ts`, this document's status lines, `docs/SPEC.md` (Status line) |
| 89 | Common list and ranking contracts | 88 | 39 | `scripts/build-common-loinc.mjs`, `scripts/README.md`, `src/data/commonLoinc.json`, `src/lib/commonLoinc.ts`, `src/model/commonCodes.ts`, `src/model/__fixtures__/loincSearch/*.json`, `tsconfig.app.json`, `.prettierignore` |
| 90 | Ranking | 89 | 40 | `src/model/commonCodes.ts`, `src/model/commonCodes.test.ts` |
| 91 | Wider NLM search | 89 | 40 | `src/lib/terminology.ts`, `src/lib/terminology.test.ts` |
| 92 | Reader doc for the common list | 89 | 40 | `README.md`, `docs/FORMAT.md`, `docs/IDEAS.md` |
| 93 | Ranked suggestions in the editor | 90–92 | 41 | `src/store/lookupStore.ts` (+ test), `src/components/CodesSection.tsx`, `src/components/FindCodeDialog.tsx`, `src/lib/copy.ts` (+ test), `e2e/codes.spec.ts`, `e2e/fixtures.ts`, this document's status lines |

### Wave 36: Code contracts [x]

Phases: 80. Parallel: single phase. Integration check after the wave: all checks.

#### Phase 80: Code contracts [x] (c2f9a97)

- **Goal:** every type, signature and text the later phases code against exists and compiles; behaviour is stubbed.
- **Depends on:** none.
- **Owns files:** see the task graph.
- **Contracts used:** `GNode`, `updateNode`, `FileNodeSchema`, `FIELD_TIPS`, `Issue` as they are.
- **Work:**
  - `schema.ts` and `graph.ts` as in 3.3, with the full `updateNode` clean-up.
  - `codes.ts` with every export of 3.4: `SYSTEM_URIS`, `SYSTEM_LABELS`, `isKnownSystem`, `isSystemUri`, `systemLabel` and `codeKey` real; `checkCodeFormat` returning `null`, the two check-digit functions returning `true`, `suggestUcum` returning `null`, and `loincKind`, `kindFitsType`, `typeForKind` real.
  - `terminology.ts` with the types of 3.5 and the four functions returning `{ ok: false }`.
  - `lookupStore.ts` with the state shape, actions that do nothing, `lookupWarnings` returning `[]`, `codeStatus` returning `'unchecked'`, and `setTerminologyClient`.
  - `copy.ts`: `FIELD_TIPS.unit`, `FIELD_TIPS.codes` and the `CODES` object with every text quoted in 4.3–4.6 and section 6. LOINC's notice is the placeholder of section 6 until GitHub issue #14 is done.
  - `docs/SPEC.md` section 1 and `CLAUDE.md`: the rule of 4.8.
- **Tests:** `graph.test.ts`: the `updateNode` clean-up rules of 3.3 (label dropped with the unit, both dropped on a type change, empty `codes` removed, texts trimmed). `copy.test.ts`: its existing checks pass for the new texts.
- **Done when:** all checks pass and no behaviour of the app has changed, apart from the unit tooltip's text.
- **Out of scope:** reading or writing the new keys, any check, any network call, any UI.

### Wave 37: Code parts [x] (d3a7922)

Phases: 81–87. Parallel: yes. Integration check after the wave: all checks.

#### Phase 81: YAML read and write [x]

- **Goal:** the file carries `codes` and `unit_label`.
- **Depends on:** 80.
- **Owns files:** `src/model/yaml.ts`, `src/model/yaml.test.ts`.
- **Contracts used:** 3.1, 3.3.
- **Work:** `parseYaml` and `toYaml` as in section 5. Each code is written as a flow map with keys in the order `system`, `code`, `display`, `version`; the existing YAML 1.1 quoting visit then quotes all-digit codes.
- **Tests:** round trip of the example in 3.1; key order; `"44054006"` stays text when read by a YAML 1.1 rule (quoted in the output); empty `display` dropped; a file without the new keys writes byte for byte as before; an unknown key inside a code is refused with a message naming the node.
- **Done when:** `npm test` passes.
- **Out of scope:** validation messages of 4.1.

#### Phase 82: Format checks and validation [x]

- **Goal:** codes are checked offline.
- **Depends on:** 80.
- **Owns files:** `src/model/codes.ts`, `src/model/codes.test.ts`, `src/model/validate.ts`, `src/model/validate.test.ts`.
- **Contracts used:** 3.2, 3.4, 4.1.
- **Work:** real `checkCodeFormat`, `loincCheckDigitOk` (Luhn over the digits before the dash), `snomedCheckDigitOk` (Verhoeff), `suggestUcum` with the table of 3.4; the errors and the warning of 4.1 in `validateGraph`.
- **Tests:** `codes.test.ts`: valid and invalid samples per system (`4548-4` valid, `4548-5` wrong check digit, `44054006` valid, `44054007` wrong check digit, `E11`, `E11.9`, `E1`, `A10BA02`, `A10B`, `A1`); a URI system is never checked; every row of the `suggestUcum` table, case and plural. `validate.test.ts`: each error and the warning with its exact message.
- **Done when:** `npm test` passes.
- **Out of scope:** anything online.

#### Phase 83: NLM client [x]

- **Goal:** the four functions of 3.5 talk to NLM.
- **Depends on:** 80.
- **Owns files:** `src/lib/terminology.ts`, `src/lib/terminology.test.ts`.
- **Contracts used:** 3.5.
- **Work:** build the URLs with `URLSearchParams` and `encodeURIComponent`; parse the answers defensively; the 8-second timeout with `AbortSignal.timeout` combined with the caller's signal.
- **Tests:** with a fake `fetchFn`: the exact request URL per function; the recorded answers of 3.5 parse to the documented values; `lookupLoinc` returns `null` when no item matches exactly; a network error, a 503 and a malformed body each give `{ ok: false }`; `isValidUcum('mm[Hg]')` encodes the brackets.
- **Done when:** `npm test` passes.
- **Out of scope:** caching, queueing.

#### Phase 84: Lookup store [x]

- **Goal:** the session cache, the queue and the lookup warnings.
- **Depends on:** 80.
- **Owns files:** `src/store/lookupStore.ts`, `src/store/lookupStore.test.ts`.
- **Contracts used:** 3.6, 4.2, the client signatures of 3.5 (through `setTerminologyClient`), `checkCodeFormat` (a stub in this wave: the tests must not rely on it rejecting anything).
- **Work:** `checkGraph`, `suggestFor`, `retryUnchecked` with at most 4 requests at once; `lookupWarnings` and `codeStatus` as in 4.2.
- **Tests:** with a fake client: a code is asked once however often `checkGraph` runs; `{ ok: false }` gives `unchecked` and is asked again after `retryUnchecked`; never more than 4 requests out; each row of the 4.2 table with its exact message; no warning for `pending` and `unchecked`; `codeStatus` for each mark.
- **Done when:** `npm test` passes.
- **Out of scope:** the subscription to `graphStore` (phase 88).

#### Phase 85: Codes block and Find a code dialog [x]

- **Goal:** the two components of 4.3 and 4.4, not yet mounted.
- **Depends on:** 80.
- **Owns files:** `src/components/CodesSection.tsx`, `src/components/FindCodeDialog.tsx`.
- **Contracts used:** `useLookupStore`, `codeStatus`, `searchLoinc`, the `CODES` texts, `updateNode` of `useGraphStore`, `useLessonStore` (`active`), `InfoTip`, 3.4.
- **Work:** `CodesSection({ node }: { node: GNode })` and `FindCodeDialog({ node, open, onOpenChange })` as in 4.3–4.5, in the style of the other editor blocks (`FieldLabel` pattern of `NodeEditor.tsx`, `ListEditor.tsx` for row layout).
- **Tests:** none in this phase (components are covered end to end in phase 88).
- **Done when:** `npm run typecheck` and `npm run lint` pass.
- **Out of scope:** mounting in `NodeEditor.tsx`.

#### Phase 86: Unit field [x]

- **Goal:** the component of 4.6, not yet mounted.
- **Depends on:** 80.
- **Owns files:** `src/components/UnitField.tsx`.
- **Contracts used:** `useLookupStore` (`ucum`), `searchUcum`, `suggestUcum`, the `CODES` texts, `FIELD_TIPS.unit`.
- **Work:** `UnitField({ id, node, readOnly, onCommit })` with `onCommit(patch: { unit?: string; unitLabel?: string })`.
- **Tests:** none in this phase.
- **Done when:** `npm run typecheck` and `npm run lint` pass.
- **Out of scope:** removing the old `UnitField` from `NodeEditor.tsx`.

#### Phase 87: Reader doc and notices [x]

- **Goal:** readers of the file know the new keys.
- **Depends on:** 80.
- **Owns files:** `docs/FORMAT.md`, `README.md`, `docs/IDEAS.md`.
- **Contracts used:** 3.1, 3.2, 4.1, section 6.
- **Work:** FORMAT.md as in section 5, with a "Codes" part under Meaning and a reading rule ("convert a short system name with the table; treat an unknown URI as an opaque code system; `unit` is UCUM, and a file written before this change may hold free text"). Check the five URIs of 3.2 against the HL7 and fhir.de pages and correct this document if one differs. README sentence and notices. In IDEAS.md, move anything this design now delivers out of the "Medical codes" list.
- **Tests:** none; `python scripts/check-formats.py` is unaffected.
- **Done when:** the Python example in FORMAT.md still runs on the new example file.
- **Out of scope:** a JSON Schema.

### Wave 38: Codes integration [x] (e553fe8)

Phases: 88. Parallel: single phase. Integration check after the wave: all checks.

#### Phase 88: Integration and end-to-end tests [x]

- **Goal:** the feature works in the app.
- **Depends on:** 81–87.
- **Owns files:** see the task graph.
- **Contracts used:** everything above.
- **Work:** mount `UnitField` and `CodesSection` in `NodeEditor.tsx` and remove the old unit function; merge `lookupWarnings` into `FileActions.tsx`; the 4.7 sentence in `CodeDialog.tsx`; the subscription and the `online` listener in `App.tsx`; a `mockNlm(page, answers)` helper in `e2e/fixtures.ts` that routes both NLM hosts, and a default route in the shared fixture that answers every NLM request with an empty result so no existing test reaches the network. Routes match on host and path, not on the query text: the client writes commas as `%2C`. Mount the unit field as `<UnitField id node readOnly onCommit={(patch) => updateNode(node.id, patch)} />`. Add the texts the components had to make up or leave out to `CODES` and use them: names for the ok and pending marks (`Checked`, `Checking…`), `Remove code <system> <code>`, `Add <code>`, a line for a duplicate (`This variable already has that code.`), a line for a system URI that is not a URI, a toast for a code added by hand (`Added <system> <code>.`), and a line when the unit search finds nothing. The components carry `data-status` on every status mark for the tests.
- **Tests:** `e2e/codes.spec.ts`: a node named HbA1c shows suggestions and Add fills type and unit, undone in one step; the dialog searches, adds by hand and refuses a duplicate; a wrong check digit shows a warning; an unknown LOINC code shows a warning after lookup; the unit `years` offers the fix and the fix sets `a` with the label; NLM unreachable shows "not checked" and saving still works; a saved file contains `codes` and `unit_label` and opens again; a locked graph shows codes read-only; no NLM request is made during a lesson.
- **Done when:** all checks pass; the status lines here and in SPEC.md say the feature is implemented.
- **Out of scope:** everything in Open issues.

### Wave 39: Common list and contracts [x] (1ef284a)

Phases: 89. Parallel: single phase. Integration check after the wave: all checks.

#### Phase 89: Common list and ranking contracts [x]

- **Goal:** the common list exists as data, the loader works, the ranking functions exist as stubs, and recorded NLM answers are in the repo for the tests of phase 90.
- **Depends on:** 88.
- **Owns files:** see the task graph.
- **Contracts used:** `LoincItem` and the lookup request of 3.5; `loincKind` of 3.4.
- **Work:**
  - `scripts/build-common-loinc.mjs` as in 3.7; run it and commit `src/data/commonLoinc.json`. Check that the SI source is in rank order (its first codes are `14682-9`, `718-7`, `2823-3`); if it is not, stop and report.
  - `src/lib/commonLoinc.ts` as in 3.7, real. Add `"resolveJsonModule": true` to `tsconfig.app.json` if the import needs it, and the data file and the fixtures to `.prettierignore`.
  - `src/model/commonCodes.ts` with every export of 3.7: `searchWords` real; `matchCommon` returning `[]`; `isNoise` returning `false`; `closeness` returning `0`; `rankCandidates` returning `found` unchanged; `unitFamily` returning `null`; `orderForUnit` returning `items` unchanged.
  - Fixtures: for every node name of the table in 4.9, the answer of `searchLoinc(name, { max: 500 })` with `type=question`, stored as `src/model/__fixtures__/loincSearch/<name with dashes>.json` holding a `LoincItem[]`. A small script step or a one-off run may produce them; they are data, not code.
  - `scripts/README.md`: what the build script does and when to run it.
- **Tests:** none new; the data file is checked by a short test in phase 90.
- **Done when:** all checks pass; the data file has between 2,000 and 2,600 entries; every expected code of the table in 4.9 that is a lab test is in the data file (report any that is not); the app behaves as before.
- **Out of scope:** any ranking, any change to the client, the store or the components.

### Wave 40: Ranking parts [x] (616a5b8)

Phases: 90, 91, 92. Parallel: yes. Integration check after the wave: all checks.

#### Phase 90: Ranking [x]

- **Goal:** `commonCodes.ts` ranks as 4.9 says.
- **Depends on:** 89.
- **Owns files:** `src/model/commonCodes.ts`, `src/model/commonCodes.test.ts`.
- **Contracts used:** the signatures of 3.7; `loincKind` from `src/model/codes.ts`; the fixtures and the data file of phase 89 (read-only).
- **Work:** real bodies for `matchCommon`, `isNoise`, `closeness`, `rankCandidates`, `unitFamily`, `orderForUnit`, following 4.9 rule by rule.
- **Tests:** `commonCodes.test.ts`: `searchWords` and `closeness` on small inputs; `isNoise` for each noise word and data type; pairs are adjacent with the molar code first; `orderForUnit` swaps only the matching pair; `keepNoise` sorts noise last; with `found` empty the common matches still come back in rank order; the acceptance table of 4.9, one case per row, against the fixtures and the real data file; the data file itself (every entry has a code and a display, ranks are positive whole numbers, no code twice).
- **Done when:** all checks pass. A table row the rule cannot meet is reported with the order it produced; it is not fixed with a rule for one name.
- **Out of scope:** the store, the components, the client.

#### Phase 91: Wider NLM search [x]

- **Goal:** `searchLoinc` returns measurements only and can return 500 of them.
- **Depends on:** 89.
- **Owns files:** `src/lib/terminology.ts`, `src/lib/terminology.test.ts`.
- **Contracts used:** 3.5.
- **Work:** export `LOINC_SEARCH_MAX = 500`; `searchLoinc` caps `max` at it and adds `type=question` to the search request (parameter order `terms, type, maxList, df, ef`); `lookupLoinc` is unchanged and sends no `type`, so a panel code typed by hand is still found. Section 3.5 of this document is updated by phase 93, not here.
- **Tests:** `terminology.test.ts`: the search URL carries `type=question` and the capped `maxList`; the lookup URL is unchanged.
- **Done when:** all checks pass.
- **Out of scope:** ranking, the callers.

#### Phase 92: Reader doc for the common list [x]

- **Goal:** readers know the app ships a list of common LOINC codes and where it comes from.
- **Depends on:** 89.
- **Owns files:** `README.md`, `docs/FORMAT.md`, `docs/IDEAS.md`.
- **Work:** `README.md`: one paragraph in the medical-codes part: suggestions are ordered with LOINC's list of common lab tests, which ships with the app, with the LOINC notice already there. `docs/FORMAT.md`: no format change; add nothing unless it mentions how suggestions work. `docs/IDEAS.md`, under "Medical codes": remove "a bundled list of common LOINC codes for offline search" from the switch bullet, and add the ideas set aside here: a hand-made list of scores and questionnaires; a setting for the preferred unit system; the node's description as extra search words; a second search service as fallback.
- **Tests:** none.
- **Done when:** `npx prettier --check README.md` passes and the links work.
- **Out of scope:** the licence wording (GitHub issue #14).

### Wave 41: Ranked suggestions [x] (53bd834)

Phases: 93. Parallel: single phase. Integration check after the wave: all checks.

#### Phase 93: Ranked suggestions in the editor [x]

- **Goal:** the editor and the dialog show ranked codes with their units.
- **Depends on:** 90–92.
- **Owns files:** see the task graph.
- **Contracts used:** 3.7 and 4.9; `LOINC_SEARCH_MAX`; `loadCommonCodes`, `setCommonCodes`.
- **Work:**
  - `lookupStore.ts`: `suggestFor` as in 4.9 (load the list, search with `max: LOINC_SEARCH_MAX`, rank, keep `SUGGESTION_POOL`; local matches when NLM fails). Its own `SUGGESTION_COUNT` goes.
  - `CodesSection.tsx`: `MAX_SUGGESTIONS` becomes 4; apply `orderForUnit(items, node.unit)`; show the unit on each row.
  - `FindCodeDialog.tsx`: search with `max: LOINC_SEARCH_MAX`, rank with `keepNoise: true`, show 25; local matches when NLM fails.
  - `copy.ts` only if a new text is needed; none is expected.
  - `e2e/fixtures.ts`: `mockNlm` honours `maxList` and may return its answers in a poor order. `e2e/codes.spec.ts`: a node named HbA1c gets `4548-4` as its first suggestion although the mock lists it last; a node named creatinine gets the molar and the mass code as the first two rows, each with its unit, and the mass one first once the node's unit is `mg/dL`; with NLM down a node named creatinine still gets suggestions; the dialog lists a deprecated code last. Existing tests keep passing.
  - This document: 3.5 gets `LOINC_SEARCH_MAX` and `type=question`; 3.6 the new `suggestFor`; the status lines; the "Search ranking" entry of Open issues. Close GitHub issue #17 in the wave's commit message or by hand.
- **Tests:** `lookupStore.test.ts`: ranking is applied, the pool size, the offline case, one search per name as before. The end-to-end cases above.
- **Done when:** all checks pass, and a run of the built app against the real NLM service shows `4548-4` first for a node named HbA1c.
- **Out of scope:** everything in Open issues and IDEAS.md.

## 9. Tests

| File | Checks |
|---|---|
| `src/model/graph.test.ts` | `updateNode` clean-up for `codes` and `unitLabel`. |
| `src/model/yaml.test.ts` | Round trip, key order, quoting of digit codes, unchanged output for files without codes. |
| `src/model/codes.test.ts` | Format checks per system, check digits, `suggestUcum`, `loincKind`, `kindFitsType`. |
| `src/model/validate.test.ts` | The errors and the warning of 4.1. |
| `src/lib/terminology.test.ts` | Request URLs, parsing, failure cases. |
| `src/store/lookupStore.test.ts` | Cache, queue, retry, every lookup warning, status marks. |
| `src/model/commonCodes.test.ts` | Words, closeness, noise, unit pairs, the acceptance table of 4.9, the shape of the data file. |
| `e2e/codes.spec.ts` | The flows listed in phases 88 and 93, with NLM mocked. |

## 10. Open issues

- **LOINC notice wording:** the app uses the placeholder of section 6 until the exact text is copied from loinc.org (GitHub issue #14).
- **System URIs:** checked on 2026-12-19 (3.2); `atc-de` added for the German ATC edition. GitHub issue #15 closes with the next release.
- **SNOMED CT licence:** the app stores labels a user types. Whether the hosted app needs a BfArM affiliate licence for that, and what to tell users outside Germany, is to be settled before SNOMED CT is promoted in the app (GitHub issue #16).
- **NLM as a dependency:** there is no availability promise, and NLM asks to be contacted above 50,000 calls a day. If usage grows or the service proves unreliable, the options are an off switch, a bundled code list or an own UCUM checker (all in IDEAS.md).
- **Node names leave the browser:** the suggestions send them. If that proves unwelcome in hospitals, make suggestions a click ("Find a code") instead of automatic.
- **`suggestUcum` details:** `ms` is offered `m` (the trailing-s rule), which only shows if NLM ever calls `ms` unknown; only the micro sign `µ` is matched, not the Greek letter `μ`.
- **A LOINC code written with the URI system** (`http://loinc.org` instead of `loinc`) is not looked up.
- **FORMAT.md:** its example carries a SNOMED CT label (see GitHub issue #16), and its older bullet "Compared with a clean wound (the first level)…" reads against the no-reference-level rule; both are left for a later pass.
- **Search ranking:** built (3.7, 4.9; GitHub issue #17). Tried against the live service on 2026-12-19: "HbA1c" gives `4548-4` first, "creatinine" the molar and the mass code, "Systolic blood pressure" `8480-6`, "Alcohol" the two ethanol tests and then "Alcohol use", "Smoking" the smoking status codes. Until then the editor shows NLM's first three results in NLM's order.
- **Age of the common lists:** LOINC says the ranks of the SI edition are frozen until it has new frequency data, and the US guide is from 2017. They are still the best public signal. The SI list is read from the Swiss lab-order guide's copy; if that copy goes away, LOINC's own download (free login) is the source.
- **The common list ships LOINC names:** allowed with LOINC's notice; the exact wording is GitHub issue #14.
- **Vague node names:** tested live, "BMI" and "temperature" put the usual code second or third (for "BMI" the first is "Estimated BMI greater than 40"), and "pregnant" finds survey questions; "Body temperature" and "Pregnancy status" find the right code. The acceptance table of 4.9 measures this.
- **Console noise when NLM is down:** a failed request shows as a browser console error; the app itself copes.
- **Ordinal against categorical:** NLM does not expose LOINC's scale, so the type check cannot tell them apart.
- **ICD-10-GM pattern:** the format check accepts the common forms; special suffixes beyond `!`, `*` and `+` would show a false warning.
- **Units in other formats:** dagitty, GML, DOT and networkx now export the UCUM code and lose the label.
- **Deferred, in [IDEAS.md](IDEAS.md):** codes per level, search for diagnoses and ontologies, codes in the other export formats, a coded node list in a report, JSON-LD or FHIR export, OMOP and UMLS ids.
