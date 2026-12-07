import {
  CalendarState,
  DashboardWidgetKey,
  MODE_REGISTRY,
  NON_REMOVABLE_VIEWS,
  PINNED_FIRST_VIEW,
  ScheduleState,
  StudyStream,
  SyllabusNode,
  ViewId,
} from '../types/schedule';

export const STORAGE_KEY = 'unyzero_v1';
export const INTRO_KEY = 'unyzero_intro';

export const uid = (): string => Math.random().toString(36).slice(2, 9);

export const todaySL = (): string =>
  new Date(Date.now() + 19800000).toISOString().slice(0, 10);

export const daysBetween = (a: string, b: string): number =>
  Math.round((new Date(b).getTime() - new Date(a).getTime()) / 864e5);

export const addDays = (k: string, n: number): string => {
  const d = new Date(k + 'T00:00:00');
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate(),
  ).padStart(2, '0')}`;
};

export const safeUrl = (u?: string): string =>
  /^https?:\/\//i.test(u || '') ? u! : '';

export const normalizeLinkUrl = (u?: string): string => {
  const trimmed = (u || '').trim();
  if (!trimmed || /^javascript:/i.test(trimmed)) return '';
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
};

export function sanitizeScriptHtml(html: string): string {
  if (typeof DOMParser === 'undefined') return html;
  const doc = new DOMParser().parseFromString(`<body>${html}`, 'text/html');
  doc
    .querySelectorAll('script,style,iframe,object,embed,link,meta')
    .forEach((el) => el.remove());
  doc.body.querySelectorAll('*').forEach((el) => {
    [...el.attributes].forEach((attr) => {
      if (/^on/i.test(attr.name) || /javascript:/i.test(attr.value)) {
        el.removeAttribute(attr.name);
      }
    });
  });
  return doc.body.innerHTML;
}

export function triggerBlobDownload(filename: string, blob: Blob): void {
  const a = document.createElement('a');
  const url = URL.createObjectURL(blob);
  a.href = url;
  a.download = filename.replace(/[\\/:*?"<>|]/g, '_');
  document.body.appendChild(a);
  a.click();
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
    a.remove();
  }, 500);
}

export const gradeFromPercent = (p: number): string =>
  p >= 75 ? 'A' : p >= 65 ? 'B' : p >= 50 ? 'C' : p >= 40 ? 'S' : 'F';

const VALID_NAV_VIEWS = new Set<ViewId>([
  'dash',
  'scr',
  'lnk',
  'cod',
  'cal',
  'syl',
  'growth',
  'flow',
  'pad',
  'plan',
  'pap',
  'vault',
  'mis',
  'tri',
  'tim',
  'road',
  'bak',
  'how',
  'prof',
  'contact',
]);

export function enforceNavViews(views?: ViewId[]): ViewId[] {
  const seen = new Set<ViewId>([PINNED_FIRST_VIEW]);
  const out: ViewId[] = [PINNED_FIRST_VIEW];
  (views || []).forEach((v) => {
    if (v !== 'studio' && VALID_NAV_VIEWS.has(v) && !seen.has(v)) {
      seen.add(v);
      out.push(v);
    }
  });
  NON_REMOVABLE_VIEWS.forEach((req) => {
    if (!seen.has(req)) {
      seen.add(req);
      out.push(req);
    }
  });
  return out;
}

export const DEFAULT_CAL: CalendarState = {
  n: 1,
  ws: 1,
  wt: 1,
  tf: 0,
  ha: 'Works',
  hb: 'Class',
  fade: 1,
  hu: 2,
  wtView: 'grid',
  days: {},
  boardDays: {},
};

export const getDefaultState = (): ScheduleState => ({
  sub: 'Combined Maths',
  exam: '2027-08-01',
  mode: 's',
  theme: 'dark',
  clockTz: 'Asia/Colombo',
  alarmTone: 'bell',
  tasks: [],
  pap: [],
  mis: [],
  tri: [],
  hab: [],
  fin: [],
  cdn: [],
  scr: [],
  lnk: [],
  cod: [],
  pad: [],
  scz: 1,
  study: {},
  syl: {},
  road: {},
  cal: {...DEFAULT_CAL, days: {}, boardDays: {}},
  prof: {},
  dash: {},
});

export function normalizeState(raw: Partial<ScheduleState>): ScheduleState {
  const def = getDefaultState();
  const merged: ScheduleState = {
    ...def,
    ...raw,
    theme: raw.theme === 'light' ? 'light' : 'dark',
    cal: {
      ...DEFAULT_CAL,
      ...(raw.cal || {}),
      ha: !raw.cal?.ha || raw.cal.ha === 'කාර්යය' ? 'Works' : raw.cal.ha,
      hb: !raw.cal?.hb || raw.cal.hb === 'සටහන' ? 'Class' : raw.cal.hb,
      wtView: raw.cal?.wtView === 'board' ? 'board' : 'grid',
      days: {...((raw.cal && raw.cal.days) || {})},
      boardDays: {...((raw.cal && raw.cal.boardDays) || {})},
    },
    prof: {...(raw.prof || {})},
    dash: {...(raw.dash || {})},
    tasks: Array.isArray(raw.tasks) ? raw.tasks : [],
    pap: Array.isArray(raw.pap) ? raw.pap : [],
    mis: Array.isArray(raw.mis) ? raw.mis : [],
    tri: Array.isArray(raw.tri) ? raw.tri : [],
    hab: Array.isArray(raw.hab) ? raw.hab : [],
    fin: Array.isArray(raw.fin) ? raw.fin : [],
    cdn: Array.isArray(raw.cdn) ? raw.cdn : [],
    scr: Array.isArray(raw.scr) ? raw.scr : [],
    lnk: Array.isArray(raw.lnk) ? raw.lnk : [],
    cod: Array.isArray(raw.cod) ? raw.cod : [],
    pad: Array.isArray(raw.pad) ? raw.pad : [],
    scz:
      typeof raw.scz === 'number' && !Number.isNaN(raw.scz)
        ? Math.max(0.5, Math.min(2.5, Number(raw.scz.toFixed(2))))
        : 1,
    study: raw.study || {},
    syl: raw.syl || {},
    road: raw.road || {},
  };
  if (!['Combined Maths', 'Biology', 'None'].includes(merged.sub)) {
    merged.sub = 'Combined Maths';
  }
  if (merged.mode !== 's' && merged.mode !== 'p' && merged.mode !== 'w') {
    merged.mode = 's';
  }
  if (Array.isArray(raw.customSubjects) && raw.customSubjects.length > 0) {
    merged.customSubjects = Array.from(
      new Set(raw.customSubjects.map((s) => String(s).trim()).filter(Boolean)),
    );
  } else {
    delete merged.customSubjects;
  }
  if (Array.isArray(raw.customNavViews) && raw.customNavViews.length > 0) {
    merged.customNavViews = enforceNavViews(raw.customNavViews);
  } else {
    delete merged.customNavViews;
  }
  const activeModeDef =
    MODE_REGISTRY.find((m) => m.id === merged.mode) || MODE_REGISTRY[0];
  if (merged.customNavViews && merged.customNavViews.length === 0) {
    merged.customNavViews = enforceNavViews(activeModeDef.navViews);
  }
  (['Chemistry', 'Biology', 'Combined Maths'] as const).forEach((sub) => {
    if (merged.syl[sub] && isUntouchedPlaceholderTree(sub, merged.syl[sub])) {
      delete merged.syl[sub];
      ensureSubjectNodes(merged, sub);
    }
  });
  const cmRoots = merged.syl['Combined Maths'];
  if (Array.isArray(cmRoots)) {
    const applied = cmRoots.find((r) => r.n === 'Applied Maths');
    if (applied) {
      const idx = applied.kids.findIndex(
        (k) => k.n === '22. සංඛ්‍යානය සම්භාවිතාව',
      );
      if (idx >= 0) {
        const oldNode = applied.kids[idx];
        const statsNode: SyllabusNode = {
          ...oldNode,
          n: '22. සංඛ්‍යානය',
        };
        const probNode: SyllabusNode = {
          id: uid(),
          n: '23. සම්භාවිතාව',
          st: 0,
          kids: MATHS_SUBS.map((sub) => ({
            id: uid(),
            n: sub,
            st: 0,
            kids: [],
          })),
        };
        applied.kids.splice(idx, 1, statsNode, probNode);
      }
    }
  }
  return merged;
}

export function loadState(): ScheduleState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultState();
    return normalizeState(JSON.parse(raw));
  } catch {
    try {
      const bad = localStorage.getItem(STORAGE_KEY);
      if (bad) localStorage.setItem(STORAGE_KEY + '_bad', bad);
    } catch {
      // ignore storage errors
    }
    return getDefaultState();
  }
}

export function saveState(state: ScheduleState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota errors
  }
}

export function requestPersistentStorage(): void {
  try {
    if (navigator.storage && navigator.storage.persist) {
      void navigator.storage.persist();
    }
  } catch {
    // ignore
  }
}

export const SUBJECT_TREE_MAP: Record<string, string[]> = {
  'Combined Maths': ['Pure Maths', 'Applied Maths'],
  Physics: ['Physics'],
  Chemistry: ['Chemistry'],
  Biology: ['Biology'],
  Work: ['Active Projects', 'Clients', 'Admin & Finance', 'Learning'],
  Personal: [
    'Career / Job',
    'Health',
    'Money',
    'Family & Social',
    'Learning & Hobbies',
  ],
};

const CHEM_TOPICS = [
  '01. පරමාණුක ව්‍යුහය',
  '02. ව්‍යුහය හා බන්ධන',
  '03. රසායනික ගණනය',
  '04. පදාර්ථයේ වායුමය අවස්ථාව',
  '05. ශක්ති විද්‍යාව',
  '06. INORGANIC',
  '07. ORGANIC',
  '08. ORGANIC',
  '09. ORGANIC',
  '10. ORGANIC',
  '11. චාලක රසායනය',
  '12. සමතුලිතතාව',
  '13. විද්‍යුත් රසායනය',
  '14. කර්මාන්ත රසායනය හා පරිසර දූෂණය',
];
const CHEM_SUBS = ['සිද්ධාන්ත', 'සිද්ධාන්තමය ගැටලු', 'විභාග ගැටලු'];

const BIO_TOPICS = [
  '01. ජීව විද්‍යාව හැඳින්වීම',
  '02. ජීවයේ රසායනික පදනම',
  '03. පරිණාමය හා ජීවීන්ගේ විවිධත්වය',
  '04. ශාක දේහය හා ක්‍රියාකාරිත්වය',
  '05. සත්ව දේහය හා ක්‍රියාකාරිත්වය',
  '06. ප්‍රවේණි විද්‍යාව',
  '07. අණුක ජීව විද්‍යාව',
  '08. පාරිසරික ජීව විද්‍යාව',
  '09. ක්ෂුද්‍ර ජීව විද්‍යාව',
  '10. ව්‍යවහාරික ජීව විද්‍යාව',
];
const BIO_SUBS = ['සිද්ධාන්ත', 'සිද්ධාන්තමය ප්‍රශ්න', 'විභාග ප්‍රශ්න'];

const PURE_MATHS_TOPICS = [
  '01. ශේෂ ප්‍රමේයය',
  '02. අසමානතා',
  '03. මාපාංක අසමානතා',
  '04. Log',
  '05. වර්ගජ සමීකරණ',
  '06. වර්ගජ ප්‍රකාශන',
  '07. භින්න භාග',
  '08. ත්‍රිකෝණමිතිය',
  '09. ත්‍රිකෝණමිතික සමීකරණ',
  '10. ත්‍රිකෝණ විසඳීම',
  '11. ප්‍රතිලෝම ශ්‍රිත',
  '12. ත්‍රිකෝණමිතික ප්‍රස්ථාර',
  '13. ශ්‍රේණි',
  '14. අභ්‍යුහනය',
  '15. සීමා',
  '16. අවකලනය',
  '17. සීඝ්‍රතාව',
  '18. යෙදීම්',
  '19. ප්‍රස්ථාර',
  '20. පරාමිතිය',
  '21. ප්‍රමූලධර්ම',
  '22. අනුකලනය',
  '23. වර්ගඵලය',
  '24. පරිමාව',
  '25. සරල රේඛාව',
  '26. වෘත්තය',
  '27. න්‍යාස',
  '28. සංකීර්ණ සංඛ්‍යා',
  '29. සංකරණ',
  '30. ද්විපද ප්‍රමේයය',
];

const APPLIED_MATHS_TOPICS = [
  '01. ( V - t )',
  '02. සාපේක්ෂ ( V - t )',
  '03. දෛශක',
  '04. තිත් ගුණිතය',
  '05. බලය ක්‍රියාරේඛා',
  '06. i , j බල',
  '07. ලක්ෂ්‍යයක් මත බල',
  '08. දෘඩ වස්තුවල බල',
  '09. කප්පි',
  '10. F = ma',
  '11. සාපේක්ෂ ප්‍රවේගය',
  '12. ප්‍රක්ෂිප්ත',
  '13. සන්ධි',
  '14. ඝර්ෂණය',
  '15. බෝ අංකනය',
  '16. H = PV',
  '17. වෘත්ත චලිතය',
  '18. ආවේගය',
  '19. ගැටුම්',
  '20. සරල අනුවර්තී චලිතය',
  '21. ගුරුත්ව කේන්ද්‍රය',
  '22. සංඛ්‍යානය',
  '23. සම්භාවිතාව',
];
const MATHS_SUBS = ['පාඩම', 'විභාග ගැටලු', 'අමතර ගැටලු'];

const buildCuratedTree = (
  rootName: string,
  lessons: string[],
  subTopics: string[],
): SyllabusNode => ({
  id: uid(),
  n: rootName,
  st: 0,
  kids: lessons.map((lesson) => ({
    id: uid(),
    n: lesson,
    st: 0,
    kids: subTopics.map((sub) => ({
      id: uid(),
      n: sub,
      st: 0,
      kids: [],
    })),
  })),
});

function isUntouchedPlaceholderTree(
  subject: string,
  nodes: SyllabusNode[],
): boolean {
  const expectedRoots = SUBJECT_TREE_MAP[subject];
  if (!expectedRoots || nodes.length !== expectedRoots.length) return false;
  return nodes.every((root, rIdx) => {
    if (root.n !== expectedRoots[rIdx] || root.kids.length !== 15) return false;
    return root.kids.every(
      (lesson, lIdx) =>
        lesson.n === `පාඩම ${lIdx + 1}` &&
        lesson.st === 0 &&
        !lesson.note &&
        !lesson.link &&
        lesson.kids.length === 5 &&
        lesson.kids.every(
          (sub, sIdx) =>
            sub.n === `අනු පාඩම ${lIdx + 1}.${sIdx + 1}` &&
            sub.st === 0 &&
            !sub.note &&
            !sub.link &&
            sub.kids.length === 0,
        ),
    );
  });
}

export const createTree = (
  name: string,
  n = 15,
  m = 5,
  a = 'පාඩම',
  b = 'අනු පාඩම',
): SyllabusNode => ({
  id: uid(),
  n: name,
  st: 0,
  kids: Array.from({length: n}, (_, i) => ({
    id: uid(),
    n: `${a} ${i + 1}`,
    st: 0,
    kids: Array.from({length: m}, (_, j) => ({
      id: uid(),
      n: `${b} ${i + 1}.${j + 1}`,
      st: 0,
      kids: [],
    })),
  })),
});

export const hasNoSubjects = (state: ScheduleState): boolean =>
  state.mode === 's' &&
  (state.sub === 'None' ||
    (Array.isArray(state.customSubjects) && state.customSubjects.length === 0));

export const getModeSubjects = (state: ScheduleState): string[] => {
  if (state.mode === 'w') return ['Work'];
  if (state.mode === 'p') return ['Personal'];
  if (hasNoSubjects(state)) return [];
  if (state.customSubjects && state.customSubjects.length > 0) {
    return state.customSubjects;
  }
  return [state.sub, 'Physics', 'Chemistry'];
};

export function ensureSubjectNodes(
  state: ScheduleState,
  subject: string,
): SyllabusNode[] {
  if (
    state.syl[subject] &&
    (subject === 'Chemistry' ||
      subject === 'Biology' ||
      subject === 'Combined Maths') &&
    isUntouchedPlaceholderTree(subject, state.syl[subject])
  ) {
    delete state.syl[subject];
  }
  if (!state.syl[subject]) {
    if (subject === 'Chemistry') {
      state.syl[subject] = [
        buildCuratedTree('Chemistry', CHEM_TOPICS, CHEM_SUBS),
      ];
    } else if (subject === 'Biology') {
      state.syl[subject] = [
        buildCuratedTree('Biology', BIO_TOPICS, BIO_SUBS),
      ];
    } else if (subject === 'Combined Maths') {
      state.syl[subject] = [
        buildCuratedTree('Pure Maths', PURE_MATHS_TOPICS, MATHS_SUBS),
        buildCuratedTree('Applied Maths', APPLIED_MATHS_TOPICS, MATHS_SUBS),
      ];
    } else {
      const labels = SUBJECT_TREE_MAP[subject] || [subject];
      state.syl[subject] = labels.map((name) =>
        subject === 'Personal'
          ? createTree(name, 3, 3, 'ඉලක්කය', 'පියවර')
          : subject === 'Work'
            ? createTree(name, 3, 3, 'Task', 'Subtask')
            : createTree(name),
      );
    }
  }
  return state.syl[subject];
}

export function getAllRoots(state: ScheduleState): SyllabusNode[] {
  return getModeSubjects(state).flatMap((sub) => ensureSubjectNodes(state, sub));
}

export const getLeaves = (node: SyllabusNode): SyllabusNode[] =>
  node.kids.length ? node.kids.flatMap(getLeaves) : [node];

export const isNodeComplete = (node: SyllabusNode): boolean =>
  node.kids.length ? node.kids.every(isNodeComplete) : node.st === 2;

export const getNodePercent = (node: SyllabusNode): number => {
  const leaves = getLeaves(node);
  return leaves.length
    ? Math.round((leaves.filter((x) => x.st === 2).length / leaves.length) * 100)
    : 0;
};

export const findNode = (
  nodes: SyllabusNode[],
  id: string,
): SyllabusNode | undefined => {
  for (const n of nodes) {
    if (n.id === id) return n;
    const found = findNode(n.kids, id);
    if (found) return found;
  }
  return undefined;
};

export const removeNode = (nodes: SyllabusNode[], id: string): boolean => {
  const idx = nodes.findIndex((n) => n.id === id);
  if (idx >= 0) {
    nodes.splice(idx, 1);
    return true;
  }
  return nodes.some((n) => removeNode(n.kids, id));
};

export const getDueRevisions = (state: ScheduleState): SyllabusNode[] => {
  const t = todaySL();
  const offsets = [3, 7, 21];
  const result: SyllabusNode[] = [];
  getAllRoots(state).forEach((root) => {
    getLeaves(root).forEach((n) => {
      if (n.st === 2 && n.dt) {
        const count = (n.rv || []).length;
        if (count < 3 && daysBetween(n.dt, t) >= offsets[count]) {
          result.push(n);
        }
      }
    });
  });
  return result;
};

export const getWeeklyStudyMinutes = (state: ScheduleState): number => {
  let total = 0;
  for (let i = 0; i < 7; i++) {
    const key = new Date(Date.now() - i * 864e5 + 19800000)
      .toISOString()
      .slice(0, 10);
    total += state.study[key] || 0;
  }
  return total;
};

export const getPaperAverage = (state: ScheduleState): number | null => {
  const active = state.pap.filter((x) => !x.del);
  if (!active.length) return null;
  return Math.round(
    active.reduce((sum, x) => sum + (x.s / x.m) * 100, 0) / active.length,
  );
};

export const WIDGET_LABELS: Record<DashboardWidgetKey, string> = {
  d: 'විභාගයට දවස් කාඩ්',
  t: 'ටාස්ක් කාඩ්',
  s: 'අද පාඩම් කාඩ්',
  p: 'Paper සාමාන්‍ය කාඩ්',
  syl: 'සිලබස් ප්‍රගතිය',
  today: 'අද කළ යුතු',
  rev: 'නැවත පරිශීලනය',
  pap: 'Papers (අන්තිම 5)',
  mis: 'Mistakes',
  tri: 'Tricks',
  tim: 'Clock',
  road: 'මාසික ඉලක්ක',
  bak: 'Backup',
};

const DEFAULT_OFF_WIDGETS: Partial<Record<DashboardWidgetKey, number>> = {
  mis: 1,
  tri: 1,
  tim: 1,
  road: 1,
  bak: 1,
};

export const isWidgetShown = (
  state: ScheduleState,
  key: DashboardWidgetKey,
): boolean =>
  state.dash[key] === undefined ? !DEFAULT_OFF_WIDGETS[key] : !state.dash[key];

export function getSriLankaCountdown(
  exam: string,
  et?: string,
): [number, number, number, number, number] {
  const now = new Date(Date.now() + 19800000);
  const target = new Date(
    Date.parse(`${exam}T${et || '00:00'}:00+05:30`) + 19800000,
  );
  if (isNaN(target.getTime()) || target <= now) return [0, 0, 0, 0, 0];
  let m =
    (target.getUTCFullYear() - now.getUTCFullYear()) * 12 +
    target.getUTCMonth() -
    now.getUTCMonth();
  const c = new Date(now);
  c.setUTCMonth(now.getUTCMonth() + m);
  if (c > target) {
    m--;
    c.setTime(now.getTime());
    c.setUTCMonth(now.getUTCMonth() + m);
  }
  const rem = target.getTime() - c.getTime();
  return [
    m,
    Math.floor(rem / 864e5),
    Math.floor((rem % 864e5) / 36e5),
    Math.floor((rem % 36e5) / 6e4),
    Math.floor((rem % 6e4) / 1e3),
  ];
}

export const pad2 = (n: number): string => String(n).padStart(2, '0');

export const formatTimer = (sec: number): string =>
  `${pad2(Math.floor(sec / 60))}:${pad2(sec % 60)}`;

export const formatStopwatch = (ms: number): string => {
  const s = Math.floor(ms / 1000);
  return `${pad2(Math.floor(s / 3600))}:${formatTimer(s % 3600)}.${Math.floor(
    (ms % 1000) / 100,
  )}`;
};

export const getDayEndRemainingSL = (): string => {
  const rem = 86400 - Math.floor(((Date.now() + 19800000) % 864e5) / 1000);
  return `${pad2(Math.floor(rem / 3600))}:${pad2(
    Math.floor((rem % 3600) / 60),
  )}:${pad2(rem % 60)}`;
};

export const STATUS_LABELS = ['නොකළා', 'කරමින්', 'ඉවරයි', 'revise'];
export const STATUS_COLORS = [
  'var(--mu)',
  'var(--am)',
  'var(--gn)',
  'var(--rd)',
];

export const STUDY_STREAMS: StudyStream[] = ['Combined Maths', 'Biology', 'None'];

export function parseYouTubeUrl(u: string): {listId?: string; videoId?: string} {
  const listId = (u.match(/[?&]list=([\w-]+)/) || [])[1];
  const videoId = (u.match(/(?:v=|youtu\.be\/)([\w-]{11})/) || [])[1];
  return {listId, videoId};
}

export async function compressImageFile(
  file: File,
  maxBytes = 280 * 1024,
): Promise<string> {
  const rawUrl = await new Promise<string>((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(String(fr.result || ''));
    fr.onerror = () => reject(new Error('read_failed'));
    fr.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const im = new Image();
    im.onload = () => resolve(im);
    im.onerror = () => reject(new Error('decode_failed'));
    im.src = rawUrl;
  });

  const c = document.createElement('canvas');
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('canvas_unavailable');

  const dimSteps = [1080, 860, 680, 520];
  const qualSteps = [0.76, 0.62, 0.48, 0.36];

  let best = '';
  for (const maxDim of dimSteps) {
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height, 1));
    c.width = Math.max(1, Math.round(img.width * scale));
    c.height = Math.max(1, Math.round(img.height * scale));
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);

    for (const q of qualSteps) {
      const candidate = c.toDataURL('image/jpeg', q);
      best = candidate;
      if (candidate.length <= maxBytes) {
        return candidate;
      }
    }
  }
  return best;
}

export function getStorageStats(): {
  usedBytes: number;
  quotaBytes: number;
  percent: number;
} {
  const quotaBytes = 5 * 1024 * 1024;
  let usedBytes = 0;
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k) continue;
      const v = localStorage.getItem(k) || '';
      usedBytes += (k.length + v.length) * 2;
    }
  } catch {
    // ignore storage access issues
  }
  const percent = Math.min(100, Math.round((usedBytes / quotaBytes) * 100));
  return {usedBytes, quotaBytes, percent};
}

export function getBackupReminderStatus(state: ScheduleState): {
  needsBackup: boolean;
  isStorageHigh: boolean;
  isBackupDue: boolean;
  storagePercent: number;
} {
  const totalItems =
    state.tasks.length +
    state.pap.length +
    state.mis.length +
    state.tri.length +
    state.hab.length +
    state.fin.length +
    state.scr.length +
    state.lnk.length +
    state.cod.length +
    state.pad.length;
  const storageStats = getStorageStats();
  const isStorageHigh = storageStats.percent >= 70;
  const isBackupDue = !state.lb || Date.now() - state.lb > 30 * 864e5;
  const needsBackup = totalItems > 0 && (isBackupDue || isStorageHigh);
  return {
    needsBackup,
    isStorageHigh,
    isBackupDue,
    storagePercent: storageStats.percent,
  };
}

export function triggerJsonBackupDownload(state: ScheduleState): string {
  const payload = JSON.stringify({...state, lb: Date.now()});
  try {
    void navigator.clipboard.writeText(payload);
  } catch {
    // ignore clipboard restrictions
  }
  const a = document.createElement('a');
  const url = URL.createObjectURL(new Blob([payload], {type: 'application/json'}));
  a.href = url;
  a.download = `unyzero-backup-${todaySL()}.json`;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  return payload;
}
