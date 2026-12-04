import React, {useState} from 'react';
import {WidgetToggleBar} from '../components/WidgetToggleBar';
import {DashboardWidgetKey, ScheduleState, TrickItem} from '../types/schedule';
import {handleTextareaKeyDown} from '../utils/keyboard';
import {safeUrl} from '../utils/storage';

interface TricksViewProps {
  state: ScheduleState;
  isMobile: boolean;
  embedded?: boolean;
  onAddTrick: (t: Omit<TrickItem, 'id'>) => void;
  onUpdateTrick: (id: string, patch: Partial<TrickItem>) => void;
  onSoftDeleteTrick: (id: string) => void;
  onRestoreTrick: (id: string) => void;
  onKillTrick: (id: string) => void;
  onToggleWidget: (k: DashboardWidgetKey) => void;
}

export const TricksView: React.FC<TricksViewProps> = ({
  state,
  isMobile,
  embedded = false,
  onAddTrick,
  onUpdateTrick,
  onSoftDeleteTrick,
  onRestoreTrick,
  onKillTrick,
  onToggleWidget,
}) => {
  const pm = state.mode === 'p';
  const [name, setName] = useState('');
  const [tag, setTag] = useState('');
  const [link, setLink] = useState('');
  const [body, setBody] = useState('');
  const [query, setQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);

  const submit = () => {
    if (!name.trim()) return;
    onAddTrick({t: name, g: tag, l: link, x: body});
    setName('');
    setTag('');
    setLink('');
    setBody('');
  };

  const filtered = state.tri.filter((x) =>
    (x.t + x.x + x.g).toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <>
      {!embedded && <h1>{pm ? 'Notes & Ideas' : 'Tricks & Formulas'}</h1>}
      <WidgetToggleBar
        widgetKey="tri"
        state={state}
        onToggle={onToggleWidget}
      />
      <div className="c">
        <div className="row">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (!isMobile && e.key === 'Enter') {
                e.preventDefault();
                submit();
              }
            }}
            placeholder="නම"
            style={{flex: 1}}
          />
          <input
            value={tag}
            onChange={(e) => setTag(e.target.value)}
            onKeyDown={(e) => {
              if (!isMobile && e.key === 'Enter') {
                e.preventDefault();
                submit();
              }
            }}
            placeholder="tag"
            style={{width: 130}}
          />
          <input
            value={link}
            onChange={(e) => setLink(e.target.value)}
            onKeyDown={(e) => {
              if (!isMobile && e.key === 'Enter') {
                e.preventDefault();
                submit();
              }
            }}
            placeholder="link"
            style={{flex: 1}}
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
              onSave: submit,
            })
          }
          placeholder="trick / formula"
        />
        <br />
        <br />
        <button type="button" className="btn" onClick={submit}>
          සේව් කරන්න
        </button>
      </div>

      <input
        id="q"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="🔍 සොයන්න"
        style={{width: '100%', marginBottom: 12}}
      />

      <div id="lst">
        {filtered.length ? (
          filtered.map((x) => {
            const isEd = editingId === x.id;
            const url = safeUrl(x.l);
            return (
              <div key={x.id} className="c" style={{display: 'block'}}>
                <div className="row sp">
                  {isEd ? (
                    <span
                      className="tt"
                      style={{display: 'flex', gap: 6, flexWrap: 'wrap', minWidth: 0}}
                    >
                      <input
                        value={x.t}
                        placeholder="නම"
                        onChange={(e) =>
                          onUpdateTrick(x.id, {t: e.target.value})
                        }
                        onKeyDown={(e) => {
                          if (!isMobile && e.key === 'Enter') {
                            e.preventDefault();
                            setEditingId(null);
                          }
                        }}
                        style={{flex: 1, minWidth: 90}}
                      />
                      <input
                        value={x.g}
                        placeholder="tag"
                        onChange={(e) =>
                          onUpdateTrick(x.id, {g: e.target.value})
                        }
                        onKeyDown={(e) => {
                          if (!isMobile && e.key === 'Enter') {
                            e.preventDefault();
                            setEditingId(null);
                          }
                        }}
                        style={{flex: 1, minWidth: 90}}
                      />
                      <input
                        value={x.x}
                        placeholder="trick"
                        onChange={(e) =>
                          onUpdateTrick(x.id, {x: e.target.value})
                        }
                        onKeyDown={(e) => {
                          if (!isMobile && e.key === 'Enter') {
                            e.preventDefault();
                            setEditingId(null);
                          }
                        }}
                        style={{flex: 1, minWidth: 90}}
                      />
                      <input
                        value={x.l}
                        placeholder="link"
                        onChange={(e) =>
                          onUpdateTrick(x.id, {l: e.target.value})
                        }
                        onKeyDown={(e) => {
                          if (!isMobile && e.key === 'Enter') {
                            e.preventDefault();
                            setEditingId(null);
                          }
                        }}
                        style={{flex: 1, minWidth: 90}}
                      />
                    </span>
                  ) : (
                    <b className={x.del ? 'it x' : ''}>
                      {x.t} <span className="mu">{x.g}</span>
                    </b>
                  )}
                  {x.del ? (
                    <>
                      <button
                        type="button"
                        className="ic"
                        title="Restore"
                        onClick={() => onRestoreTrick(x.id)}
                      >
                        ↩
                      </button>
                      <button
                        type="button"
                        className="ic"
                        title="Permanent delete"
                        onClick={() => onKillTrick(x.id)}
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
                        onClick={() => {
                          setEditingId(null);
                          onSoftDeleteTrick(x.id);
                        }}
                      >
                        🗑
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className="ic"
                      onClick={() => setEditingId(x.id)}
                    >
                      ✎
                    </button>
                  )}
                </div>
                {!isEd && (
                  <>
                    <div
                      className={x.del ? 'it x' : ''}
                      style={{whiteSpace: 'pre-wrap'}}
                    >
                      {x.x}
                    </div>
                    {url && (
                      <a href={url} target="_blank" rel="noopener noreferrer">
                        🔗 link
                      </a>
                    )}
                  </>
                )}
              </div>
            );
          })
        ) : (
          <div className="mu">හිස්</div>
        )}
      </div>
    </>
  );
};
