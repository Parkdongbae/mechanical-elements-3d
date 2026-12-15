// 방 안의 큰 모형(1/10): 콘크리트 받침 위 마른 도크, 도크를 넘어 선 골리앗 크레인(트러스·계단·트롤리 둘·갈고리),
// 받침목 위 조립 중인 선체(미리 올린 조각 + 선미·선교), 크레인에 매달린 중앙 블록, 부두의 대기 블록,
// 같은 축척의 사람 인형. 모형 안 좌표는 실제 크기(m)이고 그룹 크기를 1/10 로 줄인다.
// 모형 x(도크 길이) = 방 +z(남쪽), 모형 z = 방 -x.

import * as THREE from 'three';
import { buildCraneModel, PIVOT_Y, HOOK_MAX_Y, RAIL_Z, type CraneModel } from './model';
import { blockAssets, buildLoad, concat, type BlockAsset, type Load } from './blocks';
import { hullPiece, hullMaterial, SHIP, Tris } from './hull';
import { Members, concreteMap, tiled } from './geom';
import { CraneRig, clamp, type RigCmd } from './sim';
import { KEEL_H, PREBUILT } from './layout';
import { mergeStatic } from '../../../../musk/kit/merge';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const SCALE = 0.1;
/** 받침 높이(방 m) — 도크 바닥이 방 바닥보다 조금 위 */
export const BASE_H = 1.5;
const FLOOR = -14;
const DX0 = -97;
const DX1 = 97;
const HW = 25;
const BX = 104;
const BZ = 66;
const SX0 = -93; // 배 u = 0 의 x
const SEAT = FLOOR + KEEL_H;
const DECK = SEAT + SHIP.D;
const TIME_K = 2;

export interface Diorama {
  group: THREE.Group;
  /** 방 좌표의 받침 범위(충돌) */
  footprint: { x: number; z: number; hx: number; hz: number };
  /** 크레인 움직임: 목표(모형 m) — null 은 그대로 */
  goTo(t: { gx?: number; tz?: number; L?: number }): void;
  /** 시작 자세로 */
  home(): void;
  busy(): boolean;
  /** 지금 움직이는 축(화살표 표시) */
  showArrow(k: 'g' | 't' | 'h' | null): void;
  update(dt: number): void;
  rig: CraneRig;
  /** 갈고리 높이(모형 m) — 80 이하 */
  hookY(): number;
  dispose(): void;
}

/** 같은 축척 사람(1.7 m): 몸·머리 따로 인스턴스 */
function people(spots: [number, number, number, number][]): THREE.Group {
  const g = new THREE.Group();
  const t = new Tris();
  const vest = new THREE.Color(0xf07a1a);
  const pants = new THREE.Color(0x2c3a52);
  t.box(new THREE.Vector3(0, 0.45, 0), new THREE.Vector3(0.36, 0.9, 0.24), pants);
  t.box(new THREE.Vector3(0, 1.2, 0), new THREE.Vector3(0.46, 0.62, 0.28), vest);
  t.box(new THREE.Vector3(0.3, 1.18, 0), new THREE.Vector3(0.12, 0.56, 0.14), vest);
  t.box(new THREE.Vector3(-0.3, 1.18, 0), new THREE.Vector3(0.12, 0.56, 0.14), vest);
  const body = t.geometry(false);
  const bodies = new THREE.InstancedMesh(body, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }), spots.length);
  const heads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.17, 12, 8), new THREE.MeshStandardMaterial({ color: 0xf4f4f0, roughness: 0.4 }), spots.length);
  spots.forEach(([x, y, z, r], i) => {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), r), new THREE.Vector3(1, 1, 1));
    bodies.setMatrixAt(i, m);
    heads.setMatrixAt(i, m.clone().multiply(new THREE.Matrix4().makeTranslation(0, 1.66, 0)));
  });
  bodies.castShadow = heads.castShadow = true;
  g.add(bodies, heads);
  return g;
}

/** 넓적한 화살표(바닥에 눕힌 판, 앞이 +x) */
function arrowMesh(len: number, w: number, mat: THREE.Material): THREE.Mesh {
  const s = new THREE.Shape();
  s.moveTo(-len / 2, -w * 0.22);
  s.lineTo(len / 2 - w * 0.7, -w * 0.22);
  s.lineTo(len / 2 - w * 0.7, -w * 0.5);
  s.lineTo(len / 2, 0);
  s.lineTo(len / 2 - w * 0.7, w * 0.5);
  s.lineTo(len / 2 - w * 0.7, w * 0.22);
  s.lineTo(-len / 2, w * 0.22);
  s.lineTo(-len / 2, -w * 0.22);
  const g = new THREE.ShapeGeometry(s);
  const m = new THREE.Mesh(g, mat);
  m.renderOrder = 7;
  return m;
}

