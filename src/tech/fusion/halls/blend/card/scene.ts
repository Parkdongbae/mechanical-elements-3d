// ★ 기술 카드 합치기의 작업대(CardRig)와 전용 장면(buildCardScene).
// 작업대: 뒤쪽 카드 꽂이(15장) → 앞 합치기 판의 카드 칸 셋 → 갈래 색 띠 → 꼬임 고리 → 유리 돔 안의 결과 모형. 오른쪽 뒤 판에 문제·기술·더 나아지는 점.
// 같은 CardRig 를 방 안 공방(겉모습)과 전용 장면이 함께 쓴다. 카드 앞면 15장은 기하 하나(그리기 호출 1)이고, 꽂이 ↔ 칸 사이를 오간다.
// 그리기 호출(작업대): 카드 앞 1 · 카드 뒤 1 · 띠 1 · 손잡이 1 · 돔 1 · 결과 모형 1~2 · 판 1 + 고정된 것(칠 1 · 이름표).

import * as THREE from 'three';
import { type Ctx, BAND, Board, TagBag, canvasTex, clamp01, ease, paint as dye, A_COLOR } from '../common';
import { CARD, STATIONS } from '../data';
import { type Pt, Strands, boardBg, boardBox, boardDot, boardText, mergeGeos, pBall, pBox, pCyl, pRod, strandG } from '../kit';
import { HUBS, bladesG, droneG, fridgeDoorG, fridgeG, handPhoneG, nanoG, watchG } from '../models';
import { BAND_ORDER } from '../bands';
import { fnIcon } from '../a/phone';
import { css } from '../../../../../musk/kit/text';

export const ORIGIN = new THREE.Vector3(0, 0, 110);
const L = STATIONS['blend-card'].labels;
const NC = CARD.cards.length;
const CW = 0.29;
const CH = 0.36;
const TOP = 0.8;
/** 카드 칸 셋 */
const SLOT: Pt[] = [
  [-1.22, 1.215, -0.06],
  [-0.86, 1.215, -0.06],
  [-0.5, 1.215, -0.06]
];
const RING_X = 0.28;
const DOME: Pt = [1.42, TOP + 0.06, 0.05];

