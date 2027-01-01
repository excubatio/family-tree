/**
 * Layout engine for the family chart: a custom, small, agent-legible layout
 * (issue #15). Fixed generation rows — ancestors above the focus person,
 * spouses beside, children below — with couples kept side by side and
 * orthogonal SVG connectors drawn beneath the HTML nodes.
 *
 * Pure module over the slim tree payload; fully unit-tested.
 */

export const NODE_W = 184;
export const NODE_H = 74;
export const STUB_W = 96;
export const STUB_H = 40;
export const ROW_GAP = 112;
export const COUPLE_GAP = 26;
export const CHILD_SPACING = NODE_W + 34;
export const ANCESTOR_SPACING = 300;
const PADDING = 140;

function stub(person) {
  return Boolean(person?.l);
}

function nodeSize(person) {
  return stub(person) ? { w: STUB_W, h: STUB_H } : { w: NODE_W, h: NODE_H };
}

/** Builds child → parent-family links from the slim family list. */
function childIndex(families) {
  const index = new Map();
  for (const family of families.values()) {
    for (const child of family.c) {
      const links = index.get(child.i) ?? [];
      links.push({ familyId: family.i, pedigree: child.p });
      index.set(child.i, links);
    }
  }
  return index;
}

function spouseOf(family, personId) {
  if (family.h === personId) {
    return family.w;
  }
  if (family.w === personId) {
    return family.h;
  }
  return null;
}

function familiesOfPerson(personId, families) {
  const out = [];
  for (const family of families.values()) {
    if (family.h === personId || family.w === personId) {
      out.push(family);
    }
  }
  return out;
}

function elbow(x1, y1, x2, y2) {
  const midY = (y1 + y2) / 2;
  return `M ${x1} ${y1} V ${midY} H ${x2} V ${y2}`;
}

function coupleLine(left, right) {
  return `M ${left.cx + left.w / 2} ${left.cy} H ${right.cx - right.w / 2}`;
}

/**
 * Lays out the chart for a focus person.
 *
 * @param {string} focusId focus person id
 * @param {object} tree slim tree: { people: Map, families: Map }
 * @param {object} [options] { generationsUp = 3 }
 * @returns {object|null} { nodes, edges, bounds, focusId } or null when the
 *   focus person is unknown.
 */
