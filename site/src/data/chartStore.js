import { reactive } from 'vue';

/**
 * Store for the slim tree payload (data/tree.json) that the chart renders
 * from — separate from the full family store so the first paint never waits
 * for the 2.4 MB archive (issue #15 chart-first loading).
 */
export const chartState = reactive({
  /** 'idle' | 'loading' | 'loaded' | 'error' */
  status: 'idle',
  error: null,
  tree: null,
  focusId: null,
  /** Person whose detail drawer is open, or null. */
  drawerId: null,
  /** Breadcrumb history of focus people, most recent first, capped. */
  history: [],
});

const HISTORY_LIMIT = 8;
const LAST_FOCUS_KEY = 'family-chart-last-focus';

let index = null;
let loadPromise = null;

function buildIndex(tree) {
  return {
    people: new Map(tree.people.map((person) => [person.i, person])),
    families: new Map(tree.families.map((family) => [family.i, family])),
  };
}

const REMEMBERED_FOCUS =
  typeof window !== 'undefined' ? window.localStorage.getItem(LAST_FOCUS_KEY) : null;

/** Fetches data/tree.json once per page load; later calls share the promise. */
export function loadTreeData() {
  if (loadPromise) {
    return loadPromise;
  }
  chartState.status = 'loading';
  loadPromise = fetch('data/tree.json')
    .then((response) => {
      if (!response.ok) {
        throw new Error(`Could not load the family tree (HTTP ${response.status}).`);
      }
      return response.json();
    })
    .then((tree) => {
      chartState.tree = tree;
      index = buildIndex(tree);
      const initial =
        REMEMBERED_FOCUS && index.people.has(REMEMBERED_FOCUS)
          ? REMEMBERED_FOCUS
          : tree.roots.buff || tree.roots.patten;
      chartState.focusId = initial;
      if (initial) {
        chartState.history = [initial];
      }
      chartState.status = 'loaded';
    })
    .catch((error) => {
      chartState.error = error;
      chartState.status = 'error';
      loadPromise = null;
    });
  return loadPromise;
}

/** Replaces the loaded tree. Intended for tests. */
export function seedTreeData(tree) {
  chartState.tree = tree;
  index = buildIndex(tree);
  chartState.error = null;
  chartState.drawerId = null;
  chartState.focusId = tree.roots.buff || tree.roots.patten;
  chartState.history = [chartState.focusId];
  chartState.status = 'loaded';
  loadPromise = Promise.resolve();
}

/** Slim-tree getters and focus management. */
export function useChart() {
  const personOf = (id) => (index ? (index.people.get(id) ?? null) : null);
  const familyOf = (id) => (index ? (index.families.get(id) ?? null) : null);
  const allPeople = () => (index ? [...index.people.values()] : []);
  const allFamilies = () => (index ? [...index.families.values()] : []);
  const peopleMap = () => (index ? index.people : new Map());
  const familiesMap = () => (index ? index.families : new Map());

  /** Recenters the chart on a person and records the breadcrumb trail. */
  function setFocus(personId, { record = true } = {}) {
    if (!index || !index.people.has(personId) || chartState.focusId === personId) {
      return false;
    }
    chartState.focusId = personId;
    if (record) {
      chartState.history = [personId, ...chartState.history.filter((id) => id !== personId)].slice(
        0,
        HISTORY_LIMIT,
      );
    }
    try {
      window.localStorage.setItem(LAST_FOCUS_KEY, personId);
    } catch {
      // Private browsing or storage disabled — remembering is optional.
    }
    return true;
  }

  function openDrawer(personId) {
    if (index && index.people.has(personId)) {
      chartState.drawerId = personId;
    }
  }

  function closeDrawer() {
    chartState.drawerId = null;
  }

  return {
    chartState,
    personOf,
    familyOf,
    allPeople,
    allFamilies,
    peopleMap,
    familiesMap,
    setFocus,
    openDrawer,
    closeDrawer,
  };
}
