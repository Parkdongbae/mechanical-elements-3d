// 전시대: 몸속을 보는 두 가지 방법(원리 전시 — 회사·병원 사실 문장 없음).
//  ① 엑스선: 앞 위의 발생기 → 손 모형(투명한 살 + 하얀 뼈) → 뒤의 필름. 필름은 엑스선을 많이 받을수록 검어진다(실제 엑스선 사진처럼):
//     공기 자리 검게, 살 회색, 뼈 하얗게. 세기 슬라이더로 너무 약하면 전체가 하얗고 너무 세면 전체가 검어지는 모습.
//  ② 초음파: 탐촉자가 몸 모형 위에서 소리를 내보내고, 숨은 물체에 부딪혀 돌아온 시간을 눈금 화면에 그린다.
//     깊이 슬라이더로 걸리는 시간이 달라진다(모형 값: 소리 속도 1,540 m/s).

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Experience, ExperienceCtx } from '../../../musk/types';
import { emissive } from '../../../musk/kit/mats';
import { sfx } from '../../../musk/kit/audio';
import { FONT } from '../../../musk/kit/text';
import { type Ctx, PH, addTags, hoist, fitView, clamp01 } from './common';
import { TEXT } from './data';

const T = TEXT.see;
const SC = 0.045; // 손 모형 1 cm = 0.045 m
const STAGE_HW = 2.0;
const STAGE_HD = 1.05;
const HAND_X = -0.95;
const WRIST_Y = 0.78; // 손목 높이(받침 윗면 기준)
const FILM_Z = -0.5;
const FILM_W = 1.5;
const FILM_H = 1.8;
const FILM_Y = 0.95;
const FILM_X = HAND_X + 0.55;
/** 엑스선 발생기(앞 위 왼쪽) — 손의 그림자는 발생기에서 퍼져 나가 필름에 더 크게, 오른쪽 아래로 맺힌다 */
const SRC_P = { x: HAND_X - 1.05, y: 2.25, z: 1.0 };
const SHADOW_S = (SRC_P.z - FILM_Z) / SRC_P.z;
const BLOCK_X = 1.1;
const BLOCK_TOP = 0.82;
const BLOCK_H = 0.72;
const CM_M = 0.06; // 초음파 몸 모형 1 cm = 0.06 m
const SOUND = 1540;
export const DEPTH_DEFAULT = 5;
export const XRAY_DEFAULT = 0.5;
const AXIS_US = 160;

type Seg = { a: [number, number]; b: [number, number]; r: number };

/** 손 뼈(cm, 손목 가운데가 원점, y 위) */
function handBones(): Seg[] {
  const out: Seg[] = [];
  out.push({ a: [-1.2, -12], b: [-1.1, -1.2], r: 0.6 }, { a: [1.5, -12], b: [1.4, -1.2], r: 0.52 });
  out.push({ a: [-2.1, 0.7], b: [-2.0, 0.9], r: 1.0 }, { a: [0, 1.0], b: [0, 1.2], r: 1.1 }, { a: [2.1, 0.8], b: [2.2, 1.0], r: 1.0 });
  // 새끼·약지·가운뎃손가락·검지(바깥으로 조금 벌어짐)
  const fingers: { x: number; len: number; fan: number }[] = [
    { x: 3.3, len: 0.78, fan: 0.12 },
    { x: 1.7, len: 0.95, fan: 0.05 },
    { x: 0.1, len: 1.0, fan: -0.02 },
    { x: -1.6, len: 0.92, fan: -0.1 }
  ];
  for (const f of fingers) {
    const mEnd: [number, number] = [f.x * 1.18, 9.2];
    out.push({ a: [f.x * 0.8, 2.0], b: mEnd, r: 0.5 });
    let p: [number, number] = [mEnd[0], mEnd[1] + 0.45];
    const dir = new THREE.Vector2(f.fan, 1).normalize();
    for (const l of [3.6, 2.3, 1.8]) {
      const q: [number, number] = [p[0] + dir.x * l * f.len, p[1] + dir.y * l * f.len];
      out.push({ a: p, b: q, r: 0.42 });
      p = [q[0] + dir.x * 0.4, q[1] + dir.y * 0.4];
    }
  }
  // 엄지
  out.push({ a: [-2.6, 1.5], b: [-4.6, 5.0], r: 0.55 });
  let p: [number, number] = [-4.9, 5.4];
  const dir = new THREE.Vector2(-0.62, 0.78).normalize();
  for (const l of [3.0, 2.3]) {
    const q: [number, number] = [p[0] + dir.x * l, p[1] + dir.y * l];
    out.push({ a: p, b: q, r: 0.5 });
    p = [q[0] + dir.x * 0.4, q[1] + dir.y * 0.4];
  }
  return out;
}

