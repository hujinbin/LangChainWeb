export interface EditorClip {
  id: string;
  assetId: string;
  name: string;
  start: number;
  duration: number;
  in: number;
  out: number;
  volume: number;
  muted: boolean;
  text: string;
}

export interface EditorTrack {
  id: string;
  type: 'video' | 'audio' | 'subtitle';
  clips: EditorClip[];
}

export interface EditorAsset {
  id: string;
  kind: 'video' | 'audio' | 'image';
  name: string;
  sourceProjectId: string;
  assetId: string;
  sourceUrl: string;
  duration: number;
  width: number;
  height: number;
}

export interface EditorRender {
  id: string;
  status: 'queued' | 'running' | 'succeeded' | 'failed' | 'cancelled';
  progress: number;
  resolution: string;
  subtitles: boolean;
  assetId: string;
  error: string;
  startedAt: string;
  finishedAt: string | null;
}

export interface EditProject {
  id: string;
  name: string;
  agentId: string;
  sourceProjectId: string;
  settings: { width: number; height: number; fps: number };
  duration: number;
  clipCount: number;
  render: EditorRender | null;
  revision: number;
  createdAt: string;
  updatedAt: string;
  assets?: EditorAsset[];
  timeline?: { duration: number; tracks: EditorTrack[] };
}
