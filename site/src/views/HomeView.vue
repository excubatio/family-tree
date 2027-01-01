<template>
  <div class="space-y-12">
    <section class="space-y-4 py-4">
      <h1 class="font-serif text-3xl sm:text-4xl">Every fact, with its source.</h1>
      <p class="max-w-2xl text-ink-700 sm:text-lg">
        A family archive for the Buff and Patten lines — {{ counts.people }} people, built from
        verified records. Browse the tree, open a person's page, follow a life in order, and see
        where every fact came from. Living relatives are kept private.
      </p>
    </section>

    <section aria-labelledby="search-heading" class="card p-5 sm:p-6">
      <h2 id="search-heading" class="font-serif text-2xl">Find someone</h2>
      <p class="mt-1 text-sm text-ink-500">Search names, including maiden and married names.</p>
      <div class="mt-4">
        <SearchBox v-model="query" :tree="tree" @update:tree="tree = $event" />
      </div>
      <p aria-live="polite" class="mt-4 text-sm text-ink-500">{{ resultsStatus }}</p>
      <ul v-if="results.length" class="mt-4 grid gap-3 sm:grid-cols-2">
        <li v-for="person in results" :key="person.id">
          <PersonCard :person="person" show-tree />
        </li>
      </ul>
    </section>

    <section aria-labelledby="trees-heading">
      <h2 id="trees-heading" class="font-serif text-2xl">Two family trees</h2>
      <p class="mt-1 max-w-2xl text-ink-700">
        The archive holds the Buff and Patten lines as separate trees. They connect through living
        relatives, whose details stay private, so you can jump between them from anywhere in the
        site.
      </p>
      <div class="mt-4 grid gap-4 sm:grid-cols-2">
        <article v-for="treeCard in treeCards" :key="treeCard.key" class="card p-5">
          <h3 class="font-serif text-xl">{{ treeCard.label }} family</h3>
          <p class="mt-1 text-sm text-ink-700">
            {{ treeCard.publishedPeople }} people
            <template v-if="treeCard.root"
              >· {{ treeCard.descendants }} descendants from
              {{ displayName(treeCard.root) }}</template
            >
          </p>
          <router-link
            :to="treeCard.to"
            class="mt-4 inline-flex rounded-md border border-moss-600 px-4 py-2 font-medium text-moss-800 hover:bg-moss-100"
          >
            Browse the {{ treeCard.label }} tree
          </router-link>
        </article>
      </div>
    </section>

    <section aria-labelledby="about-heading" class="card p-5 text-sm text-ink-700">
      <h2 id="about-heading" class="font-serif text-lg">About this archive</h2>
      <p class="mt-1">
        Only deceased family members are published. Living relatives appear as private placeholders
        that keep their place in the tree without any details. Every fact that has a source shows
        it, and uncertainty — approximate dates, conflicting records, unverified claims — is labeled
        honestly.
      </p>
    </section>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue';
import PersonCard from '@/components/PersonCard.vue';
import SearchBox from '@/components/SearchBox.vue';
import { useFamily } from '@/data/family';
import { displayName } from '@/lib/privacy';
import { searchPeople } from '@/lib/search';
import { descendantCount, findTreeRoot } from '@/lib/tree';

const query = ref('');
const tree = ref('all');

const { dataState, allPeople, getPerson, getFamily, peopleOfTree } = useFamily();

const counts = computed(() => (dataState.data ? dataState.data.meta.counts : {}));

const results = computed(() => searchPeople(allPeople(), query.value, tree.value));

const resultsStatus = computed(() => {
  if (!query.value.trim()) {
    return 'Type a name to search.';
  }
  const count = results.value.length;
  if (count === 0) {
    return `No matches for “${query.value.trim()}”.`;
  }
  return `${count} ${count === 1 ? 'person' : 'people'} found.`;
});

const treeCards = computed(() =>
  ['buff', 'patten'].map((key) => {
    const label = key === 'buff' ? 'Buff' : 'Patten';
    const treePeople = peopleOfTree(key);
    const root = findTreeRoot(treePeople, getPerson, getFamily);
    return {
      key,
      label,
      root,
      publishedPeople: treePeople.filter((person) => !person.living_placeholder).length,
      descendants: root ? descendantCount(root, getPerson, getFamily) : 0,
      to: root ? `/tree/${root.id}?mode=descendants` : '/',
    };
  }),
);
</script>
