<template>
  <div
    class="chart-node group absolute flex flex-col items-center text-center"
    :class="nodeClasses"
    :style="{
      left: `${node.x}px`,
      top: `${node.y}px`,
      width: `${node.w}px`,
      height: `${node.h}px`,
    }"
  >
    <!-- Navigate: recenter the chart on this person. -->
    <button
      type="button"
      class="flex h-full w-full flex-col items-center gap-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-moss-600"
      @click="$emit('navigate', node)"
    >
      <template v-if="node.stub">
        <span
          aria-hidden="true"
          class="mt-1 h-7 w-7 rounded-full border border-dashed border-paper-300 bg-paper-100"
        ></span>
        <span class="text-xs text-ink-500">Living</span>
      </template>

      <template v-else>
        <span class="relative">
          <img
            v-if="portrait"
            :src="portrait"
            alt=""
            loading="lazy"
            class="rounded-full border-2 object-cover transition-[filter,transform] duration-200 group-hover:brightness-105"
            :class="[tint.ring, focus ? 'h-[68px] w-[68px]' : 'h-16 w-16']"
          />
          <span
            v-else
            aria-hidden="true"
            class="flex items-center justify-center rounded-full border-2 font-semibold transition-transform duration-200 group-hover:scale-105"
            :class="[tint.initials, focus ? 'h-[68px] w-[68px] text-lg' : 'h-16 w-16 text-base']"
          >
            {{ initials }}
          </span>
          <span
            v-if="focus"
            aria-hidden="true"
            class="pointer-events-none absolute inset-[-6px] rounded-full bg-moss-600/20 blur-md"
          ></span>
        </span>

        <span class="min-w-0">
          <span class="block font-serif text-sm font-semibold leading-tight text-ink-900">
            {{ node.person.n }}
          </span>
          <span v-if="years" class="block text-xs leading-tight text-ink-500">{{ years }}</span>
          <span
            v-if="node.pedigree === 'adopted'"
            class="block text-[11px] font-medium leading-tight text-rust-800"
          >
            Adopted
          </span>
        </span>
      </template>
    </button>

    <!-- Details: open the drawer without navigating. -->
    <button
      type="button"
      class="absolute -top-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full border border-paper-300 bg-paper-50 text-[11px] font-semibold text-ink-500 opacity-0 shadow-card transition-opacity duration-150 hover:text-moss-700 focus-visible:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-moss-600 group-hover:opacity-100"
      :aria-label="`Open details for ${node.stub ? 'Living' : node.person.n}`"
      @click.stop="$emit('details', node)"
    >
      <span aria-hidden="true">i</span>
    </button>

    <!-- Expand: grow or fold this branch in place. -->
    <button
      v-if="expandable"
      type="button"
      class="absolute -bottom-2.5 left-1/2 z-10 flex h-7 min-w-7 -translate-x-1/2 items-center justify-center rounded-full border px-1.5 text-xs font-semibold shadow-card focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-moss-600"
      :class="
        nodeExpanded
          ? 'border-moss-600 bg-moss-100 text-moss-800 hover:border-moss-700'
          : 'border-moss-600/70 bg-moss-600 text-paper-50 hover:bg-moss-700'
      "
      :aria-label="expandLabel"
      :aria-expanded="nodeExpanded ? 'true' : 'false'"
      @click.stop="$emit('toggle', node)"
    >
      <span aria-hidden="true">{{ nodeExpanded ? '−' : `+${node.childCount}` }}</span>
    </button>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import { portraitOf } from '@/data/portraits';

const props = defineProps({
  /** A node from buildChartLayout: { id, person, x, y, w, h, kind, depth, stub, pedigree, childCount }. */
  node: {
    type: Object,
    required: true,
  },
  /** Whether this is the focus person (larger circle, warm glow). */
  focus: {
    type: Boolean,
    default: false,
  },
  /** Whether this branch is currently expanded (children visible). */
  nodeExpanded: {
    type: Boolean,
    default: false,
  },
});

defineEmits(['navigate', 'details', 'toggle']);

const portrait = computed(() => portraitOf(props.node.id));

const initials = computed(() => {
  const words = (props.node.person.n || '').split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return '?';
  }
  if (words.length === 1) {
    return words[0].slice(0, 2).toUpperCase();
  }
  return (words[0][0] + words[words.length - 1][0]).toUpperCase();
});

const years = computed(() => {
  const { y, d } = props.node.person;
  if (y && d) {
    return `${y} – ${d}`;
  }
  if (y) {
    return `b. ${y}`;
  }
  if (d) {
    return `d. ${d}`;
  }
  return null;
});

/** Chips only make sense below the focus (and on the focus itself). */
const expandable = computed(
  () =>
    (props.node.kind === 'focus' || props.node.kind === 'descendant') &&
    (props.node.childCount ?? 0) > 0,
);

const expandLabel = computed(() => {
  const count = props.node.childCount;
  const children = count === 1 ? '1 child' : `${count} children`;
  return props.nodeExpanded
    ? `Collapse children of ${props.node.person.n}`
    : `Expand ${children} of ${props.node.person.n}`;
});

/** Soft generation tints: sage/gold cycle upward, moss at focus, rust below. */
const DEPTH_TINTS = {
  0: {
    ring: 'border-moss-600/60 ring-2 ring-moss-600/20',
    initials: 'border-moss-200 bg-moss-100 text-moss-800',
  },
  '-1': {
    ring: 'border-sage-800/50 ring-2 ring-sage-800/15',
    initials: 'border-sage-200 bg-sage-100 text-sage-800',
  },
  '-2': {
    ring: 'border-gold-800/50 ring-2 ring-gold-800/15',
    initials: 'border-gold-200 bg-gold-100 text-gold-800',
  },
  '-3': {
    ring: 'border-sage-800/50 ring-2 ring-sage-800/15',
    initials: 'border-sage-200 bg-sage-100 text-sage-800',
  },
  '-4': {
    ring: 'border-gold-800/50 ring-2 ring-gold-800/15',
    initials: 'border-gold-200 bg-gold-100 text-gold-800',
  },
};

const tint = computed(() => {
  if (props.node.depth > 0) {
    return {
      ring: 'border-rust-700/50 ring-2 ring-rust-700/15',
      initials: 'border-rust-100 bg-rust-100 text-rust-800',
    };
  }
  return DEPTH_TINTS[props.node.depth] ?? DEPTH_TINTS[0];
});

const nodeClasses = computed(() => {
  if (props.node.stub) {
    return 'opacity-80 hover:opacity-100';
  }
  return 'hover:z-10';
});
</script>

<style>
.chart-node {
  transition:
    transform 240ms cubic-bezier(0.34, 1.56, 0.64, 1),
    opacity 200ms ease;
  animation: chart-node-in 220ms ease both;
}

.chart-node:hover {
  transform: translateY(-4px);
}

@keyframes chart-node-in {
  from {
    opacity: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .chart-node,
  .chart-node:hover {
    transition: none;
    transform: none;
    animation: none;
  }
}
</style>
