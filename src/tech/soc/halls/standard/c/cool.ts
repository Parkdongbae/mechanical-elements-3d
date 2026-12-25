// standard-cool 「전기 없이 시원하게, 걸러서 마시게」 — 네모 받침 위에 단면 모형 둘을 나란히 둔다(앞쪽 반을 잘라 낸 꼴).
//   왼쪽 항아리 냉장고: 바깥/안쪽 항아리(LatheGeometry 반 단면 + 잘린 면), 둘 사이 모래, 모래 속 물(붓기로 차오름), 증발하는 물방울,
//     빠져나가는 열 화살표(쉬움), 안쪽 항아리 속 온도 막대(체험용 눈금), 채소·과일, 마른 날 해 / 비 오는 날 구름과 비.
//     물이 있고 마른 날이면 증발이 열을 빼앗아 막대가 내려가고, 비 오는 날은 거의 그대로, 물이 없으면 그대로다.
//   오른쪽 걸러 마시는 빨대: 흙탕물 컵, 빨대 단면 속 거름 층 셋, 알갱이(InstancedMesh). 「빨기」를 누르면 알갱이가 올라가다
//     구멍보다 큰 것은 층 아래에 걸리고, 작은 것은 층을 지나 입구로 나간다.
// 글은 data.ts 의 COOL(판정 6·20·21). 사람 모습은 두지 않는다.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ExperienceCtx } from '../../../../../musk/types';
import { FONT } from '../../../../../musk/kit/text';
import { noteEl } from '../../../../shared/note';
import {
  type Ctx,
  type Part,
  TagBag,
  Board,
  Exp,
  Marker,
  Timeline,
  C_COLOR,
  frame,
  world,
  hangPhotos,
  addStation,
  standPos,
  stationHook,
  infoInto,
  tabRow,
  resultLine,
  row,
  el,
  box,
  cyl,
  collapseKeep,
  rigid,
  ease,
  clamp01,
  lerp,
  rng,
  focusFit,
  canvasTex
} from '../common';
import { COOL, STATIONS, UI, TAILS } from '../data';
import type { Slot } from '../zone';

const L = COOL.labels;
const TP = COOL.exp.pot;
const TS = COOL.exp.straw;

/** 항아리 가운데 x · 빨대 가운데 x (모형 좌표, 받침 윗면 가운데가 원점) */
const PX = -0.4;
const SX = 0.42;
/** 바깥 항아리 바깥 면 [반지름, 높이] · 두께 */
const OO: [number, number][] = [
  [0.15, 0],
  [0.22, 0.05],
  [0.28, 0.15],
  [0.28, 0.27],
  [0.245, 0.37],
  [0.24, 0.4],
  [0.25, 0.42]
];
const T1 = 0.022;
/** 안쪽 항아리 바깥 면 · 두께 */
const IO: [number, number][] = [
  [0.1, 0.07],
  [0.16, 0.12],
  [0.185, 0.22],
  [0.18, 0.32],
  [0.165, 0.4],
  [0.17, 0.44]
];
const T2 = 0.016;
/** 모래 윗면 높이 */
const YS = 0.39;
/** 거름 층 구멍 크기(체험용 숫자) · 알갱이 크기 범위 */
const HOLE = 5;
const SIZES = { min: 2, max: 8, step: 2 };
/** 거름 층 높이 [아래, 위] */
const LAYERS: [number, number][] = [
  [0.3, 0.33],
  [0.34, 0.37],
  [0.38, 0.41]
];
const LAY0 = LAYERS[0]![0];
const LAY1 = LAYERS[2]![1];
/** 알갱이 수 · 빨려 올라가는 수 */
const NP = 26;
const NS = 14;
const SUCK = 4.2;

const rAt = (pts: [number, number][], y: number): number => {
  if (y <= pts[0]![1]) return pts[0]![0];
  for (let i = 1; i < pts.length; i++) {
    const [r1, y1] = pts[i]!;
    const [r0, y0] = pts[i - 1]!;
    if (y <= y1) return lerp(r0, r1, (y - y0) / (y1 - y0 || 1));
  }
  return pts[pts.length - 1]![0];
};
const outerIn = (y: number): number => rAt(OO, y) - T1;
const innerOut = (y: number): number => rAt(IO, y);
/** 알갱이 크기(체험용 1~9) → 그림 반지름(m) */
const pr = (size: number): number => 0.0013 * size + 0.0004;

