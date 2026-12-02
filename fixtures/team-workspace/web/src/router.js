import { createRouter, createWebHistory } from 'vue-router';
import MembersView from './views/MembersView.vue';
import ContactsView from './views/ContactsView.vue';

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', redirect: '/members' },
    { path: '/members', component: MembersView, meta: { title: 'Members' } },
    { path: '/contacts', component: ContactsView, meta: { title: 'Contacts' } },
  ],
});

// The tab title names the current page.
router.afterEach((to) => {
  document.title = to.meta.title ? `${to.meta.title} · Workspace` : 'Workspace';
});
