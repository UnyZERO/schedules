import React, {useState} from 'react';
import {LinkItem, ScheduleState} from '../types/schedule';
import {normalizeLinkUrl, uid} from '../utils/storage';

interface LinksViewProps {
  state: ScheduleState;
  onUpdateState: (updater: (prev: ScheduleState) => ScheduleState) => void;
}

export const LinksView: React.FC<LinksViewProps> = ({state, onUpdateState}) => {
  const [editingId, setEditingId] = useState<string | null>(null);

  const items = state.lnk
    .filter((x) => !x.del)
    .slice()
    .sort((a, b) => (b.pin || 0) - (a.pin || 0));

  const handleAdd = () => {
    const id = uid();
    onUpdateState((prev) => ({
      ...prev,
      lnk: [{id, t: '', u: ''}, ...prev.lnk],
    }));
    setEditingId(id);
  };

  const handleUpdate = (id: string, patch: Partial<LinkItem>) => {
    onUpdateState((prev) => ({
      ...prev,
      lnk: prev.lnk.map((x) => (x.id === id ? {...x, ...patch} : x)),
    }));
  };

  const handleSave = (id: string) => {
    setEditingId(null);
    onUpdateState((prev) => ({
      ...prev,
      lnk: prev.lnk.filter((x) => x.id !== id || Boolean(x.t.trim() || x.u.trim())),
    }));
  };

  const handleDelete = (id: string) => {
    if (!window.confirm('මකන්නද?')) return;
    if (editingId === id) setEditingId(null);
    onUpdateState((prev) => ({
      ...prev,
      lnk: prev.lnk.filter((x) => x.id !== id),
    }));
  };

  return (
    <>
      <h1>Links</h1>
      <div className="lg2">
        <button type="button" className="ladd" onClick={handleAdd}>
          ＋ Add link
        </button>

        {items.map((item) => {
          const isEd = editingId === item.id;
          const safeHref = normalizeLinkUrl(item.u);

          if (isEd) {
            return (
              <div key={item.id} className="lc lc-edit" style={{cursor: 'default'}}>
                <button
                  type="button"
                  className="ic le sv2"
                  title="Save"
                  onClick={() => handleSave(item.id)}
                >
                  ✔
                </button>
                <input
                  autoFocus
                  value={item.t}
                  placeholder="Topic"
                  onChange={(e) => handleUpdate(item.id, {t: e.target.value})}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleSave(item.id);
                    }
                  }}
                  style={{width: '100%', marginBottom: 6}}
                />
                <input
                  value={item.u}
                  placeholder="https://..."
                  onChange={(e) => handleUpdate(item.id, {u: e.target.value})}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleSave(item.id);
                    }
                  }}
                  style={{width: '100%'}}
                />
                <div className="row" style={{margin: '8px 0 0'}}>
                  <button
                    type="button"
                    className="st"
                    onClick={() =>
                      handleUpdate(item.id, {pin: item.pin ? 0 : 1})
                    }
                  >
                    {item.pin ? '📌 Pinned' : '📍 Pin'}
                  </button>
                  <button
                    type="button"
                    className="st sv2"
                    style={{borderColor: 'rgba(62, 207, 142, 0.45)'}}
                    onClick={() => handleSave(item.id)}
                  >
                    ✔ Save
                  </button>
                  <button
                    type="button"
                    className="st"
                    onClick={() => handleDelete(item.id)}
                  >
                    🗑 Delete
                  </button>
                </div>
              </div>
            );
          }

          return (
            <div key={item.id} className="lc">
              <button
                type="button"
                className="ic le"
                title="Edit"
                onClick={() => setEditingId(item.id)}
              >
                ✎
              </button>
              {safeHref ? (
                <a
                  href={safeHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="lc-anchor"
                >
                  <h4>
                    {item.pin ? '📌 ' : ''}
                    {item.t || 'Untitled'}
                  </h4>
                  <p>{item.u}</p>
                </a>
              ) : (
                <div
                  className="lc-anchor"
                  onClick={() => setEditingId(item.id)}
                >
                  <h4>
                    {item.pin ? '📌 ' : ''}
                    {item.t || 'Untitled'}
                  </h4>
                  <p>{item.u || 'URL එකක් දමන්න'}</p>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
};
