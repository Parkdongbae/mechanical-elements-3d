// 제철관 — 고로 단면(주인공 전시): 높이 9 m 의 병 모양 단면(위가 좁고 배가 부름), 열풍로·열풍 관·송풍구·출선구·원료 스킵 컨베이어.
// 알갱이 움직임: 철광석·코크스가 켜켜이 내려가고, 아래에서 올라오는 CO 가스가 철광석의 산소를 떼어 CO₂ 가 되며,
// 산소를 잃은 철이 녹아 쇳물로 고이고 슬래그가 떠요(값 T21). 조작: 뜨거운 바람 세기·원료 넣기·쇳물 꺼내기.

import * as THREE from 'three';
import type { CameraView, Experience, ExperienceCtx } from '../../../../musk/types';
import { Particles } from '../../../../musk/kit/fx';
import { sfx } from '../../../../musk/kit/audio';
import { mergeStatic } from '../../../../musk/kit/merge';
import { type Ctx, focusFit, light, tagSheet, person, rod, hatchTexture, heatInstMat, heatSurfaceMat, latheOf, profileR, smooth, clamp01, lerp, rng, STEEL_COLOR, STEEL_COLOR2 } from '../common';
import { TEXT } from '../data';
import type { Part } from './index';

export const BF_CX = -10.2;
export const BF_CZ = -8.3;
const CX = BF_CX;
const CZ = BF_CZ;

/** 안쪽(벽돌) 단면: [반지름, 높이] — 노상(원통) → 보시(넓어짐) → 배 → 로 몸통(좁아짐) → 목 */
const INNER: [number, number][] = [
  [1.9, 1.6],
  [1.9, 3.2],
  [2.5, 4.5],
  [2.5, 5.3],
  [1.6, 8.0],
  [1.6, 8.6]
];
const WALL = 0.3;
const OUTER: [number, number][] = [[INNER[0]![0] + WALL, 1.4], ...INNER.slice(1).map(([r, y]) => [r + WALL, y] as [number, number])];
const CAP_OUT: [number, number] = [0.5, 9.15];
const CAP_IN: [number, number] = [0.45, 8.95];

const Y_TOP = 8.4;
const DY = 0.34;
const NCOL = 13;
const LAYERS = 2;
const Y_MELT = 3.55;
const Y_BURN = 2.95;
const HEARTH_Y = 1.6;
const ROWS_MAX = 24;
const GR_MAX = ROWS_MAX * NCOL * LAYERS;
const OX_PER = 2;
const FLY_MAX = 80;
const GAS_MAX = 220;
const DROP_MAX = 160;

interface Row {
  id: number;
  y: number;
  type: 0 | 1; // 0 철광석, 1 코크스
  red: number;
  last: number;
  melted: boolean;
  burn: number;
}

export interface BlastApi {
  setBlast(v: number): void;
  blast(): number;
  feed(type: 0 | 1): void;
  setAuto(on: boolean): void;
  tap(): boolean;
  stats(): { iron: number; slag: number; red: number; warm: number; tapping: boolean; queue: number };
  reset(): void;
}

