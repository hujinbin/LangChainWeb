import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  FiArrowLeft,
  FiDownload,
  FiPause,
  FiPlay,
  FiSave,
  FiScissors,
  FiTrash2,
} from 'react-icons/fi';
import { editorAPI } from '../../services/editorApi';
import type { EditProject, EditorClip, EditorTrack } from '../../types/editor';
import { errorMessage } from './AgentShared';
import '../Agents/CharacterLibrary.css';
import './EditStudio.css';

function cloneTimeline(timeline: EditProject['timeline']): { duration: number; tracks: EditorTrack[] } {
  return JSON.parse(JSON.stringify(timeline || { duration: 0, tracks: [] }));
}
function relayout(clips: EditorClip[]): EditorClip[] {
  let cursor = 0;
  return [...clips]
    .sort((a, b) => a.start - b.start)
    .map((clip) => {
      const next = { ...clip, start: cursor };
      cursor += clip.duration;
      return next;
    });
}
function timelineDuration(clips: EditorClip[]): number {
  return clips.reduce((max, clip) => Math.max(max, clip.start + clip.duration), 0);
}
function clock(value: number): string {
  const total = Math.max(0, Math.round(value));
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

export default function EditStudio(): React.JSX.Element {
  const { id = '' } = useParams();
  const [project, setProject] = useState<EditProject | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const [selectedClip, setSelectedClip] = useState('');
  const [selectedSubtitle, setSelectedSubtitle] = useState('');
  const [videoUrls, setVideoUrls] = useState<Record<string, string>>({});
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [resolution, setResolution] = useState<'720p' | '1080p'>('1080p');
  const [subtitlesOn, setSubtitlesOn] = useState(true);
  const videoRef = useRef<HTMLVideoElement>(null);

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError('');
    try {
      const next = await editorAPI.create(id);
      if (!signal?.aborted) setProject(next);
    } catch (failure) {
      if (!signal?.aborted) setError(errorMessage(failure));
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const assetKey = useMemo(
    () => (project?.assets || []).map((asset) => asset.id).join(','),
    [project?.assets]
  );

  useEffect(() => {
    if (!project?.assets?.length) return;
    const controller = new AbortController();
    const created: string[] = [];
    (async () => {
      for (const asset of project.assets || []) {
        try {
          const response = await editorAPI.asset(project.id, asset.id, controller.signal);
          if (controller.signal.aborted) break;
          const url = URL.createObjectURL(response.data);
          created.push(url);
          setVideoUrls((previous) => ({ ...previous, [asset.id]: url }));
        } catch {
          /* 单个素材失败不阻塞其他片段 */
        }
      }
    })();
    return () => {
      controller.abort();
      created.forEach((url) => URL.revokeObjectURL(url));
      setVideoUrls({});
    };
  }, [project?.id, project?.assets, assetKey]);

  const renderProjectId = project?.id;
  const renderStatus = project?.render?.status;

  useEffect(() => {
    if (!renderProjectId || !renderStatus || !['queued', 'running'].includes(renderStatus)) return;
    const timer = window.setInterval(() => {
      editorAPI
        .status(renderProjectId)
        .then((result) => setProject((value) => (value ? { ...value, render: result.render } : value)))
        .catch(() => {});
    }, 2000);
    return () => window.clearInterval(timer);
  }, [renderProjectId, renderStatus]);

  const videoTrack = project?.timeline?.tracks.find((track) => track.type === 'video');
  const subtitleTrack = project?.timeline?.tracks.find((track) => track.type === 'subtitle');
  const clips = useMemo(
    () => [...(videoTrack?.clips || [])].sort((a, b) => a.start - b.start),
    [videoTrack?.clips]
  );
  const activeClip = clips.find((clip) => clip.id === selectedClip) || clips[0] || null;
  const activeStart = activeClip?.start ?? 0;
  const activeIn = activeClip?.in ?? 0;
  const activeDuration = activeClip?.duration ?? 0;
  const activeId = activeClip?.id ?? '';
  const totalDuration = project?.timeline?.duration || 0;

  useEffect(() => {
    if (!activeClip && clips.length) setSelectedClip(clips[0].id);
  }, [activeClip, clips]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !activeClip) return;
    video.currentTime = activeClip.in;
    setCurrent(activeClip.start);
  }, [activeClip]);

  const mutateTimeline = (mutator: (tracks: EditorTrack[]) => EditorTrack[]) => {
    setProject((value) => {
      if (!value?.timeline) return value;
      const timeline = cloneTimeline(value.timeline);
      timeline.tracks = mutator(timeline.tracks);
      return { ...value, timeline: { ...timeline, duration: timelineDuration(timeline.tracks.find((track) => track.type === 'video')?.clips || []) } };
    });
  };

  const updateClip = (clipId: string, changes: Partial<EditorClip>) => {
    mutateTimeline((tracks) => tracks.map((track) => track.type === 'video'
      ? { ...track, clips: track.clips.map((clip) => clip.id === clipId ? { ...clip, ...changes } : clip) }
      : track));
  };

  const updateSubtitle = (clipId: string, changes: Partial<EditorClip>) => {
    mutateTimeline((tracks) => tracks.map((track) => track.type === 'subtitle'
      ? { ...track, clips: track.clips.map((clip) => clip.id === clipId ? { ...clip, ...changes } : clip) }
      : track));
  };

  const moveClip = (clipId: string, direction: -1 | 1) => {
    const index = clips.findIndex((clip) => clip.id === clipId);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= clips.length) return;
    const next = [...clips];
    [next[index], next[target]] = [next[target], next[index]];
    mutateTimeline((tracks) => tracks.map((track) => track.type === 'video'
      ? { ...track, clips: relayout(next) }
      : track));
  };

  const removeClip = (clipId: string) => {
    if (clips.length <= 1) {
      setError('至少保留一个片段');
      return;
    }
    mutateTimeline((tracks) => tracks.map((track) => track.type === 'video'
      ? { ...track, clips: relayout(track.clips.filter((clip) => clip.id !== clipId)) }
      : track));
    setSelectedClip('');
  };

  const splitClip = (clip: EditorClip) => {
    if (clip.duration < 0.6) {
      setError('片段太短，无法分割');
      return;
    }
    const half = clip.duration / 2;
    const first = { ...clip, duration: half, out: clip.in + half };
    const second = {
      ...clip,
      id: `${clip.id}-b${Date.now().toString(36)}`,
      in: clip.in + half,
      out: clip.in + clip.duration,
      duration: half,
    };
    mutateTimeline((tracks) => tracks.map((track) => track.type === 'video'
      ? { ...track, clips: relayout(track.clips.flatMap((item) => item.id === clip.id ? [first, second] : [item])) }
      : track));
  };

  const save = async () => {
    if (!project?.timeline) return;
    setSaving(true);
    setError('');
    try {
      const updated = await editorAPI.update(project.id, {
        timeline: project.timeline,
        revision: project.revision,
      });
      setProject(updated);
      setNotice('已保存');
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setSaving(false);
    }
  };

  const startRender = async () => {
    if (!project) return;
    setError('');
    try {
      const updated = await editorAPI.render(project.id, { resolution, subtitles: subtitlesOn });
      setProject(updated);
      setNotice('渲染已开始，可继续编辑，完成后会显示下载按钮');
    } catch (failure) {
      setError(errorMessage(failure));
    }
  };

  const download = async () => {
    if (!project) return;
    try {
      const response = await editorAPI.exportVideo(project.id);
      const url = URL.createObjectURL(response.data);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${project.name || '成片'}.mp4`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (failure) {
      setError(errorMessage(failure));
    }
  };

  const activeSubtitle = subtitleTrack?.clips.find((clip) => clip.id === selectedSubtitle) || null;
  const visibleSubtitle = subtitlesOn
    ? (subtitleTrack?.clips || []).find((clip) => current >= clip.start && current < clip.start + clip.duration)
    : null;

  if (loading) {
    return <main className="agent-page"><div className="agent-empty"><p>正在准备剪辑工程…</p></div></main>;
  }
  if (!project) {
    return (
      <main className="agent-page">
        <div className="agent-empty">
          <p>{error || '剪辑工程不可用'}</p>
          <Link className="btn btn-default" to={`/agents/${id}`}>返回作品</Link>
        </div>
      </main>
    );
  }

  const rendering = Boolean(project.render && ['queued', 'running'].includes(project.render.status));

  return (
    <main className="agent-page edit-page">
      <header className="edit-header">
        <div>
          <Link className="btn btn-default" to={`/agents/${project.sourceProjectId || id}`}>
            <FiArrowLeft /> 返回作品
          </Link>
          <h1>{project.name}</h1>
          <small>{clock(totalDuration)} · {clips.length} 个片段 · {project.settings.width}×{project.settings.height}</small>
        </div>
        <div className="edit-actions">
          <select value={resolution} onChange={(event) => setResolution(event.target.value as '720p' | '1080p')}>
            <option value="1080p">1080P</option>
            <option value="720p">720P</option>
          </select>
          <label className="edit-inline">
            <input type="checkbox" checked={subtitlesOn} onChange={(event) => setSubtitlesOn(event.target.checked)} />
            烧录字幕
          </label>
          <button className="btn btn-default" type="button" onClick={() => void save()} disabled={saving}>
            <FiSave /> {saving ? '保存中…' : '保存'}
          </button>
          <button className="btn btn-primary" type="button" onClick={() => void startRender()} disabled={rendering}>
            {rendering ? `渲染中 ${project.render?.progress || 0}%` : '导出 MP4'}
          </button>
          {project.render?.status === 'succeeded' && (
            <button className="btn btn-primary" type="button" onClick={() => void download()}>
              <FiDownload /> 下载成片
            </button>
          )}
        </div>
      </header>

      {notice && <div className="agent-notice">{notice}</div>}
      {error && <div className="agent-error" role="alert">{error}</div>}
      {project.render?.status === 'failed' && (
        <div className="agent-error" role="alert">渲染失败：{project.render.error || '请重试'}</div>
      )}

      <section className="edit-preview">
        <div className="edit-player">
          {activeClip && videoUrls[activeClip.assetId] ? (
            <video
              ref={videoRef}
              src={videoUrls[activeClip.assetId]}
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
              onTimeUpdate={(event) => {
                const video = event.currentTarget;
                setCurrent(activeStart + Math.max(0, video.currentTime - activeIn));
                if (video.currentTime >= activeIn + activeDuration) {
                  const index = clips.findIndex((clip) => clip.id === activeId);
                  const next = clips[index + 1];
                  if (next) {
                    setSelectedClip(next.id);
                    window.setTimeout(() => { void videoRef.current?.play(); }, 60);
                  } else {
                    video.pause();
                    video.currentTime = activeIn;
                  }
                }
              }}
            />
          ) : (
            <div className="edit-player-empty">素材加载中…</div>
          )}
          {visibleSubtitle && <div className="edit-subtitle">{visibleSubtitle.text}</div>}
        </div>
        <div className="edit-controls">
          <button className="btn btn-default" type="button" disabled={!activeClip}
            onClick={() => {
              const video = videoRef.current;
              if (!video) return;
              if (video.paused) void video.play();
              else video.pause();
            }}>
            {playing ? <FiPause /> : <FiPlay />} {playing ? '暂停' : '播放'}
          </button>
          <span className="edit-time">{clock(current)} / {clock(totalDuration)}</span>
          {activeClip && <span className="edit-active">第 {clips.findIndex((clip) => clip.id === activeClip.id) + 1} 段</span>}
        </div>
      </section>

      <section className="edit-timeline">
        <header>
          <h2>时间线</h2>
          <div className="edit-clip-actions">
            <button className="btn btn-default" type="button" disabled={!activeClip}
              onClick={() => activeClip && moveClip(activeClip.id, -1)}>前移</button>
            <button className="btn btn-default" type="button" disabled={!activeClip}
              onClick={() => activeClip && moveClip(activeClip.id, 1)}>后移</button>
            <button className="btn btn-default" type="button" disabled={!activeClip}
              onClick={() => activeClip && splitClip(activeClip)}><FiScissors /> 分割</button>
            <button className="btn btn-default" type="button" disabled={!activeClip}
              onClick={() => activeClip && removeClip(activeClip.id)}><FiTrash2 /> 删除</button>
          </div>
        </header>
        <div className="edit-track">
          {clips.map((clip, index) => (
            <button
              key={clip.id}
              type="button"
              className={`edit-clip ${clip.id === activeClip?.id ? 'is-active' : ''}`}
              style={{ flexGrow: Math.max(0.4, clip.duration) }}
              onClick={() => setSelectedClip(clip.id)}
              title={`${clip.name} · ${clip.duration.toFixed(1)}s`}
            >
              <span>分镜 {index + 1}</span>
              <small>{clip.duration.toFixed(1)}s</small>
            </button>
          ))}
        </div>
        <div className="edit-track edit-track-subtitle">
          {(subtitleTrack?.clips || []).map((clip, index) => (
            <button
              key={clip.id}
              type="button"
              className={`edit-clip edit-clip-sub ${clip.id === selectedSubtitle ? 'is-active' : ''}`}
              style={{ flexGrow: Math.max(0.4, clip.duration) }}
              onClick={() => setSelectedSubtitle(clip.id)}
            >
              <span>{clip.text || `字幕 ${index + 1}`}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="edit-properties">
        <h2>片段属性</h2>
        {activeClip ? (
          <div className="edit-form">
            <label>入点（秒）
              <input type="number" step="0.1" min={0} value={activeClip.in}
                onChange={(event) => updateClip(activeClip.id, { in: Number(event.target.value) })} />
            </label>
            <label>时长（秒）
              <input type="number" step="0.1" min={0.2} value={activeClip.duration}
                onChange={(event) => updateClip(activeClip.id, { duration: Math.max(0.2, Number(event.target.value)) })} />
            </label>
            <label>音量（%）
              <input type="number" step="5" min={0} max={200} value={activeClip.volume}
                onChange={(event) => updateClip(activeClip.id, { volume: Number(event.target.value) })} />
            </label>
            <label className="edit-inline">
              <input type="checkbox" checked={activeClip.muted}
                onChange={(event) => updateClip(activeClip.id, { muted: event.target.checked })} />
              静音
            </label>
          </div>
        ) : <p>选择一个视频片段</p>}
        {activeSubtitle ? (
          <div className="edit-form">
            <label className="edit-wide">字幕文案
              <textarea rows={2} maxLength={500} value={activeSubtitle.text}
                onChange={(event) => updateSubtitle(activeSubtitle.id, { text: event.target.value })} />
            </label>
            <label>开始（秒）
              <input type="number" step="0.1" min={0} value={activeSubtitle.start}
                onChange={(event) => updateSubtitle(activeSubtitle.id, { start: Number(event.target.value) })} />
            </label>
            <label>时长（秒）
              <input type="number" step="0.1" min={0.2} value={activeSubtitle.duration}
                onChange={(event) => updateSubtitle(activeSubtitle.id, { duration: Math.max(0.2, Number(event.target.value)) })} />
            </label>
          </div>
        ) : <p>点击字幕条可编辑文案与时间</p>}
      </section>
    </main>
  );
}
