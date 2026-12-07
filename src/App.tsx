import React, {useCallback, useEffect, useRef, useState} from 'react';
import {IntroOverlay} from './components/IntroOverlay';
import {
  YouTubeMiniPlayer,
  YTPlayerInstance,
} from './components/YouTubeMiniPlayer';
import {useMonthlyUsers} from './hooks/useMonthlyUsers';
import {useOnlineStatus} from './hooks/useOnlineStatus';
import {
  AppMode,
  CalendarState,
  CountdownItem,
  DashboardWidgetKey,
  FinanceItem,
  HabitItem,
  MistakeItem,
  MODE_REGISTRY,
  PaperItem,
  ScheduleState,
  TaskItem,
  ThemeMode,
  TrickItem,
  ViewId,
} from './types/schedule';
import {playAlarmTone} from './utils/sound';
import {
  enforceNavViews,
  hasNoSubjects,
  isWidgetShown,
  loadState,
  requestPersistentStorage,
  saveState,
  todaySL,
  triggerJsonBackupDownload,
  uid,
} from './utils/storage';
import {CalendarView} from './views/CalendarView';
import {CodeView} from './views/CodeView';
import {DashboardView} from './views/DashboardView';
import {GrowthView} from './views/GrowthView';
import {
  ContactView,
  HowToUseView,
  ProfileView,
} from './views/HowToProfileViews';
import {LinksView} from './views/LinksView';
import {MistakesMoneyView} from './views/MistakesMoneyView';
import {PapersHabitsView} from './views/PapersHabitsView';
import {PlannerView} from './views/PlannerView';
import {ProjectFlowView} from './views/ProjectFlowView';
import {BackupView, RoadmapView} from './views/RoadmapBackupViews';
import {ScratchpadView} from './views/ScratchpadView';
import {ScriptsView} from './views/ScriptsView';
import {StudioView} from './views/StudioView';
import {StudyVaultView} from './views/StudyVaultView';
import {SyllabusView} from './views/SyllabusView';
import {TimerView} from './views/TimerView';
import {TricksView} from './views/TricksView';

const BASE_NAV: Array<{id: ViewId; icon: string; label: string}> = [
  {id: 'dash', icon: '🏠', label: 'Dashboard'},
  {id: 'scr', icon: '📝', label: 'Scripts'},
  {id: 'lnk', icon: '🔗', label: 'Links'},
  {id: 'cod', icon: '💻', label: 'Code'},
  {id: 'cal', icon: '📅', label: 'Calendar'},
  {id: 'syl', icon: '📚', label: 'Syllabus'},
  {id: 'growth', icon: '🌱', label: 'Growth'},
  {id: 'flow', icon: '🧭', label: 'Project Flow'},
  {id: 'pad', icon: '🗒', label: 'Scratchpad'},
  {id: 'plan', icon: '✅', label: 'Planner'},
  {id: 'pap', icon: '📝', label: 'Papers'},
  {id: 'vault', icon: '🗄', label: 'Study Vault'},
  {id: 'mis', icon: '❌', label: 'Mistakes'},
  {id: 'tri', icon: '💡', label: 'Tricks'},
  {id: 'tim', icon: '⏱', label: 'Clock'},
  {id: 'road', icon: '🗺', label: 'Roadmap'},
  {id: 'bak', icon: '⚙', label: 'Backup'},
  {id: 'how', icon: '❓', label: 'How to Use'},
  {id: 'prof', icon: '👤', label: 'Edit Profile'},
  {id: 'contact', icon: '📬', label: 'Contact Us!'},
];

const NON_TEXT_INPUT_TYPES = new Set([
  'checkbox',
  'radio',
  'range',
  'color',
  'file',
  'button',
  'submit',
  'reset',
]);

function hslToRgbTuple(h: number, s: number, l: number): [number, number, number] {
  const sn = s / 100;
  const ln = l / 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = sn * Math.min(ln, 1 - ln);
  const f = (n: number) =>
    ln - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [
    Math.round(f(0) * 255),
    Math.round(f(8) * 255),
    Math.round(f(4) * 255),
  ];
}

function rgbTupleToHex(rgb: [number, number, number]): string {
  return (
    '#' +
    rgb.map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join('')
  );
}

