/**
 * Layout engine for the family chart: a custom, small, agent-legible layout
 * (issue #15). Fixed generation rows above the focus person (binary ancestor
 * slots, couples side by side) and a recursive tidy descendant tree below,
 * driven by an "expanded" set so branches grow and fold in place (issue #25).
 * Smooth bezier connectors beneath the portrait-circle nodes (issue #22).
 *
 * Pure module over the slim tree payload; fully unit-tested.
 */

export const NODE_W = 176;
export const NODE_H = 110;
export const CIRCLE = 64;
export const STUB_W = 96;
export const STUB_H = 64;
export const ROW_GAP = 118;
export const COUPLE_GAP = 24;
export const ANCESTOR_SPACING = 260;
export const DESC_GAP = 44;
const PADDING = 150;
const BAND_PAD = 26;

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

function byYear(tree) {
  return (a, b) => {
    const ya = tree.people.get(a.i)?.y;
    const yb = tree.people.get(b.i)?.y;
    return (ya ?? '9999') < (yb ?? '9999') ? -1 : 1;
  };
}

/** Smooth, hand-drawn-feel connector between a child top and a parent bottom. */
function curve(x1, y1, x2, y2) {
  const midY = (y1 + y2) / 2;
  return `M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`;
}

function coupleLine(left, right) {
  const y = left.y + CIRCLE / 2;
  return `M ${left.cx + CIRCLE / 2 + 4} ${y} H ${right.cx - CIRCLE / 2 - 4}`;
}

/**
 * Lays out the chart for a focus person.
 *
 * @param {string} focusId focus person id
 * @param {object} tree slim tree: { people: Map, families: Map }
 * @param {object} [options] { generationsUp = 4, expanded = Set of ids whose
 *   children are shown below the focus }
 * @returns {object|null} { nodes, edges, bands, bounds, focusId } or null
 *   when the focus person is unknown.
 */
