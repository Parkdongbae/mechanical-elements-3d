// 「요즘 기계 100」 갤러리 — 목록(#/md)·상세(#/md/<n>) (계획서 5-2·5-3·5-4)
// 507 갤러리(src/mm507/Gallery.ts)와 같은 자리·같은 모양. 다른 점: 판화 대신 단계 버튼, 조작 칸, 어디에/왜/생각해 보기 탭.

import { Box3, Vector3 } from 'three';
import type { AppMode, ModeContext } from '../modes/types';
import type { CameraView } from '../scene/SceneSetup';
import { el, button, readJson, writeJson } from '../modes/dom';
import { disposeObject } from '../models/factory';
import { hasModel, listModels, loadModel } from './registry';
import type { ModernModel, ModernControl, ModernStage } from './types';
import { createLabelsToggle } from '../labs/common/labels';
import { retextTags, setArrowsVisible, setTagsVisible, tagWidth } from '../mm507/kit/misc';
import { TagLeaders } from '../mm507/leaders';
import { loadDict } from '../mm507/lang';
import { guessQuality, saveSettings } from '../state/settings';
import { ICON } from '../ui/icons';
import { catIcon } from './icons';
import { SOUND_ICON, SOUND_TEXT, mdSoundOn, setMdSoundOn } from './sound';
import {
  MD_CATS,
  MD_TOTAL,
  MM_LANGS,
  catOfNumber,
  isMmLang,
  loadMdDict,
  modelDict,
  pendingNotice,
  translateNotes,
  uiText,
  type MdDict,
  type MdModelDict,
  type MdUiText,
  type MmLang
} from './lang';

const SEEN_KEY = 'mech3d-md100-seen-v1';
/** tag() 이름표의 기본 높이(mm507 kit 과 같은 값) */
const TAG_H = 0.34;
/** 이름표가 이 높이(px)보다 작게 보이면 키운다. 겹치지 않게 TAG_SCALE_MAX 배까지만 */
const TAG_MIN_PX = 16;
const TAG_SCALE_MAX = 1.6;
const DEFAULT_VIEW: CameraView = { pos: [0, 2.1, 6.2], target: [0, 1.75, 0] };
const CIRCLED = ['①', '②', '③', '④', '⑤'];
/** 로봇 청소기(조작 id vl·vr)의 막대 색 — 왼쪽 파랑, 오른쪽 주황 */
const CTL_COLORS: Record<string, string> = { vl: '#2f7fd8', vr: '#f08c1e' };

const pad3 = (n: number): string => String(n).padStart(3, '0');
const thumbUrl = (n: number): string => `/modern100/thumb/${pad3(n)}.webp`;
/** 폰 크기 화면(CSS 의 820px 미만 하단 시트 배치와 같은 기준) */
const isNarrow = (): boolean => typeof matchMedia === 'function' && matchMedia('(max-width: 819px)').matches;

interface AskItem {
  q: string;
  a: string;
}

interface CatalogEntry {
  n: number;
  title: string;
  cat: string;
  where: string;
  principle: string;
  easy: string;
  parts: string[];
  motion: string;
  level: string;
  difficulty: string;
  place: string;
  related: number[];
  /** 아래 셋은 아직 1번에만 있다 — 없어도 되는 칸 */
  aka?: string;
  why?: string;
  ask?: AskItem[];
}

const str = (v: unknown): string => (typeof v === 'string' ? v : '');

function parseCatalog(data: unknown): CatalogEntry[] {
  if (!Array.isArray(data)) throw new Error('modern100 catalog: 배열이 아님');
  const out: CatalogEntry[] = [];
  for (const raw of data) {
    if (typeof raw !== 'object' || raw === null) continue;
    const e = raw as Record<string, unknown>;
    if (typeof e.n !== 'number' || typeof e.title !== 'string' || typeof e.cat !== 'string') continue;
    const item: CatalogEntry = {
      n: e.n,
      title: e.title,
      cat: e.cat,
      where: str(e.where),
      principle: str(e.principle),
      easy: str(e.easy),
      parts: Array.isArray(e.parts) ? e.parts.filter((x): x is string => typeof x === 'string') : [],
      motion: str(e.motion),
      level: str(e.level),
      difficulty: str(e.difficulty),
      place: str(e.place),
      related: Array.isArray(e.related) ? e.related.filter((x): x is number => typeof x === 'number') : []
    };
    if (str(e.aka).trim()) item.aka = str(e.aka);
    if (str(e.why).trim()) item.why = str(e.why);
    if (Array.isArray(e.ask)) {
      const ask: AskItem[] = [];
      for (const a of e.ask) {
        if (typeof a !== 'object' || a === null) continue;
        const o = a as Record<string, unknown>;
        if (str(o.q).trim() && str(o.a).trim()) ask.push({ q: str(o.q), a: str(o.a) });
      }
      if (ask.length) item.ask = ask;
    }
    out.push(item);
  }
  return out;
}

let catalogCache: CatalogEntry[] | null = null;

function fetchCatalog(): Promise<CatalogEntry[]> {
  if (catalogCache) return Promise.resolve(catalogCache);
  return fetch('/modern100/catalog.json')
    .then((res) => {
      if (!res.ok) throw new Error(`modern100 catalog: ${res.status}`);
      return res.json() as Promise<unknown>;
    })
    .then((data) => {
      const list = parseCatalog(data).sort((a, b) => a.n - b.n);
      catalogCache = list;
      return list;
    });
}

/** 507 제목(「507에서 이어 보기」 단추에 쓴다) — 못 받아도 번호만으로 동작 */
let mm507Titles: Map<number, { title: string; titleEn?: string }> | null = null;
function fetchMm507Titles(): Promise<Map<number, { title: string; titleEn?: string }>> {
  if (mm507Titles) return Promise.resolve(mm507Titles);
  return fetch('/mm507/catalog.json')
    .then((res) => (res.ok ? (res.json() as Promise<unknown>) : []))
    .then((data) => {
      const m = new Map<number, { title: string; titleEn?: string }>();
      if (Array.isArray(data)) {
        for (const raw of data) {
          const e = raw as Record<string, unknown>;
          if (typeof e.n === 'number' && typeof e.title === 'string') {
            m.set(e.n, typeof e.titleEn === 'string' && e.titleEn ? { title: e.title, titleEn: e.titleEn } : { title: e.title });
          }
        }
      }
      mm507Titles = m;
      return m;
    })
    .catch(() => new Map<number, { title: string; titleEn?: string }>());
}

function loadSeen(): Set<number> {
  const v = readJson<unknown>(SEEN_KEY, []);
  const out = new Set<number>();
  if (Array.isArray(v)) {
    for (const x of v) if (typeof x === 'number' && x >= 1 && x <= MD_TOTAL) out.add(x);
  }
  return out;
}

/** 홈 화면 표시용: 지금까지 본 번호 수 */
export function mdSeenCount(): number {
  return loadSeen().size;
}

/** 「본 것」 기록을 모두 지운다(설정의 모든 진행도 초기화) */
export function clearMdSeen(): void {
  writeJson(SEEN_KEY, []);
}

type TabId = 'easy' | 'where' | 'why' | 'ask';
type PlaceFilter = 'all' | '생활' | '산업';

export class ModernGallery implements AppMode {
  private ctx: ModeContext | null = null;
  private epoch = 0;
  private wrap: HTMLElement | null = null;
  private kind: 'list' | 'detail' = 'list';
  private cur = 1;
  // 목록에서 고르던 것 — enter 에서 지우지 않는다(목록으로 돌아오면 되살린다)
  private cat = 'all';
  private place: PlaceFilter = 'all';
  private only3d = false;
  private listScroll = 0;
  private tab: TabId = 'easy';
  private playing = true;
  private speed = 1;
  private stage = 0;
  private seen = new Set<number>();
  private shownAnswers = new Set<string>();
  private model: ModernModel | null = null;
  private catalog: CatalogEntry[] = [];
  private ctlVals: Record<string, number> = {};

  private dict: MdDict | null = null;
  private dictLang: MmLang = 'ko';
  private mdict: MdModelDict | null = null;

  private gridEl: HTMLElement | null = null;
  private countEl: HTMLElement | null = null;
  private tabsEl: HTMLElement | null = null;
  private tabBody: HTMLElement | null = null;
  private relatedEl: HTMLElement | null = null;
  private notesEl: HTMLElement | null = null;
  private stageBar: HTMLElement | null = null;
  private ctlPanel: HTMLElement | null = null;
  private playBtn: HTMLButtonElement | null = null;
  private speedOut: HTMLElement | null = null;
  private soundBtn: HTMLButtonElement | null = null;
  private labelsToggle: { button: HTMLButtonElement; sync(): void; dispose(): void } | null = null;
  private observers: ResizeObserver[] = [];
  private leaders: TagLeaders | null = null;
  private notesKey = '';
  private noteTimer = 0;
  private ctlSync: (() => void) | null = null;
  /** 사용자가 시점을 돌린 뒤에는 거리를 바꾸지 않고 화면 밀기(setViewOffset)만 다시 한다 */
  private userMoved = false;
  private fitKey = '';
  /** 지금 단계 구도에서 세계 길이 1 이 차지하는 화면 픽셀(relayout 이 정함, 0 = 아직 모름) */
  private pxPerUnit = 0;
  private readonly tmpScale = new Vector3();
  private fitTimer = 0;
  private savedDist: { min: number; max: number } | null = null;
  private memoOpen = false;
  private memoEl: HTMLDetailsElement | null = null;
  private memoKey = '';
  private ctlOpen = true;

