import React, {useState} from 'react';
import {WidgetToggleBar} from '../components/WidgetToggleBar';
import {
  DashboardWidgetKey,
  HabitItem,
  PaperItem,
  ScheduleState,
} from '../types/schedule';
import {
  addDays,
  gradeFromPercent,
  SUBJECT_TREE_MAP,
  todaySL,
} from '../utils/storage';

interface PapersHabitsViewProps {
  state: ScheduleState;
  embedded?: boolean;
  onAddPaper: (p: Omit<PaperItem, 'id'>) => void;
  onUpdatePaper: (id: string, patch: Partial<PaperItem>) => void;
  onSoftDeletePaper: (id: string) => void;
  onRestorePaper: (id: string) => void;
  onKillPaper: (id: string) => void;
  onAddHabit: (t: string) => void;
  onToggleHabitDay: (id: string, day: string) => void;
  onUpdateHabit: (id: string, patch: Partial<HabitItem>) => void;
  onSoftDeleteHabit: (id: string) => void;
  onRestoreHabit: (id: string) => void;
  onKillHabit: (id: string) => void;
  onToggleWidget: (k: DashboardWidgetKey) => void;
}

const calcStreak = (x: HabitItem) => {
  let n = 0;
  let d = todaySL();
  if (!(x.days && x.days[d])) d = addDays(d, -1);
  while (x.days && x.days[d]) {
    n++;
    d = addDays(d, -1);
  }
  return n;
};

