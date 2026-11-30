// 탐구 실험실 '탈진기 시계' 공용 3D 도구 — 벽시계(wall.ts)·회중시계(pocket.ts)가 함께 쓴다. 계획서 docs/clock-lab-plan.md 2-3·2-4·3-3·4·7절.
// 좌표 규약: 모든 부품은 '키트 좌표' — 회전축 = 로컬 Z, 원점 = 축 중심, z0~z1 은 절대 z 범위.
// 메시 원점은 z = 0 에 두고 지오메트리를 z0~z1 에 놓는다. 각은 rad(반시계 +).

import * as THREE from 'three';
import { brushedMap, brass, microNoiseMap, paint, steel } from '../../models/materials';
import { involuteOutline } from '../../models/parts/gears';
import { circlePath, extrude, lathe, mesh, pathFrom, rodProfile, shapeFrom, tubeProfile } from '../../models/parts/geom';
import type { ClockSide, HandId, RestMode } from './types';

export const D2R = Math.PI / 180;
const TAU = Math.PI * 2;
export type V2 = [number, number];

/** 바늘 계열 색 — 시침 파랑 · 분침 초록 · 초침 주황빨강 */
export const HAND_COLORS: Record<HandId, number> = { hour: 0x2f6fe0, min: 0x2fa84f, sec: 0xea5a1f };
/** 분침 → 시침 감속 기어(분침 통 10 → 분침 바퀴 30, 같은 축 피니언 8 → 시침 바퀴 32 = 12 : 1). 벽시계·회중시계 공통 */
export const MOTION_WORK = { canon: 10, minWheel: 30, minPinion: 8, hourWheel: 32 } as const;

// ─────────────────────────── 기본 도형 ───────────────────────────

/** lathe(Y축 회전체)를 Z축 회전체로 눕힌다(y → z) */
function toZ(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  geo.rotateX(Math.PI / 2);
  return geo;
}

/** 윤곽 다각형 판(구멍 목록 가능). 지오메트리는 z0~z1 에 놓인다 */
export function slabZ(
  outline: V2[],
  z0: number,
  z1: number,
  mat: THREE.Material,
  holes: { x: number; y: number; r: number }[] = []
): THREE.Mesh {
  if (z0 > z1) [z0, z1] = [z1, z0]; // 순서가 뒤집혀 들어와도 안팎이 뒤집히지 않게
  const shape = shapeFrom(outline);
  for (const h of holes) shape.holes.push(circlePath(h.x, h.y, h.r));
  const geo = extrude(shape, z1 - z0, 0, 8);
  geo.translate(0, 0, (z0 + z1) / 2);
  return mesh(geo, mat);
}

/** 둥근 모서리 사각 윤곽(반시계) */
export function roundRectPts(x0: number, y0: number, x1: number, y1: number, r: number, n = 8): V2[] {
  const rr = Math.max(0, Math.min(r, (x1 - x0) / 2, (y1 - y0) / 2));
  if (rr <= 1e-9) return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  const out: V2[] = [];
  const corner = (cx: number, cy: number, a0: number): void => {
    for (let i = 0; i <= n; i++) {
      const a = a0 + ((Math.PI / 2) * i) / n;
      out.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
    }
  };
  corner(x1 - rr, y0 + rr, -Math.PI / 2);
  corner(x1 - rr, y1 - rr, 0);
  corner(x0 + rr, y1 - rr, Math.PI / 2);
  corner(x0 + rr, y0 + rr, Math.PI);
  return out;
}

/** 원 윤곽(반시계) */
export function circlePts2(r: number, n = 48, cx = 0, cy = 0): V2[] {
  const out: V2[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return out;
}

/** z 방향 둥근 축(양끝 살짝 모따기). 기본 steel() */
export function arborZ(r: number, z0: number, z1: number, mat: THREE.Material = steel()): THREE.Mesh {
  if (z0 > z1) [z0, z1] = [z1, z0];
  const c = Math.max(0, Math.min(r * 0.25, 0.008, (z1 - z0) / 4));
  return mesh(toZ(lathe(rodProfile(r, z0, z1, c, c), 24)), mat);
}

/** 모따기 없는 관 단면(중복점 없는 사각형, 반시계) */
function plainTubeProfile(rIn: number, rOut: number, z0: number, z1: number): [number, number][] {
  return [[rIn, z0], [rOut, z0], [rOut, z1], [rIn, z1], [rIn, z0]];
}

/** z 방향 관(칼라·통·보스). c = 모따기 */
export function tubeZ(rIn: number, rOut: number, z0: number, z1: number, mat: THREE.Material = steel(), c = 0.003): THREE.Mesh {
  if (z0 > z1) [z0, z1] = [z1, z0];
  const cc = Math.min(c, (rOut - rIn) * 0.35, (z1 - z0) * 0.35);
  const prof = cc > 1e-6 ? tubeProfile(rIn, rOut, z0, z1, cc) : plainTubeProfile(rIn, rOut, z0, z1);
  return mesh(toZ(lathe(prof, 40)), mat);
}

/** z 방향 원판 */
export function discZ(r: number, z0: number, z1: number, mat: THREE.Material = steel(), segs = 48): THREE.Mesh {
  if (z0 > z1) [z0, z1] = [z1, z0];
  return mesh(toZ(lathe(rodProfile(r, z0, z1, 0, 0), segs)), mat);
}

/** 고리 판(문자판 고리 등): 안·바깥 반지름 */
export function ringZ(rIn: number, rOut: number, z0: number, z1: number, mat: THREE.Material, segs = 96): THREE.Mesh {
  if (z0 > z1) [z0, z1] = [z1, z0];
  return mesh(toZ(lathe(plainTubeProfile(rIn, rOut, z0, z1), segs)), mat);
}

/**
 * 투명 아크릴 판 재질(뒷판·윗판·벽판·앞판). PartRegistry 가 userData.keep 을 보고 반투명·숨김 처리에서 뺀다.
 * 앞면만 그려(FrontSide) 상자·압출 판의 앞뒷면이 겹쳐 진해지지 않게 하고, 환경 반사를 줄여 뒤의 강조 부품이 바래지 않게 한다.
 */
export function acrylic(opacity = 0.05): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({
    color: 0xf3f8ff,
    roughness: 0.12,
    metalness: 0,
    envMapIntensity: 0.2,
    transparent: true,
    opacity,
    depthWrite: false,
    side: THREE.FrontSide
  });
  m.userData.keep = true;
  return m;
}

