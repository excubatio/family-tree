import { createRouter, createWebHashHistory } from 'vue-router';
import HomeView from '@/views/HomeView.vue';
import PersonView from '@/views/PersonView.vue';
import TreeView from '@/views/TreeView.vue';
import SourceView from '@/views/SourceView.vue';
import NotFoundView from '@/views/NotFoundView.vue';

const routes = [
  {
    path: '/',
    name: 'home',
    component: HomeView,
    meta: { title: 'Family archive' },
  },
  {
    path: '/person/:id',
    name: 'person',
    component: PersonView,
    meta: { title: 'Person' },
  },
  {
    path: '/tree/:id',
    name: 'tree',
    component: TreeView,
    meta: { title: 'Family tree' },
  },
  {
    path: '/source/:id',
    name: 'source',
    component: SourceView,
    meta: { title: 'Source' },
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'not-found',
    component: NotFoundView,
    meta: { title: 'Page not found' },
  },
];

export { routes };

export default createRouter({
  // Hash history keeps the site deployable on any static host without
  // server-side rewrites — GitHub Pages project paths and Cloudflare Pages
  // alike (docs/UI-BRIEF.md: relative links, host-neutral build).
  history: createWebHashHistory(),
  routes,
  scrollBehavior() {
    return { top: 0, left: 0 };
  },
});
