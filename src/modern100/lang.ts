// 「요즘 기계 150」 화면 언어 — 화면 문구(6개 언어 자리) + 번호별 → 공용 순서로 찾는 3D 이름표·수치 사전(계획서 6-5).
// 화면 문구는 6개 언어(KO·EN·ZH·JA·HI·AR 표). 번역이 없는 번호는 한국어로 보여 주고 「번역 준비 중」을 알린다.
// 사전 파일: src/modern100/i18n/<lang>.json — 손으로 고치지 않는다. 번역 조각 parts/<lang>/NNN.json 을
//   scripts/modern100/i18n_merge.mjs 가 합쳐 만든다(작업 순서는 docs/modern150-i18n.md).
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
  /** 200으로 넓히며 더한 셋째 번호 범위(glm-PRD.md 4절) */
  from3: number;
  to3: number;
}

export const MD_TOTAL = 200;

export const MD_CATS: ModernCat[] = [
  { id: 'home', from: 1, to: 11, from2: 101, to2: 106, from3: 151, to3: 156 },
  { id: 'daily', from: 12, to: 19, from2: 107, to2: 112, from3: 157, to3: 162 },
  { id: 'device', from: 20, to: 33, from2: 113, to2: 118, from3: 163, to3: 168 },
  { id: 'car', from: 34, to: 44, from2: 119, to2: 124, from3: 169, to3: 174 },
  { id: 'transit', from: 45, to: 51, from2: 125, to2: 129, from3: 175, to3: 179 },
  { id: 'robot', from: 52, to: 65, from2: 130, to2: 134, from3: 180, to3: 184 },
  { id: 'factory', from: 66, to: 78, from2: 135, to2: 139, from3: 185, to3: 189 },
  { id: 'building', from: 79, to: 90, from2: 140, to2: 144, from3: 190, to3: 194 },
  { id: 'play', from: 91, to: 100, from2: 145, to2: 150, from3: 195, to3: 200 }
];

