import apiClient from './api';
import type {
  ReportToKnowledgeInput,
  ReportToKnowledgeResult,
  TopicItem,
  TopicPage,
  TopicPick,
  TopicSource,
  VideoImportInput,
  VideoImportResult,
} from '../types/topic';

interface Envelope<T> {
  code: number;
  data: T;
  msg?: string;
}

function unwrap<T>(response: { data: Envelope<T> }): T {
  if (response.data?.code !== 200)
    throw new Error(response.data?.msg || '情报台请求失败，请重试');
  return response.data.data;
}

const base = '/api/aiTopics';

export const topicAPI = {
  listSources: (signal?: AbortSignal): Promise<{ items: TopicSource[] }> =>
    apiClient.get<Envelope<{ items: TopicSource[] }>>(`${base}/sources`, { signal }).then(unwrap),
  createSource: (input: { name: string; url: string; type?: 'rss' | 'wechat' }): Promise<TopicSource> =>
    apiClient.post<Envelope<TopicSource>>(`${base}/sources`, input).then(unwrap),
  removeSource: (id: string): Promise<{ id: string; deleted: boolean }> =>
    apiClient
      .delete<Envelope<{ id: string; deleted: boolean }>>(`${base}/sources/${encodeURIComponent(id)}`)
      .then(unwrap),
  refreshSource: (id: string): Promise<{ fetched: number; created: number }> =>
    apiClient
      .post<Envelope<{ fetched: number; created: number }>>(
        `${base}/sources/${encodeURIComponent(id)}/refresh`,
        {}
      )
      .then(unwrap),
  importTopics: (input: { name: string; text: string }): Promise<{ total: number; created: number }> =>
    apiClient.post<Envelope<{ total: number; created: number }>>(`${base}/import`, input).then(unwrap),
  importVideos: (input: VideoImportInput): Promise<VideoImportResult> =>
    apiClient.post<Envelope<VideoImportResult>>(`${base}/videos/import`, input, { timeout: 120000 }).then(unwrap),
  reportToKnowledge: (input: ReportToKnowledgeInput): Promise<ReportToKnowledgeResult> =>
    apiClient.post<Envelope<ReportToKnowledgeResult>>(`${base}/report-to-knowledge`, input, { timeout: 180000 }).then(unwrap),
  listItems: (
    params: { page?: number; pageSize?: number; search?: string; sourceId?: string; kind?: 'topic' | 'video' } = {},
    signal?: AbortSignal
  ): Promise<TopicPage<TopicItem>> =>
    apiClient.get<Envelope<TopicPage<TopicItem>>>(`${base}/items`, { params, signal }).then(unwrap),
  convertItem: (id: string, agentId: string): Promise<TopicPick> =>
    apiClient
      .post<Envelope<TopicPick>>(`${base}/items/${encodeURIComponent(id)}/convert`, { agentId })
      .then(unwrap),
  listPicks: (signal?: AbortSignal): Promise<TopicPage<TopicPick>> =>
    apiClient
      .get<Envelope<TopicPage<TopicPick>>>(`${base}/picks`, { params: { page: 1, pageSize: 50 }, signal })
      .then(unwrap),
  createProject: (pickId: string): Promise<{ projectId: string; agentId: string }> =>
    apiClient
      .post<Envelope<{ projectId: string; agentId: string }>>(
        `${base}/picks/${encodeURIComponent(pickId)}/create`,
        {}
      )
      .then(unwrap),
  toComic: (itemId: string): Promise<{ projectId: string; agentId: string }> =>
    apiClient
      .post<Envelope<{ projectId: string; agentId: string }>>(
        `/api/aiAgents/wechat/topics/${encodeURIComponent(itemId)}/to-comic`,
        {}
      )
      .then(unwrap),
};
