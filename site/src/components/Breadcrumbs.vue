<template>
  <nav
    v-if="crumbs.length > 1"
    aria-label="Where you've been"
    class="border-b border-paper-200 bg-paper-100/70"
  >
    <ol
      class="container mx-auto flex max-w-full items-center gap-1.5 overflow-x-auto px-4 py-1.5 sm:px-6"
    >
      <li
        v-for="(crumb, index) in crumbs"
        :key="crumb.id"
        class="flex shrink-0 items-center gap-1.5"
      >
        <button
          type="button"
          class="badge max-w-[11rem] truncate border-paper-300 bg-paper-50 text-ink-700 hover:border-moss-600/50 hover:text-moss-700"
          :class="index === 0 ? 'border-moss-600/60 bg-moss-100 text-moss-800' : ''"
          :aria-current="index === 0 ? 'true' : undefined"
          @click="jump(crumb.id)"
        >
          {{ crumb.name }}
        </button>
        <span v-if="index < crumbs.length - 1" aria-hidden="true" class="text-ink-500">→</span>
      </li>
    </ol>
  </nav>
</template>

<script setup>
import { computed } from 'vue';
import { useChart } from '@/data/chartStore';

const { chartState, personOf, setFocus, closeDrawer } = useChart();

const crumbs = computed(() =>
  chartState.history
    .map((id) => ({ id, name: personOf(id)?.n ?? 'Unknown' }))
    .filter((crumb) => crumb.name !== 'Unknown' || chartState.history.length === 1),
);

function jump(id) {
  setFocus(id);
  closeDrawer();
}
</script>
