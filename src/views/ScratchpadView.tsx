import React, {useState} from 'react';
import {ScheduleState, ScratchNote, ViewId} from '../types/schedule';
import {handleTextareaKeyDown} from '../utils/keyboard';
import {getStorageStats, uid} from '../utils/storage';

interface ScratchpadViewProps {
  state: ScheduleState;
  isMobile: boolean;
  onUpdateState: (updater: (prev: ScheduleState) => ScheduleState) => void;
  onOpenScript: (id: string) => void;
  onOpenCode: (id: string) => void;
  onNavigate: (v: ViewId) => void;
}

export const ScratchpadView: React.FC<ScratchpadViewProps> = ({
  state,
  isMobile,
  onUpdateState,
  onOpenScript,
  onOpenCode,
  onNavigate,
}) => {
  const [title, setTitle] = useState('');
  const [tag, setTag] = useState('');
  const [body, setBody] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);

  const [filterOpen, setFilterOpen] = useState(false);
  const [query, setQuery] = useState('');

  const [cleanupTab, setCleanupTab] = useState<'all' | 'scr' | 'cod'>('all');
  const [renamingKey, setRenamingKey] = useState<string | null>(null);
  const [renameVal, setRenameVal] = useState('');

  const storageStats = getStorageStats();
  const usedDisplay =
    storageStats.usedBytes >= 1024 * 1024
      ? `${(storageStats.usedBytes / (1024 * 1024)).toFixed(2)} MB`
      : `${(storageStats.usedBytes / 1024).toFixed(1)} KB`;
  const healthColor =
    storageStats.percent >= 85
      ? 'var(--rd)'
      : storageStats.percent >= 65
        ? 'var(--am)'
        : 'var(--gn)';

  const handleAddNote = () => {
    const cleanTitle = title.trim();
    const cleanBody = body.trim();
    if (!cleanTitle && !cleanBody) return;
    const item: ScratchNote = {
      id: uid(),
      t: cleanTitle || 'Quick Note',
      b: cleanBody,
      tag: tag.trim() || undefined,
      u: Date.now(),
    };
    onUpdateState((prev) => ({
      ...prev,
      pad: [item, ...prev.pad],
    }));
    setTitle('');
    setTag('');
    setBody('');
  };

  const handleUpdateNote = (id: string, patch: Partial<ScratchNote>) => {
    onUpdateState((prev) => ({
      ...prev,
      pad: prev.pad.map((x) =>
        x.id === id ? {...x, ...patch, u: Date.now()} : x,
      ),
    }));
  };

  const handleSoftDeleteNote = (id: string) => {
    onUpdateState((prev) => ({
      ...prev,
      pad: prev.pad.map((x) => (x.id === id ? {...x, del: 1} : x)),
    }));
  };

  const handleRestoreNote = (id: string) => {
    onUpdateState((prev) => ({
      ...prev,
      pad: prev.pad.map((x) => {
        if (x.id !== id) return x;
        const copy = {...x};
        delete copy.del;
        return copy;
      }),
    }));
  };

  const handleKillNote = (id: string) => {
    if (!window.confirm('සදහටම මකන්නද?')) return;
    onUpdateState((prev) => ({
      ...prev,
      pad: prev.pad.filter((x) => x.id !== id),
    }));
  };

  const filteredNotes = state.pad.filter((x) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return `${x.t} ${x.tag || ''} ${x.b}`.toLowerCase().includes(q);
  });

  const activeScripts = state.scr.filter((x) => !x.del);
  const activeCode = state.cod.filter((x) => !x.del);

  type CleanupEntry = {
    kind: 'scr' | 'cod';
    id: string;
    name: string;
    bytes: number;
    meta: string;
  };

  const cleanupEntries: CleanupEntry[] = [
    ...(cleanupTab === 'cod'
      ? []
      : activeScripts.map((s) => ({
          kind: 'scr' as const,
          id: s.id,
          name: s.t || 'Untitled Script',
          bytes: ((s.h || '').length + (s.t || '').length) * 2,
          meta: '📝 Script',
        }))),
    ...(cleanupTab === 'scr'
      ? []
      : activeCode.map((c) => ({
          kind: 'cod' as const,
          id: c.id,
          name: c.n || 'untitled',
          bytes: ((c.c || '').length + (c.n || '').length) * 2,
          meta: `💻 Code · ${c.d}`,
        }))),
  ].sort((a, b) => b.bytes - a.bytes);

  const commitRename = (entry: CleanupEntry) => {
    const clean = renameVal.trim() || (entry.kind === 'scr' ? 'Untitled' : 'untitled');
    if (entry.kind === 'scr') {
      onUpdateState((prev) => ({
        ...prev,
        scr: prev.scr.map((x) =>
          x.id === entry.id ? {...x, t: clean, m: Date.now()} : x,
        ),
      }));
    } else {
      onUpdateState((prev) => ({
        ...prev,
        cod: prev.cod.map((x) =>
          x.id === entry.id ? {...x, n: clean} : x,
        ),
      }));
    }
    setRenamingKey(null);
  };

  const deleteSavedItem = (entry: CleanupEntry) => {
    if (!window.confirm('මකන්නද?')) return;
    if (entry.kind === 'scr') {
      onUpdateState((prev) => ({
        ...prev,
        scr: prev.scr.filter((x) => x.id !== entry.id),
      }));
    } else {
      onUpdateState((prev) => ({
        ...prev,
        cod: prev.cod.filter((x) => x.id !== entry.id),
      }));
    }
  };

  return (
    <>
      <h1>Scratchpad</h1>

      <div className="c pad-notice">
        <div className="row sp" style={{marginBottom: 6}}>
          <h2 style={{margin: 0}}>📦 5 MB Storage Limit &amp; Monthly Cleanup</h2>
          <span
            style={{
              fontWeight: 700,
              color: healthColor,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {usedDisplay} / 5.0 MB ({storageStats.percent}%)
          </span>
        </div>
        <div className="bar" style={{marginTop: 0, marginBottom: 10}}>
          <i style={{width: `${storageStats.percent}%`, background: healthColor}} />
        </div>
        <p className="mu" style={{margin: '0 0 8px', lineHeight: 1.6}}>
          මෙම ඇප් එකේ සියලු දත්ත ඔබගේ උපාංගයේ Browser Storage තුළ 100% offline
          ලෙස සුරැකෙන අතර එහි උපරිම සීමාව <b>5 MB</b> වේ. එබැවින් සටහන් හා
          කේත කල්පනාකාරීව සුරකින්න — අනවශ්‍ය වූ විශාල <b>Scripts</b> හා{' '}
          <b>Code</b> කොටස් අවශ්‍ය නම් Download (<code>.docx / .html / Backup</code>)
          කරගෙන මාසිකව මෙතැනින් ඉවත් කර Storage නිදහස්ව තබාගන්න.
        </p>
        <div className="row" style={{marginBottom: 0}}>
          <button
            type="button"
            className="btn s"
            onClick={() => onNavigate('bak')}
          >
            ⚙ Backup &amp; Storage Health
          </button>
        </div>
      </div>

      <div className="c">
        <h2>🗒 අමතර සටහන් (Extra Notes &amp; Ideas)</h2>
        <div className="row">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => {
              if (!isMobile && e.key === 'Enter') {
                e.preventDefault();
                handleAddNote();
              }
            }}
            placeholder="මාතෘකාව"
            style={{flex: '2 1 160px', minWidth: 130}}
          />
          <input
            value={tag}
            onChange={(e) => setTag(e.target.value)}
            onKeyDown={(e) => {
              if (!isMobile && e.key === 'Enter') {
                e.preventDefault();
                handleAddNote();
              }
            }}
            placeholder="Tag (අවශ්‍ය නම්)"
            style={{flex: '1 1 110px', minWidth: 100}}
          />
        </div>
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) =>
            handleTextareaKeyDown(e, {
              isMobile,
              value: body,
              onChange: setBody,
              onSave: handleAddNote,
            })
          }
          placeholder="වෙනත් කොටස්වලට අයත් නොවන සටහන්, prompts, reminders, උපදෙස් ලියන්න..."
          style={{marginBottom: 8}}
        />
        <div className="row" style={{marginBottom: 0}}>
          <button type="button" className="btn" onClick={handleAddNote}>
            ✔ Save Note
          </button>
          <button
            type="button"
            className="st"
            style={
              filterOpen || query.trim()
                ? {borderColor: 'var(--rd)', color: '#fff'}
                : undefined
            }
            onClick={() => setFilterOpen((v) => !v)}
          >
            🔍 Filter {query.trim() ? '●' : ''}
          </button>
          {query.trim() && (
            <button
              type="button"
              className="rs"
              style={{padding: '2px 8px', fontSize: 12}}
              onClick={() => setQuery('')}
            >
              Clear ✕
            </button>
          )}
        </div>
      </div>

      {filterOpen && (
        <div className="c filter-bar">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="🔍 සටහන් / tag සොයන්න..."
            style={{width: '100%'}}
          />
        </div>
      )}

      {filteredNotes.length ? (
        filteredNotes.map((item) => {
          const isEd = editingId === item.id;
          return (
            <div
              key={item.id}
              className={`c ${item.del ? 'it x' : ''}`}
              style={{display: 'block'}}
            >
              <div className="row sp" style={{marginBottom: isEd ? 8 : 4}}>
                {isEd ? (
                  <span
                    className="tt"
                    style={{display: 'flex', gap: 6, flexWrap: 'wrap', minWidth: 0}}
                  >
                    <input
                      value={item.t}
                      placeholder="මාතෘකාව"
                      onChange={(e) =>
                        handleUpdateNote(item.id, {t: e.target.value})
                      }
                      style={{flex: '2 1 130px', minWidth: 100}}
                    />
                    <input
                      value={item.tag || ''}
                      placeholder="Tag"
                      onChange={(e) =>
                        handleUpdateNote(item.id, {tag: e.target.value})
                      }
                      style={{flex: '1 1 90px', minWidth: 80}}
                    />
                  </span>
                ) : (
                  <b className="tt">
                    {item.t}{' '}
                    {item.tag && <span className="mu">· #{item.tag}</span>}
                  </b>
                )}

                <div className="row" style={{marginBottom: 0, gap: 4}}>
                  {item.del ? (
                    <>
                      <button
                        type="button"
                        className="ic"
                        title="Restore"
                        onClick={() => handleRestoreNote(item.id)}
                      >
                        ↩
                      </button>
                      <button
                        type="button"
                        className="ic"
                        title="Permanent delete"
                        onClick={() => handleKillNote(item.id)}
                      >
                        ⛔
                      </button>
                    </>
                  ) : isEd ? (
                    <>
                      <button
                        type="button"
                        className="ic sv2"
                        onClick={() => setEditingId(null)}
                      >
                        ✔ Save
                      </button>
                      <button
                        type="button"
                        className="ic"
                        title="Delete"
                        onClick={() => {
                          setEditingId(null);
                          handleSoftDeleteNote(item.id);
                        }}
                      >
                        🗑
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        className="ic"
                        title="Edit"
                        onClick={() => setEditingId(item.id)}
                      >
                        ✎
                      </button>
                      <button
                        type="button"
                        className="ic"
                        title="Delete"
                        onClick={() => handleSoftDeleteNote(item.id)}
                      >
                        🗑
                      </button>
                    </>
                  )}
                </div>
              </div>

              {isEd ? (
                <textarea
                  value={item.b}
                  placeholder="සටහන..."
                  onChange={(e) =>
                    handleUpdateNote(item.id, {b: e.target.value})
                  }
                  onKeyDown={(e) =>
                    handleTextareaKeyDown(e, {
                      isMobile,
                      value: item.b,
                      onChange: (val) => handleUpdateNote(item.id, {b: val}),
                      onSave: () => setEditingId(null),
                    })
                  }
                />
              ) : (
                item.b && (
                  <div style={{whiteSpace: 'pre-wrap', fontSize: 14}}>
                    {item.b}
                  </div>
                )
              )}
            </div>
          );
        })
      ) : (
        <div className="c mu">අමතර සටහන් තවම නෑ.</div>
      )}

      <div className="c">
        <div className="row sp" style={{marginBottom: 8}}>
          <h2 style={{margin: 0}}>🧹 Scripts &amp; Code Cleanup Manager</h2>
          <div className="row" style={{marginBottom: 0, gap: 4}}>
            <button
              type="button"
              className="st"
              style={
                cleanupTab === 'all'
                  ? {background: 'rgba(255,255,255,0.16)', color: '#fff'}
                  : undefined
              }
              onClick={() => setCleanupTab('all')}
            >
              සියල්ල ({activeScripts.length + activeCode.length})
            </button>
            <button
              type="button"
              className="st"
              style={
                cleanupTab === 'scr'
                  ? {background: 'rgba(255,255,255,0.16)', color: '#fff'}
                  : undefined
              }
              onClick={() => setCleanupTab('scr')}
            >
              Scripts ({activeScripts.length})
            </button>
            <button
              type="button"
              className="st"
              style={
                cleanupTab === 'cod'
                  ? {background: 'rgba(255,255,255,0.16)', color: '#fff'}
                  : undefined
              }
              onClick={() => setCleanupTab('cod')}
            >
              Code ({activeCode.length})
            </button>
          </div>
        </div>

        {cleanupEntries.length ? (
          cleanupEntries.map((entry) => {
            const key = `${entry.kind}:${entry.id}`;
            const isRenaming = renamingKey === key;
            const kb = Math.max(1, Math.round(entry.bytes / 1024));
            return (
              <div key={key} className="it" style={{flexWrap: 'wrap', gap: 6}}>
                {isRenaming ? (
                  <input
                    autoFocus
                    value={renameVal}
                    onChange={(e) => setRenameVal(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        commitRename(entry);
                      }
                    }}
                    style={{flex: '1 1 150px', minWidth: 120}}
                  />
                ) : (
                  <div
                    className="tt"
                    style={{minWidth: 140, cursor: 'pointer'}}
                    onClick={() =>
                      entry.kind === 'scr'
                        ? onOpenScript(entry.id)
                        : onOpenCode(entry.id)
                    }
                  >
                    <div>{entry.name}</div>
                    <div
                      className="mu"
                      style={{fontSize: 12, fontVariantNumeric: 'tabular-nums'}}
                    >
                      {entry.meta} · {kb} KB
                    </div>
                  </div>
                )}

                <div className="row" style={{marginBottom: 0, gap: 4}}>
                  {!isRenaming && (
                    <button
                      type="button"
                      className="st"
                      onClick={() =>
                        entry.kind === 'scr'
                          ? onOpenScript(entry.id)
                          : onOpenCode(entry.id)
                      }
                    >
                      Open
                    </button>
                  )}
                  {isRenaming ? (
                    <button
                      type="button"
                      className="ic sv2"
                      onClick={() => commitRename(entry)}
                    >
                      ✔ Save
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="ic"
                      title="Edit name"
                      onClick={() => {
                        setRenamingKey(key);
                        setRenameVal(entry.name);
                      }}
                    >
                      ✎
                    </button>
                  )}
                  <button
                    type="button"
                    className="ic"
                    title="Delete"
                    onClick={() => deleteSavedItem(entry)}
                  >
                    🗑
                  </button>
                </div>
              </div>
            );
          })
        ) : (
          <div className="mu">සුරකින ලද Scripts හෝ Code තවම නෑ.</div>
        )}
      </div>
    </>
  );
};
