import React, {useEffect, useMemo, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {CodeSnippet, ScheduleState} from '../types/schedule';
import {todaySL, triggerBlobDownload, uid} from '../utils/storage';

interface CodeViewProps {
  state: ScheduleState;
  activeSnippetId: string | null;
  onSelectSnippetId: (id: string | null) => void;
  onUpdateState: (updater: (prev: ScheduleState) => ScheduleState) => void;
}

export const CodeView: React.FC<CodeViewProps> = ({
  state,
  activeSnippetId,
  onSelectSnippetId,
  onUpdateState,
}) => {
  const [name, setName] = useState(state.cdr?.n || 'untitled');
  const [code, setCode] = useState(state.cdr?.c || '');
  const [preview, setPreview] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [replaceText, setReplaceText] = useState('');
  const [findStatus, setFindStatus] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);
  const [fullscreenPane, setFullscreenPane] = useState<'edit' | 'preview' | null>(
    null,
  );

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const gutterRef = useRef<HTMLDivElement | null>(null);
  const findInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const draftTimerRef = useRef<number | null>(null);

  const snippets = useMemo(
    () => state.cod.filter((x) => !x.del),
    [state.cod],
  );

  // Sync when a snippet is opened externally (e.g. from Scratchpad)
  useEffect(() => {
    if (!activeSnippetId) return;
    const found = state.cod.find((x) => x.id === activeSnippetId && !x.del);
    if (found) {
      setName(found.n);
      setCode(found.c);
      setPreview(false);
    }
  }, [activeSnippetId, state.cod]);

  const scheduleDraftPersist = (nextName: string, nextCode: string) => {
    if (draftTimerRef.current) {
      window.clearTimeout(draftTimerRef.current);
    }
    draftTimerRef.current = window.setTimeout(() => {
      onUpdateState((prev) => ({
        ...prev,
        cdr: {n: nextName, c: nextCode},
      }));
    }, 850);
  };

  useEffect(() => {
    return () => {
      if (draftTimerRef.current) {
        window.clearTimeout(draftTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!fullscreenPane) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setFullscreenPane(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [fullscreenPane]);

  const lineCount = useMemo(() => Math.max(1, code.split('\n').length), [code]);
  const lineNumbers = useMemo(
    () => Array.from({length: lineCount}, (_, i) => i + 1).join('\n'),
    [lineCount],
  );

  const handleSaveSnippet = () => {
    const cleanName = (name || 'untitled').trim() || 'untitled';
    setName(cleanName);
    const today = todaySL();
    const existing = snippets.find((x) => x.id === activeSnippetId);
    if (existing) {
      onUpdateState((prev) => ({
        ...prev,
        cdr: {n: cleanName, c: code},
        cod: prev.cod.map((x) =>
          x.id === existing.id ? {...x, n: cleanName, c: code, d: today} : x,
        ),
      }));
    } else {
      const id = uid();
      const created: CodeSnippet = {id, n: cleanName, c: code, d: today};
      onUpdateState((prev) => ({
        ...prev,
        cdr: {n: cleanName, c: code},
        cod: [created, ...prev.cod],
      }));
      onSelectSnippetId(id);
    }
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1600);
  };

  const handleNew = () => {
    onSelectSnippetId(null);
    setName('untitled');
    setCode('');
    setPreview(false);
    setFindStatus('');
    onUpdateState((prev) => ({...prev, cdr: {n: 'untitled', c: ''}}));
  };

  const handleLoadFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const loadedCode = String(reader.result || '');
      const loadedName = file.name.replace(/\.[^.]+$/, '') || 'untitled';
      onSelectSnippetId(null);
      setName(loadedName);
      setCode(loadedCode);
      setPreview(false);
      onUpdateState((prev) => ({
        ...prev,
        cdr: {n: loadedName, c: loadedCode},
      }));
    };
    reader.readAsText(file);
  };

  const handleDownloadCurrent = () => {
    const cleanName = (name || 'untitled').trim() || 'untitled';
    triggerBlobDownload(
      `${cleanName}.html`,
      new Blob([code], {type: 'text/html'}),
    );
  };

  const findNext = (dir: -1 | 1) => {
    const ta = textareaRef.current;
    if (!ta || !findQuery) return;
    const v = ta.value;
    let idx = -1;
    if (dir > 0) {
      idx = v.indexOf(findQuery, ta.selectionEnd);
      if (idx < 0) idx = v.indexOf(findQuery);
    } else {
      idx = v.lastIndexOf(findQuery, Math.max(0, ta.selectionStart - 1));
      if (idx < 0) idx = v.lastIndexOf(findQuery);
    }
    if (idx < 0) {
      setFindStatus('0');
      return;
    }
    ta.focus();
    ta.setSelectionRange(idx, idx + findQuery.length);
    const lineIdx = v.slice(0, idx).split('\n').length - 1;
    ta.scrollTop = Math.max(0, lineIdx * 20 - ta.clientHeight / 2);
    const colIdx = idx - v.lastIndexOf('\n', idx - 1) - 1;
    ta.scrollLeft = Math.max(0, colIdx * 7.8 - 200);
    setFindStatus(`${v.split(findQuery).length - 1} found`);
  };

  const handleReplaceOne = () => {
    const ta = textareaRef.current;
    if (!ta || !findQuery) return;
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    if (code.slice(start, end) === findQuery) {
      const next = code.slice(0, start) + replaceText + code.slice(end);
      setCode(next);
      scheduleDraftPersist(name, next);
      window.requestAnimationFrame(() => {
        if (!textareaRef.current) return;
        const pos = start + replaceText.length;
        textareaRef.current.setSelectionRange(pos, pos);
        findNext(1);
      });
    } else {
      findNext(1);
    }
  };

  const handleReplaceAll = () => {
    if (!findQuery) return;
    const parts = code.split(findQuery);
    const count = parts.length - 1;
    if (count <= 0) {
      setFindStatus('0');
      return;
    }
    const next = parts.join(replaceText);
    setCode(next);
    scheduleDraftPersist(name, next);
    setFindStatus(`${count} replaced`);
  };

  const handleEditorKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const ta = e.currentTarget;
    const lower = e.key.toLowerCase();
    if (e.key === 'Tab') {
      e.preventDefault();
      const start = ta.selectionStart;
      const end = ta.selectionEnd;
      const next = code.slice(0, start) + '  ' + code.slice(end);
      setCode(next);
      scheduleDraftPersist(name, next);
      window.requestAnimationFrame(() => {
        if (textareaRef.current) {
          textareaRef.current.setSelectionRange(start + 2, start + 2);
        }
      });
    } else if ((e.ctrlKey || e.metaKey) && lower === 's') {
      e.preventDefault();
      handleSaveSnippet();
    } else if ((e.ctrlKey || e.metaKey) && lower === 'f') {
      e.preventDefault();
      findInputRef.current?.focus();
      findInputRef.current?.select();
    }
  };

  const handleDeleteSnippet = (id: string) => {
    if (!window.confirm('මකන්නද?')) return;
    onUpdateState((prev) => ({
      ...prev,
      cod: prev.cod.filter((x) => x.id !== id),
    }));
    if (activeSnippetId === id) {
      onSelectSnippetId(null);
    }
  };

  const handleCommitRename = (id: string) => {
    const clean = renameDraft.trim() || 'untitled';
    onUpdateState((prev) => ({
      ...prev,
      cod: prev.cod.map((x) => (x.id === id ? {...x, n: clean} : x)),
    }));
    if (activeSnippetId === id) {
      setName(clean);
    }
    setRenamingId(null);
  };

  return (
    <>
      <h1>Code</h1>
      <div className="c">
        <div className="row code-top-row">
          <input
            id="cdn"
            placeholder="නම"
            value={name}
            onChange={(e) => {
              const v = e.target.value;
              setName(v);
              scheduleDraftPersist(v, code);
            }}
            style={{flex: '1 1 150px', minWidth: 120, maxWidth: 240}}
          />
          <button type="button" className="btn" onClick={handleSaveSnippet}>
            {savedNotice ? '✔ Saved' : '💾 Save'}
          </button>
          <button type="button" className="btn s" onClick={handleDownloadCurrent}>
            ⬇ .html
          </button>
          <button
            type="button"
            className="btn s"
            onClick={() => setPreview((v) => !v)}
          >
            {preview ? '✎ Edit' : '👁 Preview'}
          </button>
          <button
            type="button"
            className="btn s"
            title={
              preview
                ? 'Preview Fullscreen කරන්න'
                : 'Code Editor Fullscreen කරන්න'
            }
            onClick={() => setFullscreenPane(preview ? 'preview' : 'edit')}
          >
            ⛶ {preview ? 'Preview Full' : 'Editor Full'}
          </button>
          <button
            type="button"
            className="btn s"
            onClick={() => fileInputRef.current?.click()}
          >
            📂 Open
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".html,.htm,.txt,.js,.css,.json"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleLoadFile(file);
              e.target.value = '';
            }}
          />
          <button type="button" className="btn s" onClick={handleNew}>
            ＋ New
          </button>
        </div>

        <div className="row code-find-row" style={{marginBottom: 0}}>
          <input
            id="cfq"
            ref={findInputRef}
            value={findQuery}
            onChange={(e) => setFindQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                findNext(e.shiftKey ? -1 : 1);
              }
            }}
            placeholder="🔍 Find (Ctrl+F)"
            style={{flex: '1 1 140px', minWidth: 110}}
          />
          <input
            id="crp"
            value={replaceText}
            onChange={(e) => setReplaceText(e.target.value)}
            placeholder="Replace"
            style={{flex: '1 1 120px', minWidth: 100}}
          />
          <button
            type="button"
            className="btn s"
            title="Previous match"
            onClick={() => findNext(-1)}
          >
            ↑
          </button>
          <button
            type="button"
            className="btn s"
            title="Next match"
            onClick={() => findNext(1)}
          >
            ↓
          </button>
          <button type="button" className="btn s" onClick={handleReplaceOne}>
            Replace
          </button>
          <button type="button" className="btn s" onClick={handleReplaceAll}>
            All
          </button>
          {findStatus && (
            <span className="mu" style={{fontVariantNumeric: 'tabular-nums'}}>
              {findStatus}
            </span>
          )}
        </div>

        {fullscreenPane === null && (
          <>
            <div
              className="cw2"
              id="cwx"
              style={preview ? {display: 'none'} : undefined}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const file = e.dataTransfer.files?.[0];
                if (file) handleLoadFile(file);
              }}
            >
              <div id="ln" ref={gutterRef}>
                {lineNumbers}
              </div>
              <textarea
                id="cta"
                ref={textareaRef}
                wrap="off"
                spellCheck={false}
                value={code}
                onChange={(e) => {
                  const next = e.target.value;
                  setCode(next);
                  scheduleDraftPersist(name, next);
                }}
                onScroll={() => {
                  if (gutterRef.current && textareaRef.current) {
                    gutterRef.current.scrollTop = textareaRef.current.scrollTop;
                  }
                }}
                onKeyDown={handleEditorKeyDown}
              />
            </div>

            {preview && (
              <iframe
                id="cpf"
                title="Code Preview"
                sandbox="allow-scripts allow-forms allow-popups"
                srcDoc={code}
                className="code-preview-frame"
              />
            )}
          </>
        )}

        <div className="mu" style={{marginTop: 6, fontSize: 12}}>
          ෆයිල් එක මෙතනට drag &amp; drop කරන්න · Ctrl+S = save · Ctrl+F = find · Tab = indent
        </div>
      </div>

      {fullscreenPane !== null &&
        createPortal(
          <div className="code-full-overlay" role="dialog" aria-label="Code Fullscreen">
            <div className="code-full-bar">
              <b className="code-full-title">
                💻 {name || 'untitled'}.html —{' '}
                {fullscreenPane === 'preview' ? 'Live Preview' : 'Code Editor'}
              </b>
              <div className="code-full-actions">
                <button
                  type="button"
                  className={fullscreenPane === 'edit' ? 'btn' : 'btn s'}
                  onClick={() => {
                    setPreview(false);
                    setFullscreenPane('edit');
                  }}
                >
                  ✎ Editor
                </button>
                <button
                  type="button"
                  className={fullscreenPane === 'preview' ? 'btn' : 'btn s'}
                  onClick={() => {
                    setPreview(true);
                    setFullscreenPane('preview');
                  }}
                >
                  👁 Preview
                </button>
                <button type="button" className="btn s" onClick={handleSaveSnippet}>
                  {savedNotice ? '✔ Saved' : '💾 Save'}
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => setFullscreenPane(null)}
                >
                  ✕ Exit
                </button>
              </div>
            </div>

            <div className="code-full-body">
              {fullscreenPane === 'edit' ? (
                <div
                  className="cw2 is-full"
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const file = e.dataTransfer.files?.[0];
                    if (file) handleLoadFile(file);
                  }}
                >
                  <div id="ln" ref={gutterRef}>
                    {lineNumbers}
                  </div>
                  <textarea
                    id="cta"
                    ref={textareaRef}
                    wrap="off"
                    spellCheck={false}
                    value={code}
                    onChange={(e) => {
                      const next = e.target.value;
                      setCode(next);
                      scheduleDraftPersist(name, next);
                    }}
                    onScroll={() => {
                      if (gutterRef.current && textareaRef.current) {
                        gutterRef.current.scrollTop = textareaRef.current.scrollTop;
                      }
                    }}
                    onKeyDown={handleEditorKeyDown}
                  />
                </div>
              ) : (
                <iframe
                  id="cpf"
                  title="Code Preview Fullscreen"
                  sandbox="allow-scripts allow-forms allow-popups"
                  srcDoc={code}
                  className="code-preview-frame is-full"
                />
              )}
            </div>
          </div>,
          document.body,
        )}

      <div className="c">
        <h2>Saved</h2>
        {snippets.length ? (
          snippets.map((item) => {
            const isActive = item.id === activeSnippetId;
            const isRenaming = renamingId === item.id;
            const sizeKb = (item.c.length / 1024).toFixed(0);
            return (
              <div
                key={item.id}
                className={`it${isActive ? ' sel' : ''}`}
              >
                {isRenaming ? (
                  <span className="tt" style={{display: 'flex', gap: 6, minWidth: 0}}>
                    <input
                      autoFocus
                      value={renameDraft}
                      onChange={(e) => setRenameDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleCommitRename(item.id);
                        }
                      }}
                      style={{flex: 1, minWidth: 100}}
                    />
                  </span>
                ) : (
                  <span
                    className="tt"
                    style={{cursor: 'pointer', minWidth: 0}}
                    onClick={() => {
                      onSelectSnippetId(item.id);
                      setName(item.n);
                      setCode(item.c);
                      setPreview(false);
                    }}
                  >
                    {item.n}{' '}
                    <span
                      className="mu"
                      style={{fontVariantNumeric: 'tabular-nums'}}
                    >
                      {sizeKb}KB · {item.d}
                    </span>
                  </span>
                )}

                {isRenaming ? (
                  <button
                    type="button"
                    className="ic sv2"
                    title="Save name"
                    onClick={() => handleCommitRename(item.id)}
                  >
                    ✔ Save
                  </button>
                ) : (
                  <button
                    type="button"
                    className="ic"
                    title="Rename"
                    onClick={() => {
                      setRenamingId(item.id);
                      setRenameDraft(item.n);
                    }}
                  >
                    ✎
                  </button>
                )}

                <button
                  type="button"
                  className="ic"
                  title="Download .html"
                  onClick={() =>
                    triggerBlobDownload(
                      `${item.n || 'untitled'}.html`,
                      new Blob([item.c], {type: 'text/html'}),
                    )
                  }
                >
                  ⬇
                </button>
                <button
                  type="button"
                  className="ic"
                  title="Delete"
                  onClick={() => handleDeleteSnippet(item.id)}
                >
                  🗑
                </button>
              </div>
            );
          })
        ) : (
          <div className="mu">තවම නෑ</div>
        )}
      </div>
    </>
  );
};
