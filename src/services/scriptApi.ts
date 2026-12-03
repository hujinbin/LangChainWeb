import apiClient from './api';
import type {
  AgentScriptDetail,
  AgentScriptSummary,
  ApplyResult,
  ScriptPage,
} from '../types/script';

interface Envelope<T> {
  code: number;
  data: T;
  msg?: string;
}

function unwrap<T>(response: { data: Envelope<T> }): T {
  if (response.data?.code !== 200)
    throw new Error(response.data?.msg || '剧本库请求失败，请重试');
  return response.data.data;
}

export const scriptAPI = {
  list: (
    params: { page?: number; pageSize?: number; search?: string; agentId?: string } = {},
    signal?: AbortSignal
  ): Promise<ScriptPage> =>
    apiClient.get<Envelope<ScriptPage>>('/api/aiAgents/scripts', { params, signal }).then(unwrap),
  detail: (id: string): Promise<AgentScriptDetail> =>
    apiClient
      .get<Envelope<AgentScriptDetail>>(`/api/aiAgents/scripts/${encodeURIComponent(id)}`)
      .then(unwrap),
  saveFromProject: (
    projectId: string,
    input: { name?: string; tags?: string[] } = {}
  ): Promise<AgentScriptDetail> =>
    apiClient
      .post<Envelope<AgentScriptDetail>>(
        `/api/aiAgents/projects/${encodeURIComponent(projectId)}/scripts`,
        input
      )
      .then(unwrap),
  apply: (id: string, projectId: string): Promise<ApplyResult> =>
    apiClient
      .post<Envelope<ApplyResult>>(`/api/aiAgents/scripts/${encodeURIComponent(id)}/apply`, {
        projectId,
      })
      .then(unwrap),
  remove: (id: string): Promise<{ id: string; deleted: boolean }> =>
    apiClient
      .delete<Envelope<{ id: string; deleted: boolean }>>(
        `/api/aiAgents/scripts/${encodeURIComponent(id)}`
      )
      .then(unwrap),
};

export function scriptToMarkdown(script: AgentScriptDetail): string {
  const draft = (script.snapshot?.draft || {}) as Record<string, unknown>;
  const scenes = Array.isArray(draft.scenes) ? (draft.scenes as Record<string, unknown>[]) : [];
  const lines = [`# ${String(draft.title || script.name)}`, ''];
  if (draft.summary) lines.push(String(draft.summary), '');
  if (draft.character) lines.push('## 角色', '', String(draft.character), '');
  if (draft.style) lines.push('## 风格', '', String(draft.style), '');
  lines.push('## 分镜', '');
  scenes.forEach((scene, index) => {
    lines.push(`### ${index + 1}. ${String(scene.title || '未命名镜头')}`);
    if (scene.narration) lines.push('', `旁白：${String(scene.narration)}`);
    if (scene.prompt) lines.push('', `画面：${String(scene.prompt)}`);
    lines.push('');
  });
  return lines.join('\n');
}

export type { AgentScriptSummary };