/** 카드 그림(가운데 cx, cy, 크기 s) — 흰 선 */
function icon(q: CanvasRenderingContext2D, i: number, cx: number, cy: number, s: number): void {
  const w = '#ffffff';
  if (i === 2) return fnIcon(q, 1, cx, cy, s, w);
  if (i === 12) return fnIcon(q, 3, cx, cy, s, w);
  q.save();
  q.translate(cx, cy);
  q.strokeStyle = q.fillStyle = w;
  q.lineCap = q.lineJoin = 'round';
  q.lineWidth = s * 0.1;
  const line = (...p: number[]): void => {
    q.beginPath();
    for (let k = 0; k < p.length; k += 2) (k ? q.lineTo : q.moveTo).call(q, p[k]! * s, p[k + 1]! * s);
    q.stroke();
  };
  const arc = (x: number, y: number, r: number, a = 0, b = 7): void => {
    q.beginPath();
    q.arc(x * s, y * s, r * s, a, b);
    q.stroke();
  };
  const dot = (x: number, y: number, r: number): void => boardDot(q, x * s, y * s, r * s, w);
  if (i === 0) {
    line(-0.32, -0.3, 0.32, 0.3);
    line(-0.32, 0.3, 0.32, -0.3);
    for (const [x, y] of [[-0.34, -0.32], [0.34, -0.32], [-0.34, 0.32], [0.34, 0.32]] as const) arc(x, y, 0.15);
    dot(0, 0, 0.13);
  } else if (i === 1) {
    boardBox(q, -0.48 * s, -0.26 * s, 0.62 * s, 0.52 * s, 0.1 * s, '', w, s * 0.1);
    q.beginPath();
    q.moveTo(0.24 * s, 0);
    q.lineTo(0.48 * s, -0.22 * s);
    q.lineTo(0.48 * s, 0.22 * s);
    q.closePath();
    q.fill();
  } else if (i === 3) {
    q.beginPath();
    q.moveTo(0, 0.4 * s);
    q.bezierCurveTo(-0.75 * s, -0.1 * s, -0.36 * s, -0.55 * s, 0, -0.2 * s);
    q.bezierCurveTo(0.36 * s, -0.55 * s, 0.75 * s, -0.1 * s, 0, 0.4 * s);
    q.stroke();
    line(-0.24, 0, -0.08, 0, 0, -0.14, 0.08, 0.12, 0.14, 0, 0.26, 0);
  } else if (i === 4) {
    boardBox(q, -0.25 * s, -0.46 * s, 0.5 * s, 0.92 * s, 0.1 * s, '', w, s * 0.1);
    line(-0.07, 0.31, 0.07, 0.31);
  } else if (i === 5) {
    dot(-0.3, 0, 0.13);
    for (const r of [0.3, 0.5, 0.7]) arc(-0.3, 0, r, -0.7, 0.7);
  } else if (i === 6) {
    line(0, -0.32, -0.36, 0.28, 0.36, 0.28, 0, -0.32);
    for (const [x, y] of [[0, -0.32], [-0.36, 0.28], [0.36, 0.28]] as const) dot(x, y, 0.15);
  } else if (i === 7) {
    boardBox(q, -0.27 * s, -0.27 * s, 0.54 * s, 0.54 * s, 0.07 * s, '', w, s * 0.1);
    for (const k of [-0.15, 0.15]) {
      line(k, -0.27, k, -0.45);
      line(k, 0.27, k, 0.45);
      line(-0.27, k, -0.45, k);
      line(0.27, k, 0.45, k);
    }
    dot(0, 0, 0.1);
  } else if (i === 8) {
    dot(0, 0, 0.1);
    for (let k = 0; k < 6; k++) dot(Math.cos(k * 1.047) * 0.34, Math.sin(k * 1.047) * 0.34, 0.08);
    for (let k = 0; k < 3; k++) line(Math.cos(k * 1.047) * 0.34, Math.sin(k * 1.047) * 0.34, -Math.cos(k * 1.047) * 0.34, -Math.sin(k * 1.047) * 0.34);
  } else if (i === 9) {
    for (const g of [1, -1]) {
      const p: number[] = [];
      for (let k = 0; k <= 20; k++) p.push(Math.sin((k / 20) * Math.PI * 2) * 0.22 * g, -0.46 + (k / 20) * 0.92);
      line(...p);
    }
    for (const y of [-0.3, -0.18, 0.18, 0.3]) line(-0.16, y, 0.16, y);
  } else if (i === 10) {
    line(0, 0.46, 0, -0.1);
    dot(0, -0.12, 0.09);
    for (const r of [0.24, 0.42]) {
      arc(0, -0.12, r, -0.7, 0.7);
      arc(0, -0.12, r, Math.PI - 0.7, Math.PI + 0.7);
    }
    line(-0.2, 0.46, 0.2, 0.46);
  } else if (i === 11) {
    boardBox(q, -0.36 * s, -0.22 * s, 0.72 * s, 0.56 * s, 0.12 * s, '', w, s * 0.1);
    dot(-0.15, 0.04, 0.07);
    dot(0.15, 0.04, 0.07);
    line(0, -0.22, 0, -0.42);
    dot(0, -0.44, 0.07);
  } else if (i === 13) {
    line(-0.46, 0, 0, -0.42, 0.46, 0);
    line(-0.32, -0.06, -0.32, 0.42, 0.32, 0.42, 0.32, -0.06);
    line(-0.06, 0.42, -0.06, 0.14, 0.12, 0.14, 0.12, 0.42);
  } else {
    for (const y of [-0.3, 0, 0.3]) {
      q.beginPath();
      q.ellipse(0, y * s, 0.36 * s, 0.13 * s, 0, 0, y < -0.2 ? 7 : Math.PI);
      q.stroke();
    }
    line(-0.36, -0.3, -0.36, 0.3);
    line(0.36, -0.3, 0.36, 0.3);
  }
  q.restore();
}

/** 카드 앞면 15장이 든 그림(4 × 4 칸). 방 안 공방과 전용 장면이 함께 쓴다 */
function atlas(): THREE.CanvasTexture {
  const w = 256;
  const h = 318;
  return canvasTex(w * 4, h * 4, (q) => {
    CARD.cards.forEach((k, i) => {
      const x = (i % 4) * w;
      const y = Math.floor(i / 4) * h;
      q.fillStyle = css(BAND[k.band].color);
      q.fillRect(x, y, w, h);
      boardBox(q, x + 10, y + 206, w - 20, h - 216, 14, '#fffaf2');
      icon(q, i, x + w / 2, y + 104, 140);
      boardText(q, k.name, x + w / 2, y + 256, 52, '#2a2230', 'center', w - 36);
    });
  });
}

