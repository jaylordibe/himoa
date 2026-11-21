import 'articles_api.dart';

/// Article bodies fetched ahead of navigation, kept for the app session.
class ArticleCache {
  ArticleCache(this.api);

  final ArticlesApi api;
  final Map<String, Map<String, dynamic>> _bySlug = {};

  Map<String, dynamic>? peek(String slug) => _bySlug[slug];

  Future<void> warm(Iterable<String> slugs, String lang) async {
    for (final slug in slugs) {
      if (_bySlug.containsKey(slug)) continue;
      try {
        _bySlug[slug] = await api.getArticleBySlug(slug, lang);
      } catch (_) {
        // A failed warm-up is retried by the details page on open.
      }
    }
  }

  Future<Map<String, dynamic>> get(String slug, String lang) async {
    final cached = _bySlug[slug];
    if (cached != null) return cached;
    final article = await api.getArticleBySlug(slug, lang);
    _bySlug[slug] = article;
    return article;
  }
}