const hash = (a: number, b: number, c: number, d = 0): number => {
  let h = (a * 374761393 + b * 668265263 + c * 2147483647 + d * 1274126177) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

export function buildBlast(c: Ctx): Part {
  const kit = c.kit;
  const T = TEXT.bf;
  const bright = c.bright;
  const warm = { value: 0.6 };

  // ───────── 정적 구조(합쳐서 그림) ─────────
  buildStatic(c);

  // ───────── 로 몸통(반쪽 단면) ─────────
  const outerPts: [number, number][] = [...OUTER, CAP_OUT];
  const innerPts: [number, number][] = [...INNER, CAP_IN];
  const shell = new THREE.Mesh(latheOf(outerPts, 56, Math.PI / 2, Math.PI), c.P.get('st:bfShell', () => new THREE.MeshStandardMaterial({ color: bright ? 0x8a929d : 0x6a727d, metalness: 0.7, roughness: 0.45, side: THREE.DoubleSide })));
  shell.position.set(CX, 0, CZ);
  shell.castShadow = true;
  const lining = new THREE.Mesh(latheOf(innerPts, 56, Math.PI / 2, Math.PI), heatSurfaceMat(0x7a4636, 3.0, 8.4, warm, THREE.BackSide));
  lining.position.set(CX, 0, CZ);
  kit.root.add(shell, lining);
  // 단면(자른 면): 벽 두께가 보이게 빗금
  const cutTex = hatchTexture().clone();
  cutTex.userData.keep = false;
  cutTex.repeat.set(3, 3);
  cutTex.needsUpdate = true;
  const cutMat = new THREE.MeshStandardMaterial({ map: cutTex, roughness: 0.6, metalness: 0.2, side: THREE.DoubleSide });
  const half = (sign: 1 | -1): THREE.ShapeGeometry => {
    const pts: [number, number][] = [...OUTER, CAP_OUT, CAP_IN, ...INNER.slice().reverse(), [0, HEARTH_Y], [0, 1.4]];
    const ordered = sign === 1 ? pts : pts.slice().reverse();
    const sh = new THREE.Shape(ordered.map(([r, y]) => new THREE.Vector2(sign * r, y)));
    return new THREE.ShapeGeometry(sh);
  };
  const cutR = new THREE.Mesh(half(1), cutMat);
  const cutL = new THREE.Mesh(half(-1), cutMat);
  cutR.position.set(CX, 0, CZ);
  cutL.position.set(CX, 0, CZ);
  kit.root.add(cutR, cutL);
  // 노상 바닥(안쪽)
  const floor = new THREE.Mesh(new THREE.CircleGeometry(INNER[0]![0], 40, 0, Math.PI), c.P.get('st:bfFloor', () => new THREE.MeshStandardMaterial({ color: 0x3a2018, roughness: 0.9 })));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(CX, HEARTH_Y + 0.004, CZ);
  kit.root.add(floor);

  // ───────── 쇳물·슬래그 웅덩이 ─────────
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: new THREE.Color(1, 0.3, 0.02), emissiveIntensity: 2.0, roughness: 0.4, metalness: 0 });
  const slagMat = new THREE.MeshStandardMaterial({ color: 0x2c2723, emissive: new THREE.Color(0.35, 0.1, 0.02), emissiveIntensity: 0.8, roughness: 0.7 });
  const rr = INNER[0]![0] - 0.03;
  const poolGeo = new THREE.CylinderGeometry(rr, rr, 1, 40, 1, false, Math.PI / 2, Math.PI);
  const faceGeo = new THREE.PlaneGeometry(rr * 2, 1);
  const iron = new THREE.Mesh(poolGeo, ironMat);
  const ironFace = new THREE.Mesh(faceGeo, ironMat);
  const slag = new THREE.Mesh(poolGeo, slagMat);
  const slagFace = new THREE.Mesh(faceGeo, slagMat);
  iron.position.x = CX;
  iron.position.z = CZ;
  slag.position.x = CX;
  slag.position.z = CZ;
  ironFace.position.set(CX, 0, CZ + 0.003);
  slagFace.position.set(CX, 0, CZ + 0.003);
  kit.root.add(iron, ironFace, slag, slagFace);

  // ───────── 알갱이(철광석·코크스) ─────────
  const grainGeo = new THREE.IcosahedronGeometry(1, 1);
  const aHeat = new THREE.InstancedBufferAttribute(new Float32Array(GR_MAX), 1);
  aHeat.setUsage(THREE.DynamicDrawUsage);
  grainGeo.setAttribute('aHeat', aHeat);
  const grains = new THREE.InstancedMesh(grainGeo, heatInstMat(0xffffff, 0.75), GR_MAX);
  grains.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  grains.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(GR_MAX * 3), 3);
  grains.instanceColor.setUsage(THREE.DynamicDrawUsage);
  grains.frustumCulled = false;
  grains.count = 0;
  grains.castShadow = false;
  kit.root.add(grains);

  // 산소 알갱이(철광석에 붙어 있다가 떨어져 나감) + 날아가는 산소
  const oxGeo = new THREE.SphereGeometry(1, 10, 8);
  const oxMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const OX_MAX = GR_MAX * OX_PER + FLY_MAX;
  const ox = new THREE.InstancedMesh(oxGeo, oxMat, OX_MAX);
  ox.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  ox.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(OX_MAX * 3).fill(1), 3);
  ox.frustumCulled = false;
  ox.count = 0;
  kit.root.add(ox);

  // 기체(CO 주황, CO₂ 푸른 회색)
  const gas = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), GAS_MAX);
  gas.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  gas.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(GAS_MAX * 3), 3);
  gas.instanceColor.setUsage(THREE.DynamicDrawUsage);
  gas.frustumCulled = false;
  kit.root.add(gas);

  // 녹은 철 방울
  const dropHeat = new THREE.InstancedBufferAttribute(new Float32Array(DROP_MAX).fill(1), 1);
  const dropGeo = new THREE.SphereGeometry(1, 8, 6);
  dropGeo.setAttribute('aHeat', dropHeat);
  const drops = new THREE.InstancedMesh(dropGeo, heatInstMat(0x331a0a, 0.4), DROP_MAX);
  drops.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  drops.frustumCulled = false;
  drops.count = 0;
  kit.root.add(drops);

  // 송풍구 불꽃(일곱 개)
  const NF = 7;
  const flames = new THREE.InstancedMesh(new THREE.ConeGeometry(0.17, 1, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd9a0, toneMapped: false, transparent: true, opacity: 0.92, side: THREE.DoubleSide }), NF);
  flames.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  flames.frustumCulled = false;
  kit.root.add(flames);

  // ───────── 원료 스킵 카(비탈 위) ─────────
  const B = new THREE.Vector3(CX - 4.6, 0.7, CZ + 1.9);
  const Tp = new THREE.Vector3(CX - 1.0, 9.35, CZ + 0.35);
  const skip = skipCar(c);
  mergeStatic(skip);
  skip.visible = false;
  kit.root.add(skip);

  // ───────── 출선(쇳물 꺼내기) ─────────
  const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1, 8), new THREE.MeshBasicMaterial({ color: 0xffc070, toneMapped: false }));
  stream.visible = false;
  const troughGlow = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.04, 0.2), new THREE.MeshBasicMaterial({ color: 0xff8a2a, toneMapped: false }));
  troughGlow.position.set(CX + 3.4, 2.07, CZ);
  troughGlow.visible = false;
  const carGlow = new THREE.Mesh(new THREE.CircleGeometry(0.28, 20), new THREE.MeshBasicMaterial({ color: 0xff9a40, toneMapped: false }));
  carGlow.rotation.x = -Math.PI / 2;
  carGlow.position.set(CX + 4.75, 1.84, CZ);
  carGlow.visible = false;
  kit.root.add(stream, troughGlow, carGlow);

  // ───────── 빛과 입자 ─────────
  const hearthLight = new THREE.PointLight(0xff7a30, 0, 11, 1.6);
  hearthLight.position.set(CX, 3.1, CZ + 1.2);
  kit.root.add(hearthLight);
  const smoke = new Particles({ kind: 'smoke', color: bright ? 0x8a8e96 : 0xb9bec6, count: 70, rate: 7, life: [3, 5.5], size: [0.5, 2.2], velocity: [0, 1.3, 0], spread: 0.28, gravity: 0.05, drag: 0.3, radius: 0.3, opacity: 0.42 });
  smoke.position.set(CX - 0.1, 9.25, CZ - 0.4);
  kit.root.add(smoke);
  const sparks = new Particles({ kind: bright ? 'smoke' : 'glow', color: bright ? 0xff7a1a : 0xff9a3c, count: 50, rate: 0, life: [0.5, 1.1], size: [0.07, 0.03], velocity: [0, 2.2, 0], spread: 1.4, gravity: -7, drag: 0.4, radius: 0.15, opacity: 0.9 });
  sparks.position.set(CX + 4.1, 2.1, CZ);
  kit.root.add(sparks);

  // ───────── 이름표·사람 ─────────
  const lab = tagSheet(
    [
      { text: TEXT.bf.tags.top, pos: [CX + 4.6, 8.4, CZ + 0.15], color: STEEL_COLOR2 },
      { text: TEXT.bf.tags.reduce, pos: [CX + 4.9, 6.1, CZ + 0.15], color: STEEL_COLOR2 },
      { text: TEXT.bf.tags.melt, pos: [CX + 3.9, 4.0, CZ + 0.15], color: STEEL_COLOR2 },
      { text: TEXT.bf.tags.blast, pos: [CX + 4.4, 3.2, CZ + 0.15], color: STEEL_COLOR2 },
      { text: TEXT.bf.tags.taphole, pos: [CX + 2.9, 2.55, CZ + 0.15], color: STEEL_COLOR2 },
      { text: TEXT.bf.tags.stoves, pos: [CX - 1.9, 8.8, -11.1], color: 0x8fc4ff },
      { text: TEXT.bf.tags.skip, pos: [CX - 3.2, 6.3, CZ + 1.4], color: 0x8fc4ff },
      { text: TEXT.bf.tags.pile, pos: [CX - 5.7, 2.6, CZ + 1.8], color: 0x8fc4ff },
      { text: TEXT.show.bf, pos: [CX + 0.2, 0.55, CZ + 3.1], color: STEEL_COLOR2 }
    ],
    0.2
  );
  kit.root.add(lab);
  const man = person(c.M.mannequin, 1.7);
  man.position.set(CX + 3.1, 0, CZ + 3.0);
  man.rotation.y = -0.4;
  c.statics.add(man);
  const manTag = tagSheet([{ text: TEXT.show.person, pos: [CX + 3.1, 2.0, CZ + 3.0], color: 0x8fc4ff }], 0.16);
  kit.root.add(manTag);

  // 조명: 위와 앞에서 단면을 비춘다
  light(c, [CX + 3.0, 9.7, CZ + 7.5], [CX, 5.0, CZ], { intensity: 300, angle: 0.34, lens: 'warm', color: 0xfff0dc });
  light(c, [CX - 3.4, 6.0, CZ + 8.6], [CX - 0.5, 3.0, CZ], { intensity: 150, angle: 0.4, lens: 'warm', color: 0xffe2c0 });

  // ───────── 모의 실험 ─────────
  const rows: Row[] = [];
  let rowSeq = 0;
  const queue: (0 | 1)[] = [];
  let auto = true;
  let blast01 = 0.6;
  let ironLv = 0.3;
  let slagLv = 0.25;
  let tapping = false;
  let carFill = 0.2;
  let redAvg = 0;
  let patIdx = 0;
  const PATTERN: (0 | 1)[] = [0, 0, 0, 1, 1];
  const nextAuto = (): 0 | 1 => PATTERN[patIdx++ % PATTERN.length]!;
  const fillStart = (): void => {
    rows.length = 0;
    patIdx = 0;
    // 위에서부터 채운 것처럼: 가장 아래 줄부터 쌓는다
    const types: (0 | 1)[] = [];
    for (let y = Y_TOP; y > Y_BURN - 0.1; y -= DY) types.push(nextAuto());
    types.forEach((t, i) => {
      const y = Y_BURN + 0.05 + (types.length - 1 - i) * DY; // i=0 이 가장 위
      rows.push({ id: rowSeq++, y, type: t, red: t === 0 ? clamp01((7.4 - y) / 3.8) * 0.95 : 0, last: 0, melted: false, burn: 0 });
    });
    rows.sort((a, b) => a.y - b.y);
    for (const r of rows) r.last = r.red;
  };
  fillStart();

  // 기체·날아가는 산소·방울
  const gState = new Uint8Array(GAS_MAX);
  const gp = new Float32Array(GAS_MAX * 3);
  const gv = new Float32Array(GAS_MAX);
  const gPh = new Float32Array(GAS_MAX);
  const gPulse = new Float32Array(GAS_MAX);
  const R = rng(77);
  interface Fly {
    s: THREE.Vector3;
    g: number;
    t: number;
  }
  const flies: Fly[] = [];
  const dState = new Uint8Array(DROP_MAX);
  const dp = new Float32Array(DROP_MAX * 3);
  const dv = new Float32Array(DROP_MAX);
  const dDelay = new Float32Array(DROP_MAX);
  let gasAcc = 0;

  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  const cOre = new THREE.Color(0.26, 0.07, 0.04);
  const cIron = new THREE.Color(0.17, 0.18, 0.2);
  const cCoke = new THREE.Color(0.022, 0.022, 0.026);
  const cCO = new THREE.Color(1.0, 0.52, 0.1);
  const cCO2 = new THREE.Color(0.62, 0.72, 0.9);
  const cO = new THREE.Color(0.45, 0.85, 1.0);

  const gasSpawn = (x: number, y: number, z: number, st: 1 | 2, vy: number): number => {
    for (let i = 0; i < GAS_MAX; i++) {
      if (gState[i] === 0) {
        gState[i] = st;
        gp[i * 3] = x;
        gp[i * 3 + 1] = y;
        gp[i * 3 + 2] = z;
        gv[i] = vy;
        gPh[i] = R() * 6.28;
        gPulse[i] = 0;
        return i;
      }
    }
    return -1;
  };
  const dropSpawn = (x: number, y: number, z: number, delay: number): void => {
    for (let i = 0; i < DROP_MAX; i++) {
      if (dState[i] === 0) {
        dState[i] = 1;
        dp[i * 3] = x;
        dp[i * 3 + 1] = y;
        dp[i * 3 + 2] = z;
        dv[i] = 0;
        dDelay[i] = delay;
        return;
      }
    }
  };

  const grainPos = (row: Row, c0: number, l: number, out: THREE.Vector3): void => {
    const y = row.y;
    const dz = 0.2 + l * 0.34;
    const rw = Math.max(0.15, profileR(INNER, y) - 0.18);
    const rEff = Math.sqrt(Math.max(0.02, rw * rw - dz * dz));
    const u = (c0 + 0.5 * l + 0.3) / (NCOL - 0.2);
    out.set(CX + (u * 2 - 1) * rEff * 0.97 + (hash(row.id, c0, l, 1) - 0.5) * 0.05, y + (hash(row.id, c0, l, 2) - 0.5) * 0.06, CZ - dz);
  };

  const tmp = new THREE.Vector3();
  let skipP = 0;

  function update(dt: number, t: number): void {
    dt = Math.min(dt, 0.05);
    // 로의 달아오른 정도(바람이 없으면 천천히 식음)
    const target = blast01 > 0.02 ? 0.35 + 0.65 * blast01 : 0.08;
    warm.value += (target - warm.value) * Math.min(1, dt * (blast01 > 0.02 ? 1.4 : 0.35));
    const w = warm.value;
    const v = 0.5 * blast01 * (0.3 + 0.7 * smooth(0.15, 0.6, w)); // 내려가는 빠르기
    const gasK = blast01 * w;

    // 원료 넣기
    const top = rows.length ? rows[rows.length - 1]!.y : Y_TOP - DY;
    if (top <= Y_TOP - DY + 1e-6) {
      let type: 0 | 1 | null = null;
      if (queue.length) type = queue.shift()!;
      else if (auto && blast01 > 0.02) type = nextAuto();
      if (type !== null) {
        rows.push({ id: rowSeq++, y: Y_TOP, type, red: 0, last: 0, melted: false, burn: 0 });
        skipP = Math.max(skipP, 0.01);
      }
    }

    // 줄 내려가기·환원·녹기
    let redSum = 0;
    let redN = 0;
    for (let i = rows.length - 1; i >= 0; i--) {
      const r = rows[i]!;
      r.y -= v * dt;
      if (r.type === 0) {
        r.last = r.red;
        if (r.y < 7.6 && r.y > Y_MELT) r.red = clamp01(r.red + dt * (0.11 + 0.1 * v * 4) * gasK * 1.6);
        if (r.y < 4.3 && !r.melted) r.red = Math.max(r.red, clamp01(r.red + dt * 0.4 * gasK)); // 아래에서는 거의 다 떨어짐
        if (r.y < Y_MELT && !r.melted) {
          r.melted = true;
          for (let l = 0; l < LAYERS; l++)
            for (let k = 0; k < NCOL; k++) {
              grainPos(r, k, l, tmp);
              dropSpawn(tmp.x, tmp.y, tmp.z, R() * 0.5);
            }
          rows.splice(i, 1);
          continue;
        }
        if (r.y > Y_MELT + 0.4) {
          redSum += r.red;
          redN++;
        }
      } else if (r.y < Y_BURN) {
        r.burn += dt * 2.2;
        if (r.burn >= 1) {
          for (let k = 0; k < 5; k++) gasSpawn(CX + (R() - 0.5) * 2.4, Y_BURN + 0.2, CZ - 0.2 - R() * 0.5, 1, 0.9);
          rows.splice(i, 1);
        }
      }
    }
    redAvg += ((redN ? redSum / redN : 0) - redAvg) * Math.min(1, dt * 2);

    // 기체: 송풍구 높이에서 CO 가 생겨 위로
    gasAcc += dt * 20 * gasK;
    while (gasAcc >= 1) {
      gasAcc -= 1;
      gasSpawn(CX + (R() - 0.5) * 3.0, 3.0 + R() * 0.5, CZ - 0.15 - R() * 0.55, 1, 0.75 + R() * 0.45);
    }
    for (let i = 0; i < GAS_MAX; i++) {
      if (!gState[i]) continue;
      gp[i * 3 + 1]! += gv[i]! * (0.35 + 0.65 * gasK) * dt;
      gPh[i]! += dt * 3;
      gp[i * 3]! += Math.sin(gPh[i]!) * 0.1 * dt * 2;
      const y = gp[i * 3 + 1]!;
      const rw = Math.max(0.2, profileR(INNER, y) - 0.15);
      const dx = gp[i * 3]! - CX;
      if (Math.abs(dx) > rw) gp[i * 3] = CX + Math.sign(dx) * rw;
      if (y > 8.85) {
        gState[i] = 0;
      }
      if (gPulse[i]! > 0) gPulse[i]! -= dt * 3;
    }

    // 산소 떨어짐 이벤트(철광석 줄의 환원이 문턱을 넘을 때)
    for (const r of rows) {
      if (r.type !== 0 || r.red <= r.last + 1e-5) continue;
      for (let l = 0; l < LAYERS; l++)
        for (let k = 0; k < NCOL; k++)
          for (let o = 0; o < OX_PER; o++) {
            const th = 0.12 + (o + hash(r.id, k, l, 9)) * 0.42;
            if (r.last < th && r.red >= th) {
              grainPos(r, k, l, tmp);
              // 가장 가까운 CO 찾기
              let best = -1;
              let bd = 1.8;
              for (let g = 0; g < GAS_MAX; g++) {
                if (gState[g] !== 1) continue;
                const d = Math.hypot(gp[g * 3]! - tmp.x, gp[g * 3 + 1]! - tmp.y, gp[g * 3 + 2]! - tmp.z);
                if (d < bd) {
                  bd = d;
                  best = g;
                }
              }
              if (best >= 0 && flies.length < FLY_MAX) {
                gState[best] = 3; // 예약(산소가 도착하면 CO₂ 가 된다)
                flies.push({ s: tmp.clone(), g: best, t: 0 });
              } else if (flies.length < FLY_MAX) {
                const gi = gasSpawn(tmp.x, tmp.y, tmp.z, 2, 0.8);
                if (gi >= 0) gPulse[gi] = 1;
              }
            }
          }
    }

    // 알갱이 그리기
    let gi = 0;
    let oi = 0;
    for (const r of rows) {
      const ore = r.type === 0;
      const hBase = Math.pow(1 - smooth(3.0, 8.0, r.y), 1.8) * (0.2 + 0.8 * w);
      for (let l = 0; l < LAYERS; l++)
        for (let k = 0; k < NCOL; k++) {
          if (gi >= GR_MAX) break;
          grainPos(r, k, l, tmp);
          let s = 0.15 + (hash(r.id, k, l, 3) - 0.5) * 0.05;
          let heat = hBase;
          if (ore) {
            const m = smooth(4.4, Y_MELT + 0.05, r.y); // 녹는 정도
            heat = Math.max(heat, m * 1.0 * w);
            s *= 1 - 0.55 * m;
            col.copy(cOre).lerp(cIron, smooth(0.05, 0.95, r.red));
          } else {
            heat = hBase * 0.9 + smooth(Y_BURN + 0.5, Y_BURN, r.y) * 0.6 * w;
            s *= 1 - 0.7 * smooth(0, 1, r.burn);
            col.copy(cCoke);
          }
          dummy.position.copy(tmp);
          dummy.scale.set(s * (1 + (hash(r.id, k, l, 4) - 0.5) * 0.4), s * (1 + (hash(r.id, k, l, 5) - 0.5) * 0.3), s);
          dummy.rotation.set(hash(r.id, k, l, 6) * 6, hash(r.id, k, l, 7) * 6, 0);
          dummy.updateMatrix();
          grains.setMatrixAt(gi, dummy.matrix);
          grains.setColorAt(gi, col);
          aHeat.setX(gi, heat);
          gi++;
          // 붙어 있는 산소
          if (ore && !r.melted) {
            for (let o = 0; o < OX_PER; o++) {
              const th = 0.12 + (o + hash(r.id, k, l, 9)) * 0.42;
              if (r.red < th && oi < GR_MAX * OX_PER) {
                const a = hash(r.id, k, l, 10 + o) * 6.28 + t * 0.4;
                dummy.position.set(tmp.x + Math.cos(a) * 0.19, tmp.y + Math.sin(a) * 0.19 * 0.8, tmp.z + 0.1);
                dummy.scale.setScalar(0.065);
                dummy.rotation.set(0, 0, 0);
                dummy.updateMatrix();
                ox.setMatrixAt(oi, dummy.matrix);
                ox.setColorAt(oi, cO);
                oi++;
              }
            }
          }
        }
    }
    grains.count = gi;
    grains.instanceMatrix.needsUpdate = true;
    if (grains.instanceColor) grains.instanceColor.needsUpdate = true;
    aHeat.needsUpdate = true;

    // 날아가는 산소
    for (let i = flies.length - 1; i >= 0; i--) {
      const f = flies[i]!;
      f.t += dt / 0.55;
      const gx = gp[f.g * 3]!;
      const gy = gp[f.g * 3 + 1]!;
      const gz = gp[f.g * 3 + 2]!;
      const e = smooth(0, 1, f.t);
      dummy.position.set(lerp(f.s.x, gx, e), lerp(f.s.y, gy, e) + Math.sin(e * Math.PI) * 0.12, lerp(f.s.z, gz, e) + 0.06);
      dummy.scale.setScalar(0.065);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      if (oi < OX_MAX) {
        ox.setMatrixAt(oi, dummy.matrix);
        ox.setColorAt(oi, cO);
        oi++;
      }
      if (f.t >= 1) {
        gState[f.g] = 2;
        gPulse[f.g] = 1;
        flies.splice(i, 1);
      }
    }
    ox.count = oi;
    ox.instanceMatrix.needsUpdate = true;
    if (ox.instanceColor) ox.instanceColor.needsUpdate = true;

    // 기체 그리기
    let gcnt = 0;
    for (let i = 0; i < GAS_MAX; i++) {
      const st = gState[i]!;
      if (!st) continue;
      const isCO2 = st === 2;
      const pulse = Math.max(0, gPulse[i]!);
      dummy.position.set(gp[i * 3]!, gp[i * 3 + 1]!, gp[i * 3 + 2]!);
      dummy.scale.setScalar((isCO2 ? 0.1 : 0.075) * (1 + pulse * 0.8));
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      gas.setMatrixAt(gcnt, dummy.matrix);
      gas.setColorAt(gcnt, st === 1 || st === 3 ? cCO : cCO2);
      gcnt++;
    }
    gas.count = gcnt;
    gas.instanceMatrix.needsUpdate = true;
    if (gas.instanceColor) gas.instanceColor.needsUpdate = true;

    // 방울 → 웅덩이
    let dc = 0;
    const poolTop = HEARTH_Y + 0.7 * ironLv + 0.35 * slagLv;
    for (let i = 0; i < DROP_MAX; i++) {
      if (!dState[i]) continue;
      if (dDelay[i]! > 0) {
        dDelay[i]! -= dt;
        continue;
      }
      dv[i]! -= 9 * dt;
      dp[i * 3 + 1]! += dv[i]! * dt;
      if (dp[i * 3 + 1]! < poolTop + 0.05) {
        dState[i] = 0;
        ironLv = Math.min(1, ironLv + 0.0034);
        slagLv = Math.min(1, slagLv + 0.0011);
        continue;
      }
      dummy.position.set(dp[i * 3]!, dp[i * 3 + 1]!, dp[i * 3 + 2]!);
      dummy.scale.setScalar(0.06);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      drops.setMatrixAt(dc++, dummy.matrix);
    }
    drops.count = dc;
    drops.instanceMatrix.needsUpdate = true;

    // 출선
    if (tapping) {
      ironLv = Math.max(0, ironLv - 0.2 * dt);
      slagLv = Math.max(0, slagLv - 0.1 * dt);
      carFill = Math.min(1, carFill + 0.2 * dt * 0.7);
      if (ironLv <= 0.03) tapping = false;
    }
    stream.visible = tapping;
    troughGlow.visible = tapping;
    carGlow.visible = tapping || carFill > 0.05;
    ((carGlow.material as THREE.MeshBasicMaterial).color as THREE.Color).setRGB(1, 0.4 + 0.3 * carFill, 0.1);
    if (tapping) {
      const y0 = 2.07;
      const y1 = 1.86;
      stream.scale.set(1, y0 - y1, 1);
      stream.position.set(CX + 4.58, (y0 + y1) / 2, CZ);
      sparks.rate = 1;
    } else sparks.rate = 0;

    // 웅덩이 크기
    const hi = Math.max(0.02, 0.7 * ironLv);
    const hs = Math.max(0.02, 0.35 * slagLv);
    iron.scale.y = hi;
    iron.position.y = HEARTH_Y + hi / 2;
    ironFace.scale.y = hi;
    ironFace.position.y = HEARTH_Y + hi / 2;
    slag.scale.y = hs;
    slag.position.y = HEARTH_Y + hi + hs / 2;
    slagFace.scale.y = hs;
    slagFace.position.y = HEARTH_Y + hi + hs / 2;
    ironMat.emissiveIntensity = (1.1 + 0.9 * w) * (0.92 + 0.08 * Math.sin(t * 5));
    slagMat.emissiveIntensity = 0.3 + 0.6 * w;

    // 송풍구 불꽃
    const fl = 0.25 + 1.1 * blast01 * (0.85 + 0.15 * Math.sin(t * 13));
    for (let i = 0; i < NF; i++) {
      const phi = Math.PI / 2 + ((i + 0.5) * Math.PI) / NF;
      const dir = new THREE.Vector3(-Math.sin(phi), 0, -Math.cos(phi));
      const r0 = INNER[0]![0] - 0.02;
      dummy.position.set(CX + Math.sin(phi) * r0 + (dir.x * fl) / 2, 2.95, CZ + Math.cos(phi) * r0 + (dir.z * fl) / 2);
      dummy.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      dummy.scale.set(1, fl * (blast01 > 0.02 ? 1 : 0.01), 1);
      dummy.updateMatrix();
      flames.setMatrixAt(i, dummy.matrix);
      dummy.quaternion.identity();
    }
    flames.instanceMatrix.needsUpdate = true;
    hearthLight.intensity = (bright ? 40 : 90) * (0.15 + w) * (0.92 + 0.08 * Math.sin(t * 9));
    smoke.rate = 0.2 + 1.1 * gasK;

    // 스킵 카
    const feeding = (queue.length > 0 || (auto && blast01 > 0.02)) && skipP > 0;
    if (skipP > 0) {
      skipP += dt / 5;
      if (skipP >= 1) skipP = feeding ? 0.01 : 0;
    }
    skip.visible = skipP > 0;
    if (skipP > 0) {
      const p = smooth(0, 1, skipP);
      skip.position.lerpVectors(B, Tp, p);
    }
  }
  // 첫 그림
  update(0.016, 0);

  // 비탈 방향 맞추기: 스킵 카의 +z 가 비탈 위쪽을 보게
  {
    const u = Tp.clone().sub(B).normalize();
    skip.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(u, new THREE.Vector3(), new THREE.Vector3(0, 1, 0)));
  }

  const api: BlastApi = {
    setBlast(vv) {
      blast01 = clamp01(vv);
    },
    blast: () => blast01,
    feed(type) {
      if (queue.length < 12) queue.push(...(type === 0 ? ([0, 0, 0] as (0 | 1)[]) : ([1, 1] as (0 | 1)[])));
    },
    setAuto(on) {
      auto = on;
    },
    tap() {
      if (tapping || ironLv < 0.12) return false;
      tapping = true;
      return true;
    },
    stats: () => ({ iron: ironLv, slag: slagLv, red: redAvg, warm: warm.value, tapping, queue: queue.length }),
    reset() {
      blast01 = 0.6;
      auto = true;
      queue.length = 0;
      tapping = false;
    }
  };

  // 전시대(조종대 옆, 로 단면 앞)
  const bx = CX + 0.2;
  const bz = CZ + 4.6;
  c.kit.station({
    id: T.id,
    title: T.title,
    pos: [bx, bz],
    object: new THREE.Group(),
    pedestal: 'none',
    collide: 0,
    spot: false,
    reach: 3.2,
    bubbleY: 1.9,
    verb: T.verb,
    desc: T.desc,
    experience: new BlastExperience(api),
    view: { pos: [CX + 1.0, 5.2, CZ + 11.5], target: [CX + 0.2, 4.7, CZ] }
  });
  // 조종대
  const g = new THREE.Group();
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.0, 0.36), c.M.plinth);
  post.position.y = 0.5;
  const top = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.06, 0.6), c.M.plinthTop);
  top.position.set(0, 1.03, 0.03);
  top.rotation.x = -0.4;
  const strip = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.014, 0.02), c.M.glowAmber);
  strip.position.set(0, 1.06, 0.3);
  strip.rotation.x = -0.4;
  g.add(post, top, strip);
  g.position.set(bx, 0, bz);
  c.statics.add(g);
  kit.collider.addCircle(bx, bz, 0.5);
  // 큰 안내 패널(로 단면 앞쪽 왼쪽 벽이 아니라 서쪽 기둥 옆): 고로 한 기의 크기
  kit.panel({
    title: T.panelTitle,
    kicker: T.panelKicker,
    body: T.scale,
    color: STEEL_COLOR,
    pos: [-6.2, -14 + 0.06],
    rotY: 0,
    width: 3.4,
    ratio: 0.82,
    y: 3.4
  });

  return {
    stations: 1,
    update
  };
}


