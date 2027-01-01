const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Qualifier words shown in front of a date value. */
const QUALIFIER_WORDS = {
  ABT: 'about',
  CAL: 'calculated',
  EST: 'estimated',
  BEF: 'before',
  AFT: 'after',
};

/**
 * Renders a `sort` value ('YYYY', 'YYYY-MM', or 'YYYY-MM-DD') as compact
 * prose: '1882', 'Oct 1921', '7 Oct 1921'. Returns null when unparsable.
 */
function formatSortValue(sort) {
  if (!sort) {
    return null;
  }
  const parts = sort.split('-');
  if (parts[0].length !== 4 || !/^\d+$/.test(parts[0])) {
    return null;
  }
  if (parts.length === 1) {
    return parts[0];
  }
  const month = MONTHS[Number(parts[1]) - 1];
  if (!month) {
    return parts[0];
  }
  if (parts.length === 2) {
    return `${month} ${parts[0]}`;
  }
  const day = Number(parts[2]);
  return Number.isInteger(day) && day >= 1 ? `${day} ${month} ${parts[0]}` : `${month} ${parts[0]}`;
}

/**
 * Formats a date summary or timeline event ({ date, date_parsed }) with its
 * uncertainty kept intact: '7 Oct 1921', 'about 1882', 'before 1900',
 * 'between 1910 and 1930'. Falls back to the original GEDCOM date string,
 * and then to 'Date unknown' (docs/UI-BRIEF.md: approximate dates stay
 * approximate).
 */
export function formatEventDate({ date, date_parsed: parsed } = {}) {
  if (!parsed) {
    return date || 'Date unknown';
  }
  const start = formatSortValue(parsed.sort);
  if (!start) {
    return date || 'Date unknown';
  }
  const end = formatSortValue(parsed.end);
  switch (parsed.qualifier) {
    case 'exact':
      return start;
    case 'BET':
      return end ? `between ${start} and ${end}` : date || start;
    case 'FROM':
      return end ? `from ${start} to ${end}` : `from ${start}`;
    default: {
      const word = QUALIFIER_WORDS[parsed.qualifier];
      return word ? `${word} ${start}` : date || start;
    }
  }
}

/**
 * A year for lifespans, keeping its qualifier: '1882', 'about 1882',
 * 'after 1904'. Returns null when there is no usable year.
 */
export function yearWithQualifier(dateParsed) {
  if (!dateParsed || !dateParsed.sort) {
    return null;
  }
  const year = dateParsed.sort.slice(0, 4);
  if (!/^\d{4}$/.test(year)) {
    return null;
  }
  const word = QUALIFIER_WORDS[dateParsed.qualifier];
  return word ? `${word} ${year}` : year;
}
