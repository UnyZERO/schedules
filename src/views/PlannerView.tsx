import React, {useState} from 'react';
import {WidgetToggleBar} from '../components/WidgetToggleBar';
import {DashboardWidgetKey, ScheduleState, TaskItem} from '../types/schedule';
import {todaySL} from '../utils/storage';

interface PlannerViewProps {
  state: ScheduleState;
  onAddTask: (title: string, date: string) => void;
  onToggleTask: (id: string) => void;
  onUpdateTask: (id: string, patch: Partial<TaskItem>) => void;
  onSoftDeleteTask: (id: string) => void;
  onRestoreTask: (id: string) => void;
  onKillTask: (id: string) => void;
  onToggleWidget: (k: DashboardWidgetKey) => void;
}

export const PlannerView: React.FC<PlannerViewProps> = ({
  state,
  onAddTask,
  onToggleTask,
  onUpdateTask,
  onSoftDeleteTask,
  onRestoreTask,
  onKillTask,
  onToggleWidget,
}) => {
  const t = todaySL();
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(t);
  const [editingId, setEditingId] = useState<string | null>(null);

  const submit = () => {
    const v = title.trim();
    if (!v) return;
    onAddTask(v, date || t);
    setTitle('');
  };

  const renderSection = (heading: string, filterFn: (x: TaskItem) => boolean) => {
    const items = state.tasks
      .filter(filterFn)
      .sort((a, b) => (a.d > b.d ? 1 : -1));
    return (
      <div className="c">
        <h2>{heading}</h2>
        {items.length ? (
          items.map((x) => {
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
                    <span
                      className={`mu ${!x.done && !x.del && x.d < t ? 'od' : ''}`}
                    >
                      {x.d}
                    </span>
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
          <div className="mu">හිස්</div>
        )}
      </div>
    );
  };

  return (
    <>
      <h1>Planner</h1>
      <WidgetToggleBar
        widgetKey="today"
        state={state}
        onToggle={onToggleWidget}
      />
      <div className="c row">
        <input
          id="nt"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              submit();
            }
          }}
          placeholder="අලුත් ටාස්ක්"
          style={{flex: 1, minWidth: 160}}
        />
        <input
          id="nd"
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
        <button type="button" className="btn" onClick={submit}>
          එකතු කරන්න
        </button>
      </div>
      {renderSection('අද සහ ඉවර නොකළ', (x) => !x.done && x.d <= t)}
      {renderSection('ඉදිරි', (x) => x.d > t)}
      {renderSection('ඉවර කළ', (x) => Boolean(x.done) && x.d <= t)}
      <p className="mu">
        🗑 = රතු ඉරකින් කැපෙනවා. ↩ ආපහු ගන්න, ⛔ සදහටම මකන්න.
      </p>
    </>
  );
};
