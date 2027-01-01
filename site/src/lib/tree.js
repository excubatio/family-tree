/**
 * Tree traversal helpers over the generated family data. All functions take
 * lookup callbacks (from useFamily()) so they stay pure and testable.
 */

/**
 * Parent links of a person: one entry per known parent, carrying the
 * pedigree ('birth' or 'adopted') and the citations for the relationship.
 */
export function parentLinksOf(person, getPerson, getFamily) {
  const links = [];
  for (const parentFamily of person?.parent_families || []) {
    const family = getFamily(parentFamily.family_id);
    if (!family) {
      continue;
    }
    for (const role of ['husband', 'wife']) {
      const id = family[role];
      if (!id) {
        continue;
      }
      links.push({
        person: getPerson(id),
        pedigree: parentFamily.pedigree,
        role,
        citations: parentFamily.citations || [],
      });
    }
  }
  return links;
}

/** Siblings of a person (other children of their parent families), deduplicated. */
export function siblingsOf(person, getPerson, getFamily) {
  const seen = new Set([person?.id]);
  const out = [];
  for (const parentFamily of person?.parent_families || []) {
    const family = getFamily(parentFamily.family_id);
    if (!family) {
      continue;
    }
    for (const child of family.children) {
      if (seen.has(child.id)) {
        continue;
      }
      seen.add(child.id);
      out.push({ person: getPerson(child.id), pedigree: child.pedigree });
    }
  }
  return out;
}

/**
 * Spouse-and-children groups of a person, one per spouse family, in the
 * order the data lists them. Each group has the family (with its marriage
 * events, notes, and citations), the spouse person (or null), and the
 * children with their pedigree.
 */
export function spouseGroupsOf(person, getPerson, getFamily) {
  const groups = [];
  for (const familyId of person?.spouse_families || []) {
    const family = getFamily(familyId);
    if (!family) {
      continue;
    }
    const spouseId = family.husband === person.id ? family.wife : family.husband;
    groups.push({
      family,
      spouse: spouseId ? getPerson(spouseId) : null,
      children: family.children.map((child) => ({
        person: getPerson(child.id),
        pedigree: child.pedigree,
      })),
    });
  }
  return groups;
}

/**
 * Pedigree of a person: their parents, and for each parent that person's
 * parents (the grandparents), grouped so the view can caption them
 * ("father of Alice"). Missing people stay as null slots rendered as
 * "Not recorded" rather than being inferred.
 */
export function buildPedigree(person, getPerson, getFamily) {
  const parents = parentLinksOf(person, getPerson, getFamily);
  const grandparentGroups = parents.map((parent) => ({
    via: parent.person,
    members: parent.person ? parentLinksOf(parent.person, getPerson, getFamily) : [],
  }));
  return { person, parents, grandparentGroups };
}

/** Number of distinct descendants of a person (spouses not counted). */
export function descendantCount(person, getPerson, getFamily) {
  const seen = new Set();
  const stack = [person?.id];
  while (stack.length > 0) {
    const current = getPerson(stack.pop());
    for (const familyId of current?.spouse_families || []) {
      const family = getFamily(familyId);
      if (!family) {
        continue;
      }
      for (const child of family.children) {
        if (seen.has(child.id)) {
          continue;
        }
        seen.add(child.id);
        stack.push(child.id);
      }
    }
  }
  return seen.size;
}

function birthSortKey(person) {
  const sort = person.birth?.date_parsed?.sort;
  if (sort) {
    // Pad 'YYYY' / 'YYYY-MM' to a fixed-width, comparable form.
    return sort.padEnd(10, '99');
  }
  return (person.timeline || []).find((event) => event.sort_key)?.sort_key || '9999-99-99';
}

/**
 * A sensible entrance person for a tree: the non-placeholder person with
 * the most descendants (ties go to the earliest born). Data-driven, so it
 * keeps working as the archive grows.
 */
export function findTreeRoot(people, getPerson, getFamily) {
  let best = null;
  let bestCount = -1;
  for (const person of people) {
    if (person.living_placeholder) {
      continue;
    }
    const count = descendantCount(person, getPerson, getFamily);
    if (
      count > bestCount ||
      (count === bestCount && best && birthSortKey(person) < birthSortKey(best))
    ) {
      best = person;
      bestCount = count;
    }
  }
  return best;
}
