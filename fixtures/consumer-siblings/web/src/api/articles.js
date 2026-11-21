const BASE = import.meta.env.VITE_API_URL ?? '/api';

async function getJson(path) {
  const response = await fetch(`${BASE}${path}`);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

export const listArticles = (lang, type) =>
  getJson(`/public/articles?lang=${encodeURIComponent(lang)}${type ? `&type=${type}` : ''}`);

export const getArticleBySlug = (slug, lang) =>
  getJson(`/public/articles/slug/${encodeURIComponent(slug)}?lang=${encodeURIComponent(lang)}`);
