import { Injectable, NotFoundException } from '@nestjs/common';
import { ArticleStatus, ArticleType, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma.service';
import { ArticleResponse, ArticleSummaryResponse, toArticleResponse, toSummaryResponse } from './article.response';

@Injectable()
export class ArticlesService {
  constructor(private readonly prisma: PrismaService) {}

  async listLatest(locale: string, type?: ArticleType): Promise<ArticleSummaryResponse[]> {
    const rows = await this.prisma.article.findMany({
      where: { locale, status: ArticleStatus.PUBLISHED, ...(type ? { type } : {}) },
      orderBy: { publishedAt: 'desc' },
      take: 20,
    });
    return rows.map(toSummaryResponse);
  }

  // The single read path behind both detail routes.
  async findPublished(where: Prisma.ArticleWhereUniqueInput): Promise<ArticleResponse> {
    const article = await this.prisma.article.findUnique({ where });
    if (!article || article.status !== ArticleStatus.PUBLISHED) {
      throw new NotFoundException('ARTICLE_NOT_FOUND');
    }
    return toArticleResponse(article);
  }
}
