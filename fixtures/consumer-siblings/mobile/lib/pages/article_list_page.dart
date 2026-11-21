import 'package:flutter/material.dart';

import '../api/articles_api.dart';
import 'article_details_page.dart';

class ArticleListPage extends StatefulWidget {
  const ArticleListPage({super.key, required this.api, required this.lang});

  final ArticlesApi api;
  final String lang;

  @override
  State<ArticleListPage> createState() => _ArticleListPageState();
}

class _ArticleListPageState extends State<ArticleListPage> {
  late Future<List<Map<String, dynamic>>> _articles;

  @override
  void initState() {
    super.initState();
    _articles = widget.api.listArticles(widget.lang);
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
                  builder: (_) => ArticleDetailsPage(api: widget.api, slug: a['slug'] as String, lang: widget.lang),
                )),
              ),
          ],
        );
      },
    );
  }
}
