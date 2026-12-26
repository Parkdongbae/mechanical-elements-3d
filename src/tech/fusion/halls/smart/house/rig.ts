// ★ 온실 모형(관 안 마당과 전용 장면이 함께 쓴다) — 유리 온실 · 토마토 다섯 포기 · 온도 센서 · 제어 상자 · 지붕의 환기창 · 난방기 · 물 주기 관 · 흙,
// 뒤의 하늘(시각에 따라 해와 달이 지나감), 위의 온도 그래프(알맞은 띠 · 온도 선 · 장치가 켜진 때).
// v 만 바꾸면 그대로 움직인다. 전용 장면(buildHouseScene)은 둥근 하늘 방 + 빛.

import * as THREE from 'three';
import { type Ctx, Board, ease, paint as dye, tagSheet, C_COLOR } from '../common';
import { HOUSE, STATIONS } from '../data';
import { type Pt, FlowDots, LampSet, boardBg, boardBox, boardText, mergeGeos, pBox, pCyl, pRod } from '../kit';
import { fruitG, tomatoG } from '../models';
import { BAND, STEPS, type Step, isDay, sunAt } from './sim';

const L = STATIONS['smart-house'].labels;
export const ORIGIN = new THREE.Vector3(0, 0, 110);
/** 온실 치수 */
const HW = 1.8;
const D0 = -0.85;
const D1 = 0.75;
const EAVE = 1.55;
const RIDGE = 2.15;
const ZM = (D0 + D1) / 2;
const SLOPE = Math.atan2(RIDGE - EAVE, D1 - ZM);
const SLEN = Math.hypot(RIDGE - EAVE, D1 - ZM);
const PLANTS = [-1.3, -0.75, -0.2, 0.35, 0.9];
const SENSOR: Pt = [-0.45, 1.42, 0.35];
const BOX: Pt = [2.2, 0.86, 0.35];
const SOIL: Pt = [0.08, 0.5, -0.1];

export interface RigView {
  /** 시각(0~24) */
  h: number;
  vent: boolean;
  heat: boolean;
  water: boolean;
  soil: number;
  /** 신호가 흐르나(센서 → 제어 상자) */
  sense: boolean;
  /** 그래프: 하루 기록(없으면 빈 그림)과 그린 데까지 */
  steps: Step[] | null;
  upTo: number;
  /** 손으로 조절한 점들: [시각, 잰 온도, 움직인 뒤 온도(없으면 null)] */
  hand: [number, number, number | null][];
  useWater: boolean;
}

export class HouseRig {
  readonly group = new THREE.Group();
  /** 움직이지 않는 것(관 안에서는 정적 묶음으로 옮긴다) */
  readonly fixed = new THREE.Group();
  readonly v: RigView = { h: 10, vent: false, heat: false, water: false, soil: 0.5, sense: true, steps: null, upTo: 0, hand: [], useWater: false };
  readonly board: Board;
  private vent: THREE.Mesh;
  private skyM: THREE.MeshBasicMaterial;
  private soilM: THREE.MeshStandardMaterial;
  private coilM: THREE.MeshBasicMaterial;
  private sun: THREE.Mesh;
  private moon: THREE.Mesh;
  private drops: FlowDots;
  private warm: FlowDots;
  private news: FlowDots;
  private lamps: LampSet;
  private open = 0;
  private key = '';

