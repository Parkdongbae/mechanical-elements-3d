// 전시대 phone-camera: 피사체(위쪽 빨강·아래쪽 파랑 화살표) → 렌즈 여러 장(잘라 열어 본 통) → 이미지 센서(거꾸로 맺힘) → 화면에 나오는 사진.
// 빛 알갱이가 전등에서 피사체로, 피사체에서 렌즈를 지나 센서까지 끝까지 흐른다. 센서 판은 아주 크게 키운 모형(16×16 칸 = 실제 화소보다 훨씬 적게 그림).
// 「화소 묶기」: 묶지 않기 / 4개 묶기 / 16개 묶기 — 칸이 합쳐지며 칸 수는 줄고 한 칸의 넓이는 4배·16배, 어두운 곳에서는 모이는 빛이 늘어 사진이 덜 거칠다.
// 값: 2억 화소, 4개 묶기 1.2 µm 5천만 화소, 16개 묶기 2.4 µm 1,250만 화소(M210). 렌즈 장수·센서 인치·묶기 전 화소 크기는 쓰지 않는다.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { sfx } from '../../../../musk/kit/audio';
import type { Ctx } from '../common';
import { tagSheet, type TagItem } from '../common';
import { NOW } from '../data';
import { Bag, vcMat } from './bag';
import { PH, SPOTS, clamp, type Disp } from './nowCommon';
import { radialTexture } from '../../../../musk/kit/text';
import { FONT, roundRect } from '../../../../musk/kit/text';

const S = SPOTS.camera;
const YA = PH + 1.12; // 빛이 가는 길의 높이
const AXIS_YAW = 0.5; // 빛이 가는 길을 평면에서 돌린 각(rad) — 센서 판이 걷는 쪽을 향하게
const X_OBJ = -2.55;
const LENS_X = [-0.95, -0.75, -0.55, -0.35, -0.15];
const X_L = -0.55;
const X_S = 1.49;
const CELLS = 16;
const CELL = 0.08;
const SENSOR_W = CELLS * CELL;
const MAG = -(X_S - X_L) / (X_L - X_OBJ);
const FINE = 64;

type V3 = [number, number, number];

/** 광선 하나: 점 O → 렌즈 다섯 장(가는 길에 조금씩 꺾임) → 센서 위 점 I (y·z 같은 식) */
function bendAxis(o: number, aim: number, img: number): number[] {
  // o: 피사체 점 높이(축 기준), aim: 첫 렌즈에 닿는 높이, img: 센서 위 높이
  const xs = [X_OBJ, ...LENS_X, X_S];
  const sIn = (aim - o) / (LENS_X[0]! - X_OBJ);
  let y5 = aim + sIn * (LENS_X[4]! - LENS_X[0]!);
  let delta = 0;
  for (let it = 0; it < 6; it++) {
    const sOut = (img - y5) / (X_S - LENS_X[4]!);
    delta = (sOut - sIn) / 5;
    let y = aim;
    let s = sIn;
    for (let j = 1; j < 5; j++) {
      s += delta;
      y += s * (LENS_X[j]! - LENS_X[j - 1]!);
    }
    y5 = y;
  }
  const out = [o, aim];
  let y = aim;
  let s = sIn;
  for (let j = 1; j < 5; j++) {
    s += delta;
    y += s * (LENS_X[j]! - LENS_X[j - 1]!);
    out.push(y);
  }
  out.push(img);
  void xs;
  return out;
}

interface Ray {
  pts: V3[];
  col: THREE.Color;
  len: number[];
  total: number;
}

