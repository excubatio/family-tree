# Privacy Policy

This repository is **public** and contains genealogy data for **deceased individuals only**.
No personal information about living or potentially living people may be committed or pushed here.

## Deceased-only rule

An individual is treated as deceased when the canonical GEDCOM has no `RESN privacy` flag and at least one of these is true (Y is the current calendar year):

1. A death or burial record exists, including a death date, death place, or `1 DEAT Y`.
2. A birth or baptism year is more than 110 years before Y (for 2026: 1916 or earlier).
3. A marriage year, on the person or on one of their families, is more than 90 years before Y (for 2026: 1936 or earlier).
4. A child of the person was born more than 90 years before Y (for 2026: 1936 or earlier).
5. The person's own birth year is unknown and a parent was born more than 130 years before Y (for 2026: 1896 or earlier).

As a safeguard, a person with a known birth or baptism after 1930 and no death or burial record stays living, even if one of rules 3 to 5 would otherwise apply.

Everyone else is treated as living. That includes people with no dates and no qualifying relatives, and anyone marked `RESN privacy`. Nobody is treated as deceased just because data is missing. A person known from other evidence to be dead can be marked in the canonical GEDCOM with `1 DEAT Y` and a note giving that evidence.

The decision is made by the sync filter before the GEDCOM is published. `scripts/gedcom-to-json.py` does not decide it again; it marks as placeholders the people the filtered GEDCOM names `Living /Private/`.

## How living people are handled

Living people are placeholders unless explicitly opted in. The opt-in list is a private CSV outside this repository (`living-allowlist.csv` beside the sync files). It starts empty. A listed living person is published in full and marked `1 _LIVING Y` in the filtered GEDCOM.

- **Filtered GEDCOMs (`gedcom/`)**: Living and potentially living individuals are kept as obfuscated stubs (`1 NAME Living /Private/`) so family tree structure remains intact. Sex and `FAMS`/`FAMC` family links are preserved; all other facts, dates, places, events, notes, sources, media links, and privacy flags are stripped. Non-numeric XREF IDs are remapped to opaque IDs (`@I_PRIV_###@`). Family records keep their links to stubs, while family events (marriage, divorce, dates, places, notes, and sources) are stripped whenever either spouse is living. Any media object or note/citation line referencing a living person is dropped or redacted.
- **Records, media, and Ancestry archives (`records/`, `media/`, `ancestry-archive/`)**: No folders, record images, transcriptions, photos, stories, or notes belonging to or referencing living people are included. Items attached to multiple people are included only if every attached person is deceased.
- **Modern sensitive records**: Any record dated 1940 or later from a census, city directory, phone/address directory, public records index, voter/election list, obituary, funeral home collection, or yearbook is excluded even for deceased individuals, because these records frequently name living relatives.
- **Personal and account metadata**: Home addresses, email addresses, account IDs, credential/vault references, FOIA/payment references, and DNA data are excluded.

## Audit and exclusions

Every sync run regenerates the filtered directories from the canonical private data, writes a detailed exclusion log outside the repository, and runs an automated privacy audit checking all text files and filenames for living names and sensitive patterns before committing or pushing.
