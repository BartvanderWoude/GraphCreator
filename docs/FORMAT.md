# The GraphCreator file format

GraphCreator saves a causal DAG (directed acyclic graph) as a YAML file named `<name>.dag.yaml`. This document describes that file for programs that read it, such as a tool that generates synthetic data sets from DAGs. It covers the format `graphcreator/0.2`. Files of the older version 0.1 are described in [Files of version 0.1](#files-of-version-01).

A file describes:

- the **variables** (nodes): their name, role, type, levels, unit, description, standard medical codes and position on the canvas;
- the **arrows** (edges): which variable causes which, with evidence and a note;
- optional **simulation details**: how common each level of a variable is (shares), how a variable's causes combine (form), whether an arrow raises or lowers its effect (sign) and how strong the effect is (strength).

Every field except `schema` and the names is optional. A reader should not expect any simulation detail to be present, and should fall back to its own defaults where one is missing.

## Example

```yaml
schema: graphcreator/0.2
name: Surgical site infection
nodes:
  - name: Diabetes
    type: nominal
    levels: ["no", "yes"]
    shares: [0.88, 0.12]
    description: Type 2 diabetes at the time of surgery.
    codes:
      - {system: snomed, code: "44054006", display: Diabetes mellitus type 2}
      - {system: icd-10-gm, code: E11}
    pos: [0, 0]
  - name: Wound class
    type: nominal
    levels: [clean, clean-contaminated, contaminated]
    shares: [0.6, 0.3, 0.1]
    form: threshold
    pos: [0, 160]
  - name: Age
    type: quantitative
    subtype: continuous
    unit: a
    unit_label: years
    pos: [0, 320]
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
  - from: Age
    to: SSI
    sign: positive
    strength: small
```

In words:

- 12% of patients have diabetes, 10% of wounds are contaminated, and 8% of patients get a surgical site infection (SSI).
- Diabetes raises the risk of SSI, with a medium effect.
- Diabetes makes a clean wound less likely and a contaminated wound more likely, with a small effect. It says nothing about clean-contaminated wounds.
- Compared with a clean wound (the first level), clean-contaminated and contaminated wounds both raise the risk of SSI, with a large effect.
- A higher age raises the risk of SSI, with a small effect.
- The wound class depends on its cause through cut-offs (`threshold`), and the effects of SSI's causes add up in straight lines (`linear`).
- Diabetes carries two codes, so that another hospital can find the matching column in its own data: the SNOMED CT concept 44054006 and the ICD-10-GM code E11 (see [Codes and units](#codes-and-units)).
- Age is measured in years. `a` is the standard (UCUM) code for a year, and `years` is the wording for people.

`no`, `yes` and `44054006` are in quotes because YAML 1.1 readers would otherwise read them as `false`, `true` and a number (see [Text and YAML 1.1](#text-and-yaml-11)).

## The file

The file is UTF-8 text in YAML. Its top level is a map with these keys, in this order:

| Key | Type | Required | Meaning |
|---|---|---|---|
| `schema` | text | yes | The format and its version: `graphcreator/0.2`. |
| `name` | text | no | The graph's title. |
| `locked` | true | no | An editor setting: GraphCreator does not let people change the graph. It has no causal or simulation meaning; readers can ignore it. Written only when the graph is locked. |
| `nodes` | list of nodes | no | The variables. Missing means none. GraphCreator always writes it, as `[]` when empty. |
| `edges` | list of edges | no | The arrows. Missing means none. GraphCreator always writes it, as `[]` when empty. |

GraphCreator refuses a file with a key it does not know, at any level, so a file it accepts has only the keys listed in this document.

### Nodes

Each item of `nodes` is a map with these keys, written in this order:

| Key | Type | Required | Meaning |
|---|---|---|---|
| `name` | text | yes | The variable's name. Unique and not empty. |
| `role` | `exposure`, `outcome`, `latent`, `adjusted`, `selected` or `other` | no | The part the variable plays in the causal question. Missing means `other`. |
| `type` | `quantitative`, `ordinal` or `nominal` | no | How the variable is measured (see [Types and levels](#types-and-levels)). Missing means the type is not known yet. |
| `subtype` | `continuous` or `discrete` | no | Whether a quantitative variable takes any value or only whole numbers. Only with `quantitative`. Missing means not set. |
| `levels` | list of text | no | The values of an ordinal or nominal variable, in order. Only with those two types. |
| `shares` | list of numbers | no | How common each level is, in level order. Only with `levels`. |
| `description` | text | no | What the variable is, in words. |
| `codes` | list of codes | no | The standard concepts the variable stands for (see [Codes](#codes)). The first entry is the primary one. Missing means none; an empty list is not written. |
| `unit` | text | no | The unit of a quantitative variable as a UCUM code, such as `g`, `a` or `mg/dL`. Only with `quantitative`. A file written before codes were added may hold free text here, such as `years`. |
| `unit_label` | text | no | The unit in everyday words, such as `years`. Only together with `unit`. |
| `form` | `linear`, `smooth` or `threshold` | no | How the variable's causes combine. |
| `pos` | `[x, y]`, two numbers | no | The position on GraphCreator's canvas. |

### Codes

Each item of `codes` is a map with these keys, in this order. GraphCreator writes it in flow style on one line:

| Key | Type | Required | Meaning |
|---|---|---|---|
| `system` | text | yes | The code book: a short name from the table below, or a full URI starting with `http://` or `https://`. |
| `code` | text | yes | The code, exactly as the code book writes it. Always text: a code of digits only is written in quotes, such as `"44054006"` (see [Text and YAML 1.1](#text-and-yaml-11)). |
| `display` | text | no | The code book's official label for the code. Stored so the file can be read without looking the code up. |
| `version` | text | no | The release of the code book the label was taken from, such as `"2.83"`. |

The short names GraphCreator knows, and the system URI each stands for in FHIR:

| Short name | Code book | What it names | FHIR system URI |
|---|---|---|---|
| `loinc` | LOINC | Measurements, scores and questionnaire items | `http://loinc.org` |
| `snomed` | SNOMED CT | Findings, diagnoses and procedures | `http://snomed.info/sct` |
| `icd-10-gm` | ICD-10-GM | Diagnoses, German edition | `http://fhir.de/CodeSystem/bfarm/icd-10-gm` |
| `icd-10` | ICD-10 | Diagnoses, WHO edition | `http://hl7.org/fhir/sid/icd-10` |
| `atc` | ATC | Drugs and drug classes, WHO edition | `http://www.whocc.no/atc` |
| `atc-de` | ATC-DE | Drugs and drug classes, German edition (BfArM) | `http://fhir.de/CodeSystem/bfarm/atc` |

A `system` may also be a full URI, for a code book without a short name. GraphCreator keeps such a URI as written and does not check its codes.

UCUM, the code book for units, is not in this table: a unit is not an entry of `codes`, it has its own key `unit`. Its FHIR system URI is `http://unitsofmeasure.org`.

### Edges

Each item of `edges` is a map with these keys, written in this order:

| Key | Type | Required | Meaning |
|---|---|---|---|
| `from` | text | yes | The name of the cause. |
| `to` | text | yes | The name of the effect. |
| `sign` | `positive` or `negative`, or a map from level names to `positive` or `negative` | no | Whether the cause raises or lowers the effect. |
| `strength` | `small`, `medium` or `large` | no | How large the effect is, whatever its sign. |
| `evidence` | list of text | no | References that support the arrow, such as `PMID:123` or `doi:10.1000/xyz`. Missing means none. |
| `note` | text | no | Why the arrow was drawn, or what is uncertain about it. |

### What a valid file guarantees

GraphCreator refuses to open a file that breaks one of these rules, and never saves one:

- Every node has a name, and no two nodes share a name. Names are compared exactly, after removing spaces at the start and end: `Age` and `age` are two different nodes.
- `from` and `to` name existing nodes.
- No edge points from a node to itself, no edge appears twice, and the edges form no directed cycle.
- `levels` appear only on ordinal and nominal nodes, and `unit`, `unit_label` and `subtype` only on quantitative nodes.
- `unit_label` appears only on a node that has a `unit`.
- Every code has a `system` that is a short name from the [systems table](#codes) or a URI starting with `http://` or `https://`, and a `code` that is not empty.
- No node has the same `system` and `code` twice.
- `shares` appear only on nodes with `levels`, have exactly one number per level, and every number is 0 or more.

Other problems are only warnings in GraphCreator, so a saved file can contain them. A reader should cope with them (see [Reading rules](#reading-rules)):

- a node without a type;
- an ordinal or nominal node with fewer than two levels, or with the same level twice;
- shares that do not add up to 1;
- a form on a node without causes;
- a code that does not have the form of its code book, such as a LOINC or SNOMED CT code with a wrong check digit;
- a sign that does not fit the types of the edge's two ends, or that names a level the node does not have.

Text fields that are empty are left out of the file, as are `role: other`, empty `evidence`, empty `codes` and an empty sign map.

## Meaning

### Roles

The role is the part a variable plays in the causal question the DAG was drawn for:

| Role | Meaning |
|---|---|
| `exposure` | The cause whose effect is to be estimated. |
| `outcome` | The effect to be estimated. |
| `latent` | A variable that was not or cannot be measured. |
| `adjusted` | A variable controlled for in the analysis, by stratifying or adding it to the model. |
| `selected` | A variable the study population was selected on, such as hospital admission. |
| `other` | Any other variable in the model. |

A node has exactly one role. Any number of nodes may be exposures or outcomes.

### Types and levels

| Type | Meaning | Extra fields |
|---|---|---|
| `quantitative` | Values are numbers, such as weight, a blood pressure or a count. | `subtype`, `unit`, `unit_label` |
| `ordinal` | Values are ordered categories, such as low, mid and high. | `levels`, `shares` |
| `nominal` | Values are categories without an order, such as blood group. A yes/no variable is nominal with two levels. | `levels`, `shares` |

The three types follow LOINC, the code book for measurements (see [Types and LOINC](#types-and-loinc)).

`subtype` tells a simulator more about a quantitative variable:

| Subtype | Meaning |
|---|---|
| `continuous` | Values can be any number, such as weight. |
| `discrete` | Values are whole numbers, such as a count. |

A quantitative variable without a subtype leaves this choice to the reader.

The order of `levels` matters for both ordinal and nominal variables:

- For an ordinal variable, the levels go from lowest to highest.
- For an ordinal variable, and for a variable with levels on the effect side of an edge, a later level counts as higher when a sign is read (see [Sign](#sign)). For a variable with levels `["no", "yes"]`, "yes" is higher.
- For a nominal cause, every level carries its own sign, the first level included. There is no reference level.

Two kinds of variable matter for the two sides of an edge:

- A nominal variable with **three or more levels**. An ordinal variable never counts as one, because its levels are ordered. The **effect** side uses this: an effect's levels are alternatives whose chances add up to 1, so an effect with two levels needs only one sign (if "yes" becomes more likely, "no" becomes less likely).
- A nominal variable with two or more levels **has levels for signs**. The **cause** side uses this: a cause's levels are not alternatives in one sum, so each of them has its own answer to "does being in this level raise or lower the effect?".

### Types and LOINC

LOINC says how a measurement is reported with a property it calls the **scale**. GraphCreator's three types group LOINC's scales:

| LOINC scale | What LOINC means | GraphCreator type |
|---|---|---|
| `Qn` | Quantitative: a number | `quantitative` |
| `SemiQn` | Semi-quantitative: a number read off fixed steps, such as a urine pH or a titer | `quantitative` |
| `Ord` | Ordinal: ordered categories | `ordinal` |
| `OrdQn` | Ordinal or quantitative | `ordinal` |
| `Nom` | Nominal: categories without an order | `nominal` |
| `Nar` | Narrative text | not a variable |
| `Doc` | A document | not a variable |
| `Multi` | Several results in one text | not a variable |
| `Set` | A group of attachments | not a variable |

LOINC's `-` (no scale) gives no type. When a LOINC code is added to a node without a type, GraphCreator sets the node's type by this table. When a node's type and the type of its LOINC code differ, GraphCreator warns.

### Shares

`shares` are the proportions of a variable's levels in the population, in level order. `levels: ["no", "yes"]` with `shares: [0.88, 0.12]` means 12% "yes".

- On a node without causes, they are the variable's distribution.
- On a node with causes, they are the overall proportions the simulation should aim for, for example by choosing intercepts or thresholds: "SSI occurs in 8%".
- Shares should add up to 1. GraphCreator warns when they are off by more than 0.001, but still saves them.

### Form

`form` says how a node's causes combine:

| Form | Meaning |
|---|---|
| `linear` | Effects add up in straight lines. |
| `smooth` | Effects curve: they can grow, level off or bend. A neural-network mechanism fits here. |
| `threshold` | Effects switch at cut-offs, such as a risk that jumps above an age. A tree mechanism fits here. |

The form does not describe noise; that is left to the simulator. A form on a node without causes means nothing.

### Strength

`strength` is the size of an edge's effect, whatever its sign. The bands have names, not numbers. As guidance, on a standardised scale (a standardised coefficient or something comparable):

| Strength | Standardised effect |
|---|---|
| `small` | about 0.1 to 0.3 |
| `medium` | about 0.3 to 0.6 |
| `large` | about 0.6 to 1.0 |

A reader may use other numbers, but these are the shared default. With a sign per level, the strength applies to each signed level.

### Sign

`sign` says whether a cause raises or lowers its effect. What it looks like depends on the two ends, in this order. "3+ levels" means three or more levels:

| Cause (`from`) | Effect (`to`) | Sign | Meaning |
|---|---|---|---|
| nominal, 3+ levels | nominal, 3+ levels | none | A sign is not available, because a level-by-level table would be needed. Strength is still allowed. |
| any | nominal, 3+ levels | a map from the effect's levels to words | `positive`: a higher cause, or being in that level of the cause, makes that level of the effect more likely. `negative`: less likely. Levels left out are not specified. |
| has levels for signs | any other | a map from **all** the cause's levels to words | `B: positive` means that being in level B gives a higher effect than the average over the cause's levels; `negative` a lower one. There is no reference level. Levels left out are not specified. |
| no levels for signs | any other | one word | `positive`: a higher cause gives a higher effect. `negative`: a higher cause gives a lower effect. |

- "Higher" follows the level order for an ordinal variable and for a leveled effect, and the value for a quantitative one. An untyped variable has no levels that count for signs.
- **Any combination of signs is allowed** on a map over a cause's levels, every level `positive` included. The file may describe a sample that is not a representative population sample, so GraphCreator does not restrict or warn about the combination. If your model needs the level effects to cancel out, centre them yourself (for example by subtracting their share-weighted mean).
- **One word instead of a map** on an edge whose cause has exactly two levels means a sign on the **second** level, the first unspecified: `positive` reads as "yes raises the effect". Files written before per-level signs use this form, and it keeps its meaning. With three or more levels a word does not fit; treat it as missing.

In the example:

- `Diabetes → SSI`: the cause has two levels and a word, so it signs the second level. `positive`: having diabetes ("yes") raises the chance of SSI ("yes"); the "no" level is not specified.
- `Diabetes → Wound class`: the effect is nominal with three levels, so a map over the effect's levels. Diabetes makes `clean` less likely and `contaminated` more likely; `clean-contaminated` is not specified.
- `Wound class → SSI`: the cause has levels for signs and the effect has only two levels, so a map over all the cause's levels. Compared with the average wound class, a `clean` wound lowers the chance of SSI, and `clean-contaminated` and `contaminated` wounds raise it.

A sign map is written in flow style, with its keys in the order of the levels they name.

`sign` and `strength` are independent: an edge can have either, both or neither.

### Codes and units

A name such as `HbA1c` or `Diabetes` is free text, so someone at another hospital has to guess which column of their own data it stands for. `codes` and `unit` say it in the standard code books of medicine, so that a DAG drawn in one organisation can be applied to another organisation's data by code.

- **`codes`** lists the standard concepts a variable stands for. A node can carry several, from different code books: the example's Diabetes node has a SNOMED CT concept and an ICD-10-GM code. The first entry is the primary one; the others are further ways to say the same thing.
- **A code is a FHIR `Coding`.** Replace a short `system` name by its URI from the [systems table](#codes), and `system`, `code`, `display` and `version` are the fields of the same names in FHIR.
- **`display`** is the code book's own label for the code, not the variable's name. It is there so that people can read the file without looking the code up.
- **`unit`** is a UCUM code, the standard way to write a unit for programs: `a` for years, `mg/dL`, `kg/m2`, `mm[Hg]`. UCUM codes are case-sensitive.
- **`unit_label`** is the same unit in the author's own words, such as `years`. Show it to people; match data by `unit`.

Codes and units carry no simulation meaning, though a unit or its label can help to label generated columns.

What GraphCreator checks:

- The form of every LOINC, SNOMED CT, ICD-10-GM, ICD-10 and ATC code: its pattern, and its check digit where the code book has one. This is a warning, not an error.
- LOINC codes and units are also looked up at the US National Library of Medicine while the graph is edited. A code LOINC does not know and a unit that is not UCUM are warnings as well, and the lookup needs a connection.
- SNOMED CT, ICD and ATC codes are not looked up, and a code under a URI is not checked at all.

So a code in a saved file has usually been checked, but a reader should not rely on a code existing in its code book or on a unit being valid UCUM.

### Description, evidence and note

`description`, `evidence` and `note` document the model for people. They carry no simulation meaning.

### Position

`pos: [x, y]` is where the node is drawn in GraphCreator, in canvas pixels, with y growing downward. It is the top-left corner of the box around the node's circle, and is written as whole numbers. It has no causal or simulation meaning. When a node has no position, GraphCreator lays out the whole graph when it opens the file.

## Reading rules

A reader that generates data from a file should follow these rules, so that every reader understands a file the same way:

- **Check `schema`.** It must be `graphcreator/0.2`. A reader may also accept `graphcreator/0.1` by upgrading it as GraphCreator does (see [Files of version 0.1](#files-of-version-01)).
- **Use names as given.** A name is any text, such as `Kidney disease` or `BMI (kg/m²)`. Use it as it is, or derive your own identifiers from it; do not expect it to be a valid variable name in R or Python.
- **Sort the nodes yourself.** The order of `nodes` is the order in which they were drawn, not a topological order. Sort them by the edges before generating data (for example with Python's `graphlib.TopologicalSorter`).
- **Level order is meaningful.** The position of a level in `levels` is its class index (0 for the first level), and it defines which level counts as higher for signs.
- **A sign map over a cause's levels has no reference level.** Each sign is read against the average over that cause's levels, and the first level is an ordinary key. A map written before per-level signs may have no key for the first level; that level is then simply unspecified.
- **Normalise shares.** Divide each share by their sum. Read them as decimal numbers: a share of `1` is written without a decimal point. When the sum is 0, treat the shares as missing.
- **Ignore sign-map keys that are not levels** of the node the map is about.
- **Treat a sign that does not fit the edge as missing:** a map where a word is expected, any sign between two nominal nodes with three or more levels, or a word where a map is expected — except the one-word form on a cause with exactly two levels, which signs that cause's second level. GraphCreator warns about each of the others.
- **Convert a short system name with the table.** A `system` that is a short name stands for the URI in the [systems table](#codes); together with `code`, `display` and `version` that gives a FHIR `Coding`. Compare codes by system and code, never by `display`.
- **Treat an unknown URI as an opaque code system.** A `system` that is a URI you do not know is still a valid code: keep it, and match it only against the same URI and code.
- **`unit` is UCUM, but check it.** A file written before codes were added may hold free text in `unit`, such as `years`, and GraphCreator only warns about a unit that is not UCUM. A reader that needs a UCUM unit should validate it and fall back to using the text as a label. `unit_label` is for people only.
- **Map the roles to your own concepts.** For example, `outcome` can become the target column and `latent` a hidden variable that is generated but not included in the output. `exposure`, `adjusted`, `selected` and `other` describe the causal question and carry no simulation meaning.
- **Fill in what is missing.** Every simulation detail is optional. A node without a type, subtype, shares or form, and an edge without a sign or strength, leave the choice to the reader.

## Files of version 0.1

Files saved before the current version have `schema: graphcreator/0.1`. Instead of `type` and `subtype`, their nodes have one key, `var_type`, with four values. Everything else is the same as in 0.2.

GraphCreator opens these files without a message. It reads `var_type` with this table and then treats the file as 0.2:

| 0.1 `var_type` | 0.2 `type` | 0.2 `subtype` |
|---|---|---|
| `categorical` | `nominal` | |
| `ordinal` | `ordinal` | |
| `continuous` | `quantitative` | `continuous` |
| `discrete` | `quantitative` | `discrete` |

Saving the file writes it as 0.2. A 0.1 file with any other `var_type` value, or with a `type` or `subtype` key, does not open, and neither does a 0.2 file with `var_type`. A reader that wants to accept 0.1 files can use the same table.

## Text and YAML 1.1

GraphCreator writes YAML 1.2. Many YAML readers, including Python's PyYAML, read YAML 1.1, where some plain words are not text: `yes`, `no`, `on` and `off` are booleans, `~` is null, and `1_000` is a number.

So that every reader sees the same text, GraphCreator writes any text in double quotes when a YAML 1.1 reader would read it as something else:

- booleans and null: `yes`, `no`, `on`, `off`, `y`, `n`, `true`, `false`, `null` and `~`, in lower case, Capitalised or UPPER case;
- numbers in YAML 1.1 forms, such as `1_000`, `0x1F`, `0o17`, `1:30`, `.inf` and `.nan`;
- dates, such as `2024-01-31`.

This applies to every text in the file: names, `from` and `to`, levels, sign-map keys, descriptions, the four fields of a code, units, unit labels, evidence and notes. Text that YAML 1.2 already requires to be quoted is quoted as well, and evidence items are always quoted. For example, a node with levels `no` and `yes` is written `levels: ["no", "yes"]`, and PyYAML reads it as `['no', 'yes']`. The SNOMED CT code 44054006 is written `code: "44054006"`, and PyYAML reads it as the text `'44054006'`, not as a number.

A file written by hand or by another program may not follow this. A reader that accepts such files should check that names, levels and codes are text.

## Reading a file in Python

This example uses PyYAML (`pip install pyyaml`). It reads the file, finds the shape of each sign, normalises the shares and sorts the nodes.

```python
from graphlib import TopologicalSorter

import yaml

with open("surgical-site-infection.dag.yaml", encoding="utf-8") as f:
    graph = yaml.safe_load(f)

if graph.get("schema") != "graphcreator/0.2":
    raise ValueError("not a GraphCreator 0.2 file")

nodes = {node["name"]: node for node in graph.get("nodes") or []}
edges = graph.get("edges") or []


def has_three_or_more_classes(node):
    return node.get("type") == "nominal" and len(node.get("levels", [])) >= 3


def has_classes(node):
    return node.get("type") == "nominal" and len(node.get("levels", [])) >= 2


def shares(node):
    values = [float(s) for s in node.get("shares", [])]
    total = sum(values)
    return [s / total for s in values] if total > 0 else None


def sign(edge):
    """One sign, or a dict from levels to signs, or None."""
    cause, effect = nodes[edge["from"]], nodes[edge["to"]]
    value = edge.get("sign")
    if has_three_or_more_classes(cause) and has_three_or_more_classes(effect):
        return None
    if has_three_or_more_classes(effect):
        levels = effect["levels"]
    elif has_classes(cause):
        levels = cause["levels"]
        if isinstance(value, str):
            # One word on a two-level cause signs its second level.
            return {levels[1]: value} if len(levels) == 2 else None
    else:
        return value if isinstance(value, str) else None
    if not isinstance(value, dict):
        return None
    return {level: s for level, s in value.items() if level in levels}


parents = {name: [] for name in nodes}
for edge in edges:
    parents[edge["to"]].append(edge["from"])
order = list(TopologicalSorter(parents).static_order())

for name in order:
    node = nodes[name]
    print(name, node.get("type"), node.get("levels"), shares(node), node.get("form"))
for edge in edges:
    print(edge["from"], "->", edge["to"], sign(edge), edge.get("strength"))
```

For the example file it prints:

```text
Diabetes nominal ['no', 'yes'] [0.88, 0.12] None
Age quantitative None None None
Wound class nominal ['clean', 'clean-contaminated', 'contaminated'] [0.6, 0.3, 0.1] threshold
SSI nominal ['no', 'yes'] [0.92, 0.08] linear
Diabetes -> SSI {'yes': 'positive'} medium
Diabetes -> Wound class {'clean': 'negative', 'contaminated': 'positive'} small
Wound class -> SSI {'clean': 'negative', 'clean-contaminated': 'positive', 'contaminated': 'positive'} large
Age -> SSI positive small
```

## Notices

GraphCreator finds and checks LOINC codes and UCUM units, and a file can contain them.

- **LOINC:** This material contains content from LOINC (http://loinc.org). LOINC is copyright © Regenstrief Institute, Inc. and the LOINC Committee and is available at no cost under the license at http://loinc.org/license.
- **UCUM:** UCUM codes: Copyright © Regenstrief Institute, Inc. All rights reserved. Licensed under the UCUM License (https://ucum.org/license).
