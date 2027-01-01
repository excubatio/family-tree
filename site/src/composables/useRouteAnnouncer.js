import { ref } from 'vue';

const announcement = ref('');

/**
 * Screen-reader announcements for client-side navigation. Views announce
 * something specific (a person's name, a source title); the app shell
 * announces the generic route title when a view does not.
 */
export function useRouteAnnouncer() {
  function announce(text) {
    announcement.value = text;
  }
  return { announcement, announce };
}
