<template>
  <div class="relative h-full w-full overflow-hidden bg-paper-50">
    <div
      v-if="chartState.status === 'error'"
      role="alert"
      class="absolute inset-0 z-10 flex items-center justify-center p-6"
    >
      <div class="card max-w-md p-6">
        <h1 class="font-serif text-2xl">The family tree could not be opened</h1>
        <p class="mt-2 text-ink-700">{{ chartState.error?.message }}</p>
        <button
          type="button"
          class="mt-4 rounded-md border border-moss-600 px-4 py-2 font-medium text-moss-800 hover:bg-moss-100"
          @click="reload"
        >
          Try again
        </button>
      </div>
    </div>

    <div
      v-else-if="chartState.status !== 'loaded'"
      class="absolute inset-0 flex flex-col items-center justify-center gap-2 p-6 text-center"
    >
      <p class="font-serif text-2xl text-ink-900">Opening the family tree…</p>
      <p class="text-ink-500">Loading people and photographs.</p>
    </div>

    <template v-else>
      <div
        ref="wrapEl"
        tabindex="0"
        role="application"
        :aria-label="`Family tree chart centered on ${focusName}. Drag to pan, scroll or pinch to zoom, arrow keys to move.`"
        class="chart-wash h-full w-full touch-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-moss-600"
      >
        <div
          class="absolute top-0 left-0 origin-top-left will-change-transform"
          :style="layerStyle"
        >
          <svg
            class="pointer-events-none absolute top-0 left-0"
            :width="layout.bounds.width"
            :height="layout.bounds.height"
            aria-hidden="true"
          >
            <rect
              v-for="(band, index) in layout.bands"
              :key="`band-${index}`"
              :x="band.x"
              :y="band.y"
              :width="band.width"
              :height="band.height"
              rx="28"
              :class="bandClass(band.depth)"
              opacity="0.45"
            />
            <path
              v-for="(edge, index) in layout.edges"
              :key="`edge-${index}`"
              :d="edge.d"
              :class="['stroke-2 fill-none', edgeClass(edge.kind)]"
            />
          </svg>
          <ChartNode
            v-for="node in layout.nodes"
            :key="`${chartState.focusId}:${node.id}`"
            :node="node"
            :focus="node.id === chartState.focusId"
            :node-expanded="chartState.expanded.has(node.id)"
            @navigate="onNodeNavigate"
            @details="onNodeDetails"
            @toggle="onNodeToggle"
          />
        </div>
      </div>

      <div class="absolute right-4 bottom-4 z-10 flex flex-col gap-2">
        <button
          v-for="control in zoomControls"
          :key="control.label"
          type="button"
          class="flex h-11 w-11 items-center justify-center rounded-full border border-paper-300 bg-paper-50 text-xl font-medium text-ink-700 shadow-card hover:border-moss-600/50 hover:text-moss-700"
          :aria-label="control.label"
          @click="control.run"
        >
          {{ control.symbol }}
        </button>
      </div>

      <Transition name="drawer">
        <PersonDrawer
          v-if="chartState.drawerId"
          :person-id="chartState.drawerId"
          @close="closeDrawer"
          @select="onDrawerSelect"
        />
      </Transition>
    </template>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { select } from 'd3-selection';
import { zoom as d3zoom, zoomIdentity } from 'd3-zoom';
import { easeBackOut } from 'd3-ease';
import 'd3-transition';
import ChartNode from '@/components/ChartNode.vue';
import PersonDrawer from '@/components/PersonDrawer.vue';
import { chartState, useChart } from '@/data/chartStore';
import { buildChartLayout, centerTransform } from '@/lib/chartLayout';
import { useRouteAnnouncer } from '@/composables/useRouteAnnouncer';
import { setPageTitle } from '@/lib/title';

const route = useRoute();
const router = useRouter();
const { personOf, peopleMap, familiesMap, setFocus, toggleExpansion, openDrawer, closeDrawer } =
  useChart();
const { announce } = useRouteAnnouncer();

const wrapEl = ref(null);
const viewport = reactive({ w: 0, h: 0 });
const transform = reactive({ x: 0, y: 0, k: 1 });

