# Data guide

This guide describes the published GEDCOM files and the generated `data/family.json` used by the family viewer. The data is read-only for site work. See [AGENTS.md](../AGENTS.md).

## GEDCOM structure

The published files are GEDCOM 5.5.1, UTF-8, lineage-linked:

- `gedcom/Buff-verified.ged`
- `gedcom/Patten-verified.ged`

Each line is `level [xref] tag [value]`. Level 0 starts a record. `CONC` continues the previous value with no added space, and `CONT` continues it with a newline. URLs and long citation text are often split across `CONC` lines, so the converter joins them before reading the text.

Record types used here:

| Record | Meaning                                             |
| ------ | --------------------------------------------------- |
| `INDI` | Person                                              |
| `FAM`  | Family: `HUSB`, `WIFE`, `CHIL`, and marriage events |
| `SOUR` | Source                                              |
| `OBJE` | Media object                                        |
| `REPO` | Repository                                          |
| `SUBM` | Submitter, not exported                             |

Person facts include `NAME`, `SEX`, `BIRT`, `DEAT`, `BURI`, `RESI`, `OCCU`, `EVEN`, `NATU`, `BAPM`, `_MILT`, `FAMC`, `FAMS`, `OBJE`, `NOTE`, and `SOUR`. A few marriages are recorded on the person (`1 MARR`) as well as on the family.

## Xref prefixes

JSON ids are `tree:xref`, for example `buff:I_WOOD_1`. The tree prefix is required because some xrefs, including `I_PRIV_` ids, occur in both files and mean different people.

| Prefix                                                   | Tree            | Meaning                                                    |
| -------------------------------------------------------- | --------------- | ---------------------------------------------------------- |
| numeric ids such as `I2122...`, `F42`, `S5987...`, `O16` | Buff and Patten | Original Ancestry export ids                               |
| `_WOOD`                                                  | Buff            | Woodbery line                                              |
| `_MCTY`                                                  | Buff            | McTyer line                                                |
| `_ESTE`                                                  | Buff            | Estes line                                                 |
| `_ABER`                                                  | Buff            | Abernethy line                                             |
| `_BUFJ`                                                  | Buff            | Jewish Buff line                                           |
| `_IRSH`                                                  | Patten          | Irish line                                                 |
| `_GERM`                                                  | Patten          | German line                                                |
| `_BRAY`                                                  | Patten          | Bray line                                                  |
| `_PATN`                                                  | Patten          | Patten line added from research                            |
| `_PAT_`                                                  | Patten          | Named Patten-tree research individuals, such as `I_PAT_FW` |
| `_ARCH_B`                                                | Buff            | Sources taken from the Buff Ancestry archive               |
| `_ARCH_PAT_`                                             | Patten          | Sources taken from the Patten Ancestry archive             |
| `_GEN_`                                                  | Patten          | General research sources, such as `S_GEN_FG`               |
| `_PRIV_`                                                 | Buff and Patten | Opaque ids for some living placeholders                    |
| named ids such as `S-Jacob-stone`                        | Buff            | Hand-added sources and families                            |

The first letter is the record type: `I` person, `F` family, `S` source, `O` media, `R` repository.

## Sources, citations, people, and families

A source (`SOUR` record) describes a record collection, document, or publication. A citation is a `SOUR` pointer under a fact, name, relationship, person, or family. The citation's `PAGE` holds the detail: what the record says, and often an archive file. `DATA/TEXT` holds a transcription when present.

In JSON:

- `sources[]` has one entry per source, with `title`, `author`, `publication`, `repository_ids`, and `supports`, the person and family ids that cite it.
- Each citation has `source_id`, `page`, `text`, `media_ids`, and `external_refs`.
- Citations stay attached to the fact they support: on a timeline event, a name, a parent-family link, a person, or a family.

## Media layout and LFS

Media objects point at files under `ancestry-archive/<tree>/people/<person folder>/`, and a few under `records/`. The four gravestone photos in `media/` are not GEDCOM media objects.

Images and binary documents (`jpg`, `jpeg`, `png`, `gif`, `webp`, `tif`, `tiff`, `pdf`, `docx`, `rtf`) are Git LFS objects. A clone without LFS gets pointer files instead of images.

In JSON, each media entry has:

- `path`: repo-relative path, or `null` when the file is not published
- `available`: whether the file is in the repository
- `lfs`: whether the published file is tracked by Git LFS
- `title`, `description`, `format`, `date`

Some GEDCOM media objects have an empty `FILE`, and some point at files the privacy filter excluded. Both are kept as media entries with `available: false` and `path: null`, so the site can say the image is not published instead of linking to a missing or private file.

Citation `media_ids` come from `OBJE` links under the citation, which are rare, and from archive file names written in the citation `PAGE` text, matched to published media objects.

