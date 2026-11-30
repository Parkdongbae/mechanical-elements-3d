// 500 마그데부르크 압력계 키트 — 같은 기구(부채꼴·바늘 축·베어링)를 앞 그림과 자른 그림에 한 벌씩 쓴다.
// 압력 p(t) 하나가 시간표, 팔 각 β 는 링크 길이 조건의 닫힌 식. 설계표 docs/mm507-sheets/500.md
import * as THREE from 'three';
import { brass, darkSteel, paint, steel } from '../../models/materials';
import { annularSector, extrude, lathe, merge, mesh, shapeFrom, stadiumShape, tubeProfile, type V2 } from '../../models/parts/geom';
import { involuteOutline } from '../../models/parts/gears';
import { zExt, zRod } from './k336';
import { spurGear } from './gear';
import { setMM } from './mm';

const DEG = Math.PI / 180;
const TAU = Math.PI * 2;

export const K500 = {
  /** 링크 길이 |P − Q| */
  LINK: 0.34921,
  /** 팔 길이 */
  ARM: 0.13,
  /** 팔의 쉬는 각(부채꼴 로컬) */
  ARM0: 52.5 * DEG,
  /** 부채꼴 축 높이(바늘 축 위) */
  SECTOR_Y: 0.504,
  /** 바늘 축 높이(두 그림 공통) */
  AXIS_Y: 1.98,
  /** 앞 그림 가운데 (x, y) */
  F: [-0.72, 1.98] as V2,
  /** 앞 그림 묶음 위치 */
  POS_F: [-0.72, 1.98, -0.55] as [number, number, number],
  /** 자른 그림 묶음 위치 */
  POS_S: [1.33, 1.98, 0.15] as [number, number, number],
  /** 원판 가운데 x(쉬는 자리), 원판 반높이 */
  XD: 1.33,
  RD: 0.765,
  PERIOD: 16
} as const;

const clamp01 = (u: number): number => (u < 0 ? 0 : u > 1 ? 1 : u);
const smooth = (u: number): number => {
  const c = clamp01(u);
  return c - Math.sin(TAU * c) / TAU;
};

/** 압력 p(t) — 주기 16 초, 0 ~ 10 기압 */
export function pressure500(t: number): number {
  const tc = ((t % K500.PERIOD) + K500.PERIOD) % K500.PERIOD;
  return 5.8 * smooth((tc - 1) / 2.5) + 4.2 * smooth((tc - 5) / 3) - 5 * smooth((tc - 9.5) / 2) - 5 * smooth((tc - 12.5) / 3);
}

/** 팔 각 β(라디안) — 링크 길이 0.34921 조건의 닫힌 식. delta = 원판 가운데가 나온 양 */
export function beta500(delta: number): number {
  const d = 0.2224 - delta;
  const K = K500.LINK * K500.LINK - d * d - 0.04 - 0.0169 - 0.004225;
  const A1 = 0.052;
  const B1 = -0.0169;
  const r1 = Math.hypot(A1, B1);
  const phi1 = Math.atan2(B1, A1);
  return Math.asin(K / r1) - phi1;
}

export interface State500 {
  p: number;
  delta: number;
  beta: number;
  sigma: number;
  psi: number;
  /** 팔 끝 P, 밀대 핀 Q (자른 그림 세계 좌표) */
  P: [number, number, number];
  Q: [number, number, number];
}

export function state500(t: number): State500 {
  const p = pressure500(t);
  const delta = 0.01 * p;
  const beta = beta500(delta);
  const sigma = beta - 52.5 * DEG;
  const psi = -5 * (beta - 30 * DEG);
  const P: [number, number, number] = [1.0476, 2.484 + K500.ARM * Math.sin(beta), 0.15 + K500.ARM * Math.cos(beta)];
  const Q: [number, number, number] = [1.27 - delta, 2.284, 0.215];
  return { p, delta, beta, sigma, psi, P, Q };
}

/** 원판 가운데 선 x_A(r) — r = y − 1.98 */
export function diskX500(r: number, delta: number): number {
  const a = Math.abs(r);
  const w = clamp01((a - 0.06) / 0.06) * clamp01((0.71 - a) / 0.06);
  const q = 1 - (r / K500.RD) * (r / K500.RD);
  return K500.XD - delta * q * q - 0.018 * Math.sin((TAU * a) / 0.13) * w;
}

/** 부채꼴 몸 윤곽(반시계): 이 12 개(각 234° ~ 306°) → 허브 쪽 다섯 점 */
export function sector500(): V2[] {
  const pts = involuteOutline(60, 0.434, 0.4025, Math.PI / 60);
  const keep: V2[] = [];
  for (const p of pts) {
    let a = Math.atan2(p[1], p[0]) / DEG;
    if (a < 0) a += 360;
    if (a >= 234 - 1e-6 && a <= 306 + 1e-6) keep.push(p);
  }
  return [...keep, [0.055, -0.02], [0.04, 0.035], [0, 0.052], [-0.04, 0.035], [-0.055, -0.02]];
}

/** 핀의 몸과 양쪽 머리(축 x, 원점 = 핀 가운데) — 링크 고리(반지름 0.030) 양옆으로 머리가 나와 핀이 보인다 */
export function pinEnds500(): THREE.Mesh {
  const geos: THREE.BufferGeometry[] = [];
  for (const [r, x0, x1] of [
    [0.011, -0.039, 0.039],
    [0.018, -0.045, -0.036],
    [0.018, 0.036, 0.045]
  ] as [number, number, number][]) {
    const c = new THREE.CylinderGeometry(r, r, x1 - x0, 20);
    c.rotateZ(Math.PI / 2);
    c.translate((x0 + x1) / 2, 0, 0);
    geos.push(c);
  }
  return mesh(merge(geos), steel());
}