/** 아크릴 판 가장자리 테: 판보다 앞뒤로 0.002 씩 내민 조금 더 진한 아크릴 띠(판 면과 같은 높이로 겹치지 않는다) */
export function acrylicRim(outline: V2[], inset: V2[], z0: number, z1: number): THREE.Mesh {
  if (z0 > z1) [z0, z1] = [z1, z0];
  const m = acrylic(0.2);
  m.color.setHex(0xcfe2f7);
  const shape = shapeFrom(outline);
  shape.holes.push(pathFrom(inset));
  const geo = extrude(shape, z1 - z0 + 0.004, 0, 8);
  geo.translate(0, 0, (z0 + z1) / 2);
  const r = mesh(geo, m);
  r.castShadow = false;
  return r;
}

// ─────────────────────────── 시계 바퀴·피니언 ───────────────────────────

export interface ClockWheelOpts {
  z0: number;
  z1: number;
  /** 축 구멍 반지름(= 축 반지름, 빈틈 없이) */
  bore: number;
  /** 살 수(기본 5). 0 이면 민판 */
  spokes?: number;
  /** 가운데 꽉 찬 원판 반지름(기본 max(bore·2.2, rp·0.16)). 걸쇠 스터드를 올릴 때 크게 */
  webR?: number;
  /** 기본 brass() */
  mat?: THREE.Material;
  /** 살 하나에 빨간 표시(회전이 보이게, 기본 true) */
  mark?: boolean;
}

/**
 * 시계 바퀴(놋쇠, 얇은 테 + 살). 치형 위상은 kit 의 spurGear 와 같다 —
 * involuteOutline(teeth, ra, rf, π/teeth), ra = rp + m, rf = rp − 1.25m → kit 의 meshAngle 을 그대로 쓸 수 있다.
 * 살 0 번은 로컬 +x 방향(각 0)에 있고 빨간 표시도 거기에 얹힌다.
 */
export function clockWheel(teeth: number, module: number, opts: ClockWheelOpts): THREE.Group {
  const { z0, z1, bore } = opts;
  const spokes = opts.spokes ?? 5;
  const rp = (teeth * module) / 2;
  const ra = rp + module;
  const rf = rp - 1.25 * module;
  const webR = opts.webR ?? Math.max(bore * 2.2, rp * 0.16);
  const rimIn = rf * 0.86; // 살 사이 창 바깥 반지름 — 이뿌리 안쪽에 14% 남긴다
  const spokeW = Math.max(rp * 0.1, 0.012); // 살 폭(rp·0.09 이상)

  const shape = shapeFrom(involuteOutline(teeth, ra, rf, Math.PI / teeth));
  shape.holes.push(circlePath(0, 0, bore));

  // 살 사이 창: 살 중심선에서 spokeW/2 만큼 떨어진 평행 가장자리(살 폭 일정)
  let windows = false;
  if (spokes > 0 && rimIn - webR >= rp * 0.06 && webR > bore) {
    const h = spokeW / 2;
    const inner = webR;
    const gapIn = TAU / spokes - 2 * Math.asin(Math.min(0.95, h / inner));
    if (gapIn > 0.06 && h < inner * 0.9) {
      windows = true;
      const dIn = Math.asin(h / inner);
      const dOut = Math.asin(Math.min(0.95, h / rimIn));
      for (let i = 0; i < spokes; i++) {
        const a = (TAU * i) / spokes;
        const b = (TAU * (i + 1)) / spokes;
        const w = new THREE.Path();
        w.absarc(0, 0, rimIn, a + dOut, b - dOut, false);
        w.lineTo(Math.cos(b - dIn) * inner, Math.sin(b - dIn) * inner);
        w.absarc(0, 0, inner, b - dIn, a + dIn, true);
        w.closePath();
        shape.holes.push(w);
      }
    }
  }

  const geo = extrude(shape, z1 - z0, 0, 10);
  geo.translate(0, 0, (z0 + z1) / 2);
  const body = mesh(geo, opts.mat ?? brass());
  body.name = 'wheel';
  const g = new THREE.Group();
  g.add(body);

  if (opts.mark !== false) {
    // 앞면(z1) 위에 0.002 박아 얹는 빨간 표시(두께 0.004 → z1−0.002 ~ z1+0.002)
    const len = windows ? (rimIn - webR) * 0.7 : rf * 0.2;
    const rc = windows ? (rimIn + webR) / 2 : rf * 0.6;
    const wid = windows ? spokeW * 0.45 : rp * 0.05;
    const box = mesh(new THREE.BoxGeometry(len, wid, 0.004), paint(0xd03020));
    box.position.set(rc, 0, z1);
    box.name = 'mark';
    box.castShadow = false;
    g.add(box);
  }
  g.userData = { teeth, module, rp, ra, rf };
  return g;
}

/** 피니언(강철, 민판). 위상 규약은 clockWheel 과 같다 */
export function clockPinion(
  teeth: number,
  module: number,
  z0: number,
  z1: number,
  bore: number,
  mat: THREE.Material = steel()
): THREE.Mesh {
  const rp = (teeth * module) / 2;
  const shape = shapeFrom(involuteOutline(teeth, rp + module, rp - 1.25 * module, Math.PI / teeth));
  shape.holes.push(circlePath(0, 0, bore));
  const geo = extrude(shape, z1 - z0, 0, 8);
  geo.translate(0, 0, (z0 + z1) / 2);
  const m = mesh(geo, mat);
  m.name = 'pinion';
  return m;
}

// ─────────────────────────── 나선 리본(태엽·헤어스프링) ───────────────────────────