  // 카메라가 followPoint 를 따라가는 상태
  private fprev: [number, number, number] | null = null;
  private fpend: [number, number, number] = [0, 0, 0];
  private fpendT = 0;
  private tw: { t: number; from: Vector3; fromT: Vector3; to: [number, number, number]; toT: [number, number, number] } | null = null;

  private onUserStart = (): void => {
    this.userMoved = true;
    this.tw = null; // 사용자가 잡으면 단계 이동 애니메이션은 끝내고 따라가기만 계속한다
  };

  /**
   * 구도(pos·target, followPoint 가 원점일 때의 것)로 간다. followPoint 가 있으면 그 점을 더한 자리로,
   * 이동 중에도 점을 따라가는 직접 만든 이동을 쓴다(flyTo 는 도착 자리가 고정이라 점이 움직이면 어긋난다).
   */
  private goTo(pos: [number, number, number], target: [number, number, number], immediate: boolean): void {
    const ctx = this.ctx;
    if (!ctx) return;
    this.tw = null;
    this.fpendT = 0;
    const p = this.model?.followPoint?.() ?? null;
    if (!p) {
      this.fprev = null;
      ctx.sceneMgr.flyTo({ pos, target }, immediate);
      return;
    }
    this.fprev = [p[0], p[1], p[2]];
    const sp: [number, number, number] = [pos[0] + p[0], pos[1] + p[1], pos[2] + p[2]];
    const st: [number, number, number] = [target[0] + p[0], target[1] + p[1], target[2] + p[2]];
    const cam = ctx.sceneMgr.camera;
    const ct = ctx.sceneMgr.controls.target;
    // 진행 중인 flyTo 를 끊는다(지금 자리에 즉시 이동)
    ctx.sceneMgr.flyTo({ pos: [cam.position.x, cam.position.y, cam.position.z], target: [ct.x, ct.y, ct.z] }, true);
    if (immediate) {
      ctx.sceneMgr.flyTo({ pos: sp, target: st }, true);
      return;
    }
    this.tw = { t: 0, from: cam.position.clone(), fromT: ct.clone(), to: pos, toT: target };
  }

  /** 매 프레임: 점이 움직인 만큼 카메라와 보는 점을 똑같이 옮긴다(방향·거리는 그대로) */
  private followStep(dt: number): void {
    const m = this.model;
    const ctx = this.ctx;
    if (!m || !ctx) return;
    const p = m.followPoint?.() ?? null;
    if (!p) {
      this.fprev = null;
      this.tw = null;
      this.fpendT = 0;
      return;
    }
    const cam = ctx.sceneMgr.camera;
    const ct = ctx.sceneMgr.controls.target;
    const tw = this.tw;
    if (tw) {
      tw.t += dt;
      const k = Math.min(1, tw.t / 0.9);
      const e = 1 - Math.pow(1 - k, 3);
      cam.position.set(
        tw.from.x + (tw.to[0] + p[0] - tw.from.x) * e,
        tw.from.y + (tw.to[1] + p[1] - tw.from.y) * e,
        tw.from.z + (tw.to[2] + p[2] - tw.from.z) * e
      );
      ct.set(
        tw.fromT.x + (tw.toT[0] + p[0] - tw.fromT.x) * e,
        tw.fromT.y + (tw.toT[1] + p[1] - tw.fromT.y) * e,
        tw.fromT.z + (tw.toT[2] + p[2] - tw.fromT.z) * e
      );
      if (!this.fprev) this.fprev = [p[0], p[1], p[2]];
      else {
        this.fprev[0] = p[0];
        this.fprev[1] = p[1];
        this.fprev[2] = p[2];
      }
      if (k >= 1) this.tw = null;
      return;
    }
    if (!this.fprev) {
      this.fprev = [p[0], p[1], p[2]];
      return;
    }
    let dx = p[0] - this.fprev[0];
    let dy = p[1] - this.fprev[1];
    let dz = p[2] - this.fprev[2];
    this.fprev[0] = p[0];
    this.fprev[1] = p[1];
    this.fprev[2] = p[2];
    // 한 번에 0.3 넘게 움직이면(조작 시작, 바닥 끝에서 가운데로) 약 0.4초에 걸쳐 부드럽게 따라간다
    if (Math.hypot(dx, dy, dz) > 0.3) {
      this.fpend[0] += dx;
      this.fpend[1] += dy;
      this.fpend[2] += dz;
      this.fpendT = 0.4;
      dx = dy = dz = 0;
    }
    if (this.fpendT > 0) {
      const f = Math.min(dt, this.fpendT) / this.fpendT;
      const sx = this.fpend[0] * f;
      const sy = this.fpend[1] * f;
      const sz = this.fpend[2] * f;
      this.fpend[0] -= sx;
      this.fpend[1] -= sy;
      this.fpend[2] -= sz;
      this.fpendT -= dt;
      if (this.fpendT <= 0) {
        this.fpend[0] = this.fpend[1] = this.fpend[2] = 0;
        this.fpendT = 0;
      }
      dx += sx;
      dy += sy;
      dz += sz;
    }
    if (dx === 0 && dy === 0 && dz === 0) return;
    cam.position.x += dx;
    cam.position.y += dy;
    cam.position.z += dz;
    ct.x += dx;
    ct.y += dy;
    ct.z += dz;
  }