// ───────── 정적 구조 ─────────

function buildStatic(c: Ctx): void {
  const S = c.statics;
  const M = c.M;
  // 기초: 반쪽 원통 + 단면
  const fnd = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 3.3, 1.4, 48, 1, false, Math.PI / 2, Math.PI), M.concrete);
  fnd.position.set(CX, 0.7, CZ);
  S.add(fnd);
  const ftex = hatchTexture().clone();
  ftex.userData.keep = false;
  ftex.repeat.set(3, 1);
  ftex.needsUpdate = true;
  const fcut = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 1.4), new THREE.MeshStandardMaterial({ map: ftex, roughness: 0.8 }));
  fcut.position.set(CX, 0.7, CZ + 0.0);
  c.kit.root.add(fcut);
  c.kit.collider.addCircle(CX, CZ - 0.6, 3.1);
  // 불꽃 가림막 발판: 앞쪽 바닥에 둥근 받침 흔적(무대)
  const stage = new THREE.Mesh(new THREE.CircleGeometry(3.9, 48, 0, Math.PI), c.P.get('st:stage', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x7c828b : 0x1a1d22, roughness: 0.8 })));
  stage.rotation.x = -Math.PI / 2;
  stage.position.set(CX, 0.03, CZ);
  stage.rotation.z = Math.PI; // 앞(+z) 반원
  S.add(stage);

  // 송풍 고리관(뜨거운 바람 관, 반쪽) + 송풍구 관
  const bustle = new THREE.Mesh(new THREE.TorusGeometry(3.05, 0.3, 12, 40, Math.PI), M.paintOrange);
  bustle.rotation.x = -Math.PI / 2;
  bustle.position.set(CX, 3.0, CZ);
  S.add(bustle);
  for (let i = 0; i < 7; i++) {
    const phi = Math.PI / 2 + ((i + 0.5) * Math.PI) / 7;
    const a: [number, number, number] = [CX + Math.sin(phi) * 3.0, 3.0, CZ + Math.cos(phi) * 3.0];
    const b: [number, number, number] = [CX + Math.sin(phi) * 2.2, 2.95, CZ + Math.cos(phi) * 2.2];
    S.add(rod(a, b, 0.14, M.steelDark));
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.06, 10), M.glowAmber);
    tip.position.set(CX + Math.sin(phi) * 2.22, 2.95, CZ + Math.cos(phi) * 2.22);
    tip.rotation.z = Math.PI / 2;
    tip.rotation.y = phi;
    S.add(tip);
  }

  // 발판(보시 높이·위 둘레)과 기둥
  const plate = (y: number, r0: number, r1: number): void => {
    const p = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 40, 1, 0, Math.PI), M.steelDark);
    p.rotation.x = -Math.PI / 2;
    p.position.set(CX, y, CZ);
    S.add(p);
    // 난간
    const rail = new THREE.Mesh(new THREE.TorusGeometry(r1 - 0.04, 0.025, 6, 40, Math.PI), M.paintYellow);
    rail.rotation.x = -Math.PI / 2;
    rail.position.set(CX, y + 1.0, CZ);
    S.add(rail);
    for (let i = 0; i <= 10; i++) {
      const phi = Math.PI / 2 + (i / 10) * Math.PI;
      S.add(rod([CX + Math.sin(phi) * (r1 - 0.04), y, CZ + Math.cos(phi) * (r1 - 0.04)], [CX + Math.sin(phi) * (r1 - 0.04), y + 1.0, CZ + Math.cos(phi) * (r1 - 0.04)], 0.02, M.paintYellow, 5));
    }
  };
  plate(4.0, 2.75, 3.75);
  plate(7.1, 2.3, 3.2);
  // 기둥(뒤쪽 반원 다섯 곳)
  for (let i = 0; i < 5; i++) {
    const phi = Math.PI / 2 + ((i + 0.5) * Math.PI) / 5;
    const rr = 3.5;
    const x = CX + Math.sin(phi) * rr;
    const z = CZ + Math.cos(phi) * rr;
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.28, 7.1, 0.28), M.steel);
    col.position.set(x, 3.55, z);
    S.add(col);
    if (i < 4) {
      const phi2 = Math.PI / 2 + ((i + 1.5) * Math.PI) / 5;
      const x2 = CX + Math.sin(phi2) * rr;
      const z2 = CZ + Math.cos(phi2) * rr;
      S.add(rod([x, 1.4, z], [x2, 4.0, z2], 0.04, M.steel, 5), rod([x, 4.0, z], [x2, 1.4, z2], 0.04, M.steel, 5), rod([x, 4.0, z], [x2, 7.1, z2], 0.04, M.steel, 5), rod([x, 7.1, z], [x2, 4.0, z2], 0.04, M.steel, 5));
    }
  }
  // 오르내리는 계단(서쪽 바깥): 발판 높이까지 걸이 계단
  for (let i = 0; i < 12; i++) {
    const st = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.06, 0.3), M.steelDark);
    st.position.set(CX - 3.7 - i * 0.0, 0.2 + (i * 3.8) / 12, CZ - 0.2 + (i * 1.6) / 12 - 1.6);
    S.add(st);
  }

  // 열풍로 두 기(북쪽 벽 앞) + 이어진 관
  const stoveX = [CX - 2.1, CX + 1.5];
  const stoveZ = -12.15;
  for (const sx of stoveX) {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 7.0, 32), M.steel);
    body.position.set(sx, 3.5, stoveZ);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1.25, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), M.steel);
    dome.position.set(sx, 7.0, stoveZ);
    S.add(body, dome);
    for (const y of [1.2, 3.4, 5.6]) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(1.26, 0.07, 6, 32), M.paintOrange);
      band.rotation.x = Math.PI / 2;
      band.position.set(sx, y, stoveZ);
      S.add(band);
    }
    c.kit.collider.addCircle(sx, stoveZ, 1.35);
    S.add(rod([sx, 6.4, stoveZ + 1.0], [sx, 6.4, stoveZ + 1.3], 0.3, M.paintOrange));
  }
  S.add(rod([stoveX[0]!, 6.4, stoveZ + 1.3], [stoveX[1]!, 6.4, stoveZ + 1.3], 0.34, M.paintOrange));
  S.add(rod([CX, 6.4, stoveZ + 1.3], [CX, 6.4, CZ - 3.0], 0.3, M.paintOrange));
  S.add(rod([CX, 6.4, CZ - 3.0], [CX, 3.05, CZ - 3.05], 0.3, M.paintOrange));

  // 출선구 + 출선 홈통(곧은 홈) + 어뢰차(쇳물차)
  S.add(rod([CX + 2.15, 2.1, CZ], [CX + 2.55, 2.1, CZ], 0.2, M.steelDark));
  const trough = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.2, 0.34), M.steelDark);
  trough.position.set(CX + 3.4, 1.98, CZ);
  trough.rotation.z = -0.03;
  S.add(trough);
  S.add(rod([CX + 2.8, 0.2, CZ + 0.1], [CX + 2.8, 1.9, CZ + 0.1], 0.07, M.steel), rod([CX + 4.4, 0.2, CZ + 0.1], [CX + 4.4, 1.9, CZ + 0.1], 0.07, M.steel));
  // 철길 + 어뢰차
  for (const dz of [-0.7, 0.7]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 9.2), M.steelDark);
    rail.position.set(CX + 4.75, 0.04, CZ + dz);
    S.add(rail);
  }
  for (let k = -8; k <= 8; k++) {
    const sl = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.05, 0.18), M.ink);
    sl.position.set(CX + 4.75, 0.0, CZ + k * 0.52);
    S.add(sl);
  }
  const car = new THREE.Mesh(
    latheOf(
      [
        [0, -2.55],
        [0.45, -2.45],
        [0.85, -1.8],
        [0.88, -1.6],
        [0.88, 1.6],
        [0.85, 1.8],
        [0.45, 2.45],
        [0, 2.55]
      ],
      32
    ),
    M.paintYellow
  );
  car.rotation.x = Math.PI / 2;
  car.position.set(CX + 4.75, 1.0, CZ);
  S.add(car);
  const mouth = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.45, 0.14, 20), M.steelDark);
  mouth.position.set(CX + 4.75, 1.86, CZ);
  S.add(mouth);
  for (const dz of [-1.5, 1.5]) {
    const bogie = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.28, 1.0), M.ink);
    bogie.position.set(CX + 4.75, 0.28, CZ + dz);
    S.add(bogie);
    for (const dx of [-0.65, 0.65])
      for (const d2 of [-0.3, 0.3]) {
        const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.12, 14), M.steelDark);
        wh.rotation.z = Math.PI / 2;
        wh.position.set(CX + 4.75 + dx, 0.2, CZ + dz + d2);
        S.add(wh);
      }
  }
  c.kit.collider.addBox(CX + 4.75, CZ, 1.0, 2.8);

  // 원료 비탈(스킵 브리지) — 트러스
  const Bp: [number, number, number] = [CX - 4.6, 0.7, CZ + 1.9];
  const Tpp: [number, number, number] = [CX - 1.0, 9.35, CZ + 0.35];
  const d = new THREE.Vector3(Tpp[0] - Bp[0], Tpp[1] - Bp[1], Tpp[2] - Bp[2]);
  const len = d.length();
  const u = d.clone().normalize();
  const side = new THREE.Vector3(-u.z, 0, u.x).normalize();
  const up = new THREE.Vector3().crossVectors(side, u).normalize();
  const P = (s: number, ls: number, lu: number): [number, number, number] => [Bp[0] + u.x * s + side.x * ls + up.x * lu, Bp[1] + u.y * s + side.y * ls + up.y * lu, Bp[2] + u.z * s + side.z * ls + up.z * lu];
  for (const ls of [-0.5, 0.5]) {
    S.add(rod(P(0, ls, 0), P(len, ls, 0), 0.07, M.steel), rod(P(0, ls, 0.7), P(len, ls, 0.7), 0.05, M.steel));
  }
  for (let s = 0; s < len - 0.8; s += 0.8) {
    for (const ls of [-0.5, 0.5]) S.add(rod(P(s, ls, 0), P(s + 0.4, ls, 0.7), 0.035, M.steel, 5), rod(P(s + 0.4, ls, 0.7), P(s + 0.8, ls, 0), 0.035, M.steel, 5));
    S.add(rod(P(s, -0.5, 0), P(s, 0.5, 0), 0.04, M.steel, 5));
  }
  // 받침 다리(서쪽으로 기울여 로 단면 앞을 가리지 않게)
  for (const s of [2.6, 5.4]) {
    for (const ls of [-0.5, 0.5]) {
      const q = P(s, ls, 0);
      S.add(rod([q[0] - 1.2, 0, q[2] + 0.2], q, 0.09, M.steelDark));
    }
  }
  // 원료 통(호퍼) 둘과 더미
  const hop = (x: number, z: number, mat: THREE.Material, heap: THREE.Material, label: number): void => {
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.0, 1.3), M.steelDark);
    box.position.set(x, 1.75, z);
    const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.2, 0.7, 4, 1), M.steelDark);
    funnel.rotation.y = Math.PI / 4;
    funnel.position.set(x, 1.0, z);
    for (const [dx, dz] of [
      [-0.65, -0.55],
      [0.65, -0.55],
      [-0.65, 0.55],
      [0.65, 0.55]
    ] as const)
      S.add(rod([x + dx, 0, z + dz], [x + dx, 1.3, z + dz], 0.05, M.steel, 5));
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.08, 1.14), mat);
    top.position.set(x, 2.28, z);
    const pile = new THREE.Mesh(new THREE.IcosahedronGeometry(0.75, 1), heap);
    pile.scale.set(1.2, 0.5, 1);
    pile.position.set(x - 0.3 * label, 0.28, z + 1.35);
    S.add(box, funnel, top, pile);
    c.kit.collider.addCircle(x, z + 0.4, 1.0);
  };
  const oreHeap = c.P.get('st:oreHeap', () => new THREE.MeshStandardMaterial({ color: 0x6a3426, roughness: 0.95, flatShading: true }));
  const cokeHeap = c.P.get('st:cokeHeap', () => new THREE.MeshStandardMaterial({ color: 0x1b1b1e, roughness: 0.9, flatShading: true }));
  hop(CX - 5.7, CZ + 0.1, M.paintOrange, oreHeap, 1);
  hop(CX - 5.7, CZ + 3.3, M.steelDark, cokeHeap, 1);
}

