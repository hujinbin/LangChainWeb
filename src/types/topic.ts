export interface TopicSource {
  id: string;
  type: 'rss' | 'wechat' | 'video';
  name: string;
  url: string;
  enabled: boolean;
  lastFetchedAt: string | null;
  lastError: string;
}

export interface TopicMetrics {
  plays: number;
  likes: number;
  comments: number;
  shares: number;
}

export interface TopicComment {
  author: string;
  text: string;
  likes: number;
}

export interface TopicItem {
  id: string;
  sourceId: string;
  sourceName: string;
  title: string;
  link: string;
  summary: string;
  publishedAt: string | null;
  createdAt: string;
  kind?: 'topic' | 'video';
  keyword?: string;
  metrics?: TopicMetrics;
  comments?: TopicComment[];
}

export interface VideoImportInput {
  name?: string;
  keyword?: string;
  text: string;
}

export interface VideoImportResult {
  total: number;
  created: number;
  keyword: string;
}

export interface ReportToKnowledgeInput {
  datasetId?: string;
  keyword?: string;
  name?: string;
  itemIds?: string[];
}

export interface ReportToKnowledgeResult {
  datasetId: string;
  documentId: string;
  name: string;
  itemCount: number;
  pickCount: number;
  characters: number;
  reportText: string;
}

export interface TopicPick {
  id: string;
  itemId: string;
  agentId: string;
  title: string;
  hook: string;
  audience: string;
  angle: string;
  brief: string;
  createdAt: string;
}

export interface TopicPage<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}
