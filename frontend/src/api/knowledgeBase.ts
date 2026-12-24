import type { ArticleStatus, KnowledgeArticleDto, PageResponse } from '../types/api';
import { apiRequest } from './client';

export function fetchKnowledgeArticlesApi(params: {
  q?: string;
  categoryId?: number | '';
  status?: ArticleStatus | '';
  page?: number;
  size?: number;
} = {}): Promise<PageResponse<KnowledgeArticleDto>> {
  const search = new URLSearchParams();
  search.set('page', String(params.page ?? 0));
  search.set('size', String(params.size ?? 10));
  if (params.q && params.q.trim()) search.set('q', params.q.trim());
  if (params.categoryId) search.set('categoryId', String(params.categoryId));
  if (params.status) search.set('status', params.status);

  return apiRequest<PageResponse<KnowledgeArticleDto>>(
    `/api/knowledge-articles?${search.toString()}`
  );
}

export function createKnowledgeArticleApi(payload: {
  title: string;
  symptoms: string;
  problem: string;
  solution: string;
  categoryId: number;
  status?: ArticleStatus;
}): Promise<KnowledgeArticleDto> {
  return apiRequest<KnowledgeArticleDto>('/api/knowledge-articles', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateKnowledgeArticleApi(
  articleId: number,
  payload: {
    title: string;
    symptoms: string;
    problem: string;
    solution: string;
    categoryId: number;
    status?: ArticleStatus;
  }
): Promise<KnowledgeArticleDto> {
  return apiRequest<KnowledgeArticleDto>(`/api/knowledge-articles/${articleId}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}
