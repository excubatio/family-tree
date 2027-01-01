<template>
  <div class="relative w-full max-w-xl">
    <label for="header-search" class="block">
      <span class="sr-only">Search people</span>
      <input
        id="header-search"
        ref="inputEl"
        v-model="query"
        type="search"
        autocomplete="off"
        placeholder="Search people…"
        class="w-full rounded-full border border-paper-300 bg-paper-50 px-4 py-1.5 text-ink-900 placeholder:text-ink-500/70 hover:border-moss-600/40"
        role="combobox"
        :aria-expanded="open ? 'true' : 'false'"
        aria-controls="header-search-results"
        aria-autocomplete="list"
        @input="onInput"
        @keydown.down.prevent="moveActive(1)"
        @keydown.up.prevent="moveActive(-1)"
        @keydown.enter.prevent="pickActive"
        @keydown.esc="close"
        @focus="onInput"
      />
    </label>

    <ul
      v-if="open"
      id="header-search-results"
      role="listbox"
      aria-label="Search results"
      class="absolute left-0 right-0 top-full z-50 mt-2 max-h-80 overflow-y-auto rounded-lg border border-paper-300 bg-paper-50 py-1 shadow-xl"
    >
      <li v-if="results.length === 0" class="px-4 py-2 text-sm text-ink-500">
        {{ query.trim() ? `No matches for “${query.trim()}”.` : 'Type a name to search.' }}
      </li>
      <li
        v-for="(result, index) in results"
        :key="result.id"
        role="option"
        :aria-selected="active === index"
      >
        <button
          type="button"
          class="flex w-full items-baseline gap-2 px-4 py-2 text-left text-sm"
          :class="active === index ? 'bg-moss-100' : 'hover:bg-paper-100'"
          @mouseenter="active = index"
          @focusin="active = index"
          @click="pick(result)"
        >
          <span class="font-medium text-ink-900">{{ result.name }}</span>
          <span v-if="result.years" class="text-ink-500">{{ result.years }}</span>
          <span
            class="ml-auto badge shrink-0"
            :class="
              result.tree === 'buff'
                ? 'border-gold-200 bg-gold-100 text-gold-800'
                : 'border-sage-200 bg-sage-100 text-sage-800'
            "
          >
            {{ result.tree === 'buff' ? 'Buff' : 'Patten' }}
          </span>
        </button>
      </li>
    </ul>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useChart } from '@/data/chartStore';
import { useFamily } from '@/data/family';
import { searchPeople } from '@/lib/search';

const { chartState, setFocus, openDrawer, allPeople: slimPeople } = useChart();
const { dataState, allPeople: fullPeople } = useFamily();

const query = ref('');
const open = ref(false);
const active = ref(0);
const inputEl = ref(null);

/**
 * Searches the full archive once it has loaded (alternate names included);
 * until then it searches the slim tree's names so the box works instantly.
 */
const searchable = computed(() => {
  if (dataState.status === 'loaded') {
    return fullPeople();
  }
  if (chartState.status !== 'loaded') {
    return [];
  }
  return slimPeople().map((person) => ({
    id: person.i,
    tree: person.i.split(':')[0],
    living_placeholder: person.l,
    name: {
      full: person.n,
      given: person.n.split(' ').slice(0, -1).join(' '),
      surname: person.n.split(' ').slice(-1)[0] || null,
    },
    alternate_names: [],
  }));
});

const results = computed(() => {
  if (!query.value.trim()) {
    return [];
  }
  return searchPeople(searchable.value, query.value, 'all')
    .slice(0, 8)
    .map((person) => ({
      id: person.id,
      name: person.name?.full || 'Unnamed',
      years: yearsOf(person),
      tree: person.tree,
    }));
});

function yearsOf(person) {
  if (person.living_placeholder || !person.birth) {
    // Slim pseudo-people carry no summaries yet, so no years in the dropdown.
    return null;
  }
  const birth = person.birth?.date_parsed?.sort?.slice(0, 4);
  const death = person.death?.date_parsed?.sort?.slice(0, 4);
  if (birth && death) {
    return `${birth} – ${death}`;
  }
  if (birth) {
    return `b. ${birth}`;
  }
  return death ? `d. ${death}` : null;
}

function onInput() {
  open.value = true;
  active.value = 0;
}

function moveActive(delta) {
  if (!results.value.length) {
    return;
  }
  active.value = (active.value + delta + results.value.length) % results.value.length;
}

function pickActive() {
  const result = results.value[active.value];
  if (result) {
    pick(result);
  }
}

function pick(result) {
  setFocus(result.id);
  openDrawer(result.id);
  close();
}

function close() {
  open.value = false;
  query.value = '';
}

function onDocClick(event) {
  if (inputEl.value && !inputEl.value.parentElement.contains(event.target)) {
    open.value = false;
  }
}

onMounted(() => document.addEventListener('click', onDocClick));
onBeforeUnmount(() => document.removeEventListener('click', onDocClick));
</script>