function makeRays(): Ray[] {
  const rays: Ray[] = [];
  const red = new THREE.Color(0xff3b3b);
  const blue = new THREE.Color(0x2f7bff);
  const lampC = new THREE.Color(0xffc233);
  // 피사체 점(축 기준 y, z): 위 = 빨강 쪽, 아래 = 파랑 쪽
  const subj: [number, number, THREE.Color][] = [
    [0.5, 0, red],
    [0.12, -0.3, red],
    [0.12, 0.3, red],
    [-0.5, 0, blue],
    [-0.5, -0.1, blue],
    [-0.5, 0.1, blue]
  ];
  const aims: [number, number][] = [
    [0.0, 0.0],
    [0.3, 0.05],
    [-0.28, -0.14]
  ];
  for (const [yo, zo, col] of subj) {
    for (const [ay, az] of aims) {
      const yi = MAG * yo;
      const zi = MAG * zo;
      const ys = bendAxis(yo, ay, yi);
      const zs = bendAxis(zo, az, zi);
      const xs = [X_OBJ, ...LENS_X, X_S];
      const pts: V3[] = xs.map((x, k) => [x, ys[k]!, zs[k]!]);
      rays.push(mk(pts, col));
    }
  }
  // 전등 → 피사체
  for (const [dz, dy] of [
    [-0.2, 0.25],
    [0, -0.1],
    [0.2, 0.25]
  ] as [number, number][]) rays.push(mk([[X_OBJ - 0.2, 0.92, 0], [X_OBJ - 0.05, dy, dz]], lampC));
  return rays;
}

function mk(pts: V3[], col: THREE.Color): Ray {
  const len: number[] = [0];
  let t = 0;
  for (let i = 1; i < pts.length; i++) {
    t += Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1], pts[i]![2] - pts[i - 1]![2]);
    len.push(t);
  }
  return { pts, col, len, total: t };
}

/** 렌즈 한 장(양쪽으로 볼록) */
function lensGeo(x: number, r: number, th: number): THREE.BufferGeometry {
  const prof: THREE.Vector2[] = [];
  const n = 10;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * r;
    prof.push(new THREE.Vector2(a, th / 2 - (th / 2) * (a / r) ** 2));
  }
  for (let i = n; i >= 0; i--) {
    const a = (i / n) * r;
    prof.push(new THREE.Vector2(a, -th / 2 + (th / 2) * (a / r) ** 2));
  }
  const g = new THREE.LatheGeometry(prof, 28);
  g.rotateZ(Math.PI / 2);
  g.translate(x, 0, 0);
  return g;
}

/** 이 장면의 화면 사진(64×64, 거꾸로 되지 않은 모습) */
function makeScene(): Float32Array {
  const a = new Float32Array(FINE * FINE * 3);
  for (let y = 0; y < FINE; y++)
    for (let x = 0; x < FINE; x++) {
      const u = (x + 0.5) / FINE;
      const v = (y + 0.5) / FINE;
      let r = 0.3 + 0.45 * v;
      let g = 0.5 + 0.35 * v;
      let b = 0.88 + 0.08 * v;
      if (v > 0.74) [r, g, b] = [0.28, 0.58, 0.28];
      if (Math.hypot(u - 0.2, v - 0.2) < 0.08) [r, g, b] = [1, 0.9, 0.4];
      // 울타리(가는 줄무늬)
      if (u > 0.04 && u < 0.34 && v > 0.55 && v < 0.78) [r, g, b] = x % 2 === 0 ? [0.95, 0.95, 0.95] : [0.18, 0.2, 0.25];
      // 화살표: 몸통(파랑)·머리(빨강)
      if (u > 0.46 && u < 0.54 && v > 0.5 && v < 0.88) [r, g, b] = [0.1, 0.25, 0.98];
      if (v > 0.14 && v < 0.5 && Math.abs(u - 0.5) < ((v - 0.14) / 0.36) * 0.18) [r, g, b] = [0.98, 0.15, 0.15];
      const i = (y * FINE + x) * 3;
      a[i] = r;
      a[i + 1] = g;
      a[i + 2] = b;
    }
  return a;
}

function gauss(): number {
  return Math.sqrt(-2 * Math.log(Math.random() + 1e-9)) * Math.cos(2 * Math.PI * Math.random());
}

const BIN_SIZE = [1, 2, 4];
const FILTER = ['#e8443a', '#34b25a', '#3a6de8'];

function chan(i: number, j: number): number {
  const bi = Math.floor(i / 4);
  const bj = Math.floor(j / 4);
  return bi % 2 === 0 ? (bj % 2 === 0 ? 0 : 1) : bj % 2 === 0 ? 1 : 2;
}

export const CAMERA_W = S.hw * 2;
export const CAMERA_D = S.hd * 2;

