<template>
  <div v-if="!person" class="card p-6">
    <h1 class="font-serif text-2xl">Person not found</h1>
    <p class="mt-2 text-ink-700">No person with that id is in the archive.</p>
    <router-link
      to="/"
      class="mt-4 inline-block text-moss-700 underline decoration-moss-600/40 underline-offset-2 hover:decoration-moss-600"
    >
      Back to the archive home
    </router-link>
  </div>

  <div v-else class="space-y-8">
    <header class="space-y-3">
      <p class="text-sm text-ink-500">{{ treeLabel }} tree</p>
      <h1 class="font-serif text-3xl sm:text-4xl">{{ displayName(person) }}</h1>
      <p v-if="lifespan" class="text-ink-500">{{ lifespan }}</p>
      <p v-else-if="isPlaceholder(person)" class="text-sm text-ink-500">
        Living — details kept private
      </p>

      <div class="flex flex-wrap items-center gap-3 pt-1">
        <nav
          aria-label="Tree view mode"
          class="flex rounded-md border border-paper-300 bg-paper-50 p-1"
        >
          <router-link
            :to="`/tree/${person.id}?mode=pedigree`"
            class="rounded px-3 py-1.5 text-sm"
            :class="
              mode === 'pedigree'
                ? 'bg-moss-100 font-medium text-moss-800'
                : 'text-ink-700 hover:text-moss-700'
            "
            :aria-current="mode === 'pedigree' ? 'true' : undefined"
          >
            Pedigree
          </router-link>
          <router-link
            :to="`/tree/${person.id}?mode=descendants`"
            class="rounded px-3 py-1.5 text-sm"
            :class="
              mode === 'descendants'
                ? 'bg-moss-100 font-medium text-moss-800'
                : 'text-ink-700 hover:text-moss-700'
            "
            :aria-current="mode === 'descendants' ? 'true' : undefined"
          >
            Descendants
          </router-link>
        </nav>
        <router-link
          :to="`/person/${person.id}`"
          class="text-sm text-moss-700 underline decoration-moss-600/40 underline-offset-2 hover:decoration-moss-600"
        >
          Open profile →
        </router-link>
      </div>
    </header>

    <p v-if="otherTree" class="card p-4 text-sm text-ink-700">
      You are browsing the {{ treeLabel }} tree.
      <router-link
        :to="otherTree.to"
        class="font-medium text-moss-700 underline decoration-moss-600/40 underline-offset-2 hover:decoration-moss-600"
      >
        Jump to the {{ otherTree.label }} tree
      </router-link>
      <span class="block mt-1 text-ink-500">
        The two trees connect through living relatives, whose details stay private.
      </span>
    </p>

    <template v-if="mode === 'pedigree'">
      <section aria-labelledby="parents-heading">
        <h2 id="parents-heading" class="font-serif text-2xl">Parents</h2>
        <div v-if="parents.length" class="mt-4 grid gap-3 sm:grid-cols-2">
          <PersonCard
            v-for="(link, index) in parents"
            :key="`${link.person?.id ?? index}`"
            :person="link.person"
            :caption="parentCaption(link)"
            :pedigree="link.pedigree"
            primary="tree-pedigree"
          />
        </div>
        <p v-else class="mt-4 text-ink-500">No recorded parents.</p>
      </section>

      <section aria-labelledby="grandparents-heading">
        <h2 id="grandparents-heading" class="font-serif text-2xl">Grandparents</h2>
        <div v-if="grandparentCards.length" class="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <PersonCard
            v-for="(card, index) in grandparentCards"
            :key="`${card.person?.id ?? index}`"
            :person="card.person"
            :caption="card.caption"
            :pedigree="card.pedigree"
            primary="tree-pedigree"
          />
        </div>
        <p v-else class="mt-4 text-ink-500">No recorded grandparents.</p>
      </section>
    </template>

    <template v-else>
      <section aria-labelledby="descendants-heading">
        <h2 id="descendants-heading" class="font-serif text-2xl">Children &amp; families</h2>
        <div class="mt-4 space-y-8">
          <p v-if="!spouseGroups.length" class="text-ink-500">No recorded spouses or children.</p>

          <div v-for="group in spouseGroups" :key="group.family.id" class="space-y-2">
            <h3 class="font-serif text-xl">{{ groupHeading(group) }}</h3>
            <p v-if="marriageOf(group)" class="text-sm text-ink-700">{{ marriageOf(group) }}</p>
            <CitationList
              v-if="marriageCitationsOf(group).length"
              :citations="marriageCitationsOf(group)"
              compact
            />
            <div v-if="group.children.length" class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <PersonCard
                v-for="(child, index) in group.children"
                :key="`${child.person?.id ?? index}`"
                :person="child.person"
                :caption="childCaption(child)"
                :pedigree="child.pedigree"
                primary="tree-descendants"
              />
            </div>
            <p v-else class="text-sm text-ink-500">No recorded children.</p>
          </div>
        </div>
      </section>
    </template>
  </div>