export interface SpiralRibbon {
  mesh: THREE.Mesh;
  /** u = 0(안 끝)~1(바깥 끝) 에서 [반지름, 각(rad)] 를 주는 함수로 모양을 다시 만든다 */
  set(fn: (u: number) => [number, number]): void;
  dispose(): void;
}

/**
 * 단면 = 반지름 방향 두께 thick(중심선 반지름 ± thick/2), z 방향 z0~z1 인 사각형.
 * 면마다 꼭짓점을 따로 두고 법선을 직접 쓴다(모서리는 각지고 길이 방향은 매끈).
 * 각이 u 에 따라 줄어드는 쪽(시계 방향 감김)이어도 면 방향이 맞도록 색인을 다시 쓴다.
 */
export function spiralRibbon(segments: number, thick: number, z0: number, z1: number, mat: THREE.Material): SpiralRibbon {
  const n = Math.max(2, Math.floor(segments));
  const st = n + 1; // 단면 개수
  const sideVerts = 4 * st * 2;
  const total = sideVerts + 8;
  const pos = new Float32Array(total * 3);
  const nrm = new Float32Array(total * 3);
  const geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(pos, 3);
  const nrmAttr = new THREE.BufferAttribute(nrm, 3);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('normal', nrmAttr);
  const h = thick / 2;
  let flip: boolean | null = null;

  const buildIndex = (f: boolean): void => {
    const idx: number[] = [];
    for (let s = 0; s < 4; s++) {
      for (let i = 0; i < n; i++) {
        const p0 = (s * st + i) * 2;
        const q0 = p0 + 1;
        const p1 = (s * st + i + 1) * 2;
        const q1 = p1 + 1;
        // 감김 방향이 +θ 일 때 (P_i, P_i+1, Q_i), (P_i+1, Q_i+1, Q_i) 가 바깥면
        if (!f) idx.push(p0, p1, q0, p1, q1, q0);
        else idx.push(p0, q0, p1, p1, q0, q1);
      }
    }
    const b = sideVerts;
    // 단면 꼭짓점 c0..c3 = (안,z0)(밖,z0)(밖,z1)(안,z1)
    const capS = f ? [b, b + 2, b + 1, b, b + 3, b + 2] : [b, b + 1, b + 2, b, b + 2, b + 3];
    const capE = f ? [b + 4, b + 5, b + 6, b + 4, b + 6, b + 7] : [b + 4, b + 6, b + 5, b + 4, b + 7, b + 6];
    idx.push(...capS, ...capE);
    geo.setIndex(idx);
  };

  const setP = (vi: number, x: number, y: number, z: number): void => {
    pos[vi * 3] = x;
    pos[vi * 3 + 1] = y;
    pos[vi * 3 + 2] = z;
  };
  const setN = (vi: number, x: number, y: number, z: number): void => {
    nrm[vi * 3] = x;
    nrm[vi * 3 + 1] = y;
    nrm[vi * 3 + 2] = z;
  };

  const cx = new Float64Array(st);
  const cy = new Float64Array(st);

  const set = (fn: (u: number) => [number, number]): void => {
    let firstA = 0;
    let lastA = 0;
    for (let i = 0; i < st; i++) {
      const [r, a] = fn(i / n);
      if (i === 0) firstA = a;
      lastA = a;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const rin = Math.max(1e-6, r - h);
      const rout = r + h;
      cx[i] = r * ca;
      cy[i] = r * sa;
      // 단면 꼭짓점 4개 × 변 4개(변 s 는 꼭짓점 s, s+1)
      const corner = [
        [rin, z0],
        [rout, z0],
        [rout, z1],
        [rin, z1]
      ] as const;
      const sideN: [number, number, number][] = [
        [0, 0, -1],
        [ca, sa, 0],
        [0, 0, 1],
        [-ca, -sa, 0]
      ];
      for (let s = 0; s < 4; s++) {
        const A = corner[s]!;
        const B = corner[(s + 1) % 4]!;
        const vp = (s * st + i) * 2;
        setP(vp, A[0] * ca, A[0] * sa, A[1]);
        setP(vp + 1, B[0] * ca, B[0] * sa, B[1]);
        setN(vp, ...sideN[s]!);
        setN(vp + 1, ...sideN[s]!);
      }
      if (i === 0 || i === n) {
        const base = sideVerts + (i === 0 ? 0 : 4);
        for (let k = 0; k < 4; k++) setP(base + k, corner[k]![0] * ca, corner[k]![0] * sa, corner[k]![1]);
      }
    }
    const f = lastA < firstA;
    if (f !== flip) {
      flip = f;
      buildIndex(f);
    }
    // 끝 뚜껑 법선: 시작은 진행 방향의 반대, 끝은 진행 방향
    const t0x = cx[1]! - cx[0]!;
    const t0y = cy[1]! - cy[0]!;
    const l0 = Math.hypot(t0x, t0y) || 1;
    const t1x = cx[n]! - cx[n - 1]!;
    const t1y = cy[n]! - cy[n - 1]!;
    const l1 = Math.hypot(t1x, t1y) || 1;
    for (let k = 0; k < 4; k++) {
      setN(sideVerts + k, -t0x / l0, -t0y / l0, 0);
      setN(sideVerts + 4 + k, t1x / l1, t1y / l1, 0);
    }
    posAttr.needsUpdate = true;
    nrmAttr.needsUpdate = true;
    geo.computeBoundingSphere();
    geo.computeBoundingBox();
  };

  set((u) => [0.1 + 0.3 * u, u * TAU * 3]);
  const m = mesh(geo, mat);
  m.name = 'ribbon';
  return {
    mesh: m,
    set,
    dispose(): void {
      geo.dispose();
    }
  };
}

// ─────────────────────────── 래칫·걸쇠 ───────────────────────────

