<template>
  <div class="h-full overflow-y-auto">
    <div class="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div v-if="dataState.status !== 'loaded'" class="py-16 text-center">
        <p class="font-serif text-2xl text-ink-900">Opening the source…</p>
      </div>

      <div v-else-if="!source" class="card p-6">
        <h1 class="font-serif text-2xl">Source not found</h1>
        <p class="mt-2 text-ink-700">No source with that id is in the archive.</p>
        <router-link
          to="/"
          class="mt-4 inline-block text-moss-700 underline decoration-moss-600/40 underline-offset-2 hover:decoration-moss-600"
        >
          Back to the family tree
        </router-link>
      </div>

      <article v-else class="space-y-8">
        <header class="space-y-3">
          <p class="text-sm text-ink-500">{{ treeLabel }} tree · Source</p>
          <h1 class="font-serif text-3xl">{{ source.title || 'Untitled source' }}</h1>
          <dl class="mt-2 grid gap-x-6 gap-y-2 text-ink-700 sm:grid-cols-2">
            <div v-if="source.author">
              <dt class="text-sm font-medium text-ink-500">Author</dt>
              <dd>{{ source.author }}</dd>
            </div>
            <div v-if="source.publication">
              <dt class="text-sm font-medium text-ink-500">Publication</dt>
              <dd>{{ source.publication }}</dd>
            </div>
            <div v-if="repositories.length">
              <dt class="text-sm font-medium text-ink-500">Repositories</dt>
              <dd>{{ repositories.join(', ') }}</dd>
            </div>
          </dl>
        </header>

        <section v-if="source.text" aria-labelledby="about-heading">
          <h2 id="about-heading" class="font-serif text-2xl">About this source</h2>
          <p class="mt-3 whitespace-pre-line text-ink-700">{{ source.text }}</p>
        </section>

        <section v-if="source.notes.length" aria-labelledby="notes-heading">
          <h2 id="notes-heading" class="font-serif text-2xl">Notes</h2>
          <NoteList :notes="source.notes" class="mt-3" />
        </section>

        <section aria-labelledby="supports-heading">
          <h2 id="supports-heading" class="font-serif text-2xl">Supports</h2>
          <p class="mt-1 text-sm text-ink-500">The people and families that cite this source.</p>

          <h3
            v-if="supportedPeople.length"
            class="mt-4 text-sm font-semibold uppercase tracking-wide text-ink-500"
          >
            People
          </h3>
          <ul v-if="supportedPeople.length" class="mt-2 grid gap-3 sm:grid-cols-2">
            <li v-for="person in supportedPeople" :key="person.id">
              <PersonCard :person="person" show-tree />
            </li>
          </ul>

          <h3
            v-if="supportedFamilies.length"
            class="mt-6 text-sm font-semibold uppercase tracking-wide text-ink-500"
          >
            Families
          </h3>
          <ul v-if="supportedFamilies.length" class="mt-2 space-y-2">
            <li v-for="family in supportedFamilies" :key="family.id">
              <router-link
                :to="familyTo(family)"
                class="text-moss-700 underline decoration-moss-600/40 underline-offset-2 hover:decoration-moss-600"
              >
                Family of {{ familyLabel(family) }}
              </router-link>
            </li>
          </ul>

          <p v-if="!supportedPeople.length && !supportedFamilies.length" class="mt-4 text-ink-500">
            Nothing in the archive cites this source yet.
          </p>
        </section>
      </article>
    </div>
  </div>
</template>

<script setup>
import { computed, watch } from 'vue';
import { useRoute } from 'vue-router';
import NoteList from '@/components/NoteList.vue';
import PersonCard from '@/components/PersonCard.vue';
import { useFamily } from '@/data/family';
import { displayName } from '@/lib/privacy';
import { useRouteAnnouncer } from '@/composables/useRouteAnnouncer';
import { setPageTitle } from '@/lib/title';

const route = useRoute();
const { dataState, getSource, getPerson, getFamily, getRepository } = useFamily();
const { announce } = useRouteAnnouncer();

const source = computed(() => getSource(route.params.id));

const treeLabel = computed(() => (source.value?.tree === 'buff' ? 'Buff' : 'Patten'));

const repositories = computed(() =>
  (source.value?.repository_ids || []).map((id) => getRepository(id)?.name).filter(Boolean),
);

const supportedPeople = computed(() =>
  (source.value?.supports || []).map((id) => getPerson(id)).filter(Boolean),
);

const supportedFamilies = computed(() =>
  (source.value?.supports || []).map((id) => getFamily(id)).filter(Boolean),
);

function familyLabel(family) {
  const names = [family.husband, family.wife].map((id) => {
    const person = id ? getPerson(id) : null;
    return person ? displayName(person) : null;
  });
  return names.filter(Boolean).join(' & ') || 'unknown parents';
}

function familyTo(family) {
  const anchor = family.husband || family.wife;
  return anchor ? { path: '/', query: { focus: anchor } } : '/';
}

watch(
  source,
  (current) => {
    if (!current) {
      setPageTitle('Source not found');
      announce('Source not found');
      return;
    }
    const title = current.title || 'Untitled source';
    setPageTitle(title);
    announce(`Source: ${title}`);
  },
  { immediate: true },
);
</script>
