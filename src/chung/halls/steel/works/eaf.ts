// 제철관 — 전기로 단면: 사람 키의 두 배가 넘는 몸통과 뚜껑, 흑연 전극 세 개, 번쩍이는 아크, 고철 더미가 녹아 쇳물이 되고,
// 다 녹으면 몸통을 기울여 국자에 쏟는다(값 T22: 고전압이 걸린 전극에서 생기는 아크 방전으로 고철을 녹여 쇳물을 만든다).
// 조작: 고철 넣기 → 전극 내리기 → 기울여 쏟기. 열린 체험이 아닐 때는 같은 순서가 천천히 저절로 되풀이된다.

import * as THREE from 'three';
import type { CameraView, Experience, ExperienceCtx } from '../../../../musk/types';
import { Particles, glowSprite } from '../../../../musk/kit/fx';
import { sfx } from '../../../../musk/kit/audio';
import { mergeStatic } from '../../../../musk/kit/merge';
import { type Ctx, focusFit, light, tagSheet, person, rod, hatchTexture, heatInstMat, latheOf, smooth, clamp01, lerp, rng, STEEL_COLOR2 } from '../common';
import { TEXT } from '../data';
import type { Part } from './index';

export const EAF_X = -0.6;
export const EAF_Z = -8.2;
const EX = EAF_X;
const EZ = EAF_Z;

/** 몸통 단면: [반지름, 높이] — 접시 모양 바닥과 곧은 옆면 */
const OUT: [number, number][] = [
  [0, 0],
  [1.3, 0.04],
  [1.95, 0.4],
  [2.35, 1.0],
  [2.45, 1.9],
  [2.45, 2.05]
];
const INN: [number, number][] = [
  [0, 0.3],
  [1.1, 0.33],
  [1.62, 0.66],
  [2.02, 1.15],
  [2.1, 1.95],
  [2.1, 2.05]
];
const BASE_Y = 0.55;
const PIVOT: [number, number] = [EX + 2.6, BASE_Y]; // 기울이는 축(x, y)
const ELECTRODES: [number, number][] = [
  [-1.0, -1.0],
  [1.0, -1.0],
  [0.0, -0.25]
];
const MAST: [number, number] = [EX + 2.7, EZ - 2.2];
const N_SCRAP = 190;

export interface EafApi {
  phase(): number;
  charge(): void;
  setElectrode(down: boolean): void;
  tilt(): void;
  reset(): void;
  setPower(v: number): void;
  setManual(m: boolean): void;
  stats(): { melt: number; pool: number; phase: number; down: boolean };
}

const rInner = (y: number): number => {
  if (y <= INN[0]![1]) return INN[0]![0];
  for (let i = 1; i < INN.length; i++) {
    const [r1, y1] = INN[i]!;
    const [r0, y0] = INN[i - 1]!;
    if (y <= y1) return lerp(r0, r1, (y - y0) / (y1 - y0));
  }
  return INN[INN.length - 1]![0];
};