export default function App() {
  const [state, setState] = useState<ScheduleState>(() => loadState());
  const [view, setView] = useState<ViewId>('dash');
  const [navOpen, setNavOpen] = useState(false);
  const [hoverNav, setHoverNav] = useState<ViewId | null>(null);
  const [activeScriptId, setActiveScriptId] = useState<string | null>(null);
  const [activeCodeId, setActiveCodeId] = useState<string | null>(null);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(max-width: 799px)').matches
      : false,
  );

  const isOnline = useOnlineStatus();
  const monthlyUsers = useMonthlyUsers();

  // Fading "You are offline" toast for online-only media Play clicks
  const [offlineToastVisible, setOfflineToastVisible] = useState(false);
  const offlineToastTimerRef = useRef<number | null>(null);

  const triggerOfflineToast = useCallback(() => {
    setOfflineToastVisible(true);
    if (offlineToastTimerRef.current) {
      window.clearTimeout(offlineToastTimerRef.current);
    }
    offlineToastTimerRef.current = window.setTimeout(() => {
      setOfflineToastVisible(false);
    }, 2200);
  }, []);

  useEffect(() => {
    return () => {
      if (offlineToastTimerRef.current) {
        window.clearTimeout(offlineToastTimerRef.current);
      }
    };
  }, []);

  // Mobile floating #sv Save button visibility & keyboard-safe bottom offset
  const [mobileEditing, setMobileEditing] = useState(false);
  const [mobileSvBottom, setMobileSvBottom] = useState(14);

  useEffect(() => {
    if (!isMobile) {
      setMobileEditing(false);
      return;
    }

    const isEditableField = (el: EventTarget | null): el is HTMLElement => {
      if (!(el instanceof HTMLElement)) return false;
      if (
        el.id === 'cta' ||
        el.id === 'cfq' ||
        el.id === 'crp' ||
        el.id === 'sct' ||
        el.id === 'scdesc' ||
        el.classList.contains('wc-ta')
      ) {
        return false;
      }
      if (el instanceof HTMLTextAreaElement) return !el.readOnly && !el.disabled;
      if (el instanceof HTMLInputElement) {
        const type = (el.type || 'text').toLowerCase();
        return !NON_TEXT_INPUT_TYPES.has(type) && !el.readOnly && !el.disabled;
      }
      return false;
    };

    const onFocusIn = (e: FocusEvent) => {
      if (isEditableField(e.target)) {
        setMobileEditing(true);
      }
    };

    const onFocusOut = () => {
      window.setTimeout(() => {
        if (!isEditableField(document.activeElement)) {
          setMobileEditing(false);
        }
      }, 60);
    };

    const updateViewportBottom = () => {
      const vv = window.visualViewport;
      if (!vv) {
        setMobileSvBottom(14);
        return;
      }
      const keyboardOffset = Math.max(
        0,
        window.innerHeight - (vv.offsetTop + vv.height),
      );
      setMobileSvBottom(Math.max(14, Math.round(keyboardOffset) + 12));
    };

    updateViewportBottom();
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    window.visualViewport?.addEventListener('resize', updateViewportBottom);
    window.visualViewport?.addEventListener('scroll', updateViewportBottom);

    return () => {
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
      window.visualViewport?.removeEventListener('resize', updateViewportBottom);
      window.visualViewport?.removeEventListener('scroll', updateViewportBottom);
    };
  }, [isMobile]);

  const handleMobileSaveClick = () => {
    const active = document.activeElement;
    if (active instanceof HTMLElement) {
      const parentRow = active.closest('.it, summary, .c');
      const inlineSave = parentRow?.querySelector<HTMLButtonElement>('button.ic.sv2');
      active.blur();
      if (inlineSave) {
        inlineSave.click();
      }
    }
    setMobileEditing(false);
  };

  // Subtle faded scroll depth indicator state (helpful on mobile where OS scrollbars auto-hide)
  const [scrollThumb, setScrollThumb] = useState<{
    visible: boolean;
    topPct: number;
    heightPct: number;
  }>({visible: false, topPct: 0, heightPct: 20});
  const scrollHideTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const updateScrollIndicator = () => {
      const doc = document.documentElement;
      const scrollHeight = doc.scrollHeight;
      const clientHeight = window.innerHeight;
      if (scrollHeight <= clientHeight + 24) {
        setScrollThumb((prev) => (prev.visible ? {...prev, visible: false} : prev));
        return;
      }
      const ratio = clientHeight / scrollHeight;
      const heightPct = Math.max(10, Math.min(45, ratio * 100));
      const maxScroll = scrollHeight - clientHeight;
      const progress = maxScroll > 0 ? window.scrollY / maxScroll : 0;
      const topPct = progress * (100 - heightPct);

      setScrollThumb({visible: true, topPct, heightPct});
      if (scrollHideTimerRef.current) {
        window.clearTimeout(scrollHideTimerRef.current);
      }
      scrollHideTimerRef.current = window.setTimeout(() => {
        setScrollThumb((prev) => ({...prev, visible: false}));
      }, 1400);
    };

    window.addEventListener('scroll', updateScrollIndicator, {passive: true});
    return () => {
      window.removeEventListener('scroll', updateScrollIndicator);
      if (scrollHideTimerRef.current) {
        window.clearTimeout(scrollHideTimerRef.current);
      }
    };
  }, []);

  // Intro overlay trigger
  const [introState, setIntroState] = useState<{
    key: number;
    force: boolean;
    pendingMode?: AppMode;
  }>({key: 1, force: false});

  // Calendar undo stack
  const [calHistory, setCalHistory] = useState<string[]>([]);

  // Global Timer & Stopwatch state so switching views never interrupts
  const [timer, setTimer] = useState({
    m: 25,
    left: 1500,
    run: false,
    f: true,
    end: 0,
  });
  const [sw, setSw] = useState<{
    run: boolean;
    base: number;
    st: number;
    laps: number[];
  }>({
    run: false,
    base: 0,
    st: 0,
    laps: [],
  });
  const [swNow, setSwNow] = useState(Date.now());
  // Backup importance deep-scroll flag
  const [scrollToBackupImportance, setScrollToBackupImportance] =
    useState(false);

  const ytPlayerRef = useRef<YTPlayerInstance | null>(null);
  const bgRef = useRef<HTMLDivElement | null>(null);
  const bg2Ref = useRef<HTMLDivElement | null>(null);
  const mobileDragRef = useRef<{y: number; moved: boolean} | null>(null);
  const navOpenedAtRef = useRef<number>(0);
  const navElRef = useRef<HTMLElement | null>(null);
  const navSpringInnerRef = useRef<HTMLDivElement | null>(null);
  const navTouchStartRef = useRef<{y: number; edge: 'top' | 'bottom' | null} | null>(null);
  const [navBoundHint, setNavBoundHint] = useState<'top' | 'bottom' | null>(null);
  const stateRef = useRef<ScheduleState>(state);
  const timerFinishedRef = useRef(false);

  stateRef.current = state;
  const activeTheme: ThemeMode = state.theme === 'light' ? 'light' : 'dark';

  useEffect(() => {
    requestPersistentStorage();
  }, []);

  useEffect(() => {
    const id = window.setTimeout(() => {
      saveState(state);
    }, 180);
    return () => window.clearTimeout(id);
  }, [state]);

  useEffect(() => {
    const flushNow = () => saveState(stateRef.current);
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flushNow();
    };
    window.addEventListener('pagehide', flushNow);
    window.addEventListener('beforeunload', flushNow);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      flushNow();
      window.removeEventListener('pagehide', flushNow);
      window.removeEventListener('beforeunload', flushNow);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  // Apply CSS custom properties for theme, profile background, blur, darkness, glow, and light surface controls
  useEffect(() => {
    const html = document.documentElement;
    const r = html.style;
    const P = state.prof;
    const hex = P.glow || (activeTheme === 'light' ? '#c8192e' : '#ffffff');
    html.dataset.theme = activeTheme;
    const metaTheme = document.querySelector('meta[name="theme-color"]');

    r.setProperty('--hero', `url("${import.meta.env.BASE_URL}hero-bg.jpg")`);
    const bg = view === 'cal' && state.cal.bgi ? state.cal.bgi : P.bg;
    if (bg) {
      r.setProperty('--pbg', `url("${bg}")`);
    } else {
      r.removeProperty('--pbg');
    }
    const rgb = [1, 3, 5]
      .map((i) => parseInt(hex.substr(i, 2), 16) || 0)
      .join(',');
    r.setProperty('--glow', rgb);
    r.setProperty('--bb', `${(P.blur || 0) * 0.3}px`);

    if (activeTheme === 'light') {
      const darkLight = Math.max(0, Math.min(100, P.darkLight ?? 0));
      let bkLight: number;
      let opLight: number;
      if (darkLight <= 50) {
        const t = darkLight / 50;
        bkLight = 1.32 - t * 0.32; // 1.32 at 0 -> 1.00 (Normal) at 50
        opLight = 0.44 + t * 0.12;
      } else {
        const t = (darkLight - 50) / 50;
        bkLight = 1.0 - t * 0.86; // 1.00 at 50 -> 0.14 (truly dark) at 100
        opLight = 0.56 + t * 0.34;
      }
      r.setProperty('--bk-light', bkLight.toFixed(3));
      r.setProperty('--bg-op-light', opLight.toFixed(3));
      r.setProperty('--bk', bkLight.toFixed(3));

      const lb = Math.max(0, Math.min(100, P.lightBright ?? 35));
      const lg = Math.max(0, Math.min(100, P.lightGray ?? 60));
      const bgL = Math.max(
        68,
        Math.min(
          99,
          79 + (lb / 100) * 20 - (lg / 100) * 4.5 + ((100 - lg) / 100) * 6,
        ),
      );
      const sat = Math.round((lg / 100) * 22);
      const pL = Math.min(100, bgL + 4);
      const p2L = Math.min(100, bgL + 8);
      const bdL = Math.max(48, bgL - 13);

      const bgRgb = hslToRgbTuple(217, sat, bgL);
      const pRgb = hslToRgbTuple(217, Math.max(0, sat - 2), pL);
      const p2Rgb = hslToRgbTuple(217, Math.max(0, sat - 4), p2L);
      const bdRgb = hslToRgbTuple(217, Math.min(28, Math.round(sat * 1.15)), bdL);

      const bgHex = rgbTupleToHex(bgRgb);
      r.setProperty('--bg', bgHex);
      r.setProperty('--p', rgbTupleToHex(pRgb));
      r.setProperty('--p2', rgbTupleToHex(p2Rgb));
      r.setProperty('--bd', rgbTupleToHex(bdRgb));
      r.setProperty('--lt-bg-rgb', bgRgb.join(','));
      r.setProperty('--lt-p-rgb', pRgb.join(','));
      if (metaTheme) metaTheme.setAttribute('content', bgHex);
    } else {
      r.removeProperty('--bg');
      r.removeProperty('--p');
      r.removeProperty('--p2');
      r.removeProperty('--bd');
      r.removeProperty('--lt-bg-rgb');
      r.removeProperty('--lt-p-rgb');
      r.removeProperty('--bk-light');
      r.removeProperty('--bg-op-light');
      r.setProperty('--bk', String(Math.max(0.05, 1 - (P.dark ?? 50) / 100)));
      if (metaTheme) metaTheme.setAttribute('content', '#050507');
    }
  }, [state.prof, state.cal.bgi, view, activeTheme]);

  // Lock background page scroll while mobile sidebar drawer is open
  useEffect(() => {
    if (!(isMobile && navOpen)) return;
    const prevOverflow = document.body.style.overflow;
    const prevOverscroll = document.documentElement.style.overscrollBehavior;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overscrollBehavior = 'none';
    return () => {
      document.body.style.overflow = prevOverflow;
      document.documentElement.style.overscrollBehavior = prevOverscroll;
    };
  }, [isMobile, navOpen]);

  // Responsive check
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 799px)');
    const onChange = () => setIsMobile(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Parallax scroll effect for #bg and #bg2 (Desktop only — skipped on mobile for zero scroll lag)
  useEffect(() => {
    if (isMobile) {
      if (bgRef.current) bgRef.current.style.transform = '';
      if (bg2Ref.current) bg2Ref.current.style.transform = '';
      return;
    }
    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const y = window.scrollY;
        if (bgRef.current) {
          bgRef.current.style.transform = `translate3d(0,${-Math.min(
            y * 0.06,
            70,
          )}px,0)`;
        }
        if (bg2Ref.current) {
          bg2Ref.current.style.transform = `translate3d(0,${-Math.min(
            y * 0.04,
            50,
          )}px,0)`;
        }
      });
    };
    window.addEventListener('scroll', onScroll, {passive: true});
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [isMobile]);

  // Global timer tick
  useEffect(() => {
    if (!timer.run && !sw.run) return;
    const id = window.setInterval(() => {
      if (timer.run) {
        const left = Math.max(0, Math.ceil((timer.end - Date.now()) / 1000));
        if (left <= 0) {
          if (!timerFinishedRef.current) {
            timerFinishedRef.current = true;
            playAlarmTone(
              stateRef.current.alarmTone,
              stateRef.current.customAlarmAudio,
            );
          }
          if (timer.f) {
            const t = todaySL();
            setState((prev) => ({
              ...prev,
              study: {...prev.study, [t]: (prev.study[t] || 0) + timer.m},
            }));
          }
          setTimer((prev) => ({...prev, run: false, left: prev.m * 60}));
        } else {
          setTimer((prev) => ({...prev, left}));
        }
      }
      if (sw.run) {
        setSwNow(Date.now());
      }
    }, 100);
    return () => clearInterval(id);
  }, [timer.run, timer.end, timer.f, timer.m, sw.run]);

  // Mobile hamburger drag-down-to-select gesture
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (!mobileDragRef.current) return;
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const nb = el?.closest('.nb') as HTMLElement | null;
      setHoverNav((nb?.dataset.v as ViewId) || null);
      if (Math.abs(e.clientY - mobileDragRef.current.y) > 8) {
        mobileDragRef.current.moved = true;
      }
    };
    const onUp = () => {
      if (!mobileDragRef.current) return;
      const wasMoved = mobileDragRef.current.moved;
      mobileDragRef.current = null;
      if (hoverNav && wasMoved) {
        setView(hoverNav);
        setNavOpen(false);
      }
      setHoverNav(null);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [hoverNav]);

  const updateState = useCallback(
    (updater: (prev: ScheduleState) => ScheduleState) => {
      setState(updater);
    },
    [],
  );

  const toggleWidget = useCallback((k: DashboardWidgetKey) => {
    setState((prev) => ({
      ...prev,
      dash: {...prev.dash, [k]: isWidgetShown(prev, k) ? 1 : 0},
    }));
  }, []);

  const handleSelectMode = (m: AppMode) => {
    setIntroState((prev) => ({
      key: prev.key + 1,
      force: true,
      pendingMode: m,
    }));
  };

  const toggleTheme = useCallback(() => {
    setState((prev) => ({
      ...prev,
      theme: prev.theme === 'light' ? 'dark' : 'light',
    }));
  }, []);

  const openMobileMenu = useCallback(() => {
    navOpenedAtRef.current = Date.now();
    setNavOpen(true);
  }, []);

  const applyPendingMode = useCallback(() => {
    setIntroState((prev) => {
      if (!prev.pendingMode) return prev;
      const m = prev.pendingMode;
      setState((s) => {
        const next: ScheduleState = {...s};
        if (s.mode === 'p') {
          next.exP = s.exam;
          next.etP = s.et;
        } else if (s.mode === 'w') {
          next.exW = s.exam;
          next.etW = s.et;
        } else {
          next.exS = s.exam;
          next.etS = s.et;
        }
        next.mode = m;
        const storedDate = m === 'p' ? s.exP : m === 'w' ? s.exW : s.exS;
        const storedTime = m === 'p' ? s.etP : m === 'w' ? s.etW : s.etS;
        next.exam =
          storedDate ||
          (m === 's' ? '2027-08-01' : `${new Date().getFullYear()}-12-31`);
        next.et = storedTime || '';
        return next;
      });
      setView('dash');
      return {...prev, pendingMode: undefined};
    });
  }, []);

  const noSubjects = hasNoSubjects(state);

  useEffect(() => {
    if (noSubjects && view === 'syl') {
      setView('dash');
    }
  }, [noSubjects, view]);

  const activeModeDef =
    MODE_REGISTRY.find((m) => m.id === state.mode) || MODE_REGISTRY[0];
  const resolvedNavIds = enforceNavViews(
    state.customNavViews || activeModeDef.navViews,
  ).filter((id) => !(noSubjects && id === 'syl'));
  const navItems = resolvedNavIds
    .map((id) => {
      const base = BASE_NAV.find((x) => x.id === id);
      if (!base) return null;
      const ov = activeModeDef.navOverrides[id];
      return ov ? {...base, icon: ov.icon, label: ov.label} : base;
    })
    .filter((x): x is {id: ViewId; icon: string; label: string} => Boolean(x));

  const currentNavMeta =
    view === 'studio'
      ? {icon: '✦', label: 'UnyZERO Studio'}
      : navItems.find((x) => x.id === view) || {
          icon: '🏠',
          label: 'Dashboard',
        };
  const logoSrc = `${import.meta.env.BASE_URL}${
    activeTheme === 'light' ? 'unyzero-logo-black.png' : 'unyzero-logo.png'
  }`;

  const swElapsed = sw.base + (sw.run ? swNow - sw.st : 0);

  return (
    <>
      <div id="bg" ref={bgRef} />
      <div id="bg2" ref={bg2Ref} />

      {(view !== 'studio' || isMobile) && (
        <nav
          ref={navElRef}
          className={`side${navOpen ? ' open' : ''}`}
          id="nav"
          aria-label="Primary Navigation"
          onTouchStart={(e) => {
            if (!isMobile || !e.touches[0]) return;
            navTouchStartRef.current = {
              y: e.touches[0].clientY,
              edge: null,
            };
          }}
          onTouchMove={(e) => {
            if (
              !isMobile ||
              !navOpen ||
              !navTouchStartRef.current ||
              !navElRef.current ||
              !navSpringInnerRef.current ||
              !e.touches[0]
            ) {
              return;
            }
            const navEl = navElRef.current;
            const dy = e.touches[0].clientY - navTouchStartRef.current.y;
            const atTop = navEl.scrollTop <= 1;
            const atBottom =
              navEl.scrollTop + navEl.clientHeight >= navEl.scrollHeight - 2;

            if (atTop && dy > 4) {
              const pull = Math.min(44, Math.pow(dy - 4, 0.72));
              navSpringInnerRef.current.style.transition = 'none';
              navSpringInnerRef.current.style.transform = `translate3d(0, ${pull}px, 0)`;
              if (pull > 10 && navBoundHint !== 'top') setNavBoundHint('top');
            } else if (atBottom && dy < -4) {
              const pull = Math.min(48, Math.pow(Math.abs(dy) - 4, 0.72));
              navSpringInnerRef.current.style.transition = 'none';
              navSpringInnerRef.current.style.transform = `translate3d(0, -${pull}px, 0)`;
              if (pull > 10 && navBoundHint !== 'bottom') setNavBoundHint('bottom');
            } else {
              if (navSpringInnerRef.current.style.transform) {
                navSpringInnerRef.current.style.transform = '';
              }
              if (navBoundHint) setNavBoundHint(null);
              navTouchStartRef.current.y = e.touches[0].clientY;
            }
          }}
          onTouchEnd={() => {
            navTouchStartRef.current = null;
            if (navSpringInnerRef.current) {
              navSpringInnerRef.current.style.transition =
                'transform 0.36s cubic-bezier(0.22, 1.35, 0.36, 1)';
              navSpringInnerRef.current.style.transform = 'translate3d(0, 0, 0)';
            }
            if (navBoundHint) {
              window.setTimeout(() => setNavBoundHint(null), 320);
            }
          }}
          onTouchCancel={() => {
            navTouchStartRef.current = null;
            if (navSpringInnerRef.current) {
              navSpringInnerRef.current.style.transition =
                'transform 0.3s cubic-bezier(0.22, 1.35, 0.36, 1)';
              navSpringInnerRef.current.style.transform = 'translate3d(0, 0, 0)';
            }
            setNavBoundHint(null);
          }}
        >
          <div ref={navSpringInnerRef} className="side-spring-inner">
            <div className="side-head-row">
              <a
                id="lg"
                href="https://unyzero.github.io/"
                target="_blank"
                rel="noopener noreferrer"
                title="UnyZERO Home"
                onClick={(e) => {
                  if (
                    isMobile &&
                    (!navOpen || Date.now() - navOpenedAtRef.current < 420)
                  ) {
                    e.preventDefault();
                  }
                }}
              >
                <img src={logoSrc} alt="UnyZERO" />
              </a>
              {isMobile && (
                <button
                  type="button"
                  className="ic side-close-btn"
                  aria-label="Close menu"
                  onClick={() => setNavOpen(false)}
                >
                  ✕
                </button>
              )}
            </div>
            <b className="brand-title">UnyZERO Schedules</b>
            <div className="conn-status" aria-live="polite">
              <span className={`conn-dot ${isOnline ? 'on' : 'off'}`} />
              <span>{isOnline ? 'Online' : 'Offline'}</span>
            </div>

            {navItems.map((item, i) => (
              <button
                key={item.id}
                type="button"
                data-v={item.id}
                className={`nb${view === item.id ? ' on' : ''}${
                  hoverNav === item.id ? ' hv' : ''
                }`}
                style={{'--i': i} as React.CSSProperties}
                onClick={() => {
                  setView(item.id);
                  setNavOpen(false);
                }}
              >
                <span>{item.icon}</span>
                {item.label}
              </button>
            ))}

            {isMobile && (
              <div
                className={`side-end-cap${navBoundHint === 'bottom' ? ' active' : ''}`}
                aria-hidden="true"
              >
                {navBoundHint === 'bottom'
                  ? '✦ මෙනුව මෙතැනින් අවසන් ✦'
                  : '• UnyZERO Menu •'}
              </div>
            )}
          </div>
        </nav>
      )}

      {navOpen && isMobile && (
        <div
          className="fixed inset-0 z-50 bg-black/50"
          onClick={() => setNavOpen(false)}
        />
      )}

      {isMobile && (
        <header className="mob-topbar">
          <button
            type="button"
            className="hbtn mob-menu-btn"
            aria-label="Open menu"
            onClick={(e) => {
              e.stopPropagation();
              openMobileMenu();
            }}
          >
            ☰
          </button>
          <div className="mob-topbar-title">
            <span>{currentNavMeta.icon}</span>
            <b>{currentNavMeta.label}</b>
          </div>
          <div className="mob-topbar-actions">
            <button
              type="button"
              className="mob-ic-btn"
              onClick={toggleTheme}
              aria-label="Toggle Light/Dark theme"
              title="Dark / Light Theme"
            >
              {activeTheme === 'light' ? '🌙' : '☀'}
            </button>
            <button
              type="button"
              className="sw mob-studio-btn"
              onClick={() =>
                setView((prev) => (prev === 'studio' ? 'dash' : 'studio'))
              }
            >
              {view === 'studio' ? '← App' : '✦ Studio'}
            </button>
          </div>
        </header>
      )}

      <main
        id="app"
        key={view}
        className={`an${view === 'studio' && !isMobile ? ' studio-main' : ''}`}
      >
        {!isMobile && view !== 'studio' && (
          <div className="row sp topbar-desk">
            <span />
            <div className="row" style={{marginBottom: 0}}>
              <button
                type="button"
                className="btn s"
                onClick={toggleTheme}
                title="Dark / Soft Silver-Mist Light මාරු කරන්න"
              >
                {activeTheme === 'light' ? '🌙 Dark Mode' : '☀ Silver Light'}
              </button>
              <button
                type="button"
                className="sw"
                onClick={() => setView('studio')}
              >
                ✦ UnyZERO Studio
              </button>
            </div>
          </div>
        )}

        {view === 'dash' && (
          <DashboardView
            state={state}
            isMobile={isMobile}
            monthlyUsers={monthlyUsers}
            timerLeft={timer.left}
            timerRunning={timer.run}
            onToggleTimer={() => {
              if (timer.run) {
                const left = Math.max(
                  0,
                  Math.ceil((timer.end - Date.now()) / 1000),
                );
                setTimer((prev) => ({...prev, run: false, left}));
              } else {
                timerFinishedRef.current = false;
                setTimer((prev) => ({
                  ...prev,
                  run: true,
                  end: Date.now() + prev.left * 1000,
                }));
              }
            }}
            onNavigate={setView}
            onQuickAddTask={(t) =>
              updateState((prev) => ({
                ...prev,
                tasks: [...prev.tasks, {id: uid(), t, d: todaySL(), done: 0}],
              }))
            }
            onToggleTask={(id) =>
              updateState((prev) => ({
                ...prev,
                tasks: prev.tasks.map((x) =>
                  x.id === id ? {...x, done: x.done ? 0 : 1} : x,
                ),
              }))
            }
            onUpdateTask={(id, patch) =>
              updateState((prev) => ({
                ...prev,
                tasks: prev.tasks.map((x) =>
                  x.id === id ? {...x, ...patch} : x,
                ),
              }))
            }
            onSoftDeleteTask={(id) =>
              updateState((prev) => ({
                ...prev,
                tasks: prev.tasks.map((x) =>
                  x.id === id ? {...x, del: 1} : x,
                ),
              }))
            }
            onRestoreTask={(id) =>
              updateState((prev) => ({
                ...prev,
                tasks: prev.tasks.map((x) => {
                  if (x.id !== id) return x;
                  const copy = {...x};
                  delete copy.del;
                  return copy;
                }),
              }))
            }
            onKillTask={(id) => {
              if (!window.confirm('සදහටම මකන්නද?')) return;
              updateState((prev) => ({
                ...prev,
                tasks: prev.tasks.filter((x) => x.id !== id),
              }));
            }}
            onMarkRevised={(nodeId) =>
              updateState((prev) => {
                const cloned = JSON.parse(JSON.stringify(prev.syl));
                const walk = (arr: typeof prev.syl[string]) => {
                  for (const n of arr) {
                    if (n.id === nodeId) {
                      n.rv = (n.rv || []).concat(todaySL());
                      return true;
                    }
                    if (n.kids && walk(n.kids)) return true;
                  }
                  return false;
                };
                Object.values(cloned).some((list) =>
                  walk(list as typeof prev.syl[string]),
                );
                return {...prev, syl: cloned};
              })
            }
            onUpdateRoadmap={(month, text) =>
              updateState((prev) => ({
                ...prev,
                road: {...prev.road, [month]: text},
              }))
            }
          />
        )}

        {view === 'studio' && (
          <StudioView
            state={state}
            isMobile={isMobile}
            activeNavItems={navItems}
            onUpdateState={updateState}
            onSelectPresetMode={handleSelectMode}
            onLaunchView={(v) => setView(v)}
            onToggleTheme={toggleTheme}
            onQuickBackupExport={() => {
              triggerJsonBackupDownload(state);
              updateState((prev) => ({...prev, lb: Date.now()}));
            }}
            onOpenBackupReason={() => {
              setScrollToBackupImportance(true);
              setView('bak');
            }}
          />
        )}

        {view === 'cal' && (
          <CalendarView
            state={state}
            isMobile={isMobile}
            canUndo={calHistory.length > 0}
            onUndoCal={() => {
              if (!calHistory.length) return;
              const last = calHistory[calHistory.length - 1];
              setCalHistory((prev) => prev.slice(0, -1));
              try {
                const parsed = JSON.parse(last) as CalendarState;
                updateState((prev) => ({...prev, cal: parsed}));
              } catch {
                // ignore
              }
            }}
            onUpdateCal={(updater, recordUndo = true) => {
              if (recordUndo) {
                setCalHistory((prev) => [
                  ...prev.slice(-79),
                  JSON.stringify(state.cal),
                ]);
              }
              updateState((prev) => ({...prev, cal: updater(prev.cal)}));
            }}
          />
        )}

        {view === 'scr' && (
          <ScriptsView
            state={state}
            activeDocId={activeScriptId}
            onSelectDocId={setActiveScriptId}
            onUpdateState={updateState}
          />
        )}

        {view === 'lnk' && (
          <LinksView state={state} onUpdateState={updateState} />
        )}

        {view === 'cod' && (
          <CodeView
            state={state}
            activeSnippetId={activeCodeId}
            onSelectSnippetId={setActiveCodeId}
            onUpdateState={updateState}
          />
        )}

        {view === 'flow' && (
          <ProjectFlowView
            state={state}
            isMobile={isMobile}
            onUpdateState={updateState}
            onUpdateRoadmap={(month, text) =>
              updateState((prev) => ({
                ...prev,
                road: {...prev.road, [month]: text},
              }))
            }
            onToggleWidget={toggleWidget}
          />
        )}

        {view === 'pad' && (
          <ScratchpadView
            state={state}
            isMobile={isMobile}
            onUpdateState={updateState}
            onOpenScript={(id) => {
              setActiveScriptId(id);
              setView('scr');
            }}
            onOpenCode={(id) => {
              setActiveCodeId(id);
              setView('cod');
            }}
            onNavigate={setView}
          />
        )}

        {view === 'syl' && (
          <SyllabusView
            state={state}
            onUpdateState={updateState}
            onToggleWidget={toggleWidget}
          />
        )}

        {view === 'growth' && (
          <GrowthView
            state={state}
            onUpdateState={updateState}
            onAddHabit={(t) =>
              updateState((prev) => ({
                ...prev,
                hab: [...prev.hab, {id: uid(), t, days: {}}],
              }))
            }
            onToggleHabitDay={(id, day) =>
              updateState((prev) => ({
                ...prev,
                hab: prev.hab.map((x) => {
                  if (x.id !== id) return x;
                  const days = {...(x.days || {})};
                  days[day] = days[day] ? 0 : 1;
                  return {...x, days};
                }),
              }))
            }
            onUpdateHabit={(id, patch: Partial<HabitItem>) =>
              updateState((prev) => ({
                ...prev,
                hab: prev.hab.map((x) =>
                  x.id === id ? {...x, ...patch} : x,
                ),
              }))
            }
            onSoftDeleteHabit={(id) =>
              updateState((prev) => ({
                ...prev,
                hab: prev.hab.map((x) => (x.id === id ? {...x, del: 1} : x)),
              }))
            }
            onRestoreHabit={(id) =>
              updateState((prev) => ({
                ...prev,
                hab: prev.hab.map((x) => {
                  if (x.id !== id) return x;
                  const copy = {...x};
                  delete copy.del;
                  return copy;
                }),
              }))
            }
            onKillHabit={(id) => {
              if (!window.confirm('සදහටම මකන්නද?')) return;
              updateState((prev) => ({
                ...prev,
                hab: prev.hab.filter((x) => x.id !== id),
              }));
            }}
            onToggleWidget={toggleWidget}
          />
        )}

        {view === 'plan' && (
          <PlannerView
            state={state}
            onAddTask={(t, d) =>
              updateState((prev) => ({
                ...prev,
                tasks: [...prev.tasks, {id: uid(), t, d, done: 0}],
              }))
            }
            onToggleTask={(id) =>
              updateState((prev) => ({
                ...prev,
                tasks: prev.tasks.map((x) =>
                  x.id === id ? {...x, done: x.done ? 0 : 1} : x,
                ),
              }))
            }
            onUpdateTask={(id, patch) =>
              updateState((prev) => ({
                ...prev,
                tasks: prev.tasks.map((x) =>
                  x.id === id ? {...x, ...patch} : x,
                ),
              }))
            }
            onSoftDeleteTask={(id) =>
              updateState((prev) => ({
                ...prev,
                tasks: prev.tasks.map((x) =>
                  x.id === id ? {...x, del: 1} : x,
                ),
              }))
            }
            onRestoreTask={(id) =>
              updateState((prev) => ({
                ...prev,
                tasks: prev.tasks.map((x) => {
                  if (x.id !== id) return x;
                  const copy = {...x};
                  delete copy.del;
                  return copy;
                }),
              }))
            }
            onKillTask={(id) => {
              if (!window.confirm('සදහටම මකන්නද?')) return;
              updateState((prev) => ({
                ...prev,
                tasks: prev.tasks.filter((x) => x.id !== id),
              }));
            }}
            onToggleWidget={toggleWidget}
          />
        )}

        {view === 'pap' && (
          <PapersHabitsView
            state={state}
            onAddPaper={(p) =>
              updateState((prev) => ({
                ...prev,
                pap: [...prev.pap, {id: uid(), ...p}],
              }))
            }
            onUpdatePaper={(id, patch: Partial<PaperItem>) =>
              updateState((prev) => ({
                ...prev,
                pap: prev.pap.map((x) =>
                  x.id === id ? {...x, ...patch} : x,
                ),
              }))
            }
            onSoftDeletePaper={(id) =>
              updateState((prev) => ({
                ...prev,
                pap: prev.pap.map((x) => (x.id === id ? {...x, del: 1} : x)),
              }))
            }
            onRestorePaper={(id) =>
              updateState((prev) => ({
                ...prev,
                pap: prev.pap.map((x) => {
                  if (x.id !== id) return x;
                  const copy = {...x};
                  delete copy.del;
                  return copy;
                }),
              }))
            }
            onKillPaper={(id) => {
              if (!window.confirm('සදහටම මකන්නද?')) return;
              updateState((prev) => ({
                ...prev,
                pap: prev.pap.filter((x) => x.id !== id),
              }));
            }}
            onAddHabit={(t) =>
              updateState((prev) => ({
                ...prev,
                hab: [...prev.hab, {id: uid(), t, days: {}}],
              }))
            }
            onToggleHabitDay={(id, day) =>
              updateState((prev) => ({
                ...prev,
                hab: prev.hab.map((x) => {
                  if (x.id !== id) return x;
                  const days = {...(x.days || {})};
                  days[day] = days[day] ? 0 : 1;
                  return {...x, days};
                }),
              }))
            }
            onUpdateHabit={(id, patch: Partial<HabitItem>) =>
              updateState((prev) => ({
                ...prev,
                hab: prev.hab.map((x) =>
                  x.id === id ? {...x, ...patch} : x,
                ),
              }))
            }
            onSoftDeleteHabit={(id) =>
              updateState((prev) => ({
                ...prev,
                hab: prev.hab.map((x) => (x.id === id ? {...x, del: 1} : x)),
              }))
            }
            onRestoreHabit={(id) =>
              updateState((prev) => ({
                ...prev,
                hab: prev.hab.map((x) => {
                  if (x.id !== id) return x;
                  const copy = {...x};
                  delete copy.del;
                  return copy;
                }),
              }))
            }
            onKillHabit={(id) => {
              if (!window.confirm('සදහටම මකන්නද?')) return;
              updateState((prev) => ({
                ...prev,
                hab: prev.hab.filter((x) => x.id !== id),
              }));
            }}
            onToggleWidget={toggleWidget}
          />
        )}

        {view === 'vault' && (
          <StudyVaultView
            state={state}
            isMobile={isMobile}
            onAddTrick={(t) =>
              updateState((prev) => ({
                ...prev,
                tri: [...prev.tri, {id: uid(), ...t}],
              }))
            }
            onUpdateTrick={(id, patch: Partial<TrickItem>) =>
              updateState((prev) => ({
                ...prev,
                tri: prev.tri.map((x) =>
                  x.id === id ? {...x, ...patch} : x,
                ),
              }))
            }
            onSoftDeleteTrick={(id) =>
              updateState((prev) => ({
                ...prev,
                tri: prev.tri.map((x) => (x.id === id ? {...x, del: 1} : x)),
              }))
            }
            onRestoreTrick={(id) =>
              updateState((prev) => ({
                ...prev,
                tri: prev.tri.map((x) => {
                  if (x.id !== id) return x;
                  const copy = {...x};
                  delete copy.del;
                  return copy;
                }),
              }))
            }
            onKillTrick={(id) => {
              if (!window.confirm('සදහටම මකන්නද?')) return;
              updateState((prev) => ({
                ...prev,
                tri: prev.tri.filter((x) => x.id !== id),
              }));
            }}
            onAddMistake={(m) =>
              updateState((prev) => ({
                ...prev,
                mis: [...prev.mis, {id: uid(), ...m}],
              }))
            }
            onUpdateMistake={(id, patch: Partial<MistakeItem>) =>
              updateState((prev) => ({
                ...prev,
                mis: prev.mis.map((x) =>
                  x.id === id ? {...x, ...patch} : x,
                ),
              }))
            }
            onSoftDeleteMistake={(id) =>
              updateState((prev) => ({
                ...prev,
                mis: prev.mis.map((x) => (x.id === id ? {...x, del: 1} : x)),
              }))
            }
            onRestoreMistake={(id) =>
              updateState((prev) => ({
                ...prev,
                mis: prev.mis.map((x) => {
                  if (x.id !== id) return x;
                  const copy = {...x};
                  delete copy.del;
                  return copy;
                }),
              }))
            }
            onKillMistake={(id) => {
              if (!window.confirm('සදහටම මකන්නද?')) return;
              updateState((prev) => ({
                ...prev,
                mis: prev.mis.filter((x) => x.id !== id),
              }));
            }}
            onToggleWidget={toggleWidget}
          />
        )}

        {view === 'mis' && (
          <MistakesMoneyView
            state={state}
            isMobile={isMobile}
            onAddMistake={(m) =>
              updateState((prev) => ({
                ...prev,
                mis: [...prev.mis, {id: uid(), ...m}],
              }))
            }
            onUpdateMistake={(id, patch: Partial<MistakeItem>) =>
              updateState((prev) => ({
                ...prev,
                mis: prev.mis.map((x) =>
                  x.id === id ? {...x, ...patch} : x,
                ),
              }))
            }
            onSoftDeleteMistake={(id) =>
              updateState((prev) => ({
                ...prev,
                mis: prev.mis.map((x) => (x.id === id ? {...x, del: 1} : x)),
              }))
            }
            onRestoreMistake={(id) =>
              updateState((prev) => ({
                ...prev,
                mis: prev.mis.map((x) => {
                  if (x.id !== id) return x;
                  const copy = {...x};
                  delete copy.del;
                  return copy;
                }),
              }))
            }
            onKillMistake={(id) => {
              if (!window.confirm('සදහටම මකන්නද?')) return;
              updateState((prev) => ({
                ...prev,
                mis: prev.mis.filter((x) => x.id !== id),
              }));
            }}
            onAddFinance={(f) =>
              updateState((prev) => ({
                ...prev,
                fin: [...prev.fin, {id: uid(), ...f}],
              }))
            }
            onUpdateFinance={(id, patch: Partial<FinanceItem>) =>
              updateState((prev) => ({
                ...prev,
                fin: prev.fin.map((x) =>
                  x.id === id ? {...x, ...patch} : x,
                ),
              }))
            }
            onSoftDeleteFinance={(id) =>
              updateState((prev) => ({
                ...prev,
                fin: prev.fin.map((x) => (x.id === id ? {...x, del: 1} : x)),
              }))
            }
            onRestoreFinance={(id) =>
              updateState((prev) => ({
                ...prev,
                fin: prev.fin.map((x) => {
                  if (x.id !== id) return x;
                  const copy = {...x};
                  delete copy.del;
                  return copy;
                }),
              }))
            }
            onKillFinance={(id) => {
              if (!window.confirm('සදහටම මකන්නද?')) return;
              updateState((prev) => ({
                ...prev,
                fin: prev.fin.filter((x) => x.id !== id),
              }));
            }}
            onToggleWidget={toggleWidget}
          />
        )}

        {view === 'tri' && (
          <TricksView
            state={state}
            isMobile={isMobile}
            onAddTrick={(t) =>
              updateState((prev) => ({
                ...prev,
                tri: [...prev.tri, {id: uid(), ...t}],
              }))
            }
            onUpdateTrick={(id, patch: Partial<TrickItem>) =>
              updateState((prev) => ({
                ...prev,
                tri: prev.tri.map((x) =>
                  x.id === id ? {...x, ...patch} : x,
                ),
              }))
            }
            onSoftDeleteTrick={(id) =>
              updateState((prev) => ({
                ...prev,
                tri: prev.tri.map((x) => (x.id === id ? {...x, del: 1} : x)),
              }))
            }
            onRestoreTrick={(id) =>
              updateState((prev) => ({
                ...prev,
                tri: prev.tri.map((x) => {
                  if (x.id !== id) return x;
                  const copy = {...x};
                  delete copy.del;
                  return copy;
                }),
              }))
            }
            onKillTrick={(id) => {
              if (!window.confirm('සදහටම මකන්නද?')) return;
              updateState((prev) => ({
                ...prev,
                tri: prev.tri.filter((x) => x.id !== id),
              }));
            }}
            onToggleWidget={toggleWidget}
          />
        )}

        {view === 'tim' && (
          <TimerView
            state={state}
            timerLeft={timer.left}
            timerRunning={timer.run}
            onSetTimerPreset={(minutes, isFocus) => {
              timerFinishedRef.current = false;
              setTimer({
                m: minutes,
                left: minutes * 60,
                run: false,
                f: isFocus,
                end: 0,
              });
            }}
            onToggleTimer={() => {
              if (timer.run) {
                const left = Math.max(
                  0,
                  Math.ceil((timer.end - Date.now()) / 1000),
                );
                setTimer((prev) => ({...prev, run: false, left}));
              } else {
                timerFinishedRef.current = false;
                setTimer((prev) => ({
                  ...prev,
                  run: true,
                  end: Date.now() + prev.left * 1000,
                }));
              }
            }}
            onResetTimer={() => {
              timerFinishedRef.current = false;
              setTimer((prev) => ({...prev, run: false, left: prev.m * 60}));
            }}
            swElapsed={swElapsed}
            swRunning={sw.run}
            swLaps={sw.laps}
            onToggleSw={() => {
              if (sw.run) {
                const elapsed = sw.base + (Date.now() - sw.st);
                setSw((prev) => ({...prev, run: false, base: elapsed}));
              } else {
                const now = Date.now();
                setSwNow(now);
                setSw((prev) => ({...prev, run: true, st: now}));
              }
            }}
            onLapSw={() => {
              if (swElapsed > 0) {
                setSw((prev) => ({...prev, laps: [...prev.laps, swElapsed]}));
              }
            }}
            onResetSw={() => setSw({run: false, base: 0, st: 0, laps: []})}
            onAddSwToStudy={() => {
              const t = todaySL();
              const mins = Math.round(swElapsed / 6e4);
              updateState((prev) => ({
                ...prev,
                study: {...prev.study, [t]: (prev.study[t] || 0) + mins},
              }));
            }}
            musicMode={state.mmode || 'all'}
            playerRef={ytPlayerRef}
            onSetMusicUrl={(u) =>
              updateState((prev) => ({...prev, music: u}))
            }
            onCycleMusicMode={() =>
              updateState((prev) => {
                const nextMode: 'all' | 'one' | 'shuf' =
                  prev.mmode === 'all'
                    ? 'one'
                    : prev.mmode === 'one'
                      ? 'shuf'
                      : 'all';
                return {...prev, mmode: nextMode};
              })
            }
            onAddCountdown={(n, t) =>
              updateState((prev) => ({
                ...prev,
                cdn: [...prev.cdn, {id: uid(), n, t}],
              }))
            }
            onUpdateCountdown={(id, patch: Partial<CountdownItem>) =>
              updateState((prev) => ({
                ...prev,
                cdn: prev.cdn.map((x) =>
                  x.id === id ? {...x, ...patch} : x,
                ),
              }))
            }
            onSoftDeleteCountdown={(id) =>
              updateState((prev) => ({
                ...prev,
                cdn: prev.cdn.map((x) => (x.id === id ? {...x, del: 1} : x)),
              }))
            }
            onRestoreCountdown={(id) =>
              updateState((prev) => ({
                ...prev,
                cdn: prev.cdn.map((x) => {
                  if (x.id !== id) return x;
                  const copy = {...x};
                  delete copy.del;
                  return copy;
                }),
              }))
            }
            onKillCountdown={(id) => {
              if (!window.confirm('සදහටම මකන්නද?')) return;
              updateState((prev) => ({
                ...prev,
                cdn: prev.cdn.filter((x) => x.id !== id),
              }));
            }}
            onSetClockTz={(tz) =>
              updateState((prev) => ({...prev, clockTz: tz}))
            }
            onSetAlarmTone={(alarmTone) =>
              updateState((prev) => ({...prev, alarmTone}))
            }
            onSetCustomAlarm={(customAlarmAudio, customAlarmName) =>
              updateState((prev) => {
                const next: ScheduleState = {...prev};
                if (customAlarmAudio) {
                  next.customAlarmAudio = customAlarmAudio;
                  next.customAlarmName = customAlarmName || 'Custom Audio';
                  next.alarmTone = 'custom';
                } else {
                  delete next.customAlarmAudio;
                  delete next.customAlarmName;
                  if (next.alarmTone === 'custom') next.alarmTone = 'bell';
                }
                return next;
              })
            }
            onOfflinePlayAttempt={triggerOfflineToast}
            onToggleWidget={toggleWidget}
          />
        )}

        {view === 'road' && (
          <RoadmapView
            state={state}
            isMobile={isMobile}
            onUpdateRoadmap={(month, text) =>
              updateState((prev) => ({
                ...prev,
                road: {...prev.road, [month]: text},
              }))
            }
            onToggleWidget={toggleWidget}
          />
        )}

        {view === 'bak' && (
          <BackupView
            state={state}
            isMobile={isMobile}
            scrollToImportance={scrollToBackupImportance}
            onDidScrollImportance={() => setScrollToBackupImportance(false)}
            onMarkExported={() =>
              updateState((prev) => ({...prev, lb: Date.now()}))
            }
            onReplaceState={(next) => setState(next)}
            onToggleWidget={toggleWidget}
          />
        )}

        {view === 'how' && (
          <HowToUseView
            mode={state.mode}
            onOfflinePlayAttempt={triggerOfflineToast}
          />
        )}

        {view === 'prof' && (
          <ProfileView
            state={state}
            onOpenStudio={() => setView('studio')}
            onToggleTheme={toggleTheme}
            onUpdateProfileState={updateState}
            onToggleWidget={toggleWidget}
            onQuickBackupExport={() => {
              triggerJsonBackupDownload(state);
              updateState((prev) => ({...prev, lb: Date.now()}));
            }}
            onOpenBackupReason={() => {
              setScrollToBackupImportance(true);
              setView('bak');
            }}
          />
        )}

        {view === 'contact' && <ContactView />}
      </main>

      <YouTubeMiniPlayer
        musicUrl={state.music}
        mode={state.mmode || 'all'}
        playerRef={ytPlayerRef}
      />

      {isMobile && mobileEditing && (
        <button
          id="sv"
          type="button"
          className="btn"
          style={{bottom: mobileSvBottom}}
          onPointerDown={(e) => e.preventDefault()}
          onClick={handleMobileSaveClick}
        >
          ✔ Save
        </button>
      )}

      <div
        className={`offline-toast${offlineToastVisible ? ' show' : ''}`}
        role="status"
        aria-live="polite"
      >
        You are offline
      </div>

      <div
        className={`faded-scroll-track${scrollThumb.visible ? ' active' : ''}`}
        aria-hidden="true"
      >
        <div
          className="faded-scroll-thumb"
          style={{
            top: `${scrollThumb.topPct}%`,
            height: `${scrollThumb.heightPct}%`,
          }}
        />
      </div>

      <IntroOverlay
        triggerKey={introState.key}
        force={introState.force}
        theme={activeTheme}
        onMidpoint={applyPendingMode}
        onComplete={() => {}}
      />
    </>
  );
}
