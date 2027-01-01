import { describe, expect, it } from 'vitest';
import { makeFixture } from '@/test/fixture';
import { toSlimTree } from '@/lib/slimTree';

const fixture = makeFixture();

describe('toSlimTree', () => {
  it('carries ids, names, years, and placeholder flags for every person', () => {
    const slim = toSlimTree(fixture.data);
    expect(slim.people).toHaveLength(fixture.data.people.length);

    const edward = slim.people.find((person) => person.i === 'buff:I_EDW_1');
    expect(edward).toMatchObject({ n: 'Edward Harrell Woodbery', y: '1921', d: '1994', l: false });

    const placeholder = slim.people.find((person) => person.i === 'buff:I_PRIV_9');
    expect(placeholder).toMatchObject({ n: 'Living', y: null, d: null, l: true });
  });

  it('carries spouses, children, and pedigree in families', () => {
    const slim = toSlimTree(fixture.data);
    const marriage = slim.families.find((family) => family.i === 'buff:F_MARR_1');
    expect(marriage).toMatchObject({ h: 'buff:I_EDW_1', w: 'buff:I_PRIV_9' });
    expect(marriage.c).toEqual([{ i: 'buff:I_LIV_3', p: 'birth' }]);

    const adoption = slim.families.find((family) => family.i === 'buff:F_ADOPT_1');
    expect(adoption.c).toEqual([{ i: 'buff:I_JEN_2', p: 'adopted' }]);
  });

  it('computes the same tree-entrance roots as the full-data logic', () => {
    const slim = toSlimTree(fixture.data);
    expect(slim.roots.buff).toBe('buff:I_GGF_16');
    expect(slim.roots.patten).toBe('patten:I_PAT_R');
  });

  it('stays small enough for a first-paint payload', () => {
    const slim = toSlimTree(fixture.data);
    expect(JSON.stringify(slim).length).toBeLessThan(4000);
  });
});
