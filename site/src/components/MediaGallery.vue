<template>
  <div v-if="entries.length" class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
    <template v-for="media in entries" :key="media.id">
      <figure
        v-if="media.available && media.path && isImage(media.format)"
        class="card overflow-hidden"
      >
        <img
          :src="media.path"
          :alt="altText(media)"
          loading="lazy"
          class="h-48 w-full bg-paper-200 object-cover"
        />
        <figcaption class="p-3 text-sm">
          <p v-if="media.title" class="font-medium text-ink-900">{{ media.title }}</p>
          <p v-if="media.date" class="text-ink-500">{{ media.date }}</p>
        </figcaption>
      </figure>

      <a
        v-else-if="media.available && media.path"
        :href="media.path"
        target="_blank"
        rel="noopener"
        class="card flex flex-col gap-2 p-4 hover:border-moss-600/40"
      >
        <p class="font-medium text-moss-700 underline decoration-moss-600/40 underline-offset-2">
          Open {{ documentLabel(media) }}
        </p>
        <p v-if="media.description" class="text-sm text-ink-500">{{ media.description }}</p>
      </a>

      <div v-else class="card border-dashed p-4">
        <p class="text-sm text-ink-500">Not published{{ media.title ? `: ${media.title}` : '' }}</p>
        <p class="text-xs text-ink-500">
          This image is held privately and is not part of the archive.
        </p>
      </div>
    </template>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import { useFamily } from '@/data/family';

const props = defineProps({
  mediaIds: {
    type: Array,
    required: true,
  },
});

const { getMedia } = useFamily();

const entries = computed(() => props.mediaIds.map((id) => getMedia(id)).filter(Boolean));

const BROWSER_IMAGE_FORMATS = ['jpg', 'jpeg', 'png', 'gif', 'webp'];

function isImage(format) {
  return BROWSER_IMAGE_FORMATS.includes((format || '').toLowerCase());
}

function altText(media) {
  return media.title || media.description || 'Family photograph';
}

function documentLabel(media) {
  const format = (media.format || '').toLowerCase();
  const name = media.title || 'record';
  if (format === 'pdf') {
    return `${name} (PDF)`;
  }
  return `${name} (record)`;
}
</script>
