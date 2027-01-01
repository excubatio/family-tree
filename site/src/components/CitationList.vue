<template>
  <ul v-if="citations.length" :class="['space-y-3', compact ? 'text-sm' : '']">
    <li v-for="(citation, index) in citations" :key="index" class="border-l-2 border-moss-200 pl-3">
      <router-link
        v-if="sourceOf(citation)"
        :to="`/source/${citation.source_id}`"
        class="font-medium text-moss-700 underline decoration-moss-600/40 underline-offset-2 hover:decoration-moss-600"
      >
        {{ sourceOf(citation).title || 'Untitled source' }}
      </router-link>
      <span v-else class="font-medium text-ink-700">Unrecorded source</span>

      <p v-if="citation.page" class="mt-0.5 text-ink-700">{{ citation.page }}</p>

      <blockquote
        v-if="citation.text"
        class="mt-1 border-l-2 border-paper-300 pl-2 text-sm italic text-ink-500"
      >
        {{ citation.text }}
      </blockquote>

      <ul v-if="citationMediaOf(citation).length" class="mt-1 flex flex-wrap gap-x-4 gap-y-1">
        <li v-for="media in citationMediaOf(citation)" :key="media.id" class="text-sm">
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

      <p
        v-for="(note, noteIndex) in citation.notes || []"
        :key="noteIndex"
        class="mt-1 text-sm text-ink-500"
      >
        {{ note }}
      </p>
    </li>
  </ul>

  <p v-else class="text-sm text-ink-500">No recorded source.</p>
</template>

<script setup>
import { useFamily } from '@/data/family';

defineProps({
  citations: {
    type: Array,
    required: true,
  },
  /** Render in a smaller size inside dense sections like timelines. */
  compact: {
    type: Boolean,
    default: false,
  },
});

const { getSource, getMedia } = useFamily();

function sourceOf(citation) {
  return citation.source_id ? getSource(citation.source_id) : null;
}

function citationMediaOf(citation) {
  return (citation.media_ids || []).map((id) => getMedia(id)).filter(Boolean);
}
</script>
