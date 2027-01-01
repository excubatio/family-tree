<template>
  <li class="relative pl-6">
    <span
      aria-hidden="true"
      class="absolute left-0 top-[7px] h-3 w-3 rounded-full border-2 border-moss-600 bg-paper-50"
    ></span>

    <h3 class="font-serif text-lg leading-snug">{{ event.label }}</h3>
    <p class="text-sm text-ink-700">
      {{ dateText }}<template v-if="event.place"> · {{ event.place }}</template>
    </p>
    <p v-if="event.event_type" class="text-sm text-ink-500">{{ event.event_type }}</p>
    <p v-if="event.value" class="text-sm text-ink-700">{{ event.value }}</p>
    <p v-if="event.address" class="text-sm text-ink-500">{{ event.address }}</p>

    <NoteList v-if="event.notes.length" :notes="event.notes" compact class="mt-2" />
    <CitationList v-if="event.citations.length" :citations="event.citations" compact class="mt-2" />

    <ul v-if="eventMedia.length" class="mt-2 flex flex-wrap gap-x-4 gap-y-1">
      <li v-for="media in eventMedia" :key="media.id" class="text-sm">
        <a
          v-if="media.available && media.path"
          :href="media.path"
          target="_blank"
          rel="noopener"
          class="text-moss-700 underline decoration-moss-600/40 underline-offset-2 hover:decoration-moss-600"
        >
          View {{ media.title || `record ${media.format}` }}
        </a>
        <span v-else class="text-ink-500">Image not published</span>
      </li>
    </ul>
  </li>
</template>

<script setup>
import { computed } from 'vue';
import { useFamily } from '@/data/family';
import { formatEventDate } from '@/lib/dates';
import CitationList from '@/components/CitationList.vue';
import NoteList from '@/components/NoteList.vue';

const props = defineProps({
  event: {
    type: Object,
    required: true,
  },
});

const { getMedia } = useFamily();

const dateText = computed(() => formatEventDate(props.event));

const eventMedia = computed(() =>
  (props.event.media_ids || []).map((id) => getMedia(id)).filter(Boolean),
);
</script>