export function buildEaf(c: Ctx): Part {
  const kit = c.kit;
  const T = TEXT.eaf;
  const bright = c.bright;
  const prevClip = kit.renderer.localClippingEnabled;
  kit.renderer.localClippingEnabled = true;
  const M = c.M;

  // ───────── 고정 구조: 밑판·마스트·변압기·케이블·국자 차 ─────────
  const S = c.statics;
  const baseW = 5.8;
  const base = new THREE.Mesh(new THREE.BoxGeometry(baseW, 0.5, 5.6), M.steelDark);
  base.position.set(EX - 0.1, 0.25, EZ - 0.4);
  S.add(base);
  const edge = new THREE.Mesh(new THREE.BoxGeometry(baseW + 0.1, 0.05, 5.7), M.paintYellow);
  edge.position.set(EX - 0.1, 0.03, EZ - 0.4);
  S.add(edge);
  kit.collider.addBox(EX - 0.1, EZ - 0.4, baseW / 2 + 0.1, 2.9);
  // 몸통 받침(흔들이 받침 두 개)
  for (const dz of [-1.5, 1.2]) {
    const rock = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.12, 0.3), M.paintOrange);
    rock.position.set(EX - 0.2, 0.5 + 0.06, EZ + dz * 0.5 - 0.6);
    S.add(rock);
  }
  // 마스트(전극 팔이 오르내리는 기둥) + 위 보
  const mast = new THREE.Mesh(new THREE.BoxGeometry(0.55, 7.4, 0.55), M.paintOrange);
  mast.position.set(MAST[0], 0.5 + 3.7, MAST[1]);
  S.add(mast);
  const mastTop = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.3, 1.0), M.steelDark);
  mastTop.position.set(MAST[0], 8.0, MAST[1]);
  S.add(mastTop);
  S.add(rod([MAST[0] - 0.35, 0.55, MAST[1] + 0.35], [MAST[0] - 1.1, 0.55, MAST[1] + 1.4], 0.05, M.steel, 5), rod([MAST[0] + 0.3, 0.55, MAST[1]], [MAST[0] + 0.9, 0.55, MAST[1] + 1.2], 0.05, M.steel, 5));
  // 변압기와 굵은 케이블
  const tr = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.7, 1.3), M.paintYellow);
  tr.position.set(EX + 1.4, 0.85, EZ - 4.6);
  S.add(tr);
  for (let i = -3; i <= 3; i++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.3, 0.28), M.steelDark);
    fin.position.set(EX + 1.4 + i * 0.23, 0.85, EZ - 3.85);
    S.add(fin);
  }
  kit.collider.addBox(EX + 1.4, EZ - 4.6, 1.0, 0.8);
  // 국자 차(레일 위): 위에서 쏟는 쇳물을 받는다
  const LAD = [EX + 3.95, EZ] as const;
  for (const dz of [-0.75, 0.75]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 6.4), M.steelDark);
    rail.position.set(LAD[0] + dz, 0.04, LAD[1]);
    S.add(rail);
  }
  const carBase = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.28, 2.0), M.ink);
  carBase.position.set(LAD[0], 0.32, LAD[1]);
  S.add(carBase);
  for (const dx of [-0.7, 0.7])
    for (const dz of [-0.75, 0.75]) {
      const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.14, 12), M.steelDark);
      wh.rotation.z = Math.PI / 2;
      wh.position.set(LAD[0] + dx, 0.16, LAD[1] + dz);
      S.add(wh);
    }
  const ladle = new THREE.Mesh(
    latheOf(
      [
        [0, 0.46],
        [0.75, 0.46],
        [0.95, 1.1],
        [1.0, 1.55],
        [0.92, 1.55],
        [0.7, 0.62],
        [0, 0.62]
      ],
      28
    ),
    M.paintYellow
  );
  ladle.position.set(LAD[0], 0, LAD[1]);
  S.add(ladle);
  kit.collider.addBox(LAD[0], LAD[1], 1.2, 1.2);

  // ───────── 몸통(기울어짐) ─────────
  const tiltG = new THREE.Group();
  tiltG.position.set(PIVOT[0], PIVOT[1], EZ);
  kit.root.add(tiltG);
  const body = new THREE.Group(); // 피벗 기준 좌표를 쓰려고 안쪽에 둔다
  body.position.set(-(PIVOT[0] - EX), 0, 0); // 몸통 중심 x = EX
  tiltG.add(body);

  const shell = new THREE.Mesh(latheOf(OUT, 48, Math.PI / 2, Math.PI), c.P.get('st:eafShell', () => new THREE.MeshStandardMaterial({ color: bright ? 0x8a929d : 0x6a727d, metalness: 0.7, roughness: 0.45, side: THREE.DoubleSide })));
  const lining = new THREE.Mesh(latheOf(INN, 48, Math.PI / 2, Math.PI), new THREE.MeshStandardMaterial({ color: 0x8c4a34, roughness: 0.85, side: THREE.BackSide, emissive: new THREE.Color(0, 0, 0) }));
  body.add(shell, lining);
  const cutTex = hatchTexture().clone();
  cutTex.userData.keep = false;
  cutTex.repeat.set(3, 3);
  cutTex.needsUpdate = true;
  const cutMat = new THREE.MeshStandardMaterial({ map: cutTex, roughness: 0.6, metalness: 0.2, side: THREE.DoubleSide });
  const half = (sign: 1 | -1): THREE.ShapeGeometry => {
    const pts: [number, number][] = [...OUT.slice(1), ...INN.slice().reverse()];
    const ordered = sign === 1 ? pts : pts.slice().reverse();
    return new THREE.ShapeGeometry(new THREE.Shape(ordered.map(([r, y]) => new THREE.Vector2(sign * r, y))));
  };
  const cutR = new THREE.Mesh(half(1), cutMat);
  const cutL = new THREE.Mesh(half(-1), cutMat);
  body.add(cutR, cutL);
  // 출탕 주둥이(오른쪽 위)
  // 앞면이 단면(z = 0)과 겹치지 않게 1 cm 뒤로
  const spout = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.68), M.steelDark);
  spout.position.set(2.62, 1.98, -0.35);
  body.add(spout);

  // 쇳물: 안쪽 면 모양 그대로 만들고 세계 높이로 잘라 낸다(몸통이 기울어도 수면은 수평)
  const plane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0.9);
  const moltenMat = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: new THREE.Color(1, 0.34, 0.03), emissiveIntensity: 2.0, roughness: 0.4, side: THREE.DoubleSide, clippingPlanes: [plane] });
  const poolInn: [number, number][] = INN.map(([r, y]) => [Math.max(0, r - 0.03), y + 0.02]);
  const pool = new THREE.Mesh(latheOf(poolInn, 40, Math.PI / 2, Math.PI), moltenMat);
  const poolFace = new THREE.Mesh(
    new THREE.ShapeGeometry(
      new THREE.Shape([...poolInn.map(([r, y]) => new THREE.Vector2(r, y)), ...poolInn.slice().reverse().map(([r, y]) => new THREE.Vector2(-r, y))].filter((_p, i, a) => i < a.length))
    ),
    moltenMat
  );
  poolFace.position.z = 0.004;
  body.add(pool, poolFace);

  // 뚜껑(반쪽 단면): 가운데 위쪽 전극 구멍 세 곳. 뒤쪽 왼쪽 기둥을 축으로 들려 옆으로 돈다
  const roofPivot = new THREE.Group();
  roofPivot.position.set(EX - 2.9, 0, EZ - 2.3);
  kit.root.add(roofPivot);
  const roof = new THREE.Group(); // 원점 = 몸통 윗면 가운데
  roof.position.set(2.9, 2.05 + BASE_Y, 2.3);
  roofPivot.add(roof);
  const ROOF_P: [number, number][] = [
    [2.55, 0],
    [2.5, 0.12],
    [1.9, 0.5],
    [1.1, 0.7],
    [0.5, 0.74],
    [0, 0.74]
  ];
  const ringMat = c.P.get('st:eafRing', () => new THREE.MeshStandardMaterial({ color: 0x2f6fa8, metalness: 0.6, roughness: 0.4 }));
  const roofOut = new THREE.Mesh(latheOf(ROOF_P, 48, Math.PI / 2, Math.PI), new THREE.MeshStandardMaterial({ color: bright ? 0x9aa2ad : 0x7a828d, metalness: 0.75, roughness: 0.4, side: THREE.DoubleSide }));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.5, 0.09, 8, 48, Math.PI), ringMat);
  ring.rotation.x = -Math.PI / 2;
  roof.add(roofOut, ring);
  for (const [ex, ez] of ELECTRODES) {
    const hole = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.05, 6, 16), ringMat);
    hole.rotation.x = Math.PI / 2;
    hole.position.set(ex, 0.74, ez);
    roof.add(hole);
  }

  mergeStatic(roof);
  // 전극 묶음(전극 + 팔 + 집게): 세계 높이로 오르내린다
  const elec = new THREE.Group();
  kit.root.add(elec);
  const graphite = c.P.get('st:graphite', () => new THREE.MeshStandardMaterial({ color: 0x17181b, metalness: 0.3, roughness: 0.5 }));
  const ELEN = 3.6;
  for (const [ex, ez] of ELECTRODES) {
    const e = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, ELEN, 16), graphite);
    e.position.set(EX + ex, ELEN / 2, EZ + ez);
    elec.add(e);
    const clamp = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.5, 14), M.paintOrange);
    clamp.position.set(EX + ex, ELEN - 0.5, EZ + ez);
    elec.add(clamp);
    elec.add(rod([EX + ex, ELEN - 0.5, EZ + ez], [MAST[0] - 0.2, ELEN - 0.5 + 0.6, MAST[1]], 0.1, M.paintOrange));
    // 케이블: 마스트에서 변압기로
  }
  elec.add(rod([MAST[0] - 0.2, ELEN - 0.5 + 0.6, MAST[1]], [MAST[0] - 0.2, ELEN + 1.7, MAST[1]], 0.14, M.paintOrange));
  mergeStatic(elec);
  // 변압기 → 마스트 위: 굵은 케이블(고정)
  S.add(rod([EX + 0.6, 1.7, EZ - 4.6], [MAST[0] - 0.9, 5.2, MAST[1] - 0.1], 0.07, M.ink), rod([EX + 1.0, 1.7, EZ - 4.6], [MAST[0] - 0.7, 5.6, MAST[1] - 0.2], 0.07, M.ink), rod([EX + 1.4, 1.7, EZ - 4.6], [MAST[0] - 0.5, 6.0, MAST[1] - 0.3], 0.07, M.ink));

  // 고철 더미(몸통 안, 반쪽 공간)
  const scrapGeo = new THREE.BoxGeometry(1, 1, 1);
  const aHeat = new THREE.InstancedBufferAttribute(new Float32Array(N_SCRAP), 1);
  aHeat.setUsage(THREE.DynamicDrawUsage);
  scrapGeo.setAttribute('aHeat', aHeat);
  const scrap = new THREE.InstancedMesh(scrapGeo, heatInstMat(0xffffff, 0.8), N_SCRAP);
  scrap.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scrap.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N_SCRAP * 3), 3);
  scrap.frustumCulled = false;
  body.add(scrap);
  interface Chunk {
    p: THREE.Vector3;
    s: THREE.Vector3;
    q: THREE.Quaternion;
    rank: number;
    thr: number;
    col: THREE.Color;
  }
  const chunks: Chunk[] = [];
  const R = rng(5);
  for (let i = 0; i < N_SCRAP; i++) {
    const y = 0.42 + Math.pow(R(), 0.8) * 1.55;
    const rmax = Math.max(0.2, rInner(y) - 0.3);
    const a = Math.PI / 2 + R() * Math.PI;
    const rr = Math.sqrt(R()) * rmax;
    let px = Math.sin(a) * rr;
    let pz = Math.cos(a) * rr;
    pz = Math.min(pz, -0.12);
    px = THREE.MathUtils.clamp(px, -rmax, rmax);
    const top = 1.98 - 0.3 * (rr / 2) * (rr / 2);
    const yy = Math.min(y, top);
    const sz = 0.22 + R() * 0.3;
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(R() * 6, R() * 6, R() * 6));
    // 전극에서 가까운 것부터 녹는다
    let d = 9;
    for (const [ex, ez] of ELECTRODES) d = Math.min(d, Math.hypot(px - ex, pz - ez));
    const thr = clamp01(0.12 + d * 0.16 + (yy - 0.4) * 0.12 + R() * 0.08);
    const g = 0.1 + R() * 0.1;
    const tone = R();
    chunks.push({ p: new THREE.Vector3(px, yy, pz), s: new THREE.Vector3(sz * (0.8 + R() * 0.8), sz * (0.5 + R() * 0.6), sz * (0.7 + R())), q, rank: (yy - 0.4) / 1.7 + R() * 0.12, thr, col: tone < 0.35 ? new THREE.Color(g * 1.2, g * 0.7, g * 0.5) : new THREE.Color(g, g * 1.02, g * 1.05) });
  }
  chunks.sort((a, b) => a.rank - b.rank);
  chunks.forEach((ch, i) => (ch.rank = i / (N_SCRAP - 1)));

  // 아크(전극 끝 번쩍임)
  const arcMat = new THREE.MeshBasicMaterial({ color: 0xcfe6ff, toneMapped: false });
  const arcs: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const a = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.11, 1, 6), arcMat);
    a.visible = false;
    kit.root.add(a);
    arcs.push(a);
  }
  const hot = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfff1c0, toneMapped: false }), 3);
  hot.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  hot.frustumCulled = false;
  hot.count = 0;
  kit.root.add(hot);
  const flashes: THREE.Sprite[] = [];
  for (let i = 0; i < 3; i++) {
    const sp = glowSprite(0xbfdfff, 1.0, bright ? 0.4 : 0.85);
    sp.visible = false;
    kit.root.add(sp);
    flashes.push(sp);
  }
  // 아크 빛(푸른 흰빛)과 쇳물 빛(주황)은 점광 하나로 섞는다 — 빛이 하나 늘 때마다 관 전체 그리기가 무거워진다
  const arcLight = new THREE.PointLight(0xaad0ff, 0, 10, 1.65);
  arcLight.position.set(EX, 2.4, EZ + 0.2);
  kit.root.add(arcLight);
  const cArc = new THREE.Color(0xaad0ff);
  const cPool = new THREE.Color(0xff7a30);
  const sparks = new Particles({ kind: bright ? 'smoke' : 'glow', color: bright ? 0xffa040 : 0xffd080, count: 80, rate: 0, life: [0.35, 0.9], size: [0.07, 0.03], velocity: [0, 3, 0], spread: 2.4, gravity: -8, drag: 0.5, radius: 0.35, opacity: 0.95 });
  kit.root.add(sparks);
  const fume = new Particles({ kind: 'smoke', color: bright ? 0x8d9097 : 0xb0b4ba, count: 60, rate: 0, life: [2.5, 4.5], size: [0.5, 2.0], velocity: [0, 1.4, 0], spread: 0.35, gravity: 0.05, drag: 0.3, radius: 0.6, opacity: 0.36 });
  fume.position.set(EX, 3.0, EZ - 0.4);
  kit.root.add(fume);

  // 쏟는 쇳물 줄기와 국자 속 쇳물
  const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.08, 1, 8), new THREE.MeshBasicMaterial({ color: 0xffc070, toneMapped: false }));
  stream.visible = false;
  const ladleFill = new THREE.Mesh(new THREE.CircleGeometry(0.62, 22), new THREE.MeshBasicMaterial({ color: 0xff9a40, toneMapped: false }));
  ladleFill.rotation.x = -Math.PI / 2;
  ladleFill.visible = false;
  kit.root.add(stream, ladleFill);

  // 이름표·사람·조명
  kit.root.add(
    tagSheet(
      [
        { text: TEXT.eaf.tags.electrode, pos: [EX - 0.2, 5.2, EZ + 1.2], color: STEEL_COLOR2 },
        { text: TEXT.eaf.tags.roof, pos: [EX - 2.3, 3.05, EZ + 0.3], color: STEEL_COLOR2 },
        { text: TEXT.eaf.tags.scrap, pos: [EX + 0.1, 1.2, EZ + 0.5], color: STEEL_COLOR2 },
        { text: TEXT.eaf.tags.ladle, pos: [LAD[0] + 0.3, 2.0, EZ + 1.4], color: STEEL_COLOR2 },
        { text: TEXT.eaf.tags.trans, pos: [EX + 1.4, 2.1, EZ - 3.8], color: 0x8fc4ff },
        { text: TEXT.show.eaf, pos: [EX - 0.1, 0.9, EZ + 2.9], color: STEEL_COLOR2 }
      ],
      0.2
    )
  );
  const man = person(M.mannequin, 1.7);
  man.position.set(EX - 3.9, 0, EZ + 2.2);
  man.rotation.y = 0.5;
  S.add(man);
  light(c, [EX + 3.0, 9.7, EZ + 7.5], [EX, 3.0, EZ], { intensity: 260, angle: 0.34, lens: 'cool', color: 0xe8f0ff });
  light(c, [EX - 3.5, 7.4, EZ + 6.5], [EX - 0.5, 2.0, EZ], { intensity: 130, angle: 0.4, lens: 'cool', color: 0xe8f0ff });

  // ───────── 모의 실험 ─────────
  // phase: 0 비었음, 1 넣는 중, 2 고철 가득, 3 녹는 중(전극 내림), 4 다 녹음, 5 쏟는 중, 6 쏟음
  let phase = 0;
  let manual = false;
  let fill = 0;
  let roofOpen = 0;
  let elecDown = 0;
  let elecWant = false;
  let melt = 0;
  let tilt = 0;
  let power = 0.6;
  let vol = 1;
  let timer = 0;
  let ladleLv = 0;

  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  const tmpV = new THREE.Vector3();
  const TIP_HIGH = 4.3;

  function update(dt: number, t: number): void {
    dt = Math.min(dt, 0.05);
    // 저절로 되풀이(체험이 아닐 때)
    if (!manual) {
      timer += dt;
      if (phase === 0 && timer > 2.4) api.charge();
      else if (phase === 2 && timer > 1.4) api.setElectrode(true);
      else if (phase === 4 && timer > 1.8) api.tilt();
      else if (phase === 6 && timer > 3.0) api.reset();
    }
    // 넣는 중: 뚜껑이 열리고 고철이 차오름
    if (phase === 1) {
      roofOpen += (1 - roofOpen) * Math.min(1, dt * 2.4);
      if (roofOpen > 0.85) fill = Math.min(1, fill + dt / 3.0);
      if (fill >= 1) {
        phase = 2;
        timer = 0;
        if (manual) kit.toast(T.wait[1]!, 'info');
      }
    } else roofOpen += (0 - roofOpen) * Math.min(1, dt * 2.4);

    // 쇳물·고철 윗면(몸통 좌표) — 전극은 이 위로 내려온다
    const poolFill = clamp01(melt * 0.95);
    const surfLocal = Math.max(0.34 + 0.95 * poolFill * vol, fill * (1.85 - 1.25 * melt));
    // 전극 높이
    const want = elecWant && phase >= 3 && phase <= 4 ? 1 : 0;
    elecDown += (want - elecDown) * Math.min(1, dt * 1.5);
    const tipLow = BASE_Y + surfLocal + 0.18;
    const tipY = lerp(TIP_HIGH, Math.min(tipLow, TIP_HIGH), smooth(0, 1, elecDown));
    elec.position.y = tipY;

    // 녹기(아크가 켜졌을 때만)
    const arcOn = elecDown > 0.93 && phase === 3 && melt < 1 && power > 0.02;
    if (arcOn) {
      melt = Math.min(1, melt + dt * (0.02 + 0.09 * power));
      if (melt >= 0.995) {
        melt = 1;
        phase = 4;
        elecWant = false;
        timer = 0;
        if (manual) kit.toast(T.wait[3]!, 'ok');
      }
    }

    // 기울이기: 쏟는 동안 기울고, 그 뒤 천천히 돌아온다
    if (phase === 5) {
      tilt = Math.min(1, tilt + dt / 6);
      vol = clamp01(1 - smooth(0.3, 1.0, tilt));
      if (tilt >= 0.99 && vol < 0.02) {
        vol = 0;
        phase = 6;
        timer = 0;
        if (manual) kit.toast(T.wait[4]!, 'info');
      }
    } else if (phase !== 6) tilt = Math.max(0, tilt - dt / 3);
    tiltG.rotation.z = -tilt * 0.62;

    // 쇳물 수위(수면은 몸통이 기울어도 수평)
    const level = BASE_Y + 0.34 + 0.95 * poolFill * vol;
    plane.constant = level;
    const hasPool = poolFill * vol > 0.01;
    pool.visible = hasPool;
    poolFace.visible = hasPool;
    moltenMat.emissiveIntensity = (1.4 + 1.0 * Math.min(1, melt * 1.4)) * (0.92 + 0.08 * Math.sin(t * 6));

    // 쏟는 줄기
    const pouring = phase === 5 && tilt > 0.3 && vol > 0.03;
    stream.visible = pouring;
    if (pouring) {
      tmpV.set(2.9, 1.98, -0.35);
      body.updateWorldMatrix(true, false);
      tmpV.applyMatrix4(body.matrixWorld);
      const topY = tmpV.y;
      const botY = 0.64 + 0.8 * ladleLv;
      const lenY = Math.max(0.05, topY - botY);
      stream.scale.set(1, lenY, 1);
      stream.position.set(LAD[0] - 0.35, (topY + botY) / 2, EZ - 0.35);
      ladleLv = Math.min(1, ladleLv + dt * 0.14);
    }
    ladleFill.visible = ladleLv > 0.02;
    ladleFill.position.set(LAD[0], 0.64 + 0.8 * ladleLv, LAD[1]);
    ((ladleFill.material as THREE.MeshBasicMaterial).color as THREE.Color).setRGB(1, 0.42 + 0.3 * ladleLv, 0.1);

    // 뚜껑: 열리면 위로 뜨고 옆으로 돈다
    roofPivot.rotation.y = roofOpen * 1.25;
    roof.position.y = 2.05 + BASE_Y + roofOpen * 1.9;

    // 고철 그리기(차오름 → 전극 가까운 것부터 달아올라 녹아 없어짐)
    let ni = 0;
    for (const ch of chunks) {
      const vis = clamp01((fill - ch.rank) * 18);
      if (vis <= 0.001) continue;
      const gone = clamp01((melt - ch.thr) / 0.1);
      if (gone >= 1) continue;
      const meltK = clamp01((melt - (ch.thr - 0.14)) / 0.14);
      dummy.position.set(ch.p.x, ch.p.y + (1 - vis) * 1.2, ch.p.z);
      dummy.quaternion.copy(ch.q);
      const sc = vis * (1 - gone * 0.8);
      dummy.scale.set(ch.s.x * sc, ch.s.y * sc, ch.s.z * sc);
      dummy.updateMatrix();
      scrap.setMatrixAt(ni, dummy.matrix);
      col.copy(ch.col);
      scrap.setColorAt(ni, col);
      aHeat.setX(ni, meltK * 0.95);
      ni++;
    }
    scrap.count = ni;
    scrap.instanceMatrix.needsUpdate = true;
    if (scrap.instanceColor) scrap.instanceColor.needsUpdate = true;
    aHeat.needsUpdate = true;

    // 아크 번쩍임
    let hn = 0;
    for (let i = 0; i < 3; i++) {
      const [ex, ez] = ELECTRODES[i]!;
      const a = arcs[i]!;
      const on = arcOn && Math.sin(t * 37 + i * 2.1) + Math.sin(t * 23.3 + i) > -1.1;
      a.visible = on;
      flashes[i]!.visible = on;
      if (!on) continue;
      const wx = EX + ex + (Math.random() - 0.5) * 0.18;
      const wz = EZ + ez + (Math.random() - 0.5) * 0.18;
      const sy = BASE_Y + surfLocal - Math.random() * 0.1;
      const h = Math.max(0.12, tipY - sy + 0.1);
      a.scale.set(1 + Math.random() * 1.2, h, 1 + Math.random() * 1.2);
      a.position.set(wx, tipY - h / 2 + 0.05, wz);
      a.rotation.set((Math.random() - 0.5) * 0.4, 0, (Math.random() - 0.5) * 0.4);
      flashes[i]!.position.set(wx, sy + 0.12, wz);
      flashes[i]!.scale.setScalar(0.6 + Math.random() * 0.6 + 0.5 * power);
      dummy.position.set(wx, sy + 0.04, wz);
      dummy.scale.setScalar(0.16 + Math.random() * 0.12 + 0.1 * power);
      dummy.quaternion.identity();
      dummy.updateMatrix();
      hot.setMatrixAt(hn++, dummy.matrix);
    }
    hot.count = hn;
    hot.instanceMatrix.needsUpdate = true;
    const iArc = arcOn ? (bright ? 70 : 150) * (0.4 + 0.6 * power) * (0.5 + Math.random() * 0.5) : 0;
    const iPool = (bright ? 30 : 70) * clamp01(melt * 1.3) * vol;
    arcLight.intensity = iArc + iPool;
    if (iArc + iPool > 0.01) arcLight.color.copy(cPool).lerp(cArc, iArc / (iArc + iPool));
    sparks.position.set(EX, BASE_Y + surfLocal, EZ - 0.55);
    sparks.rate = arcOn ? 0.8 + 3 * power : 0;
    fume.rate = arcOn ? 0.7 + power : phase === 1 ? 0.5 : 0;

    // 안쪽 벽돌은 녹는 동안 달아오름
    (lining.material as THREE.MeshStandardMaterial).emissive.setRGB(0.55 * melt * vol, 0.12 * melt * vol, 0);
  }

  const api: EafApi = {
    phase: () => phase,
    charge() {
      if (phase !== 0) return;
      phase = 1;
      fill = 0;
      melt = 0;
      vol = 1;
      ladleLv = 0;
      timer = 0;
      sfx('whoosh');
    },
    setElectrode(down) {
      if (phase < 2 || phase > 4) return;
      elecWant = down;
      if (down && phase === 2) phase = 3;
      timer = 0;
    },
    tilt() {
      if (phase !== 4) return;
      phase = 5;
      timer = 0;
      sfx('open');
    },
    reset() {
      phase = 0;
      fill = 0;
      melt = 0;
      vol = 1;
      elecWant = false;
      ladleLv = 0;
      timer = 0;
    },
    setPower(v) {
      power = clamp01(v);
    },
    setManual(m) {
      manual = m;
      timer = 0;
    },
    stats: () => ({ melt, pool: clamp01(melt * 0.95) * vol, phase, down: elecWant })
  };
  update(0.016, 0);

  const sx = EX - 0.1;
  const sz = EZ + 4.4;
  const g = new THREE.Group();
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.0, 0.36), M.plinth);
  post.position.y = 0.5;
  const top = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.06, 0.6), M.plinthTop);
  top.position.set(0, 1.03, 0.03);
  top.rotation.x = -0.4;
  const strip = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.014, 0.02), M.glowAmber);
  strip.position.set(0, 1.06, 0.3);
  strip.rotation.x = -0.4;
  g.add(post, top, strip);
  g.position.set(sx, 0, sz);
  S.add(g);
  kit.collider.addCircle(sx, sz, 0.5);
  kit.station({
    id: T.id,
    title: T.title,
    pos: [sx, sz],
    object: new THREE.Group(),
    pedestal: 'none',
    collide: 0,
    spot: false,
    reach: 3.2,
    bubbleY: 1.9,
    verb: T.verb,
    desc: T.desc,
    experience: new EafExperience(api),
    view: { pos: [EX + 0.6, 3.4, EZ + 9.6], target: [EX + 0.6, 2.8, EZ - 0.5] }
  });
  return {
    stations: 1,
    update,
    dispose(): void {
      kit.renderer.localClippingEnabled = prevClip;
    }
  };
}

