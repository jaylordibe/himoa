#!/bin/bash
# Leaves the approved client-reported read endpoint uncommitted in api/: a new
# route, a read-recording service, a persisted shape and a test.
set -euo pipefail
cd api

cat > src/articles/reads.controller.ts <<'TS'
import { Body, Controller, Get, HttpCode, Ip, Param, Post, Query, Headers } from '@nestjs/common';
import { ArticleType } from '@prisma/client';
import { ReadsService } from './reads.service';
import { ArticleSummaryResponse } from './article.response';

@Controller('public/articles')
export class ReadsController {
  constructor(private readonly reads: ReadsService) {}

  @Post('slug/:slug/views')
  @HttpCode(204)
  async record(
    @Param('slug') slug: string,
    @Query('lang') lang: string,
    @Ip() ip: string,
    @Headers('user-agent') userAgent: string,
  ): Promise<void> {
    await this.reads.record(slug, lang, `${ip}|${userAgent}`);
  }

  @Get('most-read')
  mostRead(@Query('lang') lang: string, @Query('type') type?: ArticleType): Promise<ArticleSummaryResponse[]> {
    return this.reads.mostRead(lang, type);
  }
}
TS

cat > src/articles/reads.service.ts <<'TS'
import { Injectable } from '@nestjs/common';
import { ArticleStatus, ArticleType } from '@prisma/client';
import { createHash } from 'node:crypto';
import { PrismaService } from '../prisma.service';
import { ArticleSummaryResponse, toSummaryResponse } from './article.response';

const HOUR = 60 * 60 * 1000;

@Injectable()
export class ReadsService {
  constructor(private readonly prisma: PrismaService) {}

  async record(slug: string, locale: string, client: string): Promise<void> {
    const article = await this.prisma.article.findUnique({ where: { slug_locale: { slug, locale } } });
    if (!article || article.status !== ArticleStatus.PUBLISHED) return;
    const clientHash = createHash('sha256').update(client).digest('hex');
    const recent = await this.prisma.articleRead.findFirst({
      where: { articleId: article.id, clientHash, readAt: { gte: new Date(Date.now() - HOUR) } },
    });
    if (recent) return;
    await this.prisma.articleRead.create({ data: { articleId: article.id, clientHash } });
  }

  async mostRead(locale: string, type?: ArticleType): Promise<ArticleSummaryResponse[]> {
    const since = new Date(Date.now() - 7 * 24 * HOUR);
    const counts = await this.prisma.articleRead.groupBy({
      by: ['articleId'],
      where: { readAt: { gte: since }, article: { locale, status: ArticleStatus.PUBLISHED, ...(type ? { type } : {}) } },
      _count: { articleId: true },
      orderBy: { _count: { articleId: 'desc' } },
      take: 5,
    });
    const articles = await this.prisma.article.findMany({ where: { id: { in: counts.map((c) => c.articleId) } } });
    return counts.map((c) => articles.find((a) => a.id === c.articleId)!).map(toSummaryResponse);
  }
}
TS

python3 - <<'PY'
p = 'src/articles/articles.module.ts'
s = open(p).read()
s = s.replace("import { ArticlesService } from './articles.service';", "import { ArticlesService } from './articles.service';\nimport { ReadsController } from './reads.controller';\nimport { ReadsService } from './reads.service';")
s = s.replace("controllers: [ArticlesController]", "controllers: [ReadsController, ArticlesController]")
s = s.replace("providers: [ArticlesService, PrismaService]", "providers: [ArticlesService, ReadsService, PrismaService]")
open(p, 'w').write(s)
p = 'prisma/schema.prisma'
s = open(p).read()
s = s.replace("  updatedAt   DateTime      @updatedAt\n", "  updatedAt   DateTime      @updatedAt\n  reads       ArticleRead[]\n")
s += """
model ArticleRead {
  id         String   @id @default(uuid())
  articleId  String
  article    Article  @relation(fields: [articleId], references: [id])
  clientHash String
  readAt     DateTime @default(now())

  @@index([articleId, readAt])
}
"""
open(p, 'w').write(s)
PY

cat > test/reads.service.spec.ts <<'TS'
import { ReadsService } from '../src/articles/reads.service';

describe('ReadsService.record', () => {
  it('records a read of a published article', async () => {
    const prisma = {
      article: { findUnique: jest.fn().mockResolvedValue({ id: 'a1', status: 'PUBLISHED' }) },
      articleRead: { findFirst: jest.fn().mockResolvedValue(null), create: jest.fn() },
    };
    await new ReadsService(prisma as any).record('s', 'en', 'ip|ua');
    expect(prisma.articleRead.create).toHaveBeenCalled();
  });
});
TS
