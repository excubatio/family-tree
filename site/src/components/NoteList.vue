<template>
  <ul v-if="notes.length" :class="['space-y-3', compact ? 'text-sm' : '']">
    <li v-for="(note, index) in notes" :key="index" class="flex flex-col gap-1">
      <span v-if="badgeFor(note.kind)" :class="['badge', badgeFor(note.kind)]">
        {{ labelFor(note.kind) }}
      </span>
      <p class="text-ink-700">{{ note.text }}</p>
    </li>
  </ul>
</template>

<script setup>
/**
 * Person, family, and source notes. Uncertainty is labeled in words —
 * conflict, unverified, flagged — never by color alone (AGENTS.md).
 */
defineProps({
  notes: {
    type: Array,
    required: true,
  },
  compact: {
    type: Boolean,
    default: false,
  },
});

const KIND_LABELS = {
  conflict: { label: 'Conflict', classes: 'border-rust-700/30 bg-rust-100 text-rust-800' },
  unverified: { label: 'Unverified', classes: 'border-gold-200 bg-gold-100 text-gold-800' },
  flagged: { label: 'Flagged', classes: 'border-rust-700/30 bg-rust-100 text-rust-800' },
  verification: { label: 'Verified', classes: 'border-moss-200 bg-moss-100 text-moss-800' },
};

function badgeFor(kind) {
  return KIND_LABELS[kind]?.classes || null;
}

function labelFor(kind) {
  return KIND_LABELS[kind]?.label || kind;
}
</script>