export function buildChartLayout(focusId, tree, { generationsUp = 4, expanded = new Set() } = {}) {
  const focus = tree.people.get(focusId);
  if (!focus) {
    return null;
  }

  const childrenOf = childIndex(tree.families);
  const nodes = new Map();
  const edges = [];

  function addNode(person, cx, cy, kind, depth, extra = {}) {
    const { w, h } = nodeSize(person);
    const node = { id: person.i, person, cx, cy, w, h, kind, depth, stub: stub(person), ...extra };
    nodes.set(person.i, node);
    return node;
  }

  function parentEdge(childNode, parentNode, kind, anchorX = parentNode.cx) {
    edges.push({
      from: { x: anchorX, y: parentNode.cy + parentNode.h / 2 },
      to: { x: childNode.cx, y: childNode.cy - childNode.h / 2 },
      type: 'curve',
      kind,
    });
  }

  const focusNode = addNode(focus, 0, 0, 'focus', 0);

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
          if (!parent || nodes.has(parentId)) {
            continue;
          }
          const cx = (parentSlot + 0.5 - 2 ** gen) * ANCESTOR_SPACING;
          const node = addNode(parent, cx, rowY, 'ancestor', -(gen + 1), {
            pedigree: link.pedigree,
          });
          queue.push({ id: parentId, slot: parentSlot, gen: gen + 1 });
          parentEdge(nodes.get(id), node, link.pedigree === 'adopted' ? 'adopted' : 'parent');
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
          const node = addNode(parent, cx, rowY, 'ancestor', -(gen + 1), {
            pedigree: link.pedigree,
          });
          parentEdge(nodes.get(id), node, 'adopted');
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
      const spouseNode = addNode(spouse, cx, 0, 'spouse', 0);
      if (side > 0) {
        edges.push({ from: focusNode, to: spouseNode, type: 'couple', kind: 'couple' });
        familyAnchors.push({ family, anchor: (focusNode.cx + spouseNode.cx) / 2 });
      } else {
        edges.push({ from: spouseNode, to: focusNode, type: 'couple', kind: 'couple' });
        familyAnchors.push({ family, anchor: (spouseNode.cx + focusNode.cx) / 2 });
      }
    } else if (spouseId && nodes.has(spouseId)) {
      const existing = nodes.get(spouseId);
      familyAnchors.push({ family, anchor: (focusNode.cx + existing.cx) / 2 });
    } else {
      familyAnchors.push({ family, anchor: focusNode.cx });
    }
  });

  // --- Descendants: a tidy subtree below the focus, driven by `expanded` ---
  function unplacedChildren(personId) {
    const kids = [];
    const seen = new Set();
    for (const family of familiesOfPerson(personId, tree.families)) {
      for (const child of family.c) {
        if (!seen.has(child.i) && !nodes.has(child.i) && child.i !== focusId) {
          seen.add(child.i);
          kids.push(child);
        }
      }
    }
    kids.sort(byYear(tree));
    return kids;
  }

  function spouseFor(personId) {
    for (const family of familiesOfPerson(personId, tree.families)) {
      const spouseId = spouseOf(family, personId);
      if (spouseId && spouseId !== focusId && !nodes.has(spouseId)) {
        const spouse = tree.people.get(spouseId);
        if (spouse) {
          return spouse;
        }
      }
    }
    return null;
  }

  const widthMemo = new Map();
  function widthOf(personId) {
    if (widthMemo.has(personId)) {
      return widthMemo.get(personId);
    }
    let width = 0;
    const person = tree.people.get(personId);
    if (person && !nodes.has(personId) && personId !== focusId) {
      const ownW = stub(person) ? STUB_W : NODE_W;
      width = spouseFor(personId) ? ownW + COUPLE_GAP + NODE_W : ownW;
      if (expanded.has(personId)) {
        const kids = unplacedChildren(personId);
        let kidsW = 0;
        for (const kid of kids) {
          kidsW += widthOf(kid.i);
        }
        kidsW += Math.max(0, kids.length - 1) * DESC_GAP;
        width = Math.max(width, kidsW);
      }
    }
    widthMemo.set(personId, width);
    return width;
  }

  /**
   * Places a descendant unit (person + first spouse) at `left` within its
   * allocated width, then its children when expanded.
   */
  function placeDescendant(childLink, depth, left, parentNode) {
    const person = tree.people.get(childLink.i);
    if (!person || nodes.has(childLink.i)) {
      return;
    }
    const width = widthOf(childLink.i);
    const ownW = stub(person) ? STUB_W : NODE_W;
    const spouse = spouseFor(childLink.i);
    const centerX = left + width / 2;
    const selfCx = spouse ? centerX - (COUPLE_GAP + NODE_W) / 2 : centerX;
    const rowY = depth * (NODE_H + ROW_GAP);
    const childCount = unplacedChildren(childLink.i).length;
    const node = addNode(person, selfCx, rowY, 'descendant', depth, {
      pedigree: childLink.p,
      childCount,
    });
    let spouseNode = null;
    if (spouse) {
      spouseNode = addNode(spouse, selfCx + ownW + COUPLE_GAP, rowY, 'descendant-spouse', depth, {
        childCount: 0,
      });
      edges.push({ from: node, to: spouseNode, type: 'couple', kind: 'couple' });
    }
    if (parentNode) {
      const anchorX = spouseNode ? (node.cx + spouseNode.cx) / 2 : node.cx;
      parentEdge(node, parentNode, childLink.p === 'adopted' ? 'adopted' : 'parent', anchorX);
    }
    if (expanded.has(childLink.i)) {
      const kids = unplacedChildren(childLink.i);
      let kidsW = 0;
      for (const kid of kids) {
        kidsW += widthOf(kid.i);
      }
      kidsW += Math.max(0, kids.length - 1) * DESC_GAP;
      let cursor = left + (width - kidsW) / 2;
      for (const kid of kids) {
        placeDescendant(kid, depth + 1, cursor, node);
        cursor += widthOf(kid.i) + DESC_GAP;
      }
    }
  }

  const focusKids = unplacedChildren(focusId);
  focusNode.childCount = focusKids.length;
  if (expanded.has(focusId)) {
    let kidsW = 0;
    for (const kid of focusKids) {
      kidsW += widthOf(kid.i);
    }
    kidsW += Math.max(0, focusKids.length - 1) * DESC_GAP;
    let cursor = focusNode.cx - kidsW / 2;
    for (const kid of focusKids) {
      placeDescendant(kid, 1, cursor, focusNode);
      cursor += widthOf(kid.i) + DESC_GAP;
    }
  }

  // --- Generation bands: soft color washes behind each row ---
  const rowsByDepth = new Map();
  for (const node of nodes.values()) {
    const rows = rowsByDepth.get(node.depth) ?? [];
    rows.push(node);
    rowsByDepth.set(node.depth, rows);
  }
  const bands = [...rowsByDepth.entries()].map(([depth, rowNodes]) => {
    const minX = Math.min(...rowNodes.map((n) => n.cx - n.w / 2));
    const maxX = Math.max(...rowNodes.map((n) => n.cx + n.w / 2));
    const minY = Math.min(...rowNodes.map((n) => n.cy - n.h / 2));
    const maxY = Math.max(...rowNodes.map((n) => n.cy + n.h / 2));
    return {
      depth,
      x: minX - BAND_PAD,
      y: minY - BAND_PAD * 0.6,
      width: maxX - minX + 2 * BAND_PAD,
      height: maxY - minY + 1.2 * BAND_PAD,
    };
  });

  // --- Normalize into non-negative coordinates and emit path strings ---
  const allRects = [
    ...[...nodes.values()].map((n) => ({ x1: n.cx - n.w / 2, y1: n.cy - n.h / 2 })),
    ...bands.map((band) => ({ x1: band.x, y1: band.y })),
  ];
  const minX = Math.min(...allRects.map((r) => r.x1)) - PADDING;
  const minY = Math.min(...allRects.map((r) => r.y1)) - PADDING;
  const maxX =
    Math.max(
      ...[...nodes.values()].map((n) => n.cx + n.w / 2),
      ...bands.map((b) => b.x + b.width),
    ) + PADDING;
  const maxY =
    Math.max(
      ...[...nodes.values()].map((n) => n.cy + n.h / 2),
      ...bands.map((b) => b.y + b.height),
    ) + PADDING;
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
        d: curve(
          edge.from.x + shiftX,
          edge.from.y + shiftY,
          edge.to.x + shiftX,
          edge.to.y + shiftY,
        ),
        kind: edge.kind,
      };
    })
    .filter((edge) => Boolean(edge.d));
  const outBands = bands.map((band) => ({ ...band, x: band.x + shiftX, y: band.y + shiftY }));

  return {
    focusId,
    nodes: outNodes,
    edges: outEdges,
    bands: outBands,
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
