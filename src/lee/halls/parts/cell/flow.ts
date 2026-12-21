// parts-battery-flow ★ — 사람 키만 한 전지 단면: 양극 | 전해질(분리막) | 음극, 바깥 회로와 충전기/전구.
// 충전: 이온은 전해질을 지나 양극 → 음극, 전자는 바깥 도선을 따라 같은 방향(양극 → 충전기 → 음극). 방전은 거꾸로, 전자가 전구를 지난다.
// 이온 위치는 「충전량 q」 하나로 정해진다(q 가 오르면 이온이 양극에서 음극으로 줄지어 간다) — 그래서 방향·멈춤이 어긋날 수 없다.
// 이 파일은 모형과 시뮬레이션(FlowSim)이고, 조작 칸·과제는 flowExp.ts 에 있다.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BLUE, ORANGE, boxPlinth, light, tagSheet, rod, type Ctx } from '../common';
import { CELL } from '../data';
import { COOL } from '../common';
import { BODY_H, COLS, ION_Z, ROWS, WIRE_TOP, DEVICE_HALF, rowY, sectionStatics, slotAnodeX, slotCathodeX, wirePath } from './cellModel';
import { DotSet, clamp01, ease, lerp, mat, smooth, sbox, scyl } from './util';
import { FlowExp } from './flowExp';

export const FLOW_POS: [number, number] = [14.0, -7.6];
const OY = 0.42; // 몸통 바닥 높이(받침 윗면 0.3 + 받침 판 0.12)
export const FLOW_RATE = 0.2; // 충전량 변화 속도(1/초) — 모형 값
const N_ION = ROWS * COLS;
const N_E = 24;

export type Mode = 'idle' | 'charge' | 'discharge';
export type Dev = 'charger' | 'bulb';
export type TrialKind = 'electron-electrolyte' | 'ion-wire' | null;

export interface FlowState {
  q: number;
  mode: Mode;
  dev: Dev;
  open: boolean;
  noSep: boolean;
  cur: number;
  lit: number;
  auto: boolean;
  trial: TrialKind;
  flowing: boolean;
  shortcut: boolean;
}

/** 두 점 사이를 따라 가는 길 위의 거리 -> 점 */
class Path {
  readonly pts: THREE.Vector3[];
  readonly cum: number[] = [0];
  readonly len: number;
  constructor(pts: THREE.Vector3[]) {
    this.pts = pts;
    for (let i = 1; i < pts.length; i++) this.cum.push(this.cum[i - 1]! + pts[i]!.distanceTo(pts[i - 1]!));
    this.len = this.cum[this.cum.length - 1]!;
  }
  at(s: number, out: THREE.Vector3): THREE.Vector3 {
    const d = clamp01(s) * this.len;
    let i = 1;
    while (i < this.cum.length - 1 && this.cum[i]! < d) i++;
    const a = this.pts[i - 1]!;
    const b = this.pts[i]!;
    const seg = this.cum[i]! - this.cum[i - 1]!;
    return out.lerpVectors(a, b, seg > 0 ? (d - this.cum[i - 1]!) / seg : 0);
  }
}

export interface FlowDisp {
  object: THREE.Group;
  experience: FlowExp;
  sim: FlowSim;
  update(dt: number, t: number): void;
  dispose(): void;
}

