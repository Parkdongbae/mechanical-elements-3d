// 「요즘 기계 150」 화면 언어 — 화면 문구(6개 언어 자리) + 번호별 → 공용 순서로 찾는 3D 이름표·수치 사전(계획서 6-5).
// 화면 문구는 한국어와 영어가 있다. 번역이 없는 언어나 번호는 한국어로 보여 주고 「번역 준비 중」을 알린다.
// 사전 파일: src/modern100/i18n/<lang>.json
//   { "common":  { "tags": {한글: 번역}, "notes": {…}, "phrases": {…} },
//     "models":  { "1": { "tags": {…}, "notes": {…}, "phrases"?: {…}, "stages": {한글: 번역}, "controls": {한글: 번역(조작 이름·단추·단위)},
//                          "text": { "title", "where", "principle", "easy", "parts": [], "aka", "why", "ask": [{ "q", "a" }] } }, … } }
// text(제목과 설명)가 있는 번호를 번역이 끝난 것으로 본다.
// 찾는 차례: 그 번호의 사전 → common. 파일이 없거나 비어 있어도 빈 사전으로 동작한다.
// 507 사전(src/mm507/i18n)과 완전히 따로다. 고른 언어만 settings.mmLang 로 507 과 함께 쓴다.

import { MM_LANGS, isMmLang, translateNote, type MmLang, type ModelDict } from '../mm507/lang';
import type { MovementNote } from '../mm507/types';

export { MM_LANGS, isMmLang, translateNote };
export type { MmLang, ModelDict };

// ───────── 분류 ─────────

export interface ModernCat {
  id: string;
  /** 계획서 3절의 번호 범위 */
  from: number;
  to: number;
  /** 150으로 넓히며 더한 둘째 번호 범위(docs/modern150-plan.md 2절) */
  from2: number;
  to2: number;
}

export const MD_TOTAL = 150;

export const MD_CATS: ModernCat[] = [
  { id: 'home', from: 1, to: 11, from2: 101, to2: 106 },
  { id: 'daily', from: 12, to: 19, from2: 107, to2: 112 },
  { id: 'device', from: 20, to: 33, from2: 113, to2: 118 },
  { id: 'car', from: 34, to: 44, from2: 119, to2: 124 },
  { id: 'transit', from: 45, to: 51, from2: 125, to2: 129 },
  { id: 'robot', from: 52, to: 65, from2: 130, to2: 134 },
  { id: 'factory', from: 66, to: 78, from2: 135, to2: 139 },
  { id: 'building', from: 79, to: 90, from2: 140, to2: 144 },
  { id: 'play', from: 91, to: 100, from2: 145, to2: 150 }
];

/** 번호 → 분류 id (목록을 불러오기 전에도 아이콘을 고를 수 있게) */
export function catOfNumber(n: number): string {
  return MD_CATS.find((c) => (n >= c.from && n <= c.to) || (n >= c.from2 && n <= c.to2))?.id ?? 'home';
}

// ───────── 화면 문구 ─────────

