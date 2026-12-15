// 선체 블록 자료: 모양(무게중심이 원점), 상자 크기, 놓일 자리, 대기 자리, 들보·줄(매단 짐 한 덩어리).

import * as THREE from 'three';
import { hullPiece, deckhouse, SHIP, Tris, hullMaterial } from './hull';
import { BLOCKS, PREBUILT, SHIP_X0, SEAT_Y, BED_Y, BEAM_UP, BEAM_UP_HOUSE, SLING_UP, type BlockDef } from './layout';

export interface BlockAsset {
  def: BlockDef;
  /** 무게중심(상자 가운데)이 원점인 모양 */
  geo: THREE.BufferGeometry;
  half: THREE.Vector3;
  /** 놓일 자리(무게중심, 세계) */
  target: THREE.Vector3;
  /** 대기 자리(무게중심, 세계) */
  stage: THREE.Vector3;
  /** 고리(무게중심 기준) */
  lugs: THREE.Vector3[];
  /** 갈고리 높이(무게중심 기준) */
  drop: number;
  prop?: { geo: THREE.BufferGeometry; at: THREE.Vector3 };
}

/** 블록 다섯 개 자료(새로 만든다 — 부른 쪽이 geometry 를 버린다) */
export function blockAssets(): BlockAsset[] {
  return BLOCKS.map((def) => {
    const piece = def.house ? deckhouse() : hullPiece(def.u0, def.u1, { capStart: def.capStart, capEnd: def.capEnd, lugs: true, stern: def.stern });
    const c = piece.box.getCenter(new THREE.Vector3());
    const half = piece.box.getSize(new THREE.Vector3()).multiplyScalar(0.5);
    piece.geo.translate(-c.x, -c.y, -c.z);
    piece.geo.computeBoundingSphere();
    const lugs = piece.lugs.map((p) => p.clone().sub(c));
    const lugTop = Math.max(...lugs.map((p) => p.y));
    const drop = lugTop + (def.house ? BEAM_UP_HOUSE : BEAM_UP) + SLING_UP;
    const target = new THREE.Vector3(SHIP_X0 + c.x, SEAT_Y + c.y, c.z);
    const stage = new THREE.Vector3(def.stage[0], BED_Y + half.y, def.stage[1]);
    const asset: BlockAsset = { def, geo: piece.geo, half, target, stage, lugs, drop };
    if (piece.prop && piece.propAt) asset.prop = { geo: piece.prop, at: piece.propAt.clone().sub(c) };
    return asset;
  });
}

/** 미리 올려 둔 선체 조각(세계 자리, 한 메시) */
export function prebuiltGeometry(): THREE.BufferGeometry {
  const geos = PREBUILT.map(([a, b]) => {
    const p = hullPiece(a, b, { capStart: true, capEnd: true, lugs: false });
    p.geo.translate(SHIP_X0, SEAT_Y, 0);
    return p.geo;
  });
  const out = concat(geos);
  geos.forEach((g) => g.dispose());
  return out;
}

export function concat(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const flat = geos.map((g) => (g.index ? g.toNonIndexed() : g));
  let n = 0;
  for (const g of flat) n += g.getAttribute('position').count;
  const pos = new Float32Array(n * 3);
  const nor = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  let k = 0;
  for (const [i, g0] of geos.entries()) {
    const g = flat[i]!;
    const p = g.getAttribute('position');
    pos.set(p.array as Float32Array, k * 3);
    nor.set(g.getAttribute('normal').array as Float32Array, k * 3);
    const c = g.getAttribute('color');
    if (c) col.set(c.array as Float32Array, k * 3);
    else col.fill(0.6, k * 3, (k + p.count) * 3);
    k += p.count;
    if (g !== g0) g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.computeBoundingSphere();
  return out;
}

const BEAM_COL = new THREE.Color(0xe9a92b);
const SLING_COL = new THREE.Color(0x2c2f33);

/** 들보(H 모양 스프레더 빔) + 줄: 무게중심 기준, 갈고리는 (0, drop, 0) */
export function riggingGeometry(a: BlockAsset, slingR = 0.16): THREE.BufferGeometry {
  const t = new Tris();
  const lugs = a.lugs;
  const ly = Math.max(...lugs.map((p) => p.y));
  const by = ly + (a.def.house ? BEAM_UP_HOUSE : BEAM_UP);
  const xs = [...new Set(lugs.map((p) => +p.x.toFixed(3)))].sort((p, q) => p - q);
  const zMax = Math.max(...lugs.map((p) => Math.abs(p.z)));
  const x0 = xs[0]!;
  const x1 = xs[xs.length - 1]!;
  // 긴 들보(x) + 양 끝 가로 들보(z)
  t.box(new THREE.Vector3((x0 + x1) / 2, by, 0), new THREE.Vector3(x1 - x0 + 1.2, 1.2, 1.0), BEAM_COL);
  for (const x of [x0, x1]) t.box(new THREE.Vector3(x, by - 0.05, 0), new THREE.Vector3(1.0, 1.0, 2 * zMax + 1.0), BEAM_COL);
  const line = (p: THREE.Vector3, q: THREE.Vector3): void => {
    const d = new THREE.Vector3().subVectors(q, p);
    const len = d.length();
    const m = new THREE.Matrix4().compose(
      p.clone().add(q).multiplyScalar(0.5),
      new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()),
      new THREE.Vector3(1, 1, 1)
    );
    const g = new THREE.CylinderGeometry(slingR, slingR, len, 6, 1, true);
    g.applyMatrix4(m);
    const pp = g.toNonIndexed();
    const arr = pp.getAttribute('position');
    for (let i = 0; i < arr.count; i += 3) {
      t.tri(new THREE.Vector3().fromBufferAttribute(arr, i), new THREE.Vector3().fromBufferAttribute(arr, i + 1), new THREE.Vector3().fromBufferAttribute(arr, i + 2), SLING_COL, null);
    }
    g.dispose();
    pp.dispose();
  };
  // 세로 줄: 가로 들보 끝 → 고리
  for (const p of lugs) line(new THREE.Vector3(p.x, by - 0.5, Math.sign(p.z) * zMax), p);
  // 위 줄: 갈고리 → 긴 들보 양 끝
  const hook = new THREE.Vector3(0, a.drop, 0);
  for (const x of [x0, x1]) line(hook, new THREE.Vector3(x, by + 0.6, 0));
  return t.geometry(false);
}

/** 매단 짐 한 덩어리: 블록 + (선미면) 프로펠러 + 들보·줄 */
export interface Load {
  group: THREE.Group;
  block: THREE.Mesh;
  rig: THREE.Mesh;
  prop: THREE.Mesh | null;
}
export function buildLoad(a: BlockAsset, hullMat: THREE.Material, rigMat: THREE.Material, steel: THREE.Material): Load {
  const group = new THREE.Group();
  group.name = `load:${a.def.id}`;
  const block = new THREE.Mesh(a.geo, hullMat);
  block.castShadow = block.receiveShadow = true;
  group.add(block);
  const rig = new THREE.Mesh(riggingGeometry(a), rigMat);
  rig.castShadow = true;
  group.add(rig);
  let prop: THREE.Mesh | null = null;
  if (a.prop) {
    prop = new THREE.Mesh(a.prop.geo, steel);
    prop.position.copy(a.prop.at);
    prop.castShadow = true;
    group.add(prop);
  }
  return { group, block, rig, prop };
}

export { hullMaterial, SHIP };