  private onKey = (e: KeyboardEvent): void => {
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'BUTTON' || t.tagName === 'SELECT')) return;
    if (this.kind !== 'detail') return;
    if (e.key === 'ArrowRight') this.step(1);
    else if (e.key === 'ArrowLeft') this.step(-1);
    else if (e.key === ' ') this.togglePlay();
    else return;
    e.preventDefault();
  };

  enter(ctx: ModeContext): void {
    this.ctx = ctx;
    this.seen = loadSeen();
    this.playing = true;
    this.speed = 1;
    this.stage = 0;
    this.tab = 'easy';
    this.noteTimer = 0;
    this.notesKey = '';
    this.shownAnswers = new Set();
    this.ctlVals = {};

    const p = ctx.param;
    const n = p && /^\d+$/.test(p) ? Number(p) : 0;
    if (n >= 1 && n <= MD_TOTAL) {
      this.kind = 'detail';
      this.cur = n;
      this.markSeen(n);
    } else this.kind = 'list';

    // 상세 화면은 레이어 1을 켜 둔다(회전 화살표가 항상 보이게). 이름표는 setTagsVisible 이 따로 끈다
    ctx.sceneMgr.setLabelsVisible(this.kind === 'detail' ? true : ctx.settings.showLabels);

    this.buildView();
    window.addEventListener('keydown', this.onKey);
    // 3D 자리 맞추기: 시점 직접 돌림 감지, 거리 제한 풀기(물러난 구도가 잘리지 않게. 나갈 때 되돌린다)
    this.userMoved = false;
    this.fitKey = '';
    const cm = ctx.sceneMgr.controls;
    this.savedDist = { min: cm.minDistance, max: cm.maxDistance };
    cm.minDistance = 0.4;
    cm.maxDistance = 40;
    cm.addEventListener('start', this.onUserStart);
    // 개발 서버 검사용: 지금 단계·이름표 글자·지시선
    if (import.meta.env.DEV) {
      (window as unknown as Record<string, unknown>).__md100 = () => {
        const g = this.model?.group;
        if (!g) return null;
        const tags: { text: string; visible: boolean }[] = [];
        g.traverse((o) => {
          if (o.userData.mmTag === true) {
            let vis = true;
            for (let q: typeof o | null = o; q; q = q.parent) if (!q.visible) vis = false;
            tags.push({ text: String(o.userData.mmTagShown ?? o.userData.mmTagText), visible: vis });
          }
        });
        // 3D 자리 맞추기 확인용: 빈 자리와, 보이는 메시의 화면 투영 상자(전시대 포함/제외)
        const cam = this.ctx?.sceneMgr.camera;
        const boxes = { all: new Box3(), noStand: new Box3() };
        g.updateMatrixWorld(true);
        g.traverse((o) => {
          const mesh = o as unknown as { isMesh?: boolean; geometry?: { boundingBox: Box3 | null; computeBoundingBox(): void } };
          if (!mesh.isMesh || !mesh.geometry) return;
          for (let q: typeof o | null = o; q; q = q.parent) if (!q.visible) return;
          if (o.userData.mmTag === true || o.userData.mmLeader === true || o.layers.mask === 2) return;
          if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
          const bb = mesh.geometry.boundingBox?.clone();
          if (!bb) return;
          bb.applyMatrix4(o.matrixWorld);
          boxes.all.union(bb);
          let stand = false;
          for (let q: typeof o | null = o; q; q = q.parent) if (q.userData.mmStandPart === true) stand = true;
          if (!stand) boxes.noStand.union(bb);
        });
        const project = (b: Box3): { x0: number; y0: number; x1: number; y1: number } | null => {
          if (!cam || b.isEmpty()) return null;
          const W = window.innerWidth;
          const H = window.innerHeight;
          let x0 = 1e9;
          let y0 = 1e9;
          let x1 = -1e9;
          let y1 = -1e9;
          for (let i = 0; i < 8; i++) {
            const p = new Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).project(cam);
            const sx = ((p.x + 1) / 2) * W;
            const sy = ((1 - p.y) / 2) * H;
            x0 = Math.min(x0, sx);
            x1 = Math.max(x1, sx);
            y0 = Math.min(y0, sy);
            y1 = Math.max(y1, sy);
          }
          return { x0: Math.round(x0), y0: Math.round(y0), x1: Math.round(x1), y1: Math.round(y1) };
        };
        return {
          cur: this.cur,
          stage: this.stage,
          tags,
          leaders: this.leaders?.describe() ?? null,
          free: this.freeRect(),
          cam: cam ? { pos: cam.position.toArray(), target: this.ctx?.sceneMgr.controls.target.toArray(), follow: this.model?.followPoint?.() ?? null, tw: this.tw !== null } : null,
          projAll: project(boxes.all),
          projNoStand: project(boxes.noStand)
        };
      };
    }
  }

  private get lang(): MmLang {
    const v = this.ctx?.settings.mmLang;
    return isMmLang(v) ? v : 'ko';
  }

  private get t(): MdUiText {
    return uiText(this.lang);
  }

  /** 지금 kind 의 화면을 새로 만든다(모델이 있으면 다시 불러오지 않고 쓴다) */
  private buildView(): void {
    const ep = ++this.epoch;
    const lang = this.lang;
    const modeName = document.querySelector<HTMLElement>('#mode-name');
    if (modeName) modeName.textContent = this.kind === 'detail' ? this.t.navTitle : this.t.appTitle;
    const go = (): void => {
      if (ep !== this.epoch) return;
      this.mdict = this.dict && lang !== 'ko' ? modelDict(this.dict, this.cur) : null;
      if (this.kind === 'list') this.buildList(ep);
      else this.buildDetail(ep);
    };
    if (lang === 'ko') {
      this.dict = null;
      this.dictLang = 'ko';
      go();
    } else if (this.dict && this.dictLang === lang) go();
    else
      void loadMdDict(lang).then((d) => {
        this.dict = d;
        this.dictLang = lang;
        go();
      });
  }

  /** 언어 바꾸기 — 설정 저장 후 화면 문구·3D 이름표를 다시 그린다(번호·단계·모델은 그대로) */
  private setLang(lang: MmLang): void {
    const ctx = this.ctx;
    if (!ctx || lang === this.lang) return;
    ctx.settings.mmLang = lang;
    saveSettings(ctx.settings);
    this.saveScroll();
    this.teardownDom();
    this.notesKey = '';
    this.buildView();
  }

  private langButton(): HTMLSelectElement {
    const b = el('select', 'md-btn md-lang');
    b.dataset.md = 'lang-toggle';
    for (const x of MM_LANGS) {
      const o = el('option', '', `${x.short} ${x.label}`);
      o.value = x.id;
      o.lang = x.id;
      if (x.id === this.lang) o.selected = true;
      b.append(o);
    }
    b.title = this.t.langTitle;
    b.setAttribute('aria-label', this.t.langTitle);
    b.addEventListener('change', () => {
      if (isMmLang(b.value)) this.setLang(b.value);
    });
    return b;
  }

  /** 번역이 없는 언어나 번호일 때만 나오는 짧은 알림 */
  private langNote(): HTMLElement | null {
    const models = this.dict?.models ?? {};
    let missing: 'none' | 'page' | 'list' = 'none';
    if (this.kind === 'detail') {
      if (!models[String(this.cur)]?.text) missing = 'page';
    } else if (Object.values(models).filter((m) => m.text).length < MD_TOTAL) missing = 'list';
    const msg = pendingNotice(this.lang, missing);
    if (!msg) return null;
    const p = el('p', 'md-langnote', msg);
    p.setAttribute('role', 'status');
    p.lang = this.lang;
    return p;
  }

  private qualityButton(): HTMLSelectElement {
    const ctx = this.ctx;
    const [title, auto, high, low] = this.t.quality;
    const b = el('select', 'md-btn md-lang md-quality');
    for (const [id, label] of [['auto', auto], ['high', high], ['low', low]] as const) {
      const o = el('option', '', label);
      o.value = id;
      if (id === (ctx?.settings.quality ?? 'auto')) o.selected = true;
      b.append(o);
    }
    b.title = title;
    b.setAttribute('aria-label', title);
    b.addEventListener('change', () => {
      if (!ctx) return;
      const v = b.value === 'high' || b.value === 'low' ? b.value : 'auto';
      ctx.settings.quality = v;
      saveSettings(ctx.settings);
      const wanted = v === 'auto' ? guessQuality() : v;
      ctx.sceneMgr.adaptive = v === 'auto';
      if (ctx.sceneMgr.getQuality() !== wanted) ctx.sceneMgr.setQuality(wanted);
    });
    return b;
  }

  private titleOf(entry: CatalogEntry | null, n: number): string {
    return entry?.title ?? this.t.untitled(n);
  }

  /** 고른 언어의 제목·설명으로 바꾼 항목(번역이 없는 칸은 한국어 그대로) */
  private local(e: CatalogEntry): CatalogEntry {
    const x = this.dict?.models[String(e.n)]?.text;
    return x ? { ...e, ...x } : e;
  }

  private curEntry(): CatalogEntry | null {
    const e = this.catalog.find((x) => x.n === this.cur);
    return e ? this.local(e) : null;
  }

  /**
   * 이름표·화살표·단계를 모델에 입힌다. 모델의 setStage 가 이름표·화살표를 단계별로 숨기므로
   * 먼저 모두 켜고 → setStage 로 단계 모양을 되살리고 → 사용자가 끈 것만 끈다.
   */
  private applyDisplay(): void {
    const ctx = this.ctx;
    const m = this.model;
    if (!ctx || !m) return;
    const { showLabels, showArrows } = ctx.settings;
    this.recordTags(); // 글자를 바꾸면 크기가 처음 값으로 돌아가므로 먼저 기억한다
    setTagsVisible(m.group, true);
    setArrowsVisible(m.group, true);
    m.setStage(this.stage);
    if (!showLabels) setTagsVisible(m.group, false);
    if (!showArrows) setArrowsVisible(m.group, false);
    retextTags(m.group, this.mdict?.tags ?? null);
    this.scaleTags();
  }

  /** 모델이 정한 이름표 배율을 처음 한 번 기억한다(userData.mdTagK) */
  private recordTags(): void {
    this.model?.group.traverse((o) => {
      if (o.userData.mmTag === true && typeof o.userData.mdTagK !== 'number') o.userData.mdTagK = o.scale.y / TAG_H;
    });
  }

  /** 이름표 크기 = 모델이 정한 배율. 화면에서 너무 작게 보이는 것만 키운다 */
  private scaleTags(): void {
    this.recordTags();
    this.model?.group.traverse((o) => {
      if (o.userData.mmTag !== true) return;
      const shown = String(o.userData.mmTagShown ?? o.userData.mmTagText ?? '');
      const k0 = Number(o.userData.mdTagK);
      // 모델이 이름표를 줄인 묶음에 넣었으면 그 배율까지 곱한 크기로 본다
      const ps = o.parent ? o.parent.getWorldScale(this.tmpScale).y : 1;
      const px = TAG_H * k0 * ps * this.pxPerUnit;
      const k = k0 * (px > 0 ? Math.min(TAG_SCALE_MAX, Math.max(1, TAG_MIN_PX / px)) : 1);
      o.scale.x = tagWidth(shown) * k;
      o.scale.y = TAG_H * k;
    });
  }

  private paintArrows(b: HTMLButtonElement, on: boolean): void {
    b.setAttribute('aria-pressed', String(on));
    b.title = on ? this.t.arrowsOn : this.t.arrowsOff;
  }

  /** 화면(DOM)만 치운다 — 모델·씬은 그대로 */
  private teardownDom(): void {
    this.labelsToggle?.dispose();
    this.labelsToggle = null;
    for (const o of this.observers) o.disconnect();
    this.observers = [];
    this.wrap?.remove();
    this.wrap = null;
    this.gridEl = null;
    this.countEl = null;
    this.tabsEl = null;
    this.tabBody = null;
    this.relatedEl = null;
    this.notesEl = null;
    this.stageBar = null;
    this.ctlPanel = null;
    this.playBtn = null;
    this.speedOut = null;
    this.soundBtn = null;
    this.ctlSync = null;
    this.memoEl = null;
    this.memoKey = '';
  }

  exit(): void {
    this.epoch++;
    window.removeEventListener('keydown', this.onKey);
    const ctx = this.ctx;
    this.saveScroll();
    if (ctx) {
      const cm = ctx.sceneMgr.controls;
      cm.removeEventListener('start', this.onUserStart);
      if (this.savedDist) {
        cm.minDistance = this.savedDist.min;
        cm.maxDistance = this.savedDist.max;
      }
      ctx.sceneMgr.camera.clearViewOffset();
      ctx.sceneMgr.setLabelsVisible(ctx.settings.showLabels);
    }
    this.savedDist = null;
    this.tw = null;
    this.fprev = null;
    this.fpendT = 0;
    if (ctx && this.model) {
      ctx.sceneMgr.remove(this.model.group);
      disposeObject(this.model.group);
      this.model.dispose?.();
    }
    this.leaders?.dispose();
    this.leaders = null;
    this.model = null;
    this.teardownDom();
    this.ctx = null;
  }

  update(dt: number): void {
    const m = this.model;
    if (this.kind === 'detail' && m && this.playing) m.update(dt, this.speed);
    if (this.kind === 'detail' && m) this.followStep(dt);
    if (this.kind === 'detail' && m && this.ctx) {
      if (!this.leaders) {
        this.leaders = new TagLeaders(m.group);
        this.leaders.setVisible(this.ctx.settings.showLabels);
      } else this.leaders.update();
    }
    this.fitTimer += dt;
    if (this.fitTimer > 0.1) {
      this.fitTimer = 0;
      this.relayout(false);
    }
    this.noteTimer += dt;
    if (this.noteTimer > 0.25) {
      this.noteTimer = 0;
      this.refreshNotes();
      this.ctlSync?.();
    }
  }

  // ───────── 공통 ─────────

  private markSeen(n: number): void {
    if (!this.seen.has(n)) {
      this.seen.add(n);
      writeJson(SEEN_KEY, [...this.seen].sort((a, b) => a - b));
    }
  }

  private saveScroll(): void {
    if (this.kind === 'list' && this.gridEl) this.listScroll = this.gridEl.scrollTop;
  }

  private go(n: number): void {
    this.saveScroll();
    this.ctx?.navigate?.(`md/${n}`);
  }

  private step(d: number): void {
    const n = Math.min(MD_TOTAL, Math.max(1, this.cur + d));
    if (n !== this.cur) this.go(n);
  }

  private stageView(): CameraView {
    const m = this.model;
    return m?.stages[this.stage]?.view ?? m?.view ?? DEFAULT_VIEW;
  }

  /** 「시점 처음으로」·단계 바꾸기·처음 불러오기 — 맞춘 구도로 간다 */
  private flyDefault(immediate = false): void {
    this.userMoved = false;
    this.relayout(true, immediate);
  }

  /** 3D 가 보이는 빈 자리(단계 버튼·설명 창·조작 칸·아래 줄이 가리지 않는 네모, 화면 px). 없으면 null */
  private freeRect(): { x0: number; y0: number; x1: number; y1: number } | null {
    const wrap = this.wrap;
    if (!wrap || this.kind !== 'detail') return null;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const rect = (sel: string): DOMRect | null => {
      const e = wrap.querySelector<HTMLElement>(sel);
      if (!e || e.hidden) return null;
      const r = e.getBoundingClientRect();
      return r.width > 0 && r.height > 0 ? r : null;
    };
    const side = rect('.md-side');
    const bar = rect('.md-stagebar');
    const cp = rect('.md-controls');
    const ctl = rect('.md-ctl');
    let x0 = 0;
    let x1 = w;
    let y0 = isNarrow() ? 64 : 76;
    let y1 = h;
    if (bar) y0 = Math.max(y0, bar.bottom);
    if (isNarrow()) {
      if (side) y1 = Math.min(y1, side.top);
      if (cp) y1 = Math.min(y1, cp.top);
    } else {
      if (side) x1 = Math.min(x1, side.left);
      if (cp) y1 = Math.min(y1, cp.top);
      if (ctl) y1 = Math.min(y1, ctl.top);
    }
    const pad = 8;
    x0 += pad;
    x1 -= pad;
    y0 += pad;
    y1 -= pad;
    // 너무 좁아지면 최소 크기를 보장한다
    if (y1 - y0 < 120) y1 = y0 + 120;
    if (x1 - x0 < 120) x1 = x0 + 120;
    return { x0, y0, x1, y1 };
  }

  /**
   * 카메라가 보는 점이 빈 자리의 가운데에 오게 화면을 밀고(setViewOffset), 단계 view 를 빈 자리에 맞춰 물러난다.
   * 단계 view 는 4:3 화면(세로 시야 40°)에 꽉 차게 정한 구도 — 빈 자리가 더 작거나 길쭉하면 그만큼만 물러난다.
   * refly=false 이고 사용자가 시점을 돌렸으면 화면 밀기만 다시 한다.
   */
  private relayout(refly: boolean, immediate = false): void {
    const ctx = this.ctx;
    if (!ctx || !this.model) return;
    const r = this.freeRect();
    if (!r) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const key = [w, h, Math.round(r.x0), Math.round(r.y0), Math.round(r.x1), Math.round(r.y1), this.stage].join(',');
    if (!refly && key === this.fitKey) return;
    const changed = key !== this.fitKey;
    this.fitKey = key;
    const cam = ctx.sceneMgr.camera;
    const cx = (r.x0 + r.x1) / 2;
    const cy = (r.y0 + r.y1) / 2;
    cam.setViewOffset(w, h, w / 2 - cx, h / 2 - cy, w, h);
    const v = this.stageView();
    const rw = r.x1 - r.x0;
    const rh = r.y1 - r.y0;
    const fitH = Math.min(rh, (rw * 3) / 4);
    const tanA = Math.tan((cam.fov * Math.PI) / 360);
    // 1.06 = 테두리 여유(구도 가장자리의 이름표·바닥 모서리가 빈 자리 밖으로 삐져나오지 않게)
    const k = Math.min(6, Math.max(0.3, (1.06 * Math.tan((20 * Math.PI) / 180) * h) / (tanA * fitH)));
    this.pxPerUnit = h / (2 * tanA * k * Math.hypot(v.pos[0] - v.target[0], v.pos[1] - v.target[1], v.pos[2] - v.target[2]));
    this.scaleTags();
    if (!(refly || (changed && !this.userMoved))) return;
    if (this.userMoved && !refly) return;
    const pos: [number, number, number] = [
      v.target[0] + (v.pos[0] - v.target[0]) * k,
      v.target[1] + (v.pos[1] - v.target[1]) * k,
      v.target[2] + (v.pos[2] - v.target[2]) * k
    ];
    this.goTo(pos, v.target, immediate);
  }

  private catLabel(cat: string): string {
    return this.t.cats[cat] ?? cat;
  }

  // ───────── 목록 ─────────

  private buildList(ep: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const wrap = el('div', 'md-wrap is-list');
    this.wrap = wrap;
    const t = this.t;
    wrap.lang = this.lang;
    wrap.dir = this.lang === 'ar' ? 'rtl' : 'ltr';

    const top = el('header', 'md-top');
    const ht = el('div', 'md-top-t');
    ht.append(el('h2', 'md-title', t.appTitle), el('p', 'md-sub', t.sub(MD_TOTAL, listModels().length, this.seen.size)));
    const note = this.langNote();
    if (note) ht.append(note);
    const headBtns = el('div', 'md-top-btns');
    headBtns.append(this.langButton(), this.qualityButton());
    top.append(ht, headBtns);

    const filters = el('div', 'md-filters');
    const chips = el('div', 'md-chips');
    chips.setAttribute('role', 'group');
    chips.setAttribute('aria-label', t.catsAria);
    const catList = [{ id: 'all', label: t.all }, ...MD_CATS.map((c) => ({ id: c.id, label: this.catLabel(c.id) }))];
    for (const c of catList) {
      const b = button(`md-chip${c.id === this.cat ? ' is-on' : ''}`, c.label, () => {
        this.cat = c.id;
        chips.querySelectorAll('.md-chip').forEach((x) => {
          const on = x === b;
          x.classList.toggle('is-on', on);
          x.setAttribute('aria-pressed', String(on));
        });
        this.renderTiles();
      });
      b.dataset.cat = c.id;
      b.setAttribute('aria-pressed', String(c.id === this.cat));
      chips.append(b);
    }

    const opts = el('div', 'md-opts');
    const seg = el('div', 'md-seg');
    seg.setAttribute('role', 'group');
    seg.setAttribute('aria-label', t.placeAria);
    const placeList: { id: PlaceFilter; label: string }[] = [
      { id: 'all', label: t.placeAll },
      { id: '생활', label: t.placeLife },
      { id: '산업', label: t.placeIndustry }
    ];
    for (const p of placeList) {
      const b = button(`md-seg-b${p.id === this.place ? ' is-on' : ''}`, p.label, () => {
        this.place = p.id;
        seg.querySelectorAll('.md-seg-b').forEach((x) => {
          const on = x === b;
          x.classList.toggle('is-on', on);
          x.setAttribute('aria-pressed', String(on));
        });
        this.renderTiles();
      });
      b.dataset.place = p.id;
      b.setAttribute('aria-pressed', String(p.id === this.place));
      seg.append(b);
    }
    const only = button(`md-chip md-only3d${this.only3d ? ' is-on' : ''}`, t.only3d, () => {
      this.only3d = !this.only3d;
      only.classList.toggle('is-on', this.only3d);
      only.setAttribute('aria-pressed', String(this.only3d));
      this.renderTiles();
    });
    only.setAttribute('aria-pressed', String(this.only3d));
    this.countEl = el('span', 'md-count');
    this.countEl.setAttribute('aria-live', 'polite');
    opts.append(seg, only, this.countEl);
    filters.append(chips, opts);

    this.gridEl = el('div', 'md-grid');
    this.gridEl.append(el('p', 'md-loading', t.loadingList));

    wrap.append(top, filters, this.gridEl);
    ctx.root.append(wrap);

    void fetchCatalog()
      .then((list) => {
        if (ep !== this.epoch) return;
        this.catalog = list;
        this.renderTiles();
        // 돌아왔을 때 보던 자리
        if (this.gridEl) this.gridEl.scrollTop = this.listScroll;
      })
      .catch(() => {
        if (ep === this.epoch) this.gridEl?.replaceChildren(el('p', 'md-loading', t.listFail));
      });
  }

  private iconBox(cat: string, cls: string): HTMLElement {
    const box = el('span', cls);
    box.dataset.cat = cat;
    box.innerHTML = catIcon(cat); // 코드 안의 고정 SVG 만 넣는다
    return box;
  }

  private renderTiles(): void {
    const grid = this.gridEl;
    if (!grid || this.catalog.length === 0) return;
    const t = this.t;
    const list = this.catalog.filter(
      (e) => (this.cat === 'all' || e.cat === this.cat) && (this.place === 'all' || e.place === this.place) && (!this.only3d || hasModel(e.n))
    );
    if (this.countEl) this.countEl.textContent = t.count(list.length);
    grid.replaceChildren();
    if (list.length === 0) {
      grid.append(el('p', 'md-loading', t.emptyList));
      return;
    }
    for (const e of list) {
      const has3d = hasModel(e.n);
      const tile = el('button', 'md-tile');
      tile.type = 'button';
      tile.dataset.n = String(e.n);
      if (this.seen.has(e.n)) tile.classList.add('is-seen');
      if (!has3d) tile.classList.add('is-wait');
      const media = el('span', 'md-tile-media');
      media.append(this.iconBox(e.cat, 'md-tile-ico'));
      if (has3d) {
        // 그림 파일은 3D 모델이 있는 번호만 요청한다. 없으면 그 그림만 지워 아이콘이 남게 한다
        const img = el('img', 'md-tile-img');
        img.src = thumbUrl(e.n);
        img.alt = '';
        img.loading = 'lazy';
        img.draggable = false;
        img.addEventListener('error', () => img.remove());
        media.append(img);
      }
      const loc = this.local(e);
      const body = el('span', 'md-tile-body');
      body.append(el('span', 'md-tile-n', String(e.n)), el('span', 'md-tile-name', this.titleOf(loc, e.n)));
      const where = el('span', 'md-tile-where', loc.where);
      const foot = el('span', 'md-tile-foot');
      const lv = e.difficulty === '상' ? 'high' : e.difficulty === '하' ? 'low' : 'mid';
      const lvb = el('span', `md-lv md-lv-${lv}`, lv === 'high' ? t.levelHigh : lv === 'low' ? t.levelLow : t.levelMid);
      lvb.title = lv === 'high' ? t.levelHighTitle : lv === 'low' ? t.levelLowTitle : t.levelMidTitle;
      lvb.setAttribute('aria-label', lvb.title);
      foot.append(lvb);
      foot.append(has3d ? el('span', 'md-b3d', t.b3d) : el('span', 'md-wait', t.wait));
      if (this.seen.has(e.n)) foot.append(el('span', 'md-seen', `✓ ${t.seen}`));
      tile.append(media, body, where, foot);
      tile.addEventListener('click', () => this.go(e.n));
      grid.append(tile);
    }
  }

  // ───────── 상세 ─────────

  private buildDetail(ep: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = this.t;
    const wrap = el('div', 'md-wrap is-detail');
    this.wrap = wrap;
    wrap.lang = this.lang;
    wrap.dir = this.lang === 'ar' ? 'rtl' : 'ltr';
    const entry = this.curEntry();
    const has3d = hasModel(this.cur);
    if (!has3d) wrap.classList.add('is-no3d');

    // 위쪽 줄: 단계 버튼 + 조작 막대(좁은 화면에서는 세로로 쌓인다)
    const topstack = el('div', 'md-topstack');
    this.stageBar = el('nav', 'md-stagebar');
    this.stageBar.setAttribute('aria-label', t.stagesAria);
    this.stageBar.hidden = true;
    topstack.append(this.stageBar);

    // 3D 가 없거나 불러오는 중일 때 3D 자리를 채우는 안내
    const ph = el('div', 'md-ph');
    ph.setAttribute('role', 'status');
    ph.append(
      this.iconBox(entry?.cat ?? catOfNumber(this.cur), 'md-ph-ico'),
      el('strong', 'md-ph-t', has3d ? t.loadingModel : t.noModelTitle),
      el('p', 'md-ph-p', has3d ? '' : t.noModelBody)
    );
    if (has3d) ph.classList.add('is-loading');

    const side = el('aside', 'md-side');
    const narrow = isNarrow();
    side.dataset.open = narrow ? 'false' : 'true';
    wrap.dataset.sheet = side.dataset.open;

    const headEl = el('header', 'md-sheet-head');
    const ht = el('div', 'md-sheet-t');
    this.fillHead(ht, entry);
    const fold = button('md-fold', narrow ? t.unfold : t.fold, () => {
      const open = side.dataset.open === 'true';
      side.dataset.open = open ? 'false' : 'true';
      wrap.dataset.sheet = side.dataset.open;
      fold.textContent = open ? t.unfold : t.fold;
      fold.setAttribute('aria-expanded', String(!open));
    });
    fold.setAttribute('aria-expanded', String(!narrow));
    const toList = button('md-tolist', '☰', () => {
      this.ctx?.navigate?.('md');
    });
    toList.append(el('span', 'md-tolist-t', t.toList));
    toList.dataset.md = 'to-list';
    toList.setAttribute('aria-label', t.toListAria);
    toList.title = t.toListTitle;
    const lang = this.langButton();
    lang.classList.add('md-lang-sm');
    headEl.append(ht, lang, toList, fold);
    side.append(headEl);
    const note = this.langNote();
    if (note) side.append(note);

    this.tabsEl = el('div', 'md-tabs');
    this.tabsEl.setAttribute('role', 'tablist');
    this.tabsEl.setAttribute('aria-label', t.tabsAria);
    this.tabBody = el('div', 'md-tabbody');
    this.tabBody.setAttribute('role', 'tabpanel');
    this.relatedEl = el('div', 'md-related');
    this.notesEl = el('div', 'md-notes');
    this.syncTabs();

    const nav = el('div', 'md-nav');
    const prev = button('md-btn', this.cur <= 1 ? t.prev : t.prevN(this.cur - 1), () => this.step(-1));
    prev.disabled = this.cur <= 1;
    const next = button('md-btn is-primary', this.cur >= MD_TOTAL ? t.next : t.nextN(this.cur + 1), () => this.step(1));
    next.disabled = this.cur >= MD_TOTAL;
    nav.append(prev, next);

    side.append(this.tabsEl, this.tabBody, this.relatedEl, this.notesEl, nav);
    wrap.append(topstack, ph, side);
    ctx.root.append(wrap);

    // 폰: 조작 칸이 시트 바로 위에 오도록 시트 높이를 CSS 변수로 알린다
    if (typeof ResizeObserver === 'function') {
      const sync = (): void => {
        wrap.style.setProperty('--md-sheet-h', `${side.offsetHeight}px`);
      };
      const obs = new ResizeObserver(sync);
      obs.observe(side);
      this.observers.push(obs);
      sync();
    }

    this.buildCtlBar(topstack);

    if (this.model) {
      // 언어 전환으로 화면만 다시 만든 경우 — 모델은 그대로 쓴다
      ph.remove();
      this.afterModel(wrap);
    } else if (has3d) {
      void loadModel(this.cur)
        .then((m) => {
          if (ep !== this.epoch) {
            disposeObject(m.group);
            m.dispose?.();
            return;
          }
          this.model = m;
          ctx.sceneMgr.add(m.group);
          this.stage = 0;
          ph.remove();
          this.afterModel(wrap);
          this.flyDefault(true);
        })
        .catch(() => {
          if (ep !== this.epoch) return;
          ph.classList.remove('is-loading');
          ph.querySelector('.md-ph-t')!.textContent = t.modelFail;
        });
    }

    void fetchCatalog()
      .then((list) => {
        if (ep !== this.epoch) return;
        this.catalog = list;
        this.fillDetail();
      })
      .catch(() => {
        if (ep === this.epoch) this.fillDetail();
      });
  }

  /** 모델이 준비된 뒤 한 번: 설정 입히기, 단계 버튼, 조작 칸 */
  private afterModel(wrap: HTMLElement): void {
    if (!this.model) return;
    if (this.soundBtn) this.soundBtn.hidden = this.model.hasSound !== true;
    this.applyDisplay();
    this.buildStageBar();
    this.buildControls(wrap);
    this.refreshNotes();
  }

  private fillHead(ht: HTMLElement, entry: CatalogEntry | null): void {
    ht.replaceChildren();
    const t = this.t;
    const row = el('div', 'md-sheet-row');
    row.append(el('span', 'md-tile-n', t.numLabel(this.cur)), el('span', 'md-tile-cat', entry ? this.catLabel(entry.cat) : this.catLabel(catOfNumber(this.cur))));
    row.append(hasModel(this.cur) ? el('span', 'md-b3d', t.b3d) : el('span', 'md-wait', t.wait));
    if (entry) {
      const lv = entry.difficulty === '상' ? 'high' : entry.difficulty === '하' ? 'low' : 'mid';
      const lvb = el('span', `md-lv md-lv-${lv}`, lv === 'high' ? t.levelHigh : lv === 'low' ? t.levelLow : t.levelMid);
      lvb.title = lv === 'high' ? t.levelHighTitle : lv === 'low' ? t.levelLowTitle : t.levelMidTitle;
      lvb.setAttribute('aria-label', lvb.title);
      row.append(lvb);
    }
    ht.append(row, el('h2', 'md-name', this.titleOf(entry, this.cur)));
  }

  private fillDetail(): void {
    const entry = this.curEntry();
    const ht = this.wrap?.querySelector<HTMLElement>('.md-sheet-t');
    if (ht) this.fillHead(ht, entry);
    const ph = this.wrap?.querySelector<HTMLElement>('.md-ph-ico');
    if (ph && entry) ph.innerHTML = catIcon(entry.cat);
    this.syncTabs();
    this.fillRelated(entry);
  }

  private availableTabs(entry: CatalogEntry | null): { id: TabId; label: string }[] {
    const t = this.t;
    const out: { id: TabId; label: string }[] = [
      { id: 'easy', label: t.tabEasy },
      { id: 'where', label: t.tabWhere }
    ];
    if (entry?.why) out.push({ id: 'why', label: t.tabWhy });
    if (entry?.ask?.length) out.push({ id: 'ask', label: t.tabAsk });
    return out;
  }

  private syncTabs(): void {
    const tabsEl = this.tabsEl;
    const body = this.tabBody;
    if (!tabsEl || !body) return;
    const entry = this.curEntry();
    const list = this.availableTabs(entry);
    if (!list.some((x) => x.id === this.tab)) this.tab = 'easy';
    tabsEl.replaceChildren();
    tabsEl.dataset.count = String(list.length);
    for (const tt of list) {
      const on = tt.id === this.tab;
      const tb = button(`md-tab${on ? ' is-on' : ''}`, tt.label, () => {
        this.tab = tt.id;
        this.syncTabs();
      });
      tb.setAttribute('role', 'tab');
      tb.setAttribute('aria-selected', String(on));
      tb.dataset.tab = tt.id;
      tabsEl.append(tb);
    }
    body.replaceChildren();
    if (!entry) {
      body.textContent = this.t.loadingDesc;
      return;
    }
    const t = this.t;
    if (this.tab === 'easy') {
      body.append(el('p', 'md-p', entry.easy));
      const pr = el('div', 'md-principle');
      pr.append(el('strong', 'md-principle-h', t.principle), el('p', 'md-principle-p', entry.principle));
      body.append(pr);
    } else if (this.tab === 'where') {
      const w = el('div', 'md-block');
      w.append(el('h3', 'md-h', t.whereLabel), el('p', 'md-p', entry.where));
      body.append(w);
      if (entry.aka) {
        const a = el('div', 'md-block');
        a.append(el('h3', 'md-h', t.aka), el('p', 'md-p', entry.aka));
        body.append(a);
      }
      if (entry.parts.length) {
        const pb = el('div', 'md-block');
        const ul = el('ul', 'md-parts');
        for (const p of entry.parts) ul.append(el('li', 'md-part', p));
        pb.append(el('h3', 'md-h', t.parts), ul);
        body.append(pb);
      }
    } else if (this.tab === 'why') {
      body.append(el('p', 'md-p', entry.why ?? ''));
    } else {
      const wrapAsk = el('div', 'md-asks');
      (entry.ask ?? []).forEach((a, i) => {
        const key = `${this.cur}:${i}`;
        const item = el('div', 'md-ask');
        const q = el('p', 'md-ask-q');
        q.append(el('span', 'md-ask-n', t.askLabel(i + 1)), document.createTextNode(a.q));
        const ans = el('div', 'md-ask-a');
        ans.id = `md-ans-${this.cur}-${i}`;
        ans.append(el('strong', 'md-ask-ah', t.answerLabel), el('p', 'md-p', a.a));
        const shown = this.shownAnswers.has(key);
        ans.hidden = !shown;
        const btn = button('md-ask-btn', shown ? t.hideAnswer : t.showAnswer, () => {
          const now = !this.shownAnswers.has(key);
          if (now) this.shownAnswers.add(key);
          else this.shownAnswers.delete(key);
          ans.hidden = !now;
          btn.textContent = now ? t.hideAnswer : t.showAnswer;
          btn.setAttribute('aria-expanded', String(now));
        });
        btn.setAttribute('aria-expanded', String(shown));
        btn.setAttribute('aria-controls', ans.id);
        item.append(q, btn, ans);
        wrapAsk.append(item);
      });
      body.append(wrapAsk);
    }
    this.fillRelated(entry);
  }

  /** 「507에서 이어 보기」 — related 가 있을 때만 */
  private fillRelated(entry: CatalogEntry | null): void {
    const box = this.relatedEl;
    if (!box) return;
    box.replaceChildren();
    if (!entry || entry.related.length === 0) return;
    const t = this.t;
    const lang = this.lang;
    // ja·zh·hi·ar 는 507 사전의 titles(번호 → 제목)를 쓴다 — 없으면 제목 없이 번호만(한국어 제목을 섞지 않는다)
    let localTitles: Record<string, string> | null = null;
    const mk = (titles: Map<number, { title: string; titleEn?: string }> | null): void => {
      box.replaceChildren();
      for (const n of entry.related) {
        const tt = titles?.get(n);
        const title = lang === 'ko' ? tt?.title ?? '' : lang === 'en' ? tt?.titleEn ?? tt?.title ?? '' : localTitles?.[String(n)] ?? '';
        const b = button('md-rel-btn', title ? t.relatedBtn(n, title) : `507 · ${t.numLabel(n)}`, () => this.ctx?.navigate?.(`mm/${n}`));
        b.dataset.md = 'related';
        b.setAttribute('aria-label', t.relatedAria(n, title));
        box.append(b);
      }
    };
    mk(mm507Titles);
    const ep = this.epoch;
    if (lang !== 'ko' && lang !== 'en') {
      void loadDict(lang).then((d) => {
        localTitles = d.titles;
        if (ep === this.epoch && this.relatedEl === box) mk(mm507Titles);
      });
    }
    if (!mm507Titles) {
      void fetchMm507Titles().then((m) => {
        if (ep === this.epoch && this.relatedEl === box) mk(m);
      });
    }
  }

  // ───────── 단계 ─────────

  private stageLabel(s: ModernStage): string {
    return this.mdict?.stages[s.label] ?? s.label;
  }

  private stageHint(s: ModernStage): string {
    return this.mdict?.stages[s.hint] ?? s.hint;
  }

  private buildStageBar(): void {
    const bar = this.stageBar;
    const m = this.model;
    if (!bar || !m) return;
    bar.replaceChildren();
    bar.hidden = false;
    const row = el('div', 'md-stages');
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', this.t.stagesAria);
    m.stages.forEach((s, i) => {
      const b = el('button', 'md-stage');
      b.type = 'button';
      b.dataset.stage = String(i);
      b.append(el('span', 'md-stage-n', CIRCLED[i] ?? String(i + 1)), el('span', 'md-stage-l', this.stageLabel(s)));
      b.addEventListener('click', () => this.setStage(i));
      row.append(b);
    });
    const hint = el('p', 'md-hint');
    hint.setAttribute('aria-live', 'polite');
    // 폰에서는 두 줄까지만 보이고, 눌러서 전체를 펼친다
    hint.addEventListener('click', () => hint.classList.toggle('is-open'));
    bar.append(row, hint);
    this.paintStage();
  }

  private paintStage(): void {
    const bar = this.stageBar;
    const m = this.model;
    if (!bar || !m) return;
    bar.querySelectorAll<HTMLElement>('.md-stage').forEach((b) => {
      const on = Number(b.dataset.stage) === this.stage;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', String(on));
      if (on) b.setAttribute('aria-current', 'step');
      else b.removeAttribute('aria-current');
    });
    const hint = bar.querySelector<HTMLElement>('.md-hint');
    const st = m.stages[this.stage];
    if (hint && st) {
      hint.textContent = this.stageHint(st);
      hint.title = hint.textContent;
      hint.classList.remove('is-open');
    }
  }

  private setStage(i: number): void {
    const ctx = this.ctx;
    const m = this.model;
    if (!ctx || !m || i === this.stage || !m.stages[i]) return;
    const leftControl = m.controlStage !== undefined && this.stage === m.controlStage && i !== m.controlStage;
    this.stage = i;
    // 조작 칸이 있던 단계를 떠나면 자동 움직임으로 돌아간다
    if (leftControl) {
      m.resetControls?.();
      this.resetCtlVals();
    }
    this.applyDisplay();
    // 이름표 지시선은 단계마다 보이는 부품이 달라 새로 고른다(다음 프레임에 다시 만든다)
    this.leaders?.dispose();
    this.leaders = null;
    this.notesKey = '';
    this.paintStage();
    this.syncCtlVisible();
    this.refreshNotes();
    // 단계 버튼 글·조작 칸이 바뀐 뒤의 빈 자리에 맞춰 이 단계의 구도로 간다
    this.flyDefault();
  }

  // ───────── 조작 칸 ─────────

  private controlsHere(): boolean {
    const m = this.model;
    if (!m?.controls?.length) return false;
    return m.controlStage === undefined || m.controlStage === this.stage;
  }

  private syncCtlVisible(): void {
    if (this.ctlPanel) this.ctlPanel.hidden = !this.controlsHere();
    this.ctlSync?.();
  }

  private resetCtlVals(): void {
    const m = this.model;
    this.ctlVals = {};
    for (const c of m?.controls ?? []) this.ctlVals[c.id] = c.value;
  }

  private fmtVal(c: ModernControl, v: number): string {
    const dec = (String(c.step).split('.')[1] ?? '').length;
    const unit = c.unit ? ` ${this.unitOf(c)}` : '';
    return `${v.toFixed(dec)}${unit}`;
  }

  private unitOf(c: ModernControl): string {
    const u = c.unit ?? '';
    return this.mdict?.controls[u] ?? u;
  }

  private ctlLabel(c: ModernControl): string {
    return this.mdict?.controls[c.label] ?? c.label;
  }

  private buildControls(wrap: HTMLElement): void {
    this.ctlPanel?.remove();
    this.ctlPanel = null;
    this.ctlSync = null;
    const m = this.model;
    if (!m?.controls?.length) return;
    if (Object.keys(this.ctlVals).length === 0) this.resetCtlVals();
    const t = this.t;
    const panel = el('section', 'md-controls');
    panel.dataset.md = 'controls';
    panel.setAttribute('aria-label', t.ctlAria);
    // 막대를 끌 때 3D 시점이 함께 돌지 않게 — 눌림·터치가 3D 화면까지 가지 않는다
    for (const ev of ['pointerdown', 'touchstart', 'wheel'] as const) panel.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });

    const head = el('div', 'md-controls-head');
    head.append(el('strong', 'md-controls-t', t.ctlTitle));
    const state = el('span', 'md-ctl-state');
    state.setAttribute('role', 'status');
    head.append(state);
    panel.append(head);
    const body = el('div', 'md-controls-body');
    // 자동으로 보는 중에는 막대 값이 실제 값이 아니므로 막대를 흐리게 하고 이렇게 안내한다(눌러서 조종할 수는 있다)
    // 안내는 넓은 화면에서는 머리 줄에, 폰에서는 빠른 선택 아래 줄에 보인다(CSS 로 하나만)
    const tip = el('p', 'md-ctl-tip is-foot', t.ctlTip);
    head.append(el('p', 'md-ctl-tip is-head', t.ctlTip));

    const sliders = new Map<string, { input: HTMLInputElement; out: HTMLElement; c: ModernControl }>();
    const rows = el('div', 'md-sliders');
    for (const c of m.controls) {
      const row = el('div', 'md-slider');
      const color = CTL_COLORS[c.id];
      if (color) row.style.setProperty('--md-c', color);
      row.dataset.ctl = c.id;
      const label = this.ctlLabel(c);
      const lab = el('label', 'md-slider-l');
      const dot = el('span', 'md-slider-dot');
      dot.setAttribute('aria-hidden', 'true');
      // 폰에서는 짧은 이름(첫 낱말: 「왼쪽」「오른쪽」)만 보인다. 막대의 aria 이름은 전체 이름
      const nm = el('span', 'md-slider-name');
      nm.append(el('span', 'md-nm-full', label), el('span', 'md-nm-short', label.split(' ')[0] ?? label));
      lab.append(dot, nm);
      const input = el('input', 'md-range');
      input.type = 'range';
      input.min = String(c.min);
      input.max = String(c.max);
      input.step = String(c.step);
      input.value = String(this.ctlVals[c.id] ?? c.value);
      input.id = `md-ctl-${c.id}`;
      lab.htmlFor = input.id;
      input.setAttribute('aria-label', c.unit ? `${label} (${this.unitOf(c)})` : label);
      const out = el('output', 'md-slider-v', this.fmtVal(c, Number(input.value)));
      out.dir = 'auto'; // 아랍어 화면에서도 「100 %」가 「% 100」으로 뒤집히지 않게(글자가 아랍어 단위면 오른쪽→왼쪽)
      out.htmlFor = input.id;
      input.setAttribute('aria-valuetext', out.textContent ?? '');
      input.addEventListener('input', () => {
        const v = Number(input.value);
        this.ctlVals[c.id] = v;
        out.textContent = this.fmtVal(c, v);
        input.setAttribute('aria-valuetext', out.textContent);
        m.setControl?.(c.id, v);
        this.ctlSync?.();
      });
      // 0 을 지나는 범위(−1 ~ +1 등)는 0 자리에 작은 눈금을 둔다
      const track = el('div', 'md-track');
      if (c.min < 0 && c.max > 0) {
        track.classList.add('has-zero');
        track.style.setProperty('--md-zero', String((0 - c.min) / (c.max - c.min)));
      }
      track.append(input);
      row.append(lab, track, out);
      rows.append(row);
      sliders.set(c.id, { input, out, c });
    }
    body.append(rows);

    const paintAll = (): void => {
      for (const { input, out, c } of sliders.values()) {
        const v = this.ctlVals[c.id] ?? c.value;
        input.value = String(v);
        out.textContent = this.fmtVal(c, v);
        input.setAttribute('aria-valuetext', out.textContent);
      }
    };

    const actions = el('div', 'md-ctl-actions');
    if (m.presets?.length) {
      const pr = el('div', 'md-presets');
      pr.setAttribute('role', 'group');
      pr.setAttribute('aria-label', t.ctlPresets);
      for (const p of m.presets) {
        const b = button('md-preset', this.mdict?.controls[p.label] ?? p.label, () => {
          for (const [id, v] of Object.entries(p.values)) {
            this.ctlVals[id] = v;
            m.setControl?.(id, v);
          }
          paintAll();
          this.ctlSync?.();
        });
        b.dataset.preset = p.label;
        pr.append(b);
      }
      actions.append(pr);
    }
    if (m.resetControls) {
      const auto = button('md-auto', t.ctlAuto, () => {
        m.resetControls?.();
        this.resetCtlVals();
        paintAll();
        this.ctlSync?.();
      });
      auto.title = t.ctlAutoTitle;
      auto.dataset.md = 'auto';
      head.append(auto);
    }
    actions.append(tip);
    body.append(actions);
    panel.append(body);
    // 접었다 펼치기(머리 줄만 남는다)
    const fold = el('button', 'md-controls-fold');
    fold.type = 'button';
    fold.dataset.md = 'controls-fold';
    const paintFold = (): void => {
      panel.classList.toggle('is-folded', !this.ctlOpen);
      fold.textContent = this.ctlOpen ? '▾' : '▴';
      fold.setAttribute('aria-expanded', String(this.ctlOpen));
      fold.setAttribute('aria-label', this.ctlOpen ? t.ctlFoldAria : t.ctlUnfoldAria);
      fold.title = fold.getAttribute('aria-label') ?? '';
    };
    fold.addEventListener('click', () => {
      this.ctlOpen = !this.ctlOpen;
      paintFold();
    });
    paintFold();
    head.append(fold);

    this.ctlSync = (): void => {
      const manual = m.isManual ? m.isManual() : false;
      const txt = manual ? t.ctlStateManual : t.ctlStateAuto;
      if (state.textContent !== txt) state.textContent = txt;
      state.classList.toggle('is-manual', manual);
      panel.classList.toggle('is-manual', manual);
      const a = panel.querySelector<HTMLButtonElement>('.md-auto');
      if (a) a.classList.toggle('is-attn', manual);
    };
    wrap.append(panel);
    this.ctlPanel = panel;
    this.syncCtlVisible();
  }

  // ───────── 조작 줄 ─────────

  private buildCtlBar(parent: HTMLElement): void {
    const t = this.t;
    const ctl = el('div', 'md-ctl');
    this.playBtn = button('md-ctl-btn is-primary', this.playing ? t.pause : t.play, () => this.togglePlay());
    this.playBtn.dataset.md = 'play';
    const spd = el('label', 'md-speed');
    spd.append(el('span', 'md-speed-l', t.speed));
    const range = el('input', 'md-speed-in');
    range.type = 'range';
    range.min = '0';
    range.max = '3';
    range.step = '0.1';
    range.value = String(this.speed);
    range.setAttribute('aria-label', t.speedAria);
    range.addEventListener('input', () => {
      this.speed = Math.round(Number(range.value) * 10) / 10;
      if (this.speedOut) this.speedOut.textContent = `${this.speed.toFixed(1)}×`;
    });
    this.speedOut = el('span', 'md-speed-v', `${this.speed.toFixed(1)}×`);
    spd.append(range, this.speedOut);

    this.labelsToggle?.dispose();
    this.labelsToggle = null;
    const ctx = this.ctx;
    const parts: HTMLElement[] = [spd];
    if (ctx) {
      const lb = createLabelsToggle(ctx, {
        syncSceneLayer: false,
        onToggle: (v) => {
          this.applyDisplay();
          this.leaders?.setVisible(v);
          lb.button.title = v ? t.labelsOn : t.labelsOff;
        }
      });
      this.labelsToggle = lb;
      const lsp = lb.button.querySelector('span');
      if (lsp) lsp.textContent = t.labels;
      lb.button.title = ctx.settings.showLabels ? t.labelsOn : t.labelsOff;
      // 화살표 켜고 끄기 — 이름표 버튼과 같은 모양, settings.showArrows 에 저장(번호를 옮겨도 유지)
      const ab = el('button', 'lab-tag-btn md-arrows-btn');
      ab.type = 'button';
      ab.dataset.md = 'arrows-toggle';
      ab.innerHTML = `${ICON.reset}<span></span>`;
      const asp = ab.querySelector('span');
      if (asp) asp.textContent = t.arrows;
      this.paintArrows(ab, ctx.settings.showArrows);
      ab.addEventListener('click', () => {
        const v = !ctx.settings.showArrows;
        ctx.settings.showArrows = v;
        saveSettings(ctx.settings);
        this.paintArrows(ab, v);
        this.applyDisplay();
      });
      parts.push(lb.button, ab);
    }
    // 소리 켜고 끄기 — 실제 소리를 내는 모델에서만 보인다(afterModel 이 켠다)
    const st = SOUND_TEXT[this.lang] ?? SOUND_TEXT.ko!;
    const sb = el('button', 'lab-tag-btn md-sound-btn');
    sb.type = 'button';
    sb.dataset.md = 'sound-toggle';
    sb.innerHTML = `${SOUND_ICON}<span></span>`;
    const ssp = sb.querySelector('span');
    if (ssp) ssp.textContent = st.label;
    const paintSound = (): void => {
      const v = mdSoundOn();
      sb.setAttribute('aria-pressed', String(v));
      sb.title = v ? st.on : st.off;
    };
    paintSound();
    sb.addEventListener('click', () => {
      setMdSoundOn(!mdSoundOn());
      paintSound();
    });
    sb.hidden = this.model?.hasSound !== true;
    this.soundBtn = sb;
    parts.push(sb);
    parts.push(button('md-ctl-btn', t.resetView, () => this.flyDefault()));
    parts.push(this.qualityButton());
    ctl.dataset.open = isNarrow() ? 'false' : 'true';
    const ctlFold = button('md-ctl-btn md-ctl-fold', ctl.dataset.open === 'true' ? t.fold : t.ctlMore, () => {
      const open = ctl.dataset.open === 'true';
      ctl.dataset.open = open ? 'false' : 'true';
      ctlFold.textContent = open ? t.ctlMore : t.fold;
      ctlFold.setAttribute('aria-expanded', String(!open));
    });
    ctlFold.setAttribute('aria-expanded', ctl.dataset.open);
    ctl.append(this.playBtn, ctlFold, ...parts);
    parent.append(ctl);
    // 넓은 화면: 조작 칸이 이 줄 바로 위에 오도록 높이를 CSS 변수로 알린다
    if (typeof ResizeObserver === 'function' && this.wrap) {
      const wrap = this.wrap;
      const obs = new ResizeObserver(() => wrap.style.setProperty('--md-ctl-h', `${ctl.offsetHeight}px`));
      obs.observe(ctl);
      this.observers.push(obs);
    }
  }

  private togglePlay(): void {
    this.playing = !this.playing;
    if (this.playBtn) this.playBtn.textContent = this.playing ? this.t.pause : this.t.play;
  }

  private refreshNotes(): void {
    const box = this.notesEl;
    if (!box) return;
    const raw = this.model?.notes?.() ?? [];
    const notes = translateNotes(raw, this.mdict);
    if (notes.length === 0) {
      if (box.childElementCount > 0) {
        box.replaceChildren();
        this.notesKey = '';
      }
      return;
    }
    const key = notes.map((x) => `${x.label}\u0001${x.value}`).join('\u0002');
    if (key === this.notesKey) return;
    this.notesKey = key;
    box.replaceChildren();
    const title = el('h3', 'md-notes-h', this.t.notesTitle);
    const list = el('div', 'md-notes-list');
    const memos: string[] = [];
    const principles: { label: string; value: string }[] = [];
    // 짧은 수치는 두 칸, 긴 값(24자 넘음)은 이름을 위에·글을 아래에 한 줄 전체 폭으로.
    // 원본 이름이 「원리」인 것은 강조 칸, 「메모」는 접는 칸으로 모은다(번역 뒤에도 원본 이름으로 가른다)
    notes.forEach((nt, i) => {
      const rawLabel = raw[i]?.label ?? nt.label;
      if (rawLabel === '메모') {
        memos.push(nt.value);
        return;
      }
      if (rawLabel === '원리') {
        principles.push(nt);
        return;
      }
      const long = nt.value.length > 24;
      const row = el('div', long ? 'md-notes-row is-long' : 'md-notes-row');
      // 값은 <bdi> 로 감싼다 — 아랍어(오른쪽→왼쪽) 화면에서 「≈116℃」 같은 숫자 값의 기호 차례가 뒤집히지 않게
      const v = el('span', 'md-notes-v');
      v.append(el('bdi', '', nt.value));
      row.append(el('span', 'md-notes-l', nt.label), v);
      list.append(row);
    });
    box.append(title);
    for (const p of principles) {
      const pr = el('div', 'md-principle md-note-principle');
      pr.append(el('strong', 'md-principle-h', p.label), el('p', 'md-principle-p', p.value));
      box.append(pr);
    }
    if (list.childElementCount > 0) box.append(list);
    if (memos.length > 0) {
      // 펼친 상태는 수치가 다시 그려져도 유지한다
      // 글이 그대로면 같은 칸을 다시 쓴다(누르는 도중에 새로 그려지지 않게)
      const memoKey = memos.join('\u0003');
      let det = this.memoEl;
      if (!det || this.memoKey !== memoKey) {
        det = el('details', 'md-memo');
        det.open = this.memoOpen;
        const d = det;
        d.addEventListener('toggle', () => {
          this.memoOpen = d.open;
        });
        d.append(el('summary', 'md-memo-s', this.t.memoTitle));
        for (const m of memos) d.append(el('p', 'md-memo-p', m));
        this.memoEl = d;
        this.memoKey = memoKey;
      }
      box.append(det);
    }
  }
}
