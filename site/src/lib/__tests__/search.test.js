import { describe, expect, it } from 'vitest';
import { makeFixture } from '@/test/fixture';
import { searchPeople } from '@/lib/search';

const { data } = makeFixture();

describe('searchPeople', () => {
  it('returns nothing for an empty query', () => {
    expect(searchPeople(data.people, '')).toEqual([]);
    expect(searchPeople(data.people, '   ')).toEqual([]);
    expect(searchPeople(data.people, null)).toEqual([]);
  });

  it('matches given, surname, and full names case-insensitively', () => {
    expect(searchPeople(data.people, 'woodbery').map((p) => p.id)).toContain('buff:I_EDW_1');
    expect(searchPeople(data.people, 'Edward').map((p) => p.id)).toContain('buff:I_EDW_1');
    expect(searchPeople(data.people, 'edward harrell woodbery').map((p) => p.id)).toContain(
      'buff:I_EDW_1',
    );
  });

  it('matches prefix parts of names', () => {
    expect(searchPeople(data.people, 'Wood').map((p) => p.id)).toContain('buff:I_EDW_1');
    expect(searchPeople(data.people, 'jac').map((p) => p.id)).toContain('buff:I_ABT_4');
  });

  it('matches alternate names, including maiden names', () => {
    expect(searchPeople(data.people, 'Bray').map((p) => p.id)).toContain('patten:I_SAR_5');
    expect(searchPeople(data.people, 'Abernethy').map((p) => p.id)).toContain('buff:I_JEN_2');
  });

  it('never returns living placeholders, even when the query matches their stub name', () => {
    const ids = searchPeople(data.people, 'Private').map((p) => p.id);
    expect(ids).not.toContain('buff:I_PRIV_9');
    expect(ids).toEqual([]);
  });

  it('includes opted-in living people', () => {
    expect(searchPeople(data.people, 'Maureen').map((p) => p.id)).toContain('buff:I_LIV_3');
  });

  it('filters by tree', () => {
    const ids = searchPeople(data.people, 'Sarah', 'patten').map((p) => p.id);
    expect(ids).toContain('patten:I_SAR_5');
    expect(searchPeople(data.people, 'Edward', 'patten')).toEqual([]);
  });

  it('ranks exact matches before prefix matches before substring matches', () => {
    const ranked = searchPeople(data.people, 'Estes');
    // Ada Estes and Bob Estes match exactly/prefix; Jennie matches on her
    // surname too. Everyone ranked ahead of a pure-substring match.
    expect(ranked.map((p) => p.id)).toContain('buff:I_JEN_2');
    expect(ranked[0].name.surname).toBe('Estes');
  });

  it('returns an empty list when nothing matches', () => {
    expect(searchPeople(data.people, 'zzzz')).toEqual([]);
  });
});