export function buildCamera(c: Ctx): Disp {
  const T = NOW.camera;
  const g = new THREE.Group();
  g.name = 'now-camera';
  const opt = new THREE.Group();
  opt.rotation.y = AXIS_YAW;
  g.add(opt);
  const sx = S.x;
  const sz = S.z;
  void sx;
  void sz;

  // ── 피사체(위 빨강·아래 파랑 화살표) ──
  const sub = new Bag();
  sub.cyl(0.075, 0.075, 0.6, X_OBJ, YA - 0.5, 0, 0x1f4fe0, 18);
  sub.push(new THREE.ConeGeometry(0.3, 0.42, 24), 0xe02020, new THREE.Matrix4().makeTranslation(X_OBJ, YA + 0.29, 0));
  sub.cyl(0.3, 0.34, 0.06, X_OBJ, PH, 0, 0x4a5563, 20);
  sub.cyl(0.04, 0.04, YA - 0.5 - PH, X_OBJ, PH + 0.04, 0, 0x4a5563, 10);
  const subM = sub.mesh(vcMat(0.45, 0.1));
  if (subM) opt.add(subM);
  // 전등(피사체를 비춘다)
  const lamp = new Bag();
  lamp.sphere(0.12, X_OBJ - 0.2, YA + 0.95, 0, 0xffe08a, 1, 1, 1, 14);
  lamp.cyl(0.03, 0.03, YA + 0.95 - PH, X_OBJ - 0.2, PH, 0, 0x4a5563, 8);
  const lampM = lamp.mesh(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
  if (lampM) opt.add(lampM);

  // ── 렌즈 통(앞쪽(+z)을 잘라 안이 보이게) + 렌즈 다섯 장 ──
  const barrelBag = new Bag();
  const tubeLen = 1.18;
  const tubeG = new THREE.CylinderGeometry(0.6, 0.6, tubeLen, 40, 1, true, Math.PI * 0.2, Math.PI * 1.6);
  tubeG.rotateZ(Math.PI / 2);
  // 열린 쪽이 +z 를 보게(실린더 theta 0 = +z 쪽 → 시작 각을 밀어 +z 쪽을 비운다)
  tubeG.translate(-0.55, 0, 0);
  barrelBag.push(tubeG, 0x58626f);
  for (const x of [-1.14, 0.04]) {
    const rg = new THREE.TorusGeometry(0.62, 0.035, 8, 40);
    rg.rotateY(Math.PI / 2);
    rg.translate(x, 0, 0);
    barrelBag.push(rg, 0x8b95a1);
  }
  barrelBag.box(0.12, YA - PH - 0.6, 0.12, -0.9, PH - YA, 0, 0x2f343c);
  barrelBag.box(0.12, YA - PH - 0.6, 0.12, -0.2, PH - YA, 0, 0x2f343c);
  const barrel = barrelBag.mesh(
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.55, side: THREE.DoubleSide })
  );
  if (barrel) {
    barrel.position.y = YA;
    opt.add(barrel);
  }
  const lensGeos = LENS_X.map((x, i) => lensGeo(x, 0.5 - i * 0.01, i === 2 ? 0.17 : 0.12));
  const lensM = new THREE.Mesh(
    mergeGeometries(lensGeos, false)!,
    new THREE.MeshPhysicalMaterial({ color: 0xbfe6ff, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.38, depthWrite: false, side: THREE.DoubleSide })
  );
  lensGeos.forEach((l) => l.dispose());
  lensM.position.y = YA;
  lensM.renderOrder = 2;
  opt.add(lensM);

  // ── 광선과 빛 알갱이 ──
  const rays = makeRays();
  const lp: number[] = [];
  const lc: number[] = [];
  for (const r of rays)
    for (let i = 0; i < r.pts.length - 1; i++) {
      for (const k of [i, i + 1]) {
        const p = r.pts[k]!;
        lp.push(p[0], p[1] + YA, p[2]);
        lc.push(r.col.r, r.col.g, r.col.b);
      }
    }
  const lg = new THREE.BufferGeometry();
  lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(lp), 3));
  lg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(lc), 3));
  const lines = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: c.bright ? 0.55 : 0.8, toneMapped: false }));
  opt.add(lines);
  const PH_N = 4;
  const nPh = rays.length * PH_N;
  const phPos = new Float32Array(nPh * 3);
  const phCol = new Float32Array(nPh * 3);
  rays.forEach((r, i) => {
    for (let k = 0; k < PH_N; k++) {
      const o = (i * PH_N + k) * 3;
      phCol[o] = r.col.r;
      phCol[o + 1] = r.col.g;
      phCol[o + 2] = r.col.b;
    }
  });
  const phG = new THREE.BufferGeometry();
  phG.setAttribute('position', new THREE.BufferAttribute(phPos, 3));
  phG.setAttribute('color', new THREE.BufferAttribute(phCol, 3));
  const photons = new THREE.Points(phG, new THREE.PointsMaterial({ size: 0.11, vertexColors: true, sizeAttenuation: true, toneMapped: false, map: radialTexture(), transparent: true, depthWrite: false, alphaTest: 0.05 }));
  photons.frustumCulled = false;
  opt.add(photons);

  // ── 센서 판(아주 크게 키운 모형) ──
  const sensor = new THREE.Group();
  sensor.position.set(X_S + 0.1, YA, 0);
  opt.add(sensor);
  const plateBag = new Bag();
  plateBag.box(0.12, SENSOR_W + 0.2, SENSOR_W + 0.2, 0, -(SENSOR_W + 0.2) / 2, 0, 0x1d2430);
  for (let k = 0; k < 9; k++) plateBag.box(0.05, 0.12, 0.05, 0.0, -(SENSOR_W + 0.2) / 2 - 0.1, (k - 4) * 0.15, 0x3a4350);
  plateBag.box(0.2, 0.06, 0.2, 0.0, -(SENSOR_W + 0.2) / 2 - 0.12, 0, 0x2a313c);
  const plateM = plateBag.mesh(vcMat(0.5, 0.4));
  if (plateM) {
    plateM.position.y = 0;
    sensor.add(plateM);
  }
  // 받침
  const stand = new THREE.Mesh(new THREE.BoxGeometry(0.16, YA - PH - (SENSOR_W + 0.2) / 2, 0.16), new THREE.MeshStandardMaterial({ color: 0x2f343c, metalness: 0.5, roughness: 0.4 }));
  stand.position.set(0, -(SENSOR_W + 0.2) / 2 - (YA - PH - (SENSOR_W + 0.2) / 2) / 2, 0);
  sensor.add(stand);
  // 칸 판(캔버스)
  const SC = 1024;
  const cv = document.createElement('canvas');
  cv.width = cv.height = SC;
  const cg = cv.getContext('2d')!;
  const faceTex = new THREE.CanvasTexture(cv);
  faceTex.colorSpace = THREE.SRGBColorSpace;
  faceTex.anisotropy = 8;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(SENSOR_W, SENSOR_W), new THREE.MeshBasicMaterial({ map: faceTex, toneMapped: false }));
  face.rotation.y = -Math.PI / 2;
  face.position.set(-0.062, 0, 0);
  sensor.add(face);
  // 마이크로 렌즈(칸 위 작은 반구, 묶으면 커진다)
  const domeG = new THREE.SphereGeometry(0.5, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  domeG.rotateZ(Math.PI / 2);
  const domes = new THREE.InstancedMesh(
    domeG,
    new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.42, depthWrite: false }),
    CELLS * CELLS
  );
  domes.renderOrder = 3;
  sensor.add(domes);

  // ── 화면(사진 미리보기) ──
  const fine = makeScene();
  const pc = document.createElement('canvas');
  pc.width = pc.height = FINE;
  const pg = pc.getContext('2d')!;
  const photoTex = new THREE.CanvasTexture(pc);
  photoTex.colorSpace = THREE.SRGBColorSpace;
  photoTex.magFilter = THREE.NearestFilter;
  photoTex.minFilter = THREE.NearestFilter;
  const mon = new THREE.Group();
  mon.position.set(2.3, PH, -0.1);
  mon.rotation.y = -0.3;
  g.add(mon);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 0.08), new THREE.MeshStandardMaterial({ color: 0x20242b, metalness: 0.6, roughness: 0.35 }));
  frame.position.set(0, 0.96, -0.045);
  mon.add(frame);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.98, 0.98), new THREE.MeshBasicMaterial({ map: photoTex, toneMapped: false }));
  screen.position.set(0, 0.96, 0.0);
  mon.add(screen);
  const monLeg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.42, 0.1), new THREE.MeshStandardMaterial({ color: 0x2f343c, metalness: 0.5, roughness: 0.4 }));
  monLeg.position.set(0, 0.21, -0.08);
  mon.add(monLeg);

  // ── 이름표 ──
  const lampP: V3 = [X_OBJ - 0.2, YA + 1.28, 0];
  const items: TagItem[] = [
    { text: T.tags.lamp, pos: lampP },
    { text: T.tags.subject, pos: [X_OBJ, PH + 0.28, 0.5] },
    { text: T.tags.lens, pos: [-0.55, YA + 0.86, 0] },
    { text: T.tags.sensor, pos: [X_S + 0.1, YA + SENSOR_W / 2 + 0.3, 0] }
  ];
  const tagM = tagSheet(items, 0.095);
  opt.add(tagM);
  const monTag = tagSheet([{ text: T.tags.photo, pos: [0, 1.7, 0.05] }], 0.095);
  mon.add(monTag);
  const scaleTag = tagSheet([{ text: NOW.camera.scale, pos: [0, 0, 0] }], 0.1);
  scaleTag.position.set(1.1, 0.01, 1.9);
  scaleTag.rotation.set(-Math.PI / 2 + 0.25, 0, 0);
  g.add(scaleTag);

  // ── 상태 ──
  const st = { bin: 0, dark: 0, grow: 1, noiseT: 0 };
  const cell = SC / CELLS;
  const level = (bin: number, dark: number): number => (dark ? Math.min(1, BIN_SIZE[bin]! ** 2 * 0.065) : 1);
  const drawFace = (): void => {
    const bs = BIN_SIZE[st.bin]!;
    cg.fillStyle = '#0c1118';
    cg.fillRect(0, 0, SC, SC);
    const lv = level(st.bin, st.dark);
    for (let bi = 0; bi < CELLS / bs; bi++)
      for (let bj = 0; bj < CELLS / bs; bj++) {
        const i0 = bi * bs;
        const j0 = bj * bs;
        const ch = chan(i0, j0);
        // 이 묶음 칸이 보는 장면: 센서에는 거꾸로 맺힌다
        let acc = 0;
        let n = 0;
        for (let di = 0; di < bs; di++)
          for (let dj = 0; dj < bs; dj++) {
            const fy0 = (CELLS - 1 - (i0 + di)) * 4;
            const fx0 = (CELLS - 1 - (j0 + dj)) * 4;
            for (let a = 0; a < 4; a++)
              for (let b = 0; b < 4; b++) {
                acc += fine[((fy0 + a) * FINE + (fx0 + b)) * 3 + ch]!;
                n++;
              }
          }
        const v = Math.min(1, (acc / n) * lv);
        const x = j0 * cell;
        const y = i0 * cell;
        const w = bs * cell;
        // 색 거름망 바탕
        g_fill(cg, FILTER[ch]!, 0.32, x + 3, y + 3, w - 6, w - 6);
        // 빛의 양 막대
        const bx = x + w * 0.16;
        const bw = w * 0.68;
        const by = y + w * 0.12;
        const bh = w * 0.76;
        cg.fillStyle = '#05080c';
        cg.fillRect(bx, by, bw, bh);
        cg.fillStyle = FILTER[ch]!;
        cg.fillRect(bx, by + bh * (1 - v), bw, bh * v);
        cg.strokeStyle = 'rgba(255,255,255,0.28)';
        cg.lineWidth = 1.5;
        cg.strokeRect(bx, by, bw, bh);
      }
    // 칸 경계: 묶은 칸은 굵게
    cg.strokeStyle = 'rgba(255,255,255,0.9)';
    cg.lineWidth = bs === 1 ? 2 : 7;
    for (let k = 0; k <= CELLS / bs; k++) {
      cg.beginPath();
      cg.moveTo(k * bs * cell, 0);
      cg.lineTo(k * bs * cell, SC);
      cg.stroke();
      cg.beginPath();
      cg.moveTo(0, k * bs * cell);
      cg.lineTo(SC, k * bs * cell);
      cg.stroke();
    }
    faceTex.needsUpdate = true;
  };
  const m4 = new THREE.Matrix4();
  const domeCol = new THREE.Color();
  const white = new THREE.Color(0xffffff);
  const layoutDomes = (): void => {
    const bs = BIN_SIZE[st.bin]!;
    const cnt = (CELLS / bs) ** 2;
    let n = 0;
    for (let bi = 0; bi < CELLS / bs; bi++)
      for (let bj = 0; bj < CELLS / bs; bj++) {
        const y = SENSOR_W / 2 - (bi * bs + bs / 2) * CELL;
        const z = -SENSOR_W / 2 + (bj * bs + bs / 2) * CELL;
        const s = CELL * bs * 0.62 * (0.55 + 0.45 * st.grow);
        domeCol.set(FILTER[chan(bi * bs, bj * bs)]!).lerp(white, 0.35);
        domes.setColorAt(n, domeCol);
        m4.compose(new THREE.Vector3(-0.07, y, z), new THREE.Quaternion(), new THREE.Vector3(s, s, s));
        domes.setMatrixAt(n++, m4);
      }
    domes.count = cnt;
    domes.instanceMatrix.needsUpdate = true;
    if (domes.instanceColor) domes.instanceColor.needsUpdate = true;
  };
  const drawPhoto = (): void => {
    const bs = BIN_SIZE[st.bin]!;
    const img = pg.createImageData(FINE, FINE);
    const sigma = (st.dark ? 0.55 : 0.04) / bs;
    const k = st.dark ? 0.5 : 1;
    const gains = [1, 1, 1];
    void gains;
    for (let by = 0; by < FINE; by += bs)
      for (let bx = 0; bx < FINE; bx += bs) {
        const avg = [0, 0, 0];
        for (let a = 0; a < bs; a++)
          for (let b = 0; b < bs; b++) for (let c3 = 0; c3 < 3; c3++) avg[c3]! += fine[((by + a) * FINE + bx + b) * 3 + c3]! / (bs * bs);
        const nz = gauss() * sigma;
        for (let a = 0; a < bs; a++)
          for (let b = 0; b < bs; b++) {
            const o = ((by + a) * FINE + bx + b) * 4;
            const nz2 = bs === 1 ? gauss() * sigma : nz;
            for (let c3 = 0; c3 < 3; c3++) img.data[o + c3] = clamp((avg[c3]! * k + nz2) * 255, 0, 255);
            img.data[o + 3] = 255;
          }
      }
    pg.putImageData(img, 0, 0);
    photoTex.needsUpdate = true;
  };
  const apply = (): void => {
    drawFace();
    layoutDomes();
    drawPhoto();
  };
  apply();

  // ── 매 프레임: 빛 알갱이 ──
  const upd = (dt: number): void => {
    const pos = phG.getAttribute('position') as THREE.BufferAttribute;
    const sp = 0.55;
    rays.forEach((r, i) => {
      for (let k = 0; k < PH_N; k++) {
        const idx = i * PH_N + k;
        const ph = (((st.noiseT * sp + k / PH_N + i * 0.173) % 1) + 1) % 1;
        const d = ph * r.total;
        let j = 1;
        while (j < r.len.length - 1 && r.len[j]! < d) j++;
        const a = r.pts[j - 1]!;
        const b = r.pts[j]!;
        const t = (d - r.len[j - 1]!) / (r.len[j]! - r.len[j - 1]! || 1);
        pos.setXYZ(idx, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + YA, a[2] + (b[2] - a[2]) * t);
      }
    });
    pos.needsUpdate = true;
    void dt;
  };
  upd(0);

  const exp = new CameraExperience(g, st, apply, layoutDomes, drawPhoto);
  let accNoise = 0;
  return {
    object: g,
    experience: exp,
    update(dt) {
      st.noiseT += dt;
      upd(dt);
      if (st.grow < 1) {
        st.grow = Math.min(1, st.grow + dt * 2.5);
        layoutDomes();
      }
      if (st.dark) {
        accNoise += dt;
        if (accNoise > 0.14) {
          accNoise = 0;
          drawPhoto();
        }
      }
    },
    dispose() {
      faceTex.dispose();
      photoTex.dispose();
      domeG.dispose();
      void roundRect;
      void FONT;
    }
  };
}