/**
 * 톱니 래칫. sign = +1: 래칫이 걸쇠에 대해 + 방향(반시계)으로는 넘어가고 − 는 막힘. −1: 그 반대.
 * sign = +1 일 때 래칫 좌표 각 a 를 피치 p = 2π/N 로 나눈 나머지 a' ∈ [0, p) 에서
 * r(a') = rTip − (rTip − rRoot)·a'/p (a' = 0 이 이끝, a' → p 가 뿌리, 그 다음이 곧은 면). sign = −1 은 a → −a 로 거울.
 */
export interface Ratchet {
  N: number;
  pitch: number;
  rRoot: number;
  rTip: number;
  sign: 1 | -1;
  /** 닫힌 윤곽(반시계) */
  outline: V2[];
  /** 래칫 좌표 각 a(rad)에서 윤곽 반지름 */
  radiusAt(a: number): number;
}

export function makeRatchet(N: number, rRoot: number, rTip: number, sign: 1 | -1): Ratchet {
  const pitch = TAU / N;
  const m = 8; // 한 이의 등(경사면) 분할 수
  let pts: V2[] = [];
  for (let k = 0; k < N; k++) {
    for (let j = 0; j <= m; j++) {
      const a = k * pitch + (pitch * j) / m;
      const r = rTip - ((rTip - rRoot) * j) / m;
      pts.push([r * Math.cos(a), r * Math.sin(a)]); // j = m 이 뿌리, 다음 이의 j = 0(이끝)과 같은 각 → 곧은 면
    }
  }
  if (sign === -1) pts = pts.map(([x, y]) => [x, -y] as V2).reverse();
  const radiusAt = (a: number): number => {
    const aa = sign === 1 ? a : -a;
    const mod = aa - Math.floor(aa / pitch) * pitch;
    return rTip - ((rTip - rRoot) * mod) / pitch;
  };
  return { N, pitch, rRoot, rTip, sign, outline: pts, radiusAt };
}

/**
 * 걸쇠 풀이. 걸쇠는 P(래칫 중심 기준 좌표)에서 피벗하고 끝점은 P 에서 길이 L.
 * 래칫이 rho(rad) 만큼 돌았을 때 끝점이 윤곽 위에 얹히는 걸쇠 각 κ(P→끝점 방향의 절대 각)를 돌려준다.
 * kIn = 끝점이 뿌리 원보다 안쪽에 오는 각, kOut = 이끝 원보다 바깥에 오는 각.
 * kIn → kOut 로 60등분 훑어 처음으로 '끝점 반지름 ≥ radiusAt(끝점 각 − rho)' 가 되는 구간을 이분법(40회)으로 좁힌다.
 */
export function solveClick(r: Ratchet, P: V2, L: number, rho: number, kIn: number, kOut: number): number {
  const f = (k: number): number => {
    const x = P[0] + L * Math.cos(k);
    const y = P[1] + L * Math.sin(k);
    return Math.hypot(x, y) - r.radiusAt(Math.atan2(y, x) - rho);
  };
  if (f(kIn) >= 0) return kIn;
  const steps = 60;
  let prev = kIn;
  for (let j = 1; j <= steps; j++) {
    const k = kIn + ((kOut - kIn) * j) / steps;
    if (f(k) >= 0) {
      let lo = prev;
      let hi = k;
      for (let it = 0; it < 40; it++) {
        const mid = (lo + hi) / 2;
        if (f(mid) >= 0) hi = mid;
        else lo = mid;
      }
      return hi;
    }
    prev = k;
  }
  return kOut;
}

/**
 * 끝점이 뿌리 구석(곧은 면 바로 옆, 반지름 rRoot)에 앉고 걸쇠 몸통이 접선에서 바깥으로 liftDeg 들리도록 피벗 위치를 정해 준다.
 * 몸통은 곧은 면의 반대쪽(이의 등 쪽)으로 뻗는다 — 래칫이 막히는 방향으로 밀면 걸쇠가 압축되어 이 속으로 파고든다(자기 잠금).
 * tipAngle = 끝점의 절대 각(rad, rho = 0 일 때 곧은 면이 이 각에 있다고 본다 — 실제 호출 때는 rho 에 rho0 를 더해 맞춘다).
 * 반환: P, 앉은 각 kSeat, 권장 kIn·kOut, rho0(끝점이 정확히 뿌리 구석에 앉는 rho 오프셋 = tipAngle mod 피치).
 * 래칫이 넘어가는 방향으로 rho0 에서 시작해 한 피치 돌 동안 끝점은 등을 타고 오르고, 한 피치마다 한 번 떨어진다.
 * (sign = +1 이면 이때 κ 는 감소, sign = −1 이면 증가 — 끝점이 바깥으로 오르는 쪽으로 걸쇠가 도는 방향이다.)
 */
export function clickLayout(
  r: Ratchet,
  tipAngle: number,
  L: number,
  liftDeg: number
): { P: V2; kSeat: number; kIn: number; kOut: number; rho0: number } {
  const lift = liftDeg * D2R;
  const ca = Math.cos(tipAngle);
  const sa = Math.sin(tipAngle);
  const rx = ca; // 반지름 방향 단위벡터
  const ry = sa;
  const tx = -sa; // 접선(+θ) 단위벡터
  const ty = ca;
  const T: V2 = [r.rRoot * rx, r.rRoot * ry];
  // 끝점 → 피벗 방향: 접선의 '곧은 면 반대쪽'(sign=+1 이면 −θ) 과 바깥 방향의 합
  const s = r.sign;
  const dx = -s * tx * Math.cos(lift) + rx * Math.sin(lift);
  const dy = -s * ty * Math.cos(lift) + ry * Math.sin(lift);
  const P: V2 = [T[0] + L * dx, T[1] + L * dy];
  const kSeat = Math.atan2(T[1] - P[1], T[0] - P[0]);
  const radOf = (k: number): number => Math.hypot(P[0] + L * Math.cos(k), P[1] + L * Math.sin(k));
  const eps = 0.5 * D2R;
  // 끝점 반지름이 커지는 쪽(+1 이면 k 가 늘 때 커짐)
  const dir = radOf(kSeat + eps) > radOf(kSeat - eps) ? 1 : -1;
  let kOut = kSeat;
  for (let i = 0; i < 360; i++) {
    kOut += dir * 0.5 * D2R;
    if (radOf(kOut) > r.rTip + 0.02) break;
  }
  let kIn = kSeat;
  let prevR = radOf(kIn);
  for (let i = 0; i < 360; i++) {
    const nk = kIn - dir * 0.25 * D2R;
    const nr = radOf(nk);
    if (nr > prevR) break; // 가장 안쪽을 지났다
    kIn = nk;
    prevR = nr;
    if (nr < r.rRoot - 0.02) break;
  }
  const p = r.pitch;
  const rho0 = ((tipAngle % p) + p) % p;
  return { P, kSeat, kIn, kOut, rho0 };
}