export interface RigView {
  /** 고른 카드(차례대로 세 칸) */
  picks: number[];
  /** 꽂이에 보이는 카드(없으면 모두) */
  deck: number[];
  /** idle 카드만 꽂음 · try 합쳐 보는 중(뒤에 풀림) · joined 꼬여서 결과가 나옴 */
  mode: 'idle' | 'try' | 'joined';
  /** 결과 모형: 0~3 사례, 4 새 아이디어 */
  result: number;
  problem: string;
  better: string;
}

export class CardRig {
  readonly group = new THREE.Group();
  /** 움직이지 않는 것(방 안 공방에서는 정적 묶음으로 옮긴다) */
  readonly fixed = new THREE.Group();
  private o = new THREE.Object3D();
  private front: THREE.Mesh;
  private fpos: THREE.BufferAttribute;
  private backs: THREE.InstancedMesh;
  private at: THREE.Vector3[] = [];
  private tilt: number[] = [];
  private seen: number[] = [];
  private strands: Strands | null = null;
  private ribbon: THREE.Mesh;
  private crank: THREE.Mesh;
  private key = '';
  private tw = 0;
  private ln = 0;
  private spin = 0;
  private rise = 0;
  private results: THREE.Group[] = [];
  private blades: THREE.InstancedMesh;
  private board: Board;
  private bkey = '';
  v: RigView = { picks: [], deck: [], mode: 'idle', result: 0, problem: '', better: '' };

