import React, {useEffect, useState} from 'react';
import {WordCounterBar} from '../components/WordCounterBar';
import {DashboardWidgetKey, ScheduleState, TaskItem, ViewId} from '../types/schedule';
import {handleTextareaKeyDown} from '../utils/keyboard';
import {
  daysBetween,
  formatTimer,
  getAllRoots,
  getDueRevisions,
  getModeSubjects,
  getNodePercent,
  getPaperAverage,
  getSriLankaCountdown,
  getWeeklyStudyMinutes,
  gradeFromPercent,
  hasNoSubjects,
  isWidgetShown,
  pad2,
  todaySL,
} from '../utils/storage';

interface DashboardViewProps {
  state: ScheduleState;
  isMobile: boolean;
  monthlyUsers: number | null;
  timerLeft: number;
  timerRunning: boolean;
  onToggleTimer: () => void;
  onNavigate: (v: ViewId) => void;
  onQuickAddTask: (title: string) => void;
  onToggleTask: (id: string) => void;
  onSoftDeleteTask: (id: string) => void;
  onRestoreTask: (id: string) => void;
  onKillTask: (id: string) => void;
  onUpdateTask: (id: string, patch: Partial<TaskItem>) => void;
  onMarkRevised: (nodeId: string) => void;
  onUpdateRoadmap: (month: string, text: string) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  state,
  isMobile,
  monthlyUsers,
  timerLeft,
  timerRunning,
  onToggleTimer,
  onNavigate,
  onQuickAddTask,
  onToggleTask,
  onSoftDeleteTask,
  onRestoreTask,
  onKillTask,
  onUpdateTask,
  onMarkRevised,
  onUpdateRoadmap,
}) => {
  const [quickTitle, setQuickTitle] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [cd, setCd] = useState(() => getSriLankaCountdown(state.exam, state.et));

  useEffect(() => {
    setCd(getSriLankaCountdown(state.exam, state.et));
    const id = window.setInterval(() => {
      setCd(getSriLankaCountdown(state.exam, state.et));
    }, 1000);
    return () => clearInterval(id);
  }, [state.exam, state.et]);

  const pm = state.mode === 'p';
  const pw = state.mode === 'w';
  const isGoalOrPro = pm || pw;
  const noSubj = hasNoSubjects(state);
  const t = todaySL();
  const d = daysBetween(t, state.exam);
  const dv = getDueRevisions(state);
  const pend = state.tasks.filter((x) => !x.del && !x.done && x.d <= t);
  const av = getPaperAverage(state);
  const P = state.prof;
  const roots = getAllRoots(state);
  const activeScrCount = state.scr.filter((x) => !x.del).length;

  const showBlock = (k: DashboardWidgetKey) =>
    isWidgetShown(state, k) &&
    !(isGoalOrPro && (k === 'rev' || k === 'pap')) &&
    !(noSubj && (k === 'syl' || k === 'rev'));

  const tl = state.tasks
    .filter((x) => !x.done && x.d <= t)
    .sort((a, b) => (a.d > b.d ? 1 : -1));
  const pl = state.pap.filter((x) => !x.del).slice(-5).reverse();
  const modeSubjects = getModeSubjects(state);

  const habitsToday = () => {
    const active = state.hab.filter((x) => !x.del);
    return `${active.filter((x) => x.days && x.days[t]).length}/${active.length}`;
  };

  const cdLabels = ['මාස', 'දවස්', 'පැය', 'මිනි', 'තත්'];
  const renderCountdown = () => (
    <div className="cd" id="cd">
      {cd.map((v, i) => (
        <React.Fragment key={i}>
          {i > 0 && <i>:</i>}
          <div>
            <b>{pad2(v)}</b>
            <small>{cdLabels[i]}</small>
          </div>
        </React.Fragment>
      ))}
    </div>
  );

  const submitQuick = () => {
    const v = quickTitle.trim();
    if (!v) return;
    onQuickAddTask(v);
    setQuickTitle('');
  };

  return (
    <>
      <div className="hero">
        <div className="hl">
          <div>
            <h1>
              UnyZERO <em>Schedules</em>
            </h1>
            {P.name && (
              <div>
                ආයුබෝවන්, <b>{P.name}</b>
              </div>
            )}
            <div className="mu">
              {P.tag ||
                (pw
                  ? 'Professional · Focus · Delivery'
                  : pm
                    ? 'Personal · Focus · Growth'
                    : noSubj
                      ? 'Study · Focused Track'
                      : `A/L ${modeSubjects.join(' · ')} · ඉලක්කය A`)}
              {P.year ? ` · ${P.year}` : ''}
            </div>
          </div>
        </div>
        {!isMobile && renderCountdown()}
        {monthlyUsers !== null && (
          <div className="hero-users">
            {monthlyUsers.toLocaleString()} monthly users
          </div>
        )}
      </div>

      {isMobile && <div className="c cdc">{renderCountdown()}</div>}

      {isMobile ? (
        <div className="mob-smart-grid">
          {showBlock('d') && (
            <button
              type="button"
              className="c mob-smart-tile"
              onClick={() => onNavigate('cal')}
            >
              <div className="mob-tile-head">
                <span className="mu">{isGoalOrPro ? 'ඉලක්කයට' : 'විභාගයට'}</span>
                <span className="mob-tile-go">↗</span>
              </div>
              <div className="mob-tile-val">{Math.max(d, 0)}</div>
              <div className="mu">දවස් (සති {Math.ceil(Math.max(d, 0) / 7)})</div>
            </button>
          )}
          {showBlock('t') && (
            <button
              type="button"
              className="c mob-smart-tile"
              onClick={() => onNavigate(pw ? 'cal' : 'plan')}
            >
              <div className="mob-tile-head">
                <span className="mu">අද / ප්‍රමාද ටාස්ක්</span>
                <span className="mob-tile-go">↗</span>
              </div>
              <div className="mob-tile-val">{pend.length}</div>
              <div className="mu">Planner වෙත →</div>
            </button>
          )}
          {showBlock('s') && (
            <button
              type="button"
              className="c mob-smart-tile"
              onClick={() => onNavigate('tim')}
            >
              <div className="mob-tile-head">
                <span className="mu">අද පාඩම් කාලය</span>
                <span className="mob-tile-go">↗</span>
              </div>
              <div className="mob-tile-val">
                {state.study[t] || 0}
                <small>m</small>
              </div>
              <div className="mu">සතිය {getWeeklyStudyMinutes(state)} min</div>
            </button>
          )}
          {showBlock('p') && (
            <button
              type="button"
              className="c mob-smart-tile"
              onClick={() =>
                onNavigate(pw ? 'scr' : pm ? 'growth' : 'pap')
              }
            >
              <div className="mob-tile-head">
                <span className="mu">
                  {pw ? 'Scripts' : pm ? 'අද පුරුදු' : 'Paper සාමාන්‍යය'}
                </span>
                <span className="mob-tile-go">↗</span>
              </div>
              <div className="mob-tile-val">
                {pw
                  ? activeScrCount
                  : pm
                    ? habitsToday()
                    : av === null
                      ? '–'
                      : `${av}%`}
              </div>
              <div className="mu">
                {pw
                  ? 'Scripts විවෘත කරන්න'
                  : pm
                    ? 'Growth tracker'
                    : av === null
                      ? 'Papers එක් කරන්න'
                      : `ශ්‍රේණිය ${gradeFromPercent(av)}`}
              </div>
            </button>
          )}
        </div>
      ) : (
        <div className="g">
          {showBlock('d') && (
            <div className="c">
              <div className="big">{Math.max(d, 0)}</div>
              <div className="mu">
                {isGoalOrPro ? 'ඉලක්කයට' : 'විභාගයට'} දවස් (සති{' '}
                {Math.ceil(Math.max(d, 0) / 7)})
              </div>
            </div>
          )}
          {showBlock('t') && (
            <div className="c">
              <div className="big">{pend.length}</div>
              <div className="mu">අද / ප්‍රමාද ටාස්ක්</div>
            </div>
          )}
          {showBlock('s') && (
            <div className="c">
              <div className="big">
                {state.study[t] || 0}
                <small> min</small>
              </div>
              <div className="mu">
                අද පාඩම් · සතිය {getWeeklyStudyMinutes(state)} min
              </div>
            </div>
          )}
          {showBlock('p') && (
            <div className="c">
              <div className="big">
                {pw
                  ? activeScrCount
                  : pm
                    ? habitsToday()
                    : av === null
                      ? '–'
                      : `${av}% ${gradeFromPercent(av)}`}
              </div>
              <div className="mu">
                {pw ? 'Scripts' : pm ? 'අද පුරුදු' : 'Past paper සාමාන්‍යය'}
              </div>
            </div>
          )}
        </div>
      )}

      {showBlock('syl') && (
        <div className="c">
          <h2>
            {pw
              ? 'Work ප්‍රගතිය'
              : pm
                ? 'ඉලක්ක ප්‍රගතිය'
                : 'සිලබස් ප්‍රගතිය'}
          </h2>
          {roots.map((R, idx) => {
            const pct = getNodePercent(R);
            return (
              <div key={R.id} style={{marginBottom: idx < roots.length - 1 ? 12 : 0}}>
                <div className="row sp">
                  <span>{R.n}</span>
                  <span className="mu">{pct}%</span>
                </div>
                <div className="bar">
                  <i style={{width: `${pct}%`}} />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showBlock('today') && (
        <div className="c">
          <h2>අද කළ යුතු</h2>
          <div className="row">
            <input
              id="dq"
              value={quickTitle}
              onChange={(e) => setQuickTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  submitQuick();
                }
              }}
              placeholder="ඉක්මන් ටාස්ක් (Enter)"
              style={{flex: 1, minWidth: 140}}
            />
            <button type="button" className="btn" onClick={submitQuick}>
              ＋
            </button>
          </div>
          {tl.length ? (
            tl.map((x) => {
              const isEd = editingId === x.id;
              return (
                <div key={x.id} className={`it ${x.del ? 'x' : ''}`}>
                  {!x.del && (
                    <input
                      type="checkbox"
                      checked={Boolean(x.done)}
                      onChange={() => onToggleTask(x.id)}
                    />
                  )}
                  {isEd ? (
                    <span
                      className="tt"
                      style={{display: 'flex', gap: 6, flexWrap: 'wrap'}}
                    >
                      <input
                        value={x.t}
                        placeholder="ටාස්ක්"
                        onChange={(e) => onUpdateTask(x.id, {t: e.target.value})}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') setEditingId(null);
                        }}
                        style={{flex: 1, minWidth: 90}}
                      />
                      <input
                        type="date"
                        value={x.d}
                        onChange={(e) => onUpdateTask(x.id, {d: e.target.value})}
                        style={{flex: 1, minWidth: 90}}
                      />
                    </span>
                  ) : (
                    <>
                      <span className="tt">{x.t}</span>
                      <span className={`mu ${x.d < t ? 'od' : ''}`}>{x.d}</span>
                    </>
                  )}
                  {x.del ? (
                    <>
                      <button
                        type="button"
                        className="ic"
                        title="Restore"
                        onClick={() => onRestoreTask(x.id)}
                      >
                        ↩
                      </button>
                      <button
                        type="button"
                        className="ic"
                        title="Permanent delete"
                        onClick={() => onKillTask(x.id)}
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
                          onSoftDeleteTask(x.id);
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
            <div className="mu">අද ටාස්ක් නෑ.</div>
          )}
        </div>
      )}

      {showBlock('rev') && (
        <div className="c">
          <h2>නැවත පරිශීලනය (3 / 7 / 21 දවස්)</h2>
          {dv.length ? (
            dv.slice(0, 8).map((n) => (
              <div key={n.id} className="it">
                <span className="tt">{n.n}</span>
                <button
                  type="button"
                  className="btn s"
                  onClick={() => onMarkRevised(n.id)}
                >
                  revise කළා
                </button>
              </div>
            ))
          ) : (
            <div className="mu">
              දැනට නෑ. පාඩමක් &quot;ඉවරයි&quot; කළාම මෙතැනට එනවා.
            </div>
          )}
        </div>
      )}

      {showBlock('pap') && (
        <div className="c">
          <h2>අන්තිම Papers</h2>
          {pl.length ? (
            pl.map((x) => {
              const q = Math.round((x.s / x.m) * 100);
              return (
                <div key={x.id} className="it">
                  <span className="tt">
                    {x.p} · {x.t} · {x.y}
                  </span>
                  <span>{q}%</span>
                  <b>{gradeFromPercent(q)}</b>
                </div>
              );
            })
          ) : (
            <div className="mu">තවම නෑ.</div>
          )}
        </div>
      )}

      {showBlock('mis') && (
        <div className="c">
          <h2>Mistakes (අන්තිම 3)</h2>
          {state.mis.filter((x) => !x.del).length ? (
            state.mis
              .filter((x) => !x.del)
              .slice(-3)
              .reverse()
              .map((x) => (
                <div key={x.id} className="it">
                  <span className="tt">{x.t}</span>
                  <span className="mu">{x.r.slice(0, 50)}</span>
                </div>
              ))
          ) : (
            <div className="mu">නෑ</div>
          )}
        </div>
      )}

      {showBlock('tri') && (
        <div className="c">
          <h2>Tricks</h2>
          {state.tri.filter((x) => !x.del).length ? (
            state.tri
              .filter((x) => !x.del)
              .slice(-3)
              .reverse()
              .map((x) => (
                <div key={x.id} className="it">
                  <span className="tt">{x.t}</span>
                  <span className="mu">{x.x.slice(0, 50)}</span>
                </div>
              ))
          ) : (
            <div className="mu">නෑ</div>
          )}
        </div>
      )}

      {showBlock('tim') && (
        <div className="c">
          <h2>Clock</h2>
          <div className="tm" style={{fontSize: 44}}>
            {formatTimer(timerLeft)}
          </div>
          <div className="row" style={{justifyContent: 'center'}}>
            <button type="button" className="btn" onClick={onToggleTimer}>
              {timerRunning ? 'Pause' : 'Start'}
            </button>
            <button
              type="button"
              className="btn s"
              onClick={() => onNavigate('tim')}
            >
              Clock පිටුව
            </button>
          </div>
        </div>
      )}

      {showBlock('road') && (
        <div className="c">
          <h2>මේ මාසයේ ඉලක්ක</h2>
          <textarea
            value={state.road[t.slice(0, 7)] || ''}
            onChange={(e) => onUpdateRoadmap(t.slice(0, 7), e.target.value)}
            onKeyDown={(e) =>
              handleTextareaKeyDown(e, {
                isMobile,
                value: state.road[t.slice(0, 7)] || '',
                onChange: (val) => onUpdateRoadmap(t.slice(0, 7), val),
              })
            }
            placeholder="ඉලක්ක..."
          />
        </div>
      )}

      {showBlock('bak') && (
        <div className="c">
          <h2>Backup</h2>
          <button
            type="button"
            className="btn s"
            onClick={() => onNavigate('bak')}
          >
            Export / Import
          </button>
        </div>
      )}

      {pw && <WordCounterBar />}
    </>
  );
};
