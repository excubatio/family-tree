<template>
  <button
    type="button"
    class="absolute flex items-center gap-3 overflow-hidden rounded-lg border text-left shadow-card transition-transform duration-150 hover:-translate-y-0.5 focus-visible:-translate-y-0.5"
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
      <span class="w-full px-3 text-center text-sm text-ink-500">Living</span>
    </template>

    <template v-else>
      <img
        v-if="portrait"
        :src="portrait"
        alt=""
        loading="lazy"
        class="h-12 w-12 shrink-0 rounded-full border border-paper-300 bg-paper-200 object-cover"
      />
      <span
        v-else
        aria-hidden="true"
        class="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border text-base font-semibold"
        :class="initialsClasses"
      >
        {{ initials }}
      </span>

      <span class="min-w-0">
        <span class="block truncate font-medium leading-tight text-ink-900">{{
          node.person.n
        }}</span>
        <span v-if="years" class="block text-xs text-ink-500">{{ years }}</span>
        <span
          v-if="node.pedigree === 'adopted'"
          class="block text-[11px] font-medium text-rust-800"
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
  /** A node from buildChartLayout: { id, person, x, y, w, h, kind, stub, pedigree }. */
  node: {
    type: Object,
    required: true,
  },
  /** Whether this is the focus person (used for emphasis only). */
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

const INITIAL_COLORS = [
  'border-moss-200 bg-moss-100 text-moss-800',
  'border-gold-200 bg-gold-100 text-gold-800',
  'border-sage-200 bg-sage-100 text-sage-800',
  'border-rust-100 bg-rust-100 text-rust-800',
];

const initialsClasses = computed(() => {
  let hash = 0;
  for (const char of props.node.id) {
    hash = (hash * 31 + char.charCodeAt(0)) % 997;
  }
  return INITIAL_COLORS[hash % INITIAL_COLORS.length];
});

const nodeClasses = computed(() => {
  if (props.node.stub) {
    return 'cursor-pointer border-paper-300 border-dashed bg-paper-100/70';
  }
  if (props.focus) {
    return 'border-moss-600 bg-paper-100 ring-2 ring-moss-600/25';
  }
  return 'border-paper-300 bg-paper-100 hover:border-moss-600/50';
});
</script>
