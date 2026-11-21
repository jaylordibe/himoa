import { createRouter, createWebHistory } from 'vue-router';
import HomeView from './views/HomeView.vue';
import ArticleView from './views/ArticleView.vue';

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/:lang', component: HomeView },
    { path: '/:lang/articles/:slug', component: ArticleView },
  ],
});
