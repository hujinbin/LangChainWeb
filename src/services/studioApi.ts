import apiClient from './api';

interface Envelope<T> {
  code: number;
  data: T;
  msg?: string;
}

function unwrap<T>(response: { data: Envelope<T> }): T {
  if (response.data?.code !== 200)
    throw new Error(response.data?.msg || '视频制作台请求失败，请重试');
  return response.data.data;
}

export interface StudioProject {
  id: string;
  name: string;
  agentId: string;
  sceneCount: number;
  videoCount: number;
  failedCount: number;
  jobStatus: string;
  jobStage: string;
  failedSceneIds: string[];
  updatedAt: string;
}

export interface StudioOverview {
  stats: {
    projects: number;
    scenes: number;
    videos: number;
    failed: number;
    running: number;
  };
  projects: StudioProject[];
}

export const studioAPI = {
  overview: (signal?: AbortSignal): Promise<StudioOverview> =>
    apiClient.get<Envelope<StudioOverview>>('/api/aiAgents/studio/overview', { signal }).then(unwrap),
};
