import React, {useEffect, useMemo, useRef, useState} from 'react';
import {MonthlyBackupBanner} from '../components/MonthlyBackupBanner';
import {
  AppMode,
  MODE_REGISTRY,
  NON_REMOVABLE_VIEWS,
  PINNED_FIRST_VIEW,
  ScheduleState,
  ThemeMode,
  ViewId,
} from '../types/schedule';
import {
  daysBetween,
  enforceNavViews,
  getAllRoots,
  getModeSubjects,
  getSriLankaCountdown,
  hasNoSubjects,
  pad2,
  todaySL,
} from '../utils/storage';

export interface CatalogNavMeta {
  id: ViewId;
  icon: string;
  label: string;
  group: 'core' | 'study' | 'personal' | 'pro';
  desc: string;
}

export const STUDIO_CATALOG: CatalogNavMeta[] = [
  {id: 'dash', icon: '🏠', label: 'Dashboard', group: 'core', desc: 'ප්‍රධාන පුවරුව (ස්ථිර #1)'},
  {id: 'cal', icon: '📅', label: 'Calendar', group: 'core', desc: 'මාසික, දින හා සතිපතා Task Board'},
  {id: 'tim', icon: '⏱', label: 'Clock', group: 'core', desc: 'Pomodoro, Stopwatch, Music'},
  {id: 'how', icon: '❓', label: 'How to Use', group: 'core', desc: 'උපදෙස් සහ මාර්ගෝපදේශ'},
  {id: 'bak', icon: '⚙', label: 'Backup', group: 'core', desc: 'JSON Export / Import (ස්ථිර)'},
  {id: 'prof', icon: '👤', label: 'Edit Profile', group: 'core', desc: 'නම, විභාග/ඉලක්ක සහ Theme (ස්ථිර)'},
  {id: 'contact', icon: '📬', label: 'Contact Us!', group: 'core', desc: 'සම්බන්ධ වීමට (ස්ථිර)'},

  {id: 'syl', icon: '📚', label: 'Syllabus', group: 'study', desc: 'පාඩම් සහ Revision ප්‍රගතිය'},
  {id: 'plan', icon: '✅', label: 'Planner', group: 'study', desc: 'දෛනික වැඩ සහ Countdown'},
  {id: 'pap', icon: '📝', label: 'Papers', group: 'study', desc: 'Past Papers ලකුණු සහ ප්‍රස්ථාර'},
  {id: 'vault', icon: '🗄', label: 'Study Vault', group: 'study', desc: 'Mistakes, Tricks සහ Resources'},
  {id: 'road', icon: '🗺', label: 'Roadmap', group: 'study', desc: 'මාස 9 ඉලක්ක සැලසුම'},

  {id: 'growth', icon: '🌱', label: 'Growth', group: 'personal', desc: 'Goals සහ පුරුදු (Habits)'},
  {id: 'mis', icon: '💰', label: 'Money / Mistakes', group: 'personal', desc: 'ආදායම්/වියදම් හා සටහන්'},
  {id: 'tri', icon: '🗒', label: 'Notes / Tricks', group: 'personal', desc: 'වැදගත් කෙටි සටහන්'},

  {id: 'scr', icon: '📝', label: 'Scripts', group: 'pro', desc: 'Rich Document & Word Export'},
  {id: 'lnk', icon: '🔗', label: 'Links', group: 'pro', desc: 'Pinned Web Shortcuts'},
  {id: 'cod', icon: '💻', label: 'Code', group: 'pro', desc: 'HTML/CSS/JS Editor + Live Preview'},
  {id: 'flow', icon: '🧭', label: 'Project Flow', group: 'pro', desc: 'Timeline, Roadmap & Milestones'},
  {id: 'pad', icon: '🗒', label: 'Scratchpad', group: 'pro', desc: 'Quick Notes -> Scripts/Code'},
];

