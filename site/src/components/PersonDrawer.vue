<template>
  <aside
    ref="drawerEl"
    role="dialog"
    aria-label="Person details"
    class="fixed z-40 flex flex-col border-paper-300 bg-paper-50 shadow-xl bottom-0 left-0 right-0 max-h-[70vh] rounded-t-2xl border-t md:bottom-0 md:left-auto md:top-0 md:right-0 md:h-full md:w-[26rem] md:max-h-none md:rounded-t-none md:border-l md:border-t-0"
  >
    <header class="flex items-start gap-3 border-b border-paper-200 p-4">
      <img
        v-if="portrait"
        :src="portrait"
        alt=""
        class="h-16 w-16 shrink-0 rounded-full border border-paper-300 bg-paper-200 object-cover"
      />
      <span
        v-else-if="!person?.l"
        aria-hidden="true"
        class="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border border-sage-200 bg-sage-100 text-xl font-semibold text-sage-800"
      >
        {{ initials }}
      </span>

      <div class="min-w-0 flex-1">
        <div class="flex flex-wrap items-center gap-2">
          <span :class="treeBadgeClass" class="badge">{{ treeLabel }} tree</span>
        </div>
        <h2 class="mt-1 font-serif text-2xl leading-tight text-ink-900">{{ name }}</h2>
        <p v-if="years" class="text-sm text-ink-500">{{ years }}</p>
      </div>

      <button
        type="button"
        class="rounded-md border border-paper-300 bg-paper-100 px-3 py-1.5 text-sm font-medium text-ink-700 hover:border-moss-600/50 hover:text-moss-700"
        aria-label="Close details"
        @click="$emit('close')"
      >
        Close
      </button>
    </header>

    <div class="flex-1 overflow-y-auto p-4">
      <p v-if="person?.l" class="card border-paper-300 bg-paper-100 p-4 text-ink-700">
        This person is living. The archive holds only their place in the family — no dates, places,
        notes, or photographs.
      </p>

      <template v-else>
        <section v-if="vitals.length" aria-labelledby="drawer-vitals">
          <h3 id="drawer-vitals" class="text-sm font-semibold uppercase tracking-wide text-ink-500">
            Vitals
          </h3>
          <dl class="mt-2 space-y-2">
            <div v-for="vital in vitals" :key="vital.label" class="text-sm">
              <dt class="font-medium text-ink-500">{{ vital.label }}</dt>
              <dd class="text-ink-900">
                {{ vital.dateText }}<template v-if="vital.place"> · {{ vital.place }}</template>
              </dd>
            </div>
          </dl>
        </section>

        <section class="mt-5" aria-labelledby="drawer-family">
          <h3 id="drawer-family" class="text-sm font-semibold uppercase tracking-wide text-ink-500">
            Family
          </h3>
          <p v-if="!fullLoaded" class="mt-2 text-sm text-ink-500">
            Family details are still loading…
          </p>
          <ul v-else class="mt-2 space-y-1.5">
            <li v-for="row in familyRows" :key="row.key">
              <button
                type="button"
                class="flex w-full items-baseline gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-paper-100"
                @click="$emit('select', row.id)"
              >
                <span
                  class="font-medium text-moss-700 underline decoration-moss-600/40 underline-offset-2"
                >
                  {{ row.name }}
                </span>
                <span class="text-ink-500">
                  {{ row.relation }}<template v-if="row.years"> · {{ row.years }}</template>
                  <template v-if="row.adopted"> · adopted</template>
                </span>
              </button>
            </li>
            <li v-if="familyRows.length === 0" class="px-2 text-sm text-ink-500">
              No recorded family links.
            </li>
          </ul>
        </section>
      </template>
    </div>

    <footer class="border-t border-paper-200 p-4">
      <router-link
        v-if="!person?.l"
        :to="`/person/${personId}`"
        class="flex w-full items-center justify-center rounded-md border border-moss-600 px-4 py-2.5 font-medium text-moss-800 hover:bg-moss-100"
      >
        Open full profile →
      </router-link>
    </footer>
  </aside>
