export interface TopicSource {
  id: string;
  type: 'rss' | 'wechat';
  name: string;
  url: string;
  enabled: boolean;
  lastFetchedAt: string | null;
  lastError: string;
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