let selection = null;
let zoomBehavior = null;
let zoomEl = null;
let suppressClick = false;
let resizeObserver = null;
let centeredFor = null;
let nextK = null;

const layout = computed(() =>
  chartState.status === 'loaded'
    ? buildChartLayout(
        chartState.focusId,
        { people: peopleMap(), families: familiesMap() },
        { expanded: chartState.expanded },
      )
    : null,
);

const focusName = computed(() => personOf(chartState.focusId)?.n ?? '');

const layerStyle = computed(() => ({
  transform: `translate(${transform.x}px, ${transform.y}px) scale(${transform.k})`,
}));

const zoomControls = [
  { symbol: '+', label: 'Zoom in', run: () => zoomBy(1.3) },
  { symbol: '−', label: 'Zoom out', run: () => zoomBy(1 / 1.3) },
  { symbol: '⌂', label: 'Recenter on the focus person', run: () => recenter() },
];

function edgeClass(kind) {
  if (kind === 'adopted') {
    return 'chart-edge-adopted [stroke-dasharray:6_5]';
  }
  return 'chart-edge';
}

/** Soft generation wash behind each row: sage/gold upward, moss at focus, rust below. */
function bandClass(depth) {
  if (depth === 0) {
    return 'fill-moss-100';
  }
  if (depth === -1 || depth === -3) {
    return 'fill-sage-100';
  }
  if (depth === -2 || depth === -4) {
    return 'fill-gold-100';
  }
  return 'fill-rust-100';
}

function reducedMotion() {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

function measure() {
  if (!wrapEl.value) {
    return;
  }
  viewport.w = wrapEl.value.clientWidth;
  viewport.h = wrapEl.value.clientHeight;
}

function focusNode() {
  return layout.value?.nodes.find((node) => node.id === chartState.focusId) ?? null;
}

function targetTransform(k) {
  const node = focusNode() ?? { cx: 0, cy: 0 };
  return centerTransform(node, viewport.w || 800, viewport.h || 600, k);
}

function initialScale() {
  // Fit the focus structure (four ancestor generations wide) into view.
  return Math.min(0.85, Math.max(0.42, (viewport.w || 800) / 1900));
}

function applyTransform(target) {
  transform.x = target.x;
  transform.y = target.y;
  transform.k = target.k;
  if (selection) {
    selection.call(
      zoomBehavior.transform,
      zoomIdentity.translate(target.x, target.y).scale(target.k),
    );
  }
}

function centerInstant() {
  applyTransform(targetTransform(initialScale()));
  centeredFor = chartState.focusId;
}

function recenter(kTarget = transform.k) {
  const target = targetTransform(kTarget);
  if (!selection) {
    applyTransform(target);
    return;
  }
  selection
    .transition()
    .duration(reducedMotion() ? 0 : 720)
    .ease(easeBackOut)
    .call(zoomBehavior.transform, zoomIdentity.translate(target.x, target.y).scale(target.k));
  centeredFor = chartState.focusId;
}

function zoomBy(factor) {
  if (selection) {
    selection
      .transition()
      .duration(reducedMotion() ? 0 : 180)
      .call(zoomBehavior.scaleBy, factor);
  }
}

function panBy(dx, dy) {
  if (selection) {
    selection.call(zoomBehavior.translateBy, dx, dy);
  }
}

function onKeydown(event) {
  const step = 120;
  const moves = {
    ArrowLeft: [step, 0],
    ArrowRight: [-step, 0],
    ArrowUp: [0, step],
    ArrowDown: [0, -step],
  };
  const move = moves[event.key];
  if (!move) {
    return;
  }
  event.preventDefault();
  panBy(move[0], move[1]);
}

function onNodeNavigate(payload) {
  if (suppressClick) {
    return;
  }
  const id = typeof payload === 'string' ? payload : payload?.id;
  if (!id || !personOf(id)) {
    return;
  }
  if (id === chartState.focusId) {
    // Tapping the person already in focus shows their details.
    openDrawer(id);
    return;
  }
  // Tapping anyone else is pure navigation: recenter, no drawer (issue #25).
  nextK = Math.max(transform.k, 0.9);
  setFocus(id);
}

function onNodeDetails(payload) {
  if (suppressClick) {
    return;
  }
  const id = typeof payload === 'string' ? payload : payload?.id;
  if (id && personOf(id)) {
    openDrawer(id);
  }
}

function onNodeToggle(payload) {
  const id = typeof payload === 'string' ? payload : payload?.id;
  if (id) {
    toggleExpansion(id);
  }
}

function onDrawerSelect(personId) {
  // Family rows inside the drawer navigate and keep the drawer open.
  if (personId && personId !== chartState.focusId) {
    nextK = Math.max(transform.k, 0.9);
    setFocus(personId);
  }
  openDrawer(personId);
}

function announceFocus() {
  const name = focusName.value;
  setPageTitle(name && name !== 'Living' ? `${name} — family tree` : 'Family tree');
  announce(name && name !== 'Living' ? `${name}, family tree` : 'Family tree');
}

function syncRoute() {
  if (route.query.focus !== chartState.focusId) {
    router.replace({ query: { ...route.query, focus: chartState.focusId } });
  }
}

function applyInitialFocus() {
  const wanted = typeof route.query.focus === 'string' ? route.query.focus : null;
  if (wanted && personOf(wanted)) {
    setFocus(wanted);
    openDrawer(wanted);
  }
  measure();
  centerInstant();
  announceFocus();
}

function reload() {
  window.location.reload();
}

/**
 * Attaches d3-zoom and the canvas listeners. Called both from onMounted and
 * from the wrapEl watcher, because the canvas lives inside a v-else that
 * renders only after data/tree.json resolves — at first mount the element
 * may not exist yet, and attaching to nothing silently killed pan, zoom,
 * pinch, keyboard, and the zoom buttons.
 */
function attachZoom(el) {
  if (selection || !el) {
    return;
  }
  zoomBehavior = d3zoom()
    .scaleExtent([0.3, 2.5])
    .on('start', () => {
      suppressClick = false;
    })
    .on('zoom', (event) => {
      if (['mousemove', 'touchmove', 'pointermove'].includes(event.sourceEvent?.type)) {
        suppressClick = true;
      }
      transform.x = event.transform.x;
      transform.y = event.transform.y;
      transform.k = event.transform.k;
    });
  zoomEl = el;
  selection = select(el);
  selection.call(zoomBehavior).on('dblclick.zoom', null);
  el.addEventListener('keydown', onKeydown);
  measure();
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(measure);
    resizeObserver.observe(el);
  }
  window.addEventListener('resize', measure);
  if (chartState.status === 'loaded') {
    applyInitialFocus();
  }
}