const STREAM_PRESETS: Array<{
  label: string;
  sub: 'Combined Maths' | 'Biology';
  subjects: string[];
  defaultCustom: boolean;
}> = [
  {
    label: 'Maths Stream',
    sub: 'Combined Maths',
    subjects: ['Combined Maths', 'Physics', 'Chemistry'],
    defaultCustom: false,
  },
  {
    label: 'Bio Stream',
    sub: 'Biology',
    subjects: ['Biology', 'Physics', 'Chemistry'],
    defaultCustom: false,
  },
  {
    label: 'Commerce',
    sub: 'Combined Maths',
    subjects: ['Accounting', 'Economics', 'Business Studies'],
    defaultCustom: true,
  },
  {
    label: 'Technology',
    sub: 'Combined Maths',
    subjects: ['Engineering Tech', 'SFT', 'ICT'],
    defaultCustom: true,
  },
];

const SUGGESTED_SUBJECTS = [
  'Combined Maths',
  'Biology',
  'Physics',
  'Chemistry',
  'ICT',
  'Economics',
  'Accounting',
  'Business Studies',
  'Engineering Tech',
  'SFT',
  'Agriculture',
];

interface StudioViewProps {
  state: ScheduleState;
  isMobile: boolean;
  activeNavItems: Array<{id: ViewId; icon: string; label: string}>;
  onUpdateState: (updater: (prev: ScheduleState) => ScheduleState) => void;
  onSelectPresetMode: (mode: AppMode) => void;
  onLaunchView: (view: ViewId) => void;
  onToggleTheme: () => void;
  onQuickBackupExport: () => void;
  onOpenBackupReason: () => void;
}