  constructor(c: Ctx, tex: THREE.Texture, tags: boolean) {
    const M = c.M;
    const W1 = 0xb98a5a;
    const W2 = 0x7a553a;
    const g: THREE.BufferGeometry[] = [
      // 작업대
      pBox(W1, 4.0, 0.07, 1.25, 0, TOP - 0.035, 0),
      pBox(W2, 3.8, 0.12, 0.05, 0, TOP - 0.13, 0.55),
      pBox(W2, 3.8, 0.12, 0.05, 0, TOP - 0.13, -0.55),
      ...[-1.88, 1.88].flatMap((x) => [-0.54, 0.54].map((z) => pBox(W2, 0.09, TOP - 0.07, 0.09, x, (TOP - 0.07) / 2, z))),
      // 합치기 판(카드 칸 셋이 선 단) — 칸 앞의 틈에서 띠가 나온다
      pBox(0xf4e4ea, 1.22, 0.2, 0.26, -0.86, TOP + 0.1, -0.02),
      pBox(W2, 1.26, 0.025, 0.3, -0.86, TOP + 0.2125, -0.02),
      ...SLOT.flatMap(([x]) => [pBox(0x4a2a3a, 0.2, 0.03, 0.006, x, TOP + 0.12, 0.112), pBox(0x4a2a3a, 0.3, 0.012, 0.05, x, TOP + 0.226, -0.06)]),
      // 꼬임 고리와 받침
      pBox(W2, 0.12, 0.03, 0.4, RING_X, TOP + 0.015, 0.28),
      pRod(W2, [RING_X, TOP + 0.02, 0.44], [RING_X, TOP + 0.24, 0.44], 0.018),
      pRod(W2, [RING_X, TOP + 0.02, 0.12], [RING_X, TOP + 0.24, 0.12], 0.018),
      // 돔 받침
      pCyl(W2, 0.42, 0.05, 'y', DOME[0], TOP + 0.025, DOME[2], 44),
      pCyl(0xf4e4ea, 0.37, 0.02, 'y', DOME[0], TOP + 0.055, DOME[2], 44),
      // 카드 꽂이: 뒤에 세운 판과 줄 셋
      pBox(0xf1e4d6, 1.86, 1.32, 0.03, -1.0, 2.0, -0.74),
      pBox(W2, 1.94, 0.05, 0.06, -1.0, 2.68, -0.74),
      pBox(W2, 0.05, 2.7, 0.06, -1.95, 1.35, -0.74),
      pBox(W2, 0.05, 2.7, 0.06, -0.05, 1.35, -0.74),
      ...[0, 1, 2].map((r) => pBox(W2, 1.86, 0.02, 0.07, -1.0, 2.62 - r * 0.42 - CH - 0.012, -0.695)),
      // 판 다리
      pBox(W2, 0.05, 2.7, 0.05, 0.34, 1.35, -0.77),
      pBox(W2, 0.05, 2.7, 0.05, 1.86, 1.35, -0.77),
      pBox(W2, 1.72, 1.16, 0.03, 1.1, 2.08, -0.745)
    ];
    const ring = new THREE.TorusGeometry(0.15, 0.018, 12, 40);
    ring.rotateY(Math.PI / 2);
    ring.translate(RING_X, TOP + 0.24, 0.28);
    g.push(dye(ring, 0xc8507e));
    this.fixed.add(new THREE.Mesh(mergeGeos(g), M.paint));
    this.group.add(this.fixed);

    // 카드 앞면: 네모 15개짜리 기하 하나
    const pos = new Float32Array(NC * 12);
    const uv = new Float32Array(NC * 8);
    const idx: number[] = [];
    for (let i = 0; i < NC; i++) {
      const x = (i % 4) / 4;
      const y = 1 - (Math.floor(i / 4) + 1) / 4;
      uv.set([x, y + 0.25, x + 0.25, y + 0.25, x, y, x + 0.25, y], i * 8);
      const o = i * 4;
      idx.push(o, o + 2, o + 1, o + 2, o + 3, o + 1);
      this.at.push(this.home(i));
      this.tilt.push(0);
      this.seen.push(1);
    }
    const fg = new THREE.BufferGeometry();
    this.fpos = new THREE.BufferAttribute(pos, 3);
    fg.setAttribute('position', this.fpos);
    fg.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    fg.setIndex(idx);
    this.front = new THREE.Mesh(fg, new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, color: c.bright ? 0xffffff : 0xdddddd }));
    this.front.frustumCulled = false;
    this.backs = new THREE.InstancedMesh(pBox(0xf4ece0, CW + 0.012, CH + 0.012, 0.012), M.paint, NC);
    this.backs.frustumCulled = false;
    // 띠
    this.ribbon = new THREE.Mesh(new THREE.BufferGeometry(), M.ribbon);
    this.ribbon.visible = false;
    this.ribbon.frustumCulled = false;
    // 손잡이(꼬는 만큼 돈다)
    this.crank = new THREE.Mesh(mergeGeos([pCyl(0xe8c23a, 0.05, 0.03, 'z', 0, 0, 0, 24), pRod(0xe8c23a, [0, 0, 0.01], [0.1, 0, 0.01], 0.012), pRod(0x7a553a, [0.1, 0, 0], [0.1, 0, 0.09], 0.018)]), M.paint);
    this.crank.position.set(RING_X, TOP + 0.24, 0.475);
    // 돔과 결과 모형
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.36, 36, 20, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.7, 1), M.glass);
    dome.position.set(DOME[0], TOP + 0.065, DOME[2]);
    dome.renderOrder = 2;
    const put = (list: THREE.BufferGeometry[], k: number, y = 0): THREE.Group => {
      const q = new THREE.Group();
      q.position.set(DOME[0], TOP + 0.066 + y, DOME[2]);
      q.scale.setScalar(k);
      q.add(new THREE.Mesh(mergeGeos(list), M.paint));
      q.visible = false;
      this.group.add(q);
      return q;
    };
    const door = fridgeDoorG();
    door.rotateY(-1.7);
    door.translate(-0.17, 0, 0.13);
    const nano = nanoG();
    nano.scale(1.9, 1.9, 1.9);
    nano.translate(0, 0.28, 0);
    const bulb = [pBall(0xffe08a, 0.13, 0, 0.3, 0), pCyl(0xffe08a, 0.07, 0.08, 'y', 0, 0.19, 0, 24, 0.05), pCyl(0x9aa0a6, 0.052, 0.09, 'y', 0, 0.12, 0, 24), pCyl(0x59626c, 0.03, 0.03, 'y', 0, 0.06, 0, 20), pCyl(W2, 0.12, 0.045, 'y', 0, 0.0225, 0, 28)];
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      bulb.push(pRod(0xe8c23a, [Math.cos(a) * 0.17, 0.3 + Math.sin(a) * 0.17, 0], [Math.cos(a) * 0.215, 0.3 + Math.sin(a) * 0.215, 0], 0.008));
    }
    this.results = [put([droneG()], 0.78), put([watchG().translate(-0.07, 0, 0.07), handPhoneG(0.26).translate(0.13, 0, -0.1)], 1.05), put([fridgeG(), door], 0.82), put([nano, pRod(W2, [0, 0, 0], [0, 0.2, 0], 0.01), pCyl(W2, 0.1, 0.03, 'y', 0, 0.015, 0, 24)], 1), put(bulb, 1.05)];
    this.blades = new THREE.InstancedMesh(bladesG(), M.paint, 4);
    this.blades.frustumCulled = false;
    this.results[0]!.add(this.blades);
    // 뒤 판
    this.board = new Board(1100, 720, 1.64, 1.0735, (q, w, h) => this.drawBoard(q, w, h));
    this.board.mesh.position.set(1.1, 2.08, -0.727);
    this.group.add(this.front, this.backs, this.ribbon, this.crank, dome, this.board.mesh);
    if (tags) {
      const bag = new TagBag(0.08);
      bag.add(L.rack!, [-1.0, 2.79, -0.7], { color: A_COLOR });
      bag.add(L.slots!, [-0.86, TOP + 0.055, 0.5], { color: A_COLOR });
      bag.add(L.rope!, [RING_X + 0.4, TOP + 0.055, 0.56], { color: A_COLOR });
      bag.add(L.dome!, [DOME[0], TOP + 0.055, 0.58], { color: A_COLOR });
      bag.flush(this.group, 'blend:cardTags');
    }
    this.placeCards();
  }

  /** 꽂이 자리 */
  private home(i: number): THREE.Vector3 {
    return new THREE.Vector3(-1.72 + (i % 5) * 0.36, 2.62 - Math.floor(i / 5) * 0.42 - CH / 2, -0.69);
  }

  private drawBoard(q: CanvasRenderingContext2D, w: number, h: number): void {
    const v = this.v;
    const B = CARD.board;
    boardBg(q, w, h, '#2e1c27');
    const row = (y: number, label: string, hh: number): void => {
      boardBox(q, 24, y, w - 48, hh, 24, 'rgba(255,255,255,.08)');
      boardText(q, label, 52, y + 38, 38, '#f0a9c4');
    };
    const two = (text: string, y: number, size: number, max: number): void => {
      q.font = `800 ${size}px sans-serif`;
      if (q.measureText(text).width <= max) return boardText(q, text, 52, y + 26, size, '#ffffff', 'left', max);
      const ws = text.split(' ');
      let a = '';
      let i = 0;
      while (i < ws.length && q.measureText(`${a} ${ws[i]!}`).width <= max) a = `${a} ${ws[i++]!}`.trim();
      boardText(q, a, 52, y, size, '#ffffff', 'left', max);
      boardText(q, ws.slice(i).join(' '), 52, y + size * 1.2, size, '#ffffff', 'left', max);
    };
    row(22, B.problem, 200);
    if (v.problem) two(v.problem, 118, 54, w - 104);
    row(242, B.tech, 200);
    const n = Math.max(1, v.picks.length);
    v.picks.forEach((p, i) => {
      const k = CARD.cards[p]!;
      const bw = (w - 104 - (n - 1) * 44) / Math.max(2, n);
      const x = 52 + i * (bw + 44);
      boardBox(q, x, 316, bw, 100, 20, css(BAND[k.band].color));
      boardText(q, k.name, x + bw / 2, 366, 52, '#ffffff', 'center', bw - 24);
      if (i) boardText(q, '+', x - 22, 366, 60, '#ffffff', 'center');
    });
    row(462, B.better, 236);
    if (v.better) two(v.better, 570, 54, w - 104);
    else boardText(q, B.wait, 52, 590, 44, 'rgba(255,255,255,.45)', 'left', w - 104);
  }

  /** 카드 앞면 네모와 뒤판을 지금 자리에 놓는다 */
  private placeCards(): void {
    const v = new THREE.Vector3();
    for (let i = 0; i < NC; i++) {
      const o = this.o;
      o.position.copy(this.at[i]!);
      o.rotation.set(this.tilt[i]!, 0, 0);
      o.scale.setScalar(Math.max(1e-4, this.seen[i]!));
      o.updateMatrix();
      this.backs.setMatrixAt(i, o.matrix);
      [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([x, y], k) => {
        v.set((x! * CW) / 2, (y! * CH) / 2, 0.0075).applyMatrix4(o.matrix);
        this.fpos.setXYZ(i * 4 + k, v.x, v.y, v.z);
      });
    }
    this.fpos.needsUpdate = true;
    this.backs.instanceMatrix.needsUpdate = true;
  }

  private strandKey(): void {
    const v = this.v;
    const k = v.picks.join(',');
    if (k === this.key) return;
    this.key = k;
    this.ribbon.geometry.dispose();
    this.strands = null;
    this.ribbon.visible = v.picks.length > 0;
    this.ln = Math.min(this.ln, 0.25);
    this.tw = 0;
    if (!v.picks.length) return;
    const n = v.picks.length;
    this.strands = new Strands({
      axis: [
        [-0.42, TOP + 0.13, 0.34],
        [-0.05, TOP + 0.22, 0.31],
        [RING_X, TOP + 0.24, 0.28],
        [0.7, TOP + 0.24, 0.22],
        [0.98, TOP + 0.17, 0.14],
        [1.12, TOP + 0.1, 0.09]
      ],
      colors: v.picks.map((p) => BAND[CARD.cards[p]!.band].color),
      starts: v.picks.map((_, i) => [SLOT[i]![0], TOP + 0.12, 0.118]),
      dir0: [0, 1, 0],
      R: n > 1 ? 0.045 : 0.001,
      w: 0.085,
      w0: 0.1,
      turns: 3.2,
      join: 0.46,
      seg: 90
    });
    this.ribbon.geometry = this.strands.geo;
  }

  update(dt: number, t: number): void {
    const v = this.v;
    this.strandKey();
    // 카드: 고른 것은 칸으로, 나머지는 꽂이로(이 단계에 쓰지 않는 카드는 작아져 사라진다)
    for (let i = 0; i < NC; i++) {
      const k = v.picks.indexOf(i);
      const to = k >= 0 ? new THREE.Vector3(...SLOT[k]!) : this.home(i);
      const p = this.at[i]!;
      const far = p.distanceTo(to);
      p.x = ease(p.x, to.x, dt, 6);
      p.z = ease(p.z, to.z + (far > 0.3 ? 0.25 : 0), dt, 6);
      p.y = ease(p.y, to.y, dt, 6);
      this.tilt[i] = ease(this.tilt[i]!, k >= 0 ? -0.1 : 0, dt, 6);
      this.seen[i] = ease(this.seen[i]!, k >= 0 || !v.deck.length || v.deck.includes(i) ? 1 : 0, dt, 7);
    }
    this.placeCards();
    // 띠: 고르면 고리 앞까지, 합치면 꼬이며 돔까지. 어긋나면 조금 꼬이다 풀린다
    const wantL = v.mode === 'joined' ? 1 : v.mode === 'try' ? 0.66 : 0.5;
    const wantT = v.mode === 'joined' ? 1 : v.mode === 'try' ? 0.4 : 0;
    const was = this.tw;
    this.ln = ease(this.ln, v.picks.length ? wantL : 0, dt, 2.6);
    this.tw = ease(this.tw, wantT, dt, 2.2);
    this.spin += (this.tw - was) * Math.PI * 6;
    this.crank.rotation.z = -this.spin;
    this.strands?.update(this.tw, this.ln);
    // 결과 모형: 띠가 다 온 뒤 떠오른다
    const on = v.mode === 'joined' && this.ln > 0.93;
    this.rise = ease(this.rise, on ? 1 : 0, dt, on ? 3 : 9);
    this.results.forEach((r, i) => {
      r.visible = i === v.result && this.rise > 0.03;
      if (!r.visible) return;
      const base = [0.78, 1.05, 0.82, 1, 1.05][i]!;
      r.scale.setScalar(base * clamp01(this.rise));
      r.position.y = TOP + 0.066 + (i === 0 ? this.rise * (0.17 + Math.sin(t * 2) * 0.012) : 0);
      r.rotation.y = i === 2 ? -0.25 : i === 1 ? 0 : Math.sin(t * 0.7) * 0.35;
    });
    if (this.results[0]!.visible) {
      HUBS.forEach((p, i) => {
        this.o.position.set(p[0], p[1] + 0.008, p[2]);
        this.o.rotation.set(0, (i % 3 === 0 ? 1 : -1) * t * 26 + i, 0);
        this.o.scale.setScalar(1);
        this.o.updateMatrix();
        this.blades.setMatrixAt(i, this.o.matrix);
      });
      this.blades.instanceMatrix.needsUpdate = true;
    }
    const bk = `${v.problem}|${v.picks.join(',')}|${v.better}`;
    if (bk !== this.bkey) {
      this.bkey = bk;
      this.board.redraw();
    }
  }
}