</template>

<script setup>
import { computed, ref } from 'vue';
import { useChart } from '@/data/chartStore';
import { useFamily } from '@/data/family';
import { portraitOf } from '@/data/portraits';
import { formatEventDate } from '@/lib/dates';
import { displayName, personLifespan } from '@/lib/privacy';
import { parentLinksOf, spouseGroupsOf } from '@/lib/tree';

const props = defineProps({
  personId: {
    type: String,
    required: true,
  },
});

defineEmits(['close', 'select']);

const drawerEl = ref(null);

const { personOf } = useChart();
const { dataState, getPerson: getFullPerson, getFamily } = useFamily();

const person = computed(() => personOf(props.personId));

const fullPerson = computed(() =>
  dataState.status === 'loaded' ? getFullPerson(props.personId) : null,
);
const fullLoaded = computed(() => dataState.status === 'loaded' && Boolean(fullPerson.value));

const portrait = computed(() => (person.value?.l ? null : portraitOf(props.personId)));

const name = computed(() => displayName(fullPerson.value || person.value));

const initials = computed(() => {
  const words = (person.value?.n || '').split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return '?';
  }
  if (words.length === 1) {
    return words[0].slice(0, 2).toUpperCase();
  }
  return (words[0][0] + words[words.length - 1][0]).toUpperCase();
});

const years = computed(() => personLifespan(fullPerson.value) ?? slimYears(person.value));

function slimYears(slim) {
  if (!slim || slim.l) {
    return null;
  }
  if (slim.y && slim.d) {
    return `${slim.y} – ${slim.d}`;
  }
  if (slim.y) {
    return `b. ${slim.y}`;
  }
  if (slim.d) {
    return `d. ${slim.d}`;
  }
  return null;
}

const treeLabel = computed(() => (person.value?.i.startsWith('patten:') ? 'Patten' : 'Buff'));
const treeBadgeClass = computed(() =>
  person.value?.i.startsWith('patten:')
    ? 'border-sage-200 bg-sage-100 text-sage-800'
    : 'border-gold-200 bg-gold-100 text-gold-800',
);

const vitals = computed(() => {
  const current = fullPerson.value;
  if (!current) {
    return [];
  }
  return [
    { label: 'Born', summary: current.birth },
    { label: 'Died', summary: current.living_published ? null : current.death },
    { label: 'Buried', summary: current.living_published ? null : current.burial },
  ]
    .filter((entry) => entry.summary)
    .map((entry) => ({
      label: entry.label,
      dateText: formatEventDate(entry.summary),
      place: entry.summary.place,
    }));
});

const familyRows = computed(() => {
  const current = fullPerson.value;
  if (!current) {
    return [];
  }
  const getFull = (id) => getFullPerson(id);
  const rows = [];
  for (const link of parentLinksOf(current, getFull, getFamily)) {
    rows.push(
      rowFor(
        link.person,
        link.person?.sex === 'M' ? 'Father' : link.person?.sex === 'F' ? 'Mother' : 'Parent',
        link.pedigree,
      ),
    );
  }
  for (const group of spouseGroupsOf(current, getFull, getFamily)) {
    if (group.spouse) {
      rows.push(rowFor(group.spouse, 'Spouse'));
    }
    for (const child of group.children) {
      if (child.person) {
        rows.push(
          rowFor(
            child.person,
            child.person.sex === 'M' ? 'Son' : child.person.sex === 'F' ? 'Daughter' : 'Child',
            child.pedigree,
          ),
        );
      }
    }
  }
  return rows;
});

function rowFor(target, relation, pedigree = null) {
  const full = target ? getFullPerson(target.id) : null;
  return {
    key: `${relation}-${target?.id ?? 'unknown'}`,
    id: target?.id,
    name: displayName(full || target),
    relation,
    years: personLifespan(full) ?? slimYears(target ? personOf(target.id) : null),
    adopted: pedigree === 'adopted',
  };
}
</script>
