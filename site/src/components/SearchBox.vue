<template>
  <div class="space-y-3">
    <label :for="inputId" class="block space-y-1">
      <span class="block text-sm font-medium text-ink-700">Search people</span>
      <input
        :id="inputId"
        v-model="query"
        type="search"
        name="search"
        autocomplete="off"
        placeholder="Name, maiden name, or nickname"
        class="w-full rounded-md border border-paper-300 bg-paper-50 px-4 py-2.5 text-ink-900 placeholder:text-ink-500/70 hover:border-moss-600/40"
      />
    </label>

    <div role="group" aria-label="Filter by family tree" class="flex flex-wrap items-center gap-2">
      <button
        v-for="option in treeOptions"
        :key="option.value"
        type="button"
        class="badge border-paper-300 bg-paper-50 text-ink-700 hover:border-moss-600/50 hover:text-moss-700"
        :class="tree === option.value ? 'border-moss-600/60 bg-moss-100 text-moss-800' : ''"
        :aria-pressed="tree === option.value"
        @click="selectTree(option.value)"
      >
        {{ option.label }}
      </button>
    </div>
  </div>
</template>

<script setup>
import { computed, useId } from 'vue';

const props = defineProps({
  modelValue: {
    type: String,
    default: '',
  },
  tree: {
    type: String,
    default: 'all',
  },
});

const emit = defineEmits(['update:modelValue', 'update:tree']);

const inputId = useId();

const query = computed({
  get: () => props.modelValue,
  set: (value) => emit('update:modelValue', value),
});

const treeOptions = [
  { value: 'all', label: 'All trees' },
  { value: 'buff', label: 'Buff' },
  { value: 'patten', label: 'Patten' },
];

function selectTree(value) {
  emit('update:tree', value);
}
</script>