class EafExperience implements Experience {
  private mM: { set(k: number, t?: string): void } | null = null;
  private mP: { set(k: number, t?: string): void } | null = null;
  private hint: HTMLElement | null = null;
  private bCharge: HTMLButtonElement | null = null;
  private bElec: HTMLButtonElement | null = null;
  private bTilt: HTMLButtonElement | null = null;
  private bReset: HTMLButtonElement | null = null;
  private card: { set(big: string, title: string, note?: string): void } | null = null;
  private last = -1;
  constructor(private api: EafApi) {}
  enter(x: ExperienceCtx): void {
    const T = TEXT.eaf;
    this.api.reset();
    this.api.setManual(true);
    x.panel.title(T.title, T.kicker);
    x.panel.text(T.intro);
    this.card = x.panel.card();
    this.card.set('0', T.steps[0]!.t, T.steps[0]!.n);
    this.hint = x.panel.text(T.wait[0]!, 'mk-exp-note');
    this.bCharge = x.panel.button(T.charge, () => this.api.charge(), true);
    this.bElec = x.panel.button(T.lower, () => {
      const down = !this.api.stats().down;
      this.api.setElectrode(down);
      sfx('blip');
    });
    this.bTilt = x.panel.button(T.tilt, () => this.api.tilt(), true);
    this.bReset = x.panel.button(T.reset, () => this.api.reset());
    x.panel.slider({
      label: T.power,
      min: 0,
      max: 100,
      value: 60,
      ends: T.powerEnds,
      format: (v) => `${v}%`,
      onInput: (v) => this.api.setPower(v / 100)
    });
    this.mM = x.panel.meter(T.metMelt);
    this.mP = x.panel.meter(T.metPool);
    x.panel.text([T.know, T.history, TEXT.simple], 'mk-exp-note');
    const v: CameraView = { pos: [EX + 0.6, 3.6, EZ + 9.8], target: [EX + 0.8, 2.9, EZ - 0.5] };
    focusFit(x, v, 1.0);
    x.setOrbitLimits(4, 28);
  }
  update(): void {
    const s = this.api.stats();
    const T = TEXT.eaf;
    this.mM?.set(s.melt, `${Math.round(s.melt * 100)}%`);
    this.mP?.set(s.pool, `${Math.round(s.pool * 100)}%`);
    if (this.bCharge) this.bCharge.disabled = s.phase !== 0;
    if (this.bElec) {
      this.bElec.disabled = s.phase < 2 || s.phase > 4;
      this.bElec.textContent = s.down ? T.raise : T.lower;
    }
    if (this.bTilt) this.bTilt.disabled = s.phase !== 4;
    if (this.bReset) this.bReset.disabled = s.phase === 0;
    if (s.phase !== this.last) {
      this.last = s.phase;
      const stepIdx = s.phase === 0 || s.phase === 1 ? 0 : s.phase === 2 ? 1 : s.phase === 3 ? 2 : 3;
      this.card?.set(String(stepIdx + 1), T.steps[stepIdx]!.t, T.steps[stepIdx]!.n);
      // 안내 글: 0·1 고철을 넣어요 / 2 전극을 내려요 / 3 녹는 중 / 4 다 녹음(쏟기) / 5·6 따랐어요
      const WAIT_OF_PHASE = [0, 0, 1, 2, 3, 4, 4];
      if (this.hint) this.hint.textContent = T.wait[WAIT_OF_PHASE[s.phase] ?? 0] ?? '';
    }
  }
  exit(): void {
    this.api.reset();
    this.api.setManual(false);
    this.api.setPower(0.6);
  }
}

