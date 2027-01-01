<template>
  <div class="h-full overflow-y-auto">
    <div class="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div v-if="dataState.status !== 'loaded'" class="py-16 text-center">
        <p class="font-serif text-2xl text-ink-900">Opening the profile…</p>
        <p class="mt-2 text-ink-500">Loading people, sources, and photographs.</p>
      </div>

      <div v-else-if="!person" class="card p-6">
        <h1 class="font-serif text-2xl">Person not found</h1>
        <p class="mt-2 text-ink-700">No person with that id is in the archive.</p>
        <router-link
          to="/"
          class="mt-4 inline-block text-moss-700 underline decoration-moss-600/40 underline-offset-2 hover:decoration-moss-600"
        >
          Back to the family tree
        </router-link>
      </div>

      <div v-else-if="isPlaceholder(person)" class="space-y-8">
        <header class="space-y-3">
          <span :class="treeBadgeClass" class="badge">{{ treeLabel }} tree</span>
          <h1 class="font-serif text-3xl sm:text-4xl">Living</h1>
          <router-link
            :to="{ path: '/', query: { focus: person.id } }"
            class="inline-block text-sm text-moss-700 underline decoration-moss-600/40 underline-offset-2 hover:decoration-moss-600"
          >
            Show in family chart →
          </router-link>
        </header>

        <p class="card border-paper-300 bg-paper-100 p-5 text-ink-700">
          This person is living. To protect their privacy, the archive holds only their place in the
          family — no dates, places, notes, or photographs.
        </p>

        <section aria-labelledby="family-heading">
          <h2 id="family-heading" class="font-serif text-2xl">Family</h2>
          <div class="mt-4 space-y-8">
            <div v-if="parents.length">
              <h3 class="text-sm font-semibold uppercase tracking-wide text-ink-500">Parents</h3>
              <div class="mt-2 grid gap-3 sm:grid-cols-2">
                <PersonCard
                  v-for="(link, index) in parents"
                  :key="`${link.person?.id ?? index}`"
                  :person="link.person"
                  :caption="parentCaption(link)"
                  :pedigree="link.pedigree"
                />
              </div>
            </div>

            <div v-if="siblings.length">
              <h3 class="text-sm font-semibold uppercase tracking-wide text-ink-500">Siblings</h3>
              <div class="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <PersonCard
                  v-for="(sibling, index) in siblings"
                  :key="`${sibling.person?.id ?? index}`"
                  :person="sibling.person"
                  :pedigree="sibling.pedigree"
                />
              </div>
            </div>

            <div v-for="group in spouseGroups" :key="group.family.id" class="space-y-2">
              <h3 class="font-serif text-xl">{{ groupHeading(group) }}</h3>
              <div v-if="group.children.length" class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <PersonCard
                  v-for="(child, index) in group.children"
                  :key="`${child.person?.id ?? index}`"
                  :person="child.person"
                  :caption="childCaption(child)"
                  :pedigree="child.pedigree"
                />
              </div>
            </div>

            <p
              v-if="!parents.length && !siblings.length && !spouseGroups.length"
              class="text-ink-500"
            >
              No recorded family links.
            </p>
          </div>
        </section>
      </div>

      <article v-else class="space-y-10">
        <header class="space-y-3">
          <div class="flex flex-wrap items-center gap-2">
            <span :class="treeBadgeClass" class="badge">{{ treeLabel }} tree</span>
            <span
              v-if="isPublishedLiving(person)"
              class="badge border-moss-200 bg-moss-100 text-moss-800"
              >Living</span
            >
          </div>
          <h1 class="font-serif text-3xl sm:text-4xl">{{ person.name?.full }}</h1>
          <p v-if="lifespan" class="text-lg text-ink-500">{{ lifespan }}</p>
          <p v-if="alternateNames.length" class="text-ink-700">
            Also known as {{ alternateNames.join(', ') }}
          </p>
          <p v-if="person.name?.nickname" class="text-ink-500">Called {{ person.name.nickname }}</p>
          <router-link
            :to="{ path: '/', query: { focus: person.id } }"
            class="inline-block text-sm text-moss-700 underline decoration-moss-600/40 underline-offset-2 hover:decoration-moss-600"
          >
            Show in family chart →
          </router-link>
        </header>

        <section v-if="vitals.length" aria-labelledby="vitals-heading">
          <h2 id="vitals-heading" class="font-serif text-2xl">Vitals</h2>
          <dl class="mt-4 grid gap-4 sm:grid-cols-3">
            <div v-for="vital in vitals" :key="vital.label" class="card p-4">
              <dt class="text-sm font-medium text-ink-500">{{ vital.label }}</dt>
              <dd class="mt-1">
                <p class="text-ink-900">
                  {{ vital.dateText }}<template v-if="vital.place"> · {{ vital.place }}</template>
                </p>
                <CitationList
                  v-if="vital.citations.length"
                  :citations="vital.citations"
                  compact
                  class="mt-2"
                />
              </dd>
            </div>
          </dl>
        </section>

        <section aria-labelledby="family-heading">
          <h2 id="family-heading" class="font-serif text-2xl">Family</h2>
          <div class="mt-4 space-y-8">
            <div v-if="parents.length">
              <h3 class="text-sm font-semibold uppercase tracking-wide text-ink-500">Parents</h3>
              <div class="mt-2 grid gap-3 sm:grid-cols-2">
                <PersonCard
                  v-for="(link, index) in parents"
                  :key="`${link.person?.id ?? index}`"
                  :person="link.person"
                  :caption="parentCaption(link)"
                  :pedigree="link.pedigree"
                />
              </div>
              <CitationList
                v-if="parentCitations.length"
                :citations="parentCitations"
                compact
                class="mt-3"
              />
            </div>

            <div v-if="siblings.length">
              <h3 class="text-sm font-semibold uppercase tracking-wide text-ink-500">Siblings</h3>
              <div class="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <PersonCard
                  v-for="(sibling, index) in siblings"
                  :key="`${sibling.person?.id ?? index}`"
                  :person="sibling.person"
                  :pedigree="sibling.pedigree"
                />
              </div>
            </div>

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
                />
              </div>
              <NoteList v-if="group.family.notes.length" :notes="group.family.notes" compact />
            </div>

            <p
              v-if="!parents.length && !siblings.length && !spouseGroups.length"
              class="text-ink-500"
            >
              No recorded family links.
            </p>
          </div>
        </section>

        <section v-if="timeline.length" aria-labelledby="timeline-heading">
          <h2 id="timeline-heading" class="font-serif text-2xl">Life timeline</h2>
          <ol class="mt-4 space-y-8">
            <TimelineItem v-for="(event, index) in timeline" :key="index" :event="event" />
          </ol>
        </section>

        <section v-if="person.media_ids.length" aria-labelledby="media-heading">
          <h2 id="media-heading" class="font-serif text-2xl">Photographs &amp; records</h2>
          <MediaGallery :media-ids="person.media_ids" class="mt-4" />
        </section>

        <section v-if="person.notes.length" aria-labelledby="notes-heading">
          <h2 id="notes-heading" class="font-serif text-2xl">Notes</h2>
          <NoteList :notes="person.notes" class="mt-4" />
        </section>

        <section v-if="person.links.length" aria-labelledby="references-heading">
          <h2 id="references-heading" class="font-serif text-2xl">References</h2>
          <p class="mt-1 text-sm text-ink-500">
            Recorded references, kept as citations only. The archive does not link out to other
            sites.
          </p>
          <ul class="mt-3 list-disc space-y-1 pl-5 text-ink-700">
            <li v-for="(link, index) in person.links" :key="index">
              {{ link.title || 'Untitled reference' }}
            </li>
          </ul>
        </section>

        <section v-if="extraCitations.length" aria-labelledby="sources-heading">
          <h2 id="sources-heading" class="font-serif text-2xl">Additional sources</h2>
          <p class="mt-1 text-sm text-ink-500">
            Sources for the name and for facts not tied to a single event.
          </p>
          <CitationList :citations="extraCitations" class="mt-3" />
        </section>
      </article>
    </div>
  </div>
