import { Article, ArticleType } from '@prisma/client';

export interface ArticleSummaryResponse {
  id: string;
  slug: string;
  locale: string;
  type: ArticleType;
  title: string;
  publishedAt: string | null;
}

export interface ArticleResponse extends ArticleSummaryResponse {
  body: string;
}

export const toSummaryResponse = (a: Article): ArticleSummaryResponse => ({
  id: a.id,
  slug: a.slug,
  locale: a.locale,
  type: a.type,
  title: a.title,
  publishedAt: a.publishedAt ? a.publishedAt.toISOString() : null,
});

export const toArticleResponse = (a: Article): ArticleResponse => ({
  ...toSummaryResponse(a),
  body: a.body,
});