  constructor(c: Ctx) {
    const M = c.M;
    const g: THREE.BufferGeometry[] = [];
    const FR = 0xf2f6f7;
    // 바닥 틀과 뼈대
    g.push(pBox(0xc9d3d6, HW * 2 + 0.2, 0.1, D1 - D0 + 0.2, 0, 0.05, ZM), pBox(0xd8c6a4, HW * 2 - 0.05, 0.012, D1 - D0 - 0.05, 0, 0.106, ZM));
    const xs = [-HW, -HW / 3, HW / 3, HW];
    for (const x of xs) {
      for (const z of [D0, D1]) g.push(pBox(FR, 0.05, EAVE - 0.1, 0.05, x, 0.1 + (EAVE - 0.1) / 2, z));
      g.push(pRod(FR, [x, EAVE, D0], [x, RIDGE, ZM], 0.026), pRod(FR, [x, RIDGE, ZM], [x, EAVE, D1], 0.026));
    }
    for (const [y, z] of [[EAVE, D0], [EAVE, D1], [RIDGE, ZM], [0.55, D1], [0.55, D0]] as const) g.push(pBox(FR, HW * 2 + 0.05, 0.05, 0.05, 0, y, z));
    // 화분 줄 · 토마토
    g.push(pBox(0xf4f8f8, HW * 2 - 0.55, 0.24, 0.42, -0.2, 0.22, -0.25), pBox(C_COLOR, HW * 2 - 0.53, 0.03, 0.44, -0.2, 0.335, -0.25));
    PLANTS.forEach((x, i) => {
      g.push(...tomatoG(x, 0.35, -0.25, 0.86 + (i % 2) * 0.08, i * 1.7));
      for (let k = 0; k < 4; k++) g.push(...fruitG(k === 3 ? 0x9cc65a : 0xe2402e, 0.044 - k * 0.003, x + Math.cos(k * 2.2 + i) * 0.13, 0.6 + k * 0.14, -0.25 + Math.abs(Math.sin(k * 2.2 + i)) * 0.12 + 0.03));
    });
    // 물 주기 관(포기 위를 지나고 왼쪽 물통에서 온다)
    g.push(pCyl(0x3a86d4, 0.2, 0.62, 'y', -2.15, 0.31, -0.25, 28), pCyl(0xf4f8f8, 0.205, 0.05, 'y', -2.15, 0.6, -0.25, 28));
    for (const [a, b] of [[[-2.15, 0.62, -0.25], [-2.15, 1.36, -0.25]], [[-2.15, 1.36, -0.25], [1.15, 1.36, -0.25]]] as [Pt, Pt][]) g.push(pRod(0x3a86d4, a, b, 0.02));
    for (const x of PLANTS) g.push(pCyl(0x22303a, 0.028, 0.05, 'y', x + 0.12, 1.33, -0.25, 12, 0.016));
    // 온도 센서(매단 상자) · 전선 · 제어 상자
    g.push(pRod(0x59666c, [SENSOR[0], 1.75, SENSOR[2]], [SENSOR[0], 1.48, SENSOR[2]], 0.008), pBox(0xf8fbfb, 0.16, 0.13, 0.07, ...SENSOR), pBox(0xe2574a, 0.02, 0.08, 0.004, SENSOR[0], SENSOR[1], SENSOR[2] + 0.037));
    g.push(pBox(FR, 0.03, 0.03, D1 - ZM, SENSOR[0], 1.76, (D1 + ZM) / 2 - 0.02));
    g.push(pBox(0xeaf1f3, 0.44, 0.52, 0.2, ...BOX), pBox(0x2a9aa8, 0.44, 0.05, 0.21, BOX[0], BOX[1] + 0.24, BOX[2]), pBox(0x123038, 0.32, 0.16, 0.006, BOX[0], BOX[1] + 0.07, BOX[2] + 0.102), pRod(0x9fb0b7, [BOX[0], 0, BOX[2]], [BOX[0], 0.62, BOX[2]], 0.05), pCyl(0x7f9098, 0.2, 0.04, 'y', BOX[0], 0.02, BOX[2], 24));
    // 난방기(오른쪽 안)
    g.push(pBox(0x59666c, 0.46, 0.07, 0.3, 1.38, 0.15, 0.1), pBox(0xe07b2e, 0.44, 0.04, 0.28, 1.38, 0.62, 0.1), pBox(0xe07b2e, 0.04, 0.44, 0.28, 1.18, 0.4, 0.1), pBox(0xe07b2e, 0.04, 0.44, 0.28, 1.58, 0.4, 0.1), pBox(0x59666c, 0.4, 0.42, 0.02, 1.38, 0.4, -0.03));
    // 흙 수분 센서(흙에 꽂은 두 갈래)
    g.push(pBox(0x3fa35c, 0.12, 0.13, 0.025, ...SOIL), ...[-0.035, 0.035].map((k) => pBox(0xd8b04a, 0.024, 0.12, 0.012, SOIL[0] + k, SOIL[1] - 0.115, SOIL[2])));
    const legs: Pt[][] = [
      [[SENSOR[0], 1.48, SENSOR[2]], [SENSOR[0], 1.79, D1 - 0.42], [HW + 0.03, 1.79, D1 - 0.42], [HW + 0.03, 1.2, BOX[2]], [BOX[0], 1.12, BOX[2]]],
      [[BOX[0] - 0.12, 1.12, BOX[2]], [HW + 0.06, 1.9, 0.1], [HW + 0.03, 2.05, ZM + 0.1], [0.6, 2.05, ZM + 0.1]],
      [[BOX[0] - 0.1, 0.6, BOX[2]], [HW + 0.08, 0.14, BOX[2]], [1.4, 0.14, BOX[2]], [1.38, 0.18, 0.24]],
      [[BOX[0] + 0.1, 0.6, BOX[2]], [BOX[0] + 0.1, 0.13, D1 + 0.14], [-2.15, 0.13, D1 + 0.14], [-2.15, 0.5, -0.04]],
      // 흙 수분 센서 → 제어 상자
      [[SOIL[0], SOIL[1], SOIL[2] + 0.02], [SOIL[0], SOIL[1], 0.02], [SOIL[0], 0.14, 0.02], [SOIL[0], 0.14, 0.55], [HW + 0.1, 0.14, 0.55], [BOX[0], 0.6, BOX[2] + 0.06]]
    ];
    // 전선은 나가는 길과 돌아오는 길, 두 가닥을 나란히
    const back = (p: Pt): Pt => [p[0] + 0.02, p[1] + 0.02, p[2] - 0.02];
    for (const l of legs) for (let k = 1; k < l.length; k++) g.push(pRod(0x8d9ba1, l[k - 1]!, l[k]!, 0.01), pRod(0x39464c, back(l[k - 1]!), back(l[k]!), 0.01));
    // 그래프 판 테와 기둥
    g.push(pBox(0x8b99a1, 4.32, 1.24, 0.04, 0, 3.2, -1.03));
    for (const x of [-2.05, 2.05]) g.push(pBox(0x8b99a1, 0.07, 3.0, 0.05, x, 1.5, -1.06));
    this.fixed.add(new THREE.Mesh(mergeGeos(g), M.paint));
    // 유리(앞벽 · 앞비탈 · 옆벽)
    const pl = (w: number, h: number, x: number, y: number, z: number, rx = 0, ry = 0): THREE.BufferGeometry => {
      const p = new THREE.PlaneGeometry(w, h);
      p.rotateX(rx);
      p.rotateY(ry);
      p.translate(x, y, z);
      return p;
    };
    const glass = new THREE.Mesh(mergeGeos([pl(HW * 2, EAVE - 0.55, 0, (EAVE + 0.55) / 2, D1 + 0.004), pl(HW * 2, SLEN, 0, (RIDGE + EAVE) / 2, (D1 + ZM) / 2, SLOPE - Math.PI / 2)]), M.glass);
    glass.renderOrder = 2;
    this.group.add(this.fixed, glass);

    // 하늘 판(온실 뒤) · 해 · 달
    this.skyM = new THREE.MeshBasicMaterial({ color: 0x9fd4ee, toneMapped: false });
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(4.04, 2.5), this.skyM);
    sky.position.set(0, 1.3, -1.05);
    const disc = (r: number, hex: number): THREE.Mesh => new THREE.Mesh(dye(new THREE.CircleGeometry(r, 32), hex), M.glowing);
    this.sun = disc(0.17, 0xffc93a);
    this.moon = disc(0.12, 0xf4f1dc);
    // 흙
    this.soilM = new THREE.MeshStandardMaterial({ color: 0x8a6244, roughness: 0.95 });
    const soil = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2 - 0.62, 0.36), this.soilM);
    soil.rotation.x = -Math.PI / 2;
    soil.position.set(-0.2, 0.352, -0.25);
    this.group.add(sky, this.sun, this.moon, soil);
    // 환기창: 앞비탈 위쪽, 마루에 붙은 경첩으로 바깥 위로 들린다
    const vl = SLEN * 0.62;
    const panel = pBox(0xbfe4ee, HW * 1.5 - 0.06, 0.012, vl - 0.06, 0, 0.012, vl / 2);
    this.vent = new THREE.Mesh(mergeGeos([panel, pBox(0x2a9aa8, HW * 1.5, 0.03, 0.045, 0, 0.012, vl - 0.02), pBox(0x2a9aa8, HW * 1.5, 0.03, 0.045, 0, 0.012, 0.02), ...[-1, 1].map((k) => pBox(0x2a9aa8, 0.045, 0.03, vl, k * HW * 0.75, 0.012, vl / 2))]), M.paint);
    this.vent.position.set(0, RIDGE + 0.03, ZM + 0.02);
    // 난방 열선
    this.coilM = new THREE.MeshBasicMaterial({ color: 0x6a5a54, toneMapped: false });
    const coil = new THREE.Mesh(mergeGeos([0.26, 0.36, 0.46, 0.55].map((y) => pCyl(0xffffff, 0.017, 0.34, 'x', 1.38, y, 0.16, 12))), this.coilM);
    this.group.add(this.vent, coil);
    this.drops = new FlowDots(PLANTS.map((x): Pt[] => [[x + 0.12, 1.3, -0.25], [x + 0.12, 0.36, -0.25]]), 6, 0.018, M.drop, this.group, 0.9);
    const red = c.P.get('fs:warm', () => new THREE.MeshBasicMaterial({ color: 0xff7a3c, toneMapped: false }));
    this.warm = new FlowDots(
      [
        [[1.3, 0.66, 0.2], [1.2, 1.1, 0.3], [0.7, 1.35, 0.35]],
        [[1.45, 0.66, 0.2], [1.5, 1.2, 0.3], [1.2, 1.55, 0.2]],
        // 환기: 더운 공기가 창으로 나간다
        [[-0.6, 1.2, 0.3], [-0.6, 1.75, 0.2], [-0.6, 2.4, 0.5]],
        [[0.6, 1.2, 0.3], [0.6, 1.75, 0.2], [0.6, 2.4, 0.5]]
      ],
      5,
      0.024,
      red,
      this.group,
      0.5
    );
    this.news = new FlowDots(legs, 10, 0.024, M.signal, this.group, 0.9);
    this.lamps = new LampSet([-0.13, 0, 0.13].map((x): Pt => [BOX[0] + x, BOX[1] - 0.12, BOX[2] + 0.105]), new THREE.SphereGeometry(0.03, 14, 10), this.group);
    this.board = new Board(1700, 460, 4.24, (4.24 * 460) / 1700, (q, w, h) => this.graph(q, w, h));
    this.board.mesh.position.set(0, 3.2, -1.005);
    this.group.add(this.board.mesh);
  }

  /** 부품 이름표(전용 장면에서만 — 관 안에서는 작은 이름표 묶음을 쓴다) */
  static tags(): [string, Pt][] {
    return [
      // 유리 안의 것은 이름표를 유리 바로 앞에 세운다(뼈대에 가리지 않게)
      [L.sensor!, [SENSOR[0], 1.36, D1 + 0.07]],
      [L.vent!, [-(HW * 0.75 + 0.3), RIDGE + 0.16, ZM + 0.1]],
      [L.heater!, [1.28, 0.98, D1 + 0.07]],
      [L.water!, [-2.52, 0.86, 0.1]],
      [L.soil!, [SOIL[0], 0.72, D1 + 0.07]],
      [L.box!, [BOX[0], 1.27, BOX[2] + 0.05]]
    ];
  }

  private graph(q: CanvasRenderingContext2D, w: number, h: number): void {
    const v = this.v;
    const G = HOUSE.graph;
    boardBg(q, w, h, '#12303a');
    const x0 = 210;
    const x1 = w - 30;
    const y0 = 66;
    const y1 = v.steps ? 300 : 370;
    const px = (i: number): number => x0 + (i / STEPS) * (x1 - x0);
    const py = (t: number): number => y1 - ((Math.min(38, Math.max(4, t)) - 4) / 34) * (y1 - y0);
    boardText(q, G.title, 24, 34, 34, '#9fdbe2');
    // 낮·밤 바탕(6시에서 시작: 7~19시가 낮)
    const s = [0, 6, 78, STEPS];
    s.slice(1).forEach((b, i) => {
      q.fillStyle = i === 1 ? 'rgba(255,214,90,.12)' : 'rgba(120,140,220,.16)';
      q.fillRect(px(s[i]!), y0, px(b) - px(s[i]!), y1 - y0);
      const [lo, hi] = i === 1 ? BAND.day : BAND.night;
      q.fillStyle = 'rgba(95,199,140,.55)';
      q.fillRect(px(s[i]!), py(hi), px(b) - px(s[i]!), py(lo) - py(hi));
    });
    boardText(q, HOUSE.day, px(42), y0 - 26, 34, '#ffd65a', 'center');
    boardText(q, HOUSE.night, px(111), y0 - 26, 34, '#b8c4ff', 'center');
    boardText(q, G.band, px(70), py(23.2), 28, '#a8f0c4', 'center');
    for (const t of [10, 20, 30]) {
      q.fillStyle = 'rgba(255,255,255,.18)';
      q.fillRect(x0, py(t) - 1, x1 - x0, 2);
      boardText(q, `${t} ℃`, x0 - 14, py(t), 30, '#dff4f6', 'right');
    }
    for (const [i, t] of [[0, 6], [36, 12], [72, 18], [108, 24], [STEPS, 6]] as const) boardText(q, `${t}시`, Math.min(px(i), x1 - 26), v.steps ? h - 20 : y1 + 34, 28, '#b9dbe0', 'center');
    if (v.steps) {
      const n = Math.min(STEPS, Math.floor(v.upTo));
      // 장치가 켜진 때
      const rows: [string, string, (k: Step) => boolean][] = [
        [G.open, '#5ab0e0', (k) => k.vent],
        [G.heat, '#ff8a4c', (k) => k.heat]
      ];
      if (v.useWater) rows.push([G.water, '#7fd0ff', (k) => k.water]);
      rows.forEach(([name, col, f], r) => {
        const y = y1 + 10 + r * 34;
        boardText(q, name, x0 - 14, y + 13, 28, '#dff4f6', 'right');
        q.fillStyle = 'rgba(255,255,255,.1)';
        q.fillRect(x0, y, x1 - x0, 26);
        q.fillStyle = col;
        for (let i = 0; i < n; i++) if (f(v.steps![i]!)) q.fillRect(px(i), y, px(1) - px(0) + 1, 26);
      });
      q.lineWidth = 7;
      q.lineJoin = 'round';
      q.strokeStyle = '#ffffff';
      q.beginPath();
      for (let i = 0; i < n; i++) q.lineTo(px(i + 0.5), py(v.steps[i]!.t));
      q.stroke();
      if (n > 0 && n < STEPS) {
        q.fillStyle = '#ffd65a';
        q.beginPath();
        q.arc(px(n - 0.5), py(v.steps[n - 1]!.t), 13, 0, 7);
        q.fill();
      }
    } else if (v.hand.length) {
      for (const [hh, t, to] of v.hand) {
        const i = ((hh - 6 + 24) % 24) * 6;
        if (to !== null) {
          q.strokeStyle = '#8fe8c4';
          q.lineWidth = 6;
          q.beginPath();
          q.moveTo(px(i), py(t));
          q.lineTo(px(i), py(to));
          q.stroke();
          q.fillStyle = '#8fe8c4';
          q.beginPath();
          q.arc(px(i), py(to), 12, 0, 7);
          q.fill();
        } else boardText(q, G.now, px(i) + 20, py(t) - 4, 30, '#ffd65a');
        q.fillStyle = to === null ? '#ffd65a' : '#ffffff';
        q.beginPath();
        q.arc(px(i), py(t), 14, 0, 7);
        q.fill();
      }
    } else {
      boardBox(q, w / 2 - 330, 150, 760, 80, 20, 'rgba(10,30,38,.85)');
      boardText(q, G.wait, w / 2 + 50, 192, 40, '#ffffff', 'center', 720);
    }
  }

  update(dt: number): void {
    const v = this.v;
    this.open = ease(this.open, v.vent ? 1 : 0, dt, 5);
    // 닫힘 = 앞비탈과 나란히(앞으로 갈수록 내려감), 열림 = 바깥 위로 들림
    this.vent.rotation.x = SLOPE - this.open * (SLOPE + 0.25);
    const s = sunAt(v.h);
    this.skyM.color.set(0x16233f).lerp(new THREE.Color(0x9fd4ee), isDay(v.h) ? Math.min(1, 0.25 + s * 1.6) : 0);
    const a = ((v.h - 6) / 13) * Math.PI;
    this.sun.visible = v.h > 6.2 && v.h < 18.8;
    this.sun.position.set(-Math.cos(a) * 1.75, 1.75 + Math.sin(a) * 0.62, -1.03);
    const nh = (v.h - 19 + 24) % 24;
    const b = (nh / 11) * Math.PI;
    this.moon.visible = nh > 0.3 && nh < 10.7;
    this.moon.position.set(-Math.cos(b) * 1.75, 1.75 + Math.sin(b) * 0.6, -1.03);
    this.soilM.color.set(0xb08a62).lerp(new THREE.Color(0x3a2418), Math.min(1, v.soil * 1.15));
    this.coilM.color.set(v.heat ? 0xff6a2c : 0x6a5a54);
    for (let i = 0; i < PLANTS.length; i++) this.drops.on[i] = v.water;
    this.drops.update(dt);
    this.warm.on[0] = this.warm.on[1] = v.heat;
    this.warm.on[2] = this.warm.on[3] = v.vent;
    this.warm.update(dt);
    this.news.on[0] = v.sense;
    this.news.on[1] = v.vent;
    this.news.on[2] = v.heat;
    this.news.on[3] = v.water;
    this.news.on[4] = v.sense && v.useWater;
    this.news.update(dt);
    this.lamps.set(0, v.vent ? 1 : 0, 0x5ab0e0);
    this.lamps.set(1, v.heat ? 1 : 0, 0xff8a4c);
    this.lamps.set(2, v.water ? 1 : 0, 0x7fd0ff);
    const k = `${v.steps ? `s${Math.floor(v.upTo / 2)}` : 'x'}|${v.hand.map((q) => q.join(',')).join(';')}|${v.useWater}|${v.steps ? v.steps[60]!.t.toFixed(2) : ''}`;
    if (k !== this.key) {
      this.key = k;
      this.board.redraw();
    }
  }
}