function capsule(a: [number, number], b: [number, number], r: number, sc: number, flatZ: number): THREE.BufferGeometry {
  const A = new THREE.Vector3(a[0] * sc, a[1] * sc, 0);
  const B = new THREE.Vector3(b[0] * sc, b[1] * sc, 0);
  const len = A.distanceTo(B);
  const g = new THREE.CapsuleGeometry(r * sc, Math.max(0.0001, len), 4, 10);
  g.scale(1, 1, flatZ);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
  g.applyQuaternion(q);
  g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, 0);
  const ng = g.index ? g.toNonIndexed() : g;
  for (const n of Object.keys(ng.attributes)) if (!['position', 'normal', 'uv'].includes(n)) ng.deleteAttribute(n);
  return ng;
}

export interface SeeModel {
  group: THREE.Group;
  setXray(i: number): void;
  setDepth(cm: number): void;
  depth(): number;
  xray(): number;
  /** 보이는 쪽(엑스선 0 / 초음파 1)에 따라 빔·펄스 강조 */
  setMode(m: 0 | 1): void;
  echoUs(cm: number): number;
  update(dt: number, t: number): void;
}

export function buildSee(c: Ctx, pos: [number, number]): SeeModel {
  const kit = c.kit;
  const P = c.P;
  const g = new THREE.Group();
  g.name = 'see-stage';
  g.position.set(pos[0], PH.see, pos[1]);
  kit.root.add(g);
  const stage = new THREE.Group();
  stage.position.y = -PH.see;
  g.add(stage);
  const st = new THREE.Group();
  g.add(st);
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = st): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  // 받침
  {
    const h = PH.see;
    add(new THREE.BoxGeometry(STAGE_HW * 2, h - 0.1, STAGE_HD * 2), c.M.plinth, 0, 0.08 + (h - 0.1) / 2, 0, stage);
    add(new THREE.BoxGeometry(STAGE_HW * 2 - 0.1, 0.08, STAGE_HD * 2 - 0.1), c.M.frame, 0, 0.04, 0, stage);
    add(new THREE.BoxGeometry(STAGE_HW * 2 + 0.02, 0.03, STAGE_HD * 2 + 0.02), c.M.plinthTop, 0, h - 0.015, 0, stage);
    for (const [w, d, ox, oz] of [
      [STAGE_HW * 2 - 0.1, 0.02, 0, STAGE_HD - 0.05],
      [STAGE_HW * 2 - 0.1, 0.02, 0, -STAGE_HD + 0.05],
      [0.02, STAGE_HD * 2 - 0.1, STAGE_HW - 0.05, 0],
      [0.02, STAGE_HD * 2 - 0.1, -STAGE_HW + 0.05, 0]
    ] as const)
      add(new THREE.BoxGeometry(w, 0.02, d), c.M.glow, ox, 0.07, oz, stage);
    kit.collider.addBox(pos[0], pos[1], STAGE_HW + 0.1, STAGE_HD + 0.1);
  }
  const dark = c.M.dark;
  const steel = c.M.steel;

  // ══ ① 엑스선 ══
  const bones = handBones();
  const hand = new THREE.Group();
  hand.position.set(HAND_X, WRIST_Y, 0);
  g.add(hand);
  const boneGeos = bones.map((s) => capsule(s.a, s.b, s.r, SC, 1));
  const boneMesh = new THREE.Mesh(mergeGeometries(boneGeos, false)!, new THREE.MeshStandardMaterial({ color: 0xf1ede2, roughness: 0.4 }));
  hand.add(boneMesh);
  // 살(투명): 뼈 둘레를 굵게 + 손바닥 판
  const skinGeos = bones.map((s) => capsule(s.a, s.b, s.r + (s.a[1] > 9 ? 0.55 : 0.7), SC, 0.8));
  const palm = new THREE.Shape();
  palm.moveTo(-4.2, 0.2);
  palm.lineTo(4.8, 0.2);
  palm.lineTo(5.0, 9.0);
  palm.lineTo(-3.0, 9.4);
  palm.closePath();
  const palmG = new THREE.ExtrudeGeometry(palm, { depth: 2.2, bevelEnabled: true, bevelSize: 0.5, bevelThickness: 0.5, bevelSegments: 3 });
  palmG.scale(SC, SC, SC);
  palmG.translate(0, 0, -1.1 * SC);
  const palmN = palmG.index ? palmG.toNonIndexed() : palmG;
  for (const n of Object.keys(palmN.attributes)) if (!['position', 'normal', 'uv'].includes(n)) palmN.deleteAttribute(n);
  skinGeos.push(palmN);
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf0bfa0, transparent: true, opacity: c.bright ? 0.42 : 0.3, roughness: 0.4, depthWrite: false });
  const skinMesh = new THREE.Mesh(mergeGeometries(skinGeos, false)!, skinMat);
  skinMesh.renderOrder = 2;
  hand.add(skinMesh);
  // 손 받침(투명 막대 + 바닥 고리)
  const rod = P.get('se:rod', () => {
    const m = new THREE.MeshStandardMaterial({ color: 0xcfe8ee, transparent: true, opacity: 0.4, roughness: 0.2 });
    m.depthWrite = false;
    return m;
  });
  add(new THREE.CylinderGeometry(0.28, 0.32, 0.06, 28), dark, HAND_X, 0.03, 0);
  add(new THREE.CylinderGeometry(0.05, 0.05, WRIST_Y - 0.12 - 0.05, 12), rod, HAND_X, 0.06 + (WRIST_Y - 0.17) / 2, -0.04);
  // 필름(뒤쪽)
  const fcv = document.createElement('canvas');
  fcv.width = 520;
  fcv.height = Math.round((520 * FILM_H) / FILM_W);
  const ftex = new THREE.CanvasTexture(fcv);
  ftex.colorSpace = THREE.SRGBColorSpace;
  ftex.anisotropy = 8;
  const film = new THREE.Mesh(new THREE.PlaneGeometry(FILM_W, FILM_H), new THREE.MeshBasicMaterial({ map: ftex, toneMapped: false }));
  film.position.set(FILM_X, FILM_Y, FILM_Z);
  g.add(film);
  add(new THREE.BoxGeometry(FILM_W + 0.12, FILM_H + 0.12, 0.04), dark, FILM_X, FILM_Y, FILM_Z - 0.03);
  add(new THREE.BoxGeometry(FILM_W + 0.14, 0.02, 0.05), c.M.glow, FILM_X, FILM_Y - FILM_H / 2 - 0.07, FILM_Z - 0.03);
  // 엑스선 발생기(앞 위)와 받침 기둥
  const SRC = new THREE.Vector3(SRC_P.x, SRC_P.y, SRC_P.z);
  add(new THREE.BoxGeometry(0.12, 2.6, 0.12), dark, SRC_P.x - 0.5, 1.3, SRC_P.z);
  add(new THREE.BoxGeometry(0.62, 0.1, 0.12), dark, SRC_P.x - 0.2, SRC_P.y + 0.3, SRC_P.z);
  add(new THREE.BoxGeometry(0.5, 0.2, 0.5), dark, SRC_P.x - 0.5, 0.1, SRC_P.z);
  const housing = new THREE.Group();
  housing.position.copy(SRC);
  g.add(housing);
  const hb = new THREE.CylinderGeometry(0.16, 0.16, 0.42, 20);
  add(hb, steel, 0, 0.0, 0, housing);
  const colli = new THREE.BoxGeometry(0.26, 0.14, 0.26);
  add(colli, dark, 0, 0.27, 0, housing);
  const lens = add(new THREE.CircleGeometry(0.08, 16), emissive(0xb8f4ff, 4), 0, 0.345, 0, housing);
  lens.rotation.x = -Math.PI / 2;
  const target = new THREE.Vector3(FILM_X, FILM_Y, FILM_Z);
  housing.lookAt(target.x, target.y, target.z);
  housing.rotateX(Math.PI / 2);
  // 빔(발생기에서 필름 모서리까지)
  const fx0 = FILM_X - FILM_W / 2;
  const fx1 = FILM_X + FILM_W / 2;
  const fy0 = FILM_Y - FILM_H / 2;
  const fy1 = FILM_Y + FILM_H / 2;
  const corners = [
    [fx0, fy0],
    [fx1, fy0],
    [fx1, fy1],
    [fx0, fy1]
  ] as const;
  const apex = SRC.clone().addScaledVector(target.clone().sub(SRC).normalize(), 0.36);
  const bp: number[] = [];
  for (let i = 0; i < 4; i++) {
    const a = corners[i]!;
    const b = corners[(i + 1) % 4]!;
    bp.push(apex.x, apex.y, apex.z, a[0], a[1], FILM_Z + 0.01, b[0], b[1], FILM_Z + 0.01);
  }
  const bgeo = new THREE.BufferGeometry();
  bgeo.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3));
  const beamK = c.bright ? 0.3 : 1;
  const beamM = new THREE.MeshBasicMaterial({
    color: c.bright ? 0x4fb8d8 : 0x9fe8ff,
    transparent: true,
    opacity: 0.12,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: c.bright ? THREE.NormalBlending : THREE.AdditiveBlending
  });
  const beam = new THREE.Mesh(bgeo, beamM);
  void beam;
  beam.renderOrder = 3;
  beam.frustumCulled = false;
  g.add(beam);

  // 필름 그리기: 닿은 엑스선이 많을수록 검게(실제 필름처럼). 공기(가장 검음) > 살 > 뼈(가장 하얌). 그림자는 발생기에서 퍼져 SHADOW_S 배로 맺힌다
  const fpx = fcv.width / FILM_W; // px per m
  let xrayI = XRAY_DEFAULT;
  const paintFilm = (): void => {
    const gg = fcv.getContext('2d')!;
    const bright = (T0: number): number => 1 - Math.exp(-5 * xrayI * T0);
    const lum = (T0: number): string => {
      const v = Math.round(255 * (1 - bright(T0)) * 0.94 + 8);
      return `rgb(${v},${Math.round(v * 0.99)},${Math.round(v * 0.97)})`;
    };
    // 손의 점(cm) → 필름 그림 위의 점(px)
    const pt = (xc: number, yc: number): [number, number] => {
      const xh = HAND_X + xc * SC;
      const yh = WRIST_Y + yc * SC;
      const xf = SRC_P.x + (xh - SRC_P.x) * SHADOW_S;
      const yf = SRC_P.y + (yh - SRC_P.y) * SHADOW_S;
      return [(xf - (FILM_X - FILM_W / 2)) * fpx, (FILM_Y + FILM_H / 2 - yf) * fpx];
    };
    gg.setTransform(1, 0, 0, 1, 0, 0);
    gg.filter = 'none';
    gg.fillStyle = lum(1);
    gg.fillRect(0, 0, fcv.width, fcv.height);
    gg.lineCap = 'round';
    gg.lineJoin = 'round';
    gg.filter = 'blur(2.5px)';
    const stroke = (s: Seg, add: number, color: string): void => {
      gg.strokeStyle = color;
      gg.lineWidth = (s.r + add) * 2 * SC * fpx * SHADOW_S;
      const A = pt(s.a[0], s.a[1]);
      const B = pt(s.b[0], s.b[1]);
      gg.beginPath();
      gg.moveTo(A[0], A[1]);
      gg.lineTo(B[0], B[1]);
      gg.stroke();
    };
    const soft = lum(0.35);
    for (const s of bones) stroke(s, s.a[1] > 9 ? 0.55 : 0.7, soft);
    gg.fillStyle = soft;
    gg.beginPath();
    const pp = [
      [-4.2, 0.2],
      [4.8, 0.2],
      [5.0, 9.0],
      [-3.0, 9.4]
    ] as const;
    pp.forEach(([x, y], i) => {
      const P2 = pt(x, y);
      if (i === 0) gg.moveTo(P2[0], P2[1]);
      else gg.lineTo(P2[0], P2[1]);
    });
    gg.closePath();
    gg.fill();
    const boneC = lum(0.12);
    for (const s of bones) stroke(s, 0, boneC);
    gg.filter = 'none';
    // 안내 글(필름 맨 위 — 아래쪽은 손 받침 막대에 가려진다)
    gg.fillStyle = 'rgba(10,14,20,0.82)';
    gg.beginPath();
    gg.roundRect(10, 10, fcv.width - 20, 40, 10);
    gg.fill();
    gg.fillStyle = '#e8eef4';
    gg.font = `700 22px ${FONT}`;
    gg.textBaseline = 'middle';
    gg.textAlign = 'center';
    gg.fillText(T.xray.label, fcv.width / 2, 30);
    ftex.needsUpdate = true;
    beamM.opacity = (0.05 + 0.2 * xrayI) * beamK;
  };
  paintFilm();

  // ══ ② 초음파 ══
  const blockMat = new THREE.MeshStandardMaterial({ color: 0xf0bfa0, transparent: true, opacity: c.bright ? 0.38 : 0.26, roughness: 0.3, depthWrite: false });
  const block = new THREE.Mesh(new THREE.BoxGeometry(1.1, BLOCK_H, 0.7), blockMat);
  block.position.set(BLOCK_X, BLOCK_TOP - BLOCK_H / 2, 0);
  block.renderOrder = 2;
  g.add(block);
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.1, BLOCK_H, 0.7)), new THREE.LineBasicMaterial({ color: c.bright ? 0x7a5a48 : 0xf5d2bc, transparent: true, opacity: 0.8 }));
  edges.position.copy(block.position);
  g.add(edges);
  add(new THREE.BoxGeometry(1.2, 0.05, 0.8), dark, BLOCK_X, BLOCK_TOP - BLOCK_H - 0.025, 0);
  // 깊이 자
  const rcv = document.createElement('canvas');
  rcv.width = 128;
  rcv.height = 512;
  {
    const rg = rcv.getContext('2d')!;
    rg.fillStyle = 'rgba(10,14,20,0.88)';
    rg.beginPath();
    rg.roundRect(0, 0, 128, 512, 14);
    rg.fill();
    rg.fillStyle = '#ffffff';
    rg.strokeStyle = '#9ff5e6';
    rg.font = `800 30px ${FONT}`;
    rg.textBaseline = 'middle';
    rg.textAlign = 'left';
    rg.lineWidth = 3;
    for (let cm = 0; cm <= 12; cm += 2) {
      const y = 20 + (cm / 12) * 472;
      rg.beginPath();
      rg.moveTo(8, y);
      rg.lineTo(40, y);
      rg.stroke();
      rg.fillText(cm === 0 ? '0' : String(cm), 50, y);
    }
    rg.font = `700 22px ${FONT}`;
    rg.fillText('cm', 50, 498);
  }
  const rtex = new THREE.CanvasTexture(rcv);
  rtex.colorSpace = THREE.SRGBColorSpace;
  const ruler = new THREE.Mesh(new THREE.PlaneGeometry(0.18, BLOCK_H * 1.0), new THREE.MeshBasicMaterial({ map: rtex, transparent: true, toneMapped: false }));
  ruler.position.set(BLOCK_X - 0.7, BLOCK_TOP - BLOCK_H / 2 - 0.0, 0.36);
  ruler.renderOrder = 3;
  g.add(ruler);
  // 숨은 물체
  const tgtMat = new THREE.MeshStandardMaterial({ color: 0xe08a1f, emissive: 0xff9a2a, emissiveIntensity: 0.8, roughness: 0.3 });
  const tgt = new THREE.Mesh(new THREE.SphereGeometry(0.085, 22, 16), tgtMat);
  g.add(tgt);
  // 탐촉자(손잡이 + 머리) + 줄
  const probe = new THREE.Group();
  probe.position.set(BLOCK_X, BLOCK_TOP, 0.0);
  g.add(probe);
  add(new THREE.BoxGeometry(0.34, 0.05, 0.14), dark, 0, 0.025, 0, probe);
  add(new THREE.BoxGeometry(0.3, 0.012, 0.11), P.get('se:probeFace', () => emissive(0x8ff0e4, 1.2)), 0, 0.0, 0, probe);
  const handle = add(new THREE.CapsuleGeometry(0.06, 0.34, 4, 12), steel, 0, 0.28, 0.02, probe);
  handle.rotation.x = -0.15;
  const ledM = P.get('se:led', () => new THREE.MeshStandardMaterial({ color: 0x113a36, emissive: 0x39e0d0, emissiveIntensity: 0.2 }));
  const led = add(new THREE.SphereGeometry(0.018, 10, 8), ledM, 0, 0.36, 0.085, probe);
  void led;
  const cable = new THREE.CatmullRomCurve3([new THREE.Vector3(BLOCK_X, BLOCK_TOP + 0.55, 0.02), new THREE.Vector3(BLOCK_X + 0.3, BLOCK_TOP + 0.72, 0.12), new THREE.Vector3(BLOCK_X + 0.78, BLOCK_TOP + 0.25, 0.1), new THREE.Vector3(BLOCK_X + 0.86, 0.5, -0.1), new THREE.Vector3(BLOCK_X + 0.7, 0.12, -0.4)]);
  add(new THREE.TubeGeometry(cable, 30, 0.014, 6, false), dark, 0, 0, 0);
  // 눈금 화면(뒤쪽 위)
  const scv = document.createElement('canvas');
  scv.width = 640;
  scv.height = 360;
  const stex = new THREE.CanvasTexture(scv);
  stex.colorSpace = THREE.SRGBColorSpace;
  const SCW = 1.05;
  const SCH = (SCW * 360) / 640;
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(SCW, SCH), new THREE.MeshBasicMaterial({ map: stex, toneMapped: false }));
  const SCR_Y = 1.62;
  scr.position.set(BLOCK_X, SCR_Y, -0.5);
  g.add(scr);
  add(new THREE.BoxGeometry(SCW + 0.1, SCH + 0.1, 0.05), dark, BLOCK_X, SCR_Y, -0.54);
  add(new THREE.BoxGeometry(0.1, SCR_Y - SCH / 2, 0.1), dark, BLOCK_X, (SCR_Y - SCH / 2) / 2, -0.56);
  add(new THREE.BoxGeometry(0.6, 0.06, 0.4), dark, BLOCK_X, 0.03, -0.54);
  // 펄스(얇은 원판 두 개: 가는 소리 / 돌아오는 소리)
  const pulseM = new THREE.MeshBasicMaterial({ color: c.bright ? 0x0d9488 : 0x7ff5e0, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide, blending: c.bright ? THREE.NormalBlending : THREE.AdditiveBlending });
  const pulse = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.012, 36, 1, true), pulseM);
  pulse.visible = false;
  pulse.renderOrder = 3;
  g.add(pulse);
  const pulseM2 = new THREE.MeshBasicMaterial({ color: c.bright ? 0xd97706 : 0xffc27a, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide, blending: c.bright ? THREE.NormalBlending : THREE.AdditiveBlending });
  void pulseM2;

  let depthCm = DEPTH_DEFAULT;
  const echoUs = (cm: number): number => Math.round(((2 * (cm / 100)) / SOUND) * 1e6);
  const tgtY = (cm: number): number => BLOCK_TOP - cm * CM_M;
  tgt.position.set(BLOCK_X + 0.05, tgtY(depthCm), 0);

  // 눈금 화면 그리기(커서 f = 0~1: 지금까지 그린 시간)
  const paintScope = (f: number, ping: boolean): void => {
    const sg = scv.getContext('2d')!;
    sg.fillStyle = '#071014';
    sg.fillRect(0, 0, 640, 360);
    sg.strokeStyle = 'rgba(127,245,224,0.22)';
    sg.lineWidth = 1;
    for (let i = 0; i <= 8; i++) {
      sg.beginPath();
      sg.moveTo(40 + i * 70, 40);
      sg.lineTo(40 + i * 70, 290);
      sg.stroke();
    }
    for (let j = 0; j <= 4; j++) {
      sg.beginPath();
      sg.moveTo(40, 40 + j * 62.5);
      sg.lineTo(600, 40 + j * 62.5);
      sg.stroke();
    }
    sg.fillStyle = '#9ff5e6';
    sg.font = `700 22px ${FONT}`;
    sg.textAlign = 'center';
    sg.textBaseline = 'top';
    for (let i = 0; i <= 8; i += 2) sg.fillText(String(Math.round((AXIS_US / 8) * i)), 40 + i * 70, 298);
    sg.textAlign = 'left';
    sg.font = `800 24px ${FONT}`;
    sg.fillStyle = '#ffffff';
    sg.fillText(T.echo.scope, 40, 8);
    sg.textAlign = 'right';
    sg.font = `600 20px ${FONT}`;
    sg.fillStyle = '#9ff5e6';
    sg.fillText('마이크로초', 600, 328);
    // 선: 바닥선 + 보낸 소리(왼쪽 끝 첫 번째 뾰족) + 돌아온 소리(깊이에 따라)
    const base = 270;
    const us = echoUs(depthCm);
    const ex = 40 + (us / AXIS_US) * 560;
    sg.strokeStyle = '#7ff5e0';
    sg.lineWidth = 3;
    sg.shadowColor = '#14b8a6';
    sg.shadowBlur = 8;
    sg.beginPath();
    const x1 = 40 + f * 560;
    sg.moveTo(40, base);
    const spike = (x: number, h: number): void => {
      sg.lineTo(x - 6, base);
      sg.lineTo(x, base - h);
      sg.lineTo(x + 6, base);
    };
    if (x1 >= 46) spike(46, 170);
    if (x1 >= ex) spike(ex, 120);
    sg.lineTo(Math.max(40, x1), base);
    sg.stroke();
    sg.shadowBlur = 0;
    // 커서
    sg.strokeStyle = 'rgba(255,255,255,0.7)';
    sg.lineWidth = 2;
    sg.beginPath();
    sg.moveTo(x1, 40);
    sg.lineTo(x1, 290);
    sg.stroke();
    if (f > 0.99 || (x1 >= ex && ping)) {
      sg.fillStyle = '#ffb347';
      sg.font = `800 26px ${FONT}`;
      sg.textAlign = 'center';
      sg.fillText(`${us}`, Math.min(560, ex), 40 + 6);
    }
    stex.needsUpdate = true;
  };
  paintScope(0, false);

  addTags(
    c,
    g,
    [
      { text: T.labels.src, pos: [HAND_X + 0.6, 2.62, 1.0] },
      { text: T.labels.hand, pos: [HAND_X - 0.55, 1.78, 0.2], color: 0xffb347 },
      { text: T.labels.film, pos: [HAND_X + 0.75, 2.05, FILM_Z + 0.03] },
      { text: T.labels.probe, pos: [BLOCK_X + 0.5, BLOCK_TOP + 0.4, 0.3] },
      { text: T.labels.body, pos: [BLOCK_X + 0.05, 0.03, 0.62], pitch: 1.1 },
      { text: T.labels.target, pos: [BLOCK_X + 0.75, 0.5, 0.3], color: 0xffb347 },
      { text: TEXT.simple, pos: [-0.2, 0.03, 0.85], pitch: 1.1, color: 0xb5532f }
    ],
    0.07
  );
  hoist(c, g, [tgt, pulse]);

  let mode: 0 | 1 = 0;
  let cyc = 0;
  const CYC = 3.8;
  const V = 0.5; // 소리 보이는 속도(m/s, 느린 화면)
  const axisSec = (2 * ((AXIS_US * 1e-6 * SOUND) / 2) * (CM_M / 0.01)) / V;
  let lastScope = -1;
  const model: SeeModel = {
    group: g,
    setXray(i: number): void {
      xrayI = clamp01(i);
      paintFilm();
    },
    setDepth(cm: number): void {
      depthCm = cm;
      tgt.position.y = tgtY(cm);
    },
    depth: () => depthCm,
    xray: () => xrayI,
    setMode(m: 0 | 1): void {
      mode = m;
    },
    echoUs,
    update(dt: number, t: number): void {
      void t;
      cyc = (cyc + dt) % CYC;
      // 엑스선 발생기 빛 깜박임은 빔 세기로
      beamM.opacity = (0.05 + 0.2 * xrayI) * beamK * (0.9 + 0.1 * Math.sin(t * 6));
      // 펄스: 아래로(보라/청록) → 목표 → 위로
      const dd = depthCm * CM_M;
      const tDown = dd / V;
      let ping = false;
      if (cyc < tDown) {
        pulse.visible = true;
        pulse.position.set(BLOCK_X, BLOCK_TOP - cyc * V, 0);
        pulse.scale.set(0.9 + cyc * 0.2, 1, 0.9 + cyc * 0.2);
        pulseM.opacity = 0.55 * (mode === 1 ? 1 : 0.6);
      } else if (cyc < 2 * tDown) {
        pulse.visible = true;
        const k = cyc - tDown;
        pulse.position.set(BLOCK_X, BLOCK_TOP - dd + k * V, 0);
        pulse.scale.set(1.0 + k * 0.1, 1, 1.0 + k * 0.1);
        pulseM.opacity = 0.4;
        ping = true;
      } else pulse.visible = false;
      // 부딪힌 순간 물체가 반짝, 돌아오면 탐촉자 표시등
      const hit = cyc >= tDown && cyc < tDown + 0.35 ? 1 - (cyc - tDown) / 0.35 : 0;
      tgtMat.emissiveIntensity = 0.6 + 2.6 * hit;
      ledM.emissiveIntensity = cyc >= 2 * tDown && cyc < 2 * tDown + 0.3 ? 3 : 0.2;
      // 눈금 화면(약 20번/초)
      const f = clamp01(cyc / axisSec);
      const key = Math.round(f * 160) + depthCm * 1000;
      if (key !== lastScope) {
        lastScope = key;
        paintScope(f, ping);
      }
    }
  };
  model.update(0, 0);
  return model;
}

