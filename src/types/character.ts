export interface AgentCharacter {
  id: string;
  name: string;
  description: string;
  appearance: string;
  style: string;
  tags: string[];
  referenceAssetId: string;
  referenceUrl: string;
  hasReference: boolean;
  sourceProjectId: string;
  revision: number;
  createdAt: string;
  updatedAt: string;
}

export interface CharacterPage {
  items: AgentCharacter[];
  total: number;
  page: number;
  pageSize: number;
}

export interface CharacterInput {
  name: string;
  description?: string;
  appearance?: string;
  style?: string;
  tags?: string[];
  revision?: number;
}