let tex: THREE.CanvasTexture | null = null;
/** 카드 그림(관을 새로 지을 때마다 다시 만든다) */
export function freshAtlas(): THREE.CanvasTexture {
  tex = atlas();
  return tex;
}

export interface CardScene {
  group: THREE.Group;
  rig: CardRig;
}

/** 전용 장면: 둥근 공방(벽 위에 다섯 색 띠) + 작업대 + 빛 */
export function buildCardScene(c: Ctx, t: THREE.Texture): CardScene {
  const M = c.M;
  const g = new THREE.Group();
  g.name = 'blend:cardScene';
  g.position.copy(ORIGIN);
  g.visible = false;
  const wallT = canvasTex(16, 256, (q) => {
    const gr = q.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, c.bright ? '#f6e9e2' : '#3a2a33');
    gr.addColorStop(1, c.bright ? '#ecd6d4' : '#2a1e26');
    q.fillStyle = gr;
    q.fillRect(0, 0, 16, 256);
  });
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 9, 48, 1, true), new THREE.MeshBasicMaterial({ map: wallT, side: THREE.BackSide, toneMapped: false, fog: false }));
  wall.position.y = 4.4;
  const lid = new THREE.Mesh(new THREE.CircleGeometry(9, 48).rotateX(Math.PI / 2).translate(0, 8.9, 0), new THREE.MeshBasicMaterial({ color: c.bright ? 0xf6e9e2 : 0x3a2a33, toneMapped: false, fog: false }));
  const floorG = new THREE.CircleGeometry(9, 48).rotateX(-Math.PI / 2);
  const floor = new THREE.Mesh(dye(floorG, c.bright ? 0xd9b98f : 0x7a5f48), M.paint);
  floor.receiveShadow = true;
  // 벽을 두르는 다섯 띠(로비·관과 같은 색) — 왼쪽은 따로, 오른쪽은 한 가닥
  const arcP = (a: number, r: number, y: number): Pt => [Math.sin(a) * r, y, -Math.cos(a) * r];
  const band = strandG({
    axis: Array.from({ length: 9 }, (_, i) => arcP(-1.7 + i * 0.42, 8.3, 4.2)),
    colors: BAND_ORDER.map((k) => BAND[k].color),
    starts: BAND_ORDER.map((_, i) => arcP(-1.7, 8.3, 4.2 + (i - 2) * 0.62)),
    dir0: [0, 1, 0],
    R: 0.24,
    w: 0.36,
    w0: 0.46,
    turns: 4,
    join: 0.55,
    seg: 200
  });
  // 띠를 감은 실패
  const sp: THREE.BufferGeometry[] = [];
  BAND_ORDER.forEach((k, i) => {
    const a = -1.0 + i * 0.5;
    const [x, , z] = arcP(a, 5.6, 0);
    sp.push(pCyl(0xb98a5a, 0.5, 0.08, 'y', x, 0.04, z, 32), pCyl(BAND[k].color, 0.4, 0.9, 'y', x, 0.5, z, 32), pCyl(0xb98a5a, 0.5, 0.08, 'y', x, 0.99, z, 32));
  });
  g.add(wall, lid, floor, new THREE.Mesh(band, M.ribbon), new THREE.Mesh(mergeGeos(sp), M.paint));
  const hemi = new THREE.HemisphereLight(0xffffff, 0xd8b8a8, c.bright ? 1.9 : 1.5);
  const sun = new THREE.DirectionalLight(0xfff2e0, 2.0);
  sun.position.set(-2.4, 5.4, 4.2);
  sun.target.position.set(0, 1, 0);
  if (c.kit.quality === 'high') {
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.02;
    const k = sun.shadow.camera;
    k.left = k.bottom = -3.2;
    k.right = k.top = 3.2;
    k.near = 1;
    k.far = 16;
  }
  g.add(hemi, sun, sun.target);
  const rig = new CardRig(c, t, true);
  rig.group.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh && !(m.material as THREE.Material).transparent && !(m.material instanceof THREE.MeshBasicMaterial)) m.castShadow = m.receiveShadow = true;
  });
  g.add(rig.group);
  return { group: g, rig };
}
