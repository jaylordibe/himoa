<script setup>
import { ref, watchEffect } from 'vue';
import { useRoute } from 'vue-router';
import { listArticles } from '../api/articles';

const route = useRoute();
const articles = ref([]);

watchEffect(async () => {
  articles.value = await listArticles(route.params.lang);
});
</script>

<template>
  <ul>
    <li v-for="a in articles" :key="a.id">
      <router-link :to="`/${a.locale}/articles/${a.slug}`">{{ a.title }}</router-link>
    </li>
  </ul>
</template>