/** 벽(두께 있는 단면) 닫힌 꼴: 바깥 면을 따라 올라가 안쪽 면을 따라 내려온다 */
function wallPoly(out: [number, number][], t: number): [number, number][] {
  const inner = out.map(([r, y]) => [Math.max(0, r - t), Math.max(y, out[0]![1] + t)] as [number, number]).reverse();
  return [[0, out[0]![1]], ...out, ...inner, [0, out[0]![1] + t]];
}
/** 모래(또는 젖은 모래) 닫힌 꼴 — 윗면 높이 top */
function sandPoly(top: number): [number, number][] {
  const out: [number, number][] = [[0, T1]];
  const n = 14;
  for (let k = 0; k <= n; k++) {
    const y = lerp(T1, top, k / n);
    out.push([outerIn(y), y]);
  }
  if (top > 0.07) {
    for (let k = n; k >= 0; k--) {
      const y = lerp(0.07, top, k / n);
      out.push([innerOut(y), y]);
    }
    out.push([0, 0.07]);
  } else out.push([0, top]);
  return out;
}
/** 닫힌 꼴의 뒤쪽 반 회전체(잘린 면은 앞 +z) */
function halfLathe(poly: [number, number][], seg = 24): THREE.LatheGeometry {
  const pts = [...poly, poly[0]!].map(([r, y]) => new THREE.Vector2(Math.max(r, 0.0001), y));
  return new THREE.LatheGeometry(pts, seg, Math.PI / 2, Math.PI);
}
/** 잘린 면(오른쪽·왼쪽 두 쪽) — z = 0 평면, 앞 +z */
function cutFace(poly: [number, number][], z = 0): THREE.BufferGeometry {
  const mk = (sx: number): THREE.ShapeGeometry => {
    const sh = new THREE.Shape(poly.map(([r, y]) => new THREE.Vector2(r * sx, y)));
    return new THREE.ShapeGeometry(sh);
  };
  const g = mergeGeometries([mk(1), mk(-1)], false)!;
  g.translate(0, 0, z);
  return g;
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const f = frame(c, s, tags, COOL.title, COOL.part, 1.12);
  const g = f.g;
  const M = c.M;
  const P = c.P;
  const dbl = (name: string, color: number, rough = 0.85): THREE.MeshStandardMaterial =>
    P.get(`sc:cool:${name}`, () => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0, side: THREE.DoubleSide }));
  const flat = (name: string, color: number, rough = 0.85): THREE.MeshStandardMaterial => P.get(`sc:cool:${name}`, () => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0 }));
  const mOuter = dbl('outer', 0xb5653a);
  const mInner = dbl('inner', 0xd59a64);
  const mSand = dbl('sand', 0xc9a465, 0.95);
  const mOuterCut = flat('outerCut', 0x7e3f20);
  const mInnerCut = flat('innerCut', 0xa8693a);
  const mSandCut = flat('sandCut', 0xc79f5e, 0.95);
  const mWet = P.get('sc:cool:wet', () => new THREE.MeshStandardMaterial({ color: 0x6d6450, roughness: 0.35, metalness: 0.05, emissive: 0x10304a, emissiveIntensity: c.bright ? 0.25 : 0.5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));

  // ───────── 항아리 냉장고(왼쪽) ─────────
  const pot = new THREE.Group();
  pot.position.set(PX, 0, 0);
  g.add(pot);
  const outerPoly = wallPoly(OO, T1);
  const innerPoly = wallPoly(IO, T2);
  const sPoly = sandPoly(YS);
  pot.add(new THREE.Mesh(halfLathe(outerPoly), mOuter), new THREE.Mesh(cutFace(outerPoly), mOuterCut));
  pot.add(new THREE.Mesh(halfLathe(innerPoly), mInner), new THREE.Mesh(cutFace(innerPoly), mInnerCut));
  pot.add(new THREE.Mesh(halfLathe(sPoly), mSand), new THREE.Mesh(cutFace(sPoly), mSandCut));
  // 안쪽 온도 막대(안쪽 항아리 속에 세움): 흰 바탕 띠 + 눈금 + 붉은 알
  const TX = 0.08;
  const TZ = -0.05;
  pot.add(box(M.white, [0.032, 0.3, 0.006], [TX, 0.25, TZ - 0.006]));
  for (let k = 0; k < 7; k++) pot.add(box(M.black, [k % 3 === 0 ? 0.014 : 0.009, 0.0025, 0.004], [TX + 0.008, 0.13 + k * 0.04, TZ - 0.002]));
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.016, 14, 10), M.red);
  bulb.position.set(TX, 0.1, TZ);
  pot.add(bulb);
  const fillGeo = new THREE.CylinderGeometry(0.007, 0.007, 1, 10);
  fillGeo.translate(0, 0.5, 0);
  const thermo = new THREE.Mesh(fillGeo, M.red);
  thermo.position.set(TX, 0.105, TZ);
  pot.add(thermo);
  // 젖은 모래(잘린 면) — 물 높이에 따라 다시 만든다
  const wet = new THREE.Mesh(new THREE.BufferGeometry(), mWet);
  wet.visible = false;
  pot.add(wet);
  // 채소·과일
  const veg = new THREE.Group();
  const tomato = new THREE.Mesh(new THREE.SphereGeometry(0.038, 14, 10), M.red);
  tomato.position.set(-0.07, 0.125, -0.07);
  const carrot = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.12, 10), M.orange);
  carrot.rotation.z = Math.PI / 2 - 0.3;
  carrot.position.set(-0.0, 0.11, -0.03);
  const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.034, 12, 8), M.grass);
  leaf.scale.set(1, 0.8, 1.1);
  leaf.position.set(-0.1, 0.12, -0.0 - 0.035);
  veg.add(tomato, carrot, leaf);
  pot.add(veg);
  rigid([veg]);
  veg.visible = false;
  // 증발하는 물방울(위로 오르는 작은 화살촉)
  const ND = 16;
  const dropGeo = new THREE.ConeGeometry(0.017, 0.048, 8);
  const drops = new THREE.InstancedMesh(dropGeo, P.get('sc:cool:vapor', () => new THREE.MeshStandardMaterial({ color: 0x9fd4ff, roughness: 0.2, metalness: 0, emissive: 0x2a6aa8, emissiveIntensity: c.bright ? 0.35 : 0.8 })), ND);
  drops.frustumCulled = false;
  pot.add(drops);
  const dropSeed = rng(7);
  const dropP = Array.from({ length: ND }, () => ({ phi: Math.PI / 2 + dropSeed() * Math.PI, y0: 0.08 + dropSeed() * 0.3, ph: dropSeed() }));
  // 빠져나가는 열 화살표(안쪽 → 둘레의 젖은 모래)
  const arrows: THREE.BufferGeometry[] = [];
  for (const sx of [-1, 1]) {
    for (const y of [0.17, 0.29]) {
      const sh = new THREE.CylinderGeometry(0.009, 0.009, 0.15, 8);
      sh.rotateZ(Math.PI / 2);
      sh.translate(sx * 0.115, y, 0.012);
      const tip = new THREE.ConeGeometry(0.022, 0.045, 10);
      tip.rotateZ(-sx * (Math.PI / 2));
      tip.translate(sx * 0.212, y, 0.012);
      arrows.push(sh, tip);
    }
  }
  const heatMat = new THREE.MeshBasicMaterial({ color: 0xff7a2a, transparent: true, opacity: 0.9, toneMapped: false });
  const heat = new THREE.Mesh(mergeGeometries(arrows, false)!, heatMat);
  heat.renderOrder = 4;
  heat.visible = false;
  pot.add(heat);
  // 물 붓는 그릇과 물줄기(붓는 동안만)
  const jug = new THREE.Group();
  jug.position.set(0.0, 0.0, -0.2);
  const jcup = cyl(M.steel, 0.05, 0.09, [0.07, 0.75, 0], 'y', 16);
  jcup.rotation.z = 1.0;
  const jsp = cyl(M.steel, 0.012, 0.05, [0.025, 0.725, 0], 'y', 8);
  jsp.rotation.z = 1.3;
  const stream = cyl(flat('stream', 0x7cc0f0, 0.2), 0.008, 0.3, [0.0, 0.56, 0], 'y', 8);
  jug.add(jcup, jsp, stream);
  pot.add(jug);
  rigid([jug]);
  jug.visible = false;
  // 날씨: 마른 날 해, 비 오는 날 구름과 빗줄기
  const sun = new THREE.Mesh(new THREE.SphereGeometry(0.05, 18, 12), new THREE.MeshBasicMaterial({ color: 0xffc93a, toneMapped: false }));
  sun.position.set(-0.24, 0.82, -0.22);
  pot.add(sun);
  const cloud = new THREE.Group();
  for (const [x, y, r] of [
    [-0.14, 0.84, 0.06],
    [-0.06, 0.87, 0.075],
    [0.04, 0.85, 0.065],
    [0.11, 0.83, 0.05]
  ] as const) {
    const sp = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), M.gray);
    sp.position.set(x, y, -0.2);
    cloud.add(sp);
  }
  pot.add(cloud);
  rigid([cloud]);
  const rainPts: number[] = [];
  const rr = rng(11);
  for (let k = 0; k < 26; k++) {
    const x = -0.22 + rr() * 0.42;
    const z = -0.3 + rr() * 0.28;
    const y = 0.42 + rr() * 0.36;
    rainPts.push(x, y, z, x, y - 0.05, z, x, y + 0.36, z, x, y + 0.31, z);
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.Float32BufferAttribute(rainPts, 3));
  const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: 0x6aa8e0, transparent: true, opacity: 0.85 }));
  rain.frustumCulled = false;
  pot.add(rain);
  cloud.visible = rain.visible = false;
  collapseKeep(pot, [thermo, wet, veg, drops, heat, jug, sun, cloud, rain]);

  // ───────── 걸러 마시는 빨대(오른쪽) ─────────
  const st = new THREE.Group();
  st.position.set(SX, 0, 0);
  g.add(st);
  const cupPoly: [number, number][] = [
    [0, 0],
    [0.12, 0],
    [0.15, 0.2],
    [0.142, 0.2],
    [0.112, 0.008],
    [0, 0.008]
  ];
  const mCup = P.get('sc:cool:cup', () => new THREE.MeshStandardMaterial({ color: 0xe6f1f6, roughness: 0.15, metalness: 0, transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false }));
  st.add(new THREE.Mesh(halfLathe(cupPoly, 28), mCup), new THREE.Mesh(cutFace(cupPoly), M.plastic));
  const mudPoly: [number, number][] = [
    [0, 0.008],
    [0.112, 0.008],
    [0.137, 0.17],
    [0, 0.17]
  ];
  const mMud = dbl('mud', 0x8a6a3e, 0.5);
  st.add(new THREE.Mesh(halfLathe(mudPoly, 28), mMud), new THREE.Mesh(cutFace(mudPoly, -0.001), flat('mudCut', 0x9a7848, 0.6)));
  const tubePoly: [number, number][] = [
    [0.045, 0.03],
    [0.055, 0.03],
    [0.055, 0.63],
    [0.034, 0.63],
    [0.034, 0.72],
    [0.026, 0.72],
    [0.026, 0.62],
    [0.045, 0.62]
  ];
  st.add(new THREE.Mesh(halfLathe(tubePoly, 20), dbl('tube', 0x3f78c8, 0.4)), new THREE.Mesh(cutFace(tubePoly), flat('tubeCut', 0x23508f, 0.5)));
  // 거름 층 셋(반 원기둥 + 구멍 무늬 잘린 면)
  const layMats = [M.paper, M.white, M.gray];
  LAYERS.forEach(([a, b], i) => {
    const lg = new THREE.CylinderGeometry(0.045, 0.045, b - a, 18, 1, false, Math.PI / 2, Math.PI);
    lg.translate(0, (a + b) / 2, 0);
    st.add(new THREE.Mesh(lg, layMats[i]!));
  });
  const layTex = canvasTex(360, 440, (gg) => drawLayers(gg));
  const layFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.09, LAY1 - LAY0),
    P.get('sc:cool:layFace', () => new THREE.MeshStandardMaterial({ map: layTex, roughness: 0.8, metalness: 0, alphaTest: 0.5, transparent: false }))
  );
  layFace.position.set(0, (LAY0 + LAY1) / 2, 0.001);
  st.add(layFace);
  // 빨대 속 흙탕물 기둥(층 아래)과 맑은 물 기둥(층 위)
  const mudColGeo = new THREE.PlaneGeometry(0.09, 1);
  mudColGeo.translate(0, 0.5, 0);
  const mudCol = new THREE.Mesh(mudColGeo, flat('mudCut', 0x9a7848, 0.6));
  mudCol.position.set(0, 0.03, 0.0005);
  mudCol.scale.y = 0.0001;
  const clearGeo = new THREE.CylinderGeometry(0.044, 0.044, 1, 16, 1, false, Math.PI / 2, Math.PI);
  clearGeo.translate(0, 0.5, 0);
  const clearCol = new THREE.Mesh(clearGeo, P.get('sc:cool:clear', () => new THREE.MeshStandardMaterial({ color: 0xa9dcff, roughness: 0.1, metalness: 0, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false })));
  clearCol.position.set(0, LAY1, 0);
  clearCol.scale.y = 0.0001;
  st.add(mudCol, clearCol);
  // 알갱이
  const parts = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), flat('grain', 0x4a3420, 0.7), NP);
  parts.frustumCulled = false;
  st.add(parts);
  const pSeed = rng(23);
  const rest = Array.from({ length: NP }, () => {
    const y = 0.025 + pSeed() * 0.13;
    const half = lerp(0.112, 0.137, (y - 0.008) / 0.162) - 0.015;
    return new THREE.Vector3((pSeed() * 2 - 1) * half, y, 0.004);
  });
  // 쉬움: 알갱이·구멍 크기 판
  const sizeBoard = new Board(512, 200, 0.4, 0.156, () => {});
  sizeBoard.mesh.position.set(0, 0.07, 0.36);
  sizeBoard.mesh.rotation.x = -0.9;
  st.add(sizeBoard.mesh);
  collapseKeep(st, [layFace, mudCol, clearCol, parts, sizeBoard.mesh]);
  collapseKeep(g, [pot, st]);

  const marker = new Marker(0.05);

  // ── 부품 이름표(작은 글씨 판 하나) ──
  const small = new TagBag(0.065);
  const at = (x: number, y: number, z = 0.06): [number, number, number] => world(f, [x, y, z]);
  const LX = PX - 0.56;
  small.add(L.water, at(LX, 0.06), { yaw: s.yaw, color: C_COLOR });
  small.add(L.outer, at(LX, 0.18), { yaw: s.yaw, color: C_COLOR });
  small.add(L.sand, at(LX, 0.3), { yaw: s.yaw, color: C_COLOR });
  small.add(L.heat, at(LX, 0.42), { yaw: s.yaw, color: C_COLOR });
  small.add(L.vapor, at(LX, 0.54), { yaw: s.yaw, color: C_COLOR });
  small.add(L.inner, at(PX, 0.53), { yaw: s.yaw, color: C_COLOR });
  small.add(L.veg, at(PX - 0.04, 0.65), { yaw: s.yaw, color: C_COLOR });
  small.add(L.temp, at(0.08, 0.3), { yaw: s.yaw, color: C_COLOR });
  small.add(L.cup, at(SX + 0.43, 0.1), { yaw: s.yaw, color: C_COLOR });
  small.add(L.layers, at(SX + 0.36, 0.36), { yaw: s.yaw, color: C_COLOR });
  small.add(L.mouth, at(SX, 0.82), { yaw: s.yaw, color: C_COLOR });
  small.flush(c.kit.root, 'sc:cool:tags');

  hangPhotos(c, s, { y: 2.3 });

  // ───────── 상태 ─────────
  const tl = new Timeline();
  let easy = true;
  let demo = false;
  let tab = 0;
  let fast = 1;
  // 항아리
  let waterOn = false;
  let water = 0;
  let rainy = false;
  let vegIn = false;
  let vegDrop = 0;
  let pour = 0;
  let temp = 1;
  let judged = '';
  let wetLevel = -1;
  // 빨대
  let size = 6;
  let suckT = -1;
  let strawDone = '';
  let xc: ExperienceCtx | null = null;
  type UiRefs = {
    tabs: ReturnType<typeof tabRow>;
    secs: HTMLElement[];
    help: HTMLElement;
    potRes: ReturnType<typeof resultLine>;
    strawRes: ReturnType<typeof resultLine>;
    meter: { set(k: number, text?: string): void };
    weather: { set(i: number): void };
    slider: { set(v: number): void };
    sizeOut: HTMLElement;
    holeLine: HTMLElement;
    vegBtn: HTMLButtonElement;
  };
  let ui: UiRefs | null = null;

  const evap = (): number => water * (rainy ? 0.07 : 1);
  const target = (): number => 1 - 0.62 * evap();
  const settled = (): boolean => (!waterOn || water > 0.98) && Math.abs(temp - target()) < 0.03;

  const paintSize = (): void => {
    sizeBoard.mesh.visible = easy;
    sizeBoard.setDraw((gg, w, h) => drawSizes(gg, w, h, size));
    if (!ui) return;
    ui.sizeOut.textContent = easy ? `${TS.sizeLabel} ${size}` : '';
    ui.holeLine.textContent = easy ? `${TS.holeLabel} ${HOLE}` : '';
    ui.holeLine.style.display = easy ? '' : 'none';
  };
  const paintHelp = (): void => {
    if (!ui) return;
    const t = tab === 0 ? TP : TS;
    ui.help.textContent = easy ? t.easy : t.normal;
  };
  const placeRest = (): void => {
    const m = new THREE.Matrix4();
    const r = pr(size);
    for (let i = 0; i < NP; i++) {
      const p = rest[i]!;
      m.makeScale(r, r, r).setPosition(p.x, p.y, p.z);
      parts.setMatrixAt(i, m);
    }
    parts.instanceMatrix.needsUpdate = true;
  };
  // 체험을 열기 전에도 제 크기로(그대로 두면 반지름 1 m 공으로 보임)
  placeRest();

  // ── 항아리 조작 ──
  const potReset = (): void => {
    waterOn = false;
    water = 0;
    rainy = false;
    vegIn = false;
    vegDrop = 0;
    pour = 0;
    temp = 1;
    judged = '';
    marker.hide();
    ui?.weather.set(0);
    ui?.potRes.set('', '');
  };
  const doPour = (): void => {
    if (waterOn) return;
    waterOn = true;
    pour = 1.4;
    judged = '';
    marker.hide();
    if (!demo) ui?.potRes.set('', '');
  };
  const doEmpty = (): void => {
    waterOn = false;
    judged = '';
    marker.hide();
    if (!demo) ui?.potRes.set('', '');
  };
  const setRain = (r: boolean): void => {
    rainy = r;
    ui?.weather.set(r ? 1 : 0);
    judged = '';
    marker.hide();
    if (!demo && ui?.potRes.kind() !== '') ui?.potRes.set('', '');
  };
  const doVeg = (): void => {
    if (vegIn) return;
    vegIn = true;
    vegDrop = 1;
    judged = '';
  };
  /** 판정(채소가 들어 있고 온도가 자리 잡았을 때, 비 오는 날은 채소 없이도) */
  const judgePot = (): void => {
    if (!ui) return;
    const key = `${waterOn}|${rainy}|${vegIn}`;
    if (judged === key) return;
    if (vegIn && !waterOn && vegDrop <= 0) {
      judged = key;
      if (demo) return;
      ui.potRes.set('bad', TP.noWater);
      marker.at(g, [PX - 0.21, 0.2, 0.03]);
      return;
    }
    if (!waterOn || !settled() || vegDrop > 0) return;
    if (rainy) {
      judged = key;
      if (demo) {
        ui.potRes.set('info', TP.demo);
        return;
      }
      ui.potRes.set('bad', TP.rainy);
      marker.at(g, [PX + TX, 0.3, 0.03]);
      return;
    }
    if (vegIn) {
      judged = key;
      marker.hide();
      ui.potRes.set('ok', TP.ok);
      ui.tabs.done(0);
      if (demo) demo = false;
    }
  };
  const potDemo = (): void => {
    potReset();
    demo = true;
    ui?.potRes.set('info', TP.demo);
    tl.add(0.6, doPour);
    tl.add(4.0, () => setRain(true));
    tl.add(4.0, () => setRain(false));
    tl.add(0.6, doVeg);
  };

  // ── 빨대 조작 ──
  const strawReset = (): void => {
    suckT = -1;
    strawDone = '';
    mudCol.scale.y = 0.0001;
    clearCol.scale.y = 0.0001;
    marker.hide();
    placeRest();
    ui?.strawRes.set('', '');
  };
  const setSize = (v: number): void => {
    size = v;
    ui?.slider.set(v);
    strawReset();
    paintSize();
  };
  const doSuck = (): void => {
    if (suckT >= 0 && suckT < SUCK) return;
    strawReset();
    suckT = 0;
  };
  const endSuck = (): void => {
    if (!ui) return;
    if (size > HOLE) {
      strawDone = 'ok';
      marker.hide();
      ui.strawRes.set('ok', `${TS.caught} ${TS.ok}`);
      ui.tabs.done(1);
      if (demo) demo = false;
    } else {
      strawDone = 'pass';
      if (demo) {
        ui.strawRes.set('info', TS.pass);
        return;
      }
      ui.strawRes.set('bad', TS.pass);
      marker.at(g, [SX, 0.72, 0.03]);
    }
  };
  const strawDemo = (): void => {
    demo = true;
    setSize(2);
    ui?.strawRes.set('info', TS.demo);
    tl.add(0.8, doSuck);
    tl.add(SUCK + 1.6, () => setSize(8));
    tl.add(0.8, () => {
      demo = true;
      doSuck();
    });
  };

  const resetAll = (): void => {
    tl.cancel();
    demo = false;
    potReset();
    strawReset();
    ui?.tabs.done(0, false);
    ui?.tabs.done(1, false);
  };

  const potView = { pos: world(f, [PX + 0.2, 1.2, 2.05]), target: world(f, [PX + 0.2, 0.3, 0]) };
  const strawView = { pos: world(f, [SX + 0.05, 1.15, 1.8]), target: world(f, [SX + 0.05, 0.36, 0]) };
  const showTab = (i: number): void => {
    tab = i;
    tl.cancel();
    demo = false;
    ui?.secs.forEach((d, k) => (d.style.display = k === i ? '' : 'none'));
    paintHelp();
    if (xc) focusFit(xc, i === 0 ? potView : strawView, 0.8);
  };

  const hook = {
    get fast() {
      return fast;
    },
    set fast(v: number) {
      fast = v;
    },
    state: () => {
      const r = tab === 0 ? ui?.potRes : ui?.strawRes;
      return {
        id: COOL.id,
        tab,
        easy,
        demo,
        pot: { waterOn, water: +water.toFixed(2), rainy, vegIn, temp: +temp.toFixed(2), target: +target().toFixed(2), kind: ui?.potRes.kind() ?? '' },
        straw: { size, hole: HOLE, suck: +suckT.toFixed(2), done: strawDone, kind: ui?.strawRes.kind() ?? '' },
        heat: heat.visible,
        marker: marker.mesh.visible,
        kind: r?.kind() ?? '',
        text: r?.el.textContent ?? ''
      };
    }
  };

  const exp = new Exp({
    title: COOL.title,
    line: COOL.line,
    desc: COOL.desc,
    view: potView,
    orbit: [0.8, 4],
    build: (x, p) => {
      xc = x;
      const help = el('p', 'mk-exp-note');
      p.choices(UI.levels, (i) => {
        easy = i === 0;
        paintHelp();
        paintSize();
      });
      p.body.appendChild(help);
      const tabs = tabRow(p.body, COOL.exp.tabs, (i) => showTab(i));
      // 항아리 칸
      const sPot = el('div');
      sPot.appendChild(el('p', 'mk-exp-text', TP.how));
      row(sPot, [
        [TP.pour, doPour, true],
        [TP.empty, doEmpty]
      ]);
      const weather = p.choices([TP.dry, TP.rain], (i) => setRain(i === 1));
      sPot.appendChild(weather.el);
      const dn = el('p', 'mk-exp-note');
      dn.appendChild(noteEl(TAILS.derived));
      sPot.appendChild(dn);
      const [vegBtn] = row(sPot, [[TP.veg, doVeg]]);
      const meter = p.meter(TP.tempLabel);
      sPot.appendChild(meter.el);
      const potRes = resultLine(sPot);
      sPot.appendChild(el('p', 'mk-exp-note', TP.note));
      // 빨대 칸
      const sStraw = el('div');
      sStraw.appendChild(el('p', 'mk-exp-text', TS.how));
      const slider = p.slider({ label: TS.sizeLabel, min: SIZES.min, max: SIZES.max, step: SIZES.step, value: size, format: (v) => (easy ? String(v) : ''), onInput: (v) => setSize(v) });
      sStraw.appendChild(slider.el);
      const sizeOut = el('p', 'sc-count');
      sizeOut.style.display = 'none';
      const holeLine = el('p', 'sc-count');
      sStraw.append(sizeOut, holeLine);
      row(sStraw, [[TS.suck, doSuck, true]]);
      const strawRes = resultLine(sStraw);
      const fn = el('p', 'mk-exp-note');
      fn.append(noteEl(TAILS.filter), ' ', TS.note);
      sStraw.appendChild(fn);
      const secs = [sPot, sStraw];
      for (const d of secs) p.body.appendChild(d);
      ui = { tabs, secs, help, potRes, strawRes, meter, weather, slider, sizeOut, holeLine, vegBtn: vegBtn! };
      row(p.body, [
        [UI.demo, () => (tab === 0 ? potDemo() : strawDemo())],
        [UI.reset, resetAll]
      ]);
      resetAll();
      tabs.set(0);
      paintSize();
      stationHook(s.id, hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[s.id], C_COLOR),
    exit: () => {
      tl.cancel();
      demo = false;
      ui = null;
      xc = null;
      potReset();
      strawReset();
      stationHook(s.id, null);
    }
  });
  addStation(c, { id: s.id, title: COOL.title, pos: standPos(s, 1.05), exp, reach: 2.6, bubbleY: f.top + 1.3, verb: STATIONS[s.id].verb ?? UI.try });

  const dm = new THREE.Matrix4();
  const dq = new THREE.Quaternion();
  const dv = new THREE.Vector3();
  const ds = new THREE.Vector3();
  const pm = new THREE.Matrix4();
  return {
    update(dt0, t) {
      const dt = dt0 * fast;
      tl.update(dt);
      marker.update(t);
      // ── 항아리 ──
      if (pour > 0) pour = Math.max(0, pour - dt);
      jug.visible = pour > 0;
      water = clamp01(water + (waterOn ? (pour > 0 ? dt / 1.3 : dt) : -dt / 0.8));
      if (Math.abs(water - wetLevel) > 0.004) {
        wetLevel = water;
        wet.visible = water > 0.02;
        if (wet.visible) {
          wet.geometry.dispose();
          wet.geometry = cutFace(sandPoly(lerp(T1 + 0.012, YS - 0.004, water)), 0.002);
        }
      }
      temp = ease(temp, target(), dt, 0.9);
      thermo.scale.y = 0.06 + 0.22 * temp;
      ui?.meter.set(temp, '');
      sun.visible = !rainy;
      cloud.visible = rain.visible = rainy;
      if (rainy) rain.position.y = -((t * 1.1) % 0.36);
      if (vegIn) {
        vegDrop = Math.max(0, vegDrop - dt * 1.6);
        veg.visible = true;
        veg.position.y = vegDrop * vegDrop * 0.5;
      } else veg.visible = false;
      // 물방울: 증발이 셀수록 많이·빨리
      const e = evap();
      const active = Math.round(ND * Math.min(1, e * 1.05));
      for (let i = 0; i < ND; i++) {
        const d = dropP[i]!;
        let sc = 0;
        if (i < active || (e > 0.02 && i < 2)) {
          const k = (d.ph + t * (0.35 + 0.35 * e)) % 1;
          const y = d.y0 + k * 0.32;
          const r = rAt(OO, Math.min(y, 0.42)) + 0.02 + k * 0.08;
          dv.set(Math.sin(d.phi) * r, y, Math.cos(d.phi) * r);
          sc = Math.sin(k * Math.PI);
        } else dv.set(0, -1, 0);
        ds.setScalar(Math.max(0.0001, sc));
        dm.compose(dv, dq, ds);
        drops.setMatrixAt(i, dm);
      }
      drops.instanceMatrix.needsUpdate = true;
      heat.visible = easy && e > 0.1;
      if (heat.visible) {
        heat.scale.setScalar(0.85 + 0.15 * e);
        heatMat.opacity = 0.55 + 0.4 * (0.5 + 0.5 * Math.sin(t * 5));
      }
      judgePot();
      // ── 빨대 ──
      if (suckT >= 0 && suckT <= SUCK) {
        suckT += dt;
        const k = suckT;
        mudCol.scale.y = Math.max(0.0001, clamp01(k / 0.8) * (LAY0 - 0.03));
        const big = size > HOLE;
        clearCol.scale.y = Math.max(0.0001, clamp01((k - 0.8) / 0.8) * (0.62 - LAY1));
        const r = pr(size);
        for (let i = 0; i < NP; i++) {
          const p0 = rest[i]!;
          if (i >= NS) continue;
          const ts = 0.3 + i * 0.13;
          const u = k - ts;
          let x = p0.x;
          let y = p0.y;
          let vis = 1;
          if (u > 0) {
            const a = clamp01(u / 0.4);
            const jx = Math.sin(i * 2.3) * 0.028;
            x = lerp(p0.x, jx, a);
            y = lerp(p0.y, 0.04, a);
            if (u > 0.4) {
              const rise = (u - 0.4) * 0.32;
              y = 0.04 + rise;
              if (big) {
                // 층 아래에 쌓임
                const row = Math.floor(i / 5);
                const stopY = LAY0 - r - row * r * 1.9;
                const sx = (((i % 5) - 2) / 2) * 0.032 + (row % 2) * 0.008;
                if (y >= stopY) {
                  y = stopY;
                  x = lerp(jx, sx, clamp01((u - 0.4 - (stopY - 0.04) / 0.32) / 0.25));
                }
              } else {
                x = jx * clamp01((0.66 - y) / 0.08);
                if (y > 0.7) vis = clamp01(1 - (y - 0.7) / 0.04);
              }
            }
          }
          pm.makeScale(r * vis + 0.00001, r * vis + 0.00001, r * vis + 0.00001).setPosition(x, y, 0.004);
          parts.setMatrixAt(i, pm);
        }
        parts.instanceMatrix.needsUpdate = true;
        if (suckT > SUCK) endSuck();
      }
    },
    dispose() {
      stationHook(s.id, null);
    }
  };
}

