// ★ 전용 장면 — 작업대 왼쪽에 쌓아 만드는 기계, 가운데에 시험하는 자리, 오른쪽에 만든 제품 선반, 뒤벽에 다섯 단계 띠(모자란 점이 있으면 설계로 되돌아가는 화살표).
// 거치대는 옆모습(x–y)을 층으로 나눠 아래부터 쌓는다. 앞 = +x. 턱은 앞으로 튀어나와 떠 있으므로 받침이 없으면 쌓이는 동안 처진다.

import * as THREE from 'three';
import { FONT, roundRect } from '../../../../../musk/kit/text';
import { type Ctx, Board, clamp, lerp, tagSheet, B_COLOR } from '../common';
import { X_GAME as X } from '../data';
import type { Moves } from '../kit';
import { COL, RAD, frameG, join, paint, pbox, plate, type V2 } from '../mech';
import { LayerStack, headG, slice, spoolG, type Row } from '../print';
import { FRONT, REAR, frontX, ledgeTop, polyList, standPolys } from '../stand';
import { PHONE_W, type Design, type Fault, type Proto, type Setup } from './sim';

export const ORIGIN = new THREE.Vector3(0, 0, 90);
/** 1 mm 를 장면에서 */
export const K = 0.0052;
const DESK = 0.62;
const PRINT = new THREE.Vector3(-0.98, DESK + 0.16, 0);
const BENCH = new THREE.Vector3(0.66, DESK + 0.03, 0.12);
/** 시험하는 자리에서는 화면이 조금 보이게 앞(+x)을 보는 사람 쪽으로 돌린다 */
const TURN = -0.5;
const PHONE_H =[118, 142];
const TH = 8;
const SHELF_X = 1.62;
/** 선반 판의 높이(작업대 윗면에서) — 맨 위 칸의 제품도 단계 띠에 가리지 않게 낮게 */
const SHELVES = [0.02, 0.28, 0.54, 0.8, 1.06];

/** 층 하나(높이 y0~y0+h)에 드는 가로 범위들: 얇은 조각도 빠지지 않게 겹치는 만큼을 본다 */
function rowAt(polys: V2[][], y0: number, h: number): V2[] {
  const list: V2[] = [];
  for (const p of polys) {
    const lo = Math.min(...p.map((q) => q[1]));
    const hi = Math.max(...p.map((q) => q[1]));
    const over = Math.min(hi, y0 + h) - Math.max(lo, y0);
    // 바닥 판은 첫 층에 언제나 든다
    if (over < Math.min(h, hi - lo) * 0.5 && !(y0 === 0 && lo === 0)) continue;
    const s = slice(p, clamp(y0 + h / 2, lo + 0.01, hi - 0.01));
    if (s) list.push([...s]);
  }
  list.sort((a, b) => a[0] - b[0]);
  const out: V2[] = [];
  for (const s of list) {
    const last = out[out.length - 1];
    if (last && s[0] <= last[1] + 0.3) last[1] = Math.max(last[1], s[1]);
    else out.push(s);
  }
  return out;
}

export class ProductScene {
  readonly group = new THREE.Group();
  /** 시제품(거치대 + 붙은 받침 + 올린 휴대 전화) */
  private proto = new THREE.Group();
  private tip = new THREE.Group();
  private body: LayerStack;
  private prop: LayerStack;
  private phones: THREE.Mesh[] = [];
  private lean = new THREE.Group();
  private head: THREE.Mesh;
  private rail: THREE.Mesh;
  private ghost: THREE.LineSegments;
  private band: Board;
  private shelf: THREE.InstancedMesh;
  private stage = 0;
  private hp: V2 = [0.3, 0.72];
  private d: Proto | null = null;

