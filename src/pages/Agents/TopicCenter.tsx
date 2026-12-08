import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  FiArrowLeft,
  FiBookOpen,
  FiDatabase,
  FiExternalLink,
  FiFileText,
  FiPlus,
  FiRefreshCw,
  FiRss,
  FiTrash2,
  FiTrendingUp,
  FiVideo,
} from 'react-icons/fi';
import useAuthStore from '../../store/authStore';
import { topicAPI } from '../../services/topicApi';
import { listKnowledgeBases } from '../../services/knowledgeApi';
import type { KnowledgeBase } from '../../types/knowledge';
import type {
  ReportToKnowledgeResult,
  TopicItem,
  TopicPick,
  TopicSource,
} from '../../types/topic';
import { errorMessage } from './AgentShared';
import './CharacterLibrary.css';
import './TopicCenter.css';

type Tab = 'items' | 'videos' | 'sources' | 'picks';

const AGENT_OPTIONS = [
  { value: 'cloud-comic', label: '云朵漫画' },
  { value: 'life-story', label: '人生副本' },
  { value: 'book-summary', label: '3分钟读一本书' },
  { value: 'product-promo', label: '带货视频' },
  { value: 'novel-writer', label: '小说创作' },
];

function formatTime(value: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString();
}

export default function TopicCenter(): React.JSX.Element {
  const loggedIn = useAuthStore((state) => state.isLoggedIn);
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>('items');
  const [items, setItems] = useState<TopicItem[]>([]);
  const [sources, setSources] = useState<TopicSource[]>([]);
  const [picks, setPicks] = useState<TopicPick[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState('');
  const [agentId, setAgentId] = useState('cloud-comic');
  const [sourceForm, setSourceForm] = useState({ name: '', url: '' });
  const [importForm, setImportForm] = useState({ name: '公众号导入', text: '' });
  const [videoForm, setVideoForm] = useState({ name: '短视频情报采集', keyword: '', text: '' });
  const [videos, setVideos] = useState<TopicItem[]>([]);
  const [bases, setBases] = useState<KnowledgeBase[]>([]);
  const [selectedBaseId, setSelectedBaseId] = useState('');
  const [report, setReport] = useState<ReportToKnowledgeResult | null>(null);
  const [preview, setPreview] = useState<TopicPick | null>(null);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      if (!loggedIn) return;
      setLoading(true);
      setError('');
      try {
        if (tab === 'items') {
          const page = await topicAPI.listItems(
            { page: 1, pageSize: 60, search: search.trim() || undefined },
            signal
          );
          if (!signal?.aborted) setItems(page.items);
        } else if (tab === 'videos') {
          const [page, knowledgeBases] = await Promise.all([
            topicAPI.listItems({ page: 1, pageSize: 60, kind: 'video' }, signal),
            listKnowledgeBases({}, { signal }),
          ]);
          if (!signal?.aborted) {
            setVideos(page.items);
            setBases(knowledgeBases);
          }
        } else if (tab === 'sources') {
          const result = await topicAPI.listSources(signal);
          if (!signal?.aborted) setSources(result.items);
        } else {
          const page = await topicAPI.listPicks(signal);
          if (!signal?.aborted) setPicks(page.items);
        }
      } catch (failure) {
        if (!signal?.aborted) setError(errorMessage(failure));
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [loggedIn, tab, search]
  );

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => void load(controller.signal), 200);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [load]);

  const addSource = async () => {
    if (!sourceForm.name.trim() || !sourceForm.url.trim()) {
      setError('请填写来源名称和 RSS 地址');
      return;
    }
    setBusy('source');
    setError('');
    try {
      await topicAPI.createSource({ ...sourceForm, type: 'rss' });
      setSourceForm({ name: '', url: '' });
      setNotice('RSS 来源已添加');
      await load();
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy('');
    }
  };

  const importTopics = async () => {
    if (!importForm.text.trim()) {
      setError('请粘贴至少一条主题');
      return;
    }
    setBusy('import');
    setError('');
    try {
      const result = await topicAPI.importTopics(importForm);
      setImportForm({ ...importForm, text: '' });
      setNotice(`已导入 ${result.created} 条新主题，共 ${result.total} 条`);
      setTab('items');
      await load();
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy('');
    }
  };

  const importVideosData = async () => {
    if (!videoForm.text.trim()) {
      setError('请粘贴至少一条短视频 JSON 数据');
      return;
    }
    setBusy('videos');
    setError('');
    try {
      const result = await topicAPI.importVideos(videoForm);
      setVideoForm({ ...videoForm, text: '' });
      setNotice(`已采集 ${result.total} 条短视频，新增 ${result.created} 条`);
      setReport(null);
      await load();
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy('');
    }
  };

  const writeReport = async () => {
    setBusy('report');
    setError('');
    try {
      const result = await topicAPI.reportToKnowledge({
        keyword: videoForm.keyword.trim() || undefined,
        datasetId: selectedBaseId || undefined,
      });
      setReport(result);
      setNotice(`已写入本地知识库：${result.name}（${result.itemCount} 条作品）`);
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy('');
    }
  };

  const writeScript = async (item: TopicItem) => {
    setBusy(`script:${item.id}`);
    setError('');
    try {
      const pick = await topicAPI.convertItem(item.id, 'life-story');
      const result = await topicAPI.createProject(pick.id);
      navigate(`/agents/${result.projectId}`);
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy('');
    }
  };

  const refreshSource = async (source: TopicSource) => {
    setBusy(source.id);
    setError('');
    try {
      const result = await topicAPI.refreshSource(source.id);
      setNotice(`「${source.name}」抓取 ${result.fetched} 条，新增 ${result.created} 条`);
      await load();
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy('');
    }
  };

  const removeSource = async (source: TopicSource) => {
    setBusy(source.id);
    setError('');
    try {
      await topicAPI.removeSource(source.id);
      setSources((current) => current.filter((item) => item.id !== source.id));
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy('');
    }
  };

  const convert = async (item: TopicItem, targetAgent = agentId) => {
    setBusy(item.id);
    setError('');
    try {
      setPreview(await topicAPI.convertItem(item.id, targetAgent));
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy('');
    }
  };

  const createFromPick = async (pickId: string) => {
    setBusy(pickId);
    setError('');
    try {
      const result = await topicAPI.createProject(pickId);
      navigate(`/agents/${result.projectId}`);
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy('');
    }
  };

  const createComic = async (item: TopicItem) => {
    setBusy(item.id);
    setError('');
    try {
      const result = await topicAPI.toComic(item.id);
      navigate(`/agents/${result.projectId}`);
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy('');
    }
  };

  return (
    <main className="agent-page character-page">
      <header className="agent-page-heading">
        <div>
          <div className="agent-eyebrow">TOPIC RADAR</div>
          <h1>情报台</h1>
          <p>聚合 RSS、公众号与短视频情报，采集结果写入知识库，一键转成创作选题。</p>
        </div>
        <div className="character-heading-actions">
          <Link className="btn btn-default" to="/agents">
            <FiArrowLeft /> 返回智能体
          </Link>
        </div>
      </header>

      {!loggedIn ? (
        <div className="agent-empty">
          <p>登录后可以使用情报台。</p>
          <Link className="btn btn-primary" to="/login">
            去登录
          </Link>
        </div>
      ) : (
        <>
          <div className="topic-tabs" role="tablist">
            <button type="button" role="tab" aria-selected={tab === 'items'} onClick={() => setTab('items')}>
              <FiTrendingUp /> 热点
            </button>
            <button type="button" role="tab" aria-selected={tab === 'videos'} onClick={() => setTab('videos')}>
              <FiVideo /> 短视频情报
            </button>
            <button type="button" role="tab" aria-selected={tab === 'sources'} onClick={() => setTab('sources')}>
              <FiRss /> 来源
            </button>
            <button type="button" role="tab" aria-selected={tab === 'picks'} onClick={() => setTab('picks')}>
              选题库
            </button>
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

          {tab === 'items' && (
            <>
              <div className="character-toolbar">
                <input
                  className="character-search"
                  type="search"
                  placeholder="搜索标题、摘要或来源"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  aria-label="搜索热点"
                />
                <select value={agentId} onChange={(event) => setAgentId(event.target.value)} aria-label="目标智能体">
                  {AGENT_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                <button className="btn btn-default" type="button" onClick={() => void load()} disabled={loading}>
                  <FiRefreshCw /> 刷新
                </button>
                <span className="character-count">{loading ? '加载中…' : `${items.length} 条热点`}</span>
              </div>

              {!loading && !items.length && (
                <div className="character-empty">
                  <FiTrendingUp />
                  <h2>还没有热点</h2>
                  <p>先到「来源」添加 RSS，或导入公众号主题。</p>
                </div>
              )}

              <div className="topic-list">
                {items.map((item) => (
                  <article className="topic-item" key={item.id}>
                    <div className="topic-item-main">
                      <h2>{item.title}</h2>
                      {item.summary && <p>{item.summary}</p>}
                      <small>
                        {item.sourceName}
                        {item.publishedAt ? ` · ${formatTime(item.publishedAt)}` : ''}
                        {item.link && (
                          <a href={item.link} target="_blank" rel="noreferrer">
                            <FiExternalLink /> 原文
                          </a>
                        )}
                      </small>
                    </div>
                    <div className="topic-item-actions">
                      <button className="btn btn-default" type="button" disabled={busy === item.id}
                        onClick={() => void convert(item)}>
                        {busy === item.id ? '生成中…' : '转选题'}
                      </button>
                      <button className="btn btn-primary" type="button" disabled={busy === item.id}
                        onClick={() => void createComic(item)}>
                        一键云朵漫画
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </>
          )}

          {tab === 'videos' && (
            <>
              <div className="topic-forms">
                <section className="topic-form-card">
                  <h2><FiVideo /> 短视频采集</h2>
                  <label>
                    采集关键词
                    <input value={videoForm.keyword} maxLength={100}
                      onChange={(event) => setVideoForm({ ...videoForm, keyword: event.target.value })}
                      placeholder="例如：聊斋改编" />
                  </label>
                  <label>
                    粘贴作品与评论 JSON
                    <textarea rows={8} value={videoForm.text}
                      onChange={(event) => setVideoForm({ ...videoForm, text: event.target.value })}
                      placeholder={'支持数组或 { data: { aweme_list: [...] } }，每条至少包含标题，可选 link、statistics、comments'} />
                  </label>
                  <small>仅解析你粘贴的本地数据，不会调用外部采集接口。</small>
                  <button className="btn btn-primary" type="button" disabled={busy === 'videos'}
                    onClick={() => void importVideosData()}>
                    {busy === 'videos' ? '采集中…' : '开始采集'}
                  </button>
                </section>

                <section className="topic-form-card">
                  <h2><FiDatabase /> 写入知识库</h2>
                  <label>
                    目标知识库
                    <select value={selectedBaseId} onChange={(event) => setSelectedBaseId(event.target.value)}>
                      <option value="">自动创建「情报台研究报告」</option>
                      {bases.map((base) => (
                        <option key={base.id} value={base.id}>{base.name}</option>
                      ))}
                    </select>
                  </label>
                  <small>按当前关键词汇总作品、评论与选题，生成研究报告并同步建立检索索引。</small>
                  <button className="btn btn-primary" type="button" disabled={busy === 'report'}
                    onClick={() => void writeReport()}>
                    {busy === 'report' ? '写入中…' : '写入知识库'}
                  </button>
                  {report && (
                    <div className="topic-report-card">
                      <strong>已写入本地知识库</strong>
                      <p>关键词：{videoForm.keyword || '全部'} · 读取 {report.itemCount} 条作品 · {report.characters} 字</p>
                      <div className="topic-report-actions">
                        <Link className="btn btn-default" to={`/knowledge/${report.datasetId}`}>
                          <FiBookOpen /> 阅读知识库报告
                        </Link>
                        <button className="btn btn-default" type="button" onClick={() =>
                          setNotice(`文件位置：${bases.find((base) => base.id === report.datasetId)?.name || '情报台研究报告'} / ${report.name}`)}>
                          <FiFileText /> 文件位置
                        </button>
                      </div>
                      <small>{bases.find((base) => base.id === report.datasetId)?.name || '情报台研究报告'} / {report.name}</small>
                    </div>
                  )}
                </section>
              </div>

              <div className="topic-list">
                {videos.map((item) => (
                  <article className="topic-item" key={item.id}>
                    <div className="topic-item-main">
                      <h2>{item.title}</h2>
                      {item.summary && <p>{item.summary}</p>}
                      <small>
                        {item.keyword || item.sourceName}
                        {item.metrics ? ` · 播放 ${item.metrics.plays || 0} · 点赞 ${item.metrics.likes || 0} · 评论 ${item.metrics.comments || 0}` : ''}
                        {!!item.comments?.length && ` · 已抓取 ${item.comments.length} 条评论`}
                        {item.link && (
                          <a href={item.link} target="_blank" rel="noreferrer"><FiExternalLink /> 原作品</a>
                        )}
                      </small>
                      {!!item.comments?.length && (
                        <details className="topic-comments">
                          <summary>观众评论 · {item.comments.length} 条</summary>
                          {item.comments.slice(0, 20).map((comment, index) => (
                            <p key={index}>{comment.author ? `${comment.author}：` : ''}{comment.text}</p>
                          ))}
                        </details>
                      )}
                    </div>
                    <div className="topic-item-actions">
                      <button className="btn btn-default" type="button" disabled={busy === item.id}
                        onClick={() => void convert(item)}>
                        转选题
                      </button>
                      <button className="btn btn-primary" type="button" disabled={busy === `script:${item.id}`}
                        onClick={() => void writeScript(item)}>
                        {busy === `script:${item.id}` ? '创建中…' : '以此写剧本'}
                      </button>
                    </div>
                  </article>
                ))}
                {!loading && !videos.length && (
                  <div className="character-empty"><p>还没有短视频数据，先粘贴 JSON 并开始采集。</p></div>
                )}
              </div>
            </>
          )}

          {tab === 'sources' && (
            <>
              <div className="topic-forms">
                <section className="topic-form-card">
                  <h2><FiRss /> 添加 RSS</h2>
                  <label>
                    来源名称
                    <input value={sourceForm.name} maxLength={60}
                      onChange={(event) => setSourceForm({ ...sourceForm, name: event.target.value })}
                      placeholder="例如：36氪" />
                  </label>
                  <label>
                    RSS 地址
                    <input value={sourceForm.url} maxLength={1000}
                      onChange={(event) => setSourceForm({ ...sourceForm, url: event.target.value })}
                      placeholder="https://example.com/rss.xml" />
                  </label>
                  <button className="btn btn-primary" type="button" disabled={busy === 'source'}
                    onClick={() => void addSource()}>
                    <FiPlus /> {busy === 'source' ? '添加中…' : '添加来源'}
                  </button>
                </section>

                <section className="topic-form-card">
                  <h2>导入公众号主题</h2>
                  <label>
                    来源名称
                    <input value={importForm.name} maxLength={60}
                      onChange={(event) => setImportForm({ ...importForm, name: event.target.value })} />
                  </label>
                  <label>
                    每行一条：标题 | 链接 | 摘要
                    <textarea rows={5} value={importForm.text}
                      onChange={(event) => setImportForm({ ...importForm, text: event.target.value })}
                      placeholder="标题 | https://mp.weixin.qq.com/s/xxx | 摘要" />
                  </label>
                  <button className="btn btn-primary" type="button" disabled={busy === 'import'}
                    onClick={() => void importTopics()}>
                    {busy === 'import' ? '导入中…' : '导入主题'}
                  </button>
                </section>
              </div>

              <div className="topic-list">
                {sources.map((source) => (
                  <article className="topic-item" key={source.id}>
                    <div className="topic-item-main">
                      <h2>{source.name}</h2>
                      <small>
                        {source.type === 'wechat' ? '公众号导入' : source.url}
                        {source.lastFetchedAt ? ` · 最近抓取 ${formatTime(source.lastFetchedAt)}` : ' · 尚未抓取'}
                      </small>
                      {source.lastError && <p className="topic-source-error">{source.lastError}</p>}
                    </div>
                    <div className="topic-item-actions">
                      {source.type === 'rss' && (
                        <button className="btn btn-default" type="button" disabled={busy === source.id}
                          onClick={() => void refreshSource(source)}>
                          <FiRefreshCw /> {busy === source.id ? '抓取中…' : '抓取'}
                        </button>
                      )}
                      <button className="btn btn-default" type="button" disabled={busy === source.id}
                        onClick={() => void removeSource(source)}>
                        <FiTrash2 /> 删除
                      </button>
                    </div>
                  </article>
                ))}
                {!sources.length && <div className="character-empty"><p>还没有来源</p></div>}
              </div>
            </>
          )}

          {tab === 'picks' && (
            <div className="topic-list">
              {picks.map((pick) => (
                <article className="topic-item" key={pick.id}>
                  <div className="topic-item-main">
                    <h2>{pick.title}</h2>
                    <p>{pick.brief}</p>
                    <small>
                      {AGENT_OPTIONS.find((option) => option.value === pick.agentId)?.label || pick.agentId}
                      {' · '}
                      {formatTime(pick.createdAt)}
                    </small>
                  </div>
                  <div className="topic-item-actions">
                    <button className="btn btn-primary" type="button" disabled={busy === pick.id}
                      onClick={() => void createFromPick(pick.id)}>
                      {busy === pick.id ? '创建中…' : '用此选题创作'}
                    </button>
                  </div>
                </article>
              ))}
              {!picks.length && (
                <div className="character-empty">
                  <p>还没有选题，先在热点里点「转选题」。</p>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {preview && (
        <div className="character-modal" role="dialog" aria-modal="true" aria-label="选题预览">
          <div className="character-modal-card">
            <header>
              <h2>{preview.title}</h2>
              <button type="button" className="character-modal-close" onClick={() => setPreview(null)} aria-label="关闭">
                ×
              </button>
            </header>
            <p className="topic-pick-line"><strong>钩子</strong>{preview.hook}</p>
            <p className="topic-pick-line"><strong>目标人群</strong>{preview.audience}</p>
            <p className="topic-pick-line"><strong>创作角度</strong>{preview.angle}</p>
            <footer>
              <button className="btn btn-default" type="button" onClick={() => setPreview(null)}>
                关闭
              </button>
              <button className="btn btn-primary" type="button" disabled={busy === preview.id}
                onClick={() => void createFromPick(preview.id)}>
                {busy === preview.id ? '创建中…' : '用此选题创作'}
              </button>
            </footer>
          </div>
        </div>
      )}
    </main>
  );
}
