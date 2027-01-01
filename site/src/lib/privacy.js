import { yearWithQualifier } from './dates';

/**
 * Privacy rules for people (PRIVACY.md, docs/UI-BRIEF.md). A living
 * placeholder is displayed as "Living" only — no dates, places, notes,
 * media, or guessed names. A living person who was explicitly opted in
 * (`living_published: true`) is shown in full, but with no death date in
 * the lifespan and no death events.
 */
export function isPlaceholder(person) {
  return Boolean(person && person.living_placeholder);
}

export function isPublishedLiving(person) {
  return Boolean(person && !person.living_placeholder && person.living_published);
}

/** The name shown for a person: their real name, or "Living" for placeholders. */
export function displayName(person) {
  if (!person) {
    return 'Unknown';
  }
  if (person.living_placeholder) {
    return 'Living';
  }
  return person.name?.full || 'Unnamed';
}

/**
 * The lifespan line under a name. Placeholders get null (callers show a
 * private notice instead). Published living people get a birth year only.
 * Everyone else gets 'about 1882 – 1949', 'b. 1921', or 'd. 1949'.
 */
export function personLifespan(person) {
  if (!person || person.living_placeholder) {
    return null;
  }
  const birth = yearWithQualifier(person.birth?.date_parsed);
  if (person.living_published) {
    return birth ? `b. ${birth}` : null;
  }
  const death = yearWithQualifier(person.death?.date_parsed);
  if (birth && death) {
    return `${birth} – ${death}`;
  }
  if (birth) {
    return `b. ${birth}`;
  }
  if (death) {
    return `d. ${death}`;
  }
  return null;
}

/**
 * Timeline events safe to show for a person. Death and burial events are
 * filtered out for opted-in living people as defense in depth; the source
 * data already omits them.
 */
export function visibleTimeline(person) {
  const events = person?.timeline || [];
  if (!isPublishedLiving(person)) {
    return events;
  }
  return events.filter((event) => event.type !== 'DEAT' && event.type !== 'BURI');
}