  constructor(c: Ctx) {
    const g = this.group;
    g.position.copy(ORIGIN);
    g.visible = false;
    g.name = 'mnew:productScene';
    const std = (color: number, roughness: number): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, roughness });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(24, 11).rotateX(-Math.PI / 2), std(c.bright ? 0xd9d5e2 : 0x3b3845, 0.9));
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(24, 11).translate(0, 5.5, -1.75), std(c.bright ? 0xe9e6f0 : 0x34313e, 0.95));
    floor.receiveShadow = wall.receiveShadow = true;
    g.add(floor, wall);
    const mesh = (geo: THREE.BufferGeometry, parent: THREE.Object3D = g, mat: THREE.Material = c.M.vc): THREE.Mesh => {
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = m.receiveShadow = true;
      parent.add(m);
      return m;
    };
    // 작업대 · 기계 뼈대 · 시험 자리 · 선반
    const shelfG: THREE.BufferGeometry[] = [];
    for (const y of SHELVES) shelfG.push(pbox(COL.wood, 0.86, 0.03, 0.5, SHELF_X, DESK + y, -0.2));
    for (const x of [-0.44, 0.44]) shelfG.push(pbox(COL.woodDark, 0.03, 1.1, 0.5, SHELF_X + x, DESK + 0.55, -0.2));
    mesh(join([
      pbox(COL.wood, 4.5, 0.06, 1.5, 0.1, DESK - 0.03, 0),
      ...[-1.95, 2.15].flatMap((x) => [-0.6, 0.6].map((z) => pbox(COL.steelDark, 0.08, DESK - 0.06, 0.08, x, (DESK - 0.06) / 2, z))),
      ...frameG(1.0, 1.0, 0.72, 0.045, COL.steel).map((q) => q.translate(PRINT.x, DESK, 0)),
      pbox(COL.steelDark, 0.5, 0.06, 0.4, PRINT.x, DESK + 0.08, 0),
      pbox(COL.bed, 0.8, 0.05, 0.58, PRINT.x, DESK + 0.135, 0),
      ...spoolG(0.15, 0.1, COL.resin).map((q) => q.translate(PRINT.x - 0.72, DESK + 0.62, -0.1)),
      pbox(COL.steelDark, 0.03, 0.62, 0.03, PRINT.x - 0.72, DESK + 0.31, -0.2),
      pbox(COL.steelDark, 0.2, 0.02, 0.2, PRINT.x - 0.72, DESK + 0.01, -0.18),
      pbox(0xcfd8e2, 0.94, 0.03, 0.7, BENCH.x, DESK + 0.015, BENCH.z),
      ...shelfG
    ]));
    this.rail = mesh(join([pbox(COL.steelDark, 0.98, 0.03, 0.035, 0, 0.13, -0.065), pbox(COL.dark, 0.06, 0.06, 0.1, -0.5, 0.13, -0.05), pbox(COL.dark, 0.06, 0.06, 0.1, 0.5, 0.13, -0.05)]));
    this.head = mesh(headG(1.15));
    // 시제품: proto(자리) → tip(뒤로·앞으로 넘어짐) → 거치대와 휴대 전화
    g.add(this.proto);
    this.proto.add(this.tip);
    this.body = new LayerStack(this.tip, c.M.vc);
    this.prop = new LayerStack(this.tip, c.M.vc);
    this.tip.add(this.lean);
    // 휴대 전화: 원점 = 아랫면 뒤 모서리, +y 로 길이, +x 로 두께(화면이 앞)
    this.phones = [0, 1].map((i) => mesh(join([
      pbox(COL.phone, TH * K, PHONE_H[i]! * K, PHONE_W[i]! * K, (TH * K) / 2, (PHONE_H[i]! * K) / 2, 0),
      pbox(COL.screen, 0.002, (PHONE_H[i]! - 12) * K, (PHONE_W[i]! - 6) * K, TH * K + 0.001, (PHONE_H[i]! * K) / 2, 0)
    ]), this.lean));
    // 설계 중인 모양(선만)
    this.ghost = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x2f74d8 }));
    this.ghost.position.copy(BENCH);
    this.ghost.rotation.y = TURN;
    g.add(this.ghost);
    // 단계 띠
    this.band = new Board(1600, 330, 3.7, 0.763, (q, w, h) => this.paintBand(q, w, h));
    this.band.mesh.position.set(0.05, 2.38, -1.7);
    g.add(this.band.mesh);
    // 만든 제품(작게)
    const mini = join(polyList(standPolys(60, 6)).map((p) => paint(plate(p, 66).scale(0.0012, 0.0012, 0.0012), COL.resin)));
    this.shelf = new THREE.InstancedMesh(mini, c.M.vc, 90);
    this.shelf.castShadow = true;
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < 90; i++) {
      // 앞줄부터, 가운데 선반부터 채운다
      const row = [2, 1, 3, 0, 4][Math.floor(i / 5) % 5]!;
      const z = 0.0 - Math.floor(i / 25) * 0.11;
      m4.makeTranslation(SHELF_X - 0.32 + (i % 5) * 0.16, DESK + SHELVES[row]! + 0.015, z);
      this.shelf.setMatrixAt(i, m4);
    }
    this.shelf.instanceMatrix.needsUpdate = true;
    this.shelf.frustumCulled = false;
    g.add(this.shelf);
    const L = X.labels;
    const color = B_COLOR;
    g.add(tagSheet([
      { text: L.printer, pos: [PRINT.x, DESK - 0.07, 0.77], color },
      { text: L.bench, pos: [BENCH.x, DESK - 0.07, 0.77], color },
      { text: L.shelf, pos: [SHELF_X, DESK - 0.07, 0.77], color }
    ], 0.07));
    // 조명: 방의 것과 따로(들어가면 방의 조명은 꺼진다)
    g.add(new THREE.HemisphereLight(0xffffff, 0xb0a8c0, c.bright ? 2.2 : 1.3));
    const sun = new THREE.DirectionalLight(0xfff8f0, c.bright ? 2.4 : 1.6);
    sun.position.set(1.4, 4.2, 3.2);
    sun.target.position.set(0, 0.8, 0);
    if (c.kit.quality === 'high') {
      sun.castShadow = true;
      sun.shadow.mapSize.set(1024, 1024);
      sun.shadow.bias = -0.0004;
      sun.shadow.normalBias = 0.02;
      const s = sun.shadow.camera;
      s.left = -2.8;
      s.right = 2.8;
      s.top = 2.4;
      s.bottom = -1.6;
      s.near = 0.5;
      s.far = 9;
    }
    g.add(sun, sun.target);
    // 안내선 기하를 처음부터 채워 둔다(빈 기하를 그리지 않게)
    this.sketch({ width: 60, angle: 60, base: 6 });
    this.rest();
  }

  rest(): void {
    this.d = null;
    this.body.progress(0);
    this.prop.progress(0);
    this.proto.position.copy(PRINT);
    this.clearTest();
    this.hp = [0.3, 0.72];
    this.produce(0);
    this.setStage(0);
    this.ghost.visible = false;
  }
  setStage(i: number): void {
    this.ghost.visible = i === 1;
    if (this.stage !== i) {
      this.stage = i;
      this.band.redraw();
    }
  }
  produce(n: number): void {
    this.shelf.count = n;
    this.shelf.visible = n > 0;
  }
  /** 설계 중인 거치대의 모서리 선 */
  sketch(d: Design): void {
    const pos: number[] = [];
    const z = (d.width / 2) * K;
    for (const p of polyList(standPolys(d.angle, d.base))) {
      p.forEach(([x, y], i) => {
        const [x2, y2] = p[(i + 1) % p.length]!;
        for (const s of [-z, z]) pos.push(x * K, y * K, s, x2 * K, y2 * K, s);
        pos.push(x * K, y * K, -z, x * K, y * K, z);
      });
    }
    this.ghost.geometry.dispose();
    this.ghost.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  }
  private clearTest(): void {
    this.proto.rotation.y = 0;
    this.tip.position.set(0, 0, 0);
    this.tip.rotation.set(0, 0, 0);
    this.lean.visible = false;
  }

  /** 시제품을 아래부터 쌓는다 */
  print(mv: Moves, d: Design & Setup, then: () => void): void {
    this.d = { ...d, attached: d.support, tested: false };
    const h = d.layer * 2;
    const p = standPolys(d.angle, d.base);
    const polys = polyList(p);
    const top = Math.max(...polys.flat().map((q) => q[1]));
    const n = Math.ceil(top / h - 0.3);
    const scale = (r: V2[]): V2[] => r.map(([a, b]): V2 => [a * K, b * K]);
    const rows: Row[] = [];
    const under: Row[] = [];
    const y0 = p.ledge[0]![1];
    const end = p.ledge[1]![0];
    for (let i = 0; i < n; i++) {
      rows.push({ spans: scale(rowAt(polys, i * h, h)) });
      const cols: V2[] = [];
      const y = (i + 0.5) * h;
      // 바닥 판 위에서 턱 밑면까지만 세우는 가는 기둥들
      if (d.support && y > d.base && y < y0) for (let x = frontX(d.angle, d.base, y0) + 2.5; x < end; x += 4.2) if (x - 1.2 > frontX(d.angle, d.base, y) + 0.5) cols.push([x - 0.8, x + 0.8]);
      under.push({ spans: scale(cols) });
    }
    this.body.set(rows, h * K, d.width * K, COL.resin);
    this.prop.set(under, h * K, d.width * 0.94 * K, COL.support);
    this.prop.mesh.position.set(0, 0, 0);
    this.proto.position.copy(PRINT);
    this.clearTest();
    const lx = frontX(d.angle, d.base, y0);
    const drop = d.support ? 0 : 11 * K;
    mv.add(1.8 + 3.2 / d.layer, (k) => {
      const u = k * n;
      this.body.progress(u);
      this.prop.progress(u);
      const mid = u * h < d.base + 2 ? (REAR + FRONT) / 2 : lerp(8, -34, k);
      this.hp = [(mid + Math.sin(u * 5) * (u * h < d.base + 2 ? 44 : 10)) * K, (Math.ceil(u) * h + 0.6) * K];
      if (drop) {
        const q = clamp((k * top - y0) / 14, 0, 1);
        this.body.sag((x, y) => (y > (y0 - 1) * K && y < (y0 + 13) * K && x > (lx + 1) * K ? drop * q * Math.pow((x / K - lx) / (end - lx), 1.5) : 0));
      }
    });
    mv.add(0.4, (k) => (this.hp = [lerp(this.hp[0], 0.3, k), lerp(this.hp[1], 0.72, k)]), then);
  }
  peel(mv: Moves, then: () => void): void {
    mv.add(1.0, (k) => this.prop.mesh.position.set(0.42 * k, Math.sin(k * Math.PI) * 0.06 - 0.0 * k, 0.2 * k), () => {
      this.prop.progress(0);
      this.prop.mesh.position.set(0, 0, 0);
      if (this.d) this.d.attached = false;
      then();
    });
  }
  /** 시험: 시제품을 옮기고 휴대 전화를 올려 살짝 건드린다. 모자란 점마다 다르게 무너진다 */
  test(mv: Moves, who: number, faults: Fault[], then: () => void): void {
    const d = this.d!;
    const has = (f: Fault): boolean => faults.includes(f);
    const from = this.proto.position.clone();
    if (from.distanceTo(BENCH) > 0.01)
      mv.add(1.1, (k) => {
        // 기계 앞으로 꺼낸 뒤 옆으로 옮긴다(기둥을 지나가지 않게)
        const a = Math.min(1, k / 0.45);
        const b = clamp((k - 0.35) / 0.65, 0, 1);
        this.proto.position.set(lerp(from.x, BENCH.x, b), lerp(from.y, BENCH.y, b), from.z + 0.95 * a * (1 - b) + BENCH.z * b);
        this.proto.rotation.y = TURN * b;
      });
    const ly = ledgeTop(d.base);
    const x0 = frontX(d.angle, d.base, ly) * K;
    const tilt = (90 - d.angle) * RAD;
    const set = (x: number, y: number, rz: number, rx = 0): void => {
      this.lean.position.set(x, y, 0);
      this.lean.rotation.set(rx, 0, rz);
    };
    mv.add(0.9, (k) => {
      this.lean.visible = true;
      this.phones.forEach((m, i) => (m.visible = i === who));
      // 앞 위에서 내려와 턱 위에 얹히고 기대는 판에 닿는다
      set(x0 + 0.16 * (1 - k), ly * K + 0.4 * (1 - k), tilt);
    });
    // 살짝 건드리기
    mv.add(0.7, (k) => (this.tip.rotation.z = Math.sin(k * Math.PI * 4) * 0.018 * (1 - k)));
    if (has('thin'))
      mv.add(0.8, (k) => this.body.sag((x) => -k * 9 * K * Math.pow((x / K - REAR) / (FRONT - REAR), 2)));
    if (has('narrow')) mv.add(0.8, (k) => set(x0, ly * K, tilt, 0.24 * k));
    if (has('droop'))
      mv.add(0.8, (k) => set(x0 + 9 * K * k, (ly - 7 * k) * K, tilt + 0.1 * k, has('narrow') ? 0.24 : 0));
    // 뒤 아래 모서리를 축으로 넘어가, 휴대 전화 윗모서리나 기대는 판 끝이 상에 닿는 데서 멈춘다
    const H = PHONE_H[who]!;
    const back: V2[] = [standPolys(d.angle, d.base).rest[1]!, [frontX(d.angle, d.base, ly) - Math.sin(tilt) * H, ly + Math.cos(tilt) * H]];
    const down = Math.min(...back.map(([x, y]) => Math.PI - Math.atan2(y, x - REAR)));
    if (has('rear'))
      mv.add(0.9, (k) => {
        const a = down * k * k;
        const px = REAR * K;
        this.tip.rotation.z = a;
        this.tip.position.set(px - px * Math.cos(a), -px * Math.sin(a), 0);
      });
    else if (has('front')) {
      const s = { x: 0, y: 0, z: 0 };
      mv.add(0.02, () => Object.assign(s, { x: this.lean.position.x, y: this.lean.position.y, z: this.lean.rotation.z }));
      const fall = (FRONT + 4) * K;
      mv.add(1.0, (k) => {
        // 휴대 전화가 턱을 넘어 앞으로 쓰러져 상 위에 눕는다(화면이 아래)
        const q = k * k;
        set(lerp(s.x, fall, k), lerp(s.y, TH * K + 0.001, q), lerp(s.z, -Math.PI / 2, q));
      });
    }
    mv.add(0.3, () => undefined, then);
  }
  /** 「가까이 보기」가 바라볼 x(시제품이 있는 자리) */
  focusAt(): number {
    return this.proto.position.x;
  }
  update(): void {
    this.head.position.set(PRINT.x + this.hp[0], PRINT.y + this.hp[1], 0);
    this.rail.position.set(PRINT.x, PRINT.y + this.hp[1], 0);
  }

  private paintBand(g: CanvasRenderingContext2D, w: number, h: number): void {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, w, h);
    const cw = (w - 60) / 5;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    X.stages.forEach((t, i) => {
      const x = 30 + i * cw;
      const on = i === this.stage;
      g.fillStyle = on ? '#f2c230' : i < this.stage ? '#bfe0c4' : '#e3e6ee';
      roundRect(g, x + 6, 34, cw - 50, 130, 20);
      g.fill();
      g.fillStyle = '#23262c';
      g.font = `900 46px ${FONT}`;
      g.fillText(t, x + 6 + (cw - 50) / 2, 100);
      if (i < 4) {
        g.fillStyle = '#59616a';
        g.beginPath();
        g.moveTo(x + cw - 38, 80);
        g.lineTo(x + cw - 4, 100);
        g.lineTo(x + cw - 38, 120);
        g.fill();
      }
    });
    // 시제품 → 설계로 되돌아가는 화살표
    const a = 30 + 2.42 * cw;
    const b = 30 + 1.42 * cw;
    g.strokeStyle = '#d0562e';
    g.lineWidth = 11;
    g.beginPath();
    g.moveTo(a, 178);
    g.lineTo(a, 228);
    g.lineTo(b, 228);
    g.lineTo(b, 200);
    g.stroke();
    g.fillStyle = '#d0562e';
    g.beginPath();
    g.moveTo(b - 24, 204);
    g.lineTo(b, 172);
    g.lineTo(b + 24, 204);
    g.fill();
    g.font = `800 36px ${FONT}`;
    g.fillText(X.back, (a + b) / 2, 278);
  }
}

