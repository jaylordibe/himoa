import { Controller, Get, Param, Query } from '@nestjs/common';
import { ArticleType } from '@prisma/client';
import { ArticlesService } from './articles.service';
import { ArticleResponse, ArticleSummaryResponse } from './article.response';

@Controller('public/articles')
export class ArticlesController {
  constructor(private readonly articles: ArticlesService) {}

  // Latest published articles in one language, optionally of one type.
  @Get()
  list(
    @Query('lang') lang: string,
    @Query('type') type?: ArticleType,
  ): Promise<ArticleSummaryResponse[]> {
    return this.articles.listLatest(lang, type);
  }

  // The article page. Both consumers open an article by slug.
  @Get('slug/:slug')
  bySlug(
    @Param('slug') slug: string,
    @Query('lang') lang: string,
  ): Promise<ArticleResponse> {
    return this.articles.findPublished({ slug_locale: { slug, locale: lang } });
  }

  // Kept for links shared before slugs existed.
  @Get(':id')
  byId(@Param('id') id: string): Promise<ArticleResponse> {
    return this.articles.findPublished({ id });
  }
}
