// ★ 가려내기 탁자(주인): 두 갈래 길이 놓인 전시 탁자 — 왼쪽 파랑 과학 바구니, 오른쪽 주황 기술 바구니, 뒤에 주제 그림판 넷과 점수판, 위에 기준 판.
// 방 안 겉모습(움직이지 않음)과 전용 장면(ORIGIN, isolate)이 같은 치수·같은 그림을 쓴다. 전용 장면에는 카드 여덟 장(물음 카드)과 영역 카드 여섯 장
// (+ 로봇 카드의 둘째 장), 이음 줄 넷, 기술 다섯 칸, 융합 고리가 더 있다. 좌표는 모두 탁자 가운데 바닥이 원점, 앞이 +z.
// 카드는 상자 한 메시이고 앞면(+z)만 그림 한 장(아틀라스)의 자기 칸을 쓴다 — 카드 한 장에 그리기 호출 하나. 글은 data.ts 의 SORT.

import * as THREE from 'three';
import { mergeStatic } from '../../../../../musk/kit/merge';
import { FONT, css, roundRect } from '../../../../../musk/kit/text';
import { collapseStatics } from '../../../../comm/halls/mergePanels';
import { type Ctx, Board, TagBag, canvasTex, wrapText, ease, SCI, TECH, B_COLOR } from '../common';
import { SORT } from '../data';

/** 전용 장면 자리(방 바깥, 남쪽 멀리) */
export const ORIGIN = new THREE.Vector3(0, 0, 90);
/** 탁자 윗면 높이 · 반너비 · 반깊이 */
export const TOP = 0.8;
const HW = 2.45;
const HD = 1.1;
export const BASKET_X = 1.98;
const CW = 0.62;
const CH = 0.42;

export type Kind = 'sci' | 'tech';
export const DOMAINS = Object.keys(SORT.s3.slots) as (keyof typeof SORT.s3.slots)[];
export const topicName = (id: string): string => SORT.topics.find((t) => t.id === id)!.name;

type G2 = CanvasRenderingContext2D;

// ───────── 그림 ─────────

/** 주제 그림(0~100 좌표를 s 배) */
function drawTopic(g: G2, id: string, x: number, y: number, s: number): void {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const line = (color: string, w: number, pts: number[]): void => {
    g.strokeStyle = color;
    g.lineWidth = w;
    g.beginPath();
    for (let i = 0; i < pts.length; i += 2) i ? g.lineTo(pts[i]!, pts[i + 1]!) : g.moveTo(pts[i]!, pts[i + 1]!);
    g.stroke();
  };
  const disc = (color: string, cx: number, cy: number, r: number): void => {
    g.fillStyle = color;
    g.beginPath();
    g.arc(cx, cy, r, 0, 7);
    g.fill();
  };
  if (id === 'bolt') {
    for (const [cx, cy, r] of [[34, 30, 16], [52, 23, 19], [70, 31, 15], [52, 34, 16]] as const) disc('#8d9bb4', cx, cy, r);
    g.fillStyle = '#ffd23a';
    g.beginPath();
    g.moveTo(56, 42);
    g.lineTo(38, 70);
    g.lineTo(51, 68);
    g.lineTo(43, 95);
    g.lineTo(69, 60);
    g.lineTo(55, 62);
    g.lineTo(65, 42);
    g.closePath();
    g.fill();
  } else if (id === 'boil') {
    g.fillStyle = '#7b8794';
    roundRect(g, 22, 46, 56, 34, 7);
    g.fill();
    line('#7b8794', 6, [12, 54, 88, 54]);
    g.fillStyle = '#6cc0ee';
    g.fillRect(27, 41, 46, 9);
    for (const [cx, cy, r] of [[36, 39, 4], [50, 36, 5], [63, 39, 4]] as const) disc('#c8ecff', cx, cy, r);
    for (const cx of [36, 50, 64]) line('#b9c6d2', 4, [cx, 28, cx + 5, 21, cx - 2, 14, cx + 3, 6]);
    for (const cx of [36, 50, 64]) {
      g.fillStyle = '#ff9a3a';
      g.beginPath();
      g.moveTo(cx - 6, 97);
      g.quadraticCurveTo(cx - 5, 88, cx, 84);
      g.quadraticCurveTo(cx + 5, 88, cx + 6, 97);
      g.fill();
    }
  } else if (id === 'bend') {
    // 공기에서 물로 비스듬히 들어간 빛이 면에 가까이서 꺾인다(물속에서 수직선 쪽으로)
    g.fillStyle = '#8fd0ef';
    g.fillRect(8, 50, 84, 44);
    line('#5aa8cf', 3, [8, 50, 92, 50]);
    g.setLineDash([5, 6]);
    line('#8a94a0', 2, [50, 12, 50, 92]);
    g.setLineDash([]);
    line('#ff7a2a', 6, [12, 14, 50, 50, 76, 90]);
  } else {
    g.fillStyle = '#a2543a';
    g.beginPath();
    g.arc(50, 50, 40, Math.PI, 0);
    g.lineTo(90, 92);
    g.lineTo(10, 92);
    g.fill();
    g.fillStyle = '#3a1a10';
    g.beginPath();
    g.arc(50, 56, 25, Math.PI, 0);
    g.lineTo(75, 86);
    g.lineTo(25, 86);
    g.fill();
    g.fillStyle = '#ff9a3a';
    g.fillRect(28, 80, 44, 6);
    g.fillStyle = '#e09a62';
    g.beginPath();
    g.moveTo(42, 52);
    g.lineTo(58, 52);
    g.quadraticCurveTo(68, 66, 57, 80);
    g.lineTo(43, 80);
    g.quadraticCurveTo(32, 66, 42, 52);
    g.fill();
  }
  g.restore();
}