/** 관 안 마당의 큰 모형: 쌓는 기계(거치대를 반쯤 쌓은 모습)와 다 만든 거치대에 올린 휴대 전화. 가운데 바닥 = 원점 */
export function yardModel(): THREE.BufferGeometry {
  const S = 0.0112;
  const polys = polyList(standPolys(60, 6));
  const cut: THREE.BufferGeometry[] = [];
  const DX = -1.55;
  const h = 5;
  for (let i = 0; i < 9; i++) for (const [a, b] of rowAt(polys, i * h, h)) {
    cut.push(pbox(COL.resin, (b - a) * S, h * S * 0.78, 70 * S, DX + ((a + b) / 2) * S, 0.74 + (i + 0.6) * h * S, 0), pbox(COL.resin, (b - a) * S - 0.014, h * S * 0.22, 70 * S - 0.014, DX + ((a + b) / 2) * S, 0.74 + (i + 0.1) * h * S, 0));
  }
  const y = 6 + 25;
  // 턱 아래 받침 기둥
  for (let x = frontX(60, 6, 26) + 3; x < frontX(60, 6, 26) + 20; x += 5) cut.push(pbox(COL.support, 0.02, 20 * S, 60 * S, DX + x * S, 0.74 + 16 * S, 0));
  const lean = (90 - 60) * RAD;
  const BXX = 1.45;
  const phone = [pbox(COL.phone, 9 * S, 140 * S, 72 * S, 4.5 * S, 70 * S, 0), pbox(COL.screen, 0.004, 128 * S, 66 * S, 9 * S + 0.002, 70 * S, 0)].map((g) => g.rotateZ(lean).translate(frontX(60, 6, y) * S, 0, 0).rotateY(TURN).translate(BXX, 0.6 + y * S, 0));
  return join([
    ...frameG(2.1, 2.3, 1.5, 0.08, COL.steel).map((g) => g.translate(DX, 0, 0)),
    pbox(COL.steelDark, 1.1, 0.6, 0.9, DX, 0.35, 0),
    pbox(COL.bed, 1.7, 0.08, 1.2, DX, 0.7, 0),
    ...cut,
    pbox(COL.wood, 2.4, 0.06, 1.5, BXX, 0.57, 0),
    ...[-1.1, 1.1].flatMap((x) => [-0.65, 0.65].map((z) => pbox(COL.steelDark, 0.08, 0.54, 0.08, BXX + x, 0.27, z))),
    ...polys.map((p) => paint(plate(p, 70).scale(S, S, S).rotateY(TURN).translate(BXX, 0.6, 0), COL.resin)),
    ...phone
  ]);
}
/** 마당 기계의 머리가 움직일 자리: 기계 가운데 x, 지금 쌓인 층 윗면 높이 */
export const YARD_HEAD = { x: -1.55, y: 0.74 + 45 * 0.0112 };