function g_fill(g: CanvasRenderingContext2D, color: string, alpha: number, x: number, y: number, w: number, h: number): void {
  g.globalAlpha = alpha;
  g.fillStyle = color;
  g.fillRect(x, y, w, h);
  g.globalAlpha = 1;
}

class CameraExperience implements Experience {
  private meters: { set(k: number, text?: string): void }[] = [];
  private note: HTMLElement | null = null;
  private binSeg: { set(i: number): void } | null = null;
  private demo = { on: false, t: 0 };

  constructor(
    private obj: THREE.Group,
    private st: { bin: number; dark: number; grow: number },
    private apply: () => void,
    private layoutDomes: () => void,
    private drawPhoto: () => void
  ) {
    void this.layoutDomes;
    void this.drawPhoto;
  }

  private refresh(): void {
    const T = NOW.camera;
    const b = this.st.bin;
    const bs = BIN_SIZE[b]!;
    this.meters[0]?.set(1 / bs ** 2, T.pix[b]);
    this.meters[1]?.set(bs ** 2 / 16, T.area[b]);
    const lv = this.st.dark ? Math.min(1, bs ** 2 * 0.065) : 1;
    this.meters[2]?.set(lv, this.st.dark ? (b === 0 ? T.lightNote[1] : T.lightNote[2]) : T.lightNote[0]);
  }

