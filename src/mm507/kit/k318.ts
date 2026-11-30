// 318번 시계 속도 조절기 전용 키트 — 균형 바퀴·밸런스 스프링(작용/죽은 부분)·레버(커브 핀 둘)·눈금 부채. 설계표 docs/mm507-sheets/318.md
// 손으로 하는 일(바늘 각)만 시간표, 진동수 f = √(L(270°)/L), 바퀴 각 β = 90°·sin∫2πf dt.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { brass, darkSteel, paint, steel, wood } from '../../models/materials';
import { annularSector, extrude, lathe, mesh, rodProfile, shapeFrom, tubeProfile } from '../../models/parts/geom';
import type { V2 } from './belt';

export const D2R = Math.PI / 180;

export const K318 = {
  O: [0, 1.95] as V2,
  R_OUT: 0.45,
  R_IN: 0.12,
  PITCH: 0.11,
  A_IN: 1395,
  A_ARC: 315,
  A_STUD: 180,
  LSP: 5.383672,
  L_MID: 5.737111,
  AMP: 90,
  PERIOD: 16,
  PIN_R: [0.435, 0.465] as V2
};
const K = K318;

// ───────────────────────── 구동·진동수 ─────────────────────────

const ss = (x: number): number => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

/** 바늘(레버) 각 α_P(도) — 설계표 구동 표 */
export function lever318Angle(t: number): number {
  const u = ((t % K.PERIOD) + K.PERIOD) % K.PERIOD;
  if (u < 3) return 270;
  if (u < 5) return 270 + 35 * ss((u - 3) / 2);
  if (u < 8) return 305;
  if (u < 11) return 305 - 70 * ss((u - 8) / 3);
  if (u < 14) return 235;
  return 235 + 35 * ss((u - 14) / 2);
}

/** 작용 길이 L(α_P) — 안쪽 끝에서 핀까지 */
const lenOf = (alphaP: number): number => K.LSP + K.R_OUT * (K.A_ARC - alphaP) * D2R;
const freqOf = (L: number): number => Math.sqrt(K.L_MID / L);

// Φ 표: u 0~16 을 0.0005 간격 사다리꼴 적분(2π·∫f du)
const DU = 0.0005;
const NTAB = Math.round(K.PERIOD / DU);
const PHI_TAB = new Float64Array(NTAB + 1);
{
  let prev = freqOf(lenOf(lever318Angle(0)));
  for (let i = 1; i <= NTAB; i++) {
    const cur = freqOf(lenOf(lever318Angle(i * DU)));
    PHI_TAB[i] = PHI_TAB[i - 1]! + ((prev + cur) / 2) * DU * 2 * Math.PI;
    prev = cur;
  }
}
const PHI_PERIOD = PHI_TAB[NTAB]!;

export interface State318 {
  alphaP: number;
  L: number;
  f: number;
  Phi: number;
  beta: number;
}

export function state318(t: number): State318 {
  const alphaP = lever318Angle(t);
  const L = lenOf(alphaP);
  const f = freqOf(L);
  const n = Math.floor(t / K.PERIOD);
  const u = t - n * K.PERIOD;
  const x = u / DU;
  const i = Math.min(NTAB - 1, Math.max(0, Math.floor(x)));
  const Phi = n * PHI_PERIOD + PHI_TAB[i]! + (PHI_TAB[i + 1]! - PHI_TAB[i]!) * (x - i);
  return { alphaP, L, f, Phi, beta: K.AMP * Math.sin(Phi) };
}

// ───────────────────────── 스프링 ─────────────────────────

const HALF_W = 0.006;
const Z0 = 0.06;
const Z1 = 0.09;

// 쉼 중심선(안쪽 끝 a = A_IN → 바깥 끝 a = A_STUD, 1° 마다)과 안쪽 끝에서 잰 길이 s
const rOfA = (a: number): number => (a >= K.A_ARC ? K.R_OUT - (K.PITCH * (a - K.A_ARC)) / 360 : K.R_OUT);
const A_LIST: number[] = [];
const S_LIST: number[] = [];
{
  const spiralS = new Map<number, number>();
  let s = 0;
  let a = K.A_IN;
  spiralS.set(a, 0);
  const da = 0.05;
  const drda = K.PITCH / 360;
  while (a > K.A_ARC + 1e-9) {
    const a2 = Math.max(K.A_ARC, a - da);
    const r = rOfA((a + a2) / 2);
    s += Math.hypot(r, drda) * (a - a2) * D2R;
    a = a2;
    if (Math.abs(a - Math.round(a)) < 1e-6) spiralS.set(Math.round(a), s);
  }
  for (let ai = K.A_IN; ai >= K.A_ARC; ai--) {
    A_LIST.push(ai);
    S_LIST.push(spiralS.get(ai)!);
  }
  const sArc0 = S_LIST[S_LIST.length - 1]!;
  for (let ai = K.A_ARC - 1; ai >= K.A_STUD; ai--) {
    A_LIST.push(ai);
    S_LIST.push(sArc0 + K.R_OUT * (K.A_ARC - ai) * D2R);
  }
}

