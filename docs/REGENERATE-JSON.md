# Regenerating the family JSON

`data/family.json` is generated from the published GEDCOM files. Do not edit it by hand.

```bash
python3 scripts/gedcom-to-json.py          # rewrite data/family.json
python3 scripts/gedcom-to-json.py --check  # exit 1 if data/family.json is stale
```

The converter uses only the Python 3 standard library. Its output is deterministic: keys are sorted, lists have a stable order, and `meta.generated` is the latest GEDCOM header date rather than the clock. Running it twice on the same GEDCOM files produces byte-identical JSON.

The weekly sync runs the converter and commits the JSON with the GEDCOM files. The `Check family JSON` workflow runs the converter on every push and pull request and fails if the committed `data/family.json` differs from the regenerated output.

A site build should regenerate the JSON before publishing, so every push to `master` deploys fresh data. See [examples/deploy-pages.yml](./examples/deploy-pages.yml) for a commented, inactive example. Check out media with Git LFS (`lfs: true`) when the build needs image files.

The JSON structure is described by [../data/schema.json](../data/schema.json) and explained in [DATA-GUIDE.md](./DATA-GUIDE.md).