/** 영역 카드 작은 그림 */
function drawDomain(g: G2, id: string, x: number, y: number, s: number): void {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  const r = (c: string, a: number, b: number, w: number, h: number): void => {
    g.fillStyle = c;
    g.fillRect(a, b, w, h);
  };
  const o = (c: string, a: number, b: number, q: number): void => {
    g.fillStyle = c;
    g.beginPath();
    g.arc(a, b, q, 0, 7);
    g.fill();
  };
  if (id === 'd-make') {
    r('#8a9096', 18, 62, 64, 24);
    r('#e08a2a', 34, 40, 32, 22);
    r('#646a70', 44, 12, 12, 28);
  } else if (id === 'd-move') {
    r('#3f86d0', 10, 34, 54, 34);
    r('#7fb6f0', 64, 46, 24, 22);
    o('#2a2a2a', 28, 72, 10);
    o('#2a2a2a', 72, 72, 10);
  } else if (id === 'd-build') {
    r('#8d8a84', 6, 48, 88, 9);
    r('#6d6a66', 24, 57, 9, 32);
    r('#6d6a66', 67, 57, 9, 32);
    g.strokeStyle = '#b4462e';
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(8, 48);
    g.quadraticCurveTo(50, 0, 92, 48);
    g.stroke();
  } else if (id === 'd-info') {
    r('#33414f', 30, 34, 40, 54);
    r('#a8dcf5', 35, 41, 30, 36);
    g.strokeStyle = '#5a6fc8';
    g.lineWidth = 5;
    for (const q of [12, 22]) {
      g.beginPath();
      g.arc(50, 32, q, Math.PI * 1.2, Math.PI * 1.8);
      g.stroke();
    }
  } else if (id === 'd-life') {
    r('#6a4a2a', 26, 72, 48, 16);
    r('#3f9a4a', 47, 34, 6, 40);
    g.fillStyle = '#58b85a';
    for (const k of [-1, 1]) {
      g.beginPath();
      g.ellipse(50 + k * 16, 38, 17, 9, k * -0.5, 0, 7);
      g.fill();
    }
  } else {
    r('#8a9aac', 28, 20, 44, 32);
    o('#ffd23a', 41, 35, 5);
    o('#ffd23a', 59, 35, 5);
    r('#6d7a88', 34, 56, 32, 30);
    r('#8a9aac', 18, 58, 12, 24);
    r('#8a9aac', 70, 58, 12, 24);
    r('#6d7a88', 48, 8, 4, 12);
  }
  g.restore();
}

const PX = 384;
const PY = 260;
const COLS = 4;
const ROWS = 4;

