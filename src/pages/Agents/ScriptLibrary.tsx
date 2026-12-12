import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FiArrowLeft,
  FiDownload,
  FiFileText,
  FiRefreshCw,
  FiTrash2,
  FiUpload,
} from 'react-icons/fi';
import useAuthStore from '../../store/authStore';
import { agentAPI } from '../../services/agentApi';
import { scriptAPI, scriptToMarkdown } from '../../services/scriptApi';
import type { AgentScriptSummary } from '../../types/script';
import { errorMessage } from './AgentShared';
import './CharacterLibrary.css';

interface ProjectOption {
  id: string;
  name: string;
}

function downloadFile(name: string, content: string, type: string, extension: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${name}.${extension}`;
  link.click();
  URL.revokeObjectURL(url);
}

export default function ScriptLibrary(): React.JSX.Element {
  const loggedIn = useAuthStore((state) => state.isLoggedIn);
  const [items, setItems] = useState<AgentScriptSummary[]>([]);
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [search, setSearch] = useState('');
  const [applying, setApplying] = useState<AgentScriptSummary | null>(null);
  const [target, setTarget] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState('');
  const [removing, setRemoving] = useState('');
  const requestVersion = useRef(0);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      if (!loggedIn) return;
      const version = ++requestVersion.current;
      setLoading(true);
      setError('');
      try {
        const page = await scriptAPI.list(
          { page: 1, pageSize: 60, search: search.trim() || undefined },
          signal
        );
        if (signal?.aborted || version !== requestVersion.current) return;
        setItems(page.items);
      } catch (failure) {
        if (!signal?.aborted && version === requestVersion.current)
          setError(errorMessage(failure));
      } finally {
        if (!signal?.aborted && version === requestVersion.current) setLoading(false);
      }
    },
    [loggedIn, search]
  );

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => void load(controller.signal), 250);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [load]);

  useEffect(() => {
    if (!loggedIn) {
      setProjects([]);
      return;
    }
    const controller = new AbortController();
    agentAPI
      .list(1, controller.signal)
      .then((page) => {
        if (controller.signal.aborted) return;
        setProjects(page.items.map((project) => ({ id: project.id, name: project.name })));
      })
      .catch(() => {});
    return () => controller.abort();
  }, [loggedIn]);

  const openApply = (script: AgentScriptSummary) => {
    setApplying(script);
    setTarget(projects[0]?.id || '');
    setError('');
    setNotice('');
  };

  const apply = async () => {
    if (!applying || !target) {
      setError('请选择要导入的作品');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const result = await scriptAPI.apply(applying.id, target);
      setApplying(null);
      setNotice(
        result.adjusted
          ? `已导入，分镜数已自动调整为 ${result.sceneCount} 个`
          : `已导入 ${result.sceneCount} 个分镜`
      );
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  };

  const exportScript = async (script: AgentScriptSummary, format: 'json' | 'md') => {
    setError('');
    try {
      const detail = await scriptAPI.detail(script.id);
      if (format === 'json')
        downloadFile(script.name, JSON.stringify(detail.snapshot, null, 2), 'application/json', 'json');
      else downloadFile(script.name, scriptToMarkdown(detail), 'text/markdown', 'md');
    } catch (failure) {
      setError(errorMessage(failure));
    }
  };

  const remove = async (id: string) => {
    setRemoving(id);
    setError('');
    try {
      await scriptAPI.remove(id);
      setItems((current) => current.filter((item) => item.id !== id));
      setConfirming('');
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setRemoving('');
    }
  };

  return (
    <main className="agent-page character-page">
      <header className="agent-page-heading">
        <div>
          <div className="agent-eyebrow">CREATIVE ASSETS</div>
          <h1>剧本与分镜库</h1>
          <p>保存满意的剧本快照，随时导入新作品；支持导出 JSON 与 Markdown。</p>
        </div>
        <div className="character-heading-actions">
          <Link className="btn btn-default" to="/agents">
            <FiArrowLeft /> 返回智能体
          </Link>
        </div>
      </header>

      {!loggedIn ? (
        <div className="agent-empty">
          <p>登录后可以管理自己的剧本库。</p>
          <Link className="btn btn-primary" to="/login">
            去登录
          </Link>
        </div>
      ) : (
        <>
          <div className="character-toolbar">
            <input
              className="character-search"
              type="search"
              placeholder="搜索剧本名称、标题或摘要"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              aria-label="搜索剧本"
            />
            <button className="btn btn-default" type="button" onClick={() => void load()} disabled={loading}>
              <FiRefreshCw /> 刷新
            </button>
            <span className="character-count">
              {loading ? '加载中…' : `共 ${items.length} 个剧本`}
            </span>
          </div>

          {notice && <div className="agent-notice">{notice}</div>}
          {error && (
            <div className="agent-error" role="alert">
              {error}
              <button type="button" onClick={() => void load()}>
                重试
              </button>
            </div>
          )}

          {!loading && !items.length && !error && (
            <div className="character-empty">
              <FiFileText />
              <h2>还没有剧本快照</h2>
              <p>在作品页点「存为剧本」，就能把当前分镜保存到这里。</p>
            </div>
          )}

          <div className="character-grid">
            {items.map((script) => (
              <article className="character-card" key={script.id}>
                <div className="character-card-body script-card-body">
                  <span className="script-agent-tag">
                    {script.agentId === 'cloud-comic' ? '云朵漫画' : script.agentId === 'life-story' ? '人生副本' : script.agentId === 'motivation-quote' ? '励志短片' : script.agentId === 'book-summary' ? '3分钟读一本书' : script.agentId === 'product-promo' ? '数字人带货' : '创作'}
                  </span>
                  <h2>{script.name}</h2>
                  <p>{script.summary || script.title || '暂无摘要'}</p>
                  <div className="character-tags">
                    <span>{script.sceneCount} 个分镜</span>
                    {script.tags.map((tag) => (
                      <span key={tag}>{tag}</span>
                    ))}
                  </div>
                </div>
                <div className="character-card-actions">
                  <button className="btn btn-default" type="button" onClick={() => openApply(script)}>
                    <FiUpload /> 导入作品
                  </button>
                  <button className="btn btn-default" type="button" onClick={() => void exportScript(script, 'json')}>
                    <FiDownload /> JSON
                  </button>
                  <button className="btn btn-default" type="button" onClick={() => void exportScript(script, 'md')}>
                    <FiDownload /> MD
                  </button>
                  {confirming === script.id ? (
                    <>
                      <button
                        className="btn btn-danger"
                        type="button"
                        disabled={removing === script.id}
                        onClick={() => void remove(script.id)}
                      >
                        {removing === script.id ? '删除中…' : '确认删除'}
                      </button>
                      <button className="btn btn-default" type="button" onClick={() => setConfirming('')}>
                        取消
                      </button>
                    </>
                  ) : (
                    <button className="btn btn-default" type="button" onClick={() => setConfirming(script.id)}>
                      <FiTrash2 /> 删除
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        </>
      )}

      {applying && (
        <div className="character-modal" role="dialog" aria-modal="true" aria-label="导入剧本">
          <div className="character-modal-card">
            <header>
              <h2>导入「{applying.name}」</h2>
              <button type="button" className="character-modal-close" onClick={() => setApplying(null)} aria-label="关闭">
                ×
              </button>
            </header>
            <p className="agent-delete-description">
              导入会覆盖目标作品当前的分镜草稿，分镜数不一致时会自动调整。
            </p>
            <label>
              目标作品
              <select value={target} onChange={(event) => setTarget(event.target.value)}>
                {!projects.length && <option value="">暂无作品</option>}
                {projects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.name}
                  </option>
                ))}
              </select>
            </label>
            {error && (
              <div className="agent-error" role="alert">
                {error}
              </div>
            )}
            <footer>
              <button className="btn btn-default" type="button" onClick={() => setApplying(null)} disabled={busy}>
                取消
              </button>
              <button className="btn btn-primary" type="button" onClick={() => void apply()} disabled={busy || !target}>
                {busy ? '导入中…' : '确认导入'}
              </button>
            </footer>
          </div>
        </div>
      )}
    </main>
  );
}
