import { describe, expect, it } from 'vitest';
import { makeFixture } from '@/test/fixture';
import { toSlimTree } from '@/lib/slimTree';
import {
  buildChartLayout,
  centerTransform,
  NODE_H,
  NODE_W,
  ROW_GAP,
  STUB_H,
  STUB_W,
} from '@/lib/chartLayout';

const tree = toSlimTree(makeFixture().data);
const maps = {
  people: new Map(tree.people.map((person) => [person.i, person])),
  families: new Map(tree.families.map((family) => [family.i, family])),
};

function layoutFor(focusId, expanded) {
  // Default mimics the store's seeding: the focus plus their children.
  const set = expanded ?? new Set([focusId, ...childrenOf(focusId)]);
  return buildChartLayout(focusId, maps, { expanded: set });
}

function childrenOf(personId) {
  const kids = [];
  for (const family of maps.families.values()) {
    if (family.h === personId || family.w === personId) {
      for (const child of family.c) {
        if (!kids.includes(child.i)) {
          kids.push(child.i);
        }
      }
    }
  }
  return kids;
}

describe('buildChartLayout', () => {
  it('places ancestors above, spouses beside, and children below the focus', () => {
    const layout = layoutFor('buff:I_EDW_1');
    const node = (id) => layout.nodes.find((candidate) => candidate.id === id);

    const focus = node('buff:I_EDW_1');
    const father = node('buff:I_GF_6');
    const mother = node('buff:I_GM_7');
    const grandfather = node('buff:I_GGF_16');
    const spouse = node('buff:I_PRIV_9');
    const child = node('buff:I_LIV_3');

    expect(focus).toBeTruthy();
    expect(father.cy).toBeLessThan(focus.cy);
    expect(mother.cy).toBeLessThan(focus.cy);
    expect(grandfather.cy).toBeLessThan(father.cy);
    expect(spouse.cy).toBe(focus.cy);
    expect(child.cy).toBeGreaterThan(focus.cy);

    // Couples sit side by side; parents sit apart in their generation row.
    expect(Math.abs(spouse.cx - focus.cx)).toBeGreaterThan(NODE_W / 2);
    expect(Math.abs(mother.cx - father.cx)).toBeGreaterThan(NODE_W);
  });

  it('tracks generation depth for color coding', () => {
    const layout = layoutFor('buff:I_GF_6');
    const node = (id) => layout.nodes.find((candidate) => candidate.id === id);

    expect(node('buff:I_GF_6').depth).toBe(0);
    expect(node('buff:I_GGF_16').depth).toBe(-1);
    expect(node('buff:I_EDW_1').depth).toBe(1);
    expect(node('buff:I_LIV_3').depth).toBe(2);
    expect(node('buff:I_EDW_1').kind).toBe('descendant');
    expect(node('buff:I_LIV_3').kind).toBe('descendant');
  });

  it('folds branches that are not expanded, with a child count for the chip', () => {
    const layout = layoutFor('buff:I_GF_6', new Set(['buff:I_GF_6']));
    const node = (id) => layout.nodes.find((candidate) => candidate.id === id);

    expect(node('buff:I_EDW_1')).toBeTruthy();
    expect(node('buff:I_EDW_1').childCount).toBe(1);
    expect(node('buff:I_LIV_3')).toBeUndefined();
    expect(layout.nodes.find((n) => n.id === 'buff:I_GF_6').childCount).toBe(1);
  });

  it('grows deeper branches when more ids are expanded', () => {
    const layout = layoutFor(
      'buff:I_GF_6',
      new Set(['buff:I_GF_6', 'buff:I_EDW_1', 'buff:I_LIV_3']),
    );
    expect(layout.nodes.some((n) => n.id === 'buff:I_LIV_3')).toBe(true);
  });

  it('shows grandchildren in a second row below the children', () => {
    const layout = layoutFor('buff:I_GF_6');
    const child = layout.nodes.find((candidate) => candidate.id === 'buff:I_EDW_1');
    const grandchild = layout.nodes.find((candidate) => candidate.id === 'buff:I_LIV_3');
    expect(grandchild.cy).toBeGreaterThan(child.cy);
    expect(grandchild.cy - child.cy).toBeGreaterThanOrEqual(NODE_H + ROW_GAP);
  });

  it('draws smooth bezier connectors and generation bands', () => {
    const layout = layoutFor('buff:I_GF_6');
    expect(layout.bands.length).toBeGreaterThanOrEqual(3);
    for (const band of layout.bands) {
      expect(band.width).toBeGreaterThan(0);
      expect(band.height).toBeGreaterThan(0);
      expect(band.depth).toBeGreaterThanOrEqual(-4);
    }
    for (const edge of layout.edges) {
      if (edge.kind === 'couple') {
        expect(edge.d).toMatch(/^M [\d.]+ [\d.]+ H /);
      } else {
        expect(edge.d).toMatch(/^M [\d.]+ [\d.]+ C /);
      }
    }
  });

  it('renders living placeholders as small unnamed stubs with no years', () => {
    const layout = layoutFor('buff:I_EDW_1');
    const spouse = layout.nodes.find((candidate) => candidate.id === 'buff:I_PRIV_9');
    expect(spouse.stub).toBe(true);
    expect(spouse.w).toBe(STUB_W);
    expect(spouse.h).toBe(STUB_H);
    expect(spouse.person.n).toBe('Living');
    expect(spouse.person.y).toBeNull();
  });

  it('keeps adopted parents on the canvas with adopted edges', () => {
    const layout = layoutFor('buff:I_JEN_2');
    const adoptive = layout.nodes.find((candidate) => candidate.id === 'buff:I_AF_12');
    expect(adoptive).toBeTruthy();
    expect(layout.edges.some((edge) => edge.kind === 'adopted')).toBe(true);
  });

  it('normalizes every node and band into non-negative coordinates', () => {
    const layout = layoutFor('buff:I_EDW_1');
    expect(layout.nodes.length).toBeGreaterThan(3);
    for (const node of layout.nodes) {
      expect(node.x).toBeGreaterThanOrEqual(0);
      expect(node.y).toBeGreaterThanOrEqual(0);
    }
    for (const band of layout.bands) {
      expect(band.x).toBeGreaterThanOrEqual(0);
      expect(band.y).toBeGreaterThanOrEqual(0);
    }
    expect(layout.bounds.width).toBeGreaterThan(NODE_W);
    expect(layout.bounds.height).toBeGreaterThan(NODE_H + ROW_GAP);
  });

  it('returns null for an unknown focus person', () => {
    expect(layoutFor('buff:NOPE')).toBeNull();
    expect(layoutFor(null)).toBeNull();
  });
});

describe('centerTransform', () => {
  it('centers a node in the viewport at the given scale', () => {
    const node = { cx: 100, cy: 50 };
    expect(centerTransform(node, 800, 600, 2)).toEqual({
      x: 800 / 2 - 200,
      y: 600 / 2 - 100,
      k: 2,
    });
  });

  it('keeps scale 1 by default', () => {
    const node = { cx: 0, cy: 0 };
    expect(centerTransform(node, 1000, 500)).toEqual({ x: 500, y: 250, k: 1 });
  });
});