## Adoption, conflicts, unverified notes, and approximate dates

- **Adoption.** A person's `FAMC` can carry `PEDI`. Jennie Estes (`buff:I_ESTE_3`) has `FAMC` `F_ABER_1` with `PEDI birth` and `FAMC` `F_MCTY_3` with `PEDI adopted`. In JSON, `parent_families[].pedigree` and `families[].children[].pedigree` are lowercase, and default to `birth` when `PEDI` is absent. The relationship citations are kept on the link.
- **Notes.** Notes have a `kind`: `general`, `conflict`, `unverified`, `flagged`, or `verification`. The kind is inferred from the note's wording, such as "Conflict", "Birth year conflict", "Unverified", "unresolved", "FLAGGED", or "Archive verification". Treat the label as a hint and still show the note text.
- **Approximate dates.** `date` is the original GEDCOM string. `date_parsed.qualifier` is `exact`, `ABT`, `BEF`, `AFT`, `BET`, `FROM`, `CAL`, or `EST`. `precision` is `day`, `month`, `year`, `range`, or `unknown`. `sort` is `YYYY`, `YYYY-MM`, or `YYYY-MM-DD`. `end` is the end of a range. `sort_key` pads `sort` to `YYYY-MM-DD` for sorting, and is null when the date is missing or unparsed. Undated events sort after dated ones.

## Living people

Living people are placeholders unless explicitly opted in.

The sync filter decides who is living before the GEDCOM reaches this repository. A person counts as deceased if they have no `RESN privacy` flag and any of these holds: a death or burial record (including `1 DEAT Y`); a birth or baptism more than 110 years ago; a marriage more than 90 years ago; a child born more than 90 years ago; or, when their own birth is unknown, a parent born more than 130 years ago. A person born after 1930 with no death record stays living. Anyone else, including someone with no dates and no qualifying relatives, is a living placeholder. See [PRIVACY.md](../PRIVACY.md).

By default, living and possibly living people are `1 NAME Living /Private/` stubs with sex and family links only. In JSON they have `living_placeholder: true`, `living_published: false`, name `Living /Private/`, and empty timeline, notes, citations, and media. Families with a living placeholder spouse have `has_living_spouse: true` and no marriage events, notes, citations, or media. The text `[Private]` in notes and citations marks a living person whose name was removed.

A living person listed in the private opt-in allowlist (`living-allowlist.csv`, outside this repository) is published in full, with names, facts, citations, and media. The published GEDCOM marks that person with `1 _LIVING Y`. In JSON they have `living_placeholder: false` and `living_published: true`. They have no death event. The allowlist starts empty, so every living person in the current data is a placeholder.

## Two trees

The Buff tree and the Patten tree are separate GEDCOM files and stay separate in the JSON, distinguished by `tree` and by the id prefix.

They connect through Maureen's line. Unless someone on that line is explicitly opted in, the connection exists only as living placeholders: those people are `Living /Private/` stubs in both trees, with different ids in each file. The JSON does not merge them. A viewer may offer a jump between the two trees, but must not label connecting placeholders with real names or add facts to them.

## JSON schema

`data/schema.json` is the JSON Schema (draft 2020-12) for `data/family.json`.

Top level:

| Key            | Contents                                                                                                                       |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `meta`         | `schema_version`, `generator`, `generated`, `generated_note`, `sources` (GEDCOM file, tree, sha256, header date), and `counts` |
| `people`       | People, sorted by tree and id                                                                                                  |
| `families`     | Families, with husband, wife, children and their pedigree, marriage events, notes, and citations                               |
| `sources`      | Sources, with `supports`                                                                                                       |
| `media`        | Media objects                                                                                                                  |
| `repositories` | Repositories                                                                                                                   |

`meta.generated` is the latest GEDCOM header date, not the time the converter ran. That keeps the output deterministic so CI can compare it.

External URLs are removed from display text and kept only in `external_refs`. Local filesystem paths are rewritten to repo-relative paths when the file is published, or replaced with `[local file not published]`.

### Example person

Edward Harrell Woodbery (`buff:I_WOOD_1`), shortened: later residence events and extra citations are omitted.