  private set(bin: number, dark: number): void {
    this.st.bin = bin;
    this.st.dark = dark;
    this.st.grow = 0;
    this.apply();
    this.refresh();
  }

  enter(x: ExperienceCtx): void {
    const T = NOW.camera;
    x.panel.title(T.title, T.kicker);
    x.panel.text([T.desc[0]!]);
    x.panel.text(T.flowTitle, 'mk-exp-note');
    x.panel.text([...T.flow.map((f, i) => `${i + 1}. ${f}`)]);
    this.binSeg = x.panel.choices(
      [...T.bins],
      (i) => {
        this.demo.on = false;
        this.set(i, this.st.dark);
        sfx('blip', 0.5);
      },
      this.st.bin
    );
    x.panel.choices(
      [...T.lights],
      (i) => {
        this.demo.on = false;
        this.set(this.st.bin, i);
        sfx('blip', 0.5);
      },
      this.st.dark
    );
    this.meters = T.meters.map((m) => x.panel.meter(m));
    this.note = x.panel.text(T.previewNote, 'mk-exp-note');
    x.panel.text([T.desc[1]!]);
    x.panel.button(T.demo, () => {
      this.demo.on = true;
      this.demo.t = 0;
      this.set(0, 1);
      this.binSeg?.set(0);
      sfx('whoosh', 0.4);
    });
    x.panel.text(T.gridNote, 'mk-exp-note');
    x.panel.text([T.desc[2]!], 'mk-exp-note');
    x.panel.text(T.scale, 'mk-exp-note');
    this.refresh();
    const w = this.obj.localToWorld(new THREE.Vector3(0, 0, 0));
    x.focus({ pos: [w.x - 0.4, PH + 3.3, w.z + 4.6], target: [w.x + 0.2, PH + 0.9, w.z - 0.3] }, 1.1);
    x.setOrbitLimits(3.5, 10);
    void this.note;
  }

  update(dt: number): void {
    if (!this.demo.on) return;
    this.demo.t += dt;
    const t = this.demo.t;
    const bin = t < 2.2 ? 0 : t < 4.4 ? 1 : 2;
    if (bin !== this.st.bin) {
      this.set(bin, 1);
      this.binSeg?.set(bin);
    }
    if (t > 7) this.demo.on = false;
  }

  exit(): void {
    this.demo.on = false;
    this.st.bin = 0;
    this.st.dark = 0;
    this.st.grow = 1;
    this.apply();
    this.meters = [];
    this.binSeg = null;
    this.note = null;
  }
}