onMounted(() => {
  attachZoom(wrapEl.value);
});

watch(wrapEl, (el) => {
  attachZoom(el);
});

watch(
  () => chartState.status,
  (status) => {
    if (status === 'loaded') {
      nextTick(applyInitialFocus);
    }
  },
);

watch(
  () => chartState.focusId,
  () => {
    if (chartState.focusId === centeredFor) {
      return;
    }
    if (centeredFor === null) {
      centerInstant();
    } else {
      nextTick(() => {
        const k = nextK ?? transform.k;
        nextK = null;
        recenter(k);
      });
    }
    announceFocus();
    syncRoute();
  },
);

watch(
  () => route.query.focus,
  (focus) => {
    if (typeof focus === 'string' && focus !== chartState.focusId && personOf(focus)) {
      setFocus(focus);
      openDrawer(focus);
    }
  },
);

onBeforeUnmount(() => {
  if (selection) {
    selection.on('.zoom', null);
  }
  zoomEl?.removeEventListener('keydown', onKeydown);
  resizeObserver?.disconnect();
  window.removeEventListener('resize', measure);
  closeDrawer();
});
</script>

<style>
.drawer-enter-active {
  transition: transform 340ms cubic-bezier(0.32, 0.72, 0.25, 1.15);
}

.drawer-leave-active {
  transition: transform 200ms ease-in;
}

.drawer-enter-from,
.drawer-leave-to {
  transform: translateY(100%);
}

@media (min-width: 768px) {
  .drawer-enter-from,
  .drawer-leave-to {
    transform: translateX(100%);
  }
}

@media (prefers-reduced-motion: reduce) {
  .drawer-enter-active,
  .drawer-leave-active {
    transition: none;
  }
}
</style>
