import { NotFoundException } from '@nestjs/common';
import { ArticlesService } from '../src/articles/articles.service';

describe('ArticlesService.findPublished', () => {
  const article = (status: string) => ({
    id: 'a1', slug: 's', locale: 'en', type: 'NEWS', status,
    title: 't', body: 'b', publishedAt: new Date('2026-01-01'), createdAt: new Date(), updatedAt: new Date(),
  });

  it('returns a published article', async () => {
    const prisma = { article: { findUnique: jest.fn().mockResolvedValue(article('PUBLISHED')) } };
    const service = new ArticlesService(prisma as any);
    await expect(service.findPublished({ id: 'a1' })).resolves.toMatchObject({ id: 'a1' });
  });

  it('hides a draft', async () => {
    const prisma = { article: { findUnique: jest.fn().mockResolvedValue(article('DRAFT')) } };
    const service = new ArticlesService(prisma as any);
    await expect(service.findPublished({ id: 'a1' })).rejects.toBeInstanceOf(NotFoundException);
  });
});