export interface MdUiText {
  appTitle: string;
  /** 상세 화면 왼쪽 위의 짧은 제목 — 폰(360px)에서 오른쪽 단추와 겹치지 않게 100px 안쪽으로 */
  navTitle: string;
  sub: (total: number, done3d: number, seen: number) => string;
  all: string;
  catsAria: string;
  placeAria: string;
  placeAll: string;
  placeLife: string;
  placeIndustry: string;
  only3d: string;
  count: (n: number) => string;
  loadingList: string;
  listFail: string;
  emptyList: string;
  levelMid: string;
  levelHigh: string;
  levelMidTitle: string;
  levelHighTitle: string;
  b3d: string;
  wait: string;
  seen: string;
  quality: [string, string, string, string];
  langTitle: string;
  langPending: string;
  // 상세
  toList: string;
  toListAria: string;
  toListTitle: string;
  fold: string;
  unfold: string;
  ctlMore: string;
  tabsAria: string;
  tabEasy: string;
  tabWhere: string;
  tabWhy: string;
  tabAsk: string;
  principle: string;
  aka: string;
  parts: string;
  whereLabel: string;
  showAnswer: string;
  hideAnswer: string;
  answerLabel: string;
  askLabel: (i: number) => string;
  relatedBtn: (n: number, title: string) => string;
  relatedAria: (n: number, title: string) => string;
  loadingDesc: string;
  noModelTitle: string;
  noModelBody: string;
  loadingModel: string;
  modelFail: string;
  stagesAria: string;
  stageTitle: string;
  notesTitle: string;
  prev: string;
  next: string;
  prevN: (n: number) => string;
  nextN: (n: number) => string;
  numLabel: (n: number) => string;
  untitled: (n: number) => string;
  play: string;
  pause: string;
  speed: string;
  speedAria: string;
  labels: string;
  labelsOn: string;
  labelsOff: string;
  arrows: string;
  arrowsOn: string;
  arrowsOff: string;
  resetView: string;
  // 조작 칸
  ctlTitle: string;
  ctlAria: string;
  ctlPresets: string;
  ctlAuto: string;
  ctlAutoTitle: string;
  ctlStateAuto: string;
  ctlStateManual: string;
  ctlTip: string;
  ctlFoldAria: string;
  ctlUnfoldAria: string;
  memoTitle: string;
  cats: Record<string, string>;
  loading: string;
}

const KO: MdUiText = {
  appTitle: '요즘 기계 150',
  navTitle: '요즘 기계 150',
  sub: (total, done3d, seen) => `휴대폰·로봇 청소기·전기차 속 움직임 ${total}가지 — 3D 완성 ${done3d} / ${total} · 본 것 ${seen} / ${total}`,
  all: '전체',
  catsAria: '분류 고르기',
  placeAria: '쓰이는 곳 거르기',
  placeAll: '전체',
  placeLife: '생활',
  placeIndustry: '산업',
  only3d: '3D 완성만',
  count: (n) => `${n}개`,
  loadingList: '목록을 불러오는 중…',
  listFail: '목록을 불러올 수 없어요. 새로고침해 보세요.',
  emptyList: '조건에 맞는 기계가 없어요.',
  levelMid: '중',
  levelHigh: '고',
  levelMidTitle: '중학생 수준',
  levelHighTitle: '고등학생 수준',
  b3d: '3D',
  wait: '준비 중',
  seen: '본 것',
  quality: ['그래픽 품질', '품질: 자동', '품질: 높음', '품질: 낮음'],
  langTitle: '언어',
  langPending: '번역 준비 중 — 한국어로 보여 드려요',
  toList: ' 목록',
  toListAria: '요즘 기계 150 목록으로',
  toListTitle: '요즘 기계 150 목록으로',
  fold: '접기',
  unfold: '펼치기',
  ctlMore: '조작 ▾',
  tabsAria: '설명 보기',
  tabEasy: '쉬운 설명',
  tabWhere: '어디에 있을까',
  tabWhy: '왜 이렇게 만들까',
  tabAsk: '생각해 보기',
  principle: '핵심 원리',
  aka: '다른 이름',
  parts: '핵심 부품',
  whereLabel: '어디에서 볼 수 있나',
  showAnswer: '답 보기',
  hideAnswer: '답 숨기기',
  answerLabel: '답',
  askLabel: (i) => `질문 ${i}`,
  relatedBtn: (n, title) => `507에서 이어 보기 · ${n}번 ${title}`,
  relatedAria: (n, title) => `507 기계 운동 ${n}번 ${title} 보러 가기`,
  loadingDesc: '설명을 불러오는 중…',
  noModelTitle: '3D 모형 준비 중',
  noModelBody: '이 번호는 아직 3D 모형이 없어요. 오른쪽의 설명을 먼저 읽어 보세요.',
  loadingModel: '3D 모형을 불러오는 중…',
  modelFail: '3D 모형을 불러오지 못했어요.',
  stagesAria: '보는 단계',
  stageTitle: '단계',
  notesTitle: '움직임 수치',
  prev: '‹ 이전',
  next: '다음 ›',
  prevN: (n) => `‹ ${n}번`,
  nextN: (n) => `${n}번 ›`,
  numLabel: (n) => `${n}번`,
  untitled: (n) => `${n}번 기계`,
  play: '재생',
  pause: '정지',
  speed: '속도',
  speedAria: '재생 속도(0~3배)',
  labels: '이름표',
  labelsOn: '부품 이름표 숨기기',
  labelsOff: '부품 이름표 보이기',
  arrows: '화살표',
  arrowsOn: '움직임 화살표 숨기기',
  arrowsOff: '움직임 화살표 보이기',
  resetView: '시점 처음으로',
  ctlTitle: '직접 움직여 보기',
  ctlAria: '조작 칸',
  ctlPresets: '빠른 선택',
  ctlAuto: '자동으로 보기',
  ctlAutoTitle: '조작을 끝내고 자동 움직임으로 돌아가기',
  ctlStateAuto: '자동으로 보는 중',
  ctlStateManual: '내가 조작 중',
  ctlTip: '막대나 버튼을 누르면 직접 조종해요',
  ctlFoldAria: '조작 칸 접기',
  ctlUnfoldAria: '조작 칸 펼치기',
  memoTitle: '실제와 다르게 그린 것',
  cats: {
    home: '집·가전',
    daily: '생활용품·문구',
    device: '휴대폰·전자기기',
    car: '전기차·자동차',
    transit: '기차·비행기·배',
    robot: '로봇·드론',
    factory: '공장·건설',
    building: '건물·안전·의료',
    play: '놀이·운동·악기'
  },
  loading: '불러오는 중…'
};

