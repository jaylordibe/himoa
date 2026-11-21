<script setup>
import { ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { getArticleBySlug } from '../api/articles';

const route = useRoute();
const article = ref(null);
const error = ref(null);

watch(
  () => [route.params.slug, route.params.lang],
  async ([slug, lang]) => {
    error.value = null;
    try {
      article.value = await getArticleBySlug(slug, lang);
    } catch (e) {
      error.value = e;
    }
  },
  { immediate: true },
);
</script>

<template>
  <article v-if="article">
    <h1>{{ article.title }}</h1>
    <div v-html="article.body" />
  </article>
  <p v-else-if="error">This article could not be loaded.</p>
</template>