export interface HouseScene {
  group: THREE.Group;
  rig: HouseRig;
}

/** 전용 장면: 둥근 하늘 방(밭 언덕) + 온실 + 빛 */
export function buildHouseScene(c: Ctx): HouseScene {
  const M = c.M;
  const g = new THREE.Group();
  g.name = 'smart:houseScene';
  g.position.copy(ORIGIN);
  g.visible = false;
  const cv = document.createElement('canvas');
  cv.width = 1024;
  cv.height = 256;
  const q = cv.getContext('2d')!;
  const gr = q.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, c.bright ? '#bfe2f2' : '#15283a');
  gr.addColorStop(0.72, c.bright ? '#e8f5f4' : '#24404e');
  q.fillStyle = gr;
  q.fillRect(0, 0, 1024, 256);
  [
    [172, 14, 3, c.bright ? '#b4d8b0' : '#23463f'],
    [188, 11, 5, c.bright ? '#94c792' : '#1c3b34']
  ].forEach(([y, amp, n, col]) => {
    q.fillStyle = col as string;
    q.beginPath();
    q.moveTo(0, 256);
    for (let x = 0; x <= 1024; x += 8) q.lineTo(x, (y as number) + Math.sin((x / 1024) * Math.PI * 2 * (n as number)) * (amp as number));
    q.lineTo(1024, 256);
    q.fill();
  });
  const wallT = new THREE.CanvasTexture(cv);
  wallT.colorSpace = THREE.SRGBColorSpace;
  wallT.wrapS = THREE.RepeatWrapping;
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 9, 48, 1, true), new THREE.MeshBasicMaterial({ map: wallT, side: THREE.BackSide, toneMapped: false, fog: false }));
  wall.position.y = 3.2;
  const lid = new THREE.Mesh(new THREE.CircleGeometry(9, 48).rotateX(Math.PI / 2).translate(0, 7.6, 0), new THREE.MeshBasicMaterial({ color: c.bright ? 0xbfe2f2 : 0x15283a, toneMapped: false, fog: false }));
  const floor = new THREE.Mesh(dye(new THREE.CircleGeometry(9, 48).rotateX(-Math.PI / 2), c.bright ? 0xa8cf94 : 0x4a6a50), M.paint);
  floor.receiveShadow = true;
  g.add(wall, lid, floor);
  const hemi = new THREE.HemisphereLight(0xffffff, 0xb8d0b0, c.bright ? 1.9 : 1.5);
  const sun = new THREE.DirectionalLight(0xfff6e4, 2.0);
  sun.position.set(-2.4, 5.6, 4.4);
  sun.target.position.set(0, 1, 0);
  if (c.kit.quality === 'high') {
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.02;
    const k = sun.shadow.camera;
    k.left = k.bottom = -3.6;
    k.right = k.top = 3.6;
    k.near = 1;
    k.far = 16;
  }
  g.add(hemi, sun, sun.target);
  const rig = new HouseRig(c);
  rig.group.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh && !(m.material as THREE.Material).transparent && !(m.material instanceof THREE.MeshBasicMaterial)) m.castShadow = m.receiveShadow = true;
  });
  rig.group.add(tagSheet(HouseRig.tags().map(([text, pos]) => ({ text, pos, color: C_COLOR })), 0.095));
  g.add(rig.group);
  return { group: g, rig };
}
