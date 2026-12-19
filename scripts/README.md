# Reference scripts

Development-time only. CI never runs these scripts; their output is committed. They use outside tools as oracles for the tests, and none of that code enters the app. Run each from the repository root.

## `dagitty-reference.R`

Writes the causal-analysis reference answers (spec 4.13, "Reference fixtures") to `src/model/__fixtures__/analysis/reference.json` with dagitty-R.

Install dagitty once. The R package curl needs the `libcurl4-openssl-dev` headers; without libv8 or libnode, V8 can fetch its own static libv8:

```bash
DOWNLOAD_STATIC_LIBV8=1 Rscript -e 'install.packages("dagitty", lib = Sys.getenv("R_LIBS_USER"))'
```

```bash
Rscript scripts/dagitty-reference.R
```

`graphs` holds, for every gallery file and by node name (dagitty ids; the gallery uses no labels):

- the roles dagitty read. Selected nodes are read from the file, because dagitty-R has no accessor for them.
- `adjustmentSets(g0, type = "minimal", effect = "total")`, where `g0` is `g` with the adjusted roles cleared. dagitty-R otherwise lists only sets containing every adjusted node, while GraphCreator lists them regardless of the adjusted set.
- `isAdjustmentSet(g, adjustedNodes(g))`.
- `impliedConditionalIndependencies(g, type = "missing.edge")`, duplicates kept.
- `instrumentalVariables(g)` when there is exactly one exposure and one outcome, else null.
- `paths(g, Z = c(adjusted, selected))` with their open flags. In dagitty 0.3.4 `paths()` returns empty path texts when there are several exposures or outcomes, so paths are listed per exposure-outcome pair, keeping only those whose inner nodes are neither exposures nor outcomes.

`random` holds 100 seeded random DAGs with their minimal sets, for the selection criterion. Each has 5 to 8 nodes in a random topological order, every forward edge with probability 0.4, one exposure before one outcome in that order, and one other node selected.

## `check-formats.py` and `check-formats.R`

Write the exchange-format reference (spec 4.15, phase 40) to `src/model/__fixtures__/formats/reference.json`. The Python script runs the R script with `Rscript` and merges its JSON output.

For every sample in `src/model/__fixtures__/formats/samples` (written by GraphCreator's own writers, see `src/model/formats.reference.test.ts`) the reference records what each tool reads:

- `networkx_gml`: `networkx.parse_gml(<sample>.gml, label="label")`, as DoWhy reads GML.
- `networkx_json`: `networkx.node_link_graph(<sample>.json, edges="edges")`.
- `pydot`: `pydot.graph_from_dot_data(<sample>.dot)`, quotes and escapes removed. pydot's default attribute statements (`node`, `edge`, `graph`) are skipped.
- `causallearn`: `txt2generalgraph(<sample>.tetrad.txt)`, directed edges as `[tail, head]`.
- `bnlearn`: the nodes and arcs that `model2network()` reads from `<sample>.bnlearn.txt`.
- `dagitty`: the exposures, outcomes, latents and edges `dagitty()` reads from `<sample>.details.dagitty.txt`, whether they equal those of `<sample>.plain.dagitty.txt`, and whether every `gc.*` attribute of the details file is still in `as.character()` of the graph.

Install the Python tools once, outside the repository. This uses uv, because Ubuntu's python3 has no ensurepip:

```bash
uv venv ~/.venvs/graphcreator-formats --python 3.12
```

```bash
uv pip install --python ~/.venvs/graphcreator-formats networkx pydot causal-learn
```

Install the R packages once. R 4.3 needs an archived bnlearn, because 5.x requires R 4.4 or later, and building it needs the LAPACK, BLAS and Fortran development files. dagitty is installed as above.

```bash
sudo apt install liblapack-dev libblas-dev gfortran
```

```bash
Rscript -e 'install.packages("https://cran.r-project.org/src/contrib/Archive/bnlearn/bnlearn_4.9.4.tar.gz", repos = NULL, type = "source")'
```

Run it in an English locale: R sorts node names by the locale, and the reference was made with `en_US.UTF-8`.

```bash
LC_ALL=en_US.UTF-8 ~/.venvs/graphcreator-formats/bin/python scripts/check-formats.py
```

## `build-common-loinc.mjs`

Writes `src/data/commonLoinc.json`, the list of common lab tests that orders the code suggestions ([CODES_SPEC.md](../docs/CODES_SPEC.md) 3.7). Nobody edits that file by hand.

It needs Node and the system tool `pdftotext` (package `poppler-utils`), and no LOINC account.

```bash
node scripts/build-common-loinc.mjs
```

The script reads LOINC's "Top 2000+ Lab Observations" in both editions: the US edition with its ranks from NLM's "LOINC Mapper's Guide to Top 2000++ US Lab Tests" (a PDF), and the SI edition from the Swiss lab-order guide's copy of LOINC's value set, whose order is the rank. For every code it asks NLM's search for the name, the example unit and LOINC's synonyms; codes NLM does not know or calls deprecated are dropped. Then it asks HL7's terminology server tx.fhir.org for each code's scale (LOINC's `SCALE_TYP`), at most 4 requests at a time, and writes the code's `type` from it; when tx.fhir.org gives no scale, the type comes from the synonyms, and otherwise it stays `null`. It prints how many entries got each type and from which source. Run it again when LOINC publishes new lists.

The script cannot import TypeScript, so it carries its own copies of the two mappings `typeFromScale` and `typeFromSynonyms` of `src/model/codes.ts` (CODES_SPEC.md 3.8). When one of them changes in `codes.ts`, change the script's copy the same way and run the script again.

```bash
node scripts/build-common-loinc.mjs fixtures
```

This records NLM's answers for the node names of the acceptance table (CODES_SPEC.md 4.9) in `src/model/__fixtures__/loincSearch/`, for `commonCodes.test.ts`. It asks as the app's search does, for names and units only, so every recorded code has the type `null`. Run it again only when the table changes; new answers can change what the tests expect.
