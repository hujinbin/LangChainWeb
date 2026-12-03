import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiArrowLeft, FiEdit3, FiImage, FiPlus, FiRefreshCw, FiTrash2, FiUser } from 'react-icons/fi';
import useAuthStore from '../../store/authStore';
import { characterAPI } from '../../services/characterApi';
import type { AgentCharacter } from '../../types/character';
import { errorMessage } from './AgentShared';
import '../Agents/Agents.css';
import './CharacterLibrary.css';

const EMPTY_FORM = { name: '', description: '', appearance: '', style: '', tags: '' };
type FormState = typeof EMPTY_FORM;

function CharacterAvatar({ character }: { character: AgentCharacter }): React.JSX.Element {
  const [source, setSource] = useState('');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setSource('');
    setFailed(false);
    if (!character.referenceAssetId) return;
    const controller = new AbortController();
    let local = '';
    characterAPI
      .asset(character.id, character.referenceAssetId, controller.signal)
      .then((response) => {
        if (controller.signal.aborted) return;
        local = URL.createObjectURL(response.data);
        setSource(local);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => {
      controller.abort();
      if (local) URL.revokeObjectURL(local);
    };
  }, [character.id, character.referenceAssetId]);

  if (source)
    return <img className="character-avatar" src={source} alt={`${character.name} 参考图`} />;
  return (
    <div className="character-avatar character-avatar-empty" aria-hidden="true">
      {failed ? <FiImage /> : <FiUser />}
    </div>
  );
}

