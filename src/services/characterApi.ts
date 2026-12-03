import apiClient from './api';
import type {
  AgentCharacter,
  CharacterInput,
  CharacterPage,
} from '../types/character';

interface Envelope<T> {
  code: number;
  data: T;
  msg?: string;
}

function unwrap<T>(response: { data: Envelope<T> }): T {
  if (response.data?.code !== 200)
    throw new Error(response.data?.msg || '角色库请求失败，请重试');
  return response.data.data;
}

const base = '/api/aiAgents/characters';

export const characterAPI = {
  list: (
    params: { page?: number; pageSize?: number; search?: string; tag?: string } = {},
    signal?: AbortSignal
  ): Promise<CharacterPage> =>
    apiClient.get<Envelope<CharacterPage>>(base, { params, signal }).then(unwrap),
  create: (input: CharacterInput): Promise<AgentCharacter> =>
    apiClient.post<Envelope<AgentCharacter>>(base, input).then(unwrap),
  update: (id: string, input: CharacterInput): Promise<AgentCharacter> =>
    apiClient
      .patch<Envelope<AgentCharacter>>(`${base}/${encodeURIComponent(id)}`, input)
      .then(unwrap),
  remove: (id: string): Promise<{ id: string; deleted: boolean }> =>
    apiClient
      .delete<Envelope<{ id: string; deleted: boolean }>>(`${base}/${encodeURIComponent(id)}`)
      .then(unwrap),
  saveFromProject: (projectId: string): Promise<AgentCharacter> =>
    apiClient
      .post<Envelope<AgentCharacter>>(
        `/api/aiAgents/projects/${encodeURIComponent(projectId)}/character`,
        {}
      )
      .then(unwrap),
  uploadReference: (id: string, file: File): Promise<AgentCharacter> => {
    const form = new FormData();
    form.append('file', file);
    return apiClient
      .post<Envelope<AgentCharacter>>(`${base}/${encodeURIComponent(id)}/reference`, form)
      .then(unwrap);
  },
  asset: (id: string, assetId: string, signal?: AbortSignal) =>
    apiClient.get<Blob>(
      `${base}/${encodeURIComponent(id)}/assets/${encodeURIComponent(assetId)}`,
      { responseType: 'blob', signal }
    ),
};