const EN: MdUiText = {
  appTitle: '150 Modern Machines',
  navTitle: 'Machines',
  sub: (total, done3d, seen) => `${total} ways things move in phones, robot vacuums and electric cars — 3D ready ${done3d} / ${total} · Viewed ${seen} / ${total}`,
  all: 'All',
  catsAria: 'Choose a category',
  placeAria: 'Filter by where it is used',
  placeAll: 'All',
  placeLife: 'Everyday',
  placeIndustry: 'Industry',
  only3d: '3D ready only',
  count: (n) => (n === 1 ? '1 machine' : `${n} machines`),
  loadingList: 'Loading the list…',
  listFail: 'The list could not be loaded. Try refreshing the page.',
  emptyList: 'No machines match your choices.',
  levelMid: 'Middle',
  levelHigh: 'High',
  levelMidTitle: 'Middle school level',
  levelHighTitle: 'High school level',
  b3d: '3D',
  wait: 'Coming soon',
  seen: 'Viewed',
  quality: ['Graphics quality', 'Quality: Auto', 'Quality: High', 'Quality: Low'],
  langTitle: 'Language',
  langPending: 'This page is not translated yet — shown in Korean',
  toList: ' List',
  toListAria: 'Back to the 150 Modern Machines list',
  toListTitle: 'Back to the 150 Modern Machines list',
  fold: 'Collapse',
  unfold: 'Expand',
  ctlMore: 'Controls ▾',
  tabsAria: 'Choose an explanation',
  tabEasy: 'Easy explanation',
  tabWhere: 'Where is it?',
  tabWhy: 'Why this design?',
  tabAsk: 'Think about it',
  principle: 'Key idea',
  aka: 'Also called',
  parts: 'Key parts',
  whereLabel: 'Where you can find it',
  showAnswer: 'Show answer',
  hideAnswer: 'Hide answer',
  answerLabel: 'Answer',
  askLabel: (i) => `Question ${i}`,
  relatedBtn: (n, title) => `Related in the 507 · #${n} ${title}`,
  relatedAria: (n, title) => `Go to 507 Mechanical Movements #${n} ${title}`,
  loadingDesc: 'Loading the explanation…',
  noModelTitle: '3D model coming soon',
  noModelBody: 'This machine has no 3D model yet. Read the explanation on the right first.',
  loadingModel: 'Loading the 3D model…',
  modelFail: 'The 3D model could not be loaded.',
  stagesAria: 'Viewing steps',
  stageTitle: 'Step',
  notesTitle: 'Motion values',
  prev: '‹ Previous',
  next: 'Next ›',
  prevN: (n) => `‹ #${n}`,
  nextN: (n) => `#${n} ›`,
  numLabel: (n) => `#${n}`,
  untitled: (n) => `Machine #${n}`,
  play: 'Play',
  pause: 'Pause',
  speed: 'Speed',
  speedAria: 'Playback speed (0–3×)',
  labels: 'Labels',
  labelsOn: 'Hide part labels',
  labelsOff: 'Show part labels',
  arrows: 'Arrows',
  arrowsOn: 'Hide motion arrows',
  arrowsOff: 'Show motion arrows',
  resetView: 'Reset view',
  ctlTitle: 'Try it yourself',
  ctlAria: 'Controls',
  ctlPresets: 'Quick choices',
  ctlAuto: 'Play automatically',
  ctlAutoTitle: 'Stop controlling and return to the automatic motion',
  ctlStateAuto: 'Playing automatically',
  ctlStateManual: 'You are in control',
  ctlTip: 'Use a slider or button to take control',
  ctlFoldAria: 'Collapse the controls',
  ctlUnfoldAria: 'Expand the controls',
  memoTitle: 'How this differs from a real machine',
  cats: {
    home: 'Home & appliances',
    daily: 'Everyday items & stationery',
    device: 'Phones & electronics',
    car: 'Electric & other cars',
    transit: 'Trains, aircraft & ships',
    robot: 'Robots & drones',
    factory: 'Factories & construction',
    building: 'Buildings, safety & medicine',
    play: 'Play, sports & music'
  },
  loading: 'Loading…'
};

