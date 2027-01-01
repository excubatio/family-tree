/**
 * Search over people by name, including alternate names, with an optional
 * tree filter. Living placeholders are left out of results entirely
 * (docs/UI-BRIEF.md: prefer leaving them out of search).
 */
function nameCandidates(person) {
  const out = [];
  const push = (value) => {
    if (value) {
      out.push(value);
    }
  };
  if (person.name) {
    push(person.name.full);
    push(person.name.given);
    push(person.name.surname);
  }
  for (const alternate of person.alternate_names || []) {
    push(alternate.full);
    push(alternate.given);
    push(alternate.surname);
  }
  return out;
}

/**
 * Returns people matching the query, best matches first: exact name first,
 * then prefix matches (given, surname, or any word of a name), then
 * substring matches. Case-insensitive.
 */
export function searchPeople(people, query, tree = 'all') {
  const needle = String(query || '')
    .trim()
    .toLowerCase();
  if (!needle) {
    return [];
  }
  const results = [];
  for (const person of people) {
    if (person.living_placeholder) {
      continue;
    }
    if (tree !== 'all' && person.tree !== tree) {
      continue;
    }
    let score = null;
    for (const candidate of nameCandidates(person)) {
      const value = candidate.toLowerCase();
      if (value === needle) {
        score = 0;
        break;
      }
      const words = value.split(/\s+/);
      if (value.startsWith(needle) || words.some((word) => word.startsWith(needle))) {
        score = Math.min(score ?? 1, 1);
        continue;
      }
      if (value.includes(needle)) {
        score = Math.min(score ?? 2, 2);
      }
    }
    if (score != null) {
      results.push({ person, score });
    }
  }
  results.sort(
    (a, b) =>
      a.score - b.score ||
      (a.person.name?.surname || '').localeCompare(b.person.name?.surname || '') ||
      (a.person.name?.given || '').localeCompare(b.person.name?.given || ''),
  );
  return results.map((result) => result.person);
}
