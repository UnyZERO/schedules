import React, {useState} from 'react';
import {createPortal} from 'react-dom';
import {WidgetToggleBar} from '../components/WidgetToggleBar';
import {DashboardWidgetKey, ScheduleState, SyllabusNode} from '../types/schedule';
import {
  createTree,
  ensureSubjectNodes,
  findNode,
  getAllRoots,
  getNodePercent,
  isNodeComplete,
  removeNode,
  safeUrl,
  STATUS_COLORS,
  STATUS_LABELS,
  todaySL,
  uid,
} from '../utils/storage';

interface SyllabusViewProps {
  state: ScheduleState;
  embedded?: boolean;
  onUpdateState: (updater: (prev: ScheduleState) => ScheduleState) => void;
  onToggleWidget: (k: DashboardWidgetKey) => void;
}

export const SyllabusView: React.FC<SyllabusViewProps> = ({
  state,
  embedded = false,
  onUpdateState,
  onToggleWidget,
}) => {
  const [openMap, setOpenMap] = useState<Record<string, boolean>>({});
  const [editing, setEditing] = useState<Record<string, boolean>>({});
  const [addingTarget, setAddingTarget] = useState<string | null>(null);
  const [newNodeName, setNewNodeName] = useState('');
  const [addingRoot, setAddingRoot] = useState(false);
  const [newRootName, setNewRootName] = useState('');
  const [filterOpen, setFilterOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<number | null>(null);

  const pm = state.mode === 'p';
  const pw = state.mode === 'w';
  const isCustomTree = pm || pw;
  const customKey = pw ? 'Work' : 'Personal';
  const roots = getAllRoots(state);
  const cleanQuery = query.trim().toLowerCase();
  const isFiltering = Boolean(cleanQuery) || statusFilter !== null;

  const nodeMatchesFilter = (node: SyllabusNode): boolean => {
    if (!isFiltering) return true;
    const textMatch =
      !cleanQuery ||
      `${node.n} ${node.note || ''}`.toLowerCase().includes(cleanQuery);
    if (node.kids.length === 0) {
      const statusMatch = statusFilter === null || node.st === statusFilter;
      return textMatch && statusMatch;
    }
    const childMatches = node.kids.some(nodeMatchesFilter);
    if (statusFilter !== null) return childMatches;
    return textMatch || childMatches;
  };

  const mutateRoots = (fn: (clonedSyl: Record<string, SyllabusNode[]>) => void) => {
    onUpdateState((prev) => {
      const clonedSyl: Record<string, SyllabusNode[]> = JSON.parse(
        JSON.stringify(prev.syl),
      );
      const next: ScheduleState = {...prev, syl: clonedSyl};
      // Ensure initialized
      ensureSubjectNodes(next, isCustomTree ? customKey : prev.sub);
      if (!isCustomTree) {
        ensureSubjectNodes(next, 'Physics');
        ensureSubjectNodes(next, 'Chemistry');
      }
      fn(clonedSyl);
      return next;
    });
  };

  const getActiveRootsFromSyl = (syl: Record<string, SyllabusNode[]>) =>
    isCustomTree
      ? syl[customKey] || []
      : [
          ...(syl[state.sub] || []),
          ...(syl['Physics'] || []),
          ...(syl['Chemistry'] || []),
        ];

  const handleToggleTick = (id: string) => {
    mutateRoots((syl) => {
      const node = findNode(getActiveRootsFromSyl(syl), id);
      if (!node) return;
      const markDone = !isNodeComplete(node);
      const today = todaySL();
      const applyRecursive = (target: SyllabusNode) => {
        target.st = markDone ? 2 : 0;
        if (target.kids.length === 0) {
          if (markDone) {
            target.dt = today;
            target.rv = [];
          } else {
            delete target.dt;
            delete target.rv;
          }
        } else {
          target.kids.forEach(applyRecursive);
        }
      };
      applyRecursive(node);
    });
  };

  const handleUpdateField = (
    id: string,
    field: 'n' | 'note' | 'link',
    val: string,
  ) => {
    mutateRoots((syl) => {
      const node = findNode(getActiveRootsFromSyl(syl), id);
      if (node) node[field] = val;
    });
  };

  const handleAddChild = (parentId: string) => {
    const name = newNodeName.trim();
    if (!name) return;
    mutateRoots((syl) => {
      const node = findNode(getActiveRootsFromSyl(syl), parentId);
      if (node) {
        node.kids.push({id: uid(), n: name, st: 0, kids: []});
      }
    });
    setOpenMap((prev) => ({...prev, [parentId]: true}));
    setNewNodeName('');
    setAddingTarget(null);
  };

  const handleRemoveNode = (id: string) => {
    if (!window.confirm('මකන්නද? (අනු කොටස් සමඟම)')) return;
    mutateRoots((syl) => {
      const keys = isCustomTree
        ? [customKey]
        : [state.sub, 'Physics', 'Chemistry'];
      for (const k of keys) {
        if (syl[k] && removeNode(syl[k], id)) break;
      }
    });
  };

  const handleAddRoot = () => {
    const name = newRootName.trim();
    if (!name) return;
    mutateRoots((syl) => {
      syl[customKey] = syl[customKey] || [];
      syl[customKey].push(
        pw
          ? createTree(name, 3, 3, 'Task', 'Subtask')
          : createTree(name, 3, 3, 'ඉලක්කය', 'පියවර'),
      );
    });
    setNewRootName('');
    setAddingRoot(false);
  };

  const renderNode = (n: SyllabusNode, depth = 0): React.ReactNode => {
    const hasKids = n.kids.length > 0;
    const isEd = Boolean(editing[n.id]);
    const validLink = safeUrl(n.link);
    const pct = hasKids ? getNodePercent(n) : n.st === 2 ? 100 : 0;
    const isChecked = isNodeComplete(n);
    const isPartial = hasKids && !isChecked && pct > 0;

    const tickButton = (
      <button
        type="button"
        className={`syl-chk${isChecked ? ' on' : isPartial ? ' part' : ''}`}
        aria-pressed={isChecked}
        aria-label={
          isChecked ? 'නිම කළා ඉවත් කරන්න' : 'නිම කළා ලෙස ලකුණු කරන්න'
        }
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          handleToggleTick(n.id);
        }}
      >
        {isChecked ? '✓' : isPartial ? '−' : ''}
      </button>
    );

    const header = (
      <>
        {isEd ? (
          <div
            className="syl-ed-row"
            onClick={(e) => e.stopPropagation()}
          >
            {tickButton}
            <div className="syl-ed-fields">
              <input
                value={n.n}
                onChange={(e) => handleUpdateField(n.id, 'n', e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    setEditing((prev) => ({...prev, [n.id]: false}));
                  }
                }}
                placeholder="නම"
              />
              <input
                placeholder="notes / tricks"
                value={n.note || ''}
                onChange={(e) => handleUpdateField(n.id, 'note', e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    setEditing((prev) => ({...prev, [n.id]: false}));
                  }
                }}
              />
              <input
                placeholder="link"
                value={n.link || ''}
                onChange={(e) => handleUpdateField(n.id, 'link', e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    setEditing((prev) => ({...prev, [n.id]: false}));
                  }
                }}
              />
            </div>
            <div className="syl-ed-actions">
              {hasKids && (
                <span
                  className="mu"
                  style={{
                    fontVariantNumeric: 'tabular-nums',
                    color: pct === 100 ? 'var(--gn)' : undefined,
                  }}
                >
                  {pct}%
                </span>
              )}
              <button
                type="button"
                className="ic"
                onClick={(e) => {
                  e.stopPropagation();
                  setAddingTarget(n.id);
                  setNewNodeName('');
                }}
              >
                ＋
              </button>
              <button
                type="button"
                className="ic"
                onClick={(e) => {
                  e.stopPropagation();
                  handleRemoveNode(n.id);
                }}
              >
                ✕
              </button>
              <button
                type="button"
                className="ic sv2"
                onClick={(e) => {
                  e.stopPropagation();
                  setEditing((prev) => ({...prev, [n.id]: false}));
                }}
              >
                ✔ Save
              </button>
            </div>
          </div>
        ) : (
          <>
            {tickButton}
            <span className={`tt${depth >= 2 ? ' syl-sub' : ''}`}>{n.n}</span>
            {hasKids && (
              <span
                className="mu"
                style={{
                  fontVariantNumeric: 'tabular-nums',
                  color: pct === 100 ? 'var(--gn)' : undefined,
                }}
              >
                {pct}%
              </span>
            )}
            <button
              type="button"
              className="ic"
              onClick={(e) => {
                e.stopPropagation();
                setEditing((prev) => ({...prev, [n.id]: true}));
              }}
            >
              ✎
            </button>
          </>
        )}
      </>
    );

    const meta = !isEd && (n.note || validLink) && (
      <div style={{width: '100%'}}>
        {n.note && <div className="mu">📝 {n.note}</div>}
        {validLink && (
          <a href={validLink} target="_blank" rel="noopener noreferrer">
            🔗 link
          </a>
        )}
      </div>
    );

    if (hasKids) {
      const visibleKids = isFiltering
        ? n.kids.filter(nodeMatchesFilter)
        : n.kids;
      return (
        <details
          key={n.id}
          className="tree-det"
          open={isFiltering ? true : Boolean(openMap[n.id])}
          onToggle={(e) => {
            if (isFiltering) return;
            const isOpen = (e.currentTarget as HTMLDetailsElement).open;
            setOpenMap((prev) => ({...prev, [n.id]: isOpen}));
          }}
        >
          <summary className={isEd ? 'editing' : undefined}>{header}</summary>
          <div className="kids">
            {meta}
            {visibleKids.map((kid) => renderNode(kid, depth + 1))}
          </div>
        </details>
      );
    }

    return (
      <div key={n.id} className={`it${isEd ? ' editing' : ''}`} style={{flexWrap: 'wrap'}}>
        {header}
        {meta}
      </div>
    );
  };

  const visibleRoots = isFiltering ? roots.filter(nodeMatchesFilter) : roots;

  return (
    <>
      {!embedded && <h1>{pw ? 'Tasks' : pm ? 'Goals' : 'Syllabus'}</h1>}
      <WidgetToggleBar
        widgetKey="syl"
        state={state}
        onToggle={onToggleWidget}
      />
      <p className="mu">
        වම් පස ✓ කොටුවෙන් නිම කළ බව ලකුණු කරන්න, ＋ අලුත්{' '}
        {pw ? 'Task / Subtask' : 'පාඩම/අනු පාඩම'}, ✎ නම, 📝 notes + link
        (Drive/YouTube), ✕ මකන්න.
      </p>
      <div className="row">
        {isCustomTree && (
          <button
            type="button"
            className="btn s"
            onClick={() => setAddingRoot(true)}
          >
            ＋ Create my own
          </button>
        )}
        <button
          type="button"
          className="st"
          style={
            filterOpen || isFiltering
              ? {borderColor: 'var(--rd)', color: '#fff'}
              : undefined
          }
          onClick={() => setFilterOpen((v) => !v)}
        >
          🔍 Filter {isFiltering ? '●' : ''}
        </button>
        {isFiltering && (
          <button
            type="button"
            className="rs"
            style={{padding: '2px 8px', fontSize: 12}}
            onClick={() => {
              setQuery('');
              setStatusFilter(null);
            }}
          >
            Clear ✕
          </button>
        )}
      </div>

      {filterOpen && (
        <div className="c filter-bar">
          <div className="row" style={{marginBottom: 6}}>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="🔍 පාඩම / සටහන් සොයන්න..."
              style={{flex: 1, minWidth: 160}}
            />
          </div>
          <div className="row" style={{marginBottom: 0, gap: 6}}>
            <button
              type="button"
              className="st"
              style={
                statusFilter === null
                  ? {background: 'rgba(255,255,255,0.16)', color: '#fff'}
                  : undefined
              }
              onClick={() => setStatusFilter(null)}
            >
              සියල්ල
            </button>
            {STATUS_LABELS.map((lbl, idx) => (
              <button
                key={lbl}
                type="button"
                className="st"
                style={{
                  color: STATUS_COLORS[idx],
                  background:
                    statusFilter === idx
                      ? 'rgba(255,255,255,0.16)'
                      : undefined,
                  borderColor:
                    statusFilter === idx ? STATUS_COLORS[idx] : undefined,
                }}
                onClick={() =>
                  setStatusFilter((prev) => (prev === idx ? null : idx))
                }
              >
                ● {lbl}
              </button>
            ))}
          </div>
        </div>
      )}

      {visibleRoots.length ? (
        visibleRoots.map((R) => (
          <div key={R.id} className="c">
            {renderNode(R, 0)}
          </div>
        ))
      ) : (
        <div className="c mu">ගැලපෙන කොටස් හමු නොවීය.</div>
      )}

      {addingTarget &&
        createPortal(
          <div className="mdl" onClick={() => setAddingTarget(null)}>
            <div className="c" onClick={(e) => e.stopPropagation()}>
              <div className="row sp">
                <b>නම</b>
                <button
                  type="button"
                  className="ic"
                  onClick={() => setAddingTarget(null)}
                >
                  ✕
                </button>
              </div>
              <div className="row">
                <input
                  autoFocus
                  value={newNodeName}
                  onChange={(e) => setNewNodeName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleAddChild(addingTarget);
                  }}
                  placeholder="නව පාඩම / අනු පාඩම"
                  style={{flex: 1}}
                />
                <button
                  type="button"
                  className="btn"
                  onClick={() => handleAddChild(addingTarget)}
                >
                  එකතු
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {addingRoot &&
        createPortal(
          <div className="mdl" onClick={() => setAddingRoot(false)}>
            <div className="c" onClick={(e) => e.stopPropagation()}>
              <div className="row sp">
                <b>
                  {pw
                    ? 'ඔයාගේම Work ක්ෂේත්‍රයේ නම'
                    : 'ඔයාගේම Goal ක්ෂේත්‍රයේ නම'}
                </b>
                <button
                  type="button"
                  className="ic"
                  onClick={() => setAddingRoot(false)}
                >
                  ✕
                </button>
              </div>
              <div className="row">
                <input
                  autoFocus
                  value={newRootName}
                  onChange={(e) => setNewRootName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleAddRoot();
                  }}
                  placeholder={pw ? 'උදා: Marketing / Projects' : 'උදා: Fitness / Language'}
                  style={{flex: 1}}
                />
                <button type="button" className="btn" onClick={handleAddRoot}>
                  එකතු
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
};
