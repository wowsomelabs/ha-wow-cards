# Migrator bench

Measures how well the WOW Migrator recognises devices in houses we have never seen, and fails a pull request
when a change makes it worse.

## Where the houses come from

Home Assistant Core keeps snapshot tests for most integrations (`tests/components/<integration>/snapshots/*.ambr`).
Each snapshot lists every entity the integration creates for a real device model: its domain, device class,
unit, `translation_key` and the friendly name it ships with. `ha-core-entities.json.gz` keeps only those fields,
grouped by device, for the domains the migrator cares about.

The snapshots are © the Home Assistant authors, Apache License 2.0. The fixture records the Core tag it was
extracted from.

## What it scores

`expected.mjs` says which WOW card each entity should become, using only what Home Assistant knows for sure about
it (domain, device class, unit, `translation_key`), never its name. The bench then asks the migrator twice:

- **as shipped**: with the entity id and name the integration gives it;
- **renamed**: with a neutral name ("Device 12"), as if its owner had renamed it or the house used a language
  the migrator has no words for.

It reports how many answers are right each way, how many depend on the name and how many propose the wrong card.

## Commands

```sh
make bench            # the scores, compared with baseline.json
make bench V=1        # plus the most frequent misses
npm run bench -- --update   # after an intended improvement: refresh baseline.json and commit it
```

The bench fails when a score drops or when an entity that was right becomes wrong. When it gets better, it says
so; refreshing the baseline then locks the improvement in.

## Regenerating the fixture

```sh
git clone --depth 1 --filter=blob:none --sparse --branch <tag> https://github.com/home-assistant/core.git /tmp/ha-core
git -C /tmp/ha-core sparse-checkout set --no-cone '/tests/components/*/snapshots/*.ambr'
node scripts/bench/extract-ha-snapshots.mjs /tmp/ha-core <tag>
make bench V=1        # review what moved, then refresh the baseline
```