export const PapersHabitsView: React.FC<PapersHabitsViewProps> = ({
  state,
  embedded = false,
  onAddPaper,
  onUpdatePaper,
  onSoftDeletePaper,
  onRestorePaper,
  onKillPaper,
  onAddHabit,
  onToggleHabitDay,
  onUpdateHabit,
  onSoftDeleteHabit,
  onRestoreHabit,
  onKillHabit,
  onToggleWidget,
}) => {
  const pm = state.mode === 'p';
  const subjectOptions = (SUBJECT_TREE_MAP[state.sub] || []).concat([
    'Physics',
    'Chemistry',
  ]);

  const [pp, setPp] = useState(subjectOptions[0] || 'Physics');
  const [pt, setPt] = useState('MCQ');
  const [py, setPy] = useState('');
  const [ps, setPs] = useState('');
  const [pmMax, setPmMax] = useState('100');
  const [habitName, setHabitName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);

  if (pm) {
    const t = todaySL();
    const ds = [...Array(7)].map((_, i) => addDays(t, i - 6));

    const submitHabit = () => {
      const v = habitName.trim();
      if (!v) return;
      onAddHabit(v);
      setHabitName('');
    };

    return (
      <>
        {!embedded && <h1>Habits</h1>}
        <WidgetToggleBar
          widgetKey="pap"
          state={state}
          onToggle={onToggleWidget}
        />
        <div className="c row">
          <input
            id="hn"
            value={habitName}
            onChange={(e) => setHabitName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                submitHabit();
              }
            }}
            placeholder="නව පුරුද්දක්"
            style={{flex: 1}}
          />
          <button type="button" className="btn" onClick={submitHabit}>
            එකතු
          </button>
        </div>
        <div className="c" style={{overflowX: 'auto'}}>
          <div className="it">
            <span className="tt" />
            {ds.map((d) => (
              <span
                key={d}
                className="mu"
                style={{width: 34, textAlign: 'center'}}
              >
                {d.slice(8)}
              </span>
            ))}
            <span style={{width: 92}} />
          </div>
          {state.hab.length ? (
            state.hab.map((x) => {
              const isEd = editingId === x.id;
              return (
                <div key={x.id} className={`it ${x.del ? 'x' : ''}`}>
                  {isEd ? (
                    <span
                      className="tt"
                      style={{display: 'flex', gap: 6, flexWrap: 'wrap'}}
                    >
                      <input
                        value={x.t}
                        placeholder="පුරුද්ද"
                        onChange={(e) =>
                          onUpdateHabit(x.id, {t: e.target.value})
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') setEditingId(null);
                        }}
                        style={{flex: 1, minWidth: 90}}
                      />
                    </span>
                  ) : (
                    <span className="tt">{x.t}</span>
                  )}
                  {!x.del &&
                    ds.map((d) => (
                      <input
                        key={d}
                        type="checkbox"
                        style={{width: 34}}
                        checked={Boolean(x.days && x.days[d])}
                        onChange={() => onToggleHabitDay(x.id, d)}
                      />
                    ))}
                  <span className="mu" style={{width: 34}}>
                    🔥{calcStreak(x)}
                  </span>
                  {x.del ? (
                    <>
                      <button
                        type="button"
                        className="ic"
                        title="Restore"
                        onClick={() => onRestoreHabit(x.id)}
                      >
                        ↩
                      </button>
                      <button
                        type="button"
                        className="ic"
                        title="Permanent delete"
                        onClick={() => onKillHabit(x.id)}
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
                          onSoftDeleteHabit(x.id);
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

  const active = state.pap.filter((x) => !x.del);
  const pts = active.map((x) => (x.s / x.m) * 100);
  const W = 300;
  const H = 100;
  const polyPoints =
    pts.length > 1
      ? pts
          .map(
            (p, i) =>
              `${10 + (i * (W - 20)) / (pts.length - 1)},${
                H - 5 - (p * (H - 10)) / 100
              }`,
          )
          .join(' ')
      : '';

  const submitPaper = () => {
    const s = Number(ps);
    const m = Number(pmMax) || 100;
    if (!ps.trim() || isNaN(s)) return;
    onAddPaper({p: pp, t: pt, y: py, s, m});
    setPs('');
  };

  return (
    <>
      <h1>Past Papers</h1>
      <WidgetToggleBar
        widgetKey="pap"
        state={state}
        onToggle={onToggleWidget}
      />
      <div className="c row">
        <select value={pp} onChange={(e) => setPp(e.target.value)}>
          {subjectOptions.map((sub) => (
            <option key={sub} value={sub}>
              {sub}
            </option>
          ))}
        </select>
        <select value={pt} onChange={(e) => setPt(e.target.value)}>
          <option value="MCQ">MCQ</option>
          <option value="Essay">Essay</option>
        </select>
        <input
          id="py"
          value={py}
          onChange={(e) => setPy(e.target.value)}
          placeholder="අවුරුද්ද"
          size={6}
        />
        <input
          id="ps"
          type="number"
          value={ps}
          onChange={(e) => setPs(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              submitPaper();
            }
          }}
          placeholder="ලකුණු"
          style={{width: 80}}
        />
        <input
          id="pm"
          type="number"
          value={pmMax}
          onChange={(e) => setPmMax(e.target.value)}
          style={{width: 80}}
        />
        <button type="button" className="btn" onClick={submitPaper}>
          එකතු කරන්න
        </button>
      </div>

      <div className="c">
        <h2>වර්ධනය</h2>
        {polyPoints ? (
          <>
            <svg viewBox={`0 0 ${W} ${H}`} style={{width: '100%', height: 140}}>
              <line
                x1="0"
                x2={W}
                y1={H - 5 - (75 * (H - 10)) / 100}
                y2={H - 5 - (75 * (H - 10)) / 100}
                stroke="#3ecf8e"
                strokeDasharray="3"
                opacity={0.5}
              />
              <polyline
                points={polyPoints}
                fill="none"
                stroke="#d71f35"
                strokeWidth={2}
              />
            </svg>
            <div className="mu">කොළ ඉර = A (75%)</div>
          </>
        ) : (
          <div className="mu">ප්‍රස්තාරයට පේපර් 2ක් අවශ්‍යයි.</div>
        )}
      </div>

      <div className="c">
        {state.pap.length ? (
          state.pap.map((x) => {
            const pct = Math.round((x.s / x.m) * 100);
            const isEd = editingId === x.id;
            return (
              <div key={x.id} className={`it ${x.del ? 'x' : ''}`}>
                {isEd ? (
                  <span
                    className="tt"
                    style={{display: 'flex', gap: 6, flexWrap: 'wrap'}}
                  >
                    <input
                      value={x.p}
                      placeholder="Paper"
                      onChange={(e) => onUpdatePaper(x.id, {p: e.target.value})}
                      style={{flex: 1, minWidth: 90}}
                    />
                    <input
                      value={x.t}
                      placeholder="MCQ/Essay"
                      onChange={(e) => onUpdatePaper(x.id, {t: e.target.value})}
                      style={{flex: 1, minWidth: 90}}
                    />
                    <input
                      value={x.y}
                      placeholder="අවුරුද්ද"
                      onChange={(e) => onUpdatePaper(x.id, {y: e.target.value})}
                      style={{flex: 1, minWidth: 90}}
                    />
                    <input
                      type="number"
                      value={x.s}
                      placeholder="ලකුණු"
                      onChange={(e) =>
                        onUpdatePaper(x.id, {s: Number(e.target.value)})
                      }
                      style={{flex: 1, minWidth: 60}}
                    />
                    <input
                      type="number"
                      value={x.m}
                      placeholder="/"
                      onChange={(e) =>
                        onUpdatePaper(x.id, {m: Number(e.target.value) || 100})
                      }
                      style={{flex: 1, minWidth: 60}}
                    />
                  </span>
                ) : (
                  <>
                    <span className="tt">
                      {x.p} · {x.t} · {x.y}
                    </span>
                    <span>
                      {x.s}/{x.m} ({pct}%)
                    </span>
                  </>
                )}
                <b
                  style={{
                    color:
                      pct >= 75
                        ? 'var(--gn)'
                        : pct >= 40
                          ? 'var(--am)'
                          : 'var(--rd)',
                  }}
                >
                  {gradeFromPercent(pct)}
                </b>
                {x.del ? (
                  <>
                    <button
                      type="button"
                      className="ic"
                      title="Restore"
                      onClick={() => onRestorePaper(x.id)}
                    >
                      ↩
                    </button>
                    <button
                      type="button"
                      className="ic"
                      title="Permanent delete"
                      onClick={() => onKillPaper(x.id)}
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
                        onSoftDeletePaper(x.id);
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
          <div className="mu">තවම නෑ.</div>
        )}
      </div>
    </>
  );
};
