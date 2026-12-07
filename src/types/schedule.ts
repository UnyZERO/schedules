export type AppMode = 's' | 'p' | 'w';
export type StudyStream = 'Combined Maths' | 'Biology' | 'None';
export type ThemeMode = 'dark' | 'light';

export type ViewId =
  | 'dash'
  | 'cal'
  | 'syl'
  | 'growth'
  | 'plan'
  | 'pap'
  | 'vault'
  | 'mis'
  | 'tri'
  | 'tim'
  | 'road'
  | 'bak'
  | 'how'
  | 'prof'
  | 'contact'
  | 'scr'
  | 'lnk'
  | 'cod'
  | 'flow'
  | 'pad'
  | 'studio';

export const PINNED_FIRST_VIEW: ViewId = 'dash';
export const NON_REMOVABLE_VIEWS: ViewId[] = ['dash', 'bak', 'prof', 'contact'];

export type DashboardWidgetKey =
  | 'd'
  | 't'
  | 's'
  | 'p'
  | 'syl'
  | 'today'
  | 'rev'
  | 'pap'
  | 'mis'
  | 'tri'
  | 'tim'
  | 'road'
  | 'bak';

export interface TaskItem {
  id: string;
  t: string;
  d: string;
  done: number;
  del?: number;
}

export interface PaperItem {
  id: string;
  p: string;
  t: string;
  y: string;
  s: number;
  m: number;
  del?: number;
}

export interface MistakeItem {
  id: string;
  t: string;
  q: string;
  r: string;
  c: string;
  l: string;
  del?: number;
}

export interface TrickItem {
  id: string;
  t: string;
  g: string;
  l: string;
  x: string;
  del?: number;
}

export interface HabitItem {
  id: string;
  t: string;
  days: Record<string, number>;
  del?: number;
}

export interface FinanceItem {
  id: string;
  k: 'in' | 'ex';
  i: string;
  a: number;
  d: string;
  del?: number;
}

export interface CountdownItem {
  id: string;
  n: string;
  t: string;
  del?: number;
}

export interface ScriptDoc {
  id: string;
  t: string;
  h: string;
  desc?: string;
  m?: number;
  del?: number;
}

export interface LinkItem {
  id: string;
  t: string;
  u: string;
  pin?: number;
  del?: number;
}

export interface CodeSnippet {
  id: string;
  n: string;
  c: string;
  d: string;
  del?: number;
}

export interface CodeDraft {
  n: string;
  c: string;
}

export interface ScratchNote {
  id: string;
  t: string;
  b: string;
  tag?: string;
  u?: number;
  del?: number;
}

export interface SyllabusNode {
  id: string;
  n: string;
  st: number; // 0: නොකළා, 1: කරමින්, 2: ඉවරයි, 3: revise
  kids: SyllabusNode[];
  note?: string;
  link?: string;
  dt?: string;
  rv?: string[];
}

export interface CalBlock {
  id: string;
  s: number;
  e: number;
  a: string;
  b: string;
  c: number;
  m?: number;
  cl?: boolean;
  tk?: string[];
}

export interface WeeklyTaskCard {
  id: string;
  title: string;
  note?: string;
  c: number; // -1 = none, 0..6 = PAL index
  order: number;
  hour?: number; // 0..23 optional time assignment
  span?: number; // 1 or 2 hours
  blockId?: string; // linked CalBlock.id in cal.days[dayKey]
}

export interface CalendarState {
  n: number;
  ws: number;
  wt: number;
  tf: number;
  ha: string;
  hb: string;
  fade: number;
  hu: number;
  m?: string;
  bgi?: string;
  bgc?: string;
  wtView?: 'grid' | 'board';
  days: Record<string, CalBlock[]>;
  boardDays?: Record<string, WeeklyTaskCard[]>;
}

export interface ProfileState {
  name?: string;
  tag?: string;
  year?: string;
  exact?: number;
  bg?: string;
  glow?: string;
  blur?: number;
  dark?: number;
  darkLight?: number;
  lightBright?: number;
  lightGray?: number;
}

export type AlarmToneId = 'bell' | 'chime' | 'beep' | 'pulse' | 'custom' | 'off';

export interface ScheduleState {
  sub: StudyStream;
  exam: string;
  et?: string;
  exP?: string;
  exS?: string;
  exW?: string;
  etP?: string;
  etS?: string;
  etW?: string;
  mode: AppMode;
  theme?: ThemeMode;
  customNavViews?: ViewId[];
  customSubjects?: string[];
  clockTz?: string;
  alarmTone?: AlarmToneId;
  customAlarmAudio?: string;
  customAlarmName?: string;
  tasks: TaskItem[];
  pap: PaperItem[];
  mis: MistakeItem[];
  tri: TrickItem[];
  hab: HabitItem[];
  fin: FinanceItem[];
  cdn: CountdownItem[];
  scr: ScriptDoc[];
  lnk: LinkItem[];
  cod: CodeSnippet[];
  cdr?: CodeDraft;
  scz?: number;
  pad: ScratchNote[];
  study: Record<string, number>;
  syl: Record<string, SyllabusNode[]>;
  road: Record<string, string>;
  cal: CalendarState;
  prof: ProfileState;
  dash: Partial<Record<DashboardWidgetKey, number>>;
  music?: string;
  mmode?: 'all' | 'one' | 'shuf';
  lb?: number;
}

export interface ModeDefinition {
  id: AppMode;
  label: string;
  icon: string;
  taglineDefault: string;
  navViews: ViewId[];
  navOverrides: Partial<Record<ViewId, {icon: string; label: string}>>;
}

export const MODE_REGISTRY: ModeDefinition[] = [
  {
    id: 's',
    label: '📚 For Study Works',
    icon: '📚',
    taglineDefault: 'A/L Study · Physics · Chemistry · ඉලක්කය A',
    navViews: [
      'dash',
      'cal',
      'syl',
      'plan',
      'pap',
      'vault',
      'tim',
      'road',
      'bak',
      'how',
      'prof',
      'contact',
    ],
    navOverrides: {},
  },
  {
    id: 'p',
    label: '🧑‍💼 For Personal Works',
    icon: '🧑‍💼',
    taglineDefault: 'Personal · Focus · Growth',
    navViews: [
      'dash',
      'cal',
      'growth',
      'plan',
      'mis',
      'tri',
      'tim',
      'road',
      'bak',
      'how',
      'prof',
      'contact',
    ],
    navOverrides: {
      growth: {icon: '🌱', label: 'Growth'},
      mis: {icon: '💰', label: 'Money'},
      tri: {icon: '🗒', label: 'Notes'},
    },
  },
  {
    id: 'w',
    label: '💼 For Professionals',
    icon: '💼',
    taglineDefault: 'Professional · Focus · Delivery',
    navViews: [
      'dash',
      'scr',
      'lnk',
      'cod',
      'cal',
      'flow',
      'pad',
      'mis',
      'tim',
      'bak',
      'how',
      'prof',
      'contact',
    ],
    navOverrides: {
      flow: {icon: '🧭', label: 'Project Flow'},
      pad: {icon: '🗒', label: 'Scratchpad'},
      mis: {icon: '💰', label: 'Money'},
    },
  },
];
