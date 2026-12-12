import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiArrowLeft, FiFilm, FiRefreshCw, FiScissors } from 'react-icons/fi';
import useAuthStore from '../../store/authStore';
import { agentAPI } from '../../services/agentApi';
import { studioAPI } from '../../services/studioApi';
import type { StudioOverview, StudioProject } from '../../services/studioApi';
import { errorMessage } from './AgentShared';
import './CharacterLibrary.css';
import './StudioPage.css';

const STATUS_LABELS: Record<string, string> = {
  queued: '排队中',
  running: '生成中',
  cancelling: '取消中',
  succeeded: '已完成',
  failed: '失败',
  cancelled: '已取消',
};

export default function StudioPage(): React.JSX.Element {
  const loggedIn = useAuthStore((state) => state.isLoggedIn);
  const [data, setData] = useState<StudioOverview | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');

  const load = useCallback(
    async (signal?: AbortSignal) => {
      if (!loggedIn) return;
      setLoading(true);
      setError('');
      try {
        const overview = await studioAPI.overview(signal);
        if (!signal?.aborted) setData(overview);
      } catch (failure) {
        if (!signal?.aborted) setError(errorMessage(failure));
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [loggedIn]
  );

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const retry = async (project: StudioProject) => {
    if (!project.failedSceneIds.length) return;
    setBusy(project.id);
    setError('');
    try {
      for (const sceneId of project.failedSceneIds) {
        await agentAPI.run(project.id, { sceneId, regenerate: true });
      }
      await load();
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy('');
    }
  };

  const stats = data?.stats;

  return (
    <main className="agent-page character-page">
      <header className="agent-page-heading">
        <div>
          <div className="agent-eyebrow">PRODUCTION DESK</div>
          <h1>视频制作台</h1>
          <p>跨作品查看分镜生成进度，批量重试失败镜头，一键进入本机剪辑。</p>
        </div>
        <div className="character-heading-actions">
          <Link className="btn btn-default" to="/agents">
            <FiArrowLeft /> 返回智能体
          </Link>
          <button className="btn btn-default" type="button" onClick={() => void load()} disabled={loading}>
            <FiRefreshCw /> 刷新
          </button>
        </div>
      </header>

      {!loggedIn ? (
        <div className="agent-empty">
          <p>登录后可以使用视频制作台。</p>
          <Link className="btn btn-primary" to="/login">去登录</Link>
        </div>
      ) : (
        <>
          {error && (
            <div className="agent-error" role="alert">
              {error}
              <button type="button" onClick={() => void load()}>重试</button>
            </div>
          )}

          <div className="studio-stats">
            {[
              ['作品', stats?.projects || 0],
              ['分镜', stats?.scenes || 0],
              ['已生成视频', stats?.videos || 0],
              ['失败镜头', stats?.failed || 0],
              ['进行中', stats?.running || 0],
            ].map(([label, value]) => (
              <div className="studio-stat" key={String(label)}>
                <strong>{value}</strong>
                <span>{label}</span>
              </div>
            ))}
          </div>

          {!loading && !data?.projects.length && (
            <div className="character-empty">
              <FiFilm />
              <h2>还没有作品</h2>
              <p>先到智能体页创建云朵漫画或人生副本作品。</p>
            </div>
          )}

          <div className="studio-grid">
            {(data?.projects || []).map((project) => (
              <article className="studio-card" key={project.id}>
                <header>
                  <span className="script-agent-tag">
                    {project.agentId === 'cloud-comic' ? '云朵漫画' : project.agentId === 'life-story' ? '人生副本' : project.agentId === 'motivation-quote' ? '励志短片' : project.agentId === 'book-summary' ? '3分钟读一本书' : project.agentId === 'product-promo' ? '数字人带货' : '创作'}
                  </span>
                  <h2>{project.name}</h2>
                  <small>
                    {project.sceneCount} 分镜 · {project.videoCount} 已生成
                    {project.failedCount ? ` · ${project.failedCount} 失败` : ''}
                    {project.jobStatus ? ` · ${STATUS_LABELS[project.jobStatus] || project.jobStatus}` : ''}
                  </small>
                </header>
                <footer>
                  <Link className="btn btn-default" to={`/agents/${project.id}`}>打开作品</Link>
                  {project.failedCount > 0 && (
                    <button className="btn btn-default" type="button" disabled={busy === project.id}
                      onClick={() => void retry(project)}>
                      {busy === project.id ? '重试中…' : '重试失败镜头'}
                    </button>
                  )}
                  {project.videoCount > 0 && (
                    <Link className="btn btn-primary" to={`/agents/${project.id}/editor`}>
                      <FiScissors /> 本机剪辑
                    </Link>
                  )}
                </footer>
              </article>
            ))}
          </div>
        </>
      )}
    </main>
  );
}