export function buildDiorama(color: number): Diorama {
  const group = new THREE.Group();
  group.name = 'crane-diorama';
  const model = new THREE.Group();
  model.scale.setScalar(SCALE);
  model.position.y = BASE_H;
  group.add(model);

  // ── 받침(부두 땅) — 도크 구멍을 둘러싼 네 덩어리 + 도크 바닥 ──
  const cmap = concreteMap();
  const quay = new THREE.MeshStandardMaterial({ color: 0xc2beb4, map: tiled(cmap, 6, 6), roughness: 0.9 });
  const side = new THREE.MeshStandardMaterial({ color: 0x8f8b82, map: tiled(cmap, 4, 1), roughness: 0.9 });
  const stat = new THREE.Group();
  model.add(stat);
  const D = BASE_H / SCALE; // 받침 높이(모형 m)
  const block = (x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, m: THREE.Material): void => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), m);
    b.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    b.receiveShadow = true;
    stat.add(b);
  };
  // 옆 두 덩어리(도크 양옆 부두)
  block(-BX, BX, HW, BZ, -D, 0, quay);
  block(-BX, BX, -BZ, -HW, -D, 0, quay);
  // 도크 머리 쪽(북)과 문 쪽(남) 끝
  block(-BX, DX0, -HW, HW, -D, 0, quay);
  block(DX1 + 3, BX, -HW, HW, -D, 0, quay);
  // 도크 바닥 판(방 바닥에서 띄운다)
  block(DX0, DX1 + 3, -HW, HW, -D, FLOOR, side);
  // 받침 옆면 띠(어두운 굽)
  block(-BX - 0.6, BX + 0.6, -BZ - 0.6, BZ + 0.6, -D, -D + 3, new THREE.MeshStandardMaterial({ color: 0x2a2e34, roughness: 0.6, metalness: 0.3 }));
  // 도크 문
  block(DX1, DX1 + 2.6, -HW + 0.3, HW - 0.3, FLOOR, 0.6, new THREE.MeshStandardMaterial({ color: 0x8e3b2a, roughness: 0.6, metalness: 0.4 }));
  // 노란 안전선(부두 가장자리, 땅에서 조금 띄움)
  const lines = new Members();
  for (const s of [1, -1]) lines.box([0, 0.08, s * (HW + 2.2)], [2 * BX - 6, 0.16, 0.8]);
  stat.add(lines.build(new THREE.MeshStandardMaterial({ color: 0xf2c230, roughness: 0.6 })));
  // 받침목
  const keel = new Members();
  for (let u = 6; u <= 172; u += 4) keel.box([SX0 + u, FLOOR + KEEL_H / 2, 0], [1.8, KEEL_H, 2.4]);
  for (let u = 34; u <= 150; u += 8) for (const s of [1, -1]) keel.box([SX0 + u, FLOOR + KEEL_H / 2, s * 10], [1.8, KEEL_H, 2.0]);
  stat.add(keel.build(new THREE.MeshStandardMaterial({ color: 0x8a6440, roughness: 0.85 })));

  // ── 선체: 미리 올린 두 조각 + 선미 블록 + 선교 ──
  const hm = hullMaterial();
  const assets: BlockAsset[] = blockAssets();
  const byId = (id: string): BlockAsset => assets.find((a) => a.def.id === id)!;
  const shipGeos: THREE.BufferGeometry[] = PREBUILT.map(([a, b]) => {
    const p = hullPiece(a, b, { capStart: true, capEnd: true });
    p.geo.translate(SX0, SEAT, 0);
    return p.geo;
  });
  const placeAt = (a: BlockAsset, x: number, y: number, z: number): THREE.BufferGeometry => {
    const g = a.geo.clone();
    g.translate(x, y, z);
    return g;
  };
  const stern = byId('stern');
  const house = byId('house');
  const dx = SX0 - (-100); // 체험 배 자리와 모형 배 자리 차이
  shipGeos.push(placeAt(stern, stern.target.x + dx, stern.target.y - (-12.4) + SEAT, 0));
  shipGeos.push(placeAt(house, house.target.x + dx, house.target.y - (-12.4) + SEAT, 0));
  // 부두 대기 블록(운반차 위): 중앙 ②, 선수
  const mid2 = byId('mid2');
  const bow = byId('bow');
  const BED = 1.7;
  const stM2: [number, number] = [38, -43];
  const stBow: [number, number] = [58, 43];
  shipGeos.push(placeAt(mid2, stM2[0], BED + mid2.half.y, stM2[1]));
  shipGeos.push(placeAt(bow, stBow[0], BED + bow.half.y, stBow[1]));
  const shipMesh = new THREE.Mesh(concat(shipGeos), hm);
  shipGeos.forEach((g) => g.dispose());
  shipMesh.castShadow = shipMesh.receiveShadow = true;
  model.add(shipMesh);
  if (stern.prop) {
    const pr = new THREE.Mesh(stern.prop.geo, new THREE.MeshStandardMaterial({ color: 0xb9a37a, metalness: 0.85, roughness: 0.3 }));
    pr.position.set(stern.target.x + dx + stern.prop.at.x, stern.target.y + 12.4 + SEAT + stern.prop.at.y, stern.prop.at.z);
    model.add(pr);
  }
  // 운반차(대기 블록 아래)
  const tr = new Members();
  for (const [a, [x, z]] of [
    [mid2, stM2],
    [bow, stBow]
  ] as [BlockAsset, [number, number]][]) {
    tr.box([x, BED - 0.45, z], [a.half.x * 2 - 6, 0.9, 12]);
    for (let k = -a.half.x + 4; k <= a.half.x - 4; k += 3) for (const s of [-1, 1]) tr.box([x + k, 0.45, z + s * 3.6], [0.9, 0.9, 1.6]);
  }
  stat.add(tr.build(new THREE.MeshStandardMaterial({ color: 0xd4a52a, roughness: 0.55, metalness: 0.3 })));

  // ── 크레인 + 매달린 중앙 블록 ① ──
  const crane: CraneModel = buildCraneModel({ railFrom: -BX + 1, railTo: BX - 1, ropeR: 0.28, color });
  model.add(crane.root);
  const mid1 = byId('mid1');
  const rigMat = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.4, roughness: 0.5 });
  const load: Load = buildLoad(mid1, hm, rigMat, rigMat);
  model.add(load.group);
  const homeG = mid1.target.x + dx;
  const homeL = PIVOT_Y - (DECK + 9 + mid1.half.y) - mid1.drop;
  const rig = new CraneRig({ pivotY: PIVOT_Y, gxMin: -62, gxMax: 62, tzMin: -36, tzMax: 36, Lmin: PIVOT_Y - HOOK_MAX_Y, Lmax: homeL + 6, vG: 3.6, vT: 2.4, vH: 1.5, aG: 0.42, aT: 0.38, aH: 0.9 });
  rig.drop = mid1.drop;
  rig.damp = 0.09;
  rig.gx = homeG;
  rig.L = homeL;

  // 사람 인형(같은 축척) — 부두·도크 바닥·갑판·대차 옆
  const ppl = people([
    [-30, 0, 30, 0.3],
    [-27, 0, 31, 2.4],
    [10, 0, -30, 1.2],
    [20, FLOOR, 18, 0.5],
    [22, FLOOR, 19.5, 3.0],
    [-60, DECK, 4, 1.0],
    [-56, DECK, -6, 2.2],
    [20, DECK, 6, 0.4],
    [stBow[0] - 6, 0, stBow[1] - 9, 3.4],
    [-20, 0, RAIL_Z - 6, 1.6],
    [-8, 0, -RAIL_Z + 6, 4.2],
    [88, 0, 36, 0.8]
  ]);
  model.add(ppl);

  // 움직임 화살표(주행: 레일 옆 땅, 횡행: 거더 위, 권상: 갈고리 옆 세로)
  const arrowMat = new THREE.MeshBasicMaterial({ color: 0x7dffb0, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false });
  const arG = arrowMesh(60, 10, arrowMat);
  arG.rotation.x = -Math.PI / 2;
  arG.position.set(0, 0.4, RAIL_Z - 7);
  const arT = arrowMesh(50, 9, arrowMat);
  arT.rotation.set(-Math.PI / 2, 0, -Math.PI / 2);
  arT.position.set(0, 100, 0);
  const arH = arrowMesh(24, 7, arrowMat);
  arH.rotation.set(0, Math.PI / 2, Math.PI / 2);
  arH.position.set(0, 40, 0);
  for (const a of [arG, arT, arH]) {
    a.visible = false;
    model.add(a);
  }

  stat.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) m.castShadow = true;
  });
  mergeStatic(stat);
  bakeUntextured(stat);

  let target: { gx: number; tz: number; L: number } = { gx: homeG, tz: 0, L: homeL };
  let arrow: 'g' | 't' | 'h' | null = null;
  const tmp = { x: 0, y: 0, z: 0 };
  const hookV = new THREE.Vector3();
  const pose = (): void => {
    const p = rig.loadPos(tmp);
    load.group.position.set(p.x, p.y, p.z);
    load.group.rotation.set(-rig.thz, 0, rig.thx);
    const h = rig.hookPos(tmp);
    hookV.set(h.x, h.y, h.z);
    crane.setPose(rig.gx, rig.tz, hookV, -RAIL_Z + 10, 9, { x: rig.thx, z: rig.thz });
    arG.position.x = rig.gx;
    arT.position.set(rig.gx, PIVOT_Y + 9, 0);
    arH.position.set(rig.gx + 14, PIVOT_Y - rig.L * 0.55, rig.tz);
  };
  pose();

  return {
    group,
    footprint: { x: 0, z: 0, hx: BZ * SCALE, hz: BX * SCALE },
    rig,
    goTo(t) {
      target = { gx: t.gx ?? target.gx, tz: t.tz ?? target.tz, L: t.L ?? target.L };
    },
    home() {
      target = { gx: homeG, tz: 0, L: homeL };
    },
    busy() {
      return Math.abs(rig.gx - target.gx) > 0.08 || Math.abs(rig.tz - target.tz) > 0.08 || Math.abs(rig.L - target.L) > 0.05 || Math.abs(rig.gv) + Math.abs(rig.tv) + Math.abs(rig.lv) > 0.03;
    },
    showArrow(k) {
      arrow = k;
      arG.visible = k === 'g';
      arT.visible = k === 't';
      arH.visible = k === 'h';
    },
    hookY() {
      return rig.hookPos(tmp).y;
    },
    update(dt) {
      let h = Math.min(0.05, dt) * TIME_K;
      while (h > 1e-6) {
        const st = Math.min(1 / 120, h);
        h -= st;
        // 목표까지 남은 거리에 비례해 속도를 정하고, 가까우면 줄인다(가속 한계는 rig 가 지킨다)
        const c: RigCmd = {
          g: clamp((target.gx - rig.gx) * 0.12, -1, 1),
          t: clamp((target.tz - rig.tz) * 0.14, -1, 1),
          h: clamp((target.L - rig.L) * 0.25, -1, 1)
        };
        rig.step(st, c);
      }
      pose();
      if (arrow) {
        const k = 0.55 + 0.45 * Math.sin(performance.now() / 180);
        arrowMat.opacity = k;
        // 화살표 방향: 가는 쪽을 가리킨다
        arG.scale.x = Math.sign(target.gx - rig.gx || 1);
        arT.scale.x = Math.sign(target.tz - rig.tz || 1);
        arH.scale.x = Math.sign(rig.L - target.L || 1);
      }
    },
    dispose() {
      for (const a of assets) a.geo.dispose();
    }
  };
}