/** 화면 문구가 있는 언어 */
const UI: Partial<Record<MmLang, MdUiText>> = { ko: KO, en: EN };

/** 번역이 없는 언어에서 알릴 말(그 언어로 짧게) */
const PENDING: Record<MmLang, string> = {
  ko: KO.langPending,
  en: 'Translation in progress — shown in Korean for now',
  ja: '翻訳準備中 — 今は韓国語で表示します',
  zh: '翻译准备中 — 暂以韩语显示',
  hi: 'अनुवाद तैयार हो रहा है — अभी कोरियाई में दिख रहा है',
  ar: 'الترجمة قيد الإعداد — تُعرض الآن بالكورية'
};

/** 목록에서 아직 번역하지 않은 번호가 남아 있을 때 알릴 말 */
const PENDING_LIST: Partial<Record<MmLang, string>> = {
  en: 'Some pages are not translated yet — they are shown in Korean'
};

/** 이 언어의 화면 문구가 번역되어 있는가 */
export function hasUiTranslation(lang: MmLang): boolean {
  return UI[lang] !== undefined;
}

/** 화면 문구 — 번역이 없는 언어는 한국어 */
export function uiText(lang: MmLang): MdUiText {
  return UI[lang] ?? KO;
}

/**
 * 번역이 없을 때 알릴 말(알릴 것이 없으면 null).
 * missing: 'none' 모두 번역됨 · 'page' 지금 번호가 번역되지 않음 · 'list' 목록에 번역되지 않은 번호가 있음
 */
export function pendingNotice(lang: MmLang, missing: 'none' | 'page' | 'list'): string | null {
  if (lang === 'ko') return null;
  if (!hasUiTranslation(lang)) return PENDING[lang];
  if (missing === 'none') return null;
  return (missing === 'list' ? PENDING_LIST[lang] : undefined) ?? uiText(lang).langPending;
}

// ───────── 사전 ─────────

/** 목록(catalog.json)의 글을 옮긴 것 — 없는 칸은 한국어로 보인다 */
export interface MdText {
  title: string;
  where?: string;
  principle?: string;
  easy?: string;
  parts?: string[];
  aka?: string;
  why?: string;
  ask?: { q: string; a: string }[];
}

export interface MdModelEntry {
  text: MdText | null;
  tags: Record<string, string>;
  notes: Record<string, string>;
  phrases: Record<string, string>;
  stages: Record<string, string>;
  controls: Record<string, string>;
}

export interface MdDict {
  common: { tags: Record<string, string>; notes: Record<string, string>; phrases: Record<string, string> };
  models: Record<string, MdModelEntry>;
}

const EMPTY_DICT: MdDict = { common: { tags: {}, notes: {}, phrases: {} }, models: {} };

const loaders = import.meta.glob<unknown>('./i18n/*.json', { import: 'default' });

