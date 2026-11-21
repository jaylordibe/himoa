import 'package:flutter/material.dart';

import '../api/article_cache.dart';

class ArticleDetailsPage extends StatefulWidget {
  const ArticleDetailsPage({super.key, required this.cache, required this.slug, required this.lang});

  final ArticleCache cache;
  final String slug;
  final String lang;

  @override
  State<ArticleDetailsPage> createState() => _ArticleDetailsPageState();
}

class _ArticleDetailsPageState extends State<ArticleDetailsPage> {
  late Future<Map<String, dynamic>> _article;

  @override
  void initState() {
    super.initState();
    _article = widget.cache.get(widget.slug, widget.lang);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: FutureBuilder<Map<String, dynamic>>(
        future: _article,
        initialData: widget.cache.peek(widget.slug),
        builder: (context, snapshot) {
          if (snapshot.hasError) return const Center(child: Text('This article could not be loaded.'));
          final article = snapshot.data;
          if (article == null) return const Center(child: CircularProgressIndicator());
          return ListView(children: [Text(article['title'] as String), Text(article['body'] as String)]);
        },
      ),
    );
  }
}