/**
 * 그리기 호출 줄이기: 받침의 그림 없는 단색 덩어리(굽·문·안전선·받침목·운반차 — 상자 여러 개·인스턴스)를
 * 꼭짓점 색 한 메시로 굽는다. 움직이지 않는 것만(stat 묶음) 대상.
 */
function bakeUntextured(stat: THREE.Group): void {
  const geos: THREE.BufferGeometry[] = [];
  const drop: THREE.Mesh[] = [];
  const col = new THREE.Color();
  const m4 = new THREE.Matrix4();
  const push = (g0: THREE.BufferGeometry, mat: THREE.Matrix4, c: THREE.Color): void => {
    const g = (g0.index ? g0.toNonIndexed() : g0.clone()).applyMatrix4(mat);
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal'].includes(name)) g.deleteAttribute(name);
    const n = g.attributes.position!.count;
    const cs = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) cs.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(cs, 3));
    geos.push(g);
  };
  for (const o of [...stat.children]) {
    const m = o as THREE.Mesh;
    const mat = m.material as THREE.MeshStandardMaterial;
    if (!m.isMesh || Array.isArray(mat) || mat.map || mat.type !== 'MeshStandardMaterial') continue;
    col.copy(mat.color);
    const im = m as unknown as THREE.InstancedMesh;
    if (im.isInstancedMesh) {
      for (let i = 0; i < im.count; i++) {
        im.getMatrixAt(i, m4);
        push(im.geometry, new THREE.Matrix4().multiplyMatrices(im.matrix, m4), col);
      }
    } else push(m.geometry, m.matrix, col);
    drop.push(m);
  }
  if (geos.length < 2) return;
  const merged = mergeGeometries(geos, false);
  geos.forEach((g) => g.dispose());
  if (!merged) return;
  for (const m of drop) {
    m.removeFromParent();
    m.geometry.dispose();
    (m.material as THREE.Material).dispose();
  }
  const mesh = new THREE.Mesh(merged, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.25 }));
  mesh.castShadow = mesh.receiveShadow = true;
  stat.add(mesh);
}
