# GraphCreator ideas

Features deliberately left out of v1. Nothing here is designed yet. When one is picked up, it gets its own design (a section in [SPEC.md](SPEC.md) or a separate `docs/<TOPIC>_SPEC.md`) before implementation. Background for many of these is in [research.md](research.md).

## Causal analysis

Adjustment sets, implied independencies, path highlighting, instrumental variables and an in-app Tennant report are built ([SPEC.md](SPEC.md) 4.13–4.14 and 5.8). Still deferred:

- An exportable reporting summary following Tennant et al. (2021): estimand, implied adjustment set, alternative sets.
- Alternative adjustment sets with a written rationale for the one chosen.
- Direct effects (adjustment for the controlled direct effect), and non-minimal sets (DAGitty's "all" and "canonical" sets).
- The analysis marking (paths, highlighted circles) in exported images.

## Simulation and code export

- Generate runnable simulation code from the typed model: R `simDAG` and Python DoWhy-GCM.
- Per-node distribution hints and value ranges (min/max), numeric per-edge coefficients and noise distributions. Level shares, a node's functional form and edge sign and strength bands are built ([SPEC.md](SPEC.md) 4.16 and 5.9; [FORMAT.md](FORMAT.md) for readers).
- "Sample N datasets from this DAG" with randomised edge strengths and nonlinearities (link to synthetic-SCM priors for tabular foundation models).

## Graph model

- Bidirected edges (`A <-> B`, latent confounding) and undirected edges, including dagitty import/export of them.
- Graph-level estimand field (focal exposure, outcome, effect type).
- Omitted-arc justifications: node pairs deliberately left unconnected, each with a reason.
- Edge decision history (ESC-DAGs style keep/reverse/delete log).

## Medical codes

Codes on nodes (LOINC searchable; SNOMED CT, ICD-10-GM, ICD-10 and ATC typed by hand), UCUM units with a label, and lookup and checks through the US National Library of Medicine are built ([CODES_SPEC.md](CODES_SPEC.md); [FORMAT.md](FORMAT.md) for readers). The design follows the FHIR pattern of several codings per concept, which the German Medical Informatics Initiative core data set and the European Health Data Space specifications also use. Still deferred:

- Codes per level of a categorical or ordinal node (LOINC answer lists and their answer codes, SNOMED CT values), so that categories match between data sets too.
- Search for diagnoses: NLM's ICD-10-CM list behind a "Show diagnoses" button (US edition; codes match ICD-10-GM mostly at three characters).
- Search in the free ontologies through EBI OLS4, which needs no key: HPO (phenotypes), MONDO (diseases), Orphanet (rare diseases). HPO has its own licence with a citation and version duty.
- Search for SNOMED CT, ICD-10-GM, OPS and ATC. No free public search exists; it needs a self-hosted terminology server (Snowstorm Lite, the WHO ICD-API container) or static lists built from the BfArM files, and for SNOMED CT an affiliate licence.
- More known systems by short name: OPS (German procedures), ICD-11, RxNorm, HPO, MONDO, Orphanet, MeSH; OMOP concept ids and UMLS CUIs as extra codings, never as the only one.
- LOINC's scale (quantitative, ordinal, nominal) for an exact type check, from a source that exposes it (LOINC's own FHIR server needs a login).
- The code book release filled in automatically as `version`.
- A switch to turn lookups off, for locked-down hospital networks; an own offline UCUM checker.
- Better suggestions beyond the common lab list ([CODES_SPEC.md](CODES_SPEC.md) 4.9): a list of common scores and questionnaires; a setting for the preferred unit system (molar or mass first); the node's description as extra search words; a second search service as fallback when NLM is down.
- An explicit primary flag on a code, instead of list order.
- Codes and unit labels in the other export formats (networkx JSON and GML first, dagitty details, DOT).
- Units and unit labels on the canvas and in exported images.
- A coded node list in the reporting summary (Tennant et al. 2021), and per-edge evidence types in the style of ESC-DAGs.
- Export as JSON-LD or RDF (`skos:exactMatch` to code IRIs) and as FHIR resources; there is no standard yet for coded causal DAGs, so the YAML format could aim to be one.
- A policy text for users outside Germany on SNOMED CT, whose labels are licensed per country.
- A lesson on codes and units.

## Editor

- Keyboard-accessible list view of nodes and edges, for screen readers and bulk metadata editing.
- A local library of several named graphs in the browser.
- Optional LLM-suggested edges: opt-in, labelled by provenance, citations verified.
- Display settings stored per graph in the file (the six display options of [SPEC.md](SPEC.md) 4.18 are a preference in this browser for now), so share links and colleagues opening the file see the same look.

## Lessons

The lesson course (14 lessons in two tracks, the Help menu and Lessons dialog, picks on the canvas, the canvas pointer and progress) is built ([LESSONS.md](LESSONS.md), [SPEC.md](SPEC.md) 4.8 and 5.7.10–5.7.12; waves 19–21). Still deferred:

- Resuming a lesson mid-way.
- "Lesson: …" links at the end of info tooltips.
- Citations inside lessons beyond the Tennant et al. (2021) mention.
- Translations of the lesson texts.

## Import and export

PDF export, the legend, the dark-theme image, dagitty details and the GML, DOT, networkx JSON, bnlearn, Tetrad and Mermaid formats are built ([SPEC.md](SPEC.md) 4.2, 4.11, 4.15 and 5.4, waves 16–18). Still deferred:

- A versioned JSON Schema for the YAML format.
- Opening bnlearn, Tetrad and Mermaid; GraphML.
- A PDF with an embedded font (Hanken Grotesk), so names outside WinAnsi print correctly.

## Project and community

- Deployment of `develop` to `production` once a host is chosen; a custom domain from day one.
- `CITATION.cff` and Zenodo DOIs per release; a JOSS paper later (needs six months of public history and real research use).
- Companion packages: an R package reading the YAML into dagitty/ggdag objects, a Python package reading it into networkx/DoWhy.
- An example gallery (M-bias, colliders, mediation, confounding by indication) that doubles as test fixtures.
- Think-aloud usability sessions with five to eight epidemiologists.
- Dependabot.