export interface Mech500 {
  group: THREE.Group;
  /** 회전 rotation.z = σ */
  sector: THREE.Group;
  /** 회전 rotation.z = ψ */
  spindle: THREE.Group;
}

/** 기구 한 벌 — 로컬 x = 앞에서 보아 오른쪽, y = 위, z = 앞쪽, 원점 = 바늘 축. kind 'F'(앞 그림) / 'S'(자른 그림, 팔까지) */
export function mech500(kind: 'F' | 'S'): Mech500 {
  const S = kind === 'S';
  const group = new THREE.Group();
  group.name = `mech${kind}`;

  // 부채꼴 묶음
  const sector = new THREE.Group();
  sector.name = `sector${kind}`;
  sector.position.set(0, K500.SECTOR_Y, 0);
  const body = mesh(extrude(shapeFrom(sector500()), 0.05), brass());
  body.name = `sectorBody${kind}`;
  body.position.z = 0.395;
  setMM(body, { kind: 'gear', fn: 'sector500', teeth: 60, module: 0.014, rp: 0.42, ra: 0.434, rf: 0.4025, width: 0.05, axis: 'z' });
  sector.add(body);
  const axle = mesh(zRod(0.022, S ? 0.262 : 0.306, 0.432), steel());
  axle.name = `sectorAxle${kind}`;
  sector.add(axle);
  if (S) {
    const armGeo = zExt(stadiumShape(0, 0, K500.ARM, 0, 0.026), 0.2724, 0.2924);
    armGeo.rotateZ(K500.ARM0);
    const crank = mesh(armGeo, paint(0xc62218));
    crank.name = 'crank';
    sector.add(crank);
    const pin = mesh(new THREE.SphereGeometry(0.024, 24, 16), steel());
    pin.name = 'pinP';
    pin.position.set(K500.ARM * Math.cos(K500.ARM0), K500.ARM * Math.sin(K500.ARM0), 0.2824);
    setMM(pin, { kind: 'pin', point: [0, 0, 0] });
    const ends = pinEnds500();
    ends.name = 'pinPEnds';
    ends.rotation.y = Math.PI / 2; // 로컬 z = 세계 x — 팔을 꿰뚫는 방향
    pin.add(ends);
    sector.add(pin);
  }
  group.add(sector);

  // 바늘 축 묶음
  const spindle = new THREE.Group();
  spindle.name = `spindle${kind}`;
  const sp = mesh(zRod(0.0235, 0.306, 0.545), steel());
  sp.name = `spindleAxle${kind}`;
  spindle.add(sp);
  const pinion = spurGear(12, 0.014, { width: 0.05, spokes: 0, driver: true });
  pinion.name = `pinion${kind}`;
  pinion.position.z = 0.395;
  pinion.rotation.z = 67.5 * DEG;
  spindle.add(pinion);
  const outline: V2[] = S
    ? [[-0.26, -0.012], [0.31, -0.01], [0.31, -0.032], [0.37, 0], [0.31, 0.032], [0.31, 0.01], [-0.26, 0.012]]
    : [[-0.55, -0.012], [0.72, -0.01], [0.72, -0.036], [0.8, 0], [0.72, 0.036], [0.72, 0.01], [-0.55, 0.012]];
  const parts: THREE.BufferGeometry[] = [extrude(shapeFrom(outline), 0.015)];
  if (!S) {
    const moon = extrude(annularSector(0.034, 0.056, -2.094, 2.094), 0.015);
    moon.translate(-0.6, 0, 0);
    parts.push(moon);
  }
  const pg = merge(parts);
  pg.rotateZ(270 * DEG);
  pg.translate(0, 0, 0.5225);
  const pointer = mesh(pg, paint(0xc62218));
  pointer.name = `pointer${kind}`;
  spindle.add(pointer);
  const hub = mesh(zRod(0.05, 0.508, 0.537), paint(0x7c1510));
  hub.name = `pointerHub${kind}`;
  spindle.add(hub);
  group.add(spindle);

  // 베어링 둘(고정)
  const z0 = S ? 0.293 : 0.322;
  const mk = (): THREE.BufferGeometry => {
    const b = lathe(tubeProfile(0.025, 0.055, z0, 0.36), 32);
    b.rotateX(Math.PI / 2);
    return b;
  };
  const b2 = mk();
  b2.translate(0, K500.SECTOR_Y, 0);
  const bearings = mesh(merge([mk(), b2]), darkSteel());
  bearings.name = `bearings${kind}`;
  group.add(bearings);

  return { group, sector, spindle };
}

/** 눈금 숫자 평면 — 투명 바탕에 검은 굵은 글자. 텍스처는 모델 dispose 에서 해제 */
export function digit500(text: string, h: number): THREE.Mesh {
  const ch = 128;
  const cw = text.length > 1 ? 192 : 112;
  const cv = document.createElement('canvas');
  cv.width = cw;
  cv.height = ch;
  const ctx = cv.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, cw, ch);
    ctx.fillStyle = '#15181c';
    ctx.font = 'bold 104px Arial, Helvetica, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, cw / 2, ch / 2 + 6);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false });
  const m = new THREE.Mesh(new THREE.PlaneGeometry((h * cw) / ch, h), mat);
  m.name = `digit${text}`;
  return m;
}