/**
 * 걸쇠 몸통(피벗 원점, +x 방향이 끝점 쪽인 뾰족한 쐐기 판, 길이 L, 피벗 쪽 폭 w). 끝은 한 점으로 모인다.
 * 래칫의 곧은 면에 닿는 쪽(sign = +1 이면 로컬 −y)은 곧게 뻗어 납작하고 반대쪽은 볼록하게 두툼하다. 피벗 구멍 반지름 hole.
 */
export function clickBody(
  L: number,
  w: number,
  z0: number,
  z1: number,
  hole: number,
  sign: 1 | -1,
  mat: THREE.Material = steel()
): THREE.Mesh {
  const hw = w / 2;
  let pts: V2[] = [];
  // 반시계: 끝점 → 볼록한 +y 쪽 가장자리 → 피벗 뒤쪽 반원 → 곧은 −y 가장자리 → 끝점
  pts.push([L, 0], [L * 0.78, w * 0.09], [L * 0.5, w * 0.26], [L * 0.2, w * 0.42], [0, hw]);
  for (let i = 1; i < 12; i++) {
    const a = Math.PI / 2 + (Math.PI * i) / 12;
    pts.push([Math.cos(a) * hw, Math.sin(a) * hw]);
  }
  pts.push([0, -hw]);
  if (sign === -1) pts = pts.map(([x, y]) => [x, -y] as V2).reverse();
  return slabZ(pts, z0, z1, mat, [{ x: 0, y: 0, r: hole }]);
}

// ─────────────────────────── 가는 막대 ───────────────────────────

/** 두 점을 잇는 가는 막대(누름 스프링 철사·줄). set(a, b) 로 다시 놓는다(길이는 scale 로) */
export interface Link {
  mesh: THREE.Mesh;
  set(a: THREE.Vector3, b: THREE.Vector3): void;
}

export function linkRod(r: number, mat: THREE.Material = steel()): Link {
  const m = mesh(new THREE.CylinderGeometry(r, r, 1, 10), mat);
  const up = new THREE.Vector3(0, 1, 0);
  const dir = new THREE.Vector3();
  return {
    mesh: m,
    set(a: THREE.Vector3, b: THREE.Vector3): void {
      dir.subVectors(b, a);
      const len = dir.length();
      m.position.addVectors(a, b).multiplyScalar(0.5);
      if (len > 1e-9) m.quaternion.setFromUnitVectors(up, dir.multiplyScalar(1 / len));
      m.scale.set(1, Math.max(len, 1e-6), 1);
    }
  };
}

// ─────────────────────────── 바늘 ───────────────────────────

/**
 * 바늘(검푸른 강철). 원점 = 축, +y 방향으로 길이 len, 뒤로 tail 만큼, 뿌리 폭 w → 끝 폭 w·0.25,
 * 축 둘레 고리(구멍 hole). style 'spade' 는 끝 가까이에 볼록한 스페이드 모양.
 */
export function clockHand(
  len: number,
  tail: number,
  w: number,
  z0: number,
  z1: number,
  hole: number,
  style: 'plain' | 'spade' = 'plain'
): THREE.Mesh {
  const boss = Math.max(hole * 1.9, w * 0.62, hole + 0.012); // 고리 바깥 반지름
  const tw = Math.min(Math.max(w * 0.3, 0.004), boss * 0.8); // 꼬리 반폭
  const half = (y: number): number => {
    let hh = (w / 2) * (1 - (0.75 * y) / len);
    if (style === 'spade') {
      const t = (y - 0.55 * len) / (0.33 * len);
      if (t > 0 && t < 1) hh += w * 0.55 * Math.pow(Math.sin(Math.PI * t), 0.85) * (1 - 0.25 * t);
    }
    return hh;
  };
  // 날개 가장자리와 고리 원이 만나는 높이 y1
  let lo = 0;
  let hi = Math.max(boss * 1.01, 1e-3);
  hi = Math.min(hi, len);
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (half(mid) ** 2 + mid * mid >= boss * boss) hi = mid;
    else lo = mid;
  }
  const y1 = hi;
  const h1 = half(y1);
  const aR = Math.atan2(y1, h1);
  const aL = Math.PI - aR;
  const yt = Math.sqrt(Math.max(0, boss * boss - tw * tw));
  const hasTail = tail > yt + 0.005;

  const pts: V2[] = [];
  const M = 40;
  for (let i = 0; i <= M; i++) {
    const y = y1 + ((len - y1) * i) / M;
    pts.push([half(y), y]); // 오른쪽 가장자리, 위로
  }
  for (let i = M; i >= 0; i--) {
    const y = y1 + ((len - y1) * i) / M;
    pts.push([-half(y), y]); // 왼쪽 가장자리, 아래로
  }
  const arc = (a0: number, a1: number): void => {
    const nseg = Math.max(2, Math.ceil(Math.abs(a1 - a0) / (8 * D2R)));
    for (let i = 1; i < nseg; i++) {
      const a = a0 + ((a1 - a0) * i) / nseg;
      pts.push([Math.cos(a) * boss, Math.sin(a) * boss]);
    }
  };
  if (hasTail) {
    const aTL = Math.atan2(-yt, -tw);
    const aTR = Math.atan2(-yt, tw) + TAU;
    arc(aL, aTL + TAU);
    pts.push([-tw, -yt], [-tw, -tail], [tw, -tail], [tw, -yt]);
    arc(aTR, aR + TAU);
  } else {
    arc(aL, aR + TAU);
  }
  // 연속한 같은 점 제거
  const clean: V2[] = [];
  for (const p of pts) {
    const q = clean[clean.length - 1];
    if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-7) clean.push(p);
  }
  const shape = shapeFrom(clean);
  shape.holes.push(circlePath(0, 0, hole));
  const geo = extrude(shape, z1 - z0, 0, 8);
  geo.translate(0, 0, (z0 + z1) / 2);
  const m = mesh(geo, steel({ color: 0x1f2d57, roughness: 0.32 }));
  m.name = 'hand';
  return m;
}

