import { type CategoryFilter } from './agentCategories';
import { useLabels } from '../../store/languageStore';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  FiArrowUpRight,
  FiBookOpen,
  FiCloud,
  FiFilm,
  FiPlus,
  FiRefreshCw,
  FiShoppingBag,
  FiTrash2,
  FiFileText,
  FiTrendingUp,
  FiUsers,
} from 'react-icons/fi';
import useAuthStore from '../../store/authStore';
import { agentAPI } from '../../services/agentApi';
import { characterAPI } from '../../services/characterApi';
import type { AgentCharacter } from '../../types/character';
import type { AgentCatalog, AgentKind, AgentProject } from '../../types/agent';
import {
  AgentArtwork,
  errorMessage,
  isActive,
  statusLabel,
} from './AgentShared';
import { KnowledgeModal } from '../KnowledgeBase/KnowledgeBaseShared';
import '../KnowledgeBase/KnowledgeBase.css';
import './Agents.css';
import CustomAgentList from '../CustomAgents/CustomAgentList';

export default function AgentsPage(): React.JSX.Element {
  const t = useLabels();
  const navigate = useNavigate();
  const loggedIn = useAuthStore((state) => state.isLoggedIn);
  const [catalog, setCatalog] = useState<AgentCatalog | null>(null);
  const [projects, setProjects] = useState<AgentProject[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState<AgentKind | null>(null);
  const [deleting, setDeleting] = useState<AgentProject | null>(null);
  const [error, setError] = useState('');
  const [category, setCategory] = useState<CategoryFilter>('all');
  const choices = { all: t('全部', 'All'), text: t('文本', 'Text'), image: t('文生图', 'Text to image'), video: t('生视频', 'Video generation') };
  const requestVersion = useRef(0);
  const [characters, setCharacters] = useState<AgentCharacter[]>([]);
  const [picker, setPicker] = useState<AgentKind | null>(null);
  useEffect(() => {
    if (!loggedIn) {
      setCharacters([]);
      return;
    }
    const controller = new AbortController();
    characterAPI
      .list({ page: 1, pageSize: 60 }, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setCharacters(result.items);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [loggedIn]);
  const load = useCallback(
    async (signal?: AbortSignal) => {
      const version = ++requestVersion.current;
      if (!loggedIn) return;
      setLoading(true);
      setError('');
      try {
        const [available, list] = await Promise.all([
          agentAPI.catalog(signal),
          category === 'text' ? Promise.resolve({ items: [], total: 0 }) :
            agentAPI.list(page, signal, category === 'image' ? 'cloud-comic' : category === 'video' ? 'video' : undefined),
        ]);
        if (signal?.aborted || version !== requestVersion.current) return;
        setCatalog(available);
        setProjects(list.items);
        setTotal(list.total);
      } catch (failure) {
        if (!signal?.aborted && version === requestVersion.current)
          setError(errorMessage(failure));
      } finally {
        if (!signal?.aborted && version === requestVersion.current)
          setLoading(false);
      }
    },
    [loggedIn, page, category],
  );
  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);
  const create = async (kind: AgentKind, character?: AgentCharacter | null) => {
    if (!loggedIn) {
      navigate('/login');
      return;
    }
    setCreating(kind);
    setError('');
    try {
      const brief = character
        ? `沿用角色设定「${character.name}」：${character.appearance || character.description}`
        : undefined;
      const project = brief
        ? await agentAPI.create(kind, undefined, brief)
        : await agentAPI.create(kind);
      navigate(`/agents/${project.id}`);
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setCreating(null);
    }
  };
  const beginCreate = (kind: AgentKind) => {
    if (!loggedIn) {
      navigate('/login');
      return;
    }
    if (characters.length) {
      setPicker(kind);
      return;
    }
    void create(kind);
  };
  const remove = async () => {
    if (!deleting) return;
    setLoading(true);
    setError('');
    try {
      await agentAPI.delete(deleting.id);
      setDeleting(null);
      await load();
    } catch (failure) {
      setError(errorMessage(failure));
      setLoading(false);
    }
  };
  return (
    <main className="agent-page">
      <header className="agent-page-heading">
        <div>
          <div className="agent-eyebrow">CREATIVE AGENTS</div>
          <h1>{t("让灵感，成为作品。", "Turn ideas into stories.")}</h1>
          <p>{t("把创作交给智能体，把每一个重要的决定留给你。", "Choose an agent to create a comic, a life story or a novel.")}</p>
        </div>
        <span className="agent-heading-note">
          <i /> {t("从想法到分镜，再到成品", "From idea to storyboard to final work")}
        </span>
      </header>
      <nav className="agent-asset-nav" aria-label={t('创作资产', 'Creative assets')}>
        <Link to="/agents/characters" className="agent-asset-link">
          <FiUsers />
          <span>
            <strong>{t('角色库', 'Character library')}</strong>
            <small>{t('沉淀角色设定与参考图，跨作品复用', 'Reuse characters and references across projects')}</small>
          </span>
        </Link>
        <Link to="/agents/scripts" className="agent-asset-link">
          <FiFileText />
          <span>
            <strong>{t('剧本与分镜库', 'Script library')}</strong>
            <small>{t('保存剧本快照，一键导入新作品', 'Save script snapshots and import them into new projects')}</small>
          </span>
        </Link>
        <Link to="/agents/topics" className="agent-asset-link">
          <FiTrendingUp />
          <span>
            <strong>{t('情报台', 'Topic radar')}</strong>
            <small>{t('聚合 RSS 与公众号主题，一键转选题', 'Aggregate RSS and WeChat topics into creative briefs')}</small>
          </span>
        </Link>
        <Link to="/agents/studio" className="agent-asset-link">
          <FiFilm />
          <span>
            <strong>{t('视频制作台', 'Production desk')}</strong>
            <small>{t('跨作品查看进度，批量重试并进入剪辑', 'Track production across projects and retry failed scenes')}</small>
          </span>
        </Link>
      </nav>
      {error && !deleting && (
        <div className="agent-error" role="alert">
          {error}
          <button type="button" onClick={() => void load()}>
            {t("重试", "Retry")}
          </button>
        </div>
      )}
      <div className="agent-category-filter" role="group" aria-label={t('按创作类型筛选', 'Filter by output type')}>
        {(Object.keys(choices) as CategoryFilter[]).map(value => (
          <button key={value} type="button" className="btn btn-default" aria-pressed={category === value}
            onClick={() => {
              if (value === category) return;
              setCategory(value); setPage(1); setProjects([]); setTotal(null);
            }}>{choices[value]}</button>
        ))}
      </div>
      <CustomAgentList category={category} />
      <section className="agent-presets" aria-label={t("选择创作智能体", "Choose an agent")}>
        {(category === 'all' || category === 'image') && <article className="agent-preset comic">
          <AgentArtwork kind="comic" />
          <div className="agent-preset-body">
            <span className="agent-kicker">
              <FiCloud /> {t("图文创作智能体", "Comic agent")}
            </span>
            <h2>{t("云朵漫画", "Cloud Comic")}</h2>
            <p>
              {t("让一只小云朵，替你说出生活里的那些小情绪。原创角色、连续分镜，组成一个温暖的小故事。", "Turn everyday emotions into a short story with original characters and connected panels.")}
            </p>
            <div className="agent-tags">
              <span>{t("原创角色", "Original characters")}</span>
              <span>{t("3–5 格漫画", "3–5 panels")}</span>
              <span>{t("可编辑分镜", "Editable storyboard")}</span>
            </div>
            <button
              className="btn btn-primary"
              type="button"
              disabled={creating !== null}
              onClick={() => beginCreate('cloud-comic')}
            >
              {creating === 'cloud-comic' ? t("正在创建…", "Creating…") : t("开始画一个故事", "Start a comic")}
              <FiArrowUpRight />
            </button>
          </div>
        </article>}
        {(category === 'all' || category === 'video') && <article className="agent-preset life">
          <AgentArtwork kind="life" />
          <div className="agent-preset-body">
            <span className="agent-kicker">
              <FiFilm /> {t("视频创作智能体", "Video agent")}
            </span>
            <h2>{t("人生副本", "Life Story")}</h2>
            <p>
              {t("选一个身份，走过一段人生。将命运的起伏写成分镜，再把每个阶段拍成连续的影像。", "Choose a character and turn the stages of their life into a continuous sequence of videos.")}
            </p>
            <div className="agent-tags">
              <span>{t("人生叙事", "Life narrative")}</span>
              <span>{t("连续视频分镜", "Video storyboard")}</span>
              <span>{t("字幕合成", "Subtitle composition")}</span>
            </div>
            <button
              className="btn btn-primary"
              type="button"
              disabled={creating !== null}
              onClick={() => beginCreate('life-story')}
            >
              {creating === 'life-story' ? t("正在创建…", "Creating…") : t("开启一段人生", "Start a life story")}
              <FiArrowUpRight />
            </button>
          </div>
        </article>}
        {(category === 'all' || category === 'video') && <article className="agent-preset life">
          <AgentArtwork kind="life" />
          <div className="agent-preset-body">
            <span className="agent-kicker">
              <FiFilm /> {t("励志视频智能体", "Motivation agent")}
            </span>
            <h2>{t("励志短片", "Motivational Shorts")}</h2>
            <p>
              {t("输入一个主题，自动写出从自我怀疑到坚持行动的文案，配上统一的简笔画人物插图、逐段配音和底部字幕，合成完整短片。", "Enter a theme to generate motivational copy, consistent character illustrations, voiceover and subtitles, then assemble a complete short video.")}
            </p>
            <div className="agent-tags">
              <span>{t("主题生成文案", "Theme to script")}</span>
              <span>{t("人物插图", "Character art")}</span>
              <span>{t("自动配音", "Auto voiceover")}</span>
            </div>
            <button
              className="btn btn-primary"
              type="button"
              disabled={creating !== null}
              onClick={() => beginCreate('motivation-quote')}
            >
              {creating === 'motivation-quote' ? t("正在创建…", "Creating…") : t("生成励志短片", "Create a motivational short")}
              <FiArrowUpRight />
            </button>
          </div>
        </article>}
        {(category === 'all' || category === 'video') && <article className="agent-preset life book">
          <AgentArtwork kind="life" />
          <div className="agent-preset-body">
            <span className="agent-kicker">
              <FiBookOpen /> {t("讲书视频智能体", "Book summary agent")}
            </span>
            <h2>{t("3分钟读一本书", "Read a Book in 3 Minutes")}</h2>
            <p>
              {t("把书籍原文存入知识库，自动归纳核心观点，生成约3分钟的插图、配音、字幕讲书短视频。", "Store a book in your knowledge base, summarize its key ideas and produce a three-minute narrated video with subtitles.")}
            </p>
            <div className="agent-tags">
              <span>{t("书籍入库", "Book to knowledge base")}</span>
              <span>{t("知识库归纳", "Knowledge-based summary")}</span>
              <span>{t("3分钟讲书视频", "3-minute video")}</span>
            </div>
            <button
              className="btn btn-primary"
              type="button"
              disabled={creating !== null}
              onClick={() => beginCreate('book-summary')}
            >
              {creating === 'book-summary' ? t("正在创建…", "Creating…") : t("创建讲书作品", "Create book summary")}
              <FiArrowUpRight />
            </button>
          </div>
        </article>}
        {(category === 'all' || category === 'video') && <article className="agent-preset life product">
          <AgentArtwork kind="life" />
          <div className="agent-preset-body">
            <span className="agent-kicker">
              <FiShoppingBag /> {t("数字人带货智能体", "Digital human product agent")}
            </span>
            <h2>{t("数字人带货视频", "Digital Human Promo")}</h2>
            <p>
              {t("粘贴快手商品链接或分享文案，自动提取商品图和卖点；用一张数字人形象照合成竖屏讲解视频，带配音和字幕，全程不调用视频生成算力。", "Paste a Kuaishou product link or share text to extract images and selling points, then compose a vertical talking-head video with voiceover and subtitles from one presenter photo—no video generation GPU.")}
            </p>
            <div className="agent-tags">
              <span>{t("商品链接解析", "Product link parsing")}</span>
              <span>{t("数字人形象", "Presenter photo")}</span>
              <span>{t("无需视频算力", "No video GPU")}</span>
            </div>
            <button
              className="btn btn-primary"
              type="button"
              disabled={creating !== null}
              onClick={() => beginCreate('product-promo')}
            >
              {creating === 'product-promo' ? t("正在创建…", "Creating…") : t("创建数字人带货作品", "Create digital human promo")}
              <FiArrowUpRight />
            </button>
          </div>
        </article>}
        {(category === 'all' || category === 'text') && <article className="agent-preset novel">
          <span className="agent-preset-novel-art" aria-hidden="true">
            <FiBookOpen />
          </span>
          <div className="agent-preset-body">
            <span className="agent-kicker">
              <FiBookOpen /> {t("小说创作智能体", "Novel agent")}
            </span>
            <h2>{t("小说工坊", "Novel studio")}</h2>
            <p>
              {t("设定类型与篇幅，生成人物和章节大纲，再逐章续写。完成后可导出 TXT、Markdown、DOCX 或 EPUB。", "Choose a genre and length, develop characters and chapters, then export to TXT, Markdown, DOCX or EPUB.")}
            </p>
            <div className="agent-tags">
              <span>{t("章节大纲", "Chapter outline")}</span>
              <span>{t("逐章续写", "Chapter writing")}</span>
              <span>{t("四种导出格式", "Four export formats")}</span>
            </div>
            <button
              className="btn btn-primary"
              type="button"
              onClick={() => navigate('/novel')}
            >
              {t("进入小说工坊", "Open novel studio")}
              <FiArrowUpRight />
            </button>
          </div>
        </article>}
      </section>
      {category === 'text' ? <section className="agent-project-section"><div className="agent-section-heading"><h2>{t('我的创作', 'My projects')}</h2><Link to="/novel">{t('查看我的小说', 'View my novels')} <FiArrowUpRight /></Link></div></section> :
      <section className="agent-project-section" aria-label={t("我的智能体作品", "My agent projects")}>
        <div className="agent-section-heading">
          <div>
            <h2>{t("我的创作", "My projects")}</h2>
            <p>
              {total === null
                ? t("每个想法，都有自己的工作室。", "Return to any project to continue editing.")
                : t(`${total} 个创作项目，随时回来继续。`, `${total} projects, ready to continue.`)}
            </p>
          </div>
          {loggedIn && (
            <button
              className="btn btn-default"
              disabled={loading}
              onClick={() => void load()}
            >
              <FiRefreshCw /> {t("刷新", "Refresh")}
            </button>
          )}
        </div>
        {!loggedIn ? (
          <div className="agent-empty">
            <FiPlus />
            <h3>{t("登录后，开始你的第一件作品", "Sign in to start your first project")}</h3>
            <p>{t("保存分镜、查看生成进度，随时回来接着创作。", "Save storyboards, check generation progress and resume later.")}</p>
            <Link className="btn btn-primary" to="/login">
              {t("前往登录", "Sign in")}
            </Link>
          </div>
        ) : loading && !projects.length ? (
          <div className="agent-empty" role="status">
            {t("正在读取作品…", "Loading projects…")}
          </div>
        ) : !projects.length && !error ? (
          <div className="agent-empty">
            <FiPlus />
            <h3>{t("这里等着你的第一个故事", "Create your first story")}</h3>
            <p>{t("选择上方的智能体，输入一个主题即可开始。", "Choose an agent above and enter a theme.")}</p>
          </div>
        ) : (
          <div className="agent-project-grid">
            {projects.map((project) => (
              <article className="agent-project-card" key={project.id}>
                <Link
                  to={`/agents/${project.id}`}
                  className="agent-project-main"
                >
                  <span
                    className={`agent-mini-icon ${project.agentId === 'cloud-comic' ? 'comic' : 'life'}`}
                  >
                    {project.agentId === 'cloud-comic' ? (
                      <FiCloud />
                    ) : project.agentId === 'book-summary' ? (
                      <FiBookOpen />
                    ) : project.agentId === 'product-promo' ? (
                      <FiShoppingBag />
                    ) : (
                      <FiFilm />
                    )}
                  </span>
                  <span className="agent-kicker">
                    {project.agentId === 'cloud-comic'
                      ? t("云朵漫画", "Cloud Comic")
                      : project.agentId === 'motivation-quote'
                        ? t("励志短片", "Motivational Shorts")
                        : project.agentId === 'book-summary'
                          ? t("3分钟读一本书", "Read a Book in 3 Minutes")
                          : project.agentId === 'product-promo'
                            ? t("带货视频", "Product Promo Video")
                            : t("人生副本", "Life Story")}
                  </span>
                  <h3>{project.name}</h3>
                  <p>
                    {project.draft?.summary ||
                      project.brief ||
                      t("创作还在酝酿，进来写下第一个想法。", "Open the project and add your first idea.")}
                  </p>
                  <footer>
                    <span
                      className={
                        isActive(project.job?.status) ? 'agent-live' : ''
                      }
                    >
                      {project.job ? statusLabel(project.job.status) : t("草稿", "Draft")}
                    </span>
                    <time>
                      {new Date(project.updatedAt).toLocaleDateString('zh-CN')}
                    </time>
                    <FiArrowUpRight />
                  </footer>
                </Link>
                <button
                  type="button"
                  className="agent-delete"
                  aria-label={`删除${project.name}`}
                  disabled={isActive(project.job?.status)}
                  onClick={() => {
                    setError('');
                    setDeleting(project);
                  }}
                >
                  <FiTrash2 />
                </button>
              </article>
            ))}
          </div>
        )}
        {loggedIn && total !== null && total > 20 && (
          <div className="agent-pagination">
            <button
              className="btn btn-default"
              disabled={page === 1 || loading}
              onClick={() => setPage((value) => value - 1)}
            >
              {t("上一页", "Previous")}
            </button>
            <span>{t("第", "Page")} {page} {t("页", "")}</span>
            <button
              className="btn btn-default"
              disabled={page * 20 >= total || loading}
              onClick={() => setPage((value) => value + 1)}
            >
              {t("下一页", "Next")}
            </button>
          </div>
        )}
      </section>}
      {deleting && (
        <KnowledgeModal
          title={t("删除这个创作项目？", "Delete this project?")}
          onClose={() => setDeleting(null)}
          busy={loading}
        >
          <p className="agent-delete-description">
            “{deleting.name}{t("”的分镜和生成素材将被清理。", "” and its generated assets will be deleted.")}
          </p>
          {error && (
            <p className="agent-error" role="alert">
              {error}
            </p>
          )}
          <div className="agent-delete-actions">
            <button
              className="btn btn-default"
              disabled={loading}
              onClick={() => setDeleting(null)}
            >
              {t("保留作品", "Keep project")}
            </button>
            <button
              className="btn btn-primary"
              disabled={loading}
              onClick={() => void remove()}
            >
              {t("确认删除", "Delete")}
            </button>
          </div>
        </KnowledgeModal>
      )}
      {picker && (
        <KnowledgeModal
          title={t("选择一个角色", "Choose a character")}
          onClose={() => setPicker(null)}
          busy={creating !== null}
        >
          <p className="agent-delete-description">
            {t(
              "从角色库带入人物设定，生成时保持外观一致；也可以跳过。",
              "Bring in a character to keep appearances consistent, or skip."
            )}
          </p>
          <div className="agent-character-picker">
            {characters.map((character) => (
              <button
                key={character.id}
                type="button"
                className="agent-character-option"
                onClick={() => {
                  const kind = picker as AgentKind;
                  setPicker(null);
                  void create(kind, character);
                }}
              >
                <strong>{character.name}</strong>
                <small>
                  {character.description ||
                    character.appearance ||
                    t("暂无描述", "No description")}
                </small>
              </button>
            ))}
          </div>
          <div className="agent-delete-actions">
            <button className="btn btn-default" type="button" onClick={() => setPicker(null)}>
              {t("取消", "Cancel")}
            </button>
            <button
              className="btn btn-primary"
              type="button"
              onClick={() => {
                const kind = picker as AgentKind;
                setPicker(null);
                void create(kind);
              }}
            >
              {t("不使用角色", "Skip")}
            </button>
          </div>
        </KnowledgeModal>
      )}
      {catalog && (
        <span className="agent-screenreader">
          {t("已连接", "Connected to")} {catalog.agents.length} {t("个创作智能体", "agents")}
        </span>
      )}
    </main>
  );
}