export function buildChartLayout(focusId, tree, { generationsUp = 3 } = {}) {
  const focus = tree.people.get(focusId);
  if (!focus) {
    return null;
  }

  const childrenOf = childIndex(tree.families);
  const nodes = new Map();
  const edges = [];

  function addNode(person, cx, cy, kind, extra = {}) {
    const { w, h } = nodeSize(person);
    const node = { id: person.i, person, cx, cy, w, h, kind, stub: stub(person), ...extra };
    nodes.set(person.i, node);
    return node;
  }

  const focusNode = addNode(focus, 0, 0, 'focus');

  // --- Ancestors: binary slots, couples side by side (fixed rows above) ---
  const queue = [{ id: focusId, slot: 0, gen: 0 }];
  const extrasPerGen = new Map();
  while (queue.length > 0) {
    const { id, slot, gen } = queue.shift();
    if (gen >= generationsUp) {
      continue;
    }
    const links = childrenOf.get(id) || [];
    links.forEach((link, linkIndex) => {
      const family = tree.families.get(link.familyId);
      if (!family) {
        return;
      }
      const rowY = -(gen + 1) * (NODE_H + ROW_GAP);
      if (linkIndex === 0) {
        // Primary family: father left slot, mother right slot.
        const sides = [
          [family.h, slot * 2],
          [family.w, slot * 2 + 1],
        ];
        for (const [parentId, parentSlot] of sides) {
          if (!parentId) {
            continue;
          }
          const parent = tree.people.get(parentId);
          if (!parent) {
            continue;
          }
          const cx = (parentSlot + 0.5 - 2 ** gen) * ANCESTOR_SPACING;
          if (!nodes.has(parentId)) {
            const node = addNode(parent, cx, rowY, 'ancestor', {
              pedigree: link.pedigree,
            });
            queue.push({ id: parentId, slot: parentSlot, gen: gen + 1 });
            const childNode = nodes.get(id);
            edges.push({
              from: { x: childNode.cx, y: childNode.cy - childNode.h / 2 },
              to: { x: node.cx, y: node.cy + node.h / 2 },
              type: 'elbow',
              kind: link.pedigree === 'adopted' ? 'adopted' : 'parent',
            });
          }
        }
      } else {
        // Additional parent families (adoption): park members to the right
        // of that generation's regular slots, with an adopted edge.
        let extraSlot = extrasPerGen.get(gen + 1) ?? 2 ** (gen + 1);
        for (const parentId of [family.h, family.w]) {
          if (!parentId) {
            continue;
          }
          const parent = tree.people.get(parentId);
          if (!parent || nodes.has(parentId)) {
            continue;
          }
          const cx = (extraSlot + 0.5 - 2 ** gen) * ANCESTOR_SPACING;
          extraSlot += 1;
          const node = addNode(parent, cx, rowY, 'ancestor', {
            pedigree: link.pedigree,
          });
          const childNode = nodes.get(id);
          edges.push({
            from: { x: childNode.cx, y: childNode.cy - childNode.h / 2 },
            to: { x: node.cx, y: node.cy + node.h / 2 },
            type: 'elbow',
            kind: 'adopted',
          });
        }
        extrasPerGen.set(gen + 1, extraSlot);
      }
    });
  }

  // --- Spouses of the focus person, side by side on the focus row ---
  const spouseFamilies = familiesOfPerson(focusId, tree.families);
  const familyAnchors = [];
  spouseFamilies.forEach((family, index) => {
    const spouseId = spouseOf(family, focusId);
    const spouse = spouseId ? tree.people.get(spouseId) : null;
    if (spouse && !nodes.has(spouseId)) {
      const side = index % 2 === 0 ? 1 : -1;
      const rank = Math.floor(index / 2) + 1;
      const cx = side * rank * (NODE_W + COUPLE_GAP);
      const spouseNode = addNode(spouse, cx, 0, 'spouse');
      if (side > 0) {
        edges.push({ from: focusNode, to: spouseNode, type: 'couple', kind: 'couple' });
        familyAnchors.push({ family, anchor: (focusNode.cx + spouseNode.cx) / 2 });
      } else {
        edges.push({ from: spouseNode, to: focusNode, type: 'couple', kind: 'couple' });
        familyAnchors.push({ family, anchor: (spouseNode.cx + focusNode.cx) / 2 });
      }
    } else if (spouseId && nodes.has(spouseId)) {
      // Spouse already on the canvas (rare): anchor at the midpoint.
      const existing = nodes.get(spouseId);
      familyAnchors.push({ family, anchor: (focusNode.cx + existing.cx) / 2 });
    } else {
      familyAnchors.push({ family, anchor: focusNode.cx });
    }
  });

  // --- Children: one row below, centered on the focus, with their spouses ---
  const allChildren = [];
  for (const { family } of familyAnchors) {
    for (const child of family.c) {
      allChildren.push(child);
    }
  }
  allChildren.sort((a, b) => {
    const ya = tree.people.get(a.i)?.y;
    const yb = tree.people.get(b.i)?.y;
    return (ya ?? '9999') < (yb ?? '9999') ? -1 : 1;
  });
  const childRowY = NODE_H + ROW_GAP;
  allChildren.forEach((childLink, index) => {
    const child = tree.people.get(childLink.i);
    if (!child || nodes.has(childLink.i)) {
      return;
    }
    const cx = (index - (allChildren.length - 1) / 2) * CHILD_SPACING;
    const childNode = addNode(child, cx, childRowY, 'child', { pedigree: childLink.p });
    const anchor =
      familyAnchors.find(({ family }) => family.c.some((c) => c.i === childLink.i))?.anchor ??
      focusNode.cx;
    edges.push({
      from: { x: anchor, y: NODE_H / 2 },
      to: { x: childNode.cx, y: childNode.cy - childNode.h / 2 },
      type: 'elbow',
      kind: childLink.p === 'adopted' ? 'adopted' : 'parent',
    });
    // The child's own first spouse, beside them.
    const childSpouseFamilies = familiesOfPerson(childLink.i, tree.families);
    const firstSpouseId =
      childSpouseFamilies.length > 0 ? spouseOf(childSpouseFamilies[0], childLink.i) : null;
    const childSpouse = firstSpouseId ? tree.people.get(firstSpouseId) : null;
    if (childSpouse && !nodes.has(firstSpouseId)) {
      const spouseNode = addNode(childSpouse, cx + NODE_W + COUPLE_GAP, childRowY, 'child-spouse');
      edges.push({ from: childNode, to: spouseNode, type: 'couple', kind: 'couple' });
    }
  });

  // --- Normalize into non-negative coordinates and emit path strings ---
  const minX = Math.min(...[...nodes.values()].map((n) => n.cx - n.w / 2)) - PADDING;
  const minY = Math.min(...[...nodes.values()].map((n) => n.cy - n.h / 2)) - PADDING;
  const maxX = Math.max(...[...nodes.values()].map((n) => n.cx + n.w / 2)) + PADDING;
  const maxY = Math.max(...[...nodes.values()].map((n) => n.cy + n.h / 2)) + PADDING;
  const shiftX = -minX;
  const shiftY = -minY;

  const outNodes = [...nodes.values()].map((n) => ({
    ...n,
    x: n.cx - n.w / 2 + shiftX,
    y: n.cy - n.h / 2 + shiftY,
    cx: n.cx + shiftX,
    cy: n.cy + shiftY,
  }));
  const outNodesById = new Map(outNodes.map((n) => [n.id, n]));
  const outEdges = edges
    .map((edge) => {
      if (edge.type === 'couple') {
        const left = outNodesById.get(edge.from.id);
        const right = outNodesById.get(edge.to.id);
        return { d: coupleLine(left, right), kind: edge.kind };
      }
      return {
        d: elbow(
          edge.from.x + shiftX,
          edge.from.y + shiftY,
          edge.to.x + shiftX,
          edge.to.y + shiftY,
        ),
        kind: edge.kind,
      };
    })
    .filter((edge) => Boolean(edge.d));

  return {
    focusId,
    nodes: outNodes,
    edges: outEdges,
    bounds: { width: maxX - minX + 2 * PADDING, height: maxY - minY + 2 * PADDING },
  };
}

/**
 * The transform that centers a node in the viewport at scale k:
 * { x: viewportWidth/2 - cx*k, y: viewportHeight/2 - cy*k, k }.
 */
export function centerTransform(node, viewportWidth, viewportHeight, k = 1) {
  return {
    x: viewportWidth / 2 - node.cx * k,
    y: viewportHeight / 2 - node.cy * k,
    k,
  };
}