```json
{
  "id": "buff:I_WOOD_1",
  "tree": "buff",
  "xref": "@I_WOOD_1@",
  "living_placeholder": false,
  "sex": "M",
  "name": {
    "full": "Edward Harrell Woodbery",
    "gedcom": "Edward Harrell /Woodbery/",
    "given": "Edward Harrell",
    "surname": "Woodbery",
    "suffix": null,
    "nickname": null,
    "type": null,
    "citations": [
      {
        "source_id": "buff:S598762270",
        "page": "U.S., WWII Draft Cards Young Men, 1940-1947; Edward Harrell Woodbery, b. 7 Oct 1921 Orlando, registered 15 Feb 1942 Orlando; archive Woodbery_Edward-Harrell_1921_212201937662/record-2238-12435277",
        "text": null,
        "media_ids": [],
        "external_refs": []
      }
    ]
  },
  "alternate_names": [],
  "birth": {
    "date": "7 OCT 1921",
    "date_parsed": { "sort": "1921-10-07", "end": null, "precision": "day", "qualifier": "exact" },
    "place": "Orlando, Orange, Florida, USA",
    "citations": [
      {
        "source_id": "buff:S598762270",
        "page": "WWII draft card, Edward Harrell Woodbery, birth 7 Oct 1921, Orlando, Florida; archive Woodbery_Edward-Harrell_1921_212201937662/record-2238-12435277",
        "text": null,
        "media_ids": [],
        "external_refs": []
      }
    ]
  },
  "death": {
    "date": "16 JUL 1994",
    "date_parsed": { "sort": "1994-07-16", "end": null, "precision": "day", "qualifier": "exact" },
    "place": "Orlando, Orange, Florida, USA",
    "citations": [
      {
        "source_id": "buff:S_WOOD_2",
        "page": "Florida, U.S., Death Index, 1877-1998; Edward Harrell Woodbery, b. 7 Oct 1921, d. 16 Jul 1994, Orange County, age 72; archive Woodbery_Edward-Harrell_1921_212201937662/record-7338-4158678",
        "text": null,
        "media_ids": [],
        "external_refs": []
      }
    ]
  },
  "parent_families": [{ "family_id": "buff:F_WOOD_2", "pedigree": "birth", "citations": [] }],
  "spouse_families": ["buff:F_WOOD_1"],
  "media_ids": ["buff:O_WOOD_1", "buff:O_WOOD_2"],
  "timeline": [
    {
      "type": "BIRT",
      "label": "Birth",
      "event_type": null,
      "value": null,
      "date": "7 OCT 1921",
      "date_parsed": {
        "sort": "1921-10-07",
        "end": null,
        "precision": "day",
        "qualifier": "exact"
      },
      "sort_key": "1921-10-07",
      "place": "Orlando, Orange, Florida, USA",
      "address": null,
      "notes": [],
      "citations": [
        {
          "source_id": "buff:S598762270",
          "page": "WWII draft card, Edward Harrell Woodbery, birth 7 Oct 1921, Orlando, Florida; archive Woodbery_Edward-Harrell_1921_212201937662/record-2238-12435277",
          "text": null,
          "media_ids": [],
          "external_refs": []
        }
      ],
      "media_ids": ["buff:O_WOOD_3"]
    },
    {
      "type": "DEAT",
      "label": "Death",
      "event_type": null,
      "value": null,
      "date": "16 JUL 1994",
      "date_parsed": {
        "sort": "1994-07-16",
        "end": null,
        "precision": "day",
        "qualifier": "exact"
      },
      "sort_key": "1994-07-16",
      "place": "Orlando, Orange, Florida, USA",
      "address": null,
      "notes": [],
      "citations": [
        {
          "source_id": "buff:S_WOOD_2",
          "page": "Florida, U.S., Death Index, 1877-1998; Edward Harrell Woodbery, b. 7 Oct 1921, d. 16 Jul 1994, Orange County, age 72; archive Woodbery_Edward-Harrell_1921_212201937662/record-7338-4158678",
          "text": null,
          "media_ids": [],
          "external_refs": []
        }
      ],
      "media_ids": ["buff:O_WOOD_3", "buff:O_WOOD_1"]
    }
  ],
  "notes": [
    {
      "kind": "general",
      "text": "Added 2026-12-31 from the Ancestry Buff archive. Son of Richard Collins Woodbery Sr and Evelyn (McTyer) Woodbery: the 1930, 1935, 1940 and 1950 censuses list him as son in their household, and his SSA Applications and Claims indexnames father Richard C Woodbery and mother Evelyn McTyer."
    }
  ],
  "citations": [],
  "links": []
}
```

## Known data caveats

- Some dates are unusual. Slash dates are read as month/day/year unless the first number is greater than 12. `4 Aug` has no year and stays unparsed. Year ranges such as `1910-1930` are stored as `BET` ranges.
- Note kinds are inferred from wording and can be wrong. Show the note text.
- Citation media links depend on file names written in citation text. A citation can mention an archive file that is not published; that file is not linked.
- Many media objects are unavailable because the file was excluded or never saved locally.
- Birth, death, and burial summaries repeat the matching timeline event, including its citations.
- A few `CONC` lines in the Buff GEDCOM follow media links instead of a note. The converter keeps that text as a person note.
- The two trees are not merged. The same living placeholder can have different ids in each tree.
- `external_refs` can include Ancestry URLs. They are references only.