export const StudioView: React.FC<StudioViewProps> = ({
  state,
  isMobile,
  activeNavItems,
  onUpdateState,
  onSelectPresetMode,
  onLaunchView,
  onToggleTheme,
  onQuickBackupExport,
  onOpenBackupReason,
}) => {
  const activeTheme: ThemeMode = state.theme === 'light' ? 'light' : 'dark';
  const isLight = activeTheme === 'light';
  const stageRef = useRef<HTMLDivElement | null>(null);
  const mobStageRef = useRef<HTMLDivElement | null>(null);
  const [tilt, setTilt] = useState({rx: 2, ry: -4});
  const [mobTilt, setMobTilt] = useState({rx: 2, ry: 0});
  const [filterGroup, setFilterGroup] = useState<
    'all' | 'study' | 'personal' | 'pro' | 'core'
  >('all');
  const [customSubjectInput, setCustomSubjectInput] = useState('');

  // Hold-to-drag state (Mobile: touch-hold 210ms; PC: double-press-and-hold OR direct grip drag)
  const [dragInfo, setDragInfo] = useState<{
    id: ViewId;
    overId: ViewId | null;
  } | null>(null);
  const dragActiveRef = useRef(false);
  const dragStateRef = useRef<{id: ViewId; overId: ViewId | null} | null>(null);
  const holdTimerRef = useRef<number | null>(null);
  const lastMouseDownRef = useRef<{id: ViewId; time: number} | null>(null);
  const startPosRef = useRef<{x: number; y: number} | null>(null);
  const activeIdsRef = useRef<ViewId[]>([]);

  const activeIds = useMemo(
    () => activeNavItems.map((item) => item.id),
    [activeNavItems],
  );
  activeIdsRef.current = activeIds;
  dragStateRef.current = dragInfo;
  const activeSet = useMemo(() => new Set(activeIds), [activeIds]);
  const noSubj = hasNoSubjects(state);
  const activeSubjects = useMemo(() => getModeSubjects(state), [state]);

  const setCustomNav = (next: ViewId[]) => {
    const clean = enforceNavViews(next);
    onUpdateState((prev) => ({
      ...prev,
      customNavViews: clean,
    }));
  };

  useEffect(() => {
    const cancelHold = () => {
      if (holdTimerRef.current) {
        window.clearTimeout(holdTimerRef.current);
        holdTimerRef.current = null;
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!dragActiveRef.current && startPosRef.current) {
        const dx = Math.abs(e.clientX - startPosRef.current.x);
        const dy = Math.abs(e.clientY - startPosRef.current.y);
        if (dx > 12 || dy > 12) {
          cancelHold();
        }
        return;
      }
      if (!dragActiveRef.current) return;
      e.preventDefault();
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const row = el?.closest<HTMLElement>('[data-studio-id]');
      const overId = row?.dataset.studioId as ViewId | undefined;
      if (overId && overId !== PINNED_FIRST_VIEW) {
        setDragInfo((prev) =>
          prev && prev.overId !== overId ? {...prev, overId} : prev,
        );
      }
    };

    const finishDrag = () => {
      cancelHold();
      startPosRef.current = null;
      if (!dragActiveRef.current) return;
      dragActiveRef.current = false;
      const currentDrag = dragStateRef.current;
      setDragInfo(null);
      if (
        currentDrag &&
        currentDrag.overId &&
        currentDrag.overId !== currentDrag.id &&
        currentDrag.id !== PINNED_FIRST_VIEW &&
        currentDrag.overId !== PINNED_FIRST_VIEW
      ) {
        const list = [...activeIdsRef.current];
        const fromIdx = list.indexOf(currentDrag.id);
        const toIdx = list.indexOf(currentDrag.overId);
        if (fromIdx >= 1 && toIdx >= 1) {
          const [moved] = list.splice(fromIdx, 1);
          list.splice(toIdx, 0, moved);
          onUpdateState((prev) => ({
            ...prev,
            customNavViews: enforceNavViews(list),
          }));
        }
      }
    };

    window.addEventListener('pointermove', onPointerMove, {passive: false});
    window.addEventListener('pointerup', finishDrag);
    window.addEventListener('pointercancel', finishDrag);
    return () => {
      cancelHold();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', finishDrag);
      window.removeEventListener('pointercancel', finishDrag);
    };
  }, [onUpdateState]);

  const activateDrag = (id: ViewId) => {
    if (id === PINNED_FIRST_VIEW) return;
    dragActiveRef.current = true;
    try {
      navigator.vibrate?.(14);
    } catch {
      // ignore unsupported
    }
    setDragInfo({id, overId: id});
  };

  const handleRowPointerDown = (
    e: React.PointerEvent,
    id: ViewId,
    fromGrip = false,
  ) => {
    if (id === PINNED_FIRST_VIEW) return;
    if ((e.target as HTMLElement).closest('button[data-row-action]')) return;

    startPosRef.current = {x: e.clientX, y: e.clientY};

    if (fromGrip) {
      e.preventDefault();
      activateDrag(id);
      return;
    }

    if (e.pointerType === 'touch' || isMobile) {
      // Mobile: press-and-hold 210ms to drag
      if (holdTimerRef.current) window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = window.setTimeout(() => {
        activateDrag(id);
      }, 210);
      return;
    }

    // PC: double-press-and-hold (second click held within 420ms drags smoothly)
    const now = Date.now();
    const prev = lastMouseDownRef.current;
    if (prev && prev.id === id && now - prev.time < 420) {
      e.preventDefault();
      lastMouseDownRef.current = null;
      activateDrag(id);
    } else {
      lastMouseDownRef.current = {id, time: now};
    }
  };

  const handleToggleModule = (id: ViewId) => {
    if (NON_REMOVABLE_VIEWS.includes(id)) return;
    if (activeSet.has(id)) {
      setCustomNav(activeIds.filter((x) => x !== id));
    } else {
      const insertAnchor = activeIds.findIndex((x) => x === 'bak');
      if (insertAnchor > 0) {
        const next = [...activeIds];
        next.splice(insertAnchor, 0, id);
        setCustomNav(next);
      } else {
        setCustomNav([...activeIds, id]);
      }
    }
  };

  const handleApplyPresetClean = (m: AppMode) => {
    const def = MODE_REGISTRY.find((x) => x.id === m);
    if (!def) return;
    onUpdateState((prev) => ({
      ...prev,
      customNavViews: enforceNavViews(def.navViews),
    }));
    onSelectPresetMode(m);
  };

  const handleApplyStreamPreset = (preset: (typeof STREAM_PRESETS)[number]) => {
    onUpdateState((prev) => {
      const next: ScheduleState = {
        ...prev,
        mode: 's',
        sub: preset.sub,
      };
      if (preset.defaultCustom) {
        next.customSubjects = [...preset.subjects];
      } else {
        delete next.customSubjects;
      }
      return next;
    });
  };

  const handleSelectNoneSubjects = () => {
    onUpdateState((prev) => {
      const next: ScheduleState = {
        ...prev,
        mode: 's',
        sub: 'None',
      };
      delete next.customSubjects;
      return next;
    });
  };

  const handleToggleSubject = (subj: string) => {
    onUpdateState((prev) => {
      const base = hasNoSubjects(prev)
        ? []
        : prev.customSubjects && prev.customSubjects.length > 0
          ? [...prev.customSubjects]
          : [prev.sub, 'Physics', 'Chemistry'];
      const idx = base.indexOf(subj);
      if (idx >= 0) {
        base.splice(idx, 1);
      } else {
        base.push(subj);
      }
      if (base.length === 0) {
        const next: ScheduleState = {...prev, mode: 's', sub: 'None'};
        delete next.customSubjects;
        return next;
      }
      return {
        ...prev,
        mode: 's',
        sub: prev.sub === 'None' ? 'Combined Maths' : prev.sub,
        customSubjects: base,
      };
    });
  };

  const handleAddCustomSubject = () => {
    const clean = customSubjectInput.trim();
    if (!clean) return;
    onUpdateState((prev) => {
      const base = hasNoSubjects(prev)
        ? []
        : prev.customSubjects && prev.customSubjects.length > 0
          ? [...prev.customSubjects]
          : [prev.sub, 'Physics', 'Chemistry'];
      if (!base.includes(clean)) base.push(clean);
      return {
        ...prev,
        mode: 's',
        sub: prev.sub === 'None' ? 'Combined Maths' : prev.sub,
        customSubjects: base,
      };
    });
    setCustomSubjectInput('');
  };

  const handleStageMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isMobile || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: Number((-ny * 7).toFixed(2)),
      ry: Number((nx * 9).toFixed(2)),
    });
  };

  const handleMobStageTouch = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!mobStageRef.current || !e.touches[0]) return;
    const rect = mobStageRef.current.getBoundingClientRect();
    const nx = (e.touches[0].clientX - rect.left) / rect.width - 0.5;
    const ny = (e.touches[0].clientY - rect.top) / rect.height - 0.5;
    setMobTilt({
      rx: Number((-ny * 5).toFixed(2)),
      ry: Number((nx * 7).toFixed(2)),
    });
  };

  const catalogFiltered = STUDIO_CATALOG.filter(
    (item) => filterGroup === 'all' || item.group === filterGroup,
  );

  const cd = getSriLankaCountdown(state.exam, state.et);
  const t = todaySL();
  const pendCount = state.tasks.filter((x) => !x.del && !x.done && x.d <= t).length;
  const daysLeft = Math.max(0, daysBetween(t, state.exam));
  const rootsCount = getAllRoots(state).length;
  const logoSrc = `${import.meta.env.BASE_URL}${
    isLight ? 'unyzero-logo-black.png' : 'unyzero-logo.png'
  }`;

  return (
    <div className="studio-shell">
      <div className="studio-header c">
        <div className="studio-header-main">
          <div className="studio-brand-row">
            <img src={logoSrc} alt="UnyZERO" className="studio-mini-logo" />
            <div>
              <h1>UnyZERO Studio</h1>
              <div className="mu">
                සියලුම Modes, විෂයයන් සහ Menu පිළිවෙල එකම 3D පුවරුවකින් සකසන්න
              </div>
            </div>
          </div>
          <div className="studio-header-actions">
            <button
              type="button"
              className="btn s"
              onClick={onToggleTheme}
              title="Dark / Soft Silver-Mist Light මාරු කරන්න"
            >
              {isLight ? '🌙 Dark Mode' : '☀ Silver Light'}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => onLaunchView('dash')}
            >
              🚀 Open Workspace →
            </button>
          </div>
        </div>

        <div className="studio-presets-row">
          <span className="mu">Quick Presets:</span>
          {MODE_REGISTRY.map((mode) => (
            <button
              key={mode.id}
              type="button"
              className={`btn s${
                state.mode === mode.id && !state.customNavViews
                  ? ' is-active-preset'
                  : ''
              }`}
              style={
                state.mode === mode.id
                  ? {borderColor: 'var(--rd)'}
                  : undefined
              }
              onClick={() => handleApplyPresetClean(mode.id)}
            >
              {mode.label}
            </button>
          ))}
        </div>
      </div>

      {/* Monthly Backup Notice (shown here & Edit Profile, removed from Dashboard) */}
      <MonthlyBackupBanner
        state={state}
        onQuickExport={onQuickBackupExport}
        onOpenBackupReason={onOpenBackupReason}
      />

      {/* Mobile Attractive Lightweight 3D Showcase Card */}
      {isMobile && (
        <div
          ref={mobStageRef}
          className={`studio-mob-3d${isLight ? ' light' : ''}`}
          onTouchMove={handleMobStageTouch}
          onTouchEnd={() => setMobTilt({rx: 2, ry: 0})}
          style={
            {
              transform: `perspective(900px) rotateX(${mobTilt.rx}deg) rotateY(${mobTilt.ry}deg)`,
              ...(state.prof.bg ? {'--studio-pbg': `url("${state.prof.bg}")`} : {}),
            } as React.CSSProperties
          }
        >
          <div className="studio-mob-3d-art" aria-hidden="true" />
          <div className="studio-mob-3d-body">
            <div className="studio-mob-3d-top">
              <img src={logoSrc} alt="UnyZERO" />
              <span className="studio-mob-mode-tag">
                {state.mode === 'w'
                  ? 'Professionals'
                  : state.mode === 'p'
                    ? 'Personal'
                    : 'Study'}
                {' · '}
                {activeNavItems.length} menus
              </span>
            </div>
            <div className="studio-mob-3d-title">
              UnyZERO <em>Schedules</em>
            </div>
            <div className="studio-mob-3d-stats">
              <div>
                <b>{daysLeft}</b>
                <small>දවස්</small>
              </div>
              <div>
                <b>{pendCount}</b>
                <small>ටාස්ක්</small>
              </div>
              <div>
                <b>{rootsCount}</b>
                <small>Tracks</small>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Subject & Track Selector Card inside Studio */}
      <div className="c studio-subject-card">
        <div className="row sp" style={{marginBottom: 8}}>
          <div>
            <h2 style={{marginBottom: 2}}>
              {state.mode === 's'
                ? 'විෂයයන් සහ Stream තෝරන්න'
                : 'Workspace ඉලක්කය හා අවුරුද්ද'}
            </h2>
            <div className="mu">
              {state.mode === 's'
                ? noSubj
                  ? 'විෂයයන් නොමැත (None) — Syllabus ස්වයංක්‍රීයව ඉවත් කර ඇත'
                  : `දැනට සක්‍රීය: ${activeSubjects.join(' · ')}`
                : `${state.prof.tag || 'Personal / Work Track'} · ${state.prof.year || new Date().getFullYear()}`}
            </div>
          </div>
          {state.mode === 's' && (state.customSubjects || noSubj) && (
            <button
              type="button"
              className="btn s"
              style={{padding: '4px 10px', fontSize: 12}}
              onClick={() =>
                onUpdateState((prev) => {
                  const copy: ScheduleState = {
                    ...prev,
                    sub: prev.sub === 'None' ? 'Combined Maths' : prev.sub,
                  };
                  delete copy.customSubjects;
                  return copy;
                })
              }
            >
              ↺ Default Stream
            </button>
          )}
        </div>

        <div className="row" style={{marginBottom: 8}}>
          {STREAM_PRESETS.map((preset) => {
            const isPresetActive =
              state.mode === 's' &&
              !noSubj &&
              activeSubjects.join('|') === preset.subjects.join('|');
            return (
              <button
                key={preset.label}
                type="button"
                className={isPresetActive ? 'btn' : 'btn s'}
                style={{padding: '5px 11px', fontSize: 12.5}}
                onClick={() => handleApplyStreamPreset(preset)}
              >
                {preset.label}
              </button>
            );
          })}
          <button
            type="button"
            className={noSubj ? 'btn' : 'btn s'}
            style={{padding: '5px 11px', fontSize: 12.5}}
            onClick={handleSelectNoneSubjects}
            title="විෂයයන් නොමැති නම් Syllabus කොටස ස්වයංක්‍රීයව ඉවත් වේ"
          >
            (None)
          </button>
        </div>

        {state.mode === 's' && (
          <>
            <div className="studio-subj-chips">
              {Array.from(
                new Set([...SUGGESTED_SUBJECTS, ...activeSubjects]),
              ).map((subj) => {
                const selected = activeSubjects.includes(subj);
                return (
                  <button
                    key={subj}
                    type="button"
                    className={`studio-subj-chip${selected ? ' on' : ''}`}
                    onClick={() => handleToggleSubject(subj)}
                  >
                    <span>{selected ? '✓' : '+'}</span>
                    <span>{subj}</span>
                  </button>
                );
              })}
            </div>
            <div className="row" style={{marginTop: 8, marginBottom: 0}}>
              <input
                value={customSubjectInput}
                onChange={(e) => setCustomSubjectInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddCustomSubject();
                  }
                }}
                placeholder="වෙනත් විෂයයක් එක් කරන්න (උදා: Logic, Sinhala)"
                style={{flex: '1 1 200px', minWidth: 160}}
              />
              <button
                type="button"
                className="btn s"
                onClick={handleAddCustomSubject}
              >
                ＋ Add Subject
              </button>
            </div>
          </>
        )}

        {state.mode !== 's' && (
          <div className="row" style={{marginBottom: 0}}>
            <input
              value={state.prof.tag || ''}
              onChange={(e) =>
                onUpdateState((prev) => ({
                  ...prev,
                  prof: {...prev.prof, tag: e.target.value},
                }))
              }
              placeholder={
                state.mode === 'w'
                  ? 'Professional · Focus · Delivery'
                  : 'Personal · Focus · Growth'
              }
              style={{flex: '1 1 220px', minWidth: 160}}
            />
            <input
              type="number"
              value={state.prof.year || ''}
              onChange={(e) =>
                onUpdateState((prev) => ({
                  ...prev,
                  prof: {...prev.prof, year: e.target.value},
                }))
              }
              placeholder="අවුරුද්ද"
              style={{width: 110}}
            />
          </div>
        )}
      </div>

      <div className={`studio-layout${isMobile ? ' mob' : ''}`}>
        {/* Left: Compact Drag-to-Reorder Sidebar Order + Cross-Mode Catalog */}
        <div className="studio-controls">
          <div className="c">
            <div className="row sp" style={{marginBottom: 8}}>
              <div>
                <h2 style={{marginBottom: 2}}>
                  Sidebar Menu පිළිවෙල ({activeNavItems.length})
                </h2>
                <div className="mu">
                  {isMobile
                    ? 'ඔබාගෙන ඉඳ (Hold) උඩ/යට ඇද ස්ථාන මාරු කරන්න · Dashboard ස්ථිර #1'
                    : 'Double-Click කර අල්ලාගෙන හෝ ⋮⋮ ඇද ස්ථාන මාරු කරන්න · Dashboard ස්ථිර #1'}
                </div>
              </div>
            </div>

            <div className="studio-order-list compact">
              {activeNavItems.map((item, idx) => {
                const isPinnedFirst = item.id === PINNED_FIRST_VIEW;
                const isNonRemovable = NON_REMOVABLE_VIEWS.includes(item.id);
                const isDragging = dragInfo?.id === item.id;
                const isOver =
                  dragInfo?.overId === item.id && dragInfo?.id !== item.id;
                return (
                  <div
                    key={item.id}
                    data-studio-id={item.id}
                    onPointerDown={(e) => handleRowPointerDown(e, item.id, false)}
                    className={`studio-order-row compact${
                      isPinnedFirst ? ' pinned' : ''
                    }${isDragging ? ' dragging' : ''}${
                      isOver ? ' drop-over' : ''
                    }`}
                  >
                    {!isPinnedFirst ? (
                      <span
                        className="studio-drag-grip"
                        title={
                          isMobile
                            ? 'ඔබාගෙන ඇදගෙන යන්න'
                            : 'Double-click hold හෝ ඇදගෙන යන්න'
                        }
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          handleRowPointerDown(e, item.id, true);
                        }}
                      >
                        ⋮⋮
                      </span>
                    ) : (
                      <span className="studio-drag-grip locked" title="Fixed">
                        📌
                      </span>
                    )}

                    <span className="studio-order-num small">{idx + 1}</span>

                    <div className="studio-row-label">
                      <span>{item.icon}</span>
                      <b>{item.label}</b>
                    </div>

                    <div className="studio-order-badges">
                      {isPinnedFirst ? (
                        <span className="studio-lock-tag">Top</span>
                      ) : isNonRemovable ? (
                        <span className="studio-lock-tag">Required</span>
                      ) : null}
                    </div>

                    <div className="studio-order-btns">
                      <button
                        type="button"
                        data-row-action="open"
                        className="ic"
                        title={`${item.label} විවෘත කරන්න`}
                        onClick={() => onLaunchView(item.id)}
                      >
                        ↗
                      </button>
                      {!isNonRemovable && (
                        <button
                          type="button"
                          data-row-action="remove"
                          className="ic"
                          title="මෙනුවෙන් ඉවත් කරන්න"
                          onClick={() => handleToggleModule(item.id)}
                          style={{color: '#e1495b'}}
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="c">
            <div className="row sp" style={{marginBottom: 8}}>
              <h2 style={{margin: 0}}>සියලුම Modes වලින් කොටස් තෝරන්න</h2>
            </div>
            <div className="row" style={{marginBottom: 10}}>
              {(
                [
                  ['all', 'සියල්ල'],
                  ['study', '📚 Study'],
                  ['personal', '🧑‍💼 Personal'],
                  ['pro', '💼 Pro'],
                  ['core', '⚙ Core'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  className={filterGroup === key ? 'btn' : 'btn s'}
                  style={{padding: '4px 10px', fontSize: 12.5}}
                  onClick={() => setFilterGroup(key)}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="studio-catalog-grid">
              {catalogFiltered.map((mod) => {
                const isBlockedSyl = mod.id === 'syl' && noSubj;
                const isEnabled = !isBlockedSyl && activeSet.has(mod.id);
                const isProtected = NON_REMOVABLE_VIEWS.includes(mod.id);
                return (
                  <div
                    key={mod.id}
                    className={`studio-mod-card${isEnabled ? ' on' : ''}${
                      isBlockedSyl ? ' disabled' : ''
                    }`}
                  >
                    <button
                      type="button"
                      className="studio-mod-main"
                      disabled={isBlockedSyl}
                      onClick={() =>
                        isEnabled ? onLaunchView(mod.id) : handleToggleModule(mod.id)
                      }
                    >
                      <span className="studio-mod-ic">{mod.icon}</span>
                      <div className="studio-mod-txt">
                        <b>{mod.label}</b>
                        <small>
                          {isBlockedSyl
                            ? 'Subject (None) නිසා අක්‍රීයයි'
                            : mod.desc}
                        </small>
                      </div>
                    </button>
                    <div className="studio-mod-actions">
                      {isBlockedSyl ? (
                        <span className="studio-lock-tag">None</span>
                      ) : isEnabled ? (
                        <>
                          <button
                            type="button"
                            className="btn s"
                            style={{padding: '3px 9px', fontSize: 12}}
                            onClick={() => onLaunchView(mod.id)}
                          >
                            Open
                          </button>
                          {!isProtected && (
                            <button
                              type="button"
                              className="ic"
                              onClick={() => handleToggleModule(mod.id)}
                              title="Disable"
                            >
                              ✕
                            </button>
                          )}
                        </>
                      ) : (
                        <button
                          type="button"
                          className="btn"
                          style={{padding: '3px 10px', fontSize: 12}}
                          onClick={() => handleToggleModule(mod.id)}
                        >
                          ＋ Add
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Spatial 3D Stage & Live 16:9 Workspace Preview (Desktop only) */}
        {!isMobile && (
          <div className="studio-stage-wrap">
            <div
              ref={stageRef}
              className="studio-3d-stage"
              onMouseMove={handleStageMouseMove}
              onMouseLeave={() => setTilt({rx: 2, ry: -4})}
            >
              <div className="studio-3d-aura" aria-hidden="true" />
              <div
                className="studio-preview-3d-card"
                style={{
                  transform: `perspective(1350px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
                }}
              >
                <div className="studio-preview-bar">
                  <span>Interactive 16:9 Live Preview</span>
                  <span className="mu">
                    {isLight ? '☀ Silver-Mist Light' : '🌙 Obsidian Dark'} ·{' '}
                    {activeNavItems.length} menus
                  </span>
                </div>

                <div
                  className={`studio-mini-16x9${isLight ? ' light' : ' dark'}`}
                  style={
                    state.prof.bg
                      ? ({
                          '--studio-pbg': `url("${state.prof.bg}")`,
                        } as React.CSSProperties)
                      : undefined
                  }
                >
                  <div className="studio-mini-bg" aria-hidden="true" />
                  <aside className="studio-mini-side">
                    <img src={logoSrc} alt="UnyZERO" />
                    <div className="studio-mini-navs">
                      {activeNavItems.slice(0, 10).map((navItem, i) => (
                        <button
                          key={navItem.id}
                          type="button"
                          className={`studio-mini-nb${i === 0 ? ' on' : ''}`}
                          onClick={() => onLaunchView(navItem.id)}
                        >
                          <span>{navItem.icon}</span>
                          <span>{navItem.label}</span>
                        </button>
                      ))}
                      {activeNavItems.length > 10 && (
                        <div className="studio-mini-more">
                          +{activeNavItems.length - 10} more...
                        </div>
                      )}
                    </div>
                  </aside>

                  <section className="studio-mini-main">
                    <div className="studio-mini-hero">
                      <div>
                        <div className="studio-mini-h1">
                          UnyZERO <em>Schedules</em>
                        </div>
                        <div className="studio-mini-sub">
                          {state.mode === 's'
                            ? noSubj
                              ? 'Study · Focused Track'
                              : activeSubjects.join(' · ')
                            : state.prof.name
                              ? `ආයුබෝවන්, ${state.prof.name}`
                              : 'Personal Unified Workspace'}
                        </div>
                      </div>
                      <div className="studio-mini-cd">
                        <span>{pad2(cd[0])}m</span>
                        <span>{pad2(cd[1])}d</span>
                        <span>{pad2(cd[2])}h</span>
                      </div>
                    </div>

                    <div className="studio-mini-stats">
                      <div className="studio-mini-stat">
                        <b>{daysLeft}</b>
                        <small>Days Left</small>
                      </div>
                      <div className="studio-mini-stat">
                        <b>{pendCount}</b>
                        <small>Pending Tasks</small>
                      </div>
                      <div className="studio-mini-stat">
                        <b>{rootsCount}</b>
                        <small>Tracks</small>
                      </div>
                    </div>
                  </section>
                </div>

                <div className="studio-preview-foot">
                  <span className="mu">
                    Preview මත ඇති ඕනෑම Menu එකක් click කර කෙලින්ම එම පිටුවට පිවිසිය
                    හැක.
                  </span>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => onLaunchView('dash')}
                  >
                    Launch Workspace →
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
