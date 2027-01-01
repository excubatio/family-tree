/**
 * Slices the full family.json into the slim tree payload the chart renders
 * from: people (id, name, years, placeholder flag) and families (spouses,
 * children), plus the per-tree entrance roots. Measured at ~30 KB raw /
 * ~5 KB gzipped for the whole archive, so the chart draws on first paint
 * while the full 2.4 MB loads in the background.
 *
 * Pure module: used by the build script, the dev server, and unit tests.
 */

function yearOf(summary) {
  const sort = summary?.date_parsed?.sort;
  return sort ? sort.slice(0, 4) : null;
}

function displayNameOf(person) {
  if (person.living_placeholder) {
    return 'Living';
  }
  return person.name?.full || 'Unnamed';
}

/** Finds the tree-entrance person: most descendants, earliest born on ties. */
function rootOf(people, familiesById) {
  const peopleById = new Map(people.map((person) => [person.id, person]));
  const birthKey = (person) => person.birth?.date_parsed?.sort?.padEnd(10, '99') || '9999-99-99';
  const descendants = (root) => {
    const seen = new Set();
    const stack = [root.id];
    while (stack.length > 0) {
      const current = peopleById.get(stack.pop());
      for (const family of (current?.spouse_families || []).map((id) => familiesById.get(id))) {
        for (const child of family?.children || []) {
          if (!seen.has(child.id)) {
            seen.add(child.id);
            stack.push(child.id);
          }
        }
      }
    }
    return seen.size;
  };
  let best = null;
  let bestCount = -1;
  for (const person of people) {
    if (person.living_placeholder) {
      continue;
    }
    const count = descendants(person);
    if (count > bestCount || (count === bestCount && best && birthKey(person) < birthKey(best))) {
      best = person;
      bestCount = count;
    }
  }
  return best?.id ?? null;
}

/** full family.json object → slim tree payload. */
export function toSlimTree(family) {
  const familiesById = new Map(family.families.map((f) => [f.id, f]));
  const people = family.people.map((person) => ({
    i: person.id,
    n: displayNameOf(person),
    y: yearOf(person.birth),
    d: yearOf(person.death),
    l: Boolean(person.living_placeholder),
  }));
  const families = family.families.map((f) => ({
    i: f.id,
    h: f.husband,
    w: f.wife,
    c: f.children.map((child) => ({ i: child.id, p: child.pedigree })),
  }));
  const roots = {
    buff: rootOf(
      family.people.filter((p) => p.tree === 'buff'),
      familiesById,
    ),
    patten: rootOf(
      family.people.filter((p) => p.tree === 'patten'),
      familiesById,
    ),
  };
  return { v: 1, roots, people, families };
}