function strMap(v: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return out;
  for (const [k, x] of Object.entries(v as Record<string, unknown>)) {
    if (typeof x === 'string' && x.length > 0) out[k] = x;
  }
  return out;
}

function obj(v: unknown): Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
}

/** 제목이 없으면 번역하지 않은 것으로 본다(null) */
function parseText(v: unknown): MdText | null {
  const o = obj(v);
  const s = strMap(o);
  if (!s.title) return null;
  const out: MdText = { title: s.title };
  for (const k of ['where', 'principle', 'easy', 'aka', 'why'] as const) {
    const x = s[k];
    if (x) out[k] = x;
  }
  if (Array.isArray(o.parts)) out.parts = o.parts.filter((x): x is string => typeof x === 'string' && x.length > 0);
  if (Array.isArray(o.ask)) {
    const ask: { q: string; a: string }[] = [];
    for (const raw of o.ask) {
      const { q, a } = strMap(raw);
      if (q && a) ask.push({ q, a });
    }
    out.ask = ask;
  }
  return out;
}

const dictPromises = new Map<MmLang, Promise<MdDict>>();

/** 언어 사전(ko 는 빈 사전) — 없거나 깨지면 빈 사전 */
export function loadMdDict(lang: MmLang): Promise<MdDict> {
  const hit = dictPromises.get(lang);
  if (hit) return hit;
  const load = loaders[`./i18n/${lang}.json`];
  if (lang === 'ko' || !load) {
    const p = Promise.resolve(EMPTY_DICT);
    dictPromises.set(lang, p);
    return p;
  }
  const p = load()
    .then((data): MdDict => {
      const d = obj(data);
      const c = obj(d.common);
      const models: Record<string, MdModelEntry> = {};
      for (const [k, raw] of Object.entries(obj(d.models))) {
        const m = obj(raw);
        models[k] = { text: parseText(m.text), tags: strMap(m.tags), notes: strMap(m.notes), phrases: strMap(m.phrases), stages: strMap(m.stages), controls: strMap(m.controls) };
      }
      return { common: { tags: strMap(c.tags), notes: strMap(c.notes), phrases: strMap(c.phrases) }, models };
    })
    .catch(() => EMPTY_DICT);
  dictPromises.set(lang, p);
  return p;
}

/** 한 번호가 쓰는 사전 — 번호별 → 공용 순서로 합친 것 */
export interface MdModelDict {
  /** retextTags 에 그대로 넘긴다 */
  tags: Record<string, string>;
  /** mm507 translateNote 에 넘기는 모양 */
  note: ModelDict;
  stages: Record<string, string>;
  controls: Record<string, string>;
}

export function modelDict(d: MdDict, n: number): MdModelDict {
  const m = d.models[String(n)];
  const tags = { ...d.common.tags, ...(m?.tags ?? {}) };
  const notes = { ...d.common.notes, ...(m?.notes ?? {}) };
  const phrases = { ...d.common.phrases, ...(m?.phrases ?? {}) };
  // 한 글자 조각은 치환하면 글이 깨지므로 뺀다(507 과 같은 규칙)
  for (const k of Object.keys(phrases)) if (k.trim().length < 2) delete phrases[k];
  const note: ModelDict = {
    tags,
    notes,
    phrases,
    phraseKeys: Object.keys(phrases).sort((a, b) => b.length - a.length),
    titles: {},
    easy: {},
    book: {}
  };
  return { tags, note, stages: m?.stages ?? {}, controls: m?.controls ?? {} };
}

/** 수치 패널 한 줄 번역(번호별 사전 → 공용) */
export function translateNotes(notes: MovementNote[], md: MdModelDict | null): MovementNote[] {
  if (!md) return notes;
  return notes.map((x) => {
    // 한 글자인 「약」은 사전에 둘 수 없어 숫자 앞에서만 ≈ 로 바꾼다. 옮기지 못해 한글이 남으면 원래 값을 쓴다
    const nt = translateNote({ label: x.label, value: x.value.replace(/약 (?=\d)/g, '≈') }, md.note);
    return /[가-힣]/.test(nt.value) ? { label: nt.label, value: x.value } : nt;
  });
}
