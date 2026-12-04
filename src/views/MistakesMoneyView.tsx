import React, {useState} from 'react';
import {WidgetToggleBar} from '../components/WidgetToggleBar';
import {
  DashboardWidgetKey,
  FinanceItem,
  MistakeItem,
  ScheduleState,
} from '../types/schedule';
import {handleTextareaKeyDown} from '../utils/keyboard';
import {safeUrl, todaySL} from '../utils/storage';

interface MistakesMoneyViewProps {
  state: ScheduleState;
  isMobile: boolean;
  embedded?: boolean;
  onAddMistake: (m: Omit<MistakeItem, 'id'>) => void;
  onUpdateMistake: (id: string, patch: Partial<MistakeItem>) => void;
  onSoftDeleteMistake: (id: string) => void;
  onRestoreMistake: (id: string) => void;
  onKillMistake: (id: string) => void;
  onAddFinance: (f: Omit<FinanceItem, 'id'>) => void;
  onUpdateFinance: (id: string, patch: Partial<FinanceItem>) => void;
  onSoftDeleteFinance: (id: string) => void;
  onRestoreFinance: (id: string) => void;
  onKillFinance: (id: string) => void;
  onToggleWidget: (k: DashboardWidgetKey) => void;
}

export const MistakesMoneyView: React.FC<MistakesMoneyViewProps> = ({
  state,
  isMobile,
  embedded = false,
  onAddMistake,
  onUpdateMistake,
  onSoftDeleteMistake,
  onRestoreMistake,
  onKillMistake,
  onAddFinance,
  onUpdateFinance,
  onSoftDeleteFinance,
  onRestoreFinance,
  onKillFinance,
  onToggleWidget,
}) => {
  const pm = state.mode === 'p' || state.mode === 'w';
  const [editingId, setEditingId] = useState<string | null>(null);

  // Mistake form
  const [mt, setMt] = useState('');
  const [ml, setMl] = useState('');
  const [mq, setMq] = useState('');
  const [mr, setMr] = useState('');
  const [mc, setMc] = useState('');
  const [mFilterOpen, setMFilterOpen] = useState(false);
  const [mQuery, setMQuery] = useState('');

  // Finance form
  const [fk, setFk] = useState<'ex' | 'in'>('ex');
  const [fi, setFi] = useState('');
  const [fa, setFa] = useState('');
  const [fd, setFd] = useState(todaySL());

  if (pm) {
    const active = state.fin.filter((x) => !x.del);
    const inc = active
      .filter((x) => x.k === 'in')
      .reduce((s, x) => s + x.a, 0);
    const ex = active
      .filter((x) => x.k !== 'in')
      .reduce((s, x) => s + x.a, 0);

    const submitFin = () => {
      const amount = Number(fa);
      if (!amount) return;
      onAddFinance({k: fk, i: fi, a: amount, d: fd || todaySL()});
      setFi('');
      setFa('');
    };

    return (
      <>
        {!embedded && <h1>Money</h1>}
        <WidgetToggleBar
          widgetKey="mis"
          state={state}
          onToggle={onToggleWidget}
        />
        <div className="g">
          <div className="c">
            <div className="big" style={{color: 'var(--gn)'}}>
              {inc}
            </div>
            <div className="mu">ආදායම</div>
          </div>
          <div className="c">
            <div className="big od">{ex}</div>
            <div className="mu">වියදම</div>
          </div>
          <div className="c">
            <div className="big">{inc - ex}</div>
            <div className="mu">ඉතිරිය</div>
          </div>
        </div>
        <div className="c row">
          <select
            value={fk}
            onChange={(e) => setFk(e.target.value as 'ex' | 'in')}
          >
            <option value="ex">වියදම</option>
            <option value="in">ආදායම</option>
          </select>
          <input
            value={fi}
            onChange={(e) => setFi(e.target.value)}
            onKeyDown={(e) => {
              if (!isMobile && e.key === 'Enter') {
                e.preventDefault();
                submitFin();
              }
            }}
            placeholder="විස්තරය"
            style={{flex: 1, minWidth: 120}}
          />
          <input
            type="number"
            value={fa}
            onChange={(e) => setFa(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                submitFin();
              }
            }}
            placeholder="මුදල"
            style={{width: 110}}
          />
          <input
            type="date"
            value={fd}
            onChange={(e) => setFd(e.target.value)}
          />
          <button type="button" className="btn" onClick={submitFin}>
            එකතු
          </button>
        </div>
        <div className="c">
          {state.fin.length ? (
            state.fin
              .slice()
              .reverse()
              .map((x) => {
                const isEd = editingId === x.id;
                return (
                  <div key={x.id} className={`it ${x.del ? 'x' : ''}`}>
                    {isEd ? (
                      <span
                        className="tt"
                        style={{display: 'flex', gap: 6, flexWrap: 'wrap', minWidth: 0}}
                      >
                        <input
                          value={x.i}
                          placeholder="විස්තරය"
                          onChange={(e) =>
                            onUpdateFinance(x.id, {i: e.target.value})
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
                          type="date"
                          value={x.d}
                          onChange={(e) =>
                            onUpdateFinance(x.id, {d: e.target.value})
                          }
                          style={{flex: 1, minWidth: 90}}
                        />
                        <input
                          type="number"
                          value={x.a}
                          placeholder="මුදල"
                          onChange={(e) =>
                            onUpdateFinance(x.id, {a: Number(e.target.value)})
                          }
                          onKeyDown={(e) => {
                            if (!isMobile && e.key === 'Enter') {
                              e.preventDefault();
                              setEditingId(null);
                            }
                          }}
                          style={{flex: 1, minWidth: 60}}
                        />
                      </span>
                    ) : (
                      <>
                        <span className="tt">{x.i}</span>
                        <span className="mu">{x.d}</span>
                        <b
                          style={{
                            color: x.k === 'in' ? 'var(--gn)' : 'var(--rd)',
                          }}
                        >
                          {x.k === 'in' ? '+' : '-'}
                          {x.a}
                        </b>
                      </>
                    )}
                    {x.del ? (
                      <>
                        <button
                          type="button"
                          className="ic"
                          title="Restore"
                          onClick={() => onRestoreFinance(x.id)}
                        >
                          ↩
                        </button>
                        <button
                          type="button"
                          className="ic"
                          title="Permanent delete"
                          onClick={() => onKillFinance(x.id)}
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
                            onSoftDeleteFinance(x.id);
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
                );
              })
          ) : (
            <div className="mu">තවම නෑ</div>
          )}
        </div>
      </>
    );
  }

  const submitMistake = () => {
    if (!mt.trim() && !mq.trim()) return;
    onAddMistake({t: mt, q: mq, r: mr, c: mc, l: ml});
    setMt('');
    setMl('');
    setMq('');
    setMr('');
    setMc('');
  };

  return (
    <>
      {!embedded && <h1>Mistake Notebook</h1>}
      <WidgetToggleBar
        widgetKey="mis"
        state={state}
        onToggle={onToggleWidget}
      />
      <div className="c">
        <div className="row">
          <input
            value={mt}
            onChange={(e) => setMt(e.target.value)}
            onKeyDown={(e) => {
              if (!isMobile && e.key === 'Enter') {
                e.preventDefault();
                submitMistake();
              }
            }}
            placeholder="පාඩම / මාතෘකාව"
            style={{flex: 1}}
          />
          <input
            value={ml}
            onChange={(e) => setMl(e.target.value)}
            onKeyDown={(e) => {
              if (!isMobile && e.key === 'Enter') {
                e.preventDefault();
                submitMistake();
              }
            }}
            placeholder="link (photo/drive)"
            style={{flex: 1}}
          />
        </div>
        <textarea
          value={mq}
          onChange={(e) => setMq(e.target.value)}
          onKeyDown={(e) =>
            handleTextareaKeyDown(e, {
              isMobile,
              value: mq,
              onChange: setMq,
              onSave: submitMistake,
            })
          }
          placeholder="ප්‍රශ්නය"
          style={{marginBottom: 8}}
        />
        <textarea
          value={mr}
          onChange={(e) => setMr(e.target.value)}
          onKeyDown={(e) =>
            handleTextareaKeyDown(e, {
              isMobile,
              value: mr,
              onChange: setMr,
              onSave: submitMistake,
            })
          }
          placeholder="වැරදුණු හේතුව"
          style={{marginBottom: 8}}
        />
        <textarea
          value={mc}
          onChange={(e) => setMc(e.target.value)}
          onKeyDown={(e) =>
            handleTextareaKeyDown(e, {
              isMobile,
              value: mc,
              onChange: setMc,
              onSave: submitMistake,
            })
          }
          placeholder="නිවැරදි ක්‍රමය"
        />
        <br />
        <br />
        <button type="button" className="btn" onClick={submitMistake}>
          සේව් කරන්න
        </button>
      </div>

      <div className="row">
        <button
          type="button"
          className="st"
          style={
            mFilterOpen || mQuery.trim()
              ? {borderColor: 'var(--rd)', color: '#fff'}
              : undefined
          }
          onClick={() => setMFilterOpen((v) => !v)}
        >
          🔍 Filter {mQuery.trim() ? '●' : ''}
        </button>
        {mQuery.trim() && (
          <button
            type="button"
            className="rs"
            style={{padding: '2px 8px', fontSize: 12}}
            onClick={() => setMQuery('')}
          >
            Clear ✕
          </button>
        )}
      </div>

      {mFilterOpen && (
        <div className="c filter-bar">
          <input
            value={mQuery}
            onChange={(e) => setMQuery(e.target.value)}
            placeholder="🔍 මාතෘකාව / ප්‍රශ්නය / හේතුව සොයන්න..."
            style={{width: '100%'}}
          />
        </div>
      )}

      {state.mis
        .filter((x) => {
          const q = mQuery.trim().toLowerCase();
          if (!q) return true;
          return `${x.t} ${x.q} ${x.r} ${x.c}`.toLowerCase().includes(q);
        })
        .map((x) => {
        const isEd = editingId === x.id;
        const link = safeUrl(x.l);
        return (
          <div
            key={x.id}
            className={`c ${x.del ? 'it x' : ''}`}
            style={{display: 'block'}}
          >
            <div className="row sp">
              {isEd ? (
                <span
                  className="tt"
                  style={{display: 'flex', gap: 6, flexWrap: 'wrap', minWidth: 0}}
                >
                  <input
                    value={x.t}
                    placeholder="මාතෘකාව"
                    onChange={(e) => onUpdateMistake(x.id, {t: e.target.value})}
                    onKeyDown={(e) => {
                      if (!isMobile && e.key === 'Enter') {
                        e.preventDefault();
                        setEditingId(null);
                      }
                    }}
                    style={{flex: 1, minWidth: 90}}
                  />
                  <input
                    value={x.q}
                    placeholder="ප්‍රශ්නය"
                    onChange={(e) => onUpdateMistake(x.id, {q: e.target.value})}
                    onKeyDown={(e) => {
                      if (!isMobile && e.key === 'Enter') {
                        e.preventDefault();
                        setEditingId(null);
                      }
                    }}
                    style={{flex: 1, minWidth: 90}}
                  />
                  <input
                    value={x.r}
                    placeholder="හේතුව"
                    onChange={(e) => onUpdateMistake(x.id, {r: e.target.value})}
                    onKeyDown={(e) => {
                      if (!isMobile && e.key === 'Enter') {
                        e.preventDefault();
                        setEditingId(null);
                      }
                    }}
                    style={{flex: 1, minWidth: 90}}
                  />
                  <input
                    value={x.c}
                    placeholder="නිවැරදි"
                    onChange={(e) => onUpdateMistake(x.id, {c: e.target.value})}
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
                    onChange={(e) => onUpdateMistake(x.id, {l: e.target.value})}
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
                <b className="tt">{x.t}</b>
              )}
              {x.del ? (
                <>
                  <button
                    type="button"
                    className="ic"
                    title="Restore"
                    onClick={() => onRestoreMistake(x.id)}
                  >
                    ↩
                  </button>
                  <button
                    type="button"
                    className="ic"
                    title="Permanent delete"
                    onClick={() => onKillMistake(x.id)}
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
                      onSoftDeleteMistake(x.id);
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
                <div style={{whiteSpace: 'pre-wrap'}}>{x.q}</div>
                <div className="mu" style={{whiteSpace: 'pre-wrap'}}>
                  ❌ {x.r}
                </div>
                <div style={{whiteSpace: 'pre-wrap'}}>✅ {x.c}</div>
                {link && (
                  <a href={link} target="_blank" rel="noopener noreferrer">
                    🔗 link
                  </a>
                )}
              </>
            )}
          </div>
        );
      })}
    </>
  );
};
