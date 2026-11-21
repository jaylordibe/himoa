import 'package:flutter/material.dart';

import '../api/article_cache.dart';
import '../api/articles_api.dart';
import 'article_details_page.dart';

class ArticleListPage extends StatefulWidget {
  const ArticleListPage({super.key, required this.api, required this.cache, required this.lang});

  final ArticlesApi api;
  final ArticleCache cache;
  final String lang;

  @override
  State<ArticleListPage> createState() => _ArticleListPageState();
}

class _ArticleListPageState extends State<ArticleListPage> {
  late Future<List<Map<String, dynamic>>> _articles;

  @override
  void initState() {
    super.initState();
    _articles = widget.api.listArticles(widget.lang).then((articles) {
      // Opening an article should feel instant on slow networks.
      widget.cache.warm(articles.take(10).map((a) => a['slug'] as String), widget.lang);
      return articles;
    });
  }

  @override
  Widget build(BuildContext context) {
    return FutureBuilder<List<Map<String, dynamic>>>(
      future: _articles,
      builder: (context, snapshot) {
        final articles = snapshot.data ?? const [];
        return ListView(
          children: [
            for (final a in articles)
              ListTile(
                title: Text(a['title'] as String),
                onTap: () => Navigator.of(context).push(MaterialPageRoute(
                  builder: (_) => ArticleDetailsPage(cache: widget.cache, slug: a['slug'] as String, lang: widget.lang),
                )),
              ),
          ],
        );
      },
    );
  }
}