/** 번호 → 분류 id (목록을 불러오기 전에도 아이콘을 고를 수 있게) */
export function catOfNumber(n: number): string {
  return MD_CATS.find((c) => (n >= c.from && n <= c.to) || (n >= c.from2 && n <= c.to2) || (n >= c.from3 && n <= c.to3))?.id ?? 'home';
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
  levelLow: string;
  levelMid: string;
  levelHigh: string;
  levelLowTitle: string;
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
  appTitle: '요즘 기계 200',
  navTitle: '요즘 기계 200',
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
  levelLow: '하',
  levelMid: '중',
  levelHigh: '상',
  levelLowTitle: '쉬움 (난도 하)',
  levelMidTitle: '보통 (난도 중)',
  levelHighTitle: '어려움 (난도 상)',
  b3d: '3D',
  wait: '준비 중',
  seen: '본 것',
  quality: ['그래픽 품질', '품질: 자동', '품질: 높음', '품질: 낮음'],
  langTitle: '언어',
  langPending: '번역 준비 중 — 한국어로 보여 드려요',
  toList: ' 목록',
  toListAria: '요즘 기계 200 목록으로',
  toListTitle: '요즘 기계 200 목록으로',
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
  appTitle: '200 Modern Machines',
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
  levelLow: 'Easy',
  levelMid: 'Medium',
  levelHigh: 'Hard',
  levelLowTitle: 'Easy',
  levelMidTitle: 'Medium difficulty',
  levelHighTitle: 'Hard',
  b3d: '3D',
  wait: 'Coming soon',
  seen: 'Viewed',
  quality: ['Graphics quality', 'Quality: Auto', 'Quality: High', 'Quality: Low'],
  langTitle: 'Language',
  langPending: 'This page is not translated yet — shown in Korean',
  toList: ' List',
  toListAria: 'Back to the 200 Modern Machines list',
  toListTitle: 'Back to the 200 Modern Machines list',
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

const ZH: MdUiText = {
  appTitle: '现代机器 200',
  navTitle: '现代机器',
  sub: (total, done3d, seen) => `手机、扫地机器人、电动车里的 ${total} 种运动 — 3D 完成 ${done3d} / ${total} · 已看 ${seen} / ${total}`,
  all: '全部',
  catsAria: '选择分类',
  placeAria: '按用途筛选',
  placeAll: '全部',
  placeLife: '生活',
  placeIndustry: '工业',
  only3d: '只看 3D 完成',
  count: (n) => `${n} 台`,
  loadingList: '正在加载列表…',
  listFail: '无法加载列表，请刷新页面。',
  emptyList: '没有符合条件的机器。',
  levelLow: '易',
  levelMid: '中',
  levelHigh: '难',
  levelLowTitle: '简单',
  levelMidTitle: '中等难度',
  levelHighTitle: '较难',
  b3d: '3D',
  wait: '准备中',
  seen: '已看',
  quality: ['画质', '画质：自动', '画质：高', '画质：低'],
  langTitle: '语言',
  langPending: '本页尚未翻译 — 以韩语显示',
  toList: ' 列表',
  toListAria: '返回现代机器 200 列表',
  toListTitle: '返回现代机器 200 列表',
  fold: '收起',
  unfold: '展开',
  ctlMore: '操作 ▾',
  tabsAria: '选择说明',
  tabEasy: '简单说明',
  tabWhere: '在哪里',
  tabWhy: '为什么这样做',
  tabAsk: '想一想',
  principle: '核心原理',
  aka: '别名',
  parts: '主要部件',
  whereLabel: '在哪里能看到',
  showAnswer: '看答案',
  hideAnswer: '隐藏答案',
  answerLabel: '答案',
  askLabel: (i) => `问题 ${i}`,
  relatedBtn: (n, title) => `在 507 中继续看 · ${n} 号 ${title}`,
  relatedAria: (n, title) => `去看 507 机械运动 ${n} 号 ${title}`,
  loadingDesc: '正在加载说明…',
  noModelTitle: '3D 模型准备中',
  noModelBody: '这台机器还没有 3D 模型。请先读右边的说明。',
  loadingModel: '正在加载 3D 模型…',
  modelFail: '无法加载 3D 模型。',
  stagesAria: '观看步骤',
  stageTitle: '步骤',
  notesTitle: '运动数据',
  prev: '‹ 上一个',
  next: '下一个 ›',
  prevN: (n) => `‹ ${n} 号`,
  nextN: (n) => `${n} 号 ›`,
  numLabel: (n) => `${n} 号`,
  untitled: (n) => `${n} 号机器`,
  play: '播放',
  pause: '暂停',
  speed: '速度',
  speedAria: '播放速度（0～3 倍）',
  labels: '标签',
  labelsOn: '隐藏部件标签',
  labelsOff: '显示部件标签',
  arrows: '箭头',
  arrowsOn: '隐藏运动箭头',
  arrowsOff: '显示运动箭头',
  resetView: '恢复视角',
  ctlTitle: '自己动手试试',
  ctlAria: '操作区',
  ctlPresets: '快速选择',
  ctlAuto: '自动播放',
  ctlAutoTitle: '结束操作，回到自动运动',
  ctlStateAuto: '正在自动播放',
  ctlStateManual: '正在由你操作',
  ctlTip: '拖动滑块或按按钮就能自己控制',
  ctlFoldAria: '收起操作区',
  ctlUnfoldAria: '展开操作区',
  memoTitle: '与实物不同的地方',
  cats: {
    home: '家居·家电',
    daily: '生活用品·文具',
    device: '手机·电子产品',
    car: '电动车·汽车',
    transit: '火车·飞机·船',
    robot: '机器人·无人机',
    factory: '工厂·建筑工地',
    building: '建筑·安全·医疗',
    play: '游戏·运动·乐器'
  },
  loading: '正在加载…'
};

const JA: MdUiText = {
  appTitle: 'いまの機械 200',
  navTitle: 'いまの機械',
  sub: (total, done3d, seen) => `スマホ・ロボット掃除機・電気自動車の中の動き ${total} 種 — 3D 完成 ${done3d} / ${total} · 見た ${seen} / ${total}`,
  all: 'すべて',
  catsAria: '分類を選ぶ',
  placeAria: '使われる場所でしぼる',
  placeAll: 'すべて',
  placeLife: '生活',
  placeIndustry: '産業',
  only3d: '3D 完成のみ',
  count: (n) => `${n} 件`,
  loadingList: '一覧を読み込み中…',
  listFail: '一覧を読み込めません。ページを再読み込みしてください。',
  emptyList: '条件に合う機械がありません。',
  levelLow: '易',
  levelMid: '中',
  levelHigh: '難',
  levelLowTitle: 'やさしい',
  levelMidTitle: 'ふつう',
  levelHighTitle: 'むずかしい',
  b3d: '3D',
  wait: '準備中',
  seen: '見た',
  quality: ['画質', '画質：自動', '画質：高', '画質：低'],
  langTitle: '言語',
  langPending: 'このページは翻訳準備中 — 韓国語で表示します',
  toList: ' 一覧',
  toListAria: 'いまの機械 200 の一覧へ',
  toListTitle: 'いまの機械 200 の一覧へ',
  fold: 'たたむ',
  unfold: 'ひらく',
  ctlMore: '操作 ▾',
  tabsAria: '説明を選ぶ',
  tabEasy: 'やさしい説明',
  tabWhere: 'どこにある？',
  tabWhy: 'なぜこの形？',
  tabAsk: '考えてみよう',
  principle: 'しくみの要点',
  aka: '別の名前',
  parts: 'おもな部品',
  whereLabel: 'どこで見られる？',
  showAnswer: '答えを見る',
  hideAnswer: '答えをかくす',
  answerLabel: '答え',
  askLabel: (i) => `問い ${i}`,
  relatedBtn: (n, title) => `507 で続きを見る · ${n} 番 ${title}`,
  relatedAria: (n, title) => `507 機械運動 ${n} 番 ${title} を見に行く`,
  loadingDesc: '説明を読み込み中…',
  noModelTitle: '3D モデル準備中',
  noModelBody: 'この番号にはまだ 3D モデルがありません。先に右の説明を読んでみてください。',
  loadingModel: '3D モデルを読み込み中…',
  modelFail: '3D モデルを読み込めませんでした。',
  stagesAria: '見る段階',
  stageTitle: '段階',
  notesTitle: '動きの数値',
  prev: '‹ 前へ',
  next: '次へ ›',
  prevN: (n) => `‹ ${n} 番`,
  nextN: (n) => `${n} 番 ›`,
  numLabel: (n) => `${n} 番`,
  untitled: (n) => `${n} 番の機械`,
  play: '再生',
  pause: '停止',
  speed: '速さ',
  speedAria: '再生の速さ（0～3 倍）',
  labels: '名札',
  labelsOn: '部品の名札をかくす',
  labelsOff: '部品の名札を見せる',
  arrows: '矢印',
  arrowsOn: '動きの矢印をかくす',
  arrowsOff: '動きの矢印を見せる',
  resetView: '視点を最初に',
  ctlTitle: '自分で動かしてみよう',
  ctlAria: '操作パネル',
  ctlPresets: 'すぐ選ぶ',
  ctlAuto: '自動で見る',
  ctlAutoTitle: '操作をやめて自動の動きにもどる',
  ctlStateAuto: '自動で再生中',
  ctlStateManual: '自分で操作中',
  ctlTip: 'スライダーやボタンを押すと自分で動かせます',
  ctlFoldAria: '操作パネルをたたむ',
  ctlUnfoldAria: '操作パネルをひらく',
  memoTitle: '実物と変えてかいたところ',
  cats: {
    home: '家・家電',
    daily: '日用品・文房具',
    device: 'スマホ・電子機器',
    car: '電気自動車・自動車',
    transit: '鉄道・飛行機・船',
    robot: 'ロボット・ドローン',
    factory: '工場・建設',
    building: '建物・安全・医療',
    play: '遊び・運動・楽器'
  },
  loading: '読み込み中…'
};

const HI: MdUiText = {
  appTitle: '200 आधुनिक मशीनें',
  navTitle: 'मशीनें',
  sub: (total, done3d, seen) => `फ़ोन, रोबोट वैक्यूम और इलेक्ट्रिक कार में चलने के ${total} तरीके — 3D तैयार ${done3d} / ${total} · देखे ${seen} / ${total}`,
  all: 'सभी',
  catsAria: 'श्रेणी चुनें',
  placeAria: 'कहाँ इस्तेमाल होती है, उससे छाँटें',
  placeAll: 'सभी',
  placeLife: 'रोज़मर्रा',
  placeIndustry: 'उद्योग',
  only3d: 'केवल 3D तैयार',
  count: (n) => `${n} मशीनें`,
  loadingList: 'सूची लोड हो रही है…',
  listFail: 'सूची लोड नहीं हो सकी। पेज रीफ़्रेश करके देखें।',
  emptyList: 'आपकी पसंद से मेल खाती कोई मशीन नहीं है।',
  levelLow: 'आसान',
  levelMid: 'मध्यम',
  levelHigh: 'कठिन',
  levelLowTitle: 'आसान',
  levelMidTitle: 'मध्यम कठिनाई',
  levelHighTitle: 'कठिन',
  b3d: '3D',
  wait: 'जल्द आ रहा है',
  seen: 'देखे',
  quality: ['ग्राफ़िक्स गुणवत्ता', 'गुणवत्ता: अपने-आप', 'गुणवत्ता: ऊँची', 'गुणवत्ता: कम'],
  langTitle: 'भाषा',
  langPending: 'यह पेज अभी अनुवादित नहीं है — कोरियाई में दिख रहा है',
  toList: ' सूची',
  toListAria: '200 आधुनिक मशीनों की सूची पर लौटें',
  toListTitle: '200 आधुनिक मशीनों की सूची पर लौटें',
  fold: 'छोटा करें',
  unfold: 'खोलें',
  ctlMore: 'नियंत्रण ▾',
  tabsAria: 'व्याख्या चुनें',
  tabEasy: 'आसान व्याख्या',
  tabWhere: 'यह कहाँ है?',
  tabWhy: 'ऐसा क्यों बनाया?',
  tabAsk: 'सोचकर देखें',
  principle: 'मुख्य विचार',
  aka: 'दूसरा नाम',
  parts: 'मुख्य पुर्ज़े',
  whereLabel: 'यह कहाँ मिलती है',
  showAnswer: 'उत्तर देखें',
  hideAnswer: 'उत्तर छिपाएँ',
  answerLabel: 'उत्तर',
  askLabel: (i) => `प्रश्न ${i}`,
  relatedBtn: (n, title) => `507 में आगे देखें · #${n} ${title}`,
  relatedAria: (n, title) => `507 यांत्रिक गतियाँ #${n} ${title} देखने जाएँ`,
  loadingDesc: 'व्याख्या लोड हो रही है…',
  noModelTitle: '3D मॉडल जल्द आ रहा है',
  noModelBody: 'इस मशीन का 3D मॉडल अभी नहीं है। पहले दाईं ओर की व्याख्या पढ़ें।',
  loadingModel: '3D मॉडल लोड हो रहा है…',
  modelFail: '3D मॉडल लोड नहीं हो सका।',
  stagesAria: 'देखने के चरण',
  stageTitle: 'चरण',
  notesTitle: 'गति के आँकड़े',
  prev: '‹ पिछला',
  next: 'अगला ›',
  prevN: (n) => `‹ #${n}`,
  nextN: (n) => `#${n} ›`,
  numLabel: (n) => `#${n}`,
  untitled: (n) => `मशीन #${n}`,
  play: 'चलाएँ',
  pause: 'रोकें',
  speed: 'गति',
  speedAria: 'चलाने की गति (0–3 गुना)',
  labels: 'नाम',
  labelsOn: 'पुर्ज़ों के नाम छिपाएँ',
  labelsOff: 'पुर्ज़ों के नाम दिखाएँ',
  arrows: 'तीर',
  arrowsOn: 'गति के तीर छिपाएँ',
  arrowsOff: 'गति के तीर दिखाएँ',
  resetView: 'दृश्य फिर से',
  ctlTitle: 'ख़ुद चलाकर देखें',
  ctlAria: 'नियंत्रण',
  ctlPresets: 'झटपट चुनें',
  ctlAuto: 'अपने-आप चलाएँ',
  ctlAutoTitle: 'नियंत्रण छोड़कर अपने-आप चलने वाली गति पर लौटें',
  ctlStateAuto: 'अपने-आप चल रहा है',
  ctlStateManual: 'आप चला रहे हैं',
  ctlTip: 'स्लाइडर या बटन दबाकर ख़ुद चलाएँ',
  ctlFoldAria: 'नियंत्रण छोटा करें',
  ctlUnfoldAria: 'नियंत्रण खोलें',
  memoTitle: 'असली मशीन से क्या अलग है',
  cats: {
    home: 'घर और उपकरण',
    daily: 'रोज़ की चीज़ें और स्टेशनरी',
    device: 'फ़ोन और इलेक्ट्रॉनिक्स',
    car: 'इलेक्ट्रिक कार और गाड़ियाँ',
    transit: 'रेल, विमान और जहाज़',
    robot: 'रोबोट और ड्रोन',
    factory: 'कारख़ाने और निर्माण',
    building: 'इमारतें, सुरक्षा और चिकित्सा',
    play: 'खेल, व्यायाम और वाद्य'
  },
  loading: 'लोड हो रहा है…'
};

const AR: MdUiText = {
  appTitle: '200 آلة حديثة',
  navTitle: 'الآلات',
  // 「12 / 150」은 왼쪽→오른쪽 묶음(U+2066…U+2069)으로 감싸 오른쪽→왼쪽 글 속에서 「150 / 12」로 뒤집히지 않게
  sub: (total, done3d, seen) => `${total} طريقة للحركة في الهواتف والمكانس الروبوتية والسيارات الكهربائية — 3D جاهز ⁦${done3d} / ${total}⁩ · شوهد ⁦${seen} / ${total}⁩`,
  all: 'الكل',
  catsAria: 'اختر فئة',
  placeAria: 'التصفية حسب مكان الاستخدام',
  placeAll: 'الكل',
  placeLife: 'الحياة اليومية',
  placeIndustry: 'الصناعة',
  only3d: '3D الجاهز فقط',
  count: (n) => `${n} آلة`,
  loadingList: 'جارٍ تحميل القائمة…',
  listFail: 'تعذّر تحميل القائمة. حاول تحديث الصفحة.',
  emptyList: 'لا توجد آلات تطابق اختيارك.',
  levelLow: 'سهل',
  levelMid: 'متوسط',
  levelHigh: 'صعب',
  levelLowTitle: 'سهل',
  levelMidTitle: 'متوسط الصعوبة',
  levelHighTitle: 'صعب',
  b3d: '3D',
  wait: 'قريبًا',
  seen: 'شوهد',
  quality: ['جودة الرسوم', 'الجودة: تلقائي', 'الجودة: عالية', 'الجودة: منخفضة'],
  langTitle: 'اللغة',
  langPending: 'هذه الصفحة لم تُترجم بعد — تُعرض بالكورية',
  toList: ' القائمة',
  toListAria: 'العودة إلى قائمة 200 آلة حديثة',
  toListTitle: 'العودة إلى قائمة 200 آلة حديثة',
  fold: 'طي',
  unfold: 'توسيع',
  ctlMore: 'التحكم ▾',
  tabsAria: 'اختر شرحًا',
  tabEasy: 'شرح سهل',
  tabWhere: 'أين توجد؟',
  tabWhy: 'لماذا صُممت هكذا؟',
  tabAsk: 'فكّر في الأمر',
  principle: 'الفكرة الأساسية',
  aka: 'اسم آخر',
  parts: 'الأجزاء الرئيسية',
  whereLabel: 'أين يمكن أن تجدها',
  showAnswer: 'أظهر الإجابة',
  hideAnswer: 'أخفِ الإجابة',
  answerLabel: 'الإجابة',
  askLabel: (i) => `سؤال ${i}`,
  relatedBtn: (n, title) => `تابع في 507 · رقم ${n} ${title}`,
  relatedAria: (n, title) => `اذهب إلى 507 حركة ميكانيكية رقم ${n} ${title}`,
  loadingDesc: 'جارٍ تحميل الشرح…',
  noModelTitle: 'النموذج ثلاثي الأبعاد قريبًا',
  noModelBody: 'لا يوجد نموذج ثلاثي الأبعاد لهذه الآلة بعد. اقرأ الشرح أولًا.',
  loadingModel: 'جارٍ تحميل النموذج ثلاثي الأبعاد…',
  modelFail: 'تعذّر تحميل النموذج ثلاثي الأبعاد.',
  stagesAria: 'خطوات العرض',
  stageTitle: 'خطوة',
  notesTitle: 'قيم الحركة',
  // ‹ › 는 오른쪽에서 왼쪽 글에서 저절로 뒤집혀 보이므로 영어와 같은 차례로 적는다(507 과 같음)
  prev: '‹ السابق',
  next: 'التالي ›',
  prevN: (n) => `‹ رقم ${n}`,
  nextN: (n) => `رقم ${n} ›`,
  numLabel: (n) => `رقم ${n}`,
  untitled: (n) => `الآلة رقم ${n}`,
  play: 'تشغيل',
  pause: 'إيقاف',
  speed: 'السرعة',
  speedAria: 'سرعة التشغيل (0–3 أضعاف)',
  labels: 'الأسماء',
  labelsOn: 'إخفاء أسماء الأجزاء',
  labelsOff: 'إظهار أسماء الأجزاء',
  arrows: 'الأسهم',
  arrowsOn: 'إخفاء أسهم الحركة',
  arrowsOff: 'إظهار أسهم الحركة',
  resetView: 'إعادة العرض',
  ctlTitle: 'جرّبها بنفسك',
  ctlAria: 'لوحة التحكم',
  ctlPresets: 'اختيارات سريعة',
  ctlAuto: 'تشغيل تلقائي',
  ctlAutoTitle: 'إنهاء التحكم والعودة إلى الحركة التلقائية',
  ctlStateAuto: 'يعمل تلقائيًا',
  ctlStateManual: 'أنت تتحكم الآن',
  ctlTip: 'حرّك المنزلق أو اضغط زرًا لتتحكم بنفسك',
  ctlFoldAria: 'طي لوحة التحكم',
  ctlUnfoldAria: 'توسيع لوحة التحكم',
  memoTitle: 'ما رُسم بشكل مختلف عن الحقيقة',
  cats: {
    home: 'المنزل والأجهزة',
    daily: 'أدوات يومية وقرطاسية',
    device: 'الهواتف والإلكترونيات',
    car: 'السيارات الكهربائية وغيرها',
    transit: 'القطارات والطائرات والسفن',
    robot: 'الروبوتات والطائرات المسيّرة',
    factory: 'المصانع والبناء',
    building: 'المباني والسلامة والطب',
    play: 'اللعب والرياضة والموسيقى'
  },
  loading: 'جارٍ التحميل…'
};

/** 화면 문구가 있는 언어 */
const UI: Partial<Record<MmLang, MdUiText>> = { ko: KO, en: EN, zh: ZH, ja: JA, hi: HI, ar: AR };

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
  en: 'Some pages are not translated yet — they are shown in Korean',
  zh: '部分页面尚未翻译 — 以韩语显示',
  ja: '翻訳がまだのページは韓国語で表示します',
  hi: 'कुछ पेज अभी अनुवादित नहीं हैं — वे कोरियाई में दिखते हैं',
  ar: 'بعض الصفحات لم تُترجم بعد — تُعرض بالكورية'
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
  /** 숫자 바로 뒤에서만 바꾸는 한 글자 단위 */
  units: Record<string, string>;
}