export class FlowSim {
  readonly s: FlowState = { q: 0.5, mode: 'idle', dev: 'charger', open: false, noSep: false, cur: 0, lit: 0, auto: true, trial: null, flowing: false, shortcut: false };
  private phase = 0;
  private autoT = 0;
  private trialT = 0;
  private fullEvt = false;
  private emptyEvt = false;
  /** 쓰는 동안 쌓이는 값(과제 판정용) */
  litTime = 0;
  reachedFull = false;
  /** 한 번 켜진 사건(체험이 읽고 지운다) */
  popEvents(): { full: boolean; empty: boolean } {
    const r = { full: this.fullEvt, empty: this.emptyEvt };
    this.fullEvt = false;
    this.emptyEvt = false;
    return r;
  }
  start(mode: Mode): void {
    this.s.mode = mode;
    this.s.trial = null;
  }
  stop(): void {
    this.s.mode = 'idle';
  }
  resetAll(): void {
    Object.assign(this.s, { q: 0, mode: 'idle', dev: 'charger', open: false, noSep: false, cur: 0, lit: 0, trial: null });
    this.litTime = 0;
    this.reachedFull = false;
    this.trialT = 0;
  }
  startTrial(kind: TrialKind): void {
    this.s.trial = kind;
    this.trialT = 0;
    this.s.mode = 'idle';
  }
  get trialTime(): number {
    return this.trialT;
  }
  /** 시간을 한 걸음 */
  step(dt: number): void {
    const s = this.s;
    if (s.auto) this.stepAuto(dt);
    const want = s.mode === 'charge' ? 1 : s.mode === 'discharge' ? -1 : 0;
    const devOk = (want > 0 && s.dev === 'charger') || (want < 0 && s.dev === 'bulb');
    const pathOk = !s.open && !s.noSep && devOk;
    let flow = 0;
    if (pathOk) {
      if (want > 0 && s.q < 1) flow = 1;
      if (want < 0 && s.q > 0) flow = -1;
    }
    s.flowing = flow !== 0;
    s.shortcut = s.noSep && want !== 0 && !s.open;
    s.q = clamp01(s.q + flow * FLOW_RATE * dt);
    if (flow > 0 && s.q >= 1) {
      s.mode = 'idle';
      this.fullEvt = true;
      this.reachedFull = true;
    }
    if (flow < 0 && s.q <= 0) {
      s.mode = 'idle';
      this.emptyEvt = true;
    }
    s.cur = ease(s.cur, flow, dt, 7);
    s.lit = ease(s.lit, flow < 0 ? 1 : 0, dt, 8);
    if (flow < 0 && s.lit > 0.6) this.litTime += dt;
    this.phase += s.cur * dt * 0.42;
    if (s.trial) this.trialT += dt;
  }
  get ph(): number {
    return this.phase;
  }
  /** 전시장에서 지나가는 사람에게 보이는 저절로 도는 충전·방전 */
  private stepAuto(dt: number): void {
    const s = this.s;
    this.autoT += dt;
    const T = 5.2;
    const P = 1.1;
    const cyc = this.autoT % (2 * (T + P));
    if (cyc < T) {
      s.dev = 'charger';
      s.mode = 'charge';
    } else if (cyc < T + P) {
      s.mode = 'idle';
    } else if (cyc < 2 * T + P) {
      s.dev = 'bulb';
      s.mode = 'discharge';
    } else s.mode = 'idle';
  }
  autoOn(): void {
    this.s.auto = true;
    this.autoT = this.s.q <= 0.02 ? 0 : 2 * 5.2 + 1.1; // 방전하던 자리에서 이어 가게(대략)
    this.s.mode = 'idle';
    this.s.dev = 'charger';
  }
  autoOff(): void {
    this.s.auto = false;
    this.s.mode = 'idle';
  }
}

