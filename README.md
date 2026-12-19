# GraphCreator

A browser-based editor for causal DAGs (directed acyclic graphs), made for epidemiologists. A DAG in GraphCreator is a documented model: variables carry a type (quantitative, ordinal or nominal, as LOINC describes measurements), ordered levels, a description and a unit, and edges carry evidence and a note. A variable can also carry standard medical codes (LOINC, SNOMED CT, ICD-10, ATC) and a unit in UCUM, so that a DAG drawn in one organisation can be matched to another organisation's data. Graphs are saved as versioned YAML files, described in [docs/FORMAT.md](docs/FORMAT.md); files of the older format 0.1 still open and are saved as 0.2. Graphs can be imported from and exported to the [DAGitty](https://www.dagitty.net) text format.

Everything runs in the browser. There is no backend, and a graph's structure, descriptions, notes and evidence never leave your machine. To find and check codes, the browser asks the US National Library of Medicine directly: it sends codes, units, typed search words and the names of variables opened in the editor, and nothing else. To learn how a LOINC code is measured, when the National Library of Medicine does not say, it sends the code, and nothing else, to HL7's terminology server tx.fhir.org. The suggested codes are put in a useful order with LOINC's list of common lab tests, which ships with the app in both its SI and its US edition.

## Development

Requires Node 26 (see `.nvmrc`).

```sh
npm install
npm run dev
```

The design and the implementation plan are in [docs/SPEC.md](docs/SPEC.md).

## Notices

- **LOINC:** This material contains content from LOINC (http://loinc.org). LOINC is copyright © Regenstrief Institute, Inc. and the LOINC Committee and is available at no cost under the license at http://loinc.org/license.
- **UCUM:** UCUM codes: Copyright © Regenstrief Institute, Inc. All rights reserved. Licensed under the UCUM License (https://ucum.org/license).

## Licence

[MIT](LICENSE)
