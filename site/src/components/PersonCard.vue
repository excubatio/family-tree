<template>
  <article
    class="card flex flex-col gap-1 p-4"
    :class="focus ? 'border-moss-600/50 ring-1 ring-moss-600/30' : ''"
  >
    <template v-if="!person">
      <h3 class="font-serif text-lg text-ink-500">Not recorded</h3>
      <p class="text-xs text-ink-500">No person in the archive for this spot.</p>
    </template>

    <template v-else>
      <h3 class="font-serif text-lg leading-snug">
        <router-link
          :to="primaryTo"
          class="text-ink-900 decoration-moss-600/40 underline-offset-2 hover:text-moss-700 hover:underline"
        >
          {{ displayName(person) }}
        </router-link>
      </h3>

      <p v-if="lifespan" class="text-sm text-ink-500">{{ lifespan }}</p>
      <p v-else-if="isPlaceholder(person)" class="text-sm text-ink-500">
        Living — details kept private
      </p>

      <p v-if="caption" class="text-xs text-ink-500">{{ caption }}</p>

      <div class="mt-auto flex flex-wrap items-center gap-2 pt-2">
        <span
          v-if="showTree && person.tree === 'buff'"
          class="badge border-gold-200 bg-gold-100 text-gold-800"
        >
          Buff tree
        </span>
        <span
          v-else-if="showTree && person.tree === 'patten'"
          class="badge border-sage-200 bg-sage-100 text-sage-800"
        >
          Patten tree
        </span>
        <span v-if="isAdopted" class="badge border-rust-700/30 bg-rust-100 text-rust-800"
          >Adopted</span
        >
      </div>

      <router-link
        v-if="secondaryTo"
        :to="secondaryTo"
        class="text-sm text-moss-700 underline decoration-moss-600/40 underline-offset-2 hover:decoration-moss-600"
      >
        Open profile →
      </router-link>
    </template>
  </article>
</template>

<script setup>
import { computed } from 'vue';
import { displayName, isPlaceholder, personLifespan } from '@/lib/privacy';

const props = defineProps({
  /** The person to show, or null for an empty "Not recorded" slot. */
  person: {
    type: Object,
    default: null,
  },
  /** Relationship pedigree: 'adopted' renders an adopted badge. */
  pedigree: {
    type: String,
    default: null,
  },
  /** A small caption under the name, e.g. "Father" or "father of Alice". */
  caption: {
    type: String,
    default: null,
  },
  /** Where the name links: 'profile' (default) or a tree recenter mode. */
  primary: {
    type: String,
    default: 'profile',
    validator: (value) => ['profile', 'tree-pedigree', 'tree-descendants'].includes(value),
  },
  /** Show the Buff/Patten tree badge. */
  showTree: {
    type: Boolean,
    default: false,
  },
  /** Highlight the focused person in a tree view. */
  focus: {
    type: Boolean,
    default: false,
  },
});

const lifespan = computed(() => personLifespan(props.person));

const isAdopted = computed(() => props.pedigree === 'adopted');

const primaryTo = computed(() => {
  if (!props.person) {
    return '/';
  }
  if (props.primary === 'tree-pedigree') {
    return `/tree/${props.person.id}?mode=pedigree`;
  }
  if (props.primary === 'tree-descendants') {
    return `/tree/${props.person.id}?mode=descendants`;
  }
  return `/person/${props.person.id}`;
});

const secondaryTo = computed(() => {
  if (!props.person || props.primary === 'profile') {
    return null;
  }
  return `/person/${props.person.id}`;
});
</script>
