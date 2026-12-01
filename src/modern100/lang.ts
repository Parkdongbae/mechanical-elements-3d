// 「요즘 기계 100」 화면 언어 — 화면 문구(6개 언어 자리) + 번호별 → 공용 순서로 찾는 3D 이름표·수치 사전(계획서 6-5).
// 지금은 한국어만 만들어져 있다. 번역이 없는 언어를 고르면 한국어로 보여 주고 「번역 준비 중」을 알린다.
// 사전 파일: src/modern100/i18n/<lang>.json
//   { "common":  { "tags": {한글: 번역}, "notes": {…}, "phrases": {…} },
//     "models":  { "1": { "tags": {…}, "notes": {…}, "phrases"?: {…}, "stages": {한글: 번역}, "controls": {한글: 번역} }, … } }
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
}

export const MD_TOTAL = 100;

export const MD_CATS: ModernCat[] = [
  { id: 'home', from: 1, to: 11 },
  { id: 'daily', from: 12, to: 19 },
  { id: 'device', from: 20, to: 33 },
  { id: 'car', from: 34, to: 44 },
  { id: 'transit', from: 45, to: 51 },
  { id: 'robot', from: 52, to: 65 },
  { id: 'factory', from: 66, to: 78 },
  { id: 'building', from: 79, to: 90 },
  { id: 'play', from: 91, to: 100 }
];

/** 번호 → 분류 id (목록을 불러오기 전에도 아이콘을 고를 수 있게) */
export function catOfNumber(n: number): string {
  return MD_CATS.find((c) => n >= c.from && n <= c.to)?.id ?? 'home';
}

// ───────── 화면 문구 ─────────

export interface MdUiText {
  appTitle: string;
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
  appTitle: '요즘 기계 100',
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
  toListAria: '요즘 기계 100 목록으로',
  toListTitle: '요즘 기계 100 목록으로',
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

/** 번역이 없는 언어에서 알릴 말(그 언어로 짧게) */
const PENDING: Record<MmLang, string> = {
  ko: KO.langPending,
  en: 'Translation in progress — shown in Korean for now',
  ja: '翻訳準備中 — 今は韓国語で表示します',
  zh: '翻译准备中 — 暂以韩语显示',
  hi: 'अनुवाद तैयार हो रहा है — अभी कोरियाई में दिख रहा है',
  ar: 'الترجمة قيد الإعداد — تُعرض الآن بالكورية'
};

/** 이 언어의 화면 문구가 번역되어 있는가(지금은 한국어만) */
export function hasUiTranslation(lang: MmLang): boolean {
  return lang === 'ko';
}

/** 화면 문구 — 번역이 없는 언어는 한국어 */
export function uiText(_lang: MmLang): MdUiText {
  return KO;
}

/** 번역이 없는 언어일 때 알릴 말(번역이 있으면 null) */
export function pendingNotice(lang: MmLang): string | null {
  return hasUiTranslation(lang) ? null : PENDING[lang];
}

// ───────── 사전 ─────────

export interface MdModelEntry {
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
        models[k] = { tags: strMap(m.tags), notes: strMap(m.notes), phrases: strMap(m.phrases), stages: strMap(m.stages), controls: strMap(m.controls) };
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
  return md ? notes.map((x) => translateNote(x, md.note)) : notes;
}
