<template>
  <button
    type="button"
    class="chart-node group absolute flex flex-col items-center gap-1 text-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-moss-600"
    :class="nodeClasses"
    :style="{
      left: `${node.x}px`,
      top: `${node.y}px`,
      width: `${node.w}px`,
      height: `${node.h}px`,
    }"
    @click="$emit('select', node)"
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
</template>

<script setup>
import { computed } from 'vue';
import { portraitOf } from '@/data/portraits';

const props = defineProps({
  /** A node from buildChartLayout: { id, person, x, y, w, h, kind, depth, stub, pedigree }. */
  node: {
    type: Object,
    required: true,
  },
  /** Whether this is the focus person (larger circle, warm glow). */
  focus: {
    type: Boolean,
    default: false,
  },
});

defineEmits(['select']);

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
  1: {
    ring: 'border-rust-700/50 ring-2 ring-rust-700/15',
    initials: 'border-rust-100 bg-rust-100 text-rust-800',
  },
  2: {
    ring: 'border-rust-700/50 ring-2 ring-rust-700/15',
    initials: 'border-rust-100 bg-rust-100 text-rust-800',
  },
};

const tint = computed(() => DEPTH_TINTS[props.node.depth] ?? DEPTH_TINTS[0]);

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
}

.chart-node:hover {
  transform: translateY(-4px);
}

@media (prefers-reduced-motion: reduce) {
  .chart-node,
  .chart-node:hover {
    transition: none;
    transform: none;
  }
}
</style>
