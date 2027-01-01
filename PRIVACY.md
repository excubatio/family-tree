# Privacy Policy

This repository is **public** and contains genealogy data for **deceased individuals only**.
No personal information about living or potentially living people may be committed or pushed here.

## Deceased-only rule

An individual is treated as deceased only if the canonical source data contains:

- A death date, death year, death place, or burial event (and no GEDCOM `RESN privacy` flag), **or**
- A birth year more than 110 years before the current calendar year (for 2026: born in 1916 or earlier) with no evidence of being alive.

Everyone else — including individuals with no recorded birth or death dates, and any GEDCOM individual marked `RESN privacy` — is conservatively treated as living.

## How living people are handled

Living people are placeholders unless explicitly opted in. The opt-in list is a private CSV outside this repository (`living-allowlist.csv` beside the sync files). It starts empty. A listed living person is published in full and marked `1 _LIVING Y` in the filtered GEDCOM.

- **Filtered GEDCOMs (`gedcom/`)**: Living and potentially living individuals are kept as obfuscated stubs (`1 NAME Living /Private/`) so family tree structure remains intact. Sex and `FAMS`/`FAMC` family links are preserved; all other facts, dates, places, events, notes, sources, media links, and privacy flags are stripped. Non-numeric XREF IDs are remapped to opaque IDs (`@I_PRIV_###@`). Family records keep their links to stubs, while family events (marriage, divorce, dates, places, notes, and sources) are stripped whenever either spouse is living. Any media object or note/citation line referencing a living person is dropped or redacted.
- **Records, media, and Ancestry archives (`records/`, `media/`, `ancestry-archive/`)**: No folders, record images, transcriptions, photos, stories, or notes belonging to or referencing living people are included. Items attached to multiple people are included only if every attached person is deceased.
- **Modern sensitive records**: Any record dated 1940 or later from a census, city directory, phone/address directory, public records index, voter/election list, obituary, funeral home collection, or yearbook is excluded even for deceased individuals, because these records frequently name living relatives.
- **Personal and account metadata**: Home addresses, email addresses, account IDs, credential/vault references, FOIA/payment references, and DNA data are excluded.

## Audit and exclusions

Every sync run regenerates the filtered directories from the canonical private data, writes a detailed exclusion log outside the repository, and runs an automated privacy audit checking all text files and filenames for living names and sensitive patterns before committing or pushing.