/** 체험: 엑스선 / 초음파 */
export class SeeExperience implements Experience {
  private x!: ExperienceCtx;
  constructor(
    private m: SeeModel,
    private views: { xray: { pos: [number, number, number]; target: [number, number, number] }; echo: { pos: [number, number, number]; target: [number, number, number] } }
  ) {}
  enter(x: ExperienceCtx): void {
    this.x = x;
    this.build(0);
  }
  private build(mode: 0 | 1): void {
    const p = this.x.panel;
    p.clear();
    p.title(T.title, T.kicker);
    p.choices(T.modes, (i) => this.build(i as 0 | 1), mode);
    this.m.setMode(mode);
    if (mode === 0) {
      p.text(T.xray.intro);
      const note = p.text(T.xray.mid, 'is-note');
      const msg = (v: number): string => (v < 0.2 ? T.xray.low : v > 0.8 ? T.xray.high : T.xray.mid);
      p.slider({
        label: T.xray.slider,
        min: 0.05,
        max: 1,
        step: 0.05,
        value: this.m.xray(),
        ends: T.xray.ends,
        format: (v) => `${Math.round(v * 100)}%`,
        onInput: (v) => {
          this.m.setXray(v);
          note.innerHTML = '';
          const e = document.createElement('p');
          e.textContent = msg(v);
          note.appendChild(e);
        }
      });
      note.innerHTML = '';
      {
        const e = document.createElement('p');
        e.textContent = msg(this.m.xray());
        note.appendChild(e);
      }
      p.text([T.xray.know, TEXT.simple], 'is-note');
      this.x.focus(fitView(this.views.xray), 1.1);
    } else {
      p.text(T.echo.intro);
      const me = p.meter(T.echo.meter);
      const upd = (cm: number): void => {
        const us = this.m.echoUs(cm);
        me.set(us / AXIS_US, T.echo.us(us));
      };
      p.slider({
        label: T.echo.slider,
        min: 2,
        max: 10,
        step: 1,
        value: this.m.depth(),
        ends: T.echo.ends,
        format: T.echo.depth,
        onInput: (v) => {
          this.m.setDepth(v);
          upd(v);
          sfx('blip');
        }
      });
      upd(this.m.depth());
      p.text([T.echo.note], 'is-note');
      p.text([T.echo.model, TEXT.simple], 'is-note');
      this.x.focus(fitView(this.views.echo), 1.1);
    }
    this.x.setOrbitLimits(2.5, 10);
  }
  update(): void {}
  exit(): void {
    this.m.setXray(XRAY_DEFAULT);
    this.m.setDepth(DEPTH_DEFAULT);
    this.m.setMode(0);
  }
}