export function buildFlow(c: Ctx): FlowDisp {
  const [OX, OZ] = FLOW_POS;
  const T = CELL.flowUi;
  const bright = c.bright;

  // ── 받침·조명 ──
  boxPlinth(c, OX, OZ, 3.4, 1.0, 0.3);
  light(c, [OX - 2.2, 6.4, OZ + 3.2], [OX - 0.6, 1.7, OZ], { color: COOL, intensity: 330, angle: 0.5, lens: 'cool' });
  light(c, [OX + 2.4, 6.4, OZ + 3.2], [OX + 0.8, 1.7, OZ], { color: COOL, intensity: 260, angle: 0.5, lens: 'cool' });
  // 몸통·전극·단자(정적)
  sectionStatics(c, { ox: OX, oz: OZ, oy: OY, s: 1 });

  // 전해질 칸(투명한 푸른 액체) — 정적(색이 바뀌지 않는다)
  const liquid = mat(c, 'liquid', () => new THREE.MeshStandardMaterial({ color: 0x4db3ee, transparent: true, opacity: bright ? 0.3 : 0.2, roughness: 0.1, metalness: 0, depthWrite: false }));
  sbox(c, liquid, 1.9, BODY_H, 0.5, OX, OY + BODY_H / 2, OZ);

  // 바깥 회로: 투명한 관 + 속의 구리선(정적). 스위치 자리(왼쪽 위)는 비워 두고 칼날이 잇는다.
  const glassTube = mat(c, 'glassTube', () => new THREE.MeshStandardMaterial({ color: 0xcfe6f2, transparent: true, opacity: bright ? 0.28 : 0.2, roughness: 0.1, depthWrite: false }));
  const core = mat(c, 'core', () => new THREE.MeshStandardMaterial({ color: 0xc87533, metalness: 0.85, roughness: 0.3 }));
  const metal = mat(c, 'metal', () => new THREE.MeshStandardMaterial({ color: 0xaab2bb, metalness: 0.9, roughness: 0.25 }));
  const wz = OZ + 0.05;
  const wy = OY + WIRE_TOP;
  const tube = (a: [number, number, number], b: [number, number, number]): void => {
    c.statics.add(rod(a, b, 0.07, glassTube, 10), rod(a, b, 0.018, core, 6));
  };
  const SW_Y0 = OY + 2.24; // 스위치 아래 접점
  const SW_Y1 = OY + 2.52; // 스위치 위 접점
  const xl = OX - 1.99;
  const xr = OX + 1.99;
  tube([xl, OY + 1.9, wz], [xl, SW_Y0, wz]);
  tube([xl, SW_Y1, wz], [xl, wy, wz]);
  tube([xl, wy, wz], [OX - DEVICE_HALF, wy, wz]);
  tube([OX + DEVICE_HALF, wy, wz], [xr, wy, wz]);
  tube([xr, wy, wz], [xr, OY + 1.9, wz]);
  for (const [x, y] of [
    [xl, wy],
    [xr, wy]
  ] as const) scyl(c, glassTube, 0.07, 0.001, x, y, wz, 4); // (모서리 이음은 관 끝이 겹쳐 가려진다)
  // 스위치 접점 블록
  sbox(c, metal, 0.12, 0.07, 0.12, xl, SW_Y0, wz);
  sbox(c, metal, 0.12, 0.07, 0.12, xl, SW_Y1, wz);

  // 충전량 막대 틀(정적) — 오른쪽
  const GX = OX + 2.85;
  const GY0 = OY + 0.1;
  const GH = 1.8;
  sbox(c, c.M.frame, 0.42, GH + 0.14, 0.18, GX, GY0 + GH / 2, OZ);
  sbox(c, mat(c, 'gaugeBack', () => new THREE.MeshStandardMaterial({ color: bright ? 0xdde3ea : 0x0d1117, roughness: 0.5 })), 0.3, GH, 0.04, GX, GY0 + GH / 2, OZ + 0.095);
  for (let i = 0; i <= 4; i++) sbox(c, mat(c, 'gaugeTick', () => new THREE.MeshStandardMaterial({ color: bright ? 0x6b7684 : 0xb8c4d0, roughness: 0.4 })), 0.38, 0.016, 0.02, GX, GY0 + 0.02 + (i * (GH - 0.04)) / 4, OZ + 0.11);

  // ── 움직이는 것(묶음 g: 원점 = 전시대 자리) ──
  const g = new THREE.Group();

  // 분리막: 이온 길(행)마다 틈이 난 가는 막대 — 이온은 틈으로, 전자는 못 지나간다
  const slatGeos: THREE.BufferGeometry[] = [];
  const gapH = 0.15;
  let yPrev = 0;
  for (let k = 0; k <= ROWS; k++) {
    const yTop = k < ROWS ? rowY(k) - gapH / 2 : BODY_H;
    if (yTop > yPrev + 0.005) {
      const geo = new THREE.BoxGeometry(0.09, yTop - yPrev, 0.5);
      geo.translate(0, OY + (yPrev + yTop) / 2, 0);
      slatGeos.push(geo);
    }
    yPrev = k < ROWS ? rowY(k) + gapH / 2 : BODY_H;
  }
  const slatMat = new THREE.MeshStandardMaterial({ color: 0xf0e6c8, roughness: 0.55, emissive: 0xb89f60, emissiveIntensity: 0.18 });
  const slats = new THREE.Mesh(mergeGeometries(slatGeos, false)!, slatMat);
  slatGeos.forEach((x) => x.dispose());
  g.add(slats);

  // 이온(파랑, 모서리 있는 알갱이) · 전자(주황, 작은 둥근 알갱이)
  const ionMat = new THREE.MeshStandardMaterial({ color: 0x2f86ff, emissive: 0x1d6dff, emissiveIntensity: bright ? 0.9 : 1.6, roughness: 0.3, metalness: 0.1 });
  const eMat = new THREE.MeshStandardMaterial({ color: 0xff8a1f, emissive: 0xff6a00, emissiveIntensity: bright ? 1.0 : 1.8, roughness: 0.35 });
  const ions = new DotSet(N_ION, new THREE.IcosahedronGeometry(0.066, 1), ionMat);
  const els = new DotSet(N_E, new THREE.SphereGeometry(0.046, 10, 8), eMat);
  g.add(ions.mesh, els.mesh);

  // 막힘 표시(✕) — 틀린 길을 시험할 때만
  const xCv = document.createElement('canvas');
  xCv.width = xCv.height = 128;
  {
    const x = xCv.getContext('2d')!;
    x.strokeStyle = '#ff3b30';
    x.lineWidth = 16;
    x.lineCap = 'round';
    x.beginPath();
    x.moveTo(24, 24);
    x.lineTo(104, 104);
    x.moveTo(104, 24);
    x.lineTo(24, 104);
    x.stroke();
  }
  const xTex = new THREE.CanvasTexture(xCv);
  xTex.colorSpace = THREE.SRGBColorSpace;
  const blockMark = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34), new THREE.MeshBasicMaterial({ map: xTex, transparent: true, depthWrite: false, toneMapped: false }));
  blockMark.visible = false;
  blockMark.renderOrder = 6;
  g.add(blockMark);

  // 이온·전자 길 화살표(방향은 충전·방전에 따라 뒤집는다)
  const arrowTex = (color: string): THREE.CanvasTexture => {
    const cv = document.createElement('canvas');
    cv.width = 256;
    cv.height = 64;
    const x = cv.getContext('2d')!;
    x.fillStyle = color;
    x.fillRect(8, 22, 170, 20);
    x.beginPath();
    x.moveTo(248, 32);
    x.lineTo(172, 4);
    x.lineTo(172, 60);
    x.closePath();
    x.fill();
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const arrowMat = (col: string): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ map: arrowTex(col), transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, opacity: 0.95 });
  const ionArrow = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.225), arrowMat('#2f86ff'));
  ionArrow.position.set(0.55, OY + 0.1, 0.32);
  const eArrow = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.225), arrowMat('#ff8a1f'));
  eArrow.position.set(-1.1, OY + WIRE_TOP + 0.33, 0.1);
  g.add(ionArrow, eArrow);

  // 스위치 칼날(왼쪽 위): 닫으면 두 접점을 잇고, 열면 비스듬히 들린다
  const swPivot = new THREE.Group();
  swPivot.position.set(-1.99, SW_Y0 - OY + OY, 0.05);
  swPivot.position.set(-1.99, SW_Y0, 0.05);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.05, SW_Y1 - SW_Y0, 0.07), new THREE.MeshStandardMaterial({ color: 0xe0c27a, metalness: 0.9, roughness: 0.25 }));
  blade.position.y = (SW_Y1 - SW_Y0) / 2;
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), new THREE.MeshStandardMaterial({ color: 0xcf3b30, roughness: 0.4 }));
  knob.position.y = SW_Y1 - SW_Y0 + 0.02;
  swPivot.add(blade, knob);
  g.add(swPivot);

  // 충전기(무늬 없는 회색 상자 + 전원 줄) · 전구
  const chargerParts: THREE.BufferGeometry[] = [];
  const colored = (geo: THREE.BufferGeometry, hex: number): THREE.BufferGeometry => {
    const n = geo.getAttribute('position').count;
    const col = new Float32Array(n * 3);
    const cc = new THREE.Color(hex);
    for (let i = 0; i < n; i++) col.set([cc.r, cc.g, cc.b], i * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return geo.index ? geo.toNonIndexed() : geo;
  };
  const place = (geo: THREE.BufferGeometry, x: number, y: number, z: number): THREE.BufferGeometry => {
    geo.translate(x, y, z);
    return geo;
  };
  chargerParts.push(colored(place(new THREE.BoxGeometry(0.98, 0.5, 0.36), 0, 0, 0), 0x8e969f));
  chargerParts.push(colored(place(new THREE.BoxGeometry(0.9, 0.06, 0.38), 0, 0.2, 0), 0x5d646d));
  chargerParts.push(colored(place(new THREE.BoxGeometry(0.2, 0.2, 0.02), -0.28, -0.02, 0.19), 0x2a3038));
  const cord = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3([new THREE.Vector3(0.2, 0.25, 0), new THREE.Vector3(0.2, 0.5, 0), new THREE.Vector3(0.55, 0.6, 0.0), new THREE.Vector3(0.85, 0.5, 0.05)]),
    24,
    0.026,
    6
  );
  chargerParts.push(colored(cord, 0x1c2026));
  chargerParts.push(colored(place(new THREE.BoxGeometry(0.16, 0.22, 0.1), 0.92, 0.42, 0.05), 0x20252b));
  chargerParts.push(colored(place(new THREE.BoxGeometry(0.1, 0.03, 0.02), 1.03, 0.46, 0.05), 0xc7ccd2));
  chargerParts.push(colored(place(new THREE.BoxGeometry(0.1, 0.03, 0.02), 1.03, 0.38, 0.05), 0xc7ccd2));
  const charger = new THREE.Group();
  charger.add(new THREE.Mesh(mergeGeometries(chargerParts, false)!, new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.3, roughness: 0.5 })));
  chargerParts.forEach((x) => x.dispose());
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), new THREE.MeshStandardMaterial({ color: 0x103018, emissive: 0x20ff60, emissiveIntensity: 0, roughness: 0.4 }));
  led.position.set(0.3, 0.02, 0.19);
  charger.add(led);
  charger.position.set(0, OY + WIRE_TOP, 0.05);
  g.add(charger);

  const bulb = new THREE.Group();
  const bulbParts: THREE.BufferGeometry[] = [];
  bulbParts.push(colored(place(new THREE.CylinderGeometry(0.16, 0.14, 0.26, 16), 0, 0.04, 0), 0x9aa2ab));
  bulbParts.push(colored(place(new THREE.CylinderGeometry(0.17, 0.17, 0.03, 16), 0, 0.13, 0), 0x6e757d));
  bulbParts.push(colored(place(new THREE.CylinderGeometry(0.17, 0.17, 0.03, 16), 0, -0.01, 0), 0x6e757d));
  bulbParts.push(colored(place(new THREE.CylinderGeometry(0.012, 0.012, 0.3, 6), -0.05, 0.36, 0), 0xb9bec4));
  bulbParts.push(colored(place(new THREE.CylinderGeometry(0.012, 0.012, 0.3, 6), 0.05, 0.36, 0), 0xb9bec4));
  bulbParts.push(colored(place(new THREE.CylinderGeometry(0.2, 0.2, 0.004, 14).rotateZ(Math.PI / 2).scale(0.5, 0.0, 0.0), 0, 0, 0), 0x000000));
  bulbParts.pop()!.dispose();
  const bulbBase = new THREE.Mesh(mergeGeometries(bulbParts, false)!, new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.5, roughness: 0.4 }));
  bulbParts.forEach((x) => x.dispose());
  const filament = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.008, 6, 14, Math.PI), new THREE.MeshStandardMaterial({ color: 0x9a7a40, emissive: 0xffc860, emissiveIntensity: 0, roughness: 0.4 }));
  filament.position.set(0, 0.5, 0);
  filament.rotation.z = Math.PI;
  const globeGlass = new THREE.Mesh(new THREE.SphereGeometry(0.27, 24, 18), new THREE.MeshStandardMaterial({ color: 0xe6f1f7, transparent: true, opacity: 0.22, roughness: 0.05, depthWrite: false }));
  globeGlass.position.y = 0.5;
  const globeGlow = new THREE.Mesh(new THREE.SphereGeometry(0.255, 20, 14), new THREE.MeshStandardMaterial({ color: 0xffe9a8, emissive: 0xffd45c, emissiveIntensity: 0, transparent: true, opacity: 0, depthWrite: false, roughness: 0.4 }));
  globeGlow.position.y = 0.5;
  bulb.add(bulbBase, filament, globeGlass, globeGlow);
  bulb.position.set(0, OY + WIRE_TOP, 0.05);
  g.add(bulb);

  // 충전량 막대(채움)
  const fillMat = new THREE.MeshStandardMaterial({ color: 0x35d07f, emissive: 0x1e9b5a, emissiveIntensity: 0.7, roughness: 0.35 });
  const fillGeo = new THREE.BoxGeometry(0.22, 1, 0.07);
  fillGeo.translate(0, 0.5, 0);
  const fill = new THREE.Mesh(fillGeo, fillMat);
  fill.position.set(GX - OX, GY0 + 0.02, 0.145);
  g.add(fill);

  // 이름표(정적 한 장) + 충전기·전구 이름표(바뀔 때 번갈아 보임)
  const tagH = 0.115;
  const tags = tagSheet(
    [
      { text: T.tags.cathode, pos: [-1.45, OY + BODY_H + 0.3, 0.34], color: 0xd9577e },
      { text: T.tags.separator, pos: [0, OY + BODY_H + 0.3, 0.34], color: 0xf0e6c8 },
      { text: T.tags.anode, pos: [1.45, OY + BODY_H + 0.3, 0.34], color: 0x8fa0b3 },
      { text: T.tags.electrolyte, pos: [-0.55, OY + 0.1, 0.34], color: BLUE },
      { text: T.tags.outer, pos: [1.1, OY + WIRE_TOP + 0.33, 0.12], color: ORANGE },
      { text: T.tags.gauge, pos: [GX - OX, GY0 + GH + 0.22, 0.2], color: 0x35d07f },
      { text: T.tags.gaugeFull, pos: [GX - OX + 0.55, GY0 + GH - 0.05, 0.2], color: 0x35d07f },
      { text: T.tags.gaugeEmpty, pos: [GX - OX + 0.55, GY0 + 0.08, 0.2], color: 0x35d07f },
      { text: T.tags.scale, pos: [0, 0.31, 0.78], pitch: Math.PI / 2, color: 0xc87533 },
      { text: T.tags.legendIon, pos: [-1.5, 0.31, 0.62], pitch: Math.PI / 2, color: BLUE },
      { text: T.tags.legendElectron, pos: [0.4, 0.31, 0.62], pitch: Math.PI / 2, color: ORANGE },
      { text: T.tags.noteSmall, pos: [0, 0.31, 0.92], pitch: Math.PI / 2, color: 0x8a93a0 }
    ],
    tagH
  );
  g.add(tags);
  const tagCharger = tagSheet([{ text: T.tags.charger, pos: [0, OY + WIRE_TOP + 0.62, 0.3], color: 0x8e969f }], tagH);
  const tagBulb = tagSheet([{ text: T.tags.bulb, pos: [0, OY + WIRE_TOP + 0.92, 0.3], color: 0xffd45c }], tagH);
  g.add(tagCharger, tagBulb);

  const sim = new FlowSim();
  const path = new Path(wirePath().map((p) => new THREE.Vector3(p.x, OY + p.y, p.z)));
  const hide = (w0: number): number => w0; // (전자 숨김 계산용 자리 — 아래에서 직접)
  void hide;
  const v = new THREE.Vector3();
  const ionPos = (i: number): { x: number; y: number; z: number; s: number } => {
    const row = Math.floor(i / COLS);
    const j = i % COLS;
    const d = (j * ROWS + row) / N_ION; // 0..~0.96 — 안쪽 줄부터 차례로 떠난다
    const w = 0.3;
    const u = clamp01((sim.s.q - d * (1 - w)) / w);
    const xc = slotCathodeX(j);
    const xa = slotAnodeX(j);
    const e = smooth(0, 1, u);
    const x = lerp(xc, xa, e);
    const mid = Math.sin(Math.PI * u);
    const y = OY + rowY(row) + Math.sin(sim.ph * 5 + i * 1.7) * 0.012 * mid;
    return { x, y, z: ION_Z, s: 1 + 0.18 * mid };
  };

  const exp = new FlowExp(c, sim, FLOW_POS);
  const hook = { sim, exp, state: () => ({ ...sim.s, step: exp.step, labelOk: exp.labelOk, done: exp.done, litTime: sim.litTime, reachedFull: sim.reachedFull }) };
  (window as unknown as { __battery?: unknown }).__battery = hook;

  let t0 = 0;
  const update = (dt: number, t: number): void => {
    t0 = t;
    exp.tick(dt);
    sim.step(dt);
    const s = sim.s;
    const trial = s.trial;
    const tt = sim.trialTime;
    // 이온
    for (let i = 0; i < N_ION; i++) {
      let p = ionPos(i);
      if (trial === 'ion-wire' && i < 10) {
        // 이온이 바깥 도선으로 가 보려다 단자 밑에서 막혀 되돌아온다
        const row = Math.floor(i / COLS);
        const j = i % COLS;
        const climb = smooth(0.2 + i * 0.05, 1.6 + i * 0.05, tt);
        const wob = tt > 1.7 + i * 0.05 ? Math.sin(tt * 18 + i) * 0.02 : 0;
        const x0 = slotCathodeX(j);
        const y0 = OY + rowY(row);
        const yTop = OY + BODY_H - 0.06 - (i % 3) * 0.08;
        p = { x: x0 + wob, y: lerp(y0, yTop, climb) + wob, z: ION_Z, s: 1 };
      }
      ions.set(i, p.x, p.y, p.z, p.s);
    }
    ions.commit();
    // 전자
    const dir = sim.ph;
    for (let k = 0; k < N_E; k++) {
      if (s.shortcut) {
        // 분리막이 없으면 전자가 전해질 안에서 지름길로 건너간다(바깥 회로로는 가지 않는다)
        const lane = k % ROWS;
        const spread = (k / ROWS) / (N_E / ROWS);
        const dd = s.mode === 'charge' ? 1 : -1;
        const f = (((t * 0.55 * dd + spread) % 1) + 1) % 1;
        els.set(k, lerp(-0.92, 0.92, f), OY + rowY(lane) + 0.09, ION_Z, 1);
        continue;
      }
      if (trial === 'electron-electrolyte') {
        // 전자가 전해질로 가 보려다 분리막 앞에서 막힌다
        if (k < 12) {
          const lane = k % ROWS;
          const go = smooth(0.0 + k * 0.04, 1.4 + k * 0.04, tt);
          const stuck = go >= 1;
          const jx = stuck ? Math.sin(tt * 20 + k * 2) * 0.012 : 0;
          const x0 = slotCathodeX(0) - 0.13 * (k >= 6 ? 1 : 0) - 0.08;
          els.set(k, lerp(x0, -0.1, go) + jx, OY + rowY(lane) + 0.09, ION_Z, 1);
          continue;
        }
      }
      let f = (((dir + k / N_E) % 1) + 1) % 1;
      path.at(f, v);
      let sc = 1;
      // 극판 속으로 들어가고 나오는 끝에서는 점점 작아지고, 기기 안(가운데)에서는 보이지 않는다
      sc *= smooth(0, 0.035, f) * smooth(1, 0.965, f);
      if (Math.abs(v.x) < DEVICE_HALF - 0.02 && v.y > OY + WIRE_TOP - 0.1) sc = 0;
      els.set(k, v.x, v.y, v.z, sc);
    }
    els.commit();
    // 막힘 표시
    if (trial === 'electron-electrolyte') {
      blockMark.visible = tt > 1.0;
      blockMark.position.set(-0.09, OY + 1.05, 0.34);
      blockMark.scale.setScalar(1 + 0.12 * Math.sin(tt * 10));
    } else if (trial === 'ion-wire') {
      blockMark.visible = tt > 1.1;
      blockMark.position.set(-1.45, OY + BODY_H + 0.02, 0.34);
      blockMark.scale.setScalar(1 + 0.12 * Math.sin(tt * 10));
    } else blockMark.visible = false;
    // 분리막·스위치
    slats.visible = !s.noSep;
    const target = s.open ? -0.95 : 0;
    swPivot.rotation.z = ease(swPivot.rotation.z, target, dt, 12);
    // 기기
    charger.visible = s.dev === 'charger';
    bulb.visible = s.dev === 'bulb';
    tagCharger.visible = s.dev === 'charger';
    tagBulb.visible = s.dev === 'bulb';
    const chargingNow = s.flowing && s.cur > 0.3;
    (led.material as THREE.MeshStandardMaterial).emissiveIntensity = chargingNow ? 2.4 : s.q >= 0.999 && s.dev === 'charger' ? 0.9 : 0.05;
    (filament.material as THREE.MeshStandardMaterial).emissiveIntensity = s.lit * 4;
    const gm = globeGlow.material as THREE.MeshStandardMaterial;
    gm.opacity = s.lit * 0.75;
    gm.emissiveIntensity = s.lit * 2.6;
    // 화살표(방향)
    const dirSign = s.mode === 'charge' ? 1 : s.mode === 'discharge' ? -1 : 0;
    const showAr = dirSign !== 0 && !s.shortcut;
    ionArrow.visible = showAr;
    eArrow.visible = showAr;
    ionArrow.scale.x = dirSign || 1;
    eArrow.scale.x = dirSign || 1;
    (ionArrow.material as THREE.MeshBasicMaterial).opacity = s.flowing ? 0.95 : 0.35;
    (eArrow.material as THREE.MeshBasicMaterial).opacity = s.flowing ? 0.95 : 0.35;
    // 충전량 막대
    fill.scale.y = Math.max(0.001, s.q * (GH - 0.04));
    fillMat.color.setHSL(lerp(0.0, 0.38, smooth(0.05, 0.8, s.q)), 0.65, 0.5);
    fillMat.emissive.setHSL(lerp(0.0, 0.38, smooth(0.05, 0.8, s.q)), 0.7, 0.3);
    void t0;
  };

  return {
    object: g,
    experience: exp,
    sim,
    update,
    dispose() {
      exp.dispose();
      ions.dispose();
      els.dispose();
      xTex.dispose();
      const w = window as unknown as { __battery?: unknown };
      if (w.__battery === hook) delete w.__battery;
    }
  };
}