export default function CharacterLibrary(): React.JSX.Element {
  const loggedIn = useAuthStore((state) => state.isLoggedIn);
  const [items, setItems] = useState<AgentCharacter[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<AgentCharacter | 'new' | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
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
        const page = await characterAPI.list(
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
    if (!file) {
      setPreview('');
      return;
    }
    const local = URL.createObjectURL(file);
    setPreview(local);
    return () => URL.revokeObjectURL(local);
  }, [file]);

  const openNew = () => {
    setEditing('new');
    setForm(EMPTY_FORM);
    setFile(null);
    setFormError('');
  };

  const openEdit = (character: AgentCharacter) => {
    setEditing(character);
    setForm({
      name: character.name,
      description: character.description,
      appearance: character.appearance,
      style: character.style,
      tags: character.tags.join('，'),
    });
    setFile(null);
    setFormError('');
  };

  const closeEditor = () => {
    if (saving) return;
    setEditing(null);
    setFile(null);
    setFormError('');
  };

  const save = async () => {
    if (!form.name.trim()) {
      setFormError('请填写角色名称');
      return;
    }
    setSaving(true);
    setFormError('');
    try {
      const input = {
        name: form.name.trim(),
        description: form.description.trim(),
        appearance: form.appearance.trim(),
        style: form.style.trim(),
        tags: form.tags.split(/[,，\s]+/).map((item) => item.trim()).filter(Boolean),
      };
      let saved: AgentCharacter;
      if (editing === 'new') saved = await characterAPI.create(input);
      else if (editing) saved = await characterAPI.update(editing.id, { ...input, revision: editing.revision });
      else return;
      if (file) await characterAPI.uploadReference(saved.id, file);
      setEditing(null);
      setFile(null);
      await load();
    } catch (failure) {
      setFormError(errorMessage(failure));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: string) => {
    setRemoving(id);
    setError('');
    try {
      await characterAPI.remove(id);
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
          <h1>角色库</h1>
          <p>沉淀作品中的角色设定与参考图，在新作品里直接复用，保持人物一致。</p>
        </div>
        <div className="character-heading-actions">
          <Link className="btn btn-default" to="/agents">
            <FiArrowLeft /> 返回智能体
          </Link>
          <button className="btn btn-primary" type="button" onClick={openNew}>
            <FiPlus /> 新建角色
          </button>
        </div>
      </header>

      {!loggedIn ? (
        <div className="agent-empty">
          <p>登录后可以管理自己的角色库。</p>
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
              placeholder="搜索名称、描述或风格"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              aria-label="搜索角色"
            />
            <button
              className="btn btn-default"
              type="button"
              onClick={() => void load()}
              disabled={loading}
            >
              <FiRefreshCw /> 刷新
            </button>
            <span className="character-count">
              {loading ? '加载中…' : `共 ${items.length} 个角色`}
            </span>
          </div>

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
              <FiUser />
              <h2>还没有角色</h2>
              <p>在云朵漫画或人生副本作品里点「沉淀为角色」，或直接手动新建。</p>
            </div>
          )}

          <div className="character-grid">
            {items.map((character) => (
              <article className="character-card" key={character.id}>
                <CharacterAvatar character={character} />
                <div className="character-card-body">
                  <h2>{character.name}</h2>
                  <p>{character.description || character.appearance || '暂无描述'}</p>
                  {!!character.tags.length && (
                    <div className="character-tags">
                      {character.tags.map((tag) => (
                        <span key={tag}>{tag}</span>
                      ))}
                    </div>
                  )}
                </div>
                <div className="character-card-actions">
                  <button className="btn btn-default" type="button" onClick={() => openEdit(character)}>
                    <FiEdit3 /> 编辑
                  </button>
                  {confirming === character.id ? (
                    <>
                      <button
                        className="btn btn-danger"
                        type="button"
                        disabled={removing === character.id}
                        onClick={() => void remove(character.id)}
                      >
                        {removing === character.id ? '删除中…' : '确认删除'}
                      </button>
                      <button className="btn btn-default" type="button" onClick={() => setConfirming('')}>
                        取消
                      </button>
                    </>
                  ) : (
                    <button className="btn btn-default" type="button" onClick={() => setConfirming(character.id)}>
                      <FiTrash2 /> 删除
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        </>
      )}

      {editing && (
        <div className="character-modal" role="dialog" aria-modal="true" aria-label={editing === 'new' ? '新建角色' : '编辑角色'}>
          <div className="character-modal-card">
            <header>
              <h2>{editing === 'new' ? '新建角色' : '编辑角色'}</h2>
              <button type="button" className="character-modal-close" onClick={closeEditor} aria-label="关闭">
                ×
              </button>
            </header>
            <label>
              角色名称
              <input
                value={form.name}
                maxLength={60}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
                placeholder="例如：小云朵、林知远"
              />
            </label>
            <label>
              角色描述
              <textarea
                value={form.description}
                maxLength={2000}
                rows={4}
                onChange={(event) => setForm({ ...form, description: event.target.value })}
                placeholder="性格、身份、故事中的作用"
              />
            </label>
            <label>
              外观描述
              <textarea
                value={form.appearance}
                maxLength={2000}
                rows={3}
                onChange={(event) => setForm({ ...form, appearance: event.target.value })}
                placeholder="发型、服装、体型、标志性特征，用于生成时保持一致"
              />
            </label>
            <label>
              风格
              <input
                value={form.style}
                maxLength={500}
                onChange={(event) => setForm({ ...form, style: event.target.value })}
                placeholder="例如：温暖手绘、现实主义电影感"
              />
            </label>
            <label>
              标签
              <input
                value={form.tags}
                onChange={(event) => setForm({ ...form, tags: event.target.value })}
                placeholder="用逗号分隔，最多 10 个"
              />
            </label>
            <div className="character-upload">
              <span>参考图</span>
              {preview ? (
                <img src={preview} alt="新参考图预览" />
              ) : editing && editing !== 'new' && editing.hasReference ? (
                <CharacterAvatar character={editing} />
              ) : (
                <div className="character-avatar character-avatar-empty">
                  <FiImage />
                </div>
              )}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(event) => setFile(event.target.files?.[0] || null)}
              />
              <small>支持 PNG、JPEG、WebP，最大 5MB；保存后上传。</small>
            </div>
            {formError && (
              <div className="agent-error" role="alert">
                {formError}
              </div>
            )}
            <footer>
              <button className="btn btn-default" type="button" onClick={closeEditor} disabled={saving}>
                取消
              </button>
              <button className="btn btn-primary" type="button" onClick={() => void save()} disabled={saving}>
                {saving ? '保存中…' : '保存'}
              </button>
            </footer>
          </div>
        </div>
      )}
    </main>
  );
}
