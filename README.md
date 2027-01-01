# Family Tree Archive

Public, deceased-only genealogy archive for the Buff and Patten family lines, maintained as a filtered mirror of verified GEDCOMs, sourced record evaluations, gravestone media, and Ancestry record archives. It also holds the generated JSON that a static family viewer site can read.

See [PRIVACY.md](./PRIVACY.md) for the deceased-only privacy rules and GEDCOM obfuscation policy.

## Privacy policy summary

- Living people are placeholders unless they are explicitly opted in. By default, living and possibly living people stay in the GEDCOM and JSON as `Living /Private/` placeholders that keep family links but no facts. A living person listed in the private opt-in allowlist is published in full, including photos, and is marked `living_published`.
- Records, images, and notes that belong to or name living people are left out, and so are modern sensitive records from 1940 onward that often name living relatives.
- The JSON keeps placeholders as placeholders and never adds paths to files that were excluded.

## Repository layout

```text
.
├── ancestry-archive/        Filtered Ancestry archive, by tree
│   ├── buff/
│   └── patten/
├── data/
│   ├── family.json          Generated viewer data (do not edit by hand)
│   └── schema.json          JSON Schema for family.json
├── docs/
│   ├── DATA-GUIDE.md        GEDCOM and JSON data guide
│   ├── REGENERATE-JSON.md   How to regenerate and check the JSON
│   ├── UI-BRIEF.md          Viewer UX brief
│   └── examples/
│       └── deploy-pages.yml Commented, inactive deploy workflow
├── gedcom/
│   ├── Buff-verified.ged    Filtered public Buff GEDCOM
│   └── Patten-verified.ged  Filtered public Patten GEDCOM
├── media/                   Gravestone and cemetery plot photographs
├── records/                 Sourced record evaluations and document images
├── scripts/
│   └── gedcom-to-json.py    GEDCOM to JSON converter
├── site/                    Static family viewer (Vue 3 + Vite)
├── AGENTS.md                Rules for coding agents
├── PRIVACY.md               Deceased-only privacy policy
└── README.md
```

| Path                | Contents                                                                                                                                             |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `gedcom/`           | Filtered verified GEDCOM files (`Buff-verified.ged`, `Patten-verified.ged`) with living individuals kept as `Living /Private/` stubs unless opted in |
| `data/`             | `family.json`, generated from the two GEDCOM files, and `schema.json`                                                                                |
| `scripts/`          | `gedcom-to-json.py`, the Python 3 converter                                                                                                          |
| `site/`             | Static family viewer: Vue 3 + Vite + Tailwind, built to `site/dist` and published by the deploy workflow                                             |
| `records/`          | Sourced record evaluations and historical document images (pre-1940 / deceased-only)                                                                 |
| `media/`            | Gravestone and cemetery plot photographs                                                                                                             |
| `ancestry-archive/` | Filtered Ancestry record transcriptions, images, and gallery media for deceased ancestors (`buff/`, `patten/`)                                       |
| `docs/`             | Data guide, JSON regeneration notes, viewer brief, and an inactive deploy example                                                                    |
| `PRIVACY.md`        | Deceased-only filtering, obfuscation, and audit policy                                                                                               |

## How data flows

1. The Ancestry archive and research files are kept privately, outside this repository.
2. Those sources are checked into verified GEDCOM working copies, which keep only sourced facts.
3. The sync filters the verified GEDCOMs into the public, deceased-only files in `gedcom/`, and copies the allowed archive, records, and media.
4. `scripts/gedcom-to-json.py` converts the filtered GEDCOM files into `data/family.json`.
5. The static viewer in `site/` reads `data/family.json` and the published media.

## Regenerating the JSON

```bash
python3 scripts/gedcom-to-json.py
python3 scripts/gedcom-to-json.py --check
```

See [docs/REGENERATE-JSON.md](./docs/REGENERATE-JSON.md). The `Check family JSON` workflow fails if the committed JSON does not match a fresh conversion.

## Viewer site

`site/` holds the static family viewer, built with Vue 3, Vite, and Tailwind. It reads the generated `data/family.json` and the published media at runtime, so the deploy workflow (`.github/workflows/deploy-pages.yml`) regenerates the JSON before building. Every push to `master` publishes to GitHub Pages, and the same commands build on Cloudflare Pages or any other static host.

```bash
cd site
npm ci
npm run dev       # local dev server (serves ../data/family.json and media)
npm test          # Vitest unit tests
npm run build     # production build, then copies the data and media into dist/
npm run preview   # serve the production build locally
```

Living people stay placeholders in the viewer; see [PRIVACY.md](./PRIVACY.md).

## Git LFS

Images and binary documents (`*.jpg`, `*.jpeg`, `*.png`, `*.gif`, `*.webp`, `*.tif`, `*.tiff`, `*.pdf`, `*.docx`, `*.rtf`) are tracked with [Git LFS](https://git-lfs.com/). Install Git LFS before cloning if you want the full media files:

```bash
git lfs install
git clone https://github.com/excubatio/family-tree.git
```

## Updating

This repository is generated by an idempotent sync script (`config/grok-bot/scripts/genealogy-repo-sync.sh` in `excubatio/dotfiles`) that filters the canonical local data, audits the output for living-person references and sensitive terms, regenerates `data/family.json`, and pushes SSH-signed commits to `master` only when tracked content changes.

## License

MIT — see [LICENSE](./LICENSE).
