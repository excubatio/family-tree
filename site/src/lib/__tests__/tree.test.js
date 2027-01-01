import { describe, expect, it } from 'vitest';
import { makeFixture } from '@/test/fixture';
import {
  buildPedigree,
  descendantCount,
  findTreeRoot,
  parentLinksOf,
  siblingsOf,
  spouseGroupsOf,
} from '@/lib/tree';

const { data, getPerson, getFamily } = makeFixture();

describe('parentLinksOf', () => {
  it('returns father and mother links with pedigree', () => {
    const links = parentLinksOf(getPerson('buff:I_EDW_1'), getPerson, getFamily);
    expect(links.map((link) => link.person.id)).toEqual(['buff:I_GF_6', 'buff:I_GM_7']);
    expect(links.every((link) => link.pedigree === 'birth')).toBe(true);
  });

  it('keeps adopted links alongside birth links', () => {
    const links = parentLinksOf(getPerson('buff:I_JEN_2'), getPerson, getFamily);
    const adopted = links.find((link) => link.pedigree === 'adopted');
    expect(adopted.person.id).toBe('buff:I_AF_12');
    expect(links).toHaveLength(3);
  });

  it('returns nothing for people without parent families', () => {
    expect(parentLinksOf(getPerson('buff:I_GGF_16'), getPerson, getFamily)).toEqual([]);
  });
});

describe('siblingsOf', () => {
  it('lists other children of the parent families', () => {
    const siblings = siblingsOf(getPerson('buff:I_JEN_2'), getPerson, getFamily);
    expect(siblings.map((sibling) => sibling.person.id)).toEqual(['buff:I_SIB_15']);
  });

  it('returns nothing for only children', () => {
    expect(siblingsOf(getPerson('buff:I_EDW_1'), getPerson, getFamily)).toEqual([]);
  });
});

describe('spouseGroupsOf', () => {
  it('groups spouse and children by family, resolving the spouse', () => {
    const groups = spouseGroupsOf(getPerson('buff:I_EDW_1'), getPerson, getFamily);
    expect(groups).toHaveLength(1);
    expect(groups[0].family.id).toBe('buff:F_MARR_1');
    expect(groups[0].spouse.id).toBe('buff:I_PRIV_9');
    expect(groups[0].children.map((child) => child.person.id)).toEqual(['buff:I_LIV_3']);
  });

  it('resolves the other side when the person is the wife', () => {
    const groups = spouseGroupsOf(getPerson('patten:I_SAR_5'), getPerson, getFamily);
    expect(groups[0].spouse.id).toBe('patten:I_PAT_R');
    expect(groups[0].children.map((child) => child.person.id)).toEqual(['patten:I_CH_14']);
  });
});

describe('buildPedigree', () => {
  it('builds parents and grandparents with the via grouping', () => {
    const pedigree = buildPedigree(getPerson('buff:I_EDW_1'), getPerson, getFamily);
    expect(pedigree.parents).toHaveLength(2);
    expect(pedigree.grandparentGroups.map((group) => group.via.id)).toEqual([
      'buff:I_GF_6',
      'buff:I_GM_7',
    ]);
    const paternal = pedigree.grandparentGroups[0].members;
    expect(paternal.map((member) => member.person.id)).toEqual(['buff:I_GGF_16']);
    expect(pedigree.grandparentGroups[1].members).toEqual([]);
  });
});

describe('descendantCount', () => {
  it('counts unique descendants through every spouse family', () => {
    expect(descendantCount(getPerson('buff:I_EDW_1'), getPerson, getFamily)).toBe(1);
    expect(descendantCount(getPerson('buff:I_GF_6'), getPerson, getFamily)).toBe(2);
    expect(descendantCount(getPerson('patten:I_PAT_R'), getPerson, getFamily)).toBe(1);
    expect(descendantCount(getPerson('buff:I_LIV_3'), getPerson, getFamily)).toBe(0);
  });
});

describe('findTreeRoot', () => {
  it('picks the person with the most descendants, skipping placeholders', () => {
    const buffPeople = data.people.filter((p) => p.tree === 'buff');
    // Grandfather Woodbery tops the buff counts with three descendants.
    expect(findTreeRoot(buffPeople, getPerson, getFamily).id).toBe('buff:I_GGF_16');
  });

  it('breaks ties by earliest birth', () => {
    // In the patten tree Walter (b. 1900) and Sarah (b. 1905) each have one
    // descendant; Walter wins on the earlier birth.
    const pattenPeople = data.people.filter((p) => p.tree === 'patten');
    expect(findTreeRoot(pattenPeople, getPerson, getFamily).id).toBe('patten:I_PAT_R');
  });
});
