import { useLabels } from '../../store/languageStore';
import { novelLabels } from './novelLabels';
import { useEffect, useState } from 'react';
import type { NovelCatalog, NovelProject } from '../../types/novel';
import { novelAPI } from '../../services/novelApi';
import type { NovelRagPreview } from '../../services/novelApi';
import { listKnowledgeBases } from '../../services/knowledgeApi';
import { errorMessage } from '../Agents/AgentShared';

export default function NovelPreferences({ project, disabled, save }: {
  project: NovelProject; disabled: boolean; save: (changes: Partial<NovelProject>) => void;
}) {
  const t = useLabels();
  const [open, setOpen] = useState(false);
  const [catalog, setCatalog] = useState<NovelCatalog | null>(null);
  const [error, setError] = useState('');
  const [settings, setSettings] = useState(project.settings);
  const [style, setStyle] = useState(project.style);
  const [synopsis, setSynopsis] = useState(project.synopsis);
  const [bases, setBases] = useState<Array<{ id: string; name: string }>>([]);
  const [knowledgeBaseIds, setKnowledgeBaseIds] = useState<string[]>(project.knowledgeBaseIds || []);
  const [rag, setRag] = useState({
    topK: project.rag?.topK || 5,
    requireCitation: Boolean(project.rag?.requireCitation),
  });
  const [previewQuery, setPreviewQuery] = useState('');
  const [preview, setPreview] = useState<NovelRagPreview | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [kbNotice, setKbNotice] = useState('');

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    setError('');
    novelAPI.catalog(controller.signal).then(next => {
      if (!controller.signal.aborted) setCatalog(next);
    }).catch(cause => { if (!controller.signal.aborted) setError(errorMessage(cause)); });
    listKnowledgeBases({}, { signal: controller.signal }).then(rows => {
      if (!controller.signal.aborted) setBases(rows.map(row => ({ id: row.id, name: row.name })));
    }).catch(() => {});
    return () => controller.abort();
  }, [open]);

  const toggleBase = (id: string) => {
    if (knowledgeBaseIds.includes(id)) {
      setKnowledgeBaseIds(current => current.filter(item => item !== id));
      return;
    }
    if (knowledgeBaseIds.length >= 3) {
      setError(t('最多绑定 3 个知识库', 'You can bind at most 3 knowledge bases'));
      return;
    }
    setKnowledgeBaseIds(current => [...current, id]);
  };

  const runPreview = async () => {
    if (!previewQuery.trim()) return;
    setPreviewing(true);
    setError('');
    try {
      setPreview(await novelAPI.previewRag(project.id, previewQuery.trim()));
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setPreviewing(false);
    }
  };

  const saveSettingToKb = async () => {
    if (!knowledgeBaseIds.length) {
      setError(t('请先选择知识库', 'Select a knowledge base first'));
      return;
    }
    setError('');
    try {
      await novelAPI.settingToKb(project.id, knowledgeBaseIds[0]);
      setKbNotice(t('设定卡已写入知识库', 'Setting saved to the knowledge base'));
    } catch (cause) {
      setError(errorMessage(cause));
    }
  };

  return <details className="novel-card" onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>{t('作品设置', 'Project settings')}</summary>
    {open && <fieldset disabled={disabled || !catalog}>
      {error && <p role="alert">{error}</p>}
      <label>{t('故事灵感', 'Story idea')}<textarea value={synopsis} maxLength={2000} onChange={event => setSynopsis(event.target.value)} /></label>
      <label>{t('文风', 'Style')}<input value={style} maxLength={2000} onChange={event => setStyle(event.target.value)} /></label>
      {([
        ['genre', '题材', catalog?.genres || []], ['audience', '读者', catalog?.options?.audience || ['通用', '男频', '女频']],
        ['perspective', '叙述视角', catalog?.options?.perspective || ['第三人称', '第一人称']],
        ['length', '篇幅', catalog?.options?.length || ['短篇', '中篇', '长篇']], ['textModel', '文本模型', catalog?.models.text || []],
      ] as const).map(([key, label, choices]) => <label key={key}>{t(label, novelLabels[label] || label)}
        <select value={settings[key] || choices[0] || ''} onChange={e => setSettings({ ...settings, [key]: e.target.value })}>
          {settings[key] && !choices.includes(settings[key]) && <option value={settings[key]} disabled>{settings[key]} {t('（不可用）', '(unavailable)')}</option>}
          {choices.map(value => <option key={value} value={value}>{t(value, novelLabels[value] || value)}</option>)}
        </select>
      </label>)}
      <label>{t('单章目标字数', 'Target words per chapter')}<input type="number" value={settings.targetWords} min={800} max={5000}
        onChange={event => setSettings({ ...settings, targetWords: Number(event.target.value) })} /></label>
      <fieldset className="novel-rag">
        <legend>{t('知识库引用', 'Knowledge base')}</legend>
        <p className="novel-rag-hint">
          {t('生成大纲和正文前会先检索所选知识库，保持设定一致。', 'References are retrieved before outlining and writing.')}
        </p>
        {!bases.length && <p className="novel-rag-hint">
          {t('还没有知识库，可先到知识库页面创建并导入资料。', 'No knowledge bases yet. Create one first.')}
        </p>}
        <div className="novel-rag-list">
          {bases.map(base => <label key={base.id} className="novel-rag-option">
            <input type="checkbox" checked={knowledgeBaseIds.includes(base.id)} onChange={() => toggleBase(base.id)} />
            <span>{base.name}</span>
          </label>)}
        </div>
        <div className="novel-rag-row">
          <label>{t('检索条数', 'Top K')}
            <input type="number" min={1} max={10} value={rag.topK}
              onChange={event => setRag({ ...rag, topK: Number(event.target.value) })} />
          </label>
          <label className="novel-rag-option">
            <input type="checkbox" checked={rag.requireCitation}
              onChange={event => setRag({ ...rag, requireCitation: event.target.checked })} />
            <span>{t('必须检索到资料才生成', 'Require matched references')}</span>
          </label>
        </div>
        <div className="novel-rag-preview-bar">
          <input value={previewQuery} maxLength={2000}
            placeholder={t('输入一段设定或章节要求试检索', 'Try a retrieval query')}
            onChange={event => setPreviewQuery(event.target.value)} />
          <button className="btn btn-default" type="button"
            disabled={previewing || !previewQuery.trim()} onClick={() => void runPreview()}>
            {previewing ? t('检索中…', 'Searching…') : t('试检索', 'Preview')}
          </button>
        </div>
        {preview && <div className="novel-rag-results">
          <p>{preview.documents.length
            ? t(`检索到 ${preview.documents.length} 条相关资料`, `${preview.documents.length} references found`)
            : t('没有检索到相关资料', 'No references found')}</p>
          {preview.documents.map((doc, index) => <article key={`${doc.documentId}-${index}`}>
            <strong>{doc.title || t('未命名资料', 'Untitled')}</strong>
            <p>{doc.content}</p>
          </article>)}
        </div>}
        <div className="novel-rag-preview-bar">
          <button className="btn btn-default" type="button"
            disabled={!knowledgeBaseIds.length || !project.settingCard}
            onClick={() => void saveSettingToKb()}>
            {t('把设定卡写入知识库', 'Save setting to knowledge base')}
          </button>
          {kbNotice && <span className="novel-rag-hint">{kbNotice}</span>}
        </div>
      </fieldset>
      <button className="btn btn-primary" type="button" disabled={!catalog?.models.text.length}
        onClick={() => save({ synopsis, style, settings, knowledgeBaseIds, rag })}>{t('保存作品设置', 'Save project settings')}</button>
    </fieldset>}
  </details>;
}