export function modelDict(d: MdDict, n: number): MdModelDict {
  const m = d.models[String(n)];
  const tags = { ...d.common.tags, ...(m?.tags ?? {}) };
  const notes = { ...d.common.notes, ...(m?.notes ?? {}) };
  const phrases = { ...d.common.phrases, ...(m?.phrases ?? {}) };
  // 한 글자 조각은 아무 데서나 바꾸면 글이 깨지므로 숫자 바로 뒤의 단위('1.7배'·'0개')로만 쓴다
  const units: Record<string, string> = {};
  for (const k of Object.keys(phrases)) {
    if (k.trim().length >= 2) continue;
    if (/^[가-힣]$/.test(k.trim()) && phrases[k]) units[k.trim()] = phrases[k]!;
    delete phrases[k];
  }
  const note: ModelDict = {
    tags,
    notes,
    phrases,
    phraseKeys: Object.keys(phrases).sort((a, b) => b.length - a.length),
    titles: {},
    easy: {},
    book: {}
  };
  return { tags, note, units, stages: m?.stages ?? {}, controls: m?.controls ?? {} };
}

/** 수치 패널 한 줄 번역(번호별 사전 → 공용) */
export function translateNotes(notes: MovementNote[], md: MdModelDict | null): MovementNote[] {
  if (!md) return notes;
  return notes.map((x) => {
    // 한 글자인 「약」은 사전에 둘 수 없어 숫자 앞에서만 ≈ 로 바꾼다. 옮기지 못해 한글이 남으면 원래 값을 쓴다
    let nt = translateNote({ label: x.label, value: x.value.replace(/약 (?=\d)/g, '≈') }, md.note);
    if (/[가-힣]/.test(nt.value) && Object.keys(md.units).length) {
      // 긴 조각부터 바꾼 뒤, 숫자 바로 뒤에 남은 한 글자 단위를 바꾼다(translateValue 와 같은 차례·다듬기)
      let v = x.value.replace(/약 (?=\d)/g, '≈');
      for (const k of md.note.phraseKeys) if (v.includes(k)) v = v.split(k).join(` ${md.note.phrases[k] ?? k} `);
      // 값 전체가 한 글자('켬'·'끔')면 그대로 바꾼다
      if (md.units[v.trim()]) v = md.units[v.trim()]!;
      for (const [u, t] of Object.entries(md.units)) v = v.replace(new RegExp(`(\\d)${u}(?![가-힣])`, 'g'), `$1 ${t} `).replace(new RegExp(`(?<![가-힣])${u}(?= \\d)`, 'g'), t); // 숫자 뒤 단위, 숫자 앞 한 글자 이름(「위 100」)
      v = v.replace(/\s+/g, ' ').replace(/\s+([,.:;)%·])/g, '$1').replace(/\(\s+/g, '(').trim();
      nt = { label: nt.label, value: v };
    }
    if (/[가-힣]/.test(nt.value)) return { label: nt.label, value: x.value };
    // 조각을 바꿀 때 앞뒤에 둔 빈칸이 숫자와 °·℃ 사이, ≈ 와 숫자 사이에 남지 않게(「12° 돎」 → 「12° turned」, 「by ≈ 54」 → 「by ≈54」)
    return nt.value === x.value ? nt : { label: nt.label, value: nt.value.replace(/(\d) +(?=[°℃])/g, '$1').replace(/≈ +(?=\d)/g, '≈') };
  });
}
