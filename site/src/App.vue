<template>
  <div class="min-h-screen flex flex-col bg-paper-50 text-ink-900">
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
        class="container mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-4 sm:px-6"
      >
        <router-link
          to="/"
          class="font-serif text-xl font-semibold text-ink-900 hover:text-moss-700 sm:text-2xl"
        >
          Buff &amp; Patten Family Archive
        </router-link>
        <nav
          v-if="treeLinks.length"
          aria-label="Family trees"
          class="ml-auto flex items-center gap-2"
        >
          <router-link
            v-for="tree in treeLinks"
            :key="tree.key"
            :to="tree.to"
            class="badge border-paper-300 bg-paper-50 text-ink-700 hover:border-moss-600/50 hover:text-moss-700"
            :class="isCurrentTree(tree.key) ? 'border-moss-600/60 bg-moss-100 text-moss-800' : ''"
            :aria-current="isCurrentTree(tree.key) ? 'page' : undefined"
          >
            {{ tree.label }} tree
          </router-link>
        </nav>
      </div>
    </header>

    <main id="main-content" class="container mx-auto max-w-5xl flex-grow px-4 py-8 sm:px-6">
      <div
        v-if="dataState.status === 'idle' || dataState.status === 'loading'"
        class="py-16 text-center"
      >
        <p class="font-serif text-2xl text-ink-900">Opening the family archive…</p>
        <p class="mt-2 text-ink-500">Loading people, sources, and photographs.</p>
      </div>

      <div
        v-else-if="dataState.status === 'error'"
        role="alert"
        class="card border-rust-700/30 p-6"
      >
        <h1 class="font-serif text-2xl">The archive could not be opened</h1>
        <p class="mt-2 text-ink-700">
          {{ dataState.error?.message || 'Something went wrong loading the family data.' }}
        </p>
        <button
          type="button"
          class="mt-4 rounded-md border border-moss-600 px-4 py-2 font-medium text-moss-800 hover:bg-moss-100"
          @click="reload"
        >
          Try again
        </button>
      </div>

      <router-view v-else />
    </main>

    <footer class="mt-12 border-t border-paper-200 bg-paper-100">
      <div class="container mx-auto max-w-5xl space-y-1 px-4 py-6 text-sm text-ink-500 sm:px-6">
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
import { loadFamilyData, useFamily } from '@/data/family';
import { findTreeRoot } from '@/lib/tree';
import { useRouteAnnouncer } from '@/composables/useRouteAnnouncer';
import { setPageTitle } from '@/lib/title';

const route = useRoute();
const { dataState, getPerson, getFamily, peopleOfTree } = useFamily();
const { announcement, announce } = useRouteAnnouncer();

onMounted(() => {
  loadFamilyData();
});

const treeLinks = computed(() => {
  if (dataState.status !== 'loaded') {
    return [];
  }
  return [
    { key: 'buff', label: 'Buff' },
    { key: 'patten', label: 'Patten' },
  ].map((tree) => {
    const root = findTreeRoot(peopleOfTree(tree.key), getPerson, getFamily);
    return {
      ...tree,
      root,
      to: root ? `/tree/${root.id}?mode=descendants` : '/',
    };
  });
});

function isCurrentTree(key) {
  const id = route.params.id;
  return typeof id === 'string' && id.startsWith(`${key}:`);
}

function reload() {
  window.location.reload();
}

watch(
  () => route.fullPath,
  () => {
    setPageTitle(route.meta.title);
    // Param routes (person, tree, source) announce something specific from
    // their view; everything else announces the generic route title here.
    if (!route.params.id) {
      announce(`${route.meta.title} page`);
    }
  },
  { immediate: true },
);
</script>