</template>

<script setup>
import { computed, watch } from 'vue';
import { useRoute } from 'vue-router';
import CitationList from '@/components/CitationList.vue';
import MediaGallery from '@/components/MediaGallery.vue';
import NoteList from '@/components/NoteList.vue';
import PersonCard from '@/components/PersonCard.vue';
import TimelineItem from '@/components/TimelineItem.vue';
import { useFamily } from '@/data/family';
import { formatEventDate } from '@/lib/dates';
import {
  displayName,
  isPlaceholder,
  isPublishedLiving,
  personLifespan,
  visibleTimeline,
} from '@/lib/privacy';
import { parentLinksOf, siblingsOf, spouseGroupsOf } from '@/lib/tree';
import { useRouteAnnouncer } from '@/composables/useRouteAnnouncer';
import { setPageTitle } from '@/lib/title';

const route = useRoute();
const { dataState, getPerson, getFamily } = useFamily();
const { announce } = useRouteAnnouncer();

const person = computed(() => getPerson(route.params.id));

const treeLabel = computed(() => (person.value?.tree === 'buff' ? 'Buff' : 'Patten'));
const treeBadgeClass = computed(() =>
  person.value?.tree === 'buff'
    ? 'border-gold-200 bg-gold-100 text-gold-800'
    : 'border-sage-200 bg-sage-100 text-sage-800',
);

const lifespan = computed(() => personLifespan(person.value));

const alternateNames = computed(() =>
  (person.value?.alternate_names || []).map((name) => name.full).filter(Boolean),
);

const vitals = computed(() => {
  const current = person.value;
  if (!current) {
    return [];
  }
  const entries = [
    { label: 'Birth', summary: current.birth },
    { label: 'Death', summary: isPublishedLiving(current) ? null : current.death },
    { label: 'Burial', summary: isPublishedLiving(current) ? null : current.burial },
  ];
  return entries
    .filter((entry) => entry.summary)
    .map((entry) => ({
      label: entry.label,
      dateText: formatEventDate(entry.summary),
      place: entry.summary.place,
      citations: entry.summary.citations || [],
    }));
});

const parents = computed(() => parentLinksOf(person.value, getPerson, getFamily));
const siblings = computed(() => siblingsOf(person.value, getPerson, getFamily));
const spouseGroups = computed(() => spouseGroupsOf(person.value, getPerson, getFamily));

const parentCitations = computed(() => parents.value.flatMap((link) => link.citations || []));

const timeline = computed(() => visibleTimeline(person.value));

const extraCitations = computed(() => [
  ...(person.value?.name?.citations || []),
  ...(person.value?.citations || []),
]);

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
  const date = formatEventDate(event);
  return `Married ${date}${event.place ? `, ${event.place}` : ''}`;
}

function marriageCitationsOf(group) {
  return marriageEventOf(group)?.citations || [];
}

watch(
  person,
  (current) => {
    if (!current) {
      setPageTitle('Person not found');
      announce('Person not found');
      return;
    }
    const name = displayName(current);
    setPageTitle(name);
    announce(name === 'Living' ? 'Living person page' : `${name}, ${treeLabel.value} tree`);
  },
  { immediate: true },
);
</script>