</template>

<script setup>
import { computed, watch } from 'vue';
import { useRoute } from 'vue-router';
import CitationList from '@/components/CitationList.vue';
import PersonCard from '@/components/PersonCard.vue';
import { useFamily } from '@/data/family';
import { formatEventDate } from '@/lib/dates';
import { displayName, isPlaceholder, personLifespan } from '@/lib/privacy';
import { buildPedigree, findTreeRoot, spouseGroupsOf } from '@/lib/tree';
import { useRouteAnnouncer } from '@/composables/useRouteAnnouncer';
import { setPageTitle } from '@/lib/title';

const route = useRoute();
const { getPerson, getFamily, peopleOfTree } = useFamily();
const { announce } = useRouteAnnouncer();

const person = computed(() => getPerson(route.params.id));

const mode = computed(() => (route.query.mode === 'descendants' ? 'descendants' : 'pedigree'));

const treeLabel = computed(() => (person.value?.tree === 'buff' ? 'Buff' : 'Patten'));

const lifespan = computed(() => personLifespan(person.value));

const pedigree = computed(() => buildPedigree(person.value, getPerson, getFamily));
const parents = computed(() => pedigree.value.parents);

const grandparentCards = computed(() =>
  pedigree.value.grandparentGroups.flatMap((group) =>
    group.members.map((member) => ({
      ...member,
      caption: `${grandparentWord(member.person)} — ${viaWord(group.via)} of ${displayName(group.via)}`,
    })),
  ),
);

const spouseGroups = computed(() => spouseGroupsOf(person.value, getPerson, getFamily));

const otherTree = computed(() => {
  if (!person.value) {
    return null;
  }
  const otherKey = person.value.tree === 'buff' ? 'patten' : 'buff';
  const root = findTreeRoot(peopleOfTree(otherKey), getPerson, getFamily);
  if (!root) {
    return null;
  }
  return {
    key: otherKey,
    label: otherKey === 'buff' ? 'Buff' : 'Patten',
    to: `/tree/${root.id}?mode=descendants`,
  };
});

function parentCaption(link) {
  if (link.person?.sex === 'M') {
    return 'Father';
  }
  if (link.person?.sex === 'F') {
    return 'Mother';
  }
  return 'Parent';
}

function childCaption(child) {
  if (child.person?.sex === 'M') {
    return 'Son';
  }
  if (child.person?.sex === 'F') {
    return 'Daughter';
  }
  return 'Child';
}

function grandparentWord(grandparent) {
  if (grandparent?.sex === 'M') {
    return 'Grandfather';
  }
  if (grandparent?.sex === 'F') {
    return 'Grandmother';
  }
  return 'Grandparent';
}

function viaWord(via) {
  if (via?.sex === 'M') {
    return 'father';
  }
  if (via?.sex === 'F') {
    return 'mother';
  }
  return 'parent';
}

function groupHeading(group) {
  return group.spouse ? `Family with ${displayName(group.spouse)}` : 'Family';
}

function marriageEventOf(group) {
  return (group.family.events || []).find((event) => event.type === 'MARR') || null;
}

function marriageOf(group) {
  const event = marriageEventOf(group);
  if (!event) {
    return null;
  }
  return `Married ${formatEventDate(event)}${event.place ? `, ${event.place}` : ''}`;
}

function marriageCitationsOf(group) {
  return marriageEventOf(group)?.citations || [];
}

watch(
  [person, mode],
  ([current, currentMode]) => {
    if (!current) {
      setPageTitle('Person not found');
      announce('Person not found');
      return;
    }
    const name = displayName(current);
    const label = currentMode === 'descendants' ? 'descendants' : 'pedigree';
    setPageTitle(`${name} — ${label} view`);
    announce(
      name === 'Living'
        ? `Living person, ${label} view`
        : `${name}, ${treeLabel.value} tree, ${label} view`,
    );
  },
  { immediate: true },
);
</script>
