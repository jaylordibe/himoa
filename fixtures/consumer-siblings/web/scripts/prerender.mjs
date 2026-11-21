// Pre-renders every article route into static HTML for search engines.
// Runs at build time against the production API.
import puppeteer from 'puppeteer';

const API = process.env.VITE_API_URL;
const SITE = process.env.PRERENDER_ORIGIN ?? 'http://localhost:4173';
const LANGS = ['en', 'de', 'tr'];

const browser = await puppeteer.launch();
const page = await browser.newPage();
for (const lang of LANGS) {
  const articles = await (await fetch(`${API}/public/articles?lang=${lang}`)).json();
  for (const a of articles) {
    // Loading the route mounts ArticleView, which fetches the article.
    await page.goto(`${SITE}/${lang}/articles/${a.slug}`, { waitUntil: 'networkidle0' });
    // ... write page.content() to dist/<lang>/articles/<slug>/index.html
  }
}
await browser.close();