// ─────────────────────────── 문자판 ───────────────────────────

const ROMAN = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];

/**
 * 문자판 무늬 캔버스 — 보통 시계 앞모습(12 위, 3 오른쪽, 시계 방향)으로 그린다.
 * 지름 = 2·rOut 이 캔버스 한 변. mode 'hours' = 로마 숫자 + 분 눈금, 'seconds' = 60·15·30·45 + 초 눈금.
 */
function dialTexture(rIn: number, rOut: number, mode: 'hours' | 'seconds', size: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas unavailable');
  ctx.clearRect(0, 0, size, size);
  const k = size / 2 / rOut; // 단위 길이당 픽셀
  const bw = rOut - rIn; // 띠 폭
  const ink = '#1d1c26';
  ctx.translate(size / 2, size / 2);
  ctx.strokeStyle = ink;
  ctx.fillStyle = ink;
  ctx.lineCap = 'butt';
  const polar = (rad: number, ang: number): [number, number] => [rad * k * Math.sin(ang), -rad * k * Math.cos(ang)];

  // 바깥 둘레선
  ctx.lineWidth = Math.max(1.5, bw * k * 0.012);
  ctx.beginPath();
  ctx.arc(0, 0, (rOut - bw * 0.07) * k, 0, TAU);
  ctx.stroke();
  // 눈금 60개(5분마다 굵고 길게)
  const minLen = mode === 'hours' ? 0.12 : 0.16;
  const hourLen = mode === 'hours' ? 0.22 : 0.3;
  for (let i = 0; i < 60; i++) {
    const big = i % 5 === 0;
    const a = (i / 60) * TAU;
    const r0 = rOut - bw * 0.07;
    const r1 = r0 - bw * (big ? hourLen : minLen);
    ctx.lineWidth = Math.max(big ? 2.5 : 1.2, bw * k * (big ? 0.03 : 0.011));
    const [x0, y0] = polar(r0, a);
    const [x1, y1] = polar(r1, a);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }
  // 숫자(바로 선 글씨)
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (mode === 'hours') {
    const fontPx = bw * k * 0.27;
    ctx.font = `bold ${fontPx}px "Times New Roman", Georgia, serif`;
    const rc = rIn + bw * 0.36;
    for (let i = 0; i < 12; i++) {
      const [x, y] = polar(rc, (i / 12) * TAU);
      ctx.fillText(ROMAN[i]!, x, y);
    }
  } else {
    const fontPx = bw * k * 0.3;
    ctx.font = `bold ${fontPx}px "Times New Roman", Georgia, serif`;
    const rc = rIn + bw * 0.31;
    const nums: [number, string][] = [[0, '60'], [0.25, '15'], [0.5, '30'], [0.75, '45']];
    for (const [f, s] of nums) {
      const [x, y] = polar(rc, f * TAU);
      ctx.fillText(s, x, y);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** 흰 법랑 고리 + −z 쪽을 향한 무늬 판. lift = 고리 앞면을 얼마나 앞(−z)으로 내밀지 */
function dialFace(rIn: number, rOut: number, z0: number, z1: number, mode: 'hours' | 'seconds', lift: number): THREE.Mesh {
  const enamel = paint(0xf6f3ea, { roughness: 0.34, metalness: 0 });
  const ring = ringZ(rIn, rOut, z0 - lift, z1, enamel, 128);
  ring.name = mode === 'hours' ? 'dialRing' : 'dialSub';
  const tex = dialTexture(rIn, rOut, mode, mode === 'hours' ? 2048 : 1024);
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.5,
    metalness: 0,
    alphaTest: 0.08,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1
  });
  // 보통 평면(법선 +z)을 y 축 둘레로 π 돌려 법선을 −z 로. −z 에서 보면 글자가 바로 읽힌다.
  const geo = new THREE.RingGeometry(rIn, rOut, 128, 1);
  geo.rotateY(Math.PI);
  const plate = new THREE.Mesh(geo, mat);
  plate.position.z = z0 - lift - 0.001;
  plate.castShadow = false;
  plate.receiveShadow = true;
  plate.name = 'dialMarks';
  ring.add(plate);
  return ring;
}

/**
 * 문자판 고리(흰 법랑): ringZ + 캔버스 텍스처(로마 숫자 I~XII, 분 눈금 60, 굵은 5분 눈금).
 * −z 쪽에서 볼 때 글자가 바로 읽힌다. 12시 = +y, −z 에서 볼 때 시계 방향으로 숫자가 커진다(+z 에서 보면 반시계).
 * subSeconds 를 주면 그 위치(고리 중심 기준 x, y)에 작은 초 고리도 함께 만든다. 작은 고리는 큰 고리와 겹칠 수 있어
 * 앞면을 0.0012 앞으로 내밀어 같은 높이 면 겹침을 피한다.
 */
export function dialRing(
  rIn: number,
  rOut: number,
  z0: number,
  z1: number,
  subSeconds?: { x: number; y: number; rIn: number; rOut: number }
): THREE.Group {
  const g = new THREE.Group();
  g.add(dialFace(rIn, rOut, z0, z1, 'hours', 0));
  if (subSeconds) {
    const s = dialFace(subSeconds.rIn, subSeconds.rOut, z0, z1, 'seconds', 0.0012);
    s.position.set(subSeconds.x, subSeconds.y, 0);
    g.add(s);
  }
  return g;
}

// ─────────────────────────── 부품 등록부(투명 처리) ───────────────────────────

/** 부품 키마다 메시 목록을 갖고 강조/나머지(그대로·반투명·숨김) 처리를 한다 — 계획서 7절 */
export class PartRegistry<K extends string> {
  private readonly meshes = new Map<K, THREE.Mesh[]>();
  private readonly owner = new Map<THREE.Mesh, K>();
  private readonly origMat = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
  private readonly ghostCache = new Map<THREE.Material, THREE.Material>();
  private readonly forced = new Set<K>();
  private focus: Set<K> | null = null;
  private rest: RestMode = 'solid';
  // 바늘 보기: 메시마다 어느 바늘의 경로에 드는지, 어느 바늘 색으로 칠했는지
  private readonly path = new Map<THREE.Mesh, Set<HandId>>();
  private readonly tintOf = new Map<THREE.Mesh, HandId>();
  private readonly tintCache = new Map<string, THREE.Material>();
  private readonly glowCache = new Map<string, THREE.Material>();
  private hand: HandId | null = null;

  /** obj(메시나 그룹)의 모든 Mesh 자손을 key 에 등록. 이미 다른 키에 등록된 메시는 건너뛴다 */
  add(key: K, ...objs: THREE.Object3D[]): void {
    let list = this.meshes.get(key);
    if (!list) {
      list = [];
      this.meshes.set(key, list);
    }
    const added: THREE.Mesh[] = [];
    for (const o of objs) {
      o.traverse((c) => {
        const m = c as THREE.Mesh;
        if (!m.isMesh || this.owner.has(m)) return;
        this.owner.set(m, key);
        this.origMat.set(m, m.material);
        m.userData.clkCast = m.castShadow;
        m.userData.clkOrder = m.renderOrder;
        list!.push(m);
        added.push(m);
      });
    }
    for (const m of added) this.applyMesh(m);
  }

  /**
   * (이미 add 로 등록한) objs 의 메시를 바늘 경로에 넣는다. ids = 이 부품이 도는 데 쓰이는 바늘들,
   * tint = 그 바늘 계열 색으로 칠할 때만(맞물려 도는 부품의 색 구분). null 이면 색은 그대로
   */
  route(ids: readonly HandId[], tint: HandId | null, ...objs: THREE.Object3D[]): void {
    for (const o of objs) {
      o.traverse((c) => {
        const m = c as THREE.Mesh;
        if (!m.isMesh || !this.owner.has(m)) return;
        let set = this.path.get(m);
        if (!set) {
          set = new Set();
          this.path.set(m, set);
        }
        for (const id of ids) set.add(id);
        if (tint && !this.tintOf.has(m)) {
          this.tintOf.set(m, tint);
          const orig = this.origMat.get(m)!;
          this.origMat.set(m, Array.isArray(orig) ? orig.map((x) => this.tinted(x, tint, m)) : this.tinted(orig, tint, m));
          this.applyMesh(m);
        }
      });
    }
  }

  /** 바늘 보기(null = 해제). 해제하면 단계 강조(setFocus)가 다시 적용된다 */
  setHand(sel: HandId | null): void {
    this.hand = sel;
    this.applyAll();
  }

  /** 강조 부품 목록과 나머지 처리. focus = null 이면 모두 원래 재질 */
  setFocus(focus: readonly K[] | null, rest: RestMode): void {
    this.focus = focus ? new Set(focus) : null;
    this.rest = rest;
    this.applyAll();
  }

  /** 강제로 숨김(탈진기 빼기) — 포커스와 별개로 유지 */
  setForcedHidden(key: K, hidden: boolean): void {
    if (hidden) this.forced.add(key);
    else this.forced.delete(key);
    this.applyAll();
  }

  /** 강제 숨김도 아니고 rest='hide' 로 숨겨지지도 않았으면 true */
  isVisible(key: K): boolean {
    return !this.forced.has(key) && !this.restHidden(key);
  }

  has(key: K): boolean {
    return (this.meshes.get(key)?.length ?? 0) > 0;
  }

  /** 캐시한 반투명 재질만 dispose(메시는 원래 재질로 되돌린다) */
  dispose(): void {
    for (const [m, mat] of this.origMat) {
      m.material = mat;
      m.visible = true;
      m.castShadow = m.userData.clkCast as boolean;
      m.renderOrder = m.userData.clkOrder as number;
    }
    for (const g of this.ghostCache.values()) g.dispose();
    this.ghostCache.clear();
    for (const g of this.tintCache.values()) g.dispose();
    this.tintCache.clear();
    for (const g of this.glowCache.values()) g.dispose();
    this.glowCache.clear();
    this.path.clear();
    this.tintOf.clear();
    this.hand = null;
    this.meshes.clear();
    this.owner.clear();
    this.origMat.clear();
    this.forced.clear();
    this.focus = null;
  }

  private isOut(key: K): boolean {
    return this.focus !== null && !this.focus.has(key);
  }

  /** 바늘 보기 중이면 그 바늘 경로 밖, 아니면 단계 강조 밖 */
  private isOutMesh(m: THREE.Mesh, key: K): boolean {
    if (this.hand) return !this.path.get(m)?.has(this.hand);
    return this.isOut(key);
  }

  private restHidden(key: K): boolean {
    if (this.rest !== 'hide') return false;
    if (!this.hand) return this.isOut(key);
    // 바늘 보기: 그 키의 메시가 하나도 경로에 없으면 숨김
    return !(this.meshes.get(key) ?? []).some((m) => this.path.get(m)?.has(this.hand!));
  }

  private applyAll(): void {
    for (const list of this.meshes.values()) for (const m of list) this.applyMesh(m);
  }

  private applyMesh(m: THREE.Mesh): void {
    const key = this.owner.get(m)!;
    const orig = this.origMat.get(m)!;
    const mats = Array.isArray(orig) ? orig : [orig];
    const keep = mats.some((x) => x.userData?.keep === true);
    const forced = this.forced.has(key);
    if (keep) {
      // 아크릴 판: 재질도 가시성도 포커스와 무관(강제 숨김만 따른다)
      m.visible = !forced;
      m.material = orig;
      return;
    }
    const out = this.isOutMesh(m, key);
    const ghosted = out && this.rest === 'ghost';
    m.visible = !forced && !(out && this.rest === 'hide');
    const glow = this.hand !== null && !out ? (this.tintOf.get(m) ?? this.hand) : null;
    if (ghosted) m.material = Array.isArray(orig) ? orig.map((x) => this.ghostOf(x)) : this.ghostOf(orig);
    else if (glow) m.material = Array.isArray(orig) ? orig.map((x) => this.glowOf(x, glow)) : this.glowOf(orig, glow);
    else m.material = orig;
    m.castShadow = ghosted ? false : (m.userData.clkCast as boolean);
    m.renderOrder = ghosted ? 2 : (m.userData.clkOrder as number);
  }

  /** 바늘 계열 색으로 칠한 복제(바퀴 몸통은 선명하게, 피니언·축은 조금 어둡게, 빨간 표시는 흰색) */
  private tinted(mat: THREE.Material, id: HandId, m: THREE.Mesh): THREE.Material {
    const key = `${mat.uuid}:${id}:${m.name}`;
    let t = this.tintCache.get(key);
    if (!t) {
      t = mat.clone();
      const s = t as THREE.MeshStandardMaterial;
      if (s.color) {
        s.color.setHex(m.name === 'mark' ? 0xffffff : HAND_COLORS[id]);
        if (m.name !== 'wheel' && m.name !== 'hand' && m.name !== 'mark') s.color.multiplyScalar(0.78);
      }
      if (m.name === 'hand' && 'metalness' in s) {
        s.metalness = 0.4;
        s.roughness = 0.4;
      }
      this.tintCache.set(key, t);
    }
    return t;
  }

  /** '지금 도는 중' 은은한 빛 — 재질마다 바늘 색 emissive 를 얹은 복제 */
  private glowOf(mat: THREE.Material, id: HandId): THREE.Material {
    const key = `${mat.uuid}:${id}`;
    let g = this.glowCache.get(key);
    if (!g) {
      g = mat.clone();
      const s = g as THREE.MeshStandardMaterial;
      if (s.emissive) {
        s.emissive.setHex(HAND_COLORS[id]);
        s.emissiveIntensity = 0.5;
      }
      this.glowCache.set(key, g);
    }
    return g;
  }

  /** 원래 재질 하나당 하나만 만들어 캐시한 반투명 복제 */
  private ghostOf(mat: THREE.Material): THREE.Material {
    let g = this.ghostCache.get(mat);
    if (!g) {
      g = mat.clone();
      g.transparent = true;
      g.opacity = 0.14;
      g.depthWrite = false;
      const s = g as THREE.MeshStandardMaterial;
      if (s.emissive) s.emissiveIntensity = 0;
      if ('metalness' in s) {
        s.metalness = 0.25;
        s.roughness = 0.6;
        s.envMapIntensity = 0.4;
      }
      this.ghostCache.set(mat, g);
    }
    return g;
  }
}

// ─────────────────────────── 뒤집기 ───────────────────────────

/** 받침 위에서 시계를 반 바퀴 돌리는 묶음. group.rotation.y 를 0(movement) ↔ π(dial) 로 0.8초 ease-in-out */
export class Flipper {
  readonly group = new THREE.Group();
  side: ClockSide = 'movement';
  private from = 0;
  private to = 0;
  private t = 1;

  setSide(side: ClockSide, immediate = false): void {
    this.side = side;
    const target = side === 'dial' ? Math.PI : 0;
    if (immediate) {
      this.from = this.to = target;
      this.t = 1;
      this.group.rotation.y = target;
      return;
    }
    if (target === this.to && this.t >= 1) return;
    this.from = this.group.rotation.y;
    this.to = target;
    this.t = 0;
  }

  update(dt: number): void {
    if (this.t >= 1) return;
    this.t = Math.min(1, this.t + dt / 0.8);
    const e = this.t < 0.5 ? 4 * this.t ** 3 : 1 - (-2 * this.t + 2) ** 3 / 2;
    this.group.rotation.y = this.from + (this.to - this.from) * e;
  }

  /** 지금 카메라 쪽을 향한 면(회전이 절반을 넘으면 바뀜) */
  facing(): ClockSide {
    return Math.cos(this.group.rotation.y) < 0 ? 'dial' : 'movement';
  }
}

// ─────────────────────────── 정리 ───────────────────────────

/** root 아래 모든 지오메트리·재질·텍스처 dispose(공유 텍스처 microNoiseMap·brushedMap 은 건드리지 않는다) */
export function disposeTree(root: THREE.Object3D): void {
  const shared = new Set<THREE.Texture>();
  try {
    shared.add(microNoiseMap());
    shared.add(brushedMap());
  } catch {
    // 캔버스가 없는 환경 — 공유 텍스처가 아직 없으니 건너뛸 것도 없다
  }
  const texKeys = ['map', 'roughnessMap', 'bumpMap', 'normalMap', 'metalnessMap', 'emissiveMap', 'alphaMap', 'aoMap', 'envMap', 'lightMap'];
  const done = new Set<unknown>();
  const dropMat = (mat: THREE.Material): void => {
    if (done.has(mat)) return;
    done.add(mat);
    const rec = mat as unknown as Record<string, unknown>;
    for (const k of texKeys) {
      const t = rec[k];
      if (t instanceof THREE.Texture && !shared.has(t) && !done.has(t)) {
        done.add(t);
        t.dispose();
      }
    }
    mat.dispose();
  };
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    if (m.geometry && !done.has(m.geometry)) {
      done.add(m.geometry);
      m.geometry.dispose();
    }
    if (Array.isArray(m.material)) m.material.forEach(dropMat);
    else if (m.material) dropMat(m.material);
  });
}