/** 물음 카드 8 + 영역 카드 6 의 앞면 그림 한 장(4×4 칸, 남는 칸은 옆면 빛) */
function cardAtlas(): THREE.CanvasTexture {
  return canvasTex(PX * COLS, PY * ROWS, (g) => {
    g.fillStyle = '#d8cbb0';
    g.fillRect(0, 0, PX * COLS, PY * ROWS);
    const face = (i: number, text: string, pic: (x: number, y: number) => void, foot: string[]): void => {
      const x = (i % COLS) * PX;
      const y = Math.floor(i / COLS) * PY;
      g.fillStyle = '#fbf6ea';
      g.fillRect(x + 6, y + 6, PX - 12, PY - 12);
      pic(x + 16, y + 14);
      g.textAlign = 'left';
      g.textBaseline = 'alphabetic';
      g.fillStyle = '#6a5a44';
      g.font = `800 34px ${FONT}`;
      foot.forEach((f, k) => g.fillText(f, x + 120, y + 48 + k * 42, PX - 134));
      g.fillStyle = '#241c12';
      g.font = `800 39px ${FONT}`;
      wrapText(g, text, x + 20, y + 148, PX - 36, 45, 3);
    };
    SORT.cards.forEach((c, i) =>
      face(i, c.text, (x, y) => drawTopic(g, c.topic, x, y, 0.92), [`${SORT.placeLabel}: ${c.place}`, ...(c.tool ? [`${SORT.toolLabel}: ${c.tool}`] : [])])
    );
    SORT.s3.cards.forEach((c, i) => face(8 + i, c.text, (x, y) => drawDomain(g, c.id, x, y, 0.92), []));
  });
}

/** 카드 상자: 앞면은 아틀라스의 i 칸, 나머지 면은 빈 칸 빛 */
function cardGeo(i: number): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(CW, CH, 0.014);
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  for (let k = 0; k < uv.count; k++) {
    if (k >= 16 && k < 20) uv.setXY(k, ((i % COLS) + uv.getX(k)) / COLS, 1 - (Math.floor(i / COLS) + 1 - uv.getY(k)) / ROWS);
    else uv.setXY(k, 0.9, 0.1);
  }
  return geo;
}

function drawRule(g: G2, w: number, h: number): void {
  g.fillStyle = '#fbf8f0';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = css(B_COLOR);
  g.lineWidth = 10;
  g.strokeRect(5, 5, w - 10, h - 10);
  g.textBaseline = 'middle';
  g.textAlign = 'center';
  g.fillStyle = '#3a3a48';
  g.font = `800 38px ${FONT}`;
  g.fillText(SORT.ruleTitle, w / 2, 40);
  g.font = `800 46px ${FONT}`;
  g.fillStyle = '#1f5c9c';
  g.fillText(SORT.rule.sci, w / 2, 104, w - 50);
  g.fillStyle = '#a4560a';
  g.fillText(SORT.rule.tech, w / 2, 170, w - 50);
}

// ───────── 탁자(방 안·전용 장면 공통) ─────────

