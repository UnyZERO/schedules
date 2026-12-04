import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {ScheduleState, ScriptDoc} from '../types/schedule';
import {buildDocxBlob} from '../utils/docxExport';
import {
  sanitizeScriptHtml,
  triggerBlobDownload,
  uid,
} from '../utils/storage';

interface ScriptsViewProps {
  state: ScheduleState;
  activeDocId: string | null;
  onSelectDocId: (id: string | null) => void;
  onUpdateState: (updater: (prev: ScheduleState) => ScheduleState) => void;
}

interface ActiveFormats {
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strikeThrough: boolean;
  ul: boolean;
  ol: boolean;
}

const DEFAULT_ACTIVE_FORMATS: ActiveFormats = {
  bold: false,
  italic: false,
  underline: false,
  strikeThrough: false,
  ul: false,
  ol: false,
};

export const ScriptsView: React.FC<ScriptsViewProps> = ({
  state,
  activeDocId,
  onSelectDocId,
  onUpdateState,
}) => {
  const docs = useMemo(
    () =>
      state.scr
        .filter((x) => !x.del)
        .slice()
        .sort((a, b) => (b.m || 0) - (a.m || 0)),
    [state.scr],
  );

  const currentDoc: ScriptDoc | undefined =
    docs.find((x) => x.id === activeDocId) || docs[0];

  useEffect(() => {
    if (currentDoc && currentDoc.id !== activeDocId) {
      onSelectDocId(currentDoc.id);
    } else if (!currentDoc && activeDocId !== null) {
      onSelectDocId(null);
    }
  }, [currentDoc, activeDocId, onSelectDocId]);

  const [titleInput, setTitleInput] = useState(currentDoc?.t || '');
  const [descInput, setDescInput] = useState(currentDoc?.desc || '');
  const [describeOpen, setDescribeOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{
    id: string;
    title: string;
  } | null>(null);
  const [saveStatus, setSaveStatus] = useState<'✔ Saved' | '…' | '📋 Copied'>(
    '✔ Saved',
  );
  const [blockType, setBlockType] = useState('p');
  const [activeFormats, setActiveFormats] = useState<ActiveFormats>(
    DEFAULT_ACTIVE_FORMATS,
  );
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [printHtml, setPrintHtml] = useState<{title: string; html: string} | null>(
    null,
  );

  const pageRef = useRef<HTMLDivElement | null>(null);
  const savedRangeRef = useRef<Range | null>(null);
  const debounceTimerRef = useRef<number | null>(null);
  const loadedDocIdRef = useRef<string | null>(null);
  const titleRef = useRef(titleInput);
  const descRef = useRef(descInput);

  titleRef.current = titleInput;
  descRef.current = descInput;

  const zoom = state.scz ?? 1;

  // Sync editor DOM only when switching documents
  useEffect(() => {
    if (!currentDoc) {
      loadedDocIdRef.current = null;
      setTitleInput('');
      setDescInput('');
      setDescribeOpen(false);
      setIsFullscreen(false);
      return;
    }
    if (loadedDocIdRef.current !== currentDoc.id) {
      loadedDocIdRef.current = currentDoc.id;
      setTitleInput(currentDoc.t || '');
      setDescInput(currentDoc.desc || '');
      if (pageRef.current) {
        pageRef.current.innerHTML = sanitizeScriptHtml(currentDoc.h || '');
      }
      setSaveStatus('✔ Saved');
      setActiveFormats(DEFAULT_ACTIVE_FORMATS);
      setBlockType('p');
    }
  }, [currentDoc]);

  const syncToolbarFormats = useCallback(() => {
    const page = pageRef.current;
    const sel = window.getSelection();
    if (!page || !sel || sel.rangeCount === 0 || !page.contains(sel.anchorNode)) {
      return;
    }
    savedRangeRef.current = sel.getRangeAt(0);
    try {
      const nextFormats: ActiveFormats = {
        bold: document.queryCommandState('bold'),
        italic: document.queryCommandState('italic'),
        underline: document.queryCommandState('underline'),
        strikeThrough: document.queryCommandState('strikeThrough'),
        ul: document.queryCommandState('insertUnorderedList'),
        ol: document.queryCommandState('insertOrderedList'),
      };
      setActiveFormats((prev) =>
        prev.bold === nextFormats.bold &&
        prev.italic === nextFormats.italic &&
        prev.underline === nextFormats.underline &&
        prev.strikeThrough === nextFormats.strikeThrough &&
        prev.ul === nextFormats.ul &&
        prev.ol === nextFormats.ol
          ? prev
          : nextFormats,
      );
      const rawBlock = String(
        document.queryCommandValue('formatBlock') || 'p',
      )
        .toLowerCase()
        .replace(/[<>]/g, '');
      const nextBlock =
        rawBlock === 'h1' || rawBlock === 'h2' || rawBlock === 'h3'
          ? rawBlock
          : 'p';
      setBlockType((prev) => (prev === nextBlock ? prev : nextBlock));
    } catch {
      // ignore unsupported queryCommandState
    }
  }, []);

  // Track Selection inside #spage so toolbar <select> doesn't lose cursor range
  useEffect(() => {
    document.addEventListener('selectionchange', syncToolbarFormats);
    return () =>
      document.removeEventListener('selectionchange', syncToolbarFormats);
  }, [syncToolbarFormats]);

  // Esc key closes delete popup first, then exits fullscreen
  useEffect(() => {
    if (!deleteTarget && !isFullscreen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (deleteTarget) {
        setDeleteTarget(null);
      } else if (isFullscreen) {
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [deleteTarget, isFullscreen]);

  const flushSave = useCallback(
    (
      docIdOverride?: string,
      nextTitleOverride?: string,
      nextDescOverride?: string,
    ) => {
      if (debounceTimerRef.current) {
        window.clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      const targetId = docIdOverride || currentDoc?.id;
      if (!targetId) return;
      const html = pageRef.current
        ? sanitizeScriptHtml(pageRef.current.innerHTML)
        : undefined;
      const finalTitle =
        nextTitleOverride !== undefined ? nextTitleOverride : titleRef.current;
      const finalDesc =
        nextDescOverride !== undefined ? nextDescOverride : descRef.current;

      onUpdateState((prev) => ({
        ...prev,
        scr: prev.scr.map((x) => {
          if (x.id !== targetId) return x;
          return {
            ...x,
            t: finalTitle,
            desc: finalDesc,
            h: html !== undefined ? html : x.h,
            m: Date.now(),
          };
        }),
      }));
      setSaveStatus('✔ Saved');
    },
    [currentDoc?.id, onUpdateState],
  );

  // Flush pending edits on unmount
  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        window.clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  const scheduleAutoSave = useCallback(
    (nextTitle?: string, nextDesc?: string) => {
      setSaveStatus('…');
      if (debounceTimerRef.current) {
        window.clearTimeout(debounceTimerRef.current);
      }
      const targetId = currentDoc?.id;
      debounceTimerRef.current = window.setTimeout(() => {
        flushSave(targetId, nextTitle, nextDesc);
      }, 500);
    },
    [currentDoc?.id, flushSave],
  );

  const handleNewScript = () => {
    flushSave();
    const id = uid();
    const newDoc: ScriptDoc = {id, t: '', h: '', desc: '', m: Date.now()};
    onUpdateState((prev) => ({
      ...prev,
      scr: [newDoc, ...prev.scr],
    }));
    loadedDocIdRef.current = null;
    onSelectDocId(id);
  };

  const handleOpenDoc = (id: string) => {
    if (id === currentDoc?.id) return;
    flushSave();
    onSelectDocId(id);
  };

  const requestDeleteDoc = (doc: ScriptDoc) => {
    setDeleteTarget({
      id: doc.id,
      title:
        doc.id === currentDoc?.id
          ? titleInput.trim() || doc.t || 'Untitled'
          : doc.t || 'Untitled',
    });
  };

  const confirmDeleteDoc = () => {
    if (!deleteTarget) return;
    const {id} = deleteTarget;
    if (debounceTimerRef.current && currentDoc?.id === id) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    onUpdateState((prev) => ({
      ...prev,
      scr: prev.scr.filter((x) => x.id !== id),
    }));
    if (activeDocId === id) {
      onSelectDocId(null);
    }
    setDeleteTarget(null);
  };

  const execFormat = (command: string, value?: string) => {
    const page = pageRef.current;
    if (page) page.focus();
    try {
      document.execCommand(command, false, value);
    } catch {
      // ignore unsupported execCommand
    }
    syncToolbarFormats();
    scheduleAutoSave();
  };

  const handleBlockChange = (val: string) => {
    setBlockType(val);
    const sel = window.getSelection();
    if (savedRangeRef.current && sel) {
      sel.removeAllRanges();
      sel.addRange(savedRangeRef.current);
    }
    execFormat('formatBlock', val === 'p' ? '<p>' : `<${val}>`);
  };

  const updateZoom = (delta: number) => {
    const next = Math.max(0.5, Math.min(2.5, Number((zoom + delta).toFixed(2))));
    onUpdateState((prev) => ({...prev, scz: next}));
  };

  const handleCopyText = () => {
    const page = pageRef.current;
    if (!page) return;
    const text = page.innerText;
    (navigator.clipboard
      ? navigator.clipboard.writeText(text)
      : Promise.reject()
    ).catch(() => {
      const range = document.createRange();
      range.selectNodeContents(page);
      const sel = window.getSelection();
      if (sel) {
        sel.removeAllRanges();
        sel.addRange(range);
        document.execCommand('copy');
      }
    });
    setSaveStatus('📋 Copied');
    window.setTimeout(() => setSaveStatus('✔ Saved'), 1600);
  };

  const handleExportDocx = () => {
    flushSave();
    if (!currentDoc) return;
    const html = pageRef.current
      ? sanitizeScriptHtml(pageRef.current.innerHTML)
      : sanitizeScriptHtml(currentDoc.h || '');
    const title = titleInput.trim() || currentDoc.t || 'script';
    triggerBlobDownload(`${title}.docx`, buildDocxBlob(title, html));
  };

  const handleExportPdf = () => {
    flushSave();
    if (!currentDoc) return;
    const html = pageRef.current
      ? sanitizeScriptHtml(pageRef.current.innerHTML)
      : sanitizeScriptHtml(currentDoc.h || '');
    setPrintHtml({
      title: titleInput.trim() || currentDoc.t || 'Untitled',
      html,
    });
  };

  useEffect(() => {
    if (!printHtml) return;
    const onAfterPrint = () => setPrintHtml(null);
    window.addEventListener('afterprint', onAfterPrint);
    const t = window.setTimeout(() => window.print(), 80);
    return () => {
      window.removeEventListener('afterprint', onAfterPrint);
      window.clearTimeout(t);
    };
  }, [printHtml]);

  const descTrimmed = descInput.trim();
  const descWords = descTrimmed ? descTrimmed.split(/\s+/).length : 0;
  const descChars = descInput.length;

  return (
    <>
      <h1>Scripts</h1>
      <div className="pw">
        <div className="c pl">
          <button
            type="button"
            className="btn"
            style={{width: '100%', marginBottom: 8}}
            onClick={handleNewScript}
          >
            ＋ අලුත් script
          </button>

          {docs.length ? (
            docs.map((doc) => {
              const isSelected = doc.id === currentDoc?.id;
              const isRenaming = renamingId === doc.id;
              const sizeKb = Math.max(
                1,
                Math.round(
                  ((doc.h || '').length +
                    (doc.t || '').length +
                    (doc.desc || '').length) /
                    1024,
                ),
              );
              return (
                <div
                  key={doc.id}
                  className={`it${isSelected ? ' sel' : ''}`}
                  style={{cursor: 'pointer', gap: 6}}
                  onClick={() => {
                    if (!isRenaming) handleOpenDoc(doc.id);
                  }}
                >
                  {isRenaming ? (
                    <input
                      autoFocus
                      value={doc.t}
                      placeholder="Title"
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (isSelected) setTitleInput(val);
                        onUpdateState((prev) => ({
                          ...prev,
                          scr: prev.scr.map((x) =>
                            x.id === doc.id ? {...x, t: val, m: Date.now()} : x,
                          ),
                        }));
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          setRenamingId(null);
                        }
                      }}
                      style={{flex: 1, minWidth: 80, padding: '4px 8px'}}
                    />
                  ) : (
                    <div className="tt scr-doc-meta">
                      <div className="scr-doc-title">{doc.t || 'Untitled'}</div>
                      {doc.desc?.trim() && (
                        <div className="mu scr-doc-sub">{doc.desc.trim()}</div>
                      )}
                    </div>
                  )}
                  <span
                    className="mu"
                    style={{
                      fontSize: 11,
                      fontVariantNumeric: 'tabular-nums',
                      flexShrink: 0,
                    }}
                  >
                    {sizeKb}KB
                  </span>
                  {isRenaming ? (
                    <button
                      type="button"
                      className="ic sv2"
                      title="Save"
                      onClick={(e) => {
                        e.stopPropagation();
                        setRenamingId(null);
                      }}
                    >
                      ✔
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="ic"
                      title="Rename"
                      onClick={(e) => {
                        e.stopPropagation();
                        setRenamingId(doc.id);
                      }}
                    >
                      ✎
                    </button>
                  )}
                  <button
                    type="button"
                    className="ic"
                    title="Delete script"
                    onClick={(e) => {
                      e.stopPropagation();
                      requestDeleteDoc(doc);
                    }}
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

        <div className={`scr-main${isFullscreen ? ' is-full' : ''}`}>
          {currentDoc ? (
            <>
              <div className="tbar">
                {/* Row 1: Title + Describe + Save + Delete + Status */}
                <div className="tbar-head">
                  <input
                    id="sct"
                    value={titleInput}
                    placeholder="Script Title..."
                    onChange={(e) => {
                      const nextTitle = e.target.value;
                      setTitleInput(nextTitle);
                      scheduleAutoSave(nextTitle, descInput);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        flushSave(currentDoc.id, titleInput, descInput);
                        pageRef.current?.focus();
                      } else if (
                        (e.ctrlKey || e.metaKey) &&
                        e.key.toLowerCase() === 's'
                      ) {
                        e.preventDefault();
                        flushSave(currentDoc.id, titleInput, descInput);
                      }
                    }}
                  />
                  <div className="tbar-head-actions">
                    <button
                      type="button"
                      className={`tbar-desc-btn${describeOpen ? ' is-on' : ''}`}
                      title="Script Describe / Brief"
                      aria-expanded={describeOpen}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => setDescribeOpen((v) => !v)}
                    >
                      📝 Describe{descTrimmed ? ' ✓' : ''}
                    </button>
                    <button
                      type="button"
                      className="sv2 tbar-save-btn"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() =>
                        flushSave(currentDoc.id, titleInput, descInput)
                      }
                    >
                      ✔ Save
                    </button>
                    <button
                      type="button"
                      className="tbar-del-btn"
                      title="Delete current script"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => requestDeleteDoc(currentDoc)}
                    >
                      🗑
                    </button>
                    <span id="sst" className="mu tbar-status">
                      {saveStatus}
                    </span>
                  </div>
                </div>

                {/* Row 2: Ordered Feature Option Groups */}
                <div className="tbar-tools">
                  {/* 1. History */}
                  <div className="tbar-grp" role="group" aria-label="History">
                    <button
                      type="button"
                      title="Undo"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => execFormat('undo')}
                    >
                      ↶
                    </button>
                    <button
                      type="button"
                      title="Redo"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => execFormat('redo')}
                    >
                      ↷
                    </button>
                  </div>

                  <span className="tbar-sep" aria-hidden="true" />

                  {/* 2. Typography & Text Style */}
                  <div
                    className="tbar-grp"
                    role="group"
                    aria-label="Text formatting"
                  >
                    <select
                      aria-label="Text block format"
                      value={blockType}
                      onChange={(e) => handleBlockChange(e.target.value)}
                    >
                      <option value="p">Normal</option>
                      <option value="h1">H1</option>
                      <option value="h2">H2</option>
                      <option value="h3">H3</option>
                    </select>
                    <button
                      type="button"
                      title="Bold"
                      className={activeFormats.bold ? 'is-on' : undefined}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => execFormat('bold')}
                    >
                      <b>B</b>
                    </button>
                    <button
                      type="button"
                      title="Italic"
                      className={activeFormats.italic ? 'is-on' : undefined}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => execFormat('italic')}
                    >
                      <i>I</i>
                    </button>
                    <button
                      type="button"
                      title="Underline"
                      className={activeFormats.underline ? 'is-on' : undefined}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => execFormat('underline')}
                    >
                      <u>U</u>
                    </button>
                    <button
                      type="button"
                      title="Strikethrough"
                      className={
                        activeFormats.strikeThrough ? 'is-on' : undefined
                      }
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => execFormat('strikeThrough')}
                    >
                      <s>S</s>
                    </button>
                  </div>

                  <span className="tbar-sep" aria-hidden="true" />

                  {/* 3. Alignment & Lists */}
                  <div
                    className="tbar-grp"
                    role="group"
                    aria-label="Alignment and lists"
                  >
                    <button
                      type="button"
                      title="Align Left"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => execFormat('justifyLeft')}
                    >
                      ⇤
                    </button>
                    <button
                      type="button"
                      title="Align Center"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => execFormat('justifyCenter')}
                    >
                      ↔
                    </button>
                    <button
                      type="button"
                      title="Align Right"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => execFormat('justifyRight')}
                    >
                      ⇥
                    </button>
                    <button
                      type="button"
                      title="Bullet list"
                      className={activeFormats.ul ? 'is-on' : undefined}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => execFormat('insertUnorderedList')}
                    >
                      • List
                    </button>
                    <button
                      type="button"
                      title="Numbered list"
                      className={activeFormats.ol ? 'is-on' : undefined}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => execFormat('insertOrderedList')}
                    >
                      1. List
                    </button>
                  </div>

                  <span className="tbar-sep" aria-hidden="true" />

                  {/* 4. View (Zoom + Fullscreen) */}
                  <div
                    className="tbar-grp"
                    role="group"
                    aria-label="Zoom and fullscreen"
                  >
                    <button
                      type="button"
                      title="Zoom out"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => updateZoom(-0.1)}
                    >
                      −
                    </button>
                    <span id="zv" className="mu tbar-zoom-val">
                      {Math.round(zoom * 100)}%
                    </span>
                    <button
                      type="button"
                      title="Zoom in"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => updateZoom(0.1)}
                    >
                      ＋
                    </button>
                    <button
                      type="button"
                      className={isFullscreen ? 'is-on' : undefined}
                      title={
                        isFullscreen
                          ? 'Exit Fullscreen (Esc)'
                          : 'Fullscreen Script Editor'
                      }
                      aria-pressed={isFullscreen}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => setIsFullscreen((v) => !v)}
                    >
                      {isFullscreen ? '✕ Exit' : '⛶ Full'}
                    </button>
                  </div>

                  <span className="tbar-sep" aria-hidden="true" />

                  {/* 5. Copy & Export */}
                  <div
                    className="tbar-grp tbar-grp-export"
                    role="group"
                    aria-label="Copy and export"
                  >
                    <button
                      type="button"
                      title="Copy text"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={handleCopyText}
                    >
                      📋 Copy
                    </button>
                    <button
                      type="button"
                      title="Download Word (.docx)"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={handleExportDocx}
                    >
                      ⬇ .docx
                    </button>
                    <button
                      type="button"
                      title="Export / Print PDF"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={handleExportPdf}
                    >
                      ⬇ PDF
                    </button>
                  </div>
                </div>
              </div>

              {describeOpen && (
                <div className="scr-desc-box">
                  <div className="scr-desc-head">
                    <b>📝 Describe (Script විස්තරය / Brief)</b>
                    <div className="scr-desc-meta">
                      <span
                        className="mu"
                        style={{fontVariantNumeric: 'tabular-nums'}}
                      >
                        {descWords} W · {descChars} C
                      </span>
                      <button
                        type="button"
                        className="ic sv2"
                        onClick={() => {
                          flushSave(currentDoc.id, titleInput, descInput);
                          setDescribeOpen(false);
                        }}
                      >
                        ✔ Done
                      </button>
                    </div>
                  </div>
                  <textarea
                    id="scdesc"
                    className="scr-desc-ta"
                    value={descInput}
                    placeholder="මේ Script එකේ topic, audience, අරමුණ හෝ කෙටි outline එක මෙතන ලියන්න..."
                    onChange={(e) => {
                      const nextDesc = e.target.value;
                      setDescInput(nextDesc);
                      scheduleAutoSave(titleInput, nextDesc);
                    }}
                    onBlur={() =>
                      flushSave(currentDoc.id, titleInput, descInput)
                    }
                    onKeyDown={(e) => {
                      if (
                        (e.ctrlKey || e.metaKey) &&
                        e.key.toLowerCase() === 's'
                      ) {
                        e.preventDefault();
                        flushSave(currentDoc.id, titleInput, descInput);
                      }
                    }}
                  />
                </div>
              )}

              <div
                className="wk"
                id="swk"
                onWheel={(e) => {
                  if (e.ctrlKey) {
                    e.preventDefault();
                    updateZoom(e.deltaY < 0 ? 0.1 : -0.1);
                  }
                }}
              >
                <div
                  id="spage"
                  ref={pageRef}
                  contentEditable
                  suppressContentEditableWarning
                  spellCheck={false}
                  style={{zoom}}
                  onInput={() => {
                    syncToolbarFormats();
                    scheduleAutoSave(titleInput, descInput);
                  }}
                  onKeyUp={syncToolbarFormats}
                  onMouseUp={syncToolbarFormats}
                  onBlur={() =>
                    flushSave(currentDoc.id, titleInput, descInput)
                  }
                  onKeyDown={(e) => {
                    if (
                      (e.ctrlKey || e.metaKey) &&
                      e.key.toLowerCase() === 's'
                    ) {
                      e.preventDefault();
                      flushSave(currentDoc.id, titleInput, descInput);
                    }
                  }}
                  onPaste={(e) => {
                    e.preventDefault();
                    const text = e.clipboardData.getData('text/plain');
                    document.execCommand('insertText', false, text);
                    scheduleAutoSave(titleInput, descInput);
                  }}
                />
              </div>
            </>
          ) : (
            <div className="c mu">
              &quot;＋ අලුත් script&quot; එබුවාම ලිවීම ආරම්භ කළ හැක.
            </div>
          )}
        </div>
      </div>

      {deleteTarget &&
        createPortal(
          <div
            className="mdl"
            role="dialog"
            aria-modal="true"
            aria-label="Confirm delete script"
            onClick={() => setDeleteTarget(null)}
          >
            <div className="c" onClick={(e) => e.stopPropagation()}>
              <h2 style={{marginBottom: 8}}>🗑 Script එක මකන්නද?</h2>
              <p className="mu" style={{marginTop: 0, lineHeight: 1.55}}>
                &ldquo;<b>{deleteTarget.title}</b>&rdquo; ස්ථිරවම ඉවත් කිරීමට
                ඔබට විශ්වාසද? මෙය ආපසු ගත නොහැක.
              </p>
              <div
                className="row"
                style={{justifyContent: 'flex-end', marginBottom: 0, marginTop: 12}}
              >
                <button
                  type="button"
                  className="btn s"
                  onClick={() => setDeleteTarget(null)}
                >
                  නැත (Cancel)
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={confirmDeleteDoc}
                >
                  🗑 ඔව්, මකන්න
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {printHtml &&
        createPortal(
          <div id="prt">
            <h1>{printHtml.title}</h1>
            <div
              dangerouslySetInnerHTML={{
                __html: sanitizeScriptHtml(printHtml.html),
              }}
            />
          </div>,
          document.body,
        )}
    </>
  );
};
