export interface AgentScriptSummary {
  id: string;
  name: string;
  tags: string[];
  agentId: string;
  sourceProjectId: string;
  title: string;
  summary: string;
  sceneCount: number;
  character: string;
  style: string;
  revision: number;
  createdAt: string;
  updatedAt: string;
}

export interface AgentScriptDetail extends AgentScriptSummary {
  snapshot: {
    draft?: Record<string, unknown>;
    settings?: Record<string, unknown>;
    agentId?: string;
  };
  characterIds: string[];
}

export interface ScriptPage {
  items: AgentScriptSummary[];
  total: number;
  page: number;
  pageSize: number;
}

export interface ApplyResult {
  projectId: string;
  adjusted: boolean;
  sceneCount: number;
}