/** 거름 층 잘린 면 무늬: 층 셋(사이는 비움)에 구멍 점 */
function drawLayers(g: CanvasRenderingContext2D): void {
  const W = 360;
  const H = 440;
  g.clearRect(0, 0, W, H);
  const pxPerM = W / 0.09;
  const cols = ['#f4efe2', '#ffffff', '#b8bcc2'];
  const holeR = pr(HOLE) * pxPerM;
  LAYERS.forEach(([a, b], i) => {
    const y0 = H - (b - LAY0) * pxPerM;
    const y1 = H - (a - LAY0) * pxPerM;
    g.fillStyle = cols[i]!;
    g.fillRect(0, y0, W, y1 - y0);
    g.fillStyle = 'rgba(40,40,48,0.85)';
    const rowsY = [y0 + (y1 - y0) * 0.3, y0 + (y1 - y0) * 0.72];
    rowsY.forEach((yy, k) => {
      for (let x = holeR * 1.6 + (k ? holeR * 1.6 : 0); x < W - holeR; x += holeR * 3.2) {
        g.beginPath();
        g.arc(x, yy, holeR * 0.95, 0, Math.PI * 2);
        g.fill();
      }
    });
  });
}

/** 쉬움 크기 판: 알갱이 하나와 구멍 하나를 같은 비율로 */
function drawSizes(g: CanvasRenderingContext2D, w: number, h: number, size: number): void {
  g.fillStyle = '#f6efe2';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#c98a3c';
  g.fillRect(0, 0, w, 8);
  const k = 2600;
  const rp = pr(size) * k;
  const rh = pr(HOLE) * k;
  g.fillStyle = '#2a2118';
  g.textBaseline = 'top';
  g.textAlign = 'center';
  g.font = `800 30px ${FONT}`;
  g.fillText(`${TS.sizeLabel} ${size}`, w * 0.25, 26);
  g.fillText(`${TS.holeLabel} ${HOLE}`, w * 0.72, 26);
  g.fillStyle = '#4a3420';
  g.beginPath();
  g.arc(w * 0.25, 130, rp, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#282830';
  g.lineWidth = 5;
  g.beginPath();
  g.arc(w * 0.72, 130, rh, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = '#2a2118';
  g.font = `900 44px ${FONT}`;
  g.fillText(size > HOLE ? '>' : '<', w * 0.5, 108);
}
