import { describe, expect, it } from 'vitest';
import { formatEventDate, yearWithQualifier } from '@/lib/dates';

function withDate(date, parsed) {
  return { date, date_parsed: parsed };
}

describe('formatEventDate', () => {
  it('formats an exact day as "7 Oct 1921"', () => {
    expect(
      formatEventDate(
        withDate('7 OCT 1921', {
          sort: '1921-10-07',
          end: null,
          precision: 'day',
          qualifier: 'exact',
        }),
      ),
    ).toBe('7 Oct 1921');
  });

  it('formats an exact month as "Oct 1921"', () => {
    expect(
      formatEventDate(
        withDate('OCT 1921', {
          sort: '1921-10',
          end: null,
          precision: 'month',
          qualifier: 'exact',
        }),
      ),
    ).toBe('Oct 1921');
  });

  it('formats an exact year as "1921"', () => {
    expect(
      formatEventDate(
        withDate('1921', { sort: '1921', end: null, precision: 'year', qualifier: 'exact' }),
      ),
    ).toBe('1921');
  });

  it('keeps ABT approximate as "about 1882"', () => {
    expect(
      formatEventDate(
        withDate('ABT 1882', { sort: '1882', end: null, precision: 'year', qualifier: 'ABT' }),
      ),
    ).toBe('about 1882');
  });

  it('keeps BEF as "before 1900"', () => {
    expect(
      formatEventDate(
        withDate('BEF 1900', { sort: '1900', end: null, precision: 'year', qualifier: 'BEF' }),
      ),
    ).toBe('before 1900');
  });

  it('keeps AFT as "after 1904"', () => {
    expect(
      formatEventDate(
        withDate('AFT 1904', { sort: '1904', end: null, precision: 'year', qualifier: 'AFT' }),
      ),
    ).toBe('after 1904');
  });

  it('formats a BET range as "between 1910 and 1930"', () => {
    expect(
      formatEventDate(
        withDate('BET 1910 AND 1930', {
          sort: '1910',
          end: '1930',
          precision: 'range',
          qualifier: 'BET',
        }),
      ),
    ).toBe('between 1910 and 1930');
  });

  it('formats a FROM range as "from 1910 to 1930"', () => {
    expect(
      formatEventDate(
        withDate('FROM 1910 TO 1930', {
          sort: '1910',
          end: '1930',
          precision: 'range',
          qualifier: 'FROM',
        }),
      ),
    ).toBe('from 1910 to 1930');
  });

  it('formats FROM without an end as "from 1910"', () => {
    expect(
      formatEventDate(
        withDate('FROM 1910', { sort: '1910', end: null, precision: 'year', qualifier: 'FROM' }),
      ),
    ).toBe('from 1910');
  });

  it('formats CAL as "calculated 1882"', () => {
    expect(
      formatEventDate(
        withDate('CAL 1882', { sort: '1882', end: null, precision: 'year', qualifier: 'CAL' }),
      ),
    ).toBe('calculated 1882');
  });

  it('formats EST as "estimated 1882"', () => {
    expect(
      formatEventDate(
        withDate('EST 1882', { sort: '1882', end: null, precision: 'year', qualifier: 'EST' }),
      ),
    ).toBe('estimated 1882');
  });

  it('falls back to the original string when the date is unparsed', () => {
    expect(
      formatEventDate(
        withDate('4 Aug', { sort: null, end: null, precision: 'unknown', qualifier: 'exact' }),
      ),
    ).toBe('4 Aug');
  });

  it('falls back to "Date unknown" when there is no date at all', () => {
    expect(formatEventDate(withDate(null, null))).toBe('Date unknown');
    expect(formatEventDate({})).toBe('Date unknown');
  });

  it('falls back to the original string when BET has no end', () => {
    expect(
      formatEventDate(
        withDate('BET 1910 AND ...', {
          sort: '1910',
          end: null,
          precision: 'range',
          qualifier: 'BET',
        }),
      ),
    ).toBe('BET 1910 AND ...');
  });
});

describe('yearWithQualifier', () => {
  it('returns a bare year for exact dates', () => {
    expect(
      yearWithQualifier({ sort: '1882-04-19', end: null, precision: 'day', qualifier: 'exact' }),
    ).toBe('1882');
  });

  it('returns "about 1882" for ABT', () => {
    expect(
      yearWithQualifier({ sort: '1882', end: null, precision: 'year', qualifier: 'ABT' }),
    ).toBe('about 1882');
  });

  it('returns null for missing or unusable sorts', () => {
    expect(yearWithQualifier(null)).toBeNull();
    expect(
      yearWithQualifier({ sort: null, end: null, precision: 'unknown', qualifier: 'exact' }),
    ).toBeNull();
    expect(
      yearWithQualifier({ sort: 'AB', end: null, precision: 'unknown', qualifier: 'exact' }),
    ).toBeNull();
  });
});