/** 스킵 카: 비탈을 오르는 원료 통 */
function skipCar(c: Ctx): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.5, 1.3), c.M.paintYellow);
  body.position.y = 0.45;
  const load = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5, 1), c.P.get('st:oreHeap', () => new THREE.MeshStandardMaterial({ color: 0x6a3426, roughness: 0.95, flatShading: true })));
  load.scale.set(0.85, 0.5, 1.1);
  load.position.y = 0.78;
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.1, 1.4), c.M.steelDark);
  frame.position.y = 0.15;
  g.add(body, load, frame);
  for (const dx of [-0.4, 0.4])
    for (const dz of [-0.5, 0.5]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.08, 10), c.M.steelDark);
      w.rotation.z = Math.PI / 2;
      w.position.set(dx, 0.1, dz);
      g.add(w);
    }
  return g;
}

// ───────── 체험 ─────────

class BlastExperience implements Experience {
  private mR: { set(k: number, t?: string): void } | null = null;
  private mI: { set(k: number, t?: string): void } | null = null;
  private mS: { set(k: number, t?: string): void } | null = null;
  private note: HTMLElement | null = null;
  private tapBtn: HTMLButtonElement | null = null;
  private card: { set(big: string, title: string, note?: string): void } | null = null;
  private stage = 0;
  constructor(private api: BlastApi) {}
  enter(x: ExperienceCtx): void {
    const T = TEXT.bf;
    x.panel.title(T.title, T.kicker);
    x.panel.text(T.intro);
    this.card = x.panel.card();
    const views: CameraView[] = [
      { pos: [CX + 1.4, 9.0, CZ + 6.0], target: [CX, 8.1, CZ - 0.3] },
      { pos: [CX + 0.8, 3.6, CZ + 6.0], target: [CX, 3.0, CZ - 0.5] },
      { pos: [CX + 0.6, 5.8, CZ + 7.6], target: [CX, 5.4, CZ - 0.5] },
      { pos: [CX + 3.6, 2.8, CZ + 6.4], target: [CX + 1.6, 2.2, CZ] }
    ];
    x.panel.choices(
      T.stages.map((s) => s.t),
      (i) => {
        this.stage = i;
        this.card?.set(String(i + 1), T.stages[i]!.t, T.stages[i]!.n);
        focusFit(x, views[i]!, 0.9);
        sfx('blip');
      },
      -1
    );
    this.card.set('1', T.stages[0]!.t, T.stages[0]!.n);
    x.panel.slider({
      label: T.blast,
      min: 0,
      max: 100,
      value: Math.round(this.api.blast() * 100),
      ends: T.blastEnds,
      format: (v) => (v === 0 ? T.blastEnds[0] : `${v}%`),
      onInput: (v) => {
        this.api.setBlast(v / 100);
        if (this.note) this.note.textContent = v === 0 ? T.noBlast : '';
      }
    });
    this.note = x.panel.text('', 'mk-exp-note');
    x.panel.choices(
      T.autoChoices,
      (i) => this.api.setAuto(i === 0),
      0
    );
    x.panel.button(T.ore, () => {
      this.api.setAuto(false);
      this.api.feed(0);
      sfx('blip');
    });
    x.panel.button(T.coke, () => {
      this.api.setAuto(false);
      this.api.feed(1);
      sfx('blip');
    });
    this.tapBtn = x.panel.button(T.tap, () => {
      if (this.api.tap()) {
        sfx('open');
        if (this.note) this.note.textContent = T.tapNote;
      } else x.kit.toast(T.tapWait, 'info');
    }, true);
    this.mR = x.panel.meter(T.metRed);
    this.mI = x.panel.meter(T.metIron);
    this.mS = x.panel.meter(T.metSlag);
    x.panel.text([T.know, T.history, TEXT.simple], 'mk-exp-note');
    focusFit(x, { pos: [CX + 1.0, 5.2, CZ + 11.5], target: [CX + 0.2, 4.7, CZ] }, 1.0);
    x.setOrbitLimits(4, 30);
    void this.stage;
  }
  update(): void {
    const s = this.api.stats();
    this.mR?.set(s.red, `${Math.round(s.red * 100)}%`);
    this.mI?.set(s.iron, s.tapping ? TEXT.bf.tapping : `${Math.round(s.iron * 100)}%`);
    this.mS?.set(s.slag, `${Math.round(s.slag * 100)}%`);
    if (this.tapBtn) this.tapBtn.disabled = s.tapping;
  }
  exit(): void {
    this.api.reset();
  }
}