/** 탁자·갈래 길·그림판 받침·이름표. 정적인 것은 st 에, 바구니는 bk 에, 그림판은 root 에 단다 */
function buildTable(c: Ctx, root: THREE.Group, st: THREE.Group, bk: THREE.Group): { topics: Map<string, Board>; tags: THREE.Mesh | null } {
  const M = c.M;
  const box = (p: THREE.Object3D, mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number): THREE.Mesh => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    p.add(m);
    return m;
  };
  // 상판 + 두 다리 장
  box(st, M.woodLight, HW * 2, 0.07, HD * 2, 0, TOP - 0.035, 0);
  box(st, M.woodDark, HW * 2 - 0.1, 0.1, HD * 2 - 0.1, 0, TOP - 0.12, 0);
  for (const s of [-1, 1]) box(st, M.wood, 0.7, TOP - 0.17, HD * 2 - 0.3, s * (HW - 0.55), (TOP - 0.17) / 2, 0);
  // 갈래 길(가운데 앞에서 좌우 바구니로): 파랑 = 왜 그럴까, 주황 = 어떻게 만들까. 상판 위 얇은 띠 + 화살표
  for (const s of [-1, 1]) {
    const mat = s < 0 ? M.sci : M.tech;
    box(bk, mat, 1.4, 0.006, 0.16, s * 0.76, TOP + 0.003, HD - 0.12);
    const tri = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.008, 3), mat);
    tri.position.set(s * 1.5, TOP + 0.004, HD - 0.14);
    tri.rotation.y = s > 0 ? Math.PI / 2 : -Math.PI / 2;
    bk.add(tri);
  }
  // 바구니 둘(위가 벌어진 네모 바구니: 살과 테)
  for (const s of [-1, 1]) {
    const mat = s < 0 ? M.sci : M.tech;
    const x = s * BASKET_X;
    box(bk, M.woodLight, 0.7, 0.02, 0.56, x, TOP + 0.012, 0);
    for (const y of [0.05, 0.15, 0.25]) {
      const k = y * 0.12;
      for (const e of [-1, 1]) {
        box(bk, mat, 0.72 + k * 2, 0.06, 0.02, x, TOP + y, e * (0.28 + k));
        box(bk, mat, 0.02, 0.06, 0.56 + k * 2, x + e * (0.35 + k), TOP + y, 0);
      }
    }
    for (const ex of [-1, 0, 1]) for (const ez of [-1, 1]) box(bk, M.woodDark, 0.035, 0.29, 0.03, x + ex * 0.33, TOP + 0.155, ez * 0.3);
  }
  // 그림판 받침 줄(뒤)
  box(st, M.woodDark, 3.5, 0.05, 0.12, 0, TOP + 0.025, -0.94);
  const topics = new Map<string, Board>();
  SORT.topics.forEach((t, i) => {
    const x = (i - 1.5) * 0.86;
    box(st, M.woodDark, 0.82, 0.86, 0.03, x, TOP + 0.43, -0.96);
    const b = new Board(384, 310, 0.76, 0.615, (g, w, h) => {
      g.fillStyle = '#eef3f6';
      g.fillRect(0, 0, w, h);
      drawTopic(g, t.id, 82, 8, 2.15);
      g.fillStyle = 'rgba(30,34,52,.92)';
      g.fillRect(0, h - 72, w, 72);
      g.fillStyle = '#fff';
      g.font = `800 46px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(t.name, w / 2, h - 34);
    });
    b.mesh.position.set(x, TOP + 0.52, -0.94);
    root.add(b.mesh);
    topics.set(t.id, b);
  });
  // 기준 판 두 기둥
  for (const s of [-1, 1]) box(st, M.woodDark, 0.05, 1.5, 0.05, s * 1.78, TOP + 0.75, -0.97);
  box(st, M.woodDark, 3.7, 0.06, 0.05, 0, TOP + 1.52, -0.97);
  const bag = new TagBag(0.085);
  for (const k of ['sci', 'tech'] as const) {
    const x = (k === 'sci' ? -1 : 1) * BASKET_X;
    bag.add(SORT.baskets[k], [x, TOP + 0.2, 0.36], { color: k === 'sci' ? SCI : TECH });
    bag.add(SORT.basketSub[k], [(k === 'sci' ? -1 : 1) * 0.72, TOP + 0.06, HD - 0.02], { color: k === 'sci' ? SCI : TECH, pitch: 0.7 });
  }
  return { topics, tags: bag.flush(root, 'mn:sort:tags') };
}

/** 방 안 겉모습(움직이지 않음): 탁자 + 카드 여덟 장 + 기준 판 + 간판 */
export function buildRoomTable(c: Ctx, x: number, z: number): void {
  const root = new THREE.Group();
  root.position.set(x, 0, z);
  c.kit.root.add(root);
  const st = new THREE.Group();
  st.position.copy(root.position);
  buildTable(c, root, st, st);
  c.statics.add(st);
  const cards = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ map: cardAtlas() });
  SORT.cards.forEach((_, i) => {
    const m = new THREE.Mesh(cardGeo(i), mat);
    const h = homePose(i);
    m.position.copy(h.p);
    m.rotation.x = h.rx;
    cards.add(m);
  });
  mergeStatic(cards);
  root.add(cards);
  const rule = new Board(1500, 210, 3.5, 0.49, drawRule);
  rule.mesh.position.set(0, TOP + 1.15, -0.93);
  root.add(rule.mesh);
  const sign = new Board(1024, 230, 2.2, 0.494, (g, w, h) => {
    g.fillStyle = css(B_COLOR);
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `900 92px ${FONT}`;
    g.fillText(SORT.sign, w / 2, 88);
    g.font = `700 44px ${FONT}`;
    g.fillText(SORT.signSub, w / 2, 178);
  });
  sign.mesh.position.set(0, TOP + 1.72, -0.93);
  root.add(sign.mesh);
}

/** 1단계 카드 자리(탁자 가운데 두 줄) */
export function homePose(i: number): Pose {
  // 같은 주제끼리 붙어 있지 않게 섞은 자리
  const at = [0, 5, 6, 3, 1, 7, 4, 2][i]!;
  return { p: new THREE.Vector3(((at % 4) - 1.5) * 0.7, TOP + 0.14, at < 4 ? -0.3 : 0.4), rx: -0.95 };
}

export interface Pose {
  p: THREE.Vector3;
  rx: number;
}

/** 카드 한 장(날아가는 움직임 포함) */
export class Card {
  readonly mesh: THREE.Mesh;
  readonly rim: THREE.Mesh;
  private a: Pose;
  private b: Pose;
  private k = 1;
  private hop = 0;
  private back: Pose | null = null;
  private hold = 0;
  constructor(readonly id: string, geo: THREE.BufferGeometry, mat: THREE.Material, rimGeo: THREE.BufferGeometry, private rims: { sel: THREE.Material; bad: THREE.Material }, home: Pose) {
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.userData.card = id;
    this.rim = new THREE.Mesh(rimGeo, rims.sel);
    this.rim.position.z = -0.004;
    this.rim.visible = false;
    this.mesh.add(this.rim);
    this.a = this.b = home;
    this.apply(1);
  }
  mark(m: 'sel' | 'bad' | null): void {
    this.rim.visible = !!m;
    if (m) this.rim.material = this.rims[m];
  }
  /** back 을 주면 to 에 닿은 뒤 잠깐 머물고 back 으로 돌아온다 */
  go(to: Pose, hop = 0.35, back: Pose | null = null): void {
    this.a = { p: this.mesh.position.clone(), rx: this.mesh.rotation.x };
    this.b = to;
    this.back = back;
    this.hold = 0.35;
    this.hop = this.a.p.distanceTo(to.p) < 0.2 ? 0 : hop;
    this.k = 0;
  }
  snap(to: Pose): void {
    this.a = this.b = to;
    this.back = null;
    this.k = 1;
    this.apply(1);
  }
  private apply(k: number): void {
    const s = k * k * (3 - 2 * k);
    this.mesh.position.lerpVectors(this.a.p, this.b.p, s);
    this.mesh.position.y += Math.sin(Math.PI * s) * this.hop;
    this.mesh.rotation.x = this.a.rx + (this.b.rx - this.a.rx) * s;
  }
  update(dt: number): void {
    if (this.k < 1) {
      this.k = Math.min(1, this.k + dt / 0.6);
      this.apply(this.k);
    } else if (this.back && (this.hold -= dt) <= 0) this.go(this.back);
  }
}

export interface LinkState {
  topic: string;
  from: THREE.Vector3;
  to: THREE.Vector3;
}

export interface SortScene {
  group: THREE.Group;
  cards: Map<string, Card>;
  domains: Map<string, Card>;
  /** 누를 수 있는 것(카드·바구니·칸) */
  targets: THREE.Object3D[];
  /** 단계에 맞는 물체 보이기 */
  show(stage: number): void;
  /** 주제 그림판: 켜진 것(lit) */
  lit: Set<string>;
  flash(topic: string): void;
  /** 기준 판 펴기·접기 */
  rule(open: boolean): void;
  score(text: string): void;
  links(list: LinkState[], both: boolean): void;
  fuse(on: boolean): void;
  basketPose(kind: Kind, n: number): Pose;
  matchPose(id: string): Pose;
  domainHome(i: number): Pose;
  binPose(slot: string, robot: boolean): Pose;
  update(dt: number, t: number): void;
}

/** 2단계 줄 차례(서로 어긋나게) */
const ROW_SCI = ['s-bolt', 's-boil', 's-bend', 's-clay'];
const ROW_TECH = ['t-bend', 't-bolt', 't-clay', 't-boil'];
const BIN_X = (slot: string): number => (DOMAINS.indexOf(slot as never) - 2) * 0.9;

export function buildScene(c: Ctx): SortScene {
  const M = c.M;
  const group = new THREE.Group();
  group.name = 'mn:sort:scene';
  group.position.copy(ORIGIN);
  group.visible = false;
  c.kit.root.add(group);

  const st = new THREE.Group();
  const bk = new THREE.Group();
  const bins = new THREE.Group();
  const sortSet = new THREE.Group();
  group.add(st, sortSet, bins);
  sortSet.add(bk);
  const { topics, tags } = buildTable(c, group, st, bk);
  if (tags) sortSet.add(tags);
  // 바닥 · 뒷벽
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(16, 12), M.terra);
  floor.rotation.x = -Math.PI / 2;
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(16, 7), M.plaster);
  wall.position.set(0, 3.5, -2.2);
  st.add(floor, wall);
  mergeStatic(st);
  collapseStatics(st);
  mergeStatic(bk);
  collapseStatics(bk);

  // 다섯 칸(3단계)
  const bag = new TagBag(0.085);
  DOMAINS.forEach((d) => {
    const x = BIN_X(d);
    const add = (w: number, h: number, dd: number, px: number, py: number, pz: number, mat: THREE.Material): void => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, dd), mat);
      m.position.set(px, py, pz);
      bins.add(m);
    };
    add(0.82, 0.02, 0.6, x, TOP + 0.01, -0.3, M.woodLight);
    add(0.82, 0.16, 0.03, x, TOP + 0.08, 0.0, M.tech);
    add(0.82, 0.34, 0.03, x, TOP + 0.17, -0.6, M.tech);
    for (const e of [-1, 1]) add(0.03, 0.2, 0.6, x + e * 0.4, TOP + 0.1, -0.3, M.woodDark);
    bag.add(SORT.s3.slots[d], [x, TOP + 0.08, 0.025], { color: TECH });
  });
  mergeStatic(bins);
  collapseStatics(bins);
  bag.flush(bins, 'mn:sort:bins');

  // 누르는 자리(보이지 않음)
  const hitMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  hitMat.visible = false;
  const targets: THREE.Object3D[] = [];
  const hit = (parent: THREE.Object3D, key: string, v: string, size: [number, number, number], p: [number, number, number]): void => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(...size), hitMat);
    m.position.set(...p);
    m.userData[key] = v;
    parent.add(m);
    targets.push(m);
  };
  hit(sortSet, 'basket', 'sci', [0.84, 0.5, 0.7], [-BASKET_X, TOP + 0.25, 0]);
  hit(sortSet, 'basket', 'tech', [0.84, 0.5, 0.7], [BASKET_X, TOP + 0.25, 0]);
  for (const d of DOMAINS) hit(bins, 'bin', d, [0.84, 0.5, 0.64], [BIN_X(d), TOP + 0.25, -0.3]);

  // 카드
  const mat = new THREE.MeshBasicMaterial({ map: cardAtlas() });
  const rimGeo = new THREE.BoxGeometry(CW + 0.05, CH + 0.05, 0.01);
  const rims = { sel: new THREE.MeshBasicMaterial({ color: 0xffc23a }), bad: new THREE.MeshBasicMaterial({ color: 0xe03a24 }) };
  const cards = new Map<string, Card>();
  const cardSet = new THREE.Group();
  const domSet = new THREE.Group();
  group.add(cardSet, domSet);
  SORT.cards.forEach((k, i) => {
    const cd = new Card(k.id, cardGeo(i), mat, rimGeo, rims, homePose(i));
    cards.set(k.id, cd);
    cardSet.add(cd.mesh);
    targets.push(cd.mesh);
  });
  const domains = new Map<string, Card>();
  const domainHome = (i: number): Pose => ({ p: new THREE.Vector3((i - 2.5) * 0.74, TOP + 0.13, 0.62), rx: -0.95 });
  SORT.s3.cards.forEach((k, i) => {
    const cd = new Card(k.id, cardGeo(8 + i), mat, rimGeo, rims, domainHome(i));
    domains.set(k.id, cd);
    domSet.add(cd.mesh);
    targets.push(cd.mesh);
  });
  // 로봇 카드의 둘째 장(두 칸에 함께 들어갈 때만 보임)
  const twin = new Card('twin', cardGeo(8 + 5), mat, rimGeo, rims, domainHome(5));
  twin.mesh.visible = false;
  domSet.add(twin.mesh);
  domains.set('twin', twin);

  const all = [...targets];

  // 이음 줄: 줄 넷 + 화살촉(기술 쪽 주황, 과학 쪽 파랑) + 줄 위를 오가는 구슬
  const linkSet = new THREE.Group();
  group.add(linkSet);
  const UP = new THREE.Vector3(0, 1, 0);
  const rodMat = new THREE.MeshBasicMaterial({ color: 0x4a4f78 });
  const beadMat = new THREE.MeshBasicMaterial({ color: 0xffc23a });
  const headT = new THREE.MeshBasicMaterial({ color: TECH });
  const headS = new THREE.MeshBasicMaterial({ color: SCI });
  const rodGeo = new THREE.CylinderGeometry(0.014, 0.014, 1, 8);
  const coneGeo = new THREE.ConeGeometry(0.05, 0.12, 14);
  const beadGeo = new THREE.SphereGeometry(0.032, 12, 10);
  const lk = [0, 1, 2, 3].map(() => {
    const g = new THREE.Group();
    const r = new THREE.Mesh(rodGeo, rodMat);
    const a = new THREE.Mesh(coneGeo, headT);
    const b = new THREE.Mesh(coneGeo, headS);
    const e = new THREE.Mesh(beadGeo, beadMat);
    g.add(r, a, b, e);
    g.visible = false;
    linkSet.add(g);
    return { g, r, a, b, e, from: new THREE.Vector3(), to: new THREE.Vector3() };
  });
  let both = true;

  // 융합 고리: 제조 칸과 정보 통신 칸을 잇는 활 + 글자
  const fuseSet = new THREE.Group();
  const x0 = BIN_X('make');
  const x1 = BIN_X('info');
  const arc = new THREE.QuadraticBezierCurve3(new THREE.Vector3(x0, TOP + 0.62, -0.2), new THREE.Vector3((x0 + x1) / 2, TOP + 1.25, -0.2), new THREE.Vector3(x1, TOP + 0.62, -0.2));
  fuseSet.add(new THREE.Mesh(new THREE.TubeGeometry(arc, 40, 0.02, 8), beadMat));
  const fb = new TagBag(0.13);
  fb.add(SORT.s3.fuse, [(x0 + x1) / 2, TOP + 0.95, -0.15], { color: 0xffc23a });
  fb.flush(fuseSet, 'mn:sort:fuse');
  fuseSet.visible = false;
  group.add(fuseSet);

  // 기준 판 · 점수판
  const rule = new Board(1500, 210, 3.5, 0.49, drawRule);
  const rp = new THREE.Group();
  rp.position.set(0, TOP + 1.4, -0.93);
  rule.mesh.position.y = -0.245;
  rp.add(rule.mesh);
  group.add(rp);
  let scoreText = '';
  const score = new Board(900, 120, 1.7, 0.227, (g, w, h) => {
    g.fillStyle = '#23263a';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffe9b0';
    g.font = `800 62px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(scoreText, w / 2, h / 2 + 3, w - 40);
  });
  score.mesh.position.set(0, TOP + 1.54, -0.93);
  group.add(score.mesh);

  // 빛(장면 안)
  const hemi = new THREE.HemisphereLight(0xfff8ee, 0x40362e, c.bright ? 1.6 : 1.15);
  const key = new THREE.SpotLight(0xffffff, 200, 0, 0.62, 0.5, 2);
  key.position.set(-1.4, 5.4, 3.6);
  key.target.position.set(0, 0.8, -0.1);
  const lampFill = new THREE.PointLight(0xffe6c4, 20, 0, 1.6);
  lampFill.position.set(2.6, 3.4, 2.4);
  group.add(hemi, key, key.target, lampFill);

  const lit = new Set<string>();
  const glow = new Map<string, number>(SORT.topics.map((t) => [t.id, 0.5]));
  const flashT = new Map<string, number>();
  let ruleOpen = 1;
  let ruleTo = 1;
  const v = new THREE.Vector3();

  return {
    group,
    cards,
    domains,
    targets,
    lit,
    show(stage) {
      sortSet.visible = stage < 2;
      cardSet.visible = stage < 3;
      linkSet.visible = stage === 2;
      bins.visible = domSet.visible = stage === 3;
      score.mesh.visible = stage > 0;
      if (stage !== 3) fuseSet.visible = false;
      // 광선은 숨은 물체도 맞히므로, 지금 단계에 보이는 것만 누를 수 있게 한다(같은 배열을 고쳐 쓴다)
      targets.length = 0;
      for (const o of all) {
        const d = o.userData as { card?: string; basket?: string; bin?: string };
        const on = d.basket ? stage === 1 : d.bin ? stage === 3 : domains.has(d.card!) ? stage === 3 : stage === 1 || stage === 2;
        if (on) targets.push(o);
      }
    },
    flash: (topic) => void flashT.set(topic, 1.2),
    rule: (open) => {
      ruleTo = open ? 1 : 0;
    },
    score(text) {
      if (text === scoreText) return;
      scoreText = text;
      score.redraw();
    },
    links(list, b) {
      both = b;
      lk.forEach((o, i) => {
        const l = list[i];
        o.g.visible = !!l;
        if (!l) return;
        o.from.copy(l.from);
        o.to.copy(l.to);
        const d = v.copy(l.to).sub(l.from);
        const len = d.length();
        d.divideScalar(len);
        o.r.position.copy(l.from).add(l.to).multiplyScalar(0.5);
        o.r.quaternion.setFromUnitVectors(UP, d);
        o.r.scale.set(1, len - 0.12, 1);
        o.a.position.copy(l.to).addScaledVector(d, -0.06);
        o.a.quaternion.setFromUnitVectors(UP, d);
        o.b.position.copy(l.from).addScaledVector(d, 0.06);
        o.b.quaternion.setFromUnitVectors(UP, d.clone().negate());
        o.b.visible = b;
      });
    },
    fuse(on) {
      fuseSet.visible = on;
    },
    basketPose: (kind, n) => ({ p: new THREE.Vector3((kind === 'sci' ? -1 : 1) * BASKET_X, TOP + 0.3 + n * 0.012, 0.17 - n * 0.055), rx: -0.3 }),
    matchPose: (id) => {
      const s = ROW_SCI.indexOf(id);
      const r = s >= 0 ? s : ROW_TECH.indexOf(id);
      return { p: new THREE.Vector3(s >= 0 ? -1.25 : 1.25, TOP + 0.14, -0.52 + r * 0.45), rx: -1.2 };
    },
    domainHome,
    binPose: (slot, robot) => ({ p: new THREE.Vector3(BIN_X(slot), TOP + (robot ? 0.31 : 0.68), robot ? -0.1 : -0.42), rx: -0.25 }),
    update(dt, t) {
      for (const k of cards.values()) k.update(dt);
      for (const k of domains.values()) k.update(dt);
      for (const [id, b] of topics) {
        const f = Math.max(0, (flashT.get(id) ?? 0) - dt);
        flashT.set(id, f);
        const to = f > 0 ? 0.75 + 0.25 * Math.sin(t * 14) : lit.has(id) ? 1 : 0.5;
        const g = ease(glow.get(id)!, to, dt, 10);
        glow.set(id, g);
        (b.mesh.material as THREE.MeshBasicMaterial).color.setScalar(g);
      }
      ruleOpen = ease(ruleOpen, ruleTo, dt, 6);
      rp.visible = ruleOpen > 0.02;
      rp.scale.y = Math.max(0.02, ruleOpen);
      // 구슬: 서로 = 오가고, 과학이 먼저 = 과학 → 기술 한쪽으로만
      lk.forEach((o, i) => {
        if (!o.g.visible) return;
        const u = (t * 0.45 + i * 0.21) % 1;
        const k = both ? 0.5 - 0.5 * Math.cos(u * Math.PI * 2) : u;
        o.e.position.lerpVectors(o.from, o.to, 0.08 + 0.84 * k);
      });
    }
  };
}