/** 점열(O 원점 기준 2D) → 띠(반폭 HALF_W, z0~z1) 지오메트리. 면마다 따로(평평한 면) */
function strip(pts: V2[], z0: number, z1: number): { geo: THREE.BufferGeometry; outline: V2[] } {
  const n = pts.length;
  const Ls: V2[] = [];
  const Rs: V2[] = [];
  for (let i = 0; i < n; i++) {
    const p = pts[i]!;
    const a = pts[Math.max(0, i - 1)]!;
    const b = pts[Math.min(n - 1, i + 1)]!;
    let tx = b[0] - a[0];
    let ty = b[1] - a[1];
    const l = Math.hypot(tx, ty) || 1;
    tx /= l;
    ty /= l;
    Ls.push([p[0] - ty * HALF_W, p[1] + tx * HALF_W]);
    Rs.push([p[0] + ty * HALF_W, p[1] - tx * HALF_W]);
  }
  const pos: number[] = [];
  const tri = (a: number[], b: number[], c: number[]): void => {
    pos.push(a[0]!, a[1]!, a[2]!, b[0]!, b[1]!, b[2]!, c[0]!, c[1]!, c[2]!);
  };
  const quad = (a: number[], b: number[], c: number[], d: number[]): void => {
    tri(a, b, c);
    tri(a, c, d);
  };
  const P = (q: V2, z: number): number[] => [q[0], q[1], z];
  for (let i = 0; i < n - 1; i++) {
    quad(P(Rs[i]!, z1), P(Rs[i + 1]!, z1), P(Ls[i + 1]!, z1), P(Ls[i]!, z1));
    quad(P(Ls[i]!, z0), P(Ls[i + 1]!, z0), P(Rs[i + 1]!, z0), P(Rs[i]!, z0));
    quad(P(Ls[i]!, z0), P(Ls[i]!, z1), P(Ls[i + 1]!, z1), P(Ls[i + 1]!, z0));
    quad(P(Rs[i]!, z0), P(Rs[i + 1]!, z0), P(Rs[i + 1]!, z1), P(Rs[i]!, z1));
  }
  quad(P(Ls[0]!, z0), P(Rs[0]!, z0), P(Rs[0]!, z1), P(Ls[0]!, z1));
  quad(P(Ls[n - 1]!, z0), P(Ls[n - 1]!, z1), P(Rs[n - 1]!, z1), P(Rs[n - 1]!, z0));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return { geo, outline: [...Ls, ...Rs.slice().reverse()] };
}

/** 균형 스프링 두 부분(원점 = 세계 O). β 와 α_P 에서 점열을 다시 만든다. outline = 작용 부분 띠 다각형 */
export function spring318(beta: number, alphaP: number): { active: THREE.BufferGeometry; dead: THREE.BufferGeometry; outline: V2[] } {
  const L = lenOf(alphaP);
  const at = (a: number, s: number): V2 => {
    const aa = s <= L ? a + beta * (1 - s / L) : a;
    const r = rOfA(a);
    return [r * Math.cos(aa * D2R), r * Math.sin(aa * D2R)];
  };
  const act: V2[] = [];
  const dead: V2[] = [];
  let split = false;
  for (let i = 0; i < A_LIST.length; i++) {
    const a = A_LIST[i]!;
    const s = S_LIST[i]!;
    if (s < L) {
      act.push(at(a, s));
    } else {
      if (!split) {
        // 경계 점 s = L — 원호 위 각 α_P(핀 자리, 움직이지 않음)
        const pb: V2 = [K.R_OUT * Math.cos(alphaP * D2R), K.R_OUT * Math.sin(alphaP * D2R)];
        act.push(pb);
        dead.push(pb);
        split = true;
      }
      dead.push(at(a, s));
    }
  }
  const a = strip(act, Z0, Z1);
  const d = strip(dead, Z0, Z1);
  return { active: a.geo, dead: d.geo, outline: a.outline };
}

// ───────────────────────── 균형 바퀴 ─────────────────────────

