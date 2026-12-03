import apiClient from './api';
import type { EditProject, EditorClip, EditorTrack } from '../types/editor';

interface Envelope<T> {
  code: number;
  data: T;
  msg?: string;
}

function unwrap<T>(response: { data: Envelope<T> }): T {
  if (response.data?.code !== 200)
    throw new Error(response.data?.msg || '剪辑请求失败，请重试');
  return response.data.data;
}

const base = '/api/aiAgents/editor/projects';

export interface TimelinePayload {
  duration: number;
  tracks: EditorTrack[];
}

export const editorAPI = {
  create: (projectId: string): Promise<EditProject> =>
    apiClient
      .post<Envelope<EditProject>>(`/api/aiAgents/projects/${encodeURIComponent(projectId)}/editor`, {})
      .then(unwrap),
  list: (signal?: AbortSignal): Promise<{ items: EditProject[]; total: number }> =>
    apiClient.get<Envelope<{ items: EditProject[]; total: number }>>(base, { signal }).then(unwrap),
  get: (id: string, signal?: AbortSignal): Promise<EditProject> =>
    apiClient.get<Envelope<EditProject>>(`${base}/${encodeURIComponent(id)}`, { signal }).then(unwrap),
  update: (
    id: string,
    data: { name?: string; timeline?: TimelinePayload; revision?: number }
  ): Promise<EditProject> =>
    apiClient.patch<Envelope<EditProject>>(`${base}/${encodeURIComponent(id)}`, data).then(unwrap),
  remove: (id: string): Promise<{ id: string; deleted: boolean }> =>
    apiClient
      .delete<Envelope<{ id: string; deleted: boolean }>>(`${base}/${encodeURIComponent(id)}`)
      .then(unwrap),
  render: (
    id: string,
    options: { resolution?: '720p' | '1080p'; subtitles?: boolean } = {}
  ): Promise<EditProject> =>
    apiClient
      .post<Envelope<EditProject>>(`${base}/${encodeURIComponent(id)}/render`, options)
      .then(unwrap),
  status: (id: string): Promise<{ render: EditProject['render'] }> =>
    apiClient
      .get<Envelope<{ render: EditProject['render'] }>>(
        `${base}/${encodeURIComponent(id)}/render/status`
      )
      .then(unwrap),
  cancel: (id: string): Promise<{ cancelled: boolean }> =>
    apiClient
      .post<Envelope<{ cancelled: boolean }>>(
        `${base}/${encodeURIComponent(id)}/render/cancel`,
        {}
      )
      .then(unwrap),
  asset: (id: string, assetId: string, signal?: AbortSignal) =>
    apiClient.get<Blob>(
      `${base}/${encodeURIComponent(id)}/assets/${encodeURIComponent(assetId)}`,
      { responseType: 'blob', signal }
    ),
  exportVideo: (id: string) =>
    apiClient.get<Blob>(`${base}/${encodeURIComponent(id)}/export`, { responseType: 'blob' }),
};

export type { EditorClip, EditorTrack };
