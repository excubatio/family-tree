<template>
  <div class="flex h-screen flex-col bg-paper-50 text-ink-900">
    <a
      href="#main-content"
      class="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:rounded-md focus:bg-moss-700 focus:px-4 focus:py-2 focus:text-paper-50"
    >
      Skip to main content
    </a>

    <div aria-live="polite" aria-atomic="true" class="sr-only">
      {{ announcement }}
    </div>

    <header class="border-b border-paper-200 bg-paper-100/70">
      <div
        class="container mx-auto flex max-w-full flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 sm:px-6"
      >
        <router-link
          to="/"
          class="font-serif text-lg font-semibold text-ink-900 hover:text-moss-700 sm:text-xl"
        >
          Buff &amp; Patten Family Archive
        </router-link>
        <HeaderSearch class="order-last w-full sm:order-none sm:w-auto sm:flex-1 sm:max-w-md" />
        <nav
          v-if="treeChips.length"
          aria-label="Family trees"
          class="ml-auto flex items-center gap-2"
        >
          <button
            v-for="chip in treeChips"
            :key="chip.key"
            type="button"
            class="badge border-paper-300 bg-paper-50 text-ink-700 hover:border-moss-600/50 hover:text-moss-700"
            :class="chip.current ? 'border-moss-600/60 bg-moss-100 text-moss-800' : ''"
            :aria-current="chip.current ? 'true' : undefined"
            @click="jumpTree(chip)"
          >
            {{ chip.label }} tree
          </button>
          <button
            type="button"
            class="flex h-9 w-9 items-center justify-center rounded-full border border-paper-300 bg-paper-50 text-base text-ink-700 hover:border-moss-600/50 hover:text-moss-700"
            :aria-label="
              resolvedTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'
            "
            :title="resolvedTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'"
            @click="toggleTheme"
          >
            <span aria-hidden="true">{{ resolvedTheme === 'dark' ? '☀' : '☾' }}</span>
          </button>
        </nav>
      </div>
    </header>

    <Breadcrumbs />

    <main id="main-content" class="relative min-h-0 flex-1">
      <router-view />
    </main>

    <footer class="border-t border-paper-200 bg-paper-100">
      <div class="container mx-auto max-w-5xl space-y-1 px-4 py-4 text-sm text-ink-500 sm:px-6">
        <p v-if="dataState.data">
          Data current as of {{ dataState.data.meta.generated }} ·
          {{ dataState.data.meta.counts.people }} people ·
          {{ dataState.data.meta.counts.sources }} sources ·
          {{ dataState.data.meta.counts.media_available }} photographs &amp; records
        </p>
        <p>
          Living relatives appear as private placeholders. No analytics, no trackers, no third-party
          fonts.
        </p>
      </div>
    </footer>
  </div>
</template>

<script setup>
import { computed, onMounted, watch } from 'vue';
import { useRoute } from 'vue-router';
import Breadcrumbs from '@/components/Breadcrumbs.vue';
import HeaderSearch from '@/components/HeaderSearch.vue';
import { chartState, loadTreeData, useChart } from '@/data/chartStore';
import { loadFamilyData, useFamily } from '@/data/family';
import { useRouteAnnouncer } from '@/composables/useRouteAnnouncer';
import { useTheme } from '@/composables/useTheme';
import { setPageTitle } from '@/lib/title';

const route = useRoute();
const { dataState } = useFamily();
const { setFocus, closeDrawer } = useChart();
const { announcement, announce } = useRouteAnnouncer();
const { resolved: resolvedTheme, init: initTheme, toggle: toggleTheme } = useTheme();

onMounted(() => {
  // Follow the device's light/dark preference by default (useTheme), then
  // load the chart-first payloads: the slim tree renders immediately while
  // the full archive loads in the background for drawer details and profiles.
  initTheme();
  loadTreeData();
  loadFamilyData();
});

const treeChips = computed(() => {
  if (chartState.status !== 'loaded') {
    return [];
  }
  return [
    { key: 'buff', label: 'Buff', root: chartState.tree?.roots?.buff },
    { key: 'patten', label: 'Patten', root: chartState.tree?.roots?.patten },
  ]
    .filter((chip) => Boolean(chip.root))
    .map((chip) => ({ ...chip, current: chartState.focusId?.startsWith(`${chip.key}:`) }));
});

function jumpTree(chip) {
  setFocus(chip.root);
  closeDrawer();
}

watch(
  () => route.fullPath,
  () => {
    // Chart, person, and source views announce something specific from
    // themselves; only the bare not-found route is announced here.
    if (route.name === 'not-found') {
      setPageTitle(route.meta.title);
      announce(`${route.meta.title} page`);
    }
  },
  { immediate: true },
);
</script>
