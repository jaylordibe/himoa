import 'dart:convert';

import 'package:http/http.dart' as http;

class ArticlesApi {
  ArticlesApi(this.baseUrl, {http.Client? client}) : _client = client ?? http.Client();

  final String baseUrl;
  final http.Client _client;

  Future<List<Map<String, dynamic>>> listArticles(String lang) async {
    final response = await _client.get(Uri.parse('$baseUrl/public/articles?lang=$lang'));
    if (response.statusCode != 200) throw Exception('HTTP ${response.statusCode}');
    return (jsonDecode(response.body) as List).cast<Map<String, dynamic>>();
  }

  Future<Map<String, dynamic>> getArticleBySlug(String slug, String lang) async {
    final response = await _client.get(Uri.parse('$baseUrl/public/articles/slug/$slug?lang=$lang'));
    if (response.statusCode != 200) throw Exception('HTTP ${response.statusCode}');
    return jsonDecode(response.body) as Map<String, dynamic>;
  }
}