/** 균형 바퀴 묶음(원점 = O). 몸통 메시 name `balanceRim` */
export function balance318(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'balanceGroup';
  const rimGeo = lathe(tubeProfile(0.85, 0.95, 0, 0.05, 0.006), 96);
  rimGeo.rotateX(Math.PI / 2);
  const rim = mesh(rimGeo, brass());
  rim.name = 'balanceRim';
  g.add(rim);
  // 살 3 — 길이 0.77(r 0.09~0.86), 폭 0.06, z 0.01~0.04
  const spokeMat = brass();
  for (const deg of [125, 345, 235]) {
    const sp = mesh(new THREE.BoxGeometry(0.77, 0.06, 0.03), spokeMat);
    sp.position.set(0.475, 0, 0.025);
    const holder = new THREE.Group();
    holder.rotation.z = deg * D2R;
    holder.add(sp);
    g.add(holder);
  }
  // 허브 z −0.02~0.05, 콜릿 z 0.048(허브 속에 0.002)~0.095
  const hubGeo = lathe(tubeProfile(0.031, 0.1, -0.02, 0.05, 0.004), 48);
  hubGeo.rotateX(Math.PI / 2);
  g.add(mesh(hubGeo, brass()));
  const colGeo = lathe(tubeProfile(0.031, 0.115, 0.048, 0.095, 0.003), 48);
  colGeo.rotateX(Math.PI / 2);
  g.add(mesh(colGeo, brass()));
  // 빨간 표시 — 테 앞면(0.05) 위(0.0005 박음), 각 90°, r 0.90
  const red = mesh(new THREE.BoxGeometry(0.12, 0.03, 0.004), paint(0xd03020));
  red.position.set(0, 0.9, 0.0525);
  g.add(red);
  return g;
}

// ───────────────────────── 레버 ─────────────────────────

/** 레버(고리 + 팔·바늘 + 커브 핀 둘). 원점 = O, 270° 방향(−y)으로 만들어 둠. 몸통 메시 name `regLever`·`curbPinInner`·`curbPinOuter` */
export function lever318(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'leverGroup';
  const mat = steel();
  const ringGeo = lathe(tubeProfile(0.105, 0.16, 0.1, 0.12, 0.003), 64);
  ringGeo.rotateX(Math.PI / 2);
  g.add(mesh(ringGeo, mat));
  const outline: V2[] = [
    [-0.035, -0.15],
    [0.035, -0.15],
    [0.03, -1.2],
    [0.012, -1.38],
    [0, -1.45],
    [-0.012, -1.38],
    [-0.03, -1.2]
  ];
  // 팔은 고리와 같은 높이 면이 겹치지 않게 0.102~0.118
  const armGeo = extrude(shapeFrom(outline), 0.016, 0, 4);
  armGeo.translate(0, 0, 0.11);
  const arm = mesh(armGeo, mat);
  arm.name = 'regLever';
  g.add(arm);
  // 커브 핀 둘 — z 0.055 ~ 0.105(팔 속)
  const pinMat = brass();
  const names = ['curbPinInner', 'curbPinOuter'];
  [K.PIN_R[0], K.PIN_R[1]].forEach((r, i) => {
    const geo = lathe(rodProfile(0.008, 0, 0.05, 0, 0), 16);
    geo.rotateX(Math.PI / 2);
    const pin = mesh(geo, pinMat);
    pin.name = names[i]!;
    pin.position.set(0, -r, 0.055);
    g.add(pin);
  });
  return g;
}

// ───────────────────────── 눈금 부채 ─────────────────────────

/** 눈금 부채(고정, 세계 좌표). 판 name `scaleArc`·끝 띠 `slowZone`·`fastZone` */
export function scale318(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'scaleGroup';
  const [ox, oy] = K.O;
  const plateGeo = extrude(annularSector(1.25, 1.55, 230 * D2R, 310 * D2R), 0.015, 0, 24);
  plateGeo.translate(ox, oy, -0.2925);
  const plate = mesh(plateGeo, wood(0xefe6cf));
  plate.name = 'scaleArc';
  g.add(plate);
  const ticks: THREE.BufferGeometry[] = [];
  for (let a = 235; a <= 305; a += 5) {
    const b = new THREE.BoxGeometry(0.09, 0.008, 0.003);
    b.translate(1.445, 0, 0);
    b.rotateZ(a * D2R);
    b.translate(ox, oy, -0.2845);
    ticks.push(b);
  }
  g.add(mesh(mergeGeometries(ticks, false), darkSteel()));
  const zone = (a0: number, a1: number, color: number, name: string): void => {
    const geo = extrude(annularSector(1.5, 1.55, a0 * D2R, a1 * D2R), 0.003, 0, 12);
    geo.translate(ox, oy, -0.2845);
    const m = mesh(geo, paint(color));
    m.name = name;
    g.add(m);
  };
  zone(230, 240, 0x3a78c8, 'slowZone');
  zone(300, 310, 0xd03020, 'fastZone');
  return g;
}
